import { useEffect, useState } from 'react';
import { storage } from './storage';

/**
 * Object-URL cache for stored photos. Shared by the map sheet and the currency tab,
 * so the same photo is only read from IndexedDB once.
 */
const urls = new Map<string, Promise<string | null>>();

export function photoUrl(id: string): Promise<string | null> {
  let p = urls.get(id);
  if (!p) {
    p = storage
      .getPhoto(id)
      .then((blob) => (blob ? URL.createObjectURL(blob) : null))
      .catch(() => null); // IndexedDB unavailable (e.g. some private modes): show "photo missing", don't hang
    urls.set(id, p);
  }
  return p;
}

/** Seed the cache with a blob we just saved, so it shows instantly. */
export function primePhotoUrl(id: string, blob: Blob) {
  urls.set(id, Promise.resolve(URL.createObjectURL(blob)));
}

export function forgetPhotoUrl(id: string) {
  const p = urls.get(id);
  urls.delete(id);
  void p?.then((u) => u && URL.revokeObjectURL(u));
}

/** Returns the object URL for a photo id (undefined while loading, null if missing). */
export function usePhotoUrl(id: string | undefined): string | null | undefined {
  const [state, setState] = useState<{ id?: string; url: string | null | undefined }>({ url: undefined });
  useEffect(() => {
    if (!id) return;
    let alive = true;
    void photoUrl(id).then((url) => alive && setState({ id, url }));
    return () => {
      alive = false;
    };
  }, [id]);
  if (!id) return null;
  return state.id === id ? state.url : undefined;
}
