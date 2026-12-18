import { CATEGORIES, categoryById, subById } from '../data/taxonomy';
import type { Category, Filter, Place, Visit } from '../types';
import { inCategory, inSub } from './filter';

export type Tally = { done: number; total: number };
export type Visits = Record<string, Visit>;

/**
 * Counts distinct "units" in a set of places. Disputed claimants share a countsAs key and count once;
 * a unit is done if any of its claimants has been visited.
 */
export function tally(places: Place[], visits: Visits): Tally {
  const units = new Map<string, boolean>();
  for (const p of places) {
    const key = p.countsAs ?? p.id;
    units.set(key, (units.get(key) ?? false) || !!visits[p.id]);
  }
  let done = 0;
  for (const v of units.values()) if (v) done++;
  return { done, total: units.size };
}

/**
 * Whole-number percentage that never misleads at the ends: 0% only when nothing is done,
 * 100% only when everything is (1 of 200 shows 1%, 199 of 200 shows 99%).
 */
export function pct({ done, total }: Tally): number {
  if (!total || done <= 0) return 0;
  if (done >= total) return 100;
  return Math.min(99, Math.max(1, Math.round((done / total) * 100)));
}

// ── global stats ──────────────────────────────────────────────────────────

export type GlobalStats = {
  /** Distinct units visited out of all units in the curated list. */
  explored: Tally;
  exploredPct: number;
  statesCovered: number;
  statesTotal: number;
  /** Individual places (pins) visited, including every disputed claimant visited. */
  placesVisited: number;
  /** Visits proven with a photo. */
  verified: number;
};

export const STATES_TOTAL = 36; // 28 states + 8 union territories

export function globalStats(places: Place[], visits: Visits): GlobalStats {
  const explored = tally(places, visits);
  const states = new Set<string>();
  let placesVisited = 0;
  let verified = 0;
  // only count visits for places that exist in the list (ignores stale ids from old backups)
  for (const p of places) {
    const v = visits[p.id];
    if (!v) continue;
    placesVisited++;
    states.add(p.state);
    if (v.photoId) verified++;
  }
  return {
    explored,
    exploredPct: pct(explored),
    statesCovered: states.size,
    statesTotal: STATES_TOTAL,
    placesVisited,
    verified,
  };
}

// ── sentences ─────────────────────────────────────────────────────────────

/** "You've visited 8% of all temples in India" (with friendly zero / complete variants). */
export function categoryHeadline(category: Category, t: Tally): string {
  const noun = categoryById[category].noun;
  if (t.done === 0) return `You haven't visited any ${noun} yet`;
  if (t.done >= t.total) return `You've visited every one of India's ${noun} on the list!`;
  return `You've visited ${pct(t)}% of all ${noun} in India`;
}

/** "3 of 12 Jyotirlingas", "1 of 4 Char Dham shrines". */
export function subLine(subId: string, t: Tally): string {
  const [one, many] = subById[subId].noun;
  return `${t.done} of ${t.total} ${t.total === 1 ? one : many}`;
}

export function exploredHeadline(t: Tally): string {
  if (t.done === 0) return "Your atlas is blank. Tap a pin to log your first place";
  if (t.done >= t.total) return "You've explored every place on the map!";
  return `You've explored ${pct(t)}% of India`;
}

// ── per-filter stats ──────────────────────────────────────────────────────

export type BreakdownRow = { id: string; label: string; tally: Tally; pct: number; active: boolean };

export type FilterStats = {
  headline: string;
  /** Secondary line, e.g. "3 of 12 Jyotirlingas". */
  detail: string;
  /** Tally for what the map currently shows. */
  scope: Tally;
  breakdownTitle: string;
  breakdown: BreakdownRow[];
};

const row = (id: string, label: string, t: Tally, active = false): BreakdownRow => ({ id, label, tally: t, pct: pct(t), active });

export function filterStats(places: Place[], visits: Visits, filter: Filter): FilterStats {
  if (filter.kind === 'all') {
    const scope = tally(places, visits);
    return {
      headline: exploredHeadline(scope),
      detail: `${scope.done} of ${scope.total} places across ${CATEGORIES.length} categories`,
      scope,
      breakdownTitle: 'By category',
      breakdown: CATEGORIES.map((c) => row(c.id, c.label, tally(places.filter((p) => inCategory(p, c.id)), visits))),
    };
  }

  const cat = categoryById[filter.category];
  const catTally = tally(places.filter((p) => inCategory(p, cat.id)), visits);
  const subs = cat.subs.map((s) =>
    row(s.id, s.label, tally(places.filter((p) => inSub(p, s.id)), visits), filter.kind === 'sub' && filter.sub === s.id),
  );

  let detailRow: BreakdownRow;
  if (filter.kind === 'sub') {
    detailRow = subs.find((r) => r.active)!;
  } else {
    // highlight the subcategory with most progress (first one if nothing is visited yet)
    detailRow = subs.reduce((best, r) => (r.tally.done > best.tally.done ? r : best), subs[0]);
  }

  return {
    headline: categoryHeadline(cat.id, catTally),
    detail: subLine(detailRow.id, detailRow.tally),
    scope: filter.kind === 'sub' ? detailRow.tally : catTally,
    breakdownTitle: `${cat.label} by list`,
    breakdown: subs,
  };
}

// ── currency notes collection ─────────────────────────────────────────────

export type NoteStatus = 'unvisited' | 'visited' | 'completed';

/** A note is "completed" once its place is visited with a photo (the note has been recreated). */
export function noteStatus(placeId: string, visits: Visits): NoteStatus {
  const v = visits[placeId];
  if (!v) return 'unvisited';
  return v.photoId ? 'completed' : 'visited';
}

export type Collection = {
  completed: number;
  total: number;
  /** Sum of completed denominations. */
  walletValue: number;
  maxValue: number;
  allDone: boolean;
};

export function noteCollection(notes: { value: number; placeId: string }[], visits: Visits): Collection {
  let completed = 0;
  let walletValue = 0;
  let maxValue = 0;
  for (const n of notes) {
    maxValue += n.value;
    if (noteStatus(n.placeId, visits) === 'completed') {
      completed++;
      walletValue += n.value;
    }
  }
  return { completed, total: notes.length, walletValue, maxValue, allDone: notes.length > 0 && completed === notes.length };
}
