import { strFromU8, strToU8, unzip, zip, type Unzipped, type Zippable } from 'fflate';
import type { Visit } from '../types';
import type { StorageAdapter } from './storage/types';

/**
 * Backup format (a .zip):
 *   data.json          { app, version, exportedAt, visits: Visit[] }
 *   photos/<id>.jpg    one JPEG per Visit.photoId
 */
export const BACKUP_APP = 'bharat-explorer';
export const BACKUP_VERSION = 1;
const MAX_ZIP_BYTES = 500 * 1024 * 1024;
const MAX_ENTRIES = 5000;
const PHOTO_ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type BackupFile = { app: string; version: number; exportedAt: string; visits: Visit[] };
export type ImportMode = 'merge' | 'replace';

// ── export ────────────────────────────────────────────────────────────────

export async function buildBackup(storage: StorageAdapter, visits: Visit[], now = new Date()): Promise<{ blob: Blob; photos: number; missing: number }> {
  const files: Zippable = {};
  let photos = 0;
  let missing = 0;
  const outVisits: Visit[] = [];
  for (const v of visits) {
    const copy = { ...v };
    if (v.photoId) {
      const blob = await storage.getPhoto(v.photoId);
      if (blob) {
        // JPEGs are already compressed: store them as-is (level 0)
        files[`photos/${v.photoId}.jpg`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
        photos++;
      } else {
        delete copy.photoId;
        missing++;
      }
    }
    outVisits.push(copy);
  }
  const data: BackupFile = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), visits: outVisits };
  files['data.json'] = strToU8(JSON.stringify(data, null, 1));
  const bytes = await new Promise<Uint8Array>((res, rej) => zip(files, { level: 6 }, (err, out) => (err ? rej(err) : res(out))));
  return { blob: new Blob([bytes as BlobPart], { type: 'application/zip' }), photos, missing };
}

export const backupFileName = (now = new Date()) => `bharat-explorer-backup-${now.toLocaleDateString('en-CA')}.zip`;

// ── import: parse + validate ──────────────────────────────────────────────

export class BackupError extends Error {}

/** Validates one visit from an untrusted file; returns null if unusable. */
export function sanitizeVisit(raw: unknown): Visit | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.placeId !== 'string' || !r.placeId) return null;
  const v: Visit = {
    placeId: r.placeId,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
  };
  if (typeof r.visitedOn === 'string' && DATE_RE.test(r.visitedOn)) v.visitedOn = r.visitedOn;
  if (typeof r.note === 'string' && r.note.trim()) v.note = r.note.slice(0, 1000);
  if (typeof r.photoId === 'string' && PHOTO_ID_RE.test(r.photoId)) v.photoId = r.photoId;
  return v;
}

const isImage = (b: Uint8Array) =>
  (b[0] === 0xff && b[1] === 0xd8) || // JPEG
  (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47); // PNG

export type ParsedBackup = { visits: Visit[]; photos: Map<string, Uint8Array>; exportedAt?: string; invalid: number };

export async function parseBackup(file: Blob): Promise<ParsedBackup> {
  if (file.size > MAX_ZIP_BYTES) throw new BackupError('That file is too large to be a Bharat Explorer backup.');
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new BackupError('That file is not a .zip backup.');

  let count = 0;
  const entries = await new Promise<Unzipped>((res, rej) =>
    unzip(
      buf,
      {
        // only extract what we understand; skip anything else (and refuse zip bombs by count)
        filter: (f) => {
          if (++count > MAX_ENTRIES) return false;
          return f.name === 'data.json' || /^photos\/[A-Za-z0-9_-]{1,80}\.jpg$/.test(f.name);
        },
      },
      (err, out) => (err ? rej(new BackupError("The backup couldn't be opened. It may be damaged.")) : res(out)),
    ),
  );

  const json = entries['data.json'];
  if (!json) throw new BackupError('This zip has no data.json. Is it a Bharat Explorer backup?');
  let data: Partial<BackupFile>;
  try {
    data = JSON.parse(strFromU8(json));
  } catch {
    throw new BackupError('The backup data is not valid JSON.');
  }
  if (data.app !== BACKUP_APP) throw new BackupError('This zip was not made by Bharat Explorer.');
  if (typeof data.version !== 'number' || data.version > BACKUP_VERSION)
    throw new BackupError('This backup was made by a newer version of the app. Update the app and try again.');
  if (!Array.isArray(data.visits)) throw new BackupError('The backup has no visits list.');

  const visits: Visit[] = [];
  let invalid = 0;
  for (const raw of data.visits) {
    const v = sanitizeVisit(raw);
    if (v) visits.push(v);
    else invalid++;
  }
  const photos = new Map<string, Uint8Array>();
  for (const [name, bytes] of Object.entries(entries)) {
    const m = /^photos\/(.+)\.jpg$/.exec(name);
    if (m && isImage(bytes)) photos.set(m[1], bytes);
  }
  return { visits, photos, exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : undefined, invalid };
}

// ── import: plan (pure) ───────────────────────────────────────────────────

export type ImportPlan = {
  /** The complete visit set after import. */
  result: Record<string, Visit>;
  /** Photo ids to copy from the zip into storage. */
  importPhotoIds: string[];
  /** Existing photo ids no longer referenced (replace mode), to delete. */
  dropPhotoIds: string[];
  added: number;
  updated: number;
  unchanged: number;
  skippedUnknown: number;
  removed: number;
};

/**
 * merge:   keeps everything you have; adds places you don't; fills in a missing date, note or photo
 *          on places you do (your own values always win).
 * replace: the device ends up exactly matching the backup.
 * Visits for places not in the current list are skipped; photo ids missing from the zip are dropped.
 */
export function planImport(
  existing: Record<string, Visit>,
  incoming: Visit[],
  mode: ImportMode,
  knownPlaceIds: Set<string>,
  photosInZip: Set<string>,
): ImportPlan {
  let skippedUnknown = 0;
  const clean = new Map<string, Visit>();
  for (const v of incoming) {
    if (!knownPlaceIds.has(v.placeId)) {
      skippedUnknown++;
      continue;
    }
    const c = { ...v };
    if (c.photoId && !photosInZip.has(c.photoId)) delete c.photoId;
    clean.set(c.placeId, c); // last one wins if a file lists a place twice
  }

  const result: Record<string, Visit> = mode === 'replace' ? {} : { ...existing };
  const importPhotoIds: string[] = [];
  let added = 0, updated = 0, unchanged = 0;

  for (const v of clean.values()) {
    const cur = mode === 'merge' ? existing[v.placeId] : undefined;
    if (!cur) {
      result[v.placeId] = v;
      if (v.photoId) importPhotoIds.push(v.photoId);
      added++; // recounted below for replace mode
      continue;
    }
    const next: Visit = { ...cur };
    if (!next.visitedOn && v.visitedOn) next.visitedOn = v.visitedOn;
    if (!next.note && v.note) next.note = v.note;
    if (!next.photoId && v.photoId) {
      next.photoId = v.photoId;
      importPhotoIds.push(v.photoId);
    }
    const changed = next.visitedOn !== cur.visitedOn || next.note !== cur.note || next.photoId !== cur.photoId;
    result[v.placeId] = next;
    if (changed) updated++;
    else unchanged++;
  }

  let removed = 0;
  const keepPhotos = new Set(Object.values(result).map((v) => v.photoId).filter(Boolean));
  const dropPhotoIds: string[] = [];
  if (mode === 'replace') {
    for (const v of Object.values(existing)) {
      if (!result[v.placeId]) removed++;
      if (v.photoId && !keepPhotos.has(v.photoId)) dropPhotoIds.push(v.photoId);
    }
    // in replace mode, a place present on both sides counts as updated, not added
    added = 0;
    updated = 0;
    for (const v of Object.values(result)) {
      if (existing[v.placeId]) updated++;
      else added++;
    }
  }
  return { result, importPhotoIds, dropPhotoIds, added, updated, unchanged, skippedUnknown, removed };
}

// ── import: apply ─────────────────────────────────────────────────────────

/** Writes a plan to storage. Photos first, then visits, then deletions, so a failure never leaves dangling ids. */
export async function applyImport(storage: StorageAdapter, existing: Record<string, Visit>, plan: ImportPlan, photos: Map<string, Uint8Array>) {
  for (const id of plan.importPhotoIds) {
    const bytes = photos.get(id);
    if (bytes) await storage.savePhoto(id, new Blob([bytes as BlobPart], { type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg' }));
  }
  for (const v of Object.values(plan.result)) await storage.saveVisit(v);
  for (const id of Object.keys(existing)) if (!plan.result[id]) await storage.deleteVisit(id);
  for (const id of plan.dropPhotoIds) await storage.deletePhoto(id);
}
