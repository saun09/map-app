import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import type { Place, Visit } from '../types';
import { inCategory, inSub } from './filter';
import { categoryHeadline, exploredHeadline, filterStats, globalStats, pct, subLine, tally } from './stats';

const visit = (placeId: string, extra: Partial<Visit> = {}): Visit => ({ placeId, createdAt: 1, ...extra });
const visitsOf = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, visit(id)]));

const P = (id: string, state: string, subcategories: string[], countsAs?: string): Place => ({
  id, name: id, state, lat: 0, lng: 0, category: subcategories[0].split('/')[0] as Place['category'], subcategories, countsAs,
});

// small synthetic list: 3 Jyotirlinga slots, one of them with two disputed claimants
const fixture: Place[] = [
  P('somnath', 'Gujarat', ['temples/jyotirlinga']),
  P('deoghar', 'Jharkhand', ['temples/jyotirlinga'], 'jl/vaidyanath'),
  P('parli', 'Maharashtra', ['temples/jyotirlinga'], 'jl/vaidyanath'),
  P('morgaon', 'Maharashtra', ['temples/ashtavinayak']),
  P('red-fort', 'Delhi', ['forts/mughal', 'heritage/unesco']),
  P('konark', 'Odisha', ['heritage/unesco', 'temples/famous']),
];

describe('pct', () => {
  it('rounds normally in the middle', () => {
    expect(pct({ done: 3, total: 39 })).toBe(8);
    expect(pct({ done: 1, total: 2 })).toBe(50);
  });
  it('never shows 0% once something is done, or 100% before everything is', () => {
    expect(pct({ done: 1, total: 500 })).toBe(1);
    expect(pct({ done: 499, total: 500 })).toBe(99);
  });
  it('handles empty and complete sets', () => {
    expect(pct({ done: 0, total: 0 })).toBe(0);
    expect(pct({ done: 0, total: 10 })).toBe(0);
    expect(pct({ done: 10, total: 10 })).toBe(100);
  });
});

describe('tally', () => {
  const jl = fixture.filter((p) => inSub(p, 'temples/jyotirlinga'));
  it('counts disputed claimants as one unit', () => {
    expect(tally(jl, {})).toEqual({ done: 0, total: 2 });
  });
  it('marks the unit done if either claimant is visited', () => {
    expect(tally(jl, visitsOf('parli'))).toEqual({ done: 1, total: 2 });
    expect(tally(jl, visitsOf('deoghar'))).toEqual({ done: 1, total: 2 });
  });
  it('does not double count when both claimants are visited', () => {
    expect(tally(jl, visitsOf('parli', 'deoghar', 'somnath'))).toEqual({ done: 2, total: 2 });
  });
  it('ignores visits to places outside the set', () => {
    expect(tally(jl, visitsOf('red-fort'))).toEqual({ done: 0, total: 2 });
  });
});

describe('multi-category places', () => {
  it('count toward every category their subcategories belong to', () => {
    const konark = fixture.find((p) => p.id === 'konark')!;
    expect(inCategory(konark, 'heritage')).toBe(true);
    expect(inCategory(konark, 'temples')).toBe(true);
    expect(inCategory(konark, 'forts')).toBe(false);
  });
});

describe('globalStats', () => {
  it('reports zeros for a new user', () => {
    expect(globalStats(fixture, {})).toEqual({
      explored: { done: 0, total: 5 }, exploredPct: 0, statesCovered: 0, statesTotal: 36, placesVisited: 0, verified: 0,
    });
  });
  it('counts states, places, units and photo-verified visits', () => {
    const visits = {
      ...visitsOf('parli', 'deoghar', 'morgaon'),
      'red-fort': visit('red-fort', { photoId: 'p1' }),
      ghost: visit('ghost', { photoId: 'p2' }), // stale id not in the list
    };
    const g = globalStats(fixture, visits);
    expect(g.placesVisited).toBe(4); // pins
    expect(g.explored).toEqual({ done: 3, total: 5 }); // vaidyanath counted once
    expect(g.exploredPct).toBe(60);
    expect(g.statesCovered).toBe(3); // Jharkhand, Maharashtra, Delhi
    expect(g.verified).toBe(1); // ghost ignored
  });
});

describe('sentences', () => {
  it('builds the category headline', () => {
    expect(categoryHeadline('temples', { done: 3, total: 39 })).toBe("You've visited 8% of all temples in India");
    expect(categoryHeadline('temples', { done: 0, total: 39 })).toBe("You haven't visited any temples yet");
    expect(categoryHeadline('forts', { done: 17, total: 17 })).toMatch(/every one/);
  });
  it('builds the subcategory line with the right plural', () => {
    expect(subLine('temples/jyotirlinga', { done: 3, total: 12 })).toBe('3 of 12 Jyotirlingas');
    expect(subLine('temples/ashtavinayak', { done: 1, total: 8 })).toBe('1 of 8 Ashtavinayak shrines');
  });
  it('builds the explored headline', () => {
    expect(exploredHeadline({ done: 12, total: 112 })).toBe("You've explored 11% of India");
  });
});

describe('filterStats', () => {
  it('in sub mode shows the category headline and the sub line', () => {
    const s = filterStats(fixture, visitsOf('parli'), { kind: 'sub', category: 'temples', sub: 'temples/jyotirlinga' });
    expect(s.detail).toBe('1 of 2 Jyotirlingas');
    expect(s.scope).toEqual({ done: 1, total: 2 });
    expect(s.breakdown.find((r) => r.active)?.id).toBe('temples/jyotirlinga');
  });
  it('in category mode highlights the list with most progress', () => {
    const s = filterStats(fixture, visitsOf('morgaon'), { kind: 'category', category: 'temples' });
    expect(s.detail).toBe('1 of 1 Ashtavinayak shrine');
  });
  it('in all mode breaks down by category', () => {
    const s = filterStats(fixture, visitsOf('red-fort'), { kind: 'all' });
    expect(s.breakdown.map((r) => r.id)).toEqual(['temples', 'beaches', 'forts', 'hills', 'heritage', 'wildlife']);
    expect(s.breakdown.find((r) => r.id === 'heritage')?.tally).toEqual({ done: 1, total: 2 });
  });
});

// ── acceptance criteria against the real curated list ─────────────────────
describe('curated list (acceptance)', () => {
  const ashta = PLACES.filter((p) => inSub(p, 'temples/ashtavinayak')).map((p) => p.id);

  it('has exactly 8 Ashtavinayak, 12 Jyotirlinga slots and 4 Char Dham', () => {
    expect(ashta).toHaveLength(8);
    expect(tally(PLACES.filter((p) => inSub(p, 'temples/jyotirlinga')), {}).total).toBe(12);
    expect(tally(PLACES.filter((p) => inSub(p, 'temples/char-dham')), {}).total).toBe(4);
  });

  it('marking Ashtavinayak places updates "X of 8" and the temples %', () => {
    const temples = tally(PLACES.filter((p) => inCategory(p, 'temples')), {}).total;
    for (let n = 0; n <= 8; n++) {
      const visits = visitsOf(...ashta.slice(0, n));
      const s = filterStats(PLACES, visits, { kind: 'sub', category: 'temples', sub: 'temples/ashtavinayak' });
      expect(s.detail).toBe(`${n} of 8 Ashtavinayak shrines`);
      expect(s.headline).toBe(
        n === 0 ? "You haven't visited any temples yet" : `You've visited ${pct({ done: n, total: temples })}% of all temples in India`,
      );
    }
    // 3 of 39 temples → 8%, the example from the brief
    expect(temples).toBe(39);
    expect(filterStats(PLACES, visitsOf(...ashta.slice(0, 3)), { kind: 'category', category: 'temples' }).headline).toBe(
      "You've visited 8% of all temples in India",
    );
  });

  it('Kedarnath counts toward both Jyotirlinga and Char Dham', () => {
    const v = visitsOf('kedarnath');
    expect(tally(PLACES.filter((p) => inSub(p, 'temples/jyotirlinga')), v).done).toBe(1);
    expect(tally(PLACES.filter((p) => inSub(p, 'temples/char-dham')), v).done).toBe(1);
    expect(tally(PLACES.filter((p) => inCategory(p, 'temples')), v).done).toBe(1);
  });

  it('every place uses a known subcategory and a valid state name', async () => {
    const { subById } = await import('../data/taxonomy');
    const topo = (await import('../data/india-states.topo.json')).default as unknown as {
      objects: { states: { geometries: { properties: { name: string } }[] } };
    };
    const stateNames = new Set(topo.objects.states.geometries.map((g) => g.properties.name));
    expect(stateNames.size).toBe(36);
    for (const p of PLACES) {
      for (const s of p.subcategories) expect(subById[s], `${p.id}: ${s}`).toBeDefined();
      expect(stateNames.has(p.state), `${p.id}: ${p.state}`).toBe(true);
    }
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
  });
});

describe('currency notes collection', async () => {
  const { NOTES } = await import('../data/notes');
  const { placeById } = await import('../data/places');
  const { noteCollection, noteStatus } = await import('./stats');
  const withPhoto = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, visit(id, { photoId: `ph-${id}` })]));

  it('every note points at a real place', () => {
    expect(NOTES.map((n) => n.value)).toEqual([10, 20, 50, 100, 200, 500]);
    for (const n of NOTES) expect(placeById[n.placeId], n.placeId).toBeDefined();
  });

  it('a visit without a photo is visited, not completed', () => {
    expect(noteStatus('konark', {})).toBe('unvisited');
    expect(noteStatus('konark', visitsOf('konark'))).toBe('visited');
    expect(noteStatus('konark', withPhoto('konark'))).toBe('completed');
  });

  it('adds up the wallet from completed notes only', () => {
    const visits = { ...withPhoto('konark', 'hampi', 'red-fort'), ...visitsOf('sanchi') };
    expect(noteCollection(NOTES, visits)).toEqual({ completed: 3, total: 6, walletValue: 560, maxValue: 880, allDone: false });
  });

  it('is all done when every note has a photo', () => {
    const c = noteCollection(NOTES, withPhoto(...NOTES.map((n) => n.placeId)));
    expect(c).toMatchObject({ completed: 6, walletValue: 880, allDone: true });
  });
});
