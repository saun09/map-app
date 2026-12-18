export type Category = 'temples' | 'beaches' | 'forts' | 'hills' | 'heritage' | 'wildlife';

export type Place = {
  id: string;
  name: string;
  state: string;
  lat: number;
  lng: number;
  /** Primary category: decides the pin's group. A place also counts toward every category its subcategories belong to. */
  category: Category;
  /** Namespaced ids like "temples/jyotirlinga" or "heritage/unesco". */
  subcategories: string[];
  blurb?: string;
  /**
   * Disputed sites (e.g. the Vaidyanath Jyotirlinga) share a countsAs key. Stats count each key once,
   * so "X of 12 Jyotirlingas" stays correct whichever claimant you visit.
   */
  countsAs?: string;
};

export type Visit = {
  placeId: string;
  visitedOn?: string;
  note?: string;
  photoId?: string;
  createdAt: number;
};

/** The active map filter. */
export type Filter =
  | { kind: 'all' }
  | { kind: 'category'; category: Category }
  | { kind: 'sub'; category: Category; sub: string };
