/* Pure functions over the score: which notes belong where, and which chord each half bar has. */
import { CHORDS, SECTIONS, VICTORY, type Chord, type ChordId, type Note, type SectionId } from './score';

export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);
const pc = (m: number) => ((m % 12) + 12) % 12;
export const tonePcs = (c: Chord) => c.tones.map((i) => pc(c.root + i));
/** Every pitch class an effect may use while `c` sounds: chord tones and its scale. */
export const allowedPcs = (c: Chord) => new Set([...tonePcs(c), ...c.scale.map((i) => pc(c.root + i))]);

/** Nearest note to `midi` whose pitch class is in `set` (ties go down). */
export function snap(midi: number, set: ReadonlySet<number> | readonly number[]): number {
  const has = new Set(set);
  for (let d = 0; d < 7; d++) {
    if (has.has(pc(midi - d))) return midi - d;
    if (has.has(pc(midi + d))) return midi + d;
  }
  return midi;
}
/** Snaps `target` but keeps the melody's direction from `prev` (`dir` > 0 up, < 0 down, 0 stay). */
export function contour(prev: number, dir: number, target: number, set: ReadonlySet<number>): number {
  if (!dir) return snap(prev, set);
  let best = snap(target, set);
  if (Math.sign(best - prev) === Math.sign(dir)) return best;
  for (best = prev + Math.sign(dir); !set.has(pc(best)); best += Math.sign(dir));
  return best;
}
/** The chord's i-th tone (wrapping upwards by octaves), at or above `floor`. */
export function chordTone(c: Chord, i: number, floor: number): number {
  const n = c.tones.length, want = pc(c.root + c.tones[((i % n) + n) % n]!);
  return floor + pc(want - floor) + 12 * Math.floor(i / n);
}
export const bassNote = (c: Chord, floor = 36) => floor + pc(tonePcs(c)[0]! - floor);
/** A note that clashes: a semitone off a chord tone and outside the scale. */
export function offNote(c: Chord, near: number): number {
  const ok = allowedPcs(c);
  for (let d = 0; d < 12; d++) for (const m of [near + d, near - d]) if (!ok.has(pc(m))) return m;
  return near + 1;
}
/** Theme in the parallel major (D): F, B flat and C are raised. */
export const toMajor = (m: number) => ([5, 10, 0].includes(pc(m)) ? m + 1 : m);
/** The phrase played backwards, for rewinds. */
export const retrograde = (bars: readonly (readonly Note[])[]): number[] => bars.flatMap((b) => b.map((n) => n[2])).reverse();

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Lead = 'vibes' | 'piano' | 'celesta' | 'none';
export interface Slot {
  chord: Chord;
  /** Theme notes of the whole bar this half bar belongs to. */
  notes: readonly Note[];
  half: 0 | 1;
  bar: number;
  section: SectionId | 'V';
  lead: Lead;
}

/** The form, generated half bar by half bar from a seed: it always opens with the theme, then wanders A/B/bridge. */
export function createForm(seed: number) {
  const slots: Slot[] = [];
  const rand = rng(seed);
  let last: SectionId = 'C', count = 0, bar = 0;
  function extend() {
    let id: SectionId;
    if (count < 2) id = 'A';
    else if (count === 2) id = 'B';
    else {
      const r = rand();
      id = last === 'C' ? (r < 0.6 ? 'A' : 'B') : last === 'B' ? (r < 0.75 ? 'A' : 'C') : r < 0.35 ? 'A' : r < 0.75 ? 'B' : 'C';
    }
    const r = rand();
    const lead: Lead = count === 0 ? 'vibes' : r < 0.3 ? 'vibes' : r < 0.55 ? 'piano' : r < 0.72 ? 'celesta' : 'none';
    const s = SECTIONS[id];
    for (let b = 0; b < s.chords.length; b++, bar++) {
      for (const half of [0, 1] as const) slots.push({ chord: CHORDS[s.chords[b] as ChordId], notes: s.tune[b]!, half, bar, section: id, lead });
    }
    last = id;
    count++;
  }
  return {
    slot(i: number): Slot {
      while (i >= slots.length) extend();
      return slots[i]!;
    },
    /** From half bar `i` on, the theme resolves to the major. */
    resolve(i: number) {
      this.slot(i);
      slots.length = i;
      const theme = SECTIONS.A.tune;
      for (let n = 0; n < 64; n++) {
        const v = Math.floor(n / 2) % 8;
        slots.push({
          chord: CHORDS[VICTORY[v]!], half: (n % 2) as 0 | 1, bar: bar + Math.floor(n / 2), section: 'V', lead: 'celesta',
          notes: theme[v]!.map(([a, l, m]) => [a, l, toMajor(m)] as Note),
        });
      }
      bar += 32;
    },
  };
}
export type Form = ReturnType<typeof createForm>;
