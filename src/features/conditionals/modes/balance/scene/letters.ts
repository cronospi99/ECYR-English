/* Signs of the room. The letters are drawn with strokes, like the numbers of the barrels, so they stay sharp at any size and
   need no picture. Tall, narrow capitals with a high waist, in the taste of 1930. */
import type { Builder, RGB, Raw } from '../../../scene/builder';
import { BRASS, type P3 } from '../../../scene/kit';
import { LIT } from './layout';
import { plate, type P2 } from '../../../vault/solids';

const arc = (x: number, y: number, rx: number, ry: number, a0: number, a1: number, n = 7): P2[] => Array.from({ length: n + 1 }, (_, k) => { const a = ((a0 + ((a1 - a0) * k) / n) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const; });
const W = 0.52, H = 0.62; // width of a letter, height of its waist
/** Each letter: how wide, and its strokes, in a box one unit tall. */
const FONT: Record<string, [number, ...P2[][]]> = {
  A: [W, [[0, 0], [0.26, 1], [0.52, 0]], [[0.08, 0.32], [0.44, 0.32]]], B: [W, [[0, 0], [0, 1], [0.26, 1], ...arc(0.26, 0.8, 0.2, 0.2, 90, -90, 5), [0, 0.6]], [[0.26, 0.6], ...arc(0.26, 0.3, 0.26, 0.3, 90, -90, 6), [0, 0]]],
  C: [W, arc(0.26, 0.5, 0.26, 0.5, 50, 310, 11)], D: [W, [[0, 0], [0, 1], [0.2, 1], ...arc(0.2, 0.5, 0.32, 0.5, 90, -90, 8), [0, 0]]], E: [0.4, [[0.4, 1], [0, 1], [0, 0], [0.4, 0]], [[0, H], [0.33, H]]], F: [0.4, [[0.4, 1], [0, 1], [0, 0]], [[0, H], [0.33, H]]],
  G: [W, [...arc(0.26, 0.5, 0.26, 0.5, 50, 345, 11), [0.52, 0.44], [0.3, 0.44]]], H: [0.48, [[0, 0], [0, 1]], [[0.48, 0], [0.48, 1]], [[0, H], [0.48, H]]], I: [0.04, [[0.02, 0], [0.02, 1]]], K: [0.48, [[0, 0], [0, 1]], [[0.46, 1], [0, 0.48]], [[0.13, 0.62], [0.48, 0]]],
  L: [0.38, [[0, 1], [0, 0], [0.38, 0]]], M: [0.62, [[0, 0], [0.06, 1], [0.31, 0.3], [0.56, 1], [0.62, 0]]], N: [0.5, [[0, 0], [0, 1], [0.5, 0], [0.5, 1]]], O: [0.56, arc(0.28, 0.5, 0.28, 0.5, 90, 450, 16)], P: [0.46, [[0, 0], [0, 1], [0.2, 1], ...arc(0.2, 0.76, 0.26, 0.24, 90, -90, 6), [0, 0.52]]],
  R: [W, [[0, 0], [0, 1], [0.24, 1], ...arc(0.24, 0.77, 0.24, 0.23, 90, -90, 6), [0, 0.54]], [[0.22, 0.54], [0.52, 0]]], S: [0.46, [...arc(0.23, 0.77, 0.23, 0.23, 40, 250, 7), [0.3, 0.5], ...arc(0.23, 0.26, 0.23, 0.26, 50, -140, 7)]], T: [0.48, [[0, 1], [0.48, 1]], [[0.24, 1], [0.24, 0]]],
  U: [0.5, [[0, 1], [0, 0.26], ...arc(0.25, 0.26, 0.25, 0.26, 180, 360, 7), [0.5, 1]]], V: [0.5, [[0, 1], [0.25, 0], [0.5, 1]]], W: [0.72, [[0, 1], [0.17, 0], [0.36, 0.8], [0.55, 0], [0.72, 1]]], Y: [0.5, [[0, 1], [0.25, 0.48], [0.5, 1]], [[0.25, 0.48], [0.25, 0]]], X: [0.48, [[0, 0], [0.48, 1]], [[0, 1], [0.48, 0]]],
  1: [0.2, [[0, 0.8], [0.16, 1], [0.16, 0]]], 2: [0.44, [...arc(0.22, 0.76, 0.22, 0.24, 160, -30, 7), [0, 0], [0.44, 0]]], 3: [0.44, [...arc(0.21, 0.77, 0.2, 0.23, 150, -80, 6)], [...arc(0.21, 0.27, 0.23, 0.27, 85, -150, 7)]], 4: [0.46, [[0.36, 0], [0.36, 1], [0, 0.3], [0.46, 0.3]]],
  '.': [0.06, [[0.03, 0], [0.03, 0.07]]], ',': [0.06, [[0.05, 0.08], [0, -0.1]]], '-': [0.3, [[0, 0.45], [0.3, 0.45]]], ' ': [0.26],
};
/** A flat line of even width with mitred corners; with `d`, it stands out that much. */
export function ribbon(pts: readonly P2[], w: number, d = 0): Raw {
  const g: Raw = { p: [], n: [], i: [] }, n = pts.length, h = w / 2, closed = n > 2 && Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) < 1e-4;
  const dir = (k: number): P2 => { const a = pts[k], c = pts[k + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]; };
  const side: [P2, P2][] = pts.map((p, k) => {
    const a = k ? dir(k - 1) : closed ? dir(n - 2) : dir(0), c = k < n - 1 ? dir(k) : closed ? dir(0) : dir(n - 2), x = -(a[1] + c[1]), y = a[0] + c[0], l = Math.hypot(x, y) || 1, q = Math.min(1.9, 1 / Math.max(0.3, (-a[1] * x + a[0] * y) / l)) * h;
    return [[p[0] + (x / l) * q, p[1] + (y / l) * q], [p[0] - (x / l) * q, p[1] - (y / l) * q]];
  });
  for (const [a, c] of side) { g.p.push(a[0], a[1], d, c[0], c[1], d); g.n.push(0, 0, 1, 0, 0, 1); }
  for (let k = 0; k + 1 < n; k++) { const o = k * 2; g.i.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  if (d > 0) for (let k = 0; k + 1 < n; k++) { const t = dir(k); for (const s of [0, 1] as const) { const a = side[k][s], c = side[k + 1][s], o = g.p.length / 3, m = s ? -1 : 1; g.p.push(a[0], a[1], 0, c[0], c[1], 0, c[0], c[1], d, a[0], a[1], d); for (let q = 0; q < 4; q++) g.n.push(-t[1] * m, t[0] * m, 0); if (s) g.i.push(o, o + 1, o + 2, o, o + 2, o + 3); else g.i.push(o, o + 2, o + 1, o, o + 3, o + 2); } }
  return g;
}
const GAP = 0.17;
export const widthOf = (text: string, h: number) => [...text].reduce((s, c) => s + FONT[c][0] + GAP, -GAP) * h;
/** A line of text in gilt paint, centred at (x, y), facing +Z before `ry`. `h` = height of a capital. */
export function write(b: Builder, text: string, x: number, y: number, z: number, h: number, o: { color?: RGB; kind?: number; w?: number; d?: number; name?: string; ry?: number } = {}) {
  const { color = [0.36, 0.245, 0.10], kind = LIT.lit, w = 0.13, d = 0, name = 'glow', ry = 0 } = o; let at = -widthOf(text, h) / 2; const c0 = Math.cos(ry), s0 = Math.sin(ry);
  for (const c of text) { const [wide, ...strokes] = FONT[c]; for (const s of strokes) b.add(name, ribbon(s.map(([px, py]) => [px * h, (py - 0.5) * h] as const), w * h, d), { at: [x + at * c0, y, z - at * s0], rot: [0, ry, 0], color, kind }); at += (wide + GAP) * h; }
}
/** Enamel plate with cut corners, a brass edge and four screws. Its face is at z + 0.05. */
export function signPlate(b: Builder, x: number, y: number, z: number, w: number, h: number, o: { color?: RGB; ry?: number; rim?: number; name?: string } = {}) {
  const { color = [0.035, 0.105, 0.078], ry = 0, rim = 0.045, name = 'trim' } = o, c = Math.min(w, h) * 0.2, cut = (e: number): P2[] => { const a = w / 2 + e, q = h / 2 + e, k = c + e * 0.4; return [[-a + k, -q], [a - k, -q], [a, -q + k], [a, q - k], [a - k, q], [-a + k, q], [-a, q - k], [-a, -q + k]]; }, rot: P3 = [0, ry, 0];
  b.add(name, plate(cut(rim), 0.04, 0.012), { at: [x, y, z], rot, color: BRASS, kind: -0.15 }); b.add(name, plate(cut(0), 0.05, 0.006), { at: [x, y, z], rot, color, kind: -0.8 });
}
