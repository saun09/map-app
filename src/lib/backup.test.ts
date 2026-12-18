import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import type { Visit } from '../types';
import { applyImport, BackupError, buildBackup, parseBackup, planImport, sanitizeVisit } from './backup';
import type { StorageAdapter } from './storage/types';

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

function memoryStorage(visits: Visit[] = [], photos: Record<string, Uint8Array> = {}) {
  const v = new Map(visits.map((x) => [x.placeId, x]));
  const p = new Map(Object.entries(photos).map(([k, b]) => [k, new Blob([b as BlobPart], { type: 'image/jpeg' })]));
  const s: StorageAdapter = {
    loadVisits: async () => [...v.values()],
    saveVisit: async (x) => void v.set(x.placeId, x),
    deleteVisit: async (id) => void v.delete(id),
    savePhoto: async (id, b) => void p.set(id, b),
    getPhoto: async (id) => p.get(id),
    deletePhoto: async (id) => void p.delete(id),
    listPhotoIds: async () => [...p.keys()],
    clearAll: async () => (v.clear(), p.clear()),
  };
  return { s, v, p };
}

const V = (placeId: string, extra: Partial<Visit> = {}): Visit => ({ placeId, createdAt: 100, ...extra });
const known = new Set(['konark', 'ellora', 'hampi', 'sanchi']);

describe('sanitizeVisit', () => {
  it('keeps valid fields and drops bad ones', () => {
    expect(sanitizeVisit({ placeId: 'konark', createdAt: 5, visitedOn: '2024-01-26', note: 'hi', photoId: 'konark-abc' })).toEqual({
      placeId: 'konark', createdAt: 5, visitedOn: '2024-01-26', note: 'hi', photoId: 'konark-abc',
    });
    const v = sanitizeVisit({ placeId: 'konark', visitedOn: 'yesterday', photoId: '../../etc/passwd', note: '   ' })!;
    expect(v.visitedOn).toBeUndefined();
    expect(v.photoId).toBeUndefined();
    expect(v.note).toBeUndefined();
    expect(typeof v.createdAt).toBe('number');
  });
  it('rejects things that are not visits', () => {
    expect(sanitizeVisit(null)).toBeNull();
    expect(sanitizeVisit('konark')).toBeNull();
    expect(sanitizeVisit({ placeId: 42 })).toBeNull();
  });
  it('caps very long notes', () => {
    expect(sanitizeVisit({ placeId: 'x', note: 'a'.repeat(5000) })!.note).toHaveLength(1000);
  });
});

describe('planImport', () => {
  const existing = { konark: V('konark', { note: 'mine', photoId: 'p-mine' }), ellora: V('ellora') };
  const incoming = [
    V('konark', { note: 'theirs', visitedOn: '2020-01-01', photoId: 'p-theirs' }),
    V('ellora', { photoId: 'p-ellora', visitedOn: '2021-05-05' }),
    V('hampi', { photoId: 'p-hampi' }),
    V('atlantis'),
    V('sanchi', { photoId: 'p-not-in-zip' }),
  ];
  const inZip = new Set(['p-theirs', 'p-ellora', 'p-hampi']);

  it('merge keeps your values, fills gaps, adds new places', () => {
    const plan = planImport(existing, incoming, 'merge', known, inZip);
    expect(plan.result.konark).toEqual(V('konark', { note: 'mine', photoId: 'p-mine', visitedOn: '2020-01-01' }));
    expect(plan.result.ellora).toEqual(V('ellora', { photoId: 'p-ellora', visitedOn: '2021-05-05' }));
    expect(plan.result.hampi.photoId).toBe('p-hampi');
    expect(plan.result.sanchi).toEqual(V('sanchi')); // photo missing from zip → dropped, visit kept
    expect(plan.importPhotoIds.sort()).toEqual(['p-ellora', 'p-hampi']);
    expect(plan.dropPhotoIds).toEqual([]);
    expect(plan).toMatchObject({ added: 2, updated: 2, unchanged: 0, skippedUnknown: 1, removed: 0 });
  });

  it('merge of an identical backup changes nothing', () => {
    const plan = planImport(existing, Object.values(existing), 'merge', known, new Set(['p-mine']));
    expect(plan.result).toEqual(existing);
    expect(plan).toMatchObject({ added: 0, updated: 0, unchanged: 2, importPhotoIds: [] });
  });

  it('replace makes the device match the backup and drops orphaned photos', () => {
    const plan = planImport(existing, [V('konark', { photoId: 'p-theirs' }), V('hampi')], 'replace', known, inZip);
    expect(Object.keys(plan.result).sort()).toEqual(['hampi', 'konark']);
    expect(plan.result.konark.photoId).toBe('p-theirs');
    expect(plan.result.konark.note).toBeUndefined();
    expect(plan.importPhotoIds).toEqual(['p-theirs']);
    expect(plan.dropPhotoIds).toEqual(['p-mine']);
    expect(plan).toMatchObject({ added: 1, updated: 1, removed: 1 });
  });
});

describe('backup round trip', () => {
  it('exports visits + photos and imports them into an empty device', async () => {
    const src = memoryStorage([V('konark', { photoId: 'p1', note: 'sunrise' }), V('ellora'), V('hampi', { photoId: 'gone' })], { p1: JPEG });
    const { blob, photos, missing } = await buildBackup(src.s, await src.s.loadVisits());
    expect(photos).toBe(1);
    expect(missing).toBe(1); // hampi's photo blob doesn't exist; the visit is still exported

    const parsed = await parseBackup(blob);
    expect(parsed.visits.map((v) => v.placeId).sort()).toEqual(['ellora', 'hampi', 'konark']);
    expect([...parsed.photos.keys()]).toEqual(['p1']);

    const dst = memoryStorage();
    const plan = planImport({}, parsed.visits, 'merge', known, new Set(parsed.photos.keys()));
    await applyImport(dst.s, {}, plan, parsed.photos);
    expect(dst.v.get('konark')).toEqual(V('konark', { photoId: 'p1', note: 'sunrise' }));
    expect(dst.v.get('hampi')?.photoId).toBeUndefined();
    expect(new Uint8Array(await dst.p.get('p1')!.arrayBuffer())).toEqual(JPEG);
  });

  it('replace import deletes visits and photos not in the backup', async () => {
    const dev = memoryStorage([V('sanchi', { photoId: 'old' })], { old: JPEG });
    const plan = planImport({ sanchi: V('sanchi', { photoId: 'old' }) }, [V('konark')], 'replace', known, new Set());
    await applyImport(dev.s, { sanchi: V('sanchi', { photoId: 'old' }) }, plan, new Map());
    expect([...dev.v.keys()]).toEqual(['konark']);
    expect(dev.p.size).toBe(0);
  });
});

describe('parseBackup rejects bad files', () => {
  const zipOf = (files: Record<string, Uint8Array>) => new Blob([zipSync(files) as BlobPart]);
  it('not a zip', async () => {
    await expect(parseBackup(new Blob(['hello']))).rejects.toThrow(BackupError);
  });
  it('zip without data.json', async () => {
    await expect(parseBackup(zipOf({ 'x.txt': strToU8('x') }))).rejects.toThrow(/no data.json/);
  });
  it('another app', async () => {
    await expect(parseBackup(zipOf({ 'data.json': strToU8(JSON.stringify({ app: 'other', version: 1, visits: [] })) }))).rejects.toThrow(/not made by/);
  });
  it('newer version', async () => {
    await expect(
      parseBackup(zipOf({ 'data.json': strToU8(JSON.stringify({ app: 'bharat-explorer', version: 99, visits: [] })) })),
    ).rejects.toThrow(/newer version/);
  });
  it('ignores non-image photo entries and unexpected paths', async () => {
    const parsed = await parseBackup(
      zipOf({
        'data.json': strToU8(JSON.stringify({ app: 'bharat-explorer', version: 1, visits: [{ placeId: 'konark' }, 'junk'] })),
        'photos/fake.jpg': strToU8('<script>'),
        'photos/real.jpg': JPEG,
        '../evil.jpg': JPEG,
      }),
    );
    expect([...parsed.photos.keys()]).toEqual(['real']);
    expect(parsed.invalid).toBe(1);
  });
});
