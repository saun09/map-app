/**
 * Reverse-side motifs of the Mahatma Gandhi (New) Series, used as a collectible game.
 * Colours are game-card interpretations of each note's published base colour. These are
 * not banknote designs and reproduce no security features.
 */
export type NoteDef = {
  value: number;
  placeId: string;
  motif: string;
  /** Plain-language base colour of the real note, for alt text and the legend. */
  colorName: string;
  /** Card base colour and a deeper shade for accents. */
  color: string;
  deep: string;
  /** Text colour that passes contrast on `color`. */
  text: 'ink' | 'paper';
};

export const NOTES: NoteDef[] = [
  { value: 10, placeId: 'konark', motif: 'Konark Sun Temple', colorName: 'chocolate brown', color: '#8b5a3a', deep: '#5e3a22', text: 'paper' },
  { value: 20, placeId: 'ellora', motif: 'Ellora Caves', colorName: 'greenish yellow', color: '#c3c548', deep: '#7d7f1d', text: 'ink' },
  { value: 50, placeId: 'hampi', motif: 'Hampi with Chariot', colorName: 'fluorescent blue', color: '#4cb3d4', deep: '#1f7896', text: 'ink' },
  { value: 100, placeId: 'rani-ki-vav', motif: 'Rani ki Vav', colorName: 'lavender', color: '#b3a5d9', deep: '#6d5ca3', text: 'ink' },
  { value: 200, placeId: 'sanchi', motif: 'Sanchi Stupa', colorName: 'bright yellow', color: '#f2be35', deep: '#a9780a', text: 'ink' },
  { value: 500, placeId: 'red-fort', motif: 'Red Fort', colorName: 'stone grey', color: '#9a978f', deep: '#5e5b54', text: 'ink' },
];

export const noteByPlace: Record<string, NoteDef> = Object.fromEntries(NOTES.map((n) => [n.placeId, n]));
