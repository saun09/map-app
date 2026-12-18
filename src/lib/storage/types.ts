import type { Visit } from '../../types';

/**
 * Everything user-owned goes through this interface. v1 ships a local adapter
 * (localStorage for visits, IndexedDB for photo blobs); a Supabase/Firebase
 * adapter can implement the same contract later.
 */
export interface StorageAdapter {
  loadVisits(): Promise<Visit[]>;
  saveVisit(visit: Visit): Promise<void>;
  deleteVisit(placeId: string): Promise<void>;
  savePhoto(id: string, blob: Blob): Promise<void>;
  getPhoto(id: string): Promise<Blob | undefined>;
  deletePhoto(id: string): Promise<void>;
  listPhotoIds(): Promise<string[]>;
  clearAll(): Promise<void>;
}
