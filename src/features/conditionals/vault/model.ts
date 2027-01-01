/* The vault of the menu: a round bronze door in a copper ring on a dark marble wall. Metres; floor y = 0,
   wall z = 0, the camera looks towards -Z. The door's centre is C. What moves, and what it moves in, is in machine.ts. */
import { Builder, lathe, type RGB } from '../scene/builder';
import { BRASS, BRONZE, pipe, valve, type P3 } from '../scene/kit';
import { GLOW, KIND } from '../scene/materials';
import { buildFrame } from './machine';
import { BULBS } from './places';
export { BULBS } from './places';
import { along, plate, strip, turned, type P2 } from './solids';

export const C = { x: 0, y: 3.6 }, HINGE = { x: -3.46, z: 0.44 }, HOLE = 2.66;
export const EYES: readonly P2[] = [[-1.42, C.y + 1.42], [1.42, C.y + 1.42]], EYE_R = 0.46;
export const SCONCES: P3[] = [[-4.85, 4.85, 0.62], [4.85, 4.85, 0.62]];
/** Glass columns full of emerald liquid. */
export const TUBES: P3[] = [[-4.0, 2.25, 0.46], [4.0, 2.25, 0.46]];
export const TUBE_H = 2.5, TUBE_R = 0.18;
/** The great window on the quiet wall: centre, sill, size. */
export const WINDOW = { x: -8.9, y: 1.55, w: 5.3, h: 6.6 };
export const archLine = (hw: number, h: number): P2[] => { const p: P2[] = [[-hw, 0], [hw, 0]], c = h - hw * 0.72; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; p.push([Math.cos(a) * hw, c + Math.sin(a) * hw * 0.72]); } return p; };
/** Dials whose needles climb as the wheel turns: x, y, z, radius. */
export const DIALS: readonly (readonly [number, number, number, number])[] = [[-4.85, 2.7, 0.44, 0.27], [4.85, 2.7, 0.44, 0.27], [-4.0, 0.5, 0.79, 0.17], [4.0, 0.5, 0.79, 0.17], [-2.18, C.y + 3.02, 0.14, 0.17], [2.18, C.y + 3.02, 0.14, 0.17]];
const MARBLE: RGB = [0.014, 0.024, 0.023];
export const OLD_BRONZE: RGB = [0.3, 0.15, 0.072], GOLD: RGB = [0.53, 0.345, 0.145];
/** Reddish copper, as bright as it is polished and as it is handled. */
export const COPPER: RGB = [0.52, 0.2, 0.095], DULL: RGB = [0.27, 0.098, 0.05];
const LIT: RGB = [2.2, 0.78, 0.13];
export const TAU = Math.PI * 2, UP: P3 = [Math.PI / 2, 0, 0];

const big = (s: number, n: number) => turned([[s * 1.25, 0], [s * 1.25, s * 0.24], [s * 0.95, s * 0.3], [s * 0.7, s * 0.8], [0, s]], n, s * 0.08), small = (s: number) => lathe([[s, 0], [s * 0.82, s * 0.5], [0, s * 0.82]], 7);
/** Domed heads on a circle, looking at +Z. */
export function studs(b: Builder, cx: number, cy: number, r: number, z: number, n: number, size: number, turn = 0, color = BRASS, kind = -0.05) {
  const large = size > 0.07, g = large ? big(size, b.bevel ? 14 : 8) : small(size);
  for (let k = 0; k < n; k++) { const a = turn + (k / n) * TAU; b.add('metal', g, { at: [cx + Math.sin(a) * r, cy + Math.cos(a) * r, z], rot: large ? undefined : UP, color, kind }); }
}
function sconce(b: Builder, [x, y, z]: P3) {
  const crystal = (w: number, h: number) => along('y', turned([[0.005, -h / 2 - w * 1.1], [w, -h / 2], [w, h / 2], [0.005, h / 2 + w * 1.6]], 6, 0.012), 0.8);
  b.add('glow', crystal(0.135, 1.05), { at: [x, y + 0.1, z], color: LIT, kind: GLOW.warm });
  for (const s of [-1, 1]) {
    b.add('glow', crystal(0.085, 0.72), { at: [x + s * 0.235, y - 0.06, z - 0.05], color: [LIT[0] * 0.72, LIT[1] * 0.68, LIT[2] * 0.66], kind: GLOW.warm });
    for (const [dx, h, q] of [[0.14, 1.12, 0.1], [0.335, 0.86, 0]]) b.add('metal', strip([x + s * dx, y - h / 2 + q * 0.4], [x + s * dx, y + h / 2 + q * 0.4], 0.035, 0.05, 0.008), { at: [0, 0, z + 0.04], color: GOLD });
    b.add('metal', strip([x + s * 0.34, y - 0.42], [x, y - 0.78], 0.07, 0.09), { at: [0, 0, z], color: GOLD });
    b.add('metal', strip([x + s * 0.34, y - 0.56], [x, y - 0.92], 0.05, 0.07), { at: [0, 0, z], color: COPPER });
    b.add('metal', strip([x + s * 0.33, y + 0.4], [x + s * 0.13, y + 0.72], 0.045, 0.07), { at: [0, 0, z], color: GOLD });
  }
  b.add('metal', plate([[x - 0.42, y - 0.45], [x + 0.42, y - 0.45], [x + 0.42, y + 0.45], [x + 0.2, y + 0.82], [x, y + 1.0], [x - 0.2, y + 0.82], [x - 0.42, y + 0.45]], 0.06), { at: [0, 0, z - 0.3], color: DULL, kind: 0.1 });
  b.add('metal', plate([[x - 0.11, y - 0.6], [x + 0.11, y - 0.6], [x + 0.08, y - 1.25], [x, y - 1.42], [x - 0.08, y - 1.25]], 0.16), { at: [0, 0, z - 0.14], color: GOLD });
  b.box('metal', x, y - 0.55, z - 0.06, 0.5, 0.09, 0.34, { color: COPPER, b: 0.02, solid: false });
}
/** Body of a dial; its needle is drawn apart. */
function dial(b: Builder, [x, y, z, r]: readonly [number, number, number, number]) {
  const n = b.bevel ? 24 : 12;
  b.add('metal', turned([[r * 1.25, -0.06], [r * 1.25, 0.03], [r * 1.14, 0.09], [r, 0.09], [r * 0.95, 0.03]], n, 0.01), { at: [x, y, z], color: COPPER });
  b.add('glow', lathe([[r * 0.97, 0.025], [0, 0.026]], n), { at: [x, y, z], rot: UP, color: [0.5, 0.32, 0.13], kind: GLOW.dial });
  for (let k = -4; k <= 4; k++) b.box('metal', x + Math.sin(k * 0.55) * r * 0.78, y + Math.cos(k * 0.55) * r * 0.78, z + 0.034, r * 0.06, r * (k % 2 ? 0.14 : 0.24), 0.008, { rot: [0, 0, -k * 0.55], color: k > 2 ? [0.3, 0.03, 0.015] : [0.03, 0.02, 0.014], kind: -1, b: 0, solid: false });
  b.add('metal', lathe([[r * 0.13, 0.03], [r * 0.1, 0.07], [0, 0.075]], 8), { at: [x, y, z], rot: UP, color: GOLD });
}
function column(b: Builder, [x, y, z]: P3) {
  const n = b.bevel ? 20 : 10, r = TUBE_R;
  const cap = along('y', turned([[0, 0], [r * 1.55, 0], [r * 1.55, 0.1], [r * 1.3, 0.14], [r * 1.3, 0.26], [r * 1.12, 0.3], [r * 0.98, 0.3]], n, 0.012));
  b.add('metal', cap, { at: [x, y - 0.12, z], color: COPPER, kind: 0.05 });
  b.add('metal', along('y', turned([[r * 0.98, -0.3], [r * 1.12, -0.3], [r * 1.3, -0.26], [r * 1.3, -0.14], [r * 1.55, -0.1], [r * 1.55, 0], [r * 0.7, 0.04], [r * 0.6, 0.3], [0, 0.34]], n, 0.012)), { at: [x, y + TUBE_H + 0.12, z], color: COPPER, kind: 0.05 });
  for (const q of [0.34, 0.67]) b.add('metal', lathe([[r * 1.03, -0.05], [r * 1.16, -0.04], [r * 1.16, 0.04], [r * 1.03, 0.05]], n), { at: [x, y + TUBE_H * q, z], color: GOLD });
  for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + TAU / 8; b.box('metal', x + Math.cos(a) * r * 1.24, y + TUBE_H / 2, z + Math.sin(a) * r * 1.24, 0.028, TUBE_H, 0.028, { color: GOLD, b: 0, solid: false }); }
  for (const q of [0.34, 0.67]) b.box('metal', x, y + TUBE_H * q, z / 2, 0.1, 0.08, z, { color: COPPER, b: 0.01, kind: 0.2, solid: false });
  // copper pipe below and, above, an elbow into the wall
  b.add('metal', lathe([[0.15, 1.1], [0.15, y - 0.1]], n), { at: [x, 0, z], color: COPPER, kind: 0.04 });
  for (const q of [1.05, y - 0.32]) b.add('metal', lathe([[0.15, q - 0.07], [0.21, q - 0.05], [0.21, q + 0.05], [0.15, q + 0.07]], n), { at: [x, 0, z], color: DULL, kind: 0.36 });
  b.add('metal', lathe([[0.12, 0.74], [0.3, 0.76], [0.27, 0.9], [0.17, 1.02]], n), { at: [x, 0, z], color: COPPER });
  pipe(b, [[x, y + TUBE_H + 0.3, z], [x, y + TUBE_H + 1.25, z], [x, y + TUBE_H + 1.25, -0.1]], 0.14, 0.05, COPPER);
  b.add('metal', lathe([[0.14, -0.07], [0.2, -0.05], [0.2, 0.05], [0.14, 0.07]], n), { at: [x, y + TUBE_H + 0.5, z], color: DULL, kind: 0.36 });
  // plinth in copper, green at the joints
  b.box('metal', x, 0.37, 0.4, 0.58, 0.74, 0.74, { color: DULL, b: 0.03, kind: 0.05 });
  for (const q of [0.05, 0.72]) b.box('metal', x, q, 0.4, 0.66, 0.08, 0.82, { color: COPPER, b: 0.02, kind: 0.26, solid: false });
}
function pilaster(b: Builder, x: number, lamp: boolean) {
  b.box('stone', x, 5.2, 0.16, 1.24, 10.4, 0.32, { color: MARBLE, kind: KIND.marble, b: 0.04 });
  for (let k = -2; k <= 2; k++) b.box('metal', x + k * 0.195, 5.75, 0.33, 0.115, 9.0, 0.16, { color: k ? OLD_BRONZE : BRONZE, b: 0.03, kind: 0.06, solid: false });
  for (const s of [-1, 1]) b.box('metal', x + s * 0.55, 5.75, 0.31, 0.065, 9.0, 0.14, { color: COPPER, b: 0.02, solid: false });
  b.box('stone', x, 0.5, 0.27, 1.34, 1.0, 0.54, { color: MARBLE, kind: KIND.marble, b: 0.05 });
  b.box('metal', x, 0.52, 0.5, 1.06, 0.62, 0.14, { color: DULL, b: 0.03, kind: 0.14, solid: false });
  for (let k = -1; k <= 1; k++) b.add('metal', strip([x + k * 0.3, 0.28], [x + k * 0.3, 0.76], 0.16, 0.05), { at: [0, 0, 0.56], color: COPPER, kind: 0.04 });
  for (const [y, w, d] of [[0.1, 1.4, 0.64], [1.04, 1.44, 0.64], [1.14, 1.32, 0.52]]) b.box('metal', x, y, d / 2, w, 0.09, d, { color: COPPER, b: 0.02, kind: 0.12, solid: false });
  if (lamp) sconce(b, [x, SCONCES[0][1], SCONCES[0][2]]);
}
/** Everything that does not move. */
export function buildWall(fine: boolean) {
  const b = new Builder(fine), cy = C.y;
  // marble slabs with a round hole for the door
  for (const s of [-1, 1]) for (const up of [-1, 1]) {
    const p: P2[] = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * (Math.PI / 2); p.push([s * 3.0 * Math.sin(a), cy + up * 3.0 * Math.cos(a)]); }
    const y1 = up > 0 ? 10.4 : 0;
    b.add('stone', plate([...p, [s * 4.3, cy], [s * 4.3, y1], [0, y1]], 0.02, 0.008), { at: [0, 0, -0.02], color: MARBLE, kind: KIND.marble });
  }
  b.walls.push([-26, 0, -1, -3, 10.4, 0], [3, 0, -1, 14, 10.4, 0], [-3, 6.5, -1, 3, 10.4, 0], [-26, -1, -1, 14, 0, 9]);
  // the wall goes on to the left behind the title panel, calm, and a little to the right
  const slab = (x0: number, x1: number) => {
    for (const [y0, y1, t] of [[0.5, 3.1, 1], [3.1, 6.6, 0.85], [6.6, 10.4, 0.7]]) b.box('stone', (x0 + x1) / 2, (y0 + y1) / 2, -0.06, x1 - x0 - 0.02, y1 - y0 - 0.02, 0.16, { color: [MARBLE[0] * t, MARBLE[1] * t, MARBLE[2] * t], kind: KIND.marble, b: 0.02, solid: false });
    b.box('stone', (x0 + x1) / 2, 0.25, 0.05, x1 - x0, 0.5, 0.3, { color: MARBLE, kind: KIND.marble, b: 0.03 });
  };
  for (let x = -5.4; x > -25; x -= 3.5) { slab(x - 3.5, x); for (const [dx, w] of [[-0.12, 0.05], [0, 0.022]]) b.box('metal', x - 3.38 + dx, 5.4, 0.04, w, 9.8, 0.05, { color: GOLD, b: 0.01, solid: false }); }
  slab(5.4, 8.9); slab(8.9, 12.4);
  for (const [y, h, d, c] of [[0.52, 0.06, 0.24, COPPER], [3.1, 0.05, 0.07, GOLD], [3.24, 0.022, 0.06, BRONZE], [6.6, 0.1, 0.12, COPPER]] as const) { b.box('metal', -15.4, y, 0.03 + d / 2, 20, h, d, { color: c, b: 0.012, solid: false, kind: 0.05 }); b.box('metal', 8.9, y, 0.03 + d / 2, 7, h, d, { color: c, b: 0.012, solid: false, kind: 0.05 }); }
  for (const s of [-1, 1]) pilaster(b, s * 4.85, true);
  pilaster(b, -14.2, false);
  TUBES.forEach((t) => column(b, t));
  DIALS.forEach((d) => dial(b, d));
  // stepped frame over the door: two nested bands over a plate green with age
  const S: P2[] = [[0.34, 3.62], [1.86, 3.62], [1.86, 3.3], [2.5, 3.3], [2.5, 2.84], [3.0, 2.84], [3.0, 2.38], [3.46, 2.38], [3.46, 1.5]];
  for (const s of [-1, 1]) {
    for (const [off, w, h, c] of [[0, 0.15, 0.3, GOLD], [-0.2, 0.06, 0.2, COPPER]] as const) for (let i = 0; i + 1 < S.length; i++) {
      const flat = i % 2 === 0, q = (p: P2, e: number): P2 => [s * (p[0] + (i === 0 && e < 0 ? 0 : off) + (flat ? (e * w) / 2 : 0)), cy + p[1] + off + (flat ? 0 : (-e * w) / 2)];
      b.add('metal', strip(q(S[i], -1), q(S[i + 1], 1), w, h), { color: c, kind: 0.02 });
    }
    const arc: P2[] = []; for (let i = 0; i <= 16; i++) { const a = 0.06 + (i / 16) * 1.06; arc.push([s * Math.sin(a) * 3.2, cy + Math.cos(a) * 3.2]); }
    b.add('metal', plate([...arc, [s * 3.4, cy + 1.5], ...S.slice(1, 8).reverse().map(([x, y]): P2 => [s * x, cy + y]), [s * 0.2, cy + 3.62]], 0.07), { color: BRONZE, kind: 0.16 });
    // side posts, and ribbed copper plates closing the lower corners
    b.box('metal', s * 3.52, 2.47, 0.12, 0.42, 4.94, 0.24, { color: OLD_BRONZE, kind: 0.1, b: 0.03 });
    b.box('metal', s * 3.52, 2.47, 0.25, 0.24, 4.8, 0.06, { color: BRONZE, kind: 0.05, b: 0.02, solid: false });
    for (const y of [0.35, 0.8, 3.7, 4.2, 4.65]) if (s > 0 || y < 1) studs(b, s * 3.52, y, 0, 0.28, 1, 0.055);
    const low: P2[] = []; for (let i = 0; i <= 12; i++) { const a = Math.PI - 0.24 - (i / 12) * 1.0; low.push([s * Math.sin(a) * 3.22, cy + Math.cos(a) * 3.22]); }
    b.add('metal', plate([...low, [s * 3.3, 0.02], [s * 0.78, 0.02]], 0.06), { color: DULL, kind: 0.06 });
    for (let k = 0; k < 3; k++) b.add('metal', strip([s * (2.2 + k * 0.3), 0.06], [s * (2.75 + k * 0.17), 0.95 + k * 0.34], 0.06, 0.13), { color: COPPER });
  }
  for (let k = -2; k <= 2; k++) b.box('metal', k * 0.105, cy + 5.2, 0.17, 0.07, 3.9 - Math.abs(k) * 0.14, 0.36 - Math.abs(k) * 0.06, { color: k ? BRONZE : GOLD, b: 0.015, solid: false });
  buildFrame(b, fine);
  // gutter of copper with its row of bulbs: low light that rakes the ring
  b.box('metal', 0, 0.05, BULBS.z, BULBS.half * 2 + 0.5, 0.1, 0.26, { color: DULL, b: 0.02, kind: 0.16 });
  b.box('metal', 0, 0.13, BULBS.z + 0.13, BULBS.half * 2 + 0.5, 0.16, 0.035, { color: COPPER, b: 0.012, kind: 0.02, solid: false });
  const cup = lathe([[0.075, 0], [0.075, 0.05], [0.055, 0.07]], fine ? 10 : 6);
  for (let k = 0; k < BULBS.n; k++) { const x = BULBS.half * ((2 * k) / (BULBS.n - 1) - 1); b.add('metal', cup, { at: [x, 0.09, BULBS.z], color: GOLD }); }
  // pipes with green flanges; thin, high or to the right, away from the title
  const run = (pts: P3[], r: number, k: number, c = COPPER) => pipe(b, pts, r, k, c);
  run([[-25, 0.82, 0.42], [-9.4, 0.82, 0.42], [-5.85, 0.82, 0.42], [-5.85, 10.4, 0.42]], 0.17, 0.05); run([[-25, 1.2, 0.3], [-12.2, 1.2, 0.3], [-12.2, 10.4, 0.3]], 0.08, 0.16, DULL);
  for (const [x, y, z] of [[-5.85, 2.1, 0.42], [-5.85, 5.2, 0.42], [5.85, 4.4, 0.35]]) b.add('metal', lathe([[0.16, -0.09], [0.25, -0.07], [0.25, 0.07], [0.16, 0.09]], 12), { at: [x, y, z], color: DULL, kind: 0.38 });
  { // great window: two stepped frames, bars and a fan over the arch
    const W = WINDOW, put = (g: ReturnType<typeof plate>, z: number, color: RGB, kind = 0.05) => b.add('metal', g, { at: [W.x, W.y, z], color, kind });
    for (const [o, t, h, c] of [[0.24, 0.24, 0.34, DULL], [0.34, 0.1, 0.24, GOLD], [0.02, 0.05, 0.4, COPPER]] as const) { const A = archLine(W.w / 2 + o, W.h + o), B = archLine(W.w / 2 + o - t, W.h + o - t); for (let i = 1; i + 1 < A.length; i++) put(plate([A[i], A[i + 1], B[i + 1], B[i]], h, 0.012), 0.02, c); }
    b.box('metal', W.x, W.y - 0.08, 0.3, W.w + 0.9, 0.16, 0.6, { color: DULL, b: 0.03, kind: 0.16, solid: false });
    for (const x of [-0.17, 0.17]) put(strip([x * W.w, 0], [x * W.w, W.h * 0.97], 0.07, 0.16), 0.06, DULL);
    for (const y of [0.3, 0.62]) put(strip([-W.w / 2, W.h * y], [W.w / 2, W.h * y], 0.06, 0.14), 0.06, DULL);
    for (let k = -2; k <= 2; k++) put(plate([[-0.05, 0], [0.05, 0], [0.13, 0.95 - Math.abs(k) * 0.14], [-0.13, 0.95 - Math.abs(k) * 0.14]].map(([x, y]): P2 => [x * Math.cos(k * 0.3) + y * Math.sin(k * 0.3), W.h + 0.1 + y * Math.cos(k * 0.3) - x * Math.sin(k * 0.3)]), 0.3), 0.06, k % 2 ? DULL : GOLD);
  }
  run([[5.85, 0, 0.35], [5.85, 2.2, 0.35], [5.85, 10.4, 0.35]], 0.15, 0.06); run([[6.3, 0, 0.3], [6.3, 3.6, 0.3], [8, 3.6, 0.3], [8, 10.4, 0.3]], 0.1, 0.16, DULL);
  for (const s of [-1, 1]) { run([[s * 2.6, 10.4, 0.16], [s * 2.6, 7.35, 0.16]], 0.05, 0.14, DULL); }
  valve(b, 5.85, 2.1, 0.62, 0.27); valve(b, -2.95, 8.0, 0.4, 0.2); valve(b, 2.95, 8.0, 0.4, 0.2);
  b.box('stone', -6, 10.1, 0.25, 40, 0.7, 0.6, { color: MARBLE, kind: KIND.marble, b: 0.05 });
  b.shade(1.5, fine ? 14 : 10);
  return b;
}
/** Needle of a dial of radius 1, pointing up. */
export function buildNeedle() { const b = new Builder(false); b.add('metal', plate([[-0.07, -0.25], [0.07, -0.25], [0.02, 0.86], [-0.02, 0.86]], 0.06, 0.01), { at: [0, 0, 0.3], color: [0.02, 0.012, 0.01], kind: -1 }); return b; }
