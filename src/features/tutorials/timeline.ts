/* The timeline of a game tutorial: pure maths, no audio and no React (scripts/test-tutorials.mjs checks it).
   A tutorial is a list of steps; each one is a sentence read by the narrator. A step lasts as long as its
   recording, so the drawing never runs ahead of the voice. Everything on screen is worked out from the
   second of the timeline and nothing else: that is what lets the teacher drag the bar in both directions. */
import type { Tx } from '@/lib/gameLang';

export interface Step {
  id: string;
  /** Chapter name on the bar. */
  title: Tx;
  /** What the narrator says (English) and its Spanish caption. */
  say: string;
  es: string;
  /** Silence after the sentence, in seconds, so the class can look. */
  pad?: number;
  /** Shortest length of the step, in seconds. */
  min?: number;
}

/** Silence before each sentence. */
export const LEAD = 0.25;
const PAD = 0.7;

/** Seconds a sentence takes when its recording is not here yet (`speed` 1 = normal). */
export function estimate(text: string, speed = 1): number {
  const words = text.split(/\s+/).filter(Boolean).length;
  const stops = (text.match(/[.!?…]+/g) ?? []).length;
  const commas = (text.match(/[,;:]/g) ?? []).length;
  return Math.max(0.8, (0.25 + words / 2.55 + stops * 0.3 + commas * 0.12) / speed);
}

export interface Layout {
  /** Second where each step starts, and how long it lasts. */
  start: number[];
  len: number[];
  total: number;
}

/** `clips[i]` is the real length of step i's recording (undefined = still unknown). */
export function layout(steps: readonly Step[], clips: readonly (number | undefined)[], speed = 1): Layout {
  const start: number[] = [], len: number[] = [];
  let t = 0;
  steps.forEach((s, i) => {
    const l = Math.max(s.min ?? 0, LEAD + (clips[i] ?? estimate(s.say, speed))) + (s.pad ?? PAD);
    start.push(t); len.push(l); t += l;
  });
  return { start, len, total: t };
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

/** What the drawings read: the second, and the progress of any stretch of any step. */
export interface Clock {
  t: number;
  /** Progress (0–1) through the stretch [a, b] of a step, both as fractions of it. 0 before, 1 after. */
  p: (id: string, a?: number, b?: number) => number;
  /** The step has started. */
  on: (id: string) => boolean;
}
export function clockAt(steps: readonly Step[], l: Layout, t: number, reduced = false): Clock {
  const idx = new Map(steps.map((s, i) => [s.id, i]));
  return {
    t,
    on: (id) => { const i = idx.get(id); return i !== undefined && t >= l.start[i]!; },
    p: (id, a = 0, b = 1) => {
      const i = idx.get(id);
      if (i === undefined) return 0;
      const s = l.start[i]! + a * l.len[i]!, e = l.start[i]! + b * l.len[i]!;
      const x = e > s ? (t - s) / (e - s) : t >= s ? 1 : 0;
      const k = x < 0 ? 0 : x > 1 ? 1 : x;
      return reduced ? (k > 0 ? 1 : 0) : k; // reduced motion: things change place at once instead of moving
    },
  };
}
