/* How the raft crosses: it gathers speed, each stroke of the oars pushes it a little and it slows down well before the
   other quay. The speed is written down and the position is its sum, so that nothing ever jerks. Pure numbers of p (0..1). */
import { clamp } from './layout';

export const VOYAGE = {
  strokes: 3,
  /** Shares of the trip spent gathering speed and losing it. */
  up: 0.26, down: 0.36,
  /** How much faster than the average it goes at the end of a pull (and slower at the start). */
  surge: 0.2,
  /** The last stroke ends here. */
  ends: 0.93,
  /** Seconds when nobody is aboard: there is nobody to look at. */
  empty: 1.2,
} as const;

const N = 720;
const ease = (u: number) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
/** Running sum of f over 0..1, from 0 to 1. */
function summed(f: (u: number) => number) {
  const out = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) out[i + 1] = out[i] + (f(i / N) + 4 * f((i + 0.5) / N) + f((i + 1) / N)) / 6;
  const all = out[N];
  return out.map((v) => v / all);
}
const read = (t: Float64Array, u: number) => { const f = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return t[i] + (t[i + 1] - t[i]) * (f - i); };

const pace = summed((u) => ease(u / 0.1) * ease((1 - u) / 0.2));
/** Strokes rowed at p; a whole number = the blades are about to go in. */
export const strokesAt = (p: number) => VOYAGE.strokes * read(pace, p / VOYAGE.ends);
const way = summed((u) => ease(u / VOYAGE.up) * ease((1 - u) / VOYAGE.down) * (1 - VOYAGE.surge * Math.cos(2 * Math.PI * strokesAt(u))));
/** Share of the way done at p. */
export const wayAt = (p: number) => read(way, p);
