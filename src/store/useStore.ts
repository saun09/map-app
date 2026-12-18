import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { categoryOfSub } from '../data/taxonomy';
import { placeById } from '../data/places';
import { placesForFilter } from '../lib/filter';
import { processPhoto } from '../lib/image';
import { forgetPhotoUrl, primePhotoUrl } from '../lib/photos';
import { storage } from '../lib/storage';
import type { Filter, Visit } from '../types';

export type Tab = 'map' | 'notes';
export type Notice = { kind: 'error' | 'info'; text: string; id: number };

const SAVE_FAILED = "Couldn't save that change. Your browser's storage may be full, or blocked in private browsing.";

type VisitPatch = Partial<Omit<Visit, 'placeId' | 'createdAt'>>;

type State = {
  /** Visits keyed by placeId. Source of truth for the map, stats and currency tab alike. */
  visits: Record<string, Visit>;
  hydrated: boolean;
  filter: Filter;
  selectedId: string | null;
  tab: Tab;
  notice: Notice | null;

  notify: (kind: Notice['kind'], text: string) => void;
  dismissNotice: () => void;
  hydrate: () => Promise<void>;
  setFilter: (f: Filter) => void;
  select: (id: string | null) => void;
  setTab: (tab: Tab) => void;
  /** Switch to the map and open a place, changing the filter only if its pin isn't currently shown. */
  showOnMap: (placeId: string) => void;
  /** Creates the visit if needed and merges the patch. Resolves false (and shows a notice) if saving failed. */
  markVisited: (placeId: string, patch?: VisitPatch) => Promise<boolean>;
  /** Removes the visit and its photo. Resolves false (and shows a notice) if saving failed. */
  unmarkVisited: (placeId: string) => Promise<boolean>;
  /** Resizes + stores a photo as proof; marks the place visited; replaces any previous photo. */
  setPhoto: (placeId: string, file: Blob) => Promise<void>;
  removePhoto: (placeId: string) => Promise<void>;
};

const newPhotoId = (placeId: string) =>
  `${placeId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      visits: {},
      hydrated: false,
      filter: { kind: 'all' },
      selectedId: null,
      tab: 'map',
      notice: null,

      notify: (kind, text) => set({ notice: { kind, text, id: Date.now() } }),
      dismissNotice: () => set({ notice: null }),

      async hydrate() {
        const list = await storage.loadVisits();
        set({ visits: Object.fromEntries(list.map((v) => [v.placeId, v])), hydrated: true });
      },
      setFilter: (filter) => set({ filter, selectedId: null }),
      select: (selectedId) => set({ selectedId }),
      setTab: (tab) => set({ tab }),
      showOnMap(placeId) {
        const place = placeById[placeId];
        if (!place) return;
        const shown = placesForFilter([place], get().filter).length > 0;
        const sub = place.subcategories[0];
        set({
          tab: 'map',
          selectedId: placeId,
          ...(shown ? {} : { filter: { kind: 'sub', category: categoryOfSub(sub), sub } as Filter }),
        });
      },

      async markVisited(placeId, patch = {}) {
        const prev = get().visits[placeId];
        const visit: Visit = { ...prev, ...patch, placeId, createdAt: prev?.createdAt ?? Date.now() };
        // drop empty optional fields so exports stay tidy
        for (const k of ['visitedOn', 'note', 'photoId'] as const) if (!visit[k]) delete visit[k];
        set({ visits: { ...get().visits, [placeId]: visit } });
        try {
          await storage.saveVisit(visit);
          return true;
        } catch (err) {
          // roll back the optimistic update so the UI never shows unsaved data
          const { [placeId]: _drop, ...rest } = get().visits;
          set({ visits: prev ? { ...rest, [placeId]: prev } : rest });
          get().notify('error', SAVE_FAILED);
          console.error(err);
          return false;
        }
      },

      async unmarkVisited(placeId) {
        const prev = get().visits[placeId];
        if (!prev) return true;
        const { [placeId]: _removed, ...rest } = get().visits;
        set({ visits: rest });
        try {
          await storage.deleteVisit(placeId);
        } catch (err) {
          set({ visits: { ...get().visits, [placeId]: prev } });
          get().notify('error', SAVE_FAILED);
          console.error(err);
          return false;
        }
        if (prev.photoId) {
          forgetPhotoUrl(prev.photoId);
          await storage.deletePhoto(prev.photoId).catch(console.error); // an orphaned blob is harmless
        }
        return true;
      },

      async setPhoto(placeId, file) {
        const blob = await processPhoto(file);
        const id = newPhotoId(placeId);
        try {
          await storage.savePhoto(id, blob);
        } catch (err) {
          console.error(err);
          throw new Error("Couldn't store the photo. Your device or browser storage may be full.");
        }
        primePhotoUrl(id, blob);
        const oldId = get().visits[placeId]?.photoId;
        if (!(await get().markVisited(placeId, { photoId: id }))) {
          forgetPhotoUrl(id);
          await storage.deletePhoto(id).catch(() => {});
          throw new Error('Could not save the photo. Storage may be full.');
        }
        if (oldId) {
          forgetPhotoUrl(oldId);
          await storage.deletePhoto(oldId);
        }
      },

      async removePhoto(placeId) {
        const v = get().visits[placeId];
        if (!v?.photoId) return;
        const oldId = v.photoId;
        if (!(await get().markVisited(placeId, { photoId: undefined }))) return;
        forgetPhotoUrl(oldId);
        await storage.deletePhoto(oldId);
      },
    }),
    {
      // Only lightweight UI state goes to this localStorage key; visits are persisted via the storage adapter.
      name: 'bharat-explorer:ui:v1',
      partialize: (s) => ({ filter: s.filter, tab: s.tab }),
    },
  ),
);
