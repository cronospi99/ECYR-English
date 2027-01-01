/* Pure functions over the score: which notes belong where, and which chord each half bar has. */
import { CHORDS, SECTIONS, VICTORY, type Bar, type Chord, type ChordId, type Note, type SectionId, type Style } from './score';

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

/** Time in seconds, from the start of the clock, of sixteenth `step` of a style. */
export function gridTime(step: number, style: Style): number {
  const beat = Math.floor(step / 4);
  return (60 / style.bpm) * (beat + style.grid[step - beat * 4]!);
}
/** First sixteenth at or after `t` seconds. */
export function gridStep(t: number, style: Style): number {
  let n = Math.max(0, Math.floor(t / (60 / style.bpm)) * 4);
  while (gridTime(n, style) < t - 1e-6) n++;
  return n;
}

/** Who carries the tune: the style's main horn, its second voice, or nobody (the band grooves and answers). */
export type Lead = 'horn' | 'second' | 'none';
export interface Slot {
  chord: Chord;
  /** Theme notes of the whole bar this half bar belongs to. */
  notes: readonly Note[];
  half: 0 | 1;
  bar: number;
  section: SectionId | 'V';
  /** Bar inside the section, and how many it has. */
  barIn: number;
  bars: number;
  /** Which time round: A (first), A2 (answered), B, C (bridge), A3 (everybody back). */
  part: 'I' | 'A' | 'A2' | 'B' | 'C' | 'A3' | 'V';
  lead: Lead;
}

/** The form: intro, then rounds of A, A', B, (bridge), A with everybody. The seed varies who plays. */
export function createForm(seed: number, chords?: Record<SectionId, readonly Bar[]>) {
  const slots: Slot[] = [];
  const rand = rng(seed);
  let round = 0, bar = 0;
  function push(id: SectionId, part: Slot['part'], lead: Lead) {
    const s = { tune: SECTIONS[id].tune, chords: chords?.[id] ?? SECTIONS[id].chords };
    for (let b = 0; b < s.chords.length; b++, bar++) {
      const ids = s.chords[b]!;
      for (const half of [0, 1] as const) {
        slots.push({ chord: CHORDS[(ids[half] ?? ids[0]) as ChordId], notes: s.tune[b]!, half, bar, section: id, barIn: b, bars: s.chords.length, part, lead });
      }
    }
  }
  function extend() {
    if (!round) push('I', 'I', 'horn');
    const swap = round > 0 && rand() < 0.5;
    push('A', 'A', swap ? 'second' : 'horn');
    push('A', 'A2', swap ? 'horn' : 'second');
    push('B', 'B', 'horn');
    if (round === 0 || rand() < 0.6) push('C', 'C', 'second');
    push('A', 'A3', 'horn');
    round++;
  }
  return {
    slot(i: number): Slot {
      while (i >= slots.length) extend();
      return slots[i]!;
    },
    /** From half bar `i` on, the hook comes back in the major. */
    resolve(i: number) {
      this.slot(i);
      slots.length = i;
      const theme = SECTIONS.A.tune;
      for (let n = 0; n < 128; n++) {
        const v = Math.floor(n / 2) % 8, half = (n % 2) as 0 | 1, ids = VICTORY[v]!;
        slots.push({
          chord: CHORDS[ids[half] ?? ids[0]], half, bar: bar + Math.floor(n / 2), section: 'V', barIn: v, bars: 8, part: 'V', lead: 'horn',
          notes: theme[v]!.map(([a, l, m]) => [a, l, toMajor(m)] as Note),
        });
      }
      bar += 64;
    },
  };
}
export type Form = ReturnType<typeof createForm>;
