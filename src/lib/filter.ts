import { categoryOfSub } from '../data/taxonomy';
import type { Category, Filter, Place } from '../types';

export const inCategory = (p: Place, c: Category) =>
  p.category === c || p.subcategories.some((s) => categoryOfSub(s) === c);

export const inSub = (p: Place, sub: string) => p.subcategories.includes(sub);

export function placesForFilter(places: Place[], f: Filter): Place[] {
  switch (f.kind) {
    case 'all':
      return places;
    case 'category':
      return places.filter((p) => inCategory(p, f.category));
    case 'sub':
      return places.filter((p) => inSub(p, f.sub));
  }
}

export const filterKey = (f: Filter) => (f.kind === 'all' ? 'all' : f.kind === 'category' ? f.category : f.sub);
