import type { Category } from '../types';

export type SubcategoryDef = {
  id: string;
  label: string;
  /** Singular/plural nouns for sentences like "3 of 12 Jyotirlingas". */
  noun: [singular: string, plural: string];
};

export type CategoryDef = {
  id: Category;
  label: string;
  /** Used in "You've visited 8% of all temples in India". */
  noun: string;
  glyph: string;
  subs: SubcategoryDef[];
};

export const CATEGORIES: CategoryDef[] = [
  {
    id: 'temples', label: 'Temples', noun: 'temples', glyph: '🛕',
    subs: [
      { id: 'temples/ashtavinayak', label: 'Ashtavinayak', noun: ['Ashtavinayak shrine', 'Ashtavinayak shrines'] },
      { id: 'temples/jyotirlinga', label: 'Jyotirlinga', noun: ['Jyotirlinga', 'Jyotirlingas'] },
      { id: 'temples/char-dham', label: 'Chota Char Dham', noun: ['Char Dham shrine', 'Char Dham shrines'] },
      { id: 'temples/famous', label: 'Famous Temples', noun: ['famous temple', 'famous temples'] },
    ],
  },
  {
    id: 'beaches', label: 'Beaches', noun: 'beaches', glyph: '🏖',
    subs: [
      { id: 'beaches/west-coast', label: 'West Coast', noun: ['West Coast beach', 'West Coast beaches'] },
      { id: 'beaches/kerala', label: 'Kerala', noun: ['Kerala beach', 'Kerala beaches'] },
      { id: 'beaches/east-coast', label: 'East Coast', noun: ['East Coast beach', 'East Coast beaches'] },
      { id: 'beaches/islands', label: 'Islands', noun: ['island beach', 'island beaches'] },
    ],
  },
  {
    id: 'forts', label: 'Forts', noun: 'forts', glyph: '🏰',
    subs: [
      { id: 'forts/rajasthan', label: 'Rajasthan', noun: ['Rajasthan fort', 'Rajasthan forts'] },
      { id: 'forts/maratha', label: 'Maratha', noun: ['Maratha fort', 'Maratha forts'] },
      { id: 'forts/mughal', label: 'Mughal', noun: ['Mughal fort', 'Mughal forts'] },
      { id: 'forts/deccan', label: 'Deccan', noun: ['Deccan fort', 'Deccan forts'] },
    ],
  },
  {
    id: 'hills', label: 'Hills & Mountains', noun: 'hills & mountains', glyph: '⛰',
    subs: [
      { id: 'hills/himalayan', label: 'Himalayan', noun: ['Himalayan destination', 'Himalayan destinations'] },
      { id: 'hills/western-ghats-south', label: 'Western Ghats & South', noun: ['southern hill station', 'southern hill stations'] },
      { id: 'hills/northeast', label: 'Northeast', noun: ['Northeast hill destination', 'Northeast hill destinations'] },
    ],
  },
  {
    id: 'heritage', label: 'Heritage', noun: 'heritage sites', glyph: '🏛',
    subs: [
      { id: 'heritage/unesco', label: 'UNESCO Sites', noun: ['UNESCO site', 'UNESCO sites'] },
      { id: 'heritage/palaces', label: 'Palaces & Monuments', noun: ['palace or monument', 'palaces & monuments'] },
    ],
  },
  {
    id: 'wildlife', label: 'Wildlife', noun: 'wildlife parks', glyph: '🐅',
    subs: [
      { id: 'wildlife/national-parks', label: 'National Parks & Tiger Reserves', noun: ['national park', 'national parks'] },
    ],
  },
];

export const categoryById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<Category, CategoryDef>;

export const subById: Record<string, SubcategoryDef & { category: Category }> = Object.fromEntries(
  CATEGORIES.flatMap((c) => c.subs.map((s) => [s.id, { ...s, category: c.id }])),
);

/** Category a namespaced subcategory id belongs to ("forts/mughal" → "forts"). */
export const categoryOfSub = (sub: string) => sub.split('/')[0] as Category;
