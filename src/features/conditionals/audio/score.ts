/* The score as pure data: styles, chords, the tune and its form. Original composition for the river puzzle:
   D minor with dorian and phrygian colour. One hook (A4-E5-D5, A4-F4 / G4-D5-C5), played by two bands. */
/** The two ways the river can be played. The other maps carry their own style (arrange-<map>.ts). */
export type StyleId = 'swing' | 'machine';
export interface Style {
  bpm: number;
  /** Where the four sixteenths of a beat fall (0..1): unequal in swing, so off-beat eighths come late. */
  grid: readonly [number, number, number, number];
}
export const STYLES: Record<StyleId, Style> = {
  /** "Swing sombrio": an art deco club under the sea. */
  swing: { bpm: 116, grid: [0, 0.305, 0.61, 0.805] },
  /** "Maquina en marcha": straight eighths, gears and a habanera bass. */
  machine: { bpm: 104, grid: [0, 0.25, 0.5, 0.75] },
};
export const DEFAULT_STYLE: StyleId = 'machine';
/** Sixteenths per half bar: the unit at which the arrangement may change. */
export const SLOT = 8;

export interface Chord { name: string; root: number; tones: readonly number[]; scale: readonly number[] }
const c = (name: string, root: number, tones: number[], scale: number[]): Chord => ({ name, root, tones, scale });
const DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10];
const PHD = [0, 1, 4, 5, 7, 8, 10], LOC = [0, 1, 3, 5, 6, 8, 10], MEL = [0, 2, 3, 5, 7, 9, 11], ION = [0, 2, 4, 5, 7, 9, 11];

export const CHORDS = {
  Dm9: c('Dm9', 2, [0, 3, 7, 10, 14], DOR),
  Bbmaj7: c('Bbmaj7', 10, [0, 4, 7, 11, 14], LYD),
  Bbmaj9: c('Bbmaj9', 10, [0, 4, 7, 11, 14], LYD),
  Gm9: c('Gm9', 7, [0, 3, 7, 10, 14], DOR),
  A7b9: c('A7b9', 9, [0, 4, 7, 10, 13], PHD),
  'Ebmaj7#11': c('Ebmaj7#11', 3, [0, 4, 7, 11, 18], LYD),
  Em7b5: c('Em7b5', 4, [0, 3, 6, 10], LOC),
  A7sus: c('A7sus', 9, [0, 5, 7, 10], PHD),
  C13: c('C13', 0, [0, 4, 7, 10, 21], MIX),
  Am7: c('Am7', 9, [0, 3, 7, 10], AEO),
  Dm7: c('Dm7', 2, [0, 3, 7, 10], DOR),
  Ebmaj7: c('Ebmaj7', 3, [0, 4, 7, 11], LYD),
  Dmmaj7: c('Dm(maj7)', 2, [0, 3, 7, 11, 14], MEL),
  Dm6: c('Dm6', 2, [0, 3, 7, 9, 14], DOR),
  G9: c('G9', 7, [0, 4, 7, 10, 14], MIX),
  Fmaj7: c('Fmaj7', 5, [0, 4, 7, 11, 14], ION),
  'Bbmaj7#11': c('Bbmaj7#11', 10, [0, 4, 7, 11, 18], LYD),
  // the other maps
  D7b9: c('D7b9', 2, [0, 4, 7, 10, 13], PHD),
  Bbm6: c('Bbm6', 10, [0, 3, 7, 9], DOR),
  F9: c('F9', 5, [0, 4, 7, 10, 14], MIX),
  Gm6: c('Gm6', 7, [0, 3, 7, 9, 14], DOR),
  Cm9: c('Cm9', 0, [0, 3, 7, 10, 14], DOR),
  Cm6: c('Cm6', 0, [0, 3, 7, 9, 14], DOR),
  Eb9: c('Eb9', 3, [0, 4, 7, 10, 14], MIX),
  Ab9: c('Ab9', 8, [0, 4, 7, 10, 14], MIX),
  Am7b5: c('Am7b5', 9, [0, 3, 6, 10], LOC),
  Cmaj7: c('Cmaj7', 0, [0, 4, 7, 11, 14], ION),
  Bm7: c('Bm7', 11, [0, 3, 7, 10], AEO),
  D13: c('D13', 2, [0, 4, 7, 10, 21], MIX),
  G6: c('G6', 7, [0, 4, 7, 9, 14], ION),
  // the lock: E dorian by day, E major at sea
  B7b9: c('B7b9', 11, [0, 4, 7, 10, 13], PHD),
  Emaj9: c('Emaj9', 4, [0, 4, 7, 11, 14], ION),
  Amaj7: c('Amaj7', 9, [0, 4, 7, 11, 14], LYD),
  'C#m7': c('C#m7', 1, [0, 3, 7, 10], AEO),
  'F#m9': c('F#m9', 6, [0, 3, 7, 10, 14], DOR),
  B13: c('B13', 11, [0, 4, 7, 10, 21], MIX),
  // the ending: the same hook, in major
  Dmaj9: c('Dmaj9', 2, [0, 4, 7, 11, 14], ION),
  Gmaj7: c('Gmaj7', 7, [0, 4, 7, 11], LYD),
  Em9: c('Em9', 4, [0, 3, 7, 10, 14], DOR),
  A13: c('A13', 9, [0, 4, 7, 10, 21], MIX),
} as const;
export type ChordId = keyof typeof CHORDS;

/** [start in sixteenths inside the bar, length in sixteenths, midi] */
export type Note = readonly [number, number, number];
/** One or two chords per bar (the second takes the second half). */
export type Bar = readonly [ChordId] | readonly [ChordId, ChordId];
export interface Section { chords: readonly Bar[]; tune: readonly (readonly Note[])[] }

export const SECTIONS = {
  /** Drums and bass alone, with a pickup into the hook. */
  I: {
    chords: [['Dm9'], ['Dm9'], ['Ebmaj7#11'], ['A7b9']],
    tune: [[], [], [], [[14, 2, 69]]],
  },
  /** The hook, its answer, the hook again and the climb. */
  A: {
    chords: [['Dm9'], ['Bbmaj7'], ['Gm9'], ['A7b9'], ['Dm9'], ['Ebmaj7#11'], ['Em7b5', 'A7b9'], ['Dm9']],
    tune: [
      [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 2, 67], [2, 4, 74], [6, 6, 72]],
      [[0, 2, 67], [2, 4, 74], [6, 2, 72], [10, 2, 70], [12, 4, 69]], [[0, 2, 70], [2, 4, 73], [6, 6, 76]],
      [[0, 2, 69], [2, 4, 76], [6, 2, 74], [10, 2, 69], [12, 4, 65]], [[0, 2, 67], [2, 4, 74], [6, 6, 69]],
      [[0, 4, 79], [4, 2, 77], [6, 2, 76], [8, 2, 73], [10, 2, 76], [12, 4, 70]], [[0, 6, 74], [14, 2, 69]],
    ],
  },
  /** The push: a riff that climbs. */
  B: {
    chords: [['Bbmaj9'], ['C13'], ['Am7'], ['Dm7'], ['Gm9'], ['C13'], ['Ebmaj7'], ['A7sus', 'A7b9']],
    tune: [
      [[0, 2, 74], [2, 4, 77], [6, 4, 81], [10, 4, 79]], [[2, 4, 76], [6, 2, 79], [10, 2, 76], [12, 4, 72]],
      [[0, 2, 72], [2, 4, 76], [6, 4, 79], [10, 4, 76]], [[2, 6, 77], [10, 2, 74], [12, 4, 69]],
      [[0, 2, 70], [2, 4, 74], [6, 4, 77], [10, 4, 74]], [[2, 4, 79], [6, 4, 76], [10, 4, 72]],
      [[0, 2, 70], [2, 4, 74], [6, 8, 79]], [[0, 4, 74], [4, 4, 76], [8, 4, 73], [12, 4, 70]],
    ],
  },
  /** Bridge: the band thins out and breathes. */
  C: {
    chords: [['Dmmaj7'], ['Dm6'], ['Bbmaj7#11'], ['A7sus']],
    tune: [[[2, 10, 73]], [[2, 10, 71]], [[0, 8, 69], [10, 6, 76]], [[0, 6, 74], [6, 6, 76], [14, 2, 69]]],
  },
} as const satisfies Record<string, Section>;
export type SectionId = keyof typeof SECTIONS;

/** Small big band ending: the chords under the A tune turned major. */
export const VICTORY: readonly Bar[] = [['Dmaj9'], ['Gmaj7'], ['Em9'], ['A13'], ['Dmaj9'], ['Gmaj7'], ['Em9', 'A13'], ['Dmaj9']];

/** The motif a player spells out by getting sentences right: the first eight notes of the hook. */
export const MOTIF: readonly number[] = [69, 76, 74, 69, 65, 67, 74, 72];

/** What each correct action leaves in the music (ids of `ACTION_CUE`). */
export type Layer = 'bass' | 'wood' | 'ostinato' | 'viola' | 'harp' | 'ratchet' | 'mallet';
export const ACTION_LAYER: Record<string, { add?: Layer; drop?: Layer }> = {
  closeGate: { add: 'bass' }, reinforce: { add: 'wood' }, guide: { add: 'ostinato' }, cutRope: { add: 'viola' },
  crossBridge: { add: 'viola' }, recoverRope: { add: 'harp' }, placeCrank: { add: 'ratchet' },
  collectPlanks: { add: 'mallet' }, fetchPlanks: { add: 'mallet' }, untieGuide: { drop: 'ostinato' }, untieRaft: { drop: 'wood' },
};
