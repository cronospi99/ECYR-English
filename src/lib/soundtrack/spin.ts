/* The last pins of a wheel fall on the beat. Every wheel of the class games thins out in the same way: a roll, and then
   ten pins that take longer and longer, until it stops on the hit of the music. Here is the path that takes a wheel
   exactly past those pins; the music has the same list (PINS in scripts/soundtrack/class-games/kit.py). */

/** Beats before the stop at which each of the last ten pins passes under the pointer. */
export const PINS = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1];
const STEPS = 48;

/** Position of the wheel over time, measured in slices: it leaves `from`, arrives at `to` in `ms` and crosses a boundary
    between slices (a whole number) at each of the last ten pins. `beat` is what a beat of the music lasts. `soft`: it was
    almost still and picks up speed little by little. */
export function pinCurve(from: number, to: number, ms: number, beat: number, soft = false): (t: number) => number {
  const last = Math.floor(to - 0.02); // the last boundary that it crosses
  const ts = [0, ...PINS.map((p) => ms + p * beat), ms], ys = [from, ...PINS.map((_, i) => last - (PINS.length - 1 - i)), to];
  if (ts[1]! <= 0 || ys[1]! <= from) { // too short to fit them: a plain, soft stop
    return (t) => { const u = Math.min(1, Math.max(0, t / ms)); return from + (to - from) * (1 - (1 - u) ** 3); };
  }
  // monotone cubic (Fritsch and Carlson): it passes through every pin without ever going back
  const n = ts.length, d: number[] = [], m: number[] = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1]! - ys[i]!) / (ts[i + 1]! - ts[i]!));
  for (let i = 1; i < n - 1; i++) { const a = ts[i]! - ts[i - 1]!, b = ts[i + 1]! - ts[i]!, p = 2 * b + a, q = b + 2 * a; m[i] = (p + q) / (p / d[i - 1]! + q / d[i]!); }
  m[0] = soft ? 0 : d[0]! * 1.6; m[n - 1] = 0; // it leaves fast and arrives without a jolt
  return (t) => {
    if (t <= 0) return from; if (t >= ms) return to;
    let i = 0; while (t > ts[i + 1]!) i++;
    const h = ts[i + 1]! - ts[i]!, u = (t - ts[i]!) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * ys[i]! + (u3 - 2 * u2 + u) * h * m[i]! + (-2 * u3 + 3 * u2) * ys[i + 1]! + (u3 - u2) * h * m[i + 1]!;
  };
}

/** The same path as a CSS timing function (for wheels that turn with a transition), for a wheel whose slices all measure the same. */
export function pinEasing(from: number, to: number, ms: number, beat: number) {
  // browsers from before 2023 do not know linear(): they keep the smooth stop, on the same hit
  if (typeof CSS === 'undefined' || !CSS.supports('transition-timing-function', 'linear(0, 1)')) return 'cubic-bezier(.16,.86,.24,1)';
  const y = pinCurve(from, to, ms, beat), head = ms + PINS[0]! * beat, at = [...Array.from({ length: STEPS / 2 }, (_, i) => (head * i) / (STEPS / 2)), ...Array.from({ length: STEPS + 1 }, (_, i) => head + ((ms - head) * i) / STEPS)];
  return `linear(${at.map((t) => `${((y(t) - from) / (to - from)).toFixed(5)} ${((t / ms) * 100).toFixed(2)}%`).join(', ')})`;
}
