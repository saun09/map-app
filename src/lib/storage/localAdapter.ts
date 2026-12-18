import Dexie, { type EntityTable } from 'dexie';
import type { Visit } from '../../types';
import type { StorageAdapter } from './types';

type PhotoRow = { id: string; blob: Blob; createdAt: number };

class PhotoDB extends Dexie {
  photos!: EntityTable<PhotoRow, 'id'>;
  constructor() {
    super('bharat-explorer');
    this.version(1).stores({ photos: 'id' });
  }
}

const VISITS_KEY = 'bharat-explorer:visits:v1';

export function createLocalAdapter(): StorageAdapter {
  const db = new PhotoDB();
  const readVisits = (): Record<string, Visit> => {
    try {
      return JSON.parse(localStorage.getItem(VISITS_KEY) ?? '{}');
    } catch {
      return {};
    }
  };
  const writeVisits = (v: Record<string, Visit>) => localStorage.setItem(VISITS_KEY, JSON.stringify(v));

  return {
    async loadVisits() {
      return Object.values(readVisits());
    },
    async saveVisit(visit) {
      const all = readVisits();
      all[visit.placeId] = visit;
      writeVisits(all);
    },
    async deleteVisit(placeId) {
      const all = readVisits();
      delete all[placeId];
      writeVisits(all);
    },
    async savePhoto(id, blob) {
      await db.photos.put({ id, blob, createdAt: Date.now() });
    },
    async getPhoto(id) {
      return (await db.photos.get(id))?.blob;
    },
    async deletePhoto(id) {
      await db.photos.delete(id);
    },
    async listPhotoIds() {
      return (await db.photos.toCollection().primaryKeys()) as string[];
    },
    async clearAll() {
      localStorage.removeItem(VISITS_KEY);
      await db.photos.clear();
    },
  };
}
