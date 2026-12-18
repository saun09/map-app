import { describe, expect, it } from 'vitest';
import { PLACES } from '../data/places';
import { filterKey, placesForFilter } from './filter';
import { fitWithin } from './image';

describe('fitWithin (photo resize)', () => {
  it('scales the long edge down to 1600 and keeps the aspect ratio', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(4032, 1960)).toEqual({ width: 1600, height: 778 });
  });
  it('never upscales small photos', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1600)).toEqual({ width: 1600, height: 1600 });
  });
});

describe('placesForFilter', () => {
  it('all shows every pin', () => {
    expect(placesForFilter(PLACES, { kind: 'all' })).toHaveLength(PLACES.length);
  });
  it('a subcategory shows exactly its pins (all claimants included)', () => {
    expect(placesForFilter(PLACES, { kind: 'sub', category: 'temples', sub: 'temples/ashtavinayak' })).toHaveLength(8);
    expect(placesForFilter(PLACES, { kind: 'sub', category: 'temples', sub: 'temples/jyotirlinga' })).toHaveLength(16);
  });
  it('a category includes places tagged into it from another primary category', () => {
    const ids = placesForFilter(PLACES, { kind: 'category', category: 'temples' }).map((p) => p.id);
    expect(ids).toContain('konark'); // primary: heritage
    expect(ids).toContain('kedarnath');
    expect(ids).not.toContain('red-fort');
  });
  it('filterKey is stable per filter', () => {
    expect(filterKey({ kind: 'all' })).toBe('all');
    expect(filterKey({ kind: 'category', category: 'forts' })).toBe('forts');
    expect(filterKey({ kind: 'sub', category: 'forts', sub: 'forts/mughal' })).toBe('forts/mughal');
  });
});
