/* The score as pure data: tempo, chords, the theme and its form. Original composition for the river puzzle:
   D minor with dorian and phrygian colour, 84 bpm written in long values so it feels half as fast. */
export const BPM = 84;
export const S16 = 60 / BPM / 4;
/** Sixteenths per half bar: the unit at which the arrangement may change. */
export const SLOT = 8;

export interface Chord { name: string; root: number; tones: readonly number[]; scale: readonly number[] }
const c = (name: string, root: number, tones: number[], scale: number[]): Chord => ({ name, root, tones, scale });
const DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10];
const PHD = [0, 1, 4, 5, 7, 8, 10], LOC = [0, 1, 3, 5, 6, 8, 10], MEL = [0, 2, 3, 5, 7, 9, 11], ION = [0, 2, 4, 5, 7, 9, 11];

export const CHORDS = {
  Dm9: c('Dm9', 2, [0, 3, 7, 10, 14], DOR),
  Bbmaj7: c('Bbmaj7', 10, [0, 4, 7, 11, 14], LYD),
  Gm9: c('Gm9', 7, [0, 3, 7, 10, 14], DOR),
  A7b9: c('A7b9', 9, [0, 4, 7, 10, 13], PHD),
  'Dm9/F': c('Dm9/F', 2, [3, 7, 10, 14, 12], DOR),
  'Ebmaj7#11': c('Ebmaj7#11', 3, [0, 4, 7, 11, 18], LYD),
  Em7b5: c('Em7b5', 4, [0, 3, 6, 10], LOC),
  A7sus: c('A7sus', 9, [0, 5, 7, 10], PHD),
  Bbmaj9: c('Bbmaj9', 10, [0, 4, 7, 11, 14], LYD),
  C13: c('C13', 0, [0, 4, 7, 10, 21], MIX),
  Am7: c('Am7', 9, [0, 3, 7, 10], AEO),
  Dm7: c('Dm7', 2, [0, 3, 7, 10], DOR),
  G9: c('G9', 7, [0, 4, 7, 10, 14], MIX),
  Gm7: c('Gm7', 7, [0, 3, 7, 10], DOR),
  Ebmaj7: c('Ebmaj7', 3, [0, 4, 7, 11], LYD),
  Dmmaj7: c('Dm(maj7)', 2, [0, 3, 7, 11, 14], MEL),
  Dm6: c('Dm6', 2, [0, 3, 7, 9, 14], DOR),
  'Bbmaj7#11': c('Bbmaj7#11', 10, [0, 4, 7, 11, 18], LYD),
  // the resolution: the same theme, in major
  Dmaj9: c('Dmaj9', 2, [0, 4, 7, 11, 14], ION),
  Gmaj7: c('Gmaj7', 7, [0, 4, 7, 11], LYD),
  Em9: c('Em9', 4, [0, 3, 7, 10, 14], DOR),
  A13: c('A13', 9, [0, 4, 7, 10, 21], MIX),
} as const;
export type ChordId = keyof typeof CHORDS;

/** [start in sixteenths inside the bar, length in sixteenths, midi] */
export type Note = readonly [number, number, number];
export interface Section { chords: readonly ChordId[]; tune: readonly (readonly Note[])[] }

export const SECTIONS = {
  /** The theme: a rising fifth that steps down, answered and sequenced. */
  A: {
    chords: ['Dm9', 'Bbmaj7', 'Gm9', 'A7b9', 'Dm9/F', 'Ebmaj7#11', 'Em7b5', 'A7sus'],
    tune: [
      [[0, 6, 69], [6, 6, 76], [12, 4, 74]], [[0, 8, 69], [8, 8, 65]], [[0, 6, 67], [6, 6, 74], [12, 4, 72]], [[0, 8, 70], [8, 8, 73]],
      [[0, 4, 69], [4, 4, 74], [8, 8, 76]], [[0, 6, 74], [6, 6, 67], [12, 4, 69]], [[0, 6, 70], [6, 6, 67], [12, 4, 64]], [[0, 8, 64], [8, 8, 62]],
    ],
  },
  B: {
    chords: ['Bbmaj9', 'C13', 'Am7', 'Dm7', 'G9', 'Gm7', 'Ebmaj7', 'A7b9'],
    tune: [
      [[0, 8, 77], [8, 8, 74]], [[0, 6, 76], [6, 10, 69]], [[0, 6, 72], [6, 6, 76], [12, 4, 74]], [[0, 16, 69]],
      [[0, 6, 71], [6, 6, 74], [12, 4, 77]], [[0, 8, 74], [8, 8, 70]], [[0, 6, 67], [6, 10, 74]], [[0, 8, 73], [8, 8, 70]],
    ],
  },
  /** Bridge: one held colour per bar over a D that will not move. */
  C: {
    chords: ['Dmmaj7', 'Dm6', 'Bbmaj7#11', 'A7sus'],
    tune: [[[0, 16, 73]], [[0, 16, 71]], [[0, 8, 69], [8, 8, 76]], [[0, 8, 74], [8, 8, 76]]],
  },
} as const satisfies Record<string, Section>;
export type SectionId = keyof typeof SECTIONS;

export const VICTORY: readonly ChordId[] = ['Dmaj9', 'Gmaj7', 'Em9', 'A13', 'Dmaj9', 'Gmaj7', 'A13', 'Dmaj9'];

/** The motif a player spells out by getting sentences right: the first eight notes of the theme. */
export const MOTIF: readonly number[] = [69, 76, 74, 69, 65, 67, 74, 72];

/** What each correct action leaves in the music (ids of `ACTION_CUE`). */
export type Layer = 'bass' | 'wood' | 'ostinato' | 'viola' | 'harp' | 'ratchet' | 'mallet';
export const ACTION_LAYER: Record<string, { add?: Layer; drop?: Layer }> = {
  closeGate: { add: 'bass' }, reinforce: { add: 'wood' }, guide: { add: 'ostinato' }, cutRope: { add: 'viola' },
  crossBridge: { add: 'viola' }, recoverRope: { add: 'harp' }, placeCrank: { add: 'ratchet' },
  collectPlanks: { add: 'mallet' }, fetchPlanks: { add: 'mallet' }, untieGuide: { drop: 'ostinato' }, untieRaft: { drop: 'wood' },
};
