/* The timeline of a game tutorial: pure maths, no audio and no React (scripts/test-tutorials.mjs checks it).
   A tutorial is a list of steps, and each step a few short phrases ("beats") read by the narrator one after
   the other, each with its own mood. A step lasts as long as its recordings, so the drawing never runs ahead
   of the voice. Everything on screen is worked out from the second of the timeline and nothing else: that is
   what lets the teacher drag the bar in both directions. */
import type { Tx } from '@/lib/gameLang';

/** How a phrase is said. Small changes on purpose: the same person getting excited, asking or whispering, never a sped-up voice. */
export type Mood = 'say' | 'hype' | 'ask' | 'low';
/** Speed (%) and pitch (Hz) of each mood over the voice's natural way of speaking. */
export const MOODS: Record<Mood, { rate: number; pitch: number }> = {
  say: { rate: 0, pitch: 0 },
  hype: { rate: 5, pitch: 8 },
  ask: { rate: 2, pitch: 5 },
  low: { rate: -5, pitch: -6 },
};

export interface Beat {
  /** What the narrator says (English) and its Spanish caption. */
  say: string;
  es: string;
  mood?: Mood;
  /** Silence after it, in seconds. */
  gap?: number;
}
export interface Step {
  id: string;
  /** Chapter name on the bar. */
  title: Tx;
  beats: readonly Beat[];
  /** Silence at the end of the step, in seconds, so the class can look. */
  pad?: number;
  /** Shortest length of the step, in seconds (without its pad). */
  min?: number;
}

/** Silence before each step. */
export const LEAD = 0.1;
export const GAP = 0.16;
export const PAD = 0.32;

/** Seconds a phrase takes when its recording is not here yet. */
export function estimate(b: Beat): number {
  const words = b.say.split(/\s+/).filter(Boolean).length;
  const inner = (b.say.slice(0, -1).match(/[.!?…:]+/g) ?? []).length, commas = (b.say.match(/[,;]/g) ?? []).length;
  return Math.max(0.6, (0.2 + words / 2.8 + inner * 0.35 + commas * 0.15) / (1 + MOODS[b.mood ?? 'say'].rate / 100));
}

export interface Layout {
  /** Second where each step starts, and how long it lasts. */
  start: number[];
  len: number[];
  /** Second where each phrase of each step starts, and how long it lasts. */
  beats: { at: number; dur: number }[][];
  total: number;
}

/** `clips[i][j]` is the real length of a recording (undefined = still unknown). */
export function layout(steps: readonly Step[], clips: readonly (readonly (number | undefined)[] | undefined)[]): Layout {
  const start: number[] = [], len: number[] = [], beats: Layout['beats'] = [];
  let t = 0;
  steps.forEach((s, i) => {
    let at = t + LEAD;
    const row = s.beats.map((b, j) => {
      const dur = clips[i]?.[j] ?? estimate(b), here = { at, dur };
      at += dur + (j < s.beats.length - 1 ? b.gap ?? GAP : 0);
      return here;
    });
    const l = Math.max(s.min ?? 0, at - t) + (s.pad ?? PAD);
    start.push(t); len.push(l); beats.push(row); t += l;
  });
  return { start, len, beats, total: t };
}

/** The phrase that sounds (or has just sounded) at second `t`, inside step `i`. */
export function beatAt(l: Layout, i: number, t: number): number {
  const row = l.beats[i]!;
  let j = 0;
  while (j < row.length - 1 && t >= row[j + 1]!.at - 0.05) j++;
  return j;
}

/** The step at second `t` and how far into it (0–1). */
export function locate(l: Layout, t: number): { i: number; k: number } {
  let i = 0;
  while (i < l.start.length - 1 && t >= l.start[i + 1]!) i++;
  const k = l.len[i] ? (t - l.start[i]!) / l.len[i]! : 0;
  return { i, k: Math.max(0, Math.min(1, k)) };
}
/** Same place (step and fraction) in another layout: used when a real length replaces an estimate. */
export function remap(from: Layout, to: Layout, t: number): number {
  if (t >= from.total) return to.total;
  const { i, k } = locate(from, t);
  return to.start[i]! + k * to.len[i]!;
}

/** What the drawings read: the second, and the progress of any stretch of any step or phrase. */
export interface Clock {
  t: number;
  /** Progress (0–1) through the stretch [a, b] of a step, both as fractions of it. 0 before, 1 after. */
  p: (id: string, a?: number, b?: number) => number;
  /** The same for one phrase of the step: 0 when it starts to sound and 1 when it ends. a < 0 or b > 1 go beyond it. */
  b: (id: string, beat: number, a?: number, b?: number) => number;
  /** The step has started. */
  on: (id: string) => boolean;
}
export function clockAt(steps: readonly Step[], l: Layout, t: number, reduced = false): Clock {
  const idx = new Map(steps.map((s, i) => [s.id, i]));
  const run = (s: number, e: number) => {
    const x = e > s ? (t - s) / (e - s) : t >= s ? 1 : 0;
    const k = x < 0 ? 0 : x > 1 ? 1 : x;
    return reduced ? (k > 0 ? 1 : 0) : k; // reduced motion: things change place at once instead of moving
  };
  return {
    t,
    on: (id) => { const i = idx.get(id); return i !== undefined && t >= l.start[i]!; },
    p: (id, a = 0, b = 1) => {
      const i = idx.get(id);
      if (i === undefined) return 0;
      return run(l.start[i]! + a * l.len[i]!, l.start[i]! + b * l.len[i]!);
    },
    b: (id, j, a = 0, b = 1) => {
      const i = idx.get(id), x = i === undefined ? undefined : l.beats[i]![j];
      return x ? run(x.at + a * x.dur, x.at + b * x.dur) : 0;
    },
  };
}
