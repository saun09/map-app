# Bharat Explorer

A travel checklist game for India. Pin every place you've visited, see what share of India you've explored,
and prove each visit with a photo. Mobile-first, works offline, and keeps everything on your device.

- **Map with filters**: Temples, Beaches, Forts, Hills & Mountains, Heritage and Wildlife, each with its own lists
  (Ashtavinayak, Jyotirlinga, Chota Char Dham, …). Choosing a list zooms to fit its pins. Grey pins are not visited yet,
  green ones are visited, and a gold ring means the visit is photo-verified.
- **Place sheet**: mark a place visited, add a date and a note, and upload a photo from the camera or gallery.
  The photo is resized to 1600 px and saved as JPEG on the device.
- **Live stats**: "You've visited 8% of all temples in India", "3 of 12 Jyotirlingas", progress bars for each list,
  States & UTs covered (out of 36), and the photo-verified count.
- **Notes collection**: six game cards inspired by the monuments on the back of the rupee notes (₹10 to ₹500).
  Recreate each one with your own photo to fill your wallet. Photos are shared both ways with the map.
- **Backup & restore**: export everything (visits and photos) as a `.zip`, and import it with *merge* or *replace*.
- **Offline**: installable PWA. After the first load, the app, map and fonts are all cached.
- **Look**: inspired by Indian truck art, with stacked bands of dots, diamonds, zigzags and lotuses, hot pink,
  purple and turmeric panels, and a bandhani header. Headings are set in Rozha One and the interface in Anek Latin.
  All patterns are inline SVGs drawn for this app (see the `--band-*` variables in `src/index.css`), and every
  colour pairing meets WCAG AA.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run build      # type-check + production build (with service worker)
npm run preview    # serve the production build, e.g. to test offline mode
```

Requires Node 20.19+ or 22.12+ (Vite 8). The service worker only runs in the production build (`build` + `preview`), not in `dev`.

## Tech stack

Vite + React 19 + TypeScript, Tailwind CSS v4, Zustand for state, Dexie (IndexedDB) for photos, `d3-geo` + `d3-zoom`
for the map, `fflate` for backups, `vite-plugin-pwa` (Workbox) for offline support, and Vitest for tests.

### Why D3-geo + SVG and not MapLibre

- **Offline by default.** MapLibre needs a tile or style server, so working offline would mean caching tiles. With
  D3 the only map data is one simplified GeoJSON/TopoJSON file (~375 KB, ~100 KB gzipped) bundled into the app.
- **The legal boundary is guaranteed.** Third-party base maps don't reliably show India's official boundaries.
  Rendering our own vetted boundary file means the map always shows the full outline.
- **The map is simple.** We draw ~120 pins over 36 state shapes. SVG handles that easily, pins stay the same size on
  screen (each one is counter-scaled by `1/k`), and pins can be real keyboard-focusable elements with labels.
- **Projection.** Lambert conformal conic with the standard parallels of EPSG:7755 (WGS 84 / India NSF LCC), the
  projection family used for official maps of India.

## Map data and legal boundary

State and UT boundaries come from the **DataMeet community's `States/Admin2` dataset**
(<https://github.com/datameet/maps>), licensed **CC BY 4.0**. Before using it I checked that:

- it has all **36** states and UTs as they are today: Ladakh is separate (2019), and Dadra & Nagar Haveli and
  Daman & Diu are merged (2020);
- **Jammu & Kashmir** includes PoK, and **Ladakh** includes Gilgit-Baltistan and Aksai Chin (northern limit 37.08°N);
- **Arunachal Pradesh** is shown in full;
- its overall extent matches DataMeet's separate Survey of India outline (`Country/india-soi.geojson`).

The file was simplified with mapshaper (6% weighted Visvalingam, `-clean`) into `src/data/india-states.topo.json`.
Tiny islets disappear at this simplification (Lakshadweep goes from 35 polygons to 8); see `TODO.md`.

The app credits DataMeet under the map legend and in *Backup & data → Credits*.

## Place data

`src/data/places.json` holds **118 pins** that count as **114 places**: where a site is disputed, every claimant gets
a pin but they count once. It is static and kept separate from user data.

**No coordinates were typed by hand.** `scripts/data/` holds the pipeline:

1. `seed.mjs`: names, states, categories and a Wikipedia article title for each place.
2. `verify.mjs`: fetches each article's coordinates from Wikipedia, cross-checks them against Wikidata (P625), and
   tests every point against the full-resolution DataMeet state polygons, so a pin can't land in the wrong state.
3. `resolve.mjs`: for flagged places, finds a second source through OpenStreetMap Nominatim.
4. `build-places.mjs`: merges everything (including manual overrides, each with its source noted) and writes
   `places.json`.

Coordinate sources: Wikipedia, Wikidata (CC0), and **© OpenStreetMap contributors** (ODbL) for the OSM-sourced
points. Points with weak or single sources, and the open data questions, are listed in **`TODO.md`**.

### Data model

```ts
type Place = {
  id: string; name: string; state: string; lat: number; lng: number;
  category: 'temples'|'beaches'|'forts'|'hills'|'heritage'|'wildlife';  // primary category
  subcategories: string[];  // namespaced, e.g. ['temples/jyotirlinga', 'temples/char-dham']
  blurb?: string;
  countsAs?: string;        // disputed claimants share a key and count once
};
type Visit = { placeId: string; visitedOn?: string; note?: string; photoId?: string; createdAt: number };
```

A place counts toward **every category its subcategories belong to**. For example, Red Fort is both `forts/mughal`
and `heritage/unesco`, and Konark counts under both Heritage and Temples.

### Disputed sites

All claimants are on the map and share a `countsAs` key, so "X of 12 Jyotirlingas" stays correct:

| Jyotirlinga | Claimants |
|---|---|
| Vaidyanath | Deoghar (Jharkhand), Parli (Maharashtra) |
| Nageshwar | Dwarka (Gujarat), Aundha (Maharashtra), Jageshwar (Uttarakhand) |
| Bhimashankar | Pune district (Maharashtra), Kamrup (Assam) |

## How the stats work

All calculations are pure functions in `src/lib/stats.ts` and are covered by tests.

- **"% of India explored"** = places visited ÷ all places in the curated list, with disputed claimants counted once.
- **Category %** ("of all temples in India") = places visited in that category ÷ places in that category. The app
  says that these percentages are based on its own curated list, since no list of India's temples could be complete.
- **Rounding**: you only see 0% when nothing is visited and 100% when everything is.
- **States & UTs** = distinct states among visited places, out of 36.
- **Places visited** counts pins, so visiting both Vaidyanath claimants adds 2 here but only 1 toward the %.
- **Notes**: a note is *completed* once its monument is visited **with a photo**. A visit without a photo turns the
  card to colour but doesn't count. Wallet value = the sum of completed notes (₹880 maximum).

## Storage and adding a backend later

All user data goes through one interface, `StorageAdapter` (`src/lib/storage/types.ts`):

```ts
interface StorageAdapter {
  loadVisits(): Promise<Visit[]>;   saveVisit(v: Visit): Promise<void>;   deleteVisit(placeId: string): Promise<void>;
  savePhoto(id: string, blob: Blob): Promise<void>;   getPhoto(id: string): Promise<Blob | undefined>;
  deletePhoto(id: string): Promise<void>;   listPhotoIds(): Promise<string[]>;   clearAll(): Promise<void>;
}
```

- **v1 (`localAdapter.ts`)** stores visits in `localStorage` (they're small) and photo blobs in IndexedDB through
  Dexie. UI state (the current filter and tab) goes in a separate `localStorage` key through Zustand `persist`.
- **To add Supabase or Firebase**: implement the interface (for example, visits in a `visits` table keyed by
  `user_id + place_id`, and photos in object storage under `user_id/photo_id.jpg`), then swap the export in
  `src/lib/storage/index.ts`. The UI, stats and backup code don't need to change.

If a save fails (for example, storage is full or blocked in private browsing), the UI rolls the change back and shows
a message instead of pretending it worked.

### Backup format

A `.zip` containing `data.json` (`{ app: "bharat-explorer", version: 1, exportedAt, visits }`) and
`photos/<photoId>.jpg`. Imports are strictly validated: wrong app or a newer version is refused, fields are checked,
only `data.json` and `photos/*.jpg` with real JPEG or PNG content are extracted, and visits for places no longer on
the list are skipped.

- **Merge** keeps everything you have and only fills in missing dates, notes or photos from the backup.
- **Replace** makes the device match the backup exactly.

The import screen previews what each option will change before you choose.

## Currency notes disclaimer

The notes tab is a game inspired by the monuments on the back of the Mahatma Gandhi (New) Series notes: ₹10 Konark
Sun Temple, ₹20 Ellora Caves, ₹50 Hampi with Chariot, ₹100 Rani ki Vav, ₹200 Sanchi Stupa and ₹500 Red Fort.
The cards are deliberately **not** banknote-like:

- trading-card proportions;
- no portrait, issuer wording or serial numbers, and no security features;
- the background lines are map contours;
- every card says "Collector's card · Not currency";
- the monument outlines were drawn for this app, not traced.

The withdrawn ₹2000 note is not included.

## Accessibility

- Keyboard: a skip link, focusable pins (Enter or Space opens one), Escape closes sheets and dialogs, and the
  arrow keys switch tabs.
- Screen readers: pins have labels such as "Kedarnath, Uttarakhand: visited, photo verified", progress bars expose
  their values, and changing stats are announced.
- Text contrast meets WCAG AA. The build was checked with axe-core on every screen (map, place sheet, stats panel,
  notes, backup dialog) with zero violations.
- Animations are skipped when the device is set to reduce motion.

## Project structure

```
src/
  App.tsx                   layout, tabs, legend
  components/               MapView, FilterBar, StatsStrip, PlaceSheet, NotesPage, NoteCard,
                            NoteMotifs, DataPanel, Header, Toast, ErrorBoundary, ProgressBar
  data/                     places.json, india-states.topo.json, taxonomy.ts, notes.ts
  lib/                      stats.ts, filter.ts, backup.ts, backupActions.ts, image.ts, photos.ts,
                            usePhotoUpload.tsx, pwa.ts, storage/
  store/useStore.ts         Zustand store (visits, filter, selection, tab, notices)
scripts/data/               coordinate verification pipeline
TODO.md                     data that needs a human check
```

## Tests

`npm test` runs 43 unit tests:

- **stats**: tallies, disputed sites, places in several categories, rounding, headline sentences, the acceptance case
  (Ashtavinayak "X of 8" and the temples % for 0 to 8 visits), note collection and wallet value, and checks that the
  real data has 8, 12 and 4 places in the right lists with valid state names;
- **backup**: validation, merge and replace planning, a full export-then-import round trip, and rejection of bad files;
- **misc**: photo resize sizes and filters.
