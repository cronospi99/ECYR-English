/* What a map brings to the conductor: its own tune, harmony, groove and answers. One file per map, listed in maps.ts. */
import type { FeedbackEvent } from '../feedback';
import type { Band } from './arrange';
import type { RiverState } from './engine';
import type { Section, SectionId, Style } from './score';
import type { Inst, Rig } from './synth';

/** What a map may use to answer an event of the game. Notes are snapped to the harmony sounding. */
export interface Fx {
  rig: Rig;
  now: number;
  /** The next sixteenth of the grid. */
  t: number;
  after(t: number, sixteenths: number): number;
  say(inst: Inst, t: number, midi: number, dur: number, vel: number, pan?: number): void;
  sayTone(inst: Inst, t: number, tone: number, floor: number, dur: number, vel: number, pan?: number): void;
  /** A note of the suspended chord: the third gives way to the fourth. */
  saySus(inst: Inst, t: number, degree: 0 | 1 | 2, floor: number, dur: number, vel: number, pan?: number): void;
  touch(kind: 'brass' | 'wood' | 'water' | 'soft', peak?: number): void;
  duck(seconds: number, depth?: number): void;
  bell(now: number): void;
  bucket(now: number, strength: number): void;
  screech(now: number, force: number): void;
  /** The bar slows down and recovers (maps with `drag`). */
  drag(): void;
}

export interface MapScore {
  /** Tempo and swing; null: the style the caller picked (the river). */
  style: Style | null;
  sections: Record<SectionId, Section>;
  /** Eight bars, looped after the win. */
  victory: Section;
  /** The eight notes the right answers spell, one each. */
  spell: readonly number[];
  /** Low note and chord of the stroke that turns to the ending. */
  finale: { bass: number; chord: readonly number[] };
  /** Level of the water bed and of the band. */
  water: number;
  gain(style: string): number;
  /** The layers the board asks for (only in the game and the victory). */
  layers(state: RiverState | null, actions: readonly string[]): Set<string>;
  /** Writes one half bar. */
  arrange(b: Band): void;
  /** Semitones the whole score is raised by, for this state. */
  shift?(state: RiverState): number;
  /** The brake bites: tempo factors for the next half bars. */
  drag?: readonly number[];
  /** Own answer to an event; true = the conductor's usual one is not played. */
  answer?(event: FeedbackEvent, data: { id?: string; say?: string }, fx: Fx): boolean;
}
