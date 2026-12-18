import type { Place } from '../types';
import raw from './places.json';

/** Static, curated place list. Kept separate from user data, which lives behind the storage adapter. */
export const PLACES = raw as Place[];
export const placeById: Record<string, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p]));

