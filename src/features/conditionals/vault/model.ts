/* The vault of the menu: a round bronze door in a copper ring on a dark marble wall. Metres; floor y = 0,
   wall z = 0, the camera looks towards -Z. The door's centre is C; the wheel sits a little lower. */
import { Builder, bevelBox, lathe, tube, type RGB } from '../scene/builder';
import { BRASS, BRONZE, IRON, PAINT, gear, pipe, valve, type P3 } from '../scene/kit';
import { GLOW, KIND } from '../scene/materials';
import { along, plate, slice, strip, turned, type P2 } from './solids';

export const C = { x: 0, y: 3.44 }, WHEEL = { x: 0, y: 3.0 }, HINGE = { x: -3.46, z: 0.44 }, HOLE = 2.66;
export const EYES: readonly P2[] = [[-1.44, C.y + 0.8], [1.44, C.y + 0.8]], EYE_R = 0.66;
export const SCONCES: P3[] = [[-4.85, 4.85, 0.62], [4.85, 4.85, 0.62]];
/** Glass columns full of emerald liquid. */
export const TUBES: P3[] = [[-4.0, 2.25, 0.46], [4.0, 2.25, 0.46]];
export const TUBE_H = 2.5;
/** The great window on the quiet wall: centre, sill, size. */
export const WINDOW = { x: -8.9, y: 1.55, w: 5.3, h: 6.6 };
export const archLine = (hw: number, h: number): P2[] => { const p: P2[] = [[-hw, 0], [hw, 0]], c = h - hw * 0.72; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; p.push([Math.cos(a) * hw, c + Math.sin(a) * hw * 0.72]); } return p; };
/** The low row of bulbs in front of the sill. */
export const BULBS = { z: 0.98, y: 0.2, half: 3.1, n: 13 };
/** Dials whose needles climb as the wheel turns: x, y, z, radius. */
export const DIALS: readonly (readonly [number, number, number, number])[] = [[-4.85, 2.7, 0.44, 0.27], [4.85, 2.7, 0.44, 0.27], [-4.0, 0.5, 0.79, 0.17], [4.0, 0.5, 0.79, 0.17], [-2.18, C.y + 3.02, 0.14, 0.17], [2.18, C.y + 3.02, 0.14, 0.17]];
const MARBLE: RGB = [0.014, 0.024, 0.023], OLD_BRONZE: RGB = [0.3, 0.15, 0.072], GOLD: RGB = [0.53, 0.345, 0.145];
/** Reddish copper, as bright as it is polished and as it is handled. */
const COPPER: RGB = [0.52, 0.2, 0.095], DULL: RGB = [0.27, 0.098, 0.05];
const LIT: RGB = [2.2, 0.78, 0.13], EMERALD: RGB = [0.012, 0.25, 0.1];
const TAU = Math.PI * 2, UP: P3 = [Math.PI / 2, 0, 0];

const big = (s: number, n: number) => turned([[s * 1.25, 0], [s * 1.25, s * 0.24], [s * 0.95, s * 0.3], [s * 0.7, s * 0.8], [0, s]], n, s * 0.08), small = (s: number) => lathe([[s, 0], [s * 0.82, s * 0.5], [0, s * 0.82]], 7);
/** Domed heads on a circle, looking at +Z. */
function studs(b: Builder, cx: number, cy: number, r: number, z: number, n: number, size: number, turn = 0, color = BRASS, kind = -0.05) {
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
  const n = b.bevel ? 20 : 10, r = 0.165;
  b.add('glow', lathe([[r, 0], [r, TUBE_H]], n), { at: [x, y, z], color: EMERALD, kind: GLOW.vial });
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
  const b = new Builder(fine), seg = fine ? 72 : 36, cy = C.y;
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
  // copper ring the door closes against, in segments bolted to the wall, green where they meet
  b.add('metal', turned([[3.36, 0], [3.36, 0.16], [3.28, 0.24], [3.1, 0.24], [3.03, 0.16], [3.0, 0.1], [3.0, -0.5]], seg, 0.025), { at: [0, cy, 0], color: COPPER, kind: 0.02 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + TAU / 24; b.add('metal', plate(slice(3.04, 3.4, a - 0.035, a + 0.035, 2), 0.29, 0.02), { at: [0, cy, 0], color: DULL, kind: 0.34 }); studs(b, Math.sin(a) * 3.2, cy + Math.cos(a) * 3.2, 0, 0.29, 1, 0.06, 0, GOLD); }
  studs(b, 0, cy, 3.19, 0.24, fine ? 48 : 24, 0.038, TAU / 96, GOLD);
  // where the bolts go in, and the fixed half of the hinge
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) { b.box('metal', s * 3.55, WHEEL.y + e * 0.22, 0.44, 0.34, 0.18, 0.42, { color: COPPER, b: 0.03, kind: 0.06 }); studs(b, s * 3.55, WHEEL.y + e * 0.22, 0, 0.65, 1, 0.045, 0, GOLD); b.box('metal', e * 0.2, cy + s * 3.3, 0.4, 0.16, 0.2, 0.36, { color: COPPER, b: 0.03, kind: 0.1, solid: false }); }
    b.box('metal', s * 3.66, WHEEL.y, 0.42, 0.14, 0.7, 0.4, { color: DULL, b: 0.03, kind: 0.2, solid: false });
    b.box('metal', 0, cy + s * 3.4, 0.38, 0.56, 0.1, 0.34, { color: DULL, b: 0.02, kind: 0.2, solid: false });
  }
  for (const y of [1.56, 2.4, 4.48, 5.32]) { b.add('metal', lathe([[0, -0.2], [0.25, -0.2], [0.28, -0.17], [0.28, 0.17], [0.25, 0.2], [0, 0.2]], fine ? 20 : 10), { at: [HINGE.x, y, HINGE.z], color: COPPER, kind: 0.04 }); b.box('metal', HINGE.x + 0.02, y, 0.22, 0.5, 0.38, 0.44, { color: DULL, b: 0.04, kind: 0.2 }); }
  for (const y of [1.98, 4.9]) b.add('metal', lathe([[0, -0.72], [0.13, -0.68], [0.1, -0.62], [0.1, 0.62], [0.16, 0.63], [0.14, 0.72], [0, 0.78]], 12), { at: [HINGE.x, y, HINGE.z], color: BRASS });
  // gutter of copper with its row of bulbs: low light that rakes the ring
  b.box('metal', 0, 0.05, BULBS.z, BULBS.half * 2 + 0.5, 0.1, 0.26, { color: DULL, b: 0.02, kind: 0.16 });
  b.box('metal', 0, 0.13, BULBS.z + 0.13, BULBS.half * 2 + 0.5, 0.16, 0.035, { color: COPPER, b: 0.012, kind: 0.02, solid: false });
  const bulb = lathe([[0.03, 0], [0.058, 0.04], [0.062, 0.07], [0.04, 0.115], [0, 0.13]], fine ? 10 : 7), cup = lathe([[0.075, 0], [0.075, 0.05], [0.055, 0.07]], fine ? 10 : 6);
  for (let k = 0; k < BULBS.n; k++) { const x = BULBS.half * ((2 * k) / (BULBS.n - 1) - 1); b.add('metal', cup, { at: [x, 0.09, BULBS.z], color: GOLD }); b.add('glow', bulb, { at: [x, 0.145, BULBS.z], color: [4.6, 1.9, 0.42], kind: GLOW.door }); }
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
/** The short passage behind: riveted rings of painted steel. */
export function buildTunnel(fine: boolean) {
  const b = new Builder(fine), p: P2[] = [[HOLE + 0.36, -0.48], [HOLE, -0.5]];
  for (let k = 0; k < 4; k++) { const z = -1.5 - k * 1.3; p.push([HOLE, z], [HOLE - 0.2, z - 0.05], [HOLE - 0.2, z - 0.25], [HOLE, z - 0.3]); }
  p.push([HOLE, -7]);
  b.add('stone', turned(p, fine ? 40 : 20), { at: [0, C.y, 0], color: PAINT, kind: KIND.paint });
  b.add('stone', turned([[3.2, -7], [0, -7]], 16), { at: [0, C.y, 0], color: [0.01, 0.03, 0.026] });
  return b;
}
/** The leaf itself, closed. */
export function buildLeaf(fine: boolean) {
  const b = new Builder(fine), seg = fine ? 80 : 40, cy = C.y, at: P3 = [0, cy, 0];
  b.patina = -0.17; // clean plates; the verdigris stays where pieces meet
  b.add('metal', turned([[0, -1.02], [2.34, -1.02], [2.46, -0.94], [2.46, -0.72], [2.6, -0.68], [2.6, -0.36], [2.52, -0.33], [2.52, -0.22], [2.62, -0.18], [2.97, -0.16], [2.97, 0.27], [2.9, 0.34], [2.5, 0.34], [2.46, 0.24], [2.4, 0.24], [2.38, 0.29], [2.22, 0.29], [2.18, 0.13], [0, 0.13]], seg, 0.022), { at, color: OLD_BRONZE, kind: 0.1 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI; b.add('metal', strip([Math.cos(a) * -2.4, Math.sin(a) * -2.4], [Math.cos(a) * 2.4, Math.sin(a) * 2.4], 0.16, 0.1), { at: [0, cy, -1.0], rot: [0, Math.PI, 0], color: DULL, kind: 0.3 }); } // ribs of the wet side
  for (const r of [2.84, 2.585]) b.add('metal', turned([[r, 0.33], [r, 0.372], [r - 0.035, 0.372], [r - 0.035, 0.33]], seg, 0.008), { at, color: r > 2.7 ? COPPER : GOLD });
  for (let k = 0; k < (fine ? 32 : 16); k++) { const a = (k / (fine ? 32 : 16)) * TAU; for (const [r, z, s] of [[2.6, -0.52, 0.05], [2.97, 0.05, 0.042]]) b.add('metal', small(s), { at: [Math.cos(a) * r, cy + Math.sin(a) * r, z], rot: [0, 0, a - Math.PI / 2], color: GOLD, kind: -0.05 }); } // heads round its thick edge
  studs(b, 0, cy, 2.7, 0.34, 16, 0.095, TAU / 32);
  studs(b, 0, cy, 2.3, 0.29, fine ? 32 : 20, 0.035, 0.1, BRONZE);
  // the fan of plates above and the blades below the wheel
  for (const s of [-1, 1]) {
    b.add('metal', plate(slice(1.14, 2.08, s * 0.1, s * 0.46), 0.09), { at: [0, cy, 0.13], color: BRONZE, kind: 0.06 });
    b.add('metal', plate(slice(1.26, 1.98, s * 0.15, s * 0.41), 0.035, 0.012), { at: [0, cy, 0.22], color: OLD_BRONZE, kind: 0.16 });
    for (const [q, e] of [[1.86, 0.1], [1.7, 0.07], [1.56, 0.045]]) { // three nested chevrons
      const at2 = (a: number, r: number): P2 => [Math.sin(s * a) * r, cy + Math.cos(a) * r];
      b.add('metal', strip(at2(0.28 - e, q), at2(0.28, q - 0.13), 0.035, 0.04, 0.01), { at: [0, 0, 0.25], color: GOLD }); b.add('metal', strip(at2(0.28, q - 0.13), at2(0.28 + e, q), 0.035, 0.04, 0.01), { at: [0, 0, 0.25], color: GOLD });
    }
    for (const [a0, a1] of [[1.5, 1.76], [1.8, 1.97]]) b.add('metal', plate(slice(1.45, 2.1, s * a0, s * a1), 0.07), { at: [0, cy, 0.13], color: BRONZE, kind: 0.12 });
    for (let k = 0; k < 7; k++) {
      const a = Math.PI - 0.16 - k * 0.145, m = a - 0.056;
      b.add('metal', plate(slice(1.0 + (k > 4 ? 0.2 : 0), 2.12, s * a, s * (a - 0.112), 2), 0.08, 0.016), { at: [0, cy, 0.13], color: k % 2 ? OLD_BRONZE : BRONZE, kind: 0.1 });
      b.add('metal', strip([Math.sin(s * m) * 1.3, cy + Math.cos(m) * 1.3], [Math.sin(s * m) * 2.0, cy + Math.cos(m) * 2.0], 0.05, 0.03, 0.01), { at: [0, 0, 0.205], color: k % 2 ? COPPER : GOLD });
    }
  }
  for (const r of [1.16, 1.3]) b.add('metal', turned([[r, 0.13], [r, 0.3 - (r - 1.16) * 0.5], [r - 0.09, 0.3 - (r - 1.16) * 0.5], [r - 0.09, 0.13]], 24, 0.012, Math.PI * 0.2, Math.PI * 0.8), { at: [0, WHEEL.y, 0], color: r > 1.2 ? BRONZE : GOLD });
  for (const [w, h, c] of [[0.38, 0.3, OLD_BRONZE], [0.2, 0.35, BRONZE]] as const) b.add('metal', plate([[-w / 2, -2.3], [w / 2, -2.3], [w / 2, 2.3], [-w / 2, 2.3]], h - 0.1), { at: [0, cy, 0.1], color: c, kind: 0.04 });
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) studs(b, s * 0.145, cy + (k < 2 ? 1.2 + k * 0.75 : -1.5 - (k - 2) * 0.6), 0, 0.3, 1, 0.028, 0, GOLD);
  // round bed of the wheel
  b.add('metal', turned([[1.06, 0.13], [1.06, 0.28], [0.92, 0.33], [0.84, 0.33], [0.82, 0.27], [0, 0.27]], fine ? 48 : 24), { at: [0, WHEEL.y, 0], color: [0.15, 0.1, 0.055], kind: 0.14 });
  studs(b, 0, WHEEL.y, 0.97, 0.31, 12, 0.036, 0.26, GOLD);
  // eyes: thick flange, seat and bolts; the glass is a mesh of its own
  for (const [x, y] of EYES) {
    b.add('metal', turned([[0.96, 0.1], [0.96, 0.33], [0.9, 0.4], [0.76, 0.4], [0.72, 0.36], [EYE_R, 0.33], [EYE_R, 0.12]], fine ? 48 : 24), { at: [x, y, 0], color: OLD_BRONZE, kind: 0.1 });
    b.add('metal', turned([[0.745, 0.37], [0.745, 0.43], [0.69, 0.43], [0.69, 0.33]], fine ? 48 : 24, 0.01), { at: [x, y, 0], color: COPPER });
    studs(b, x, y, 0.84, 0.4, 10, 0.042, 0.31, GOLD);
  }
  // guides of the bolts in copper, straps of the hinge
  for (const s of [-1, 1]) {
    b.add('metal', plate([[s * 1.98, -0.28], [s * 2.72, -0.28], [s * 2.9, -0.16], [s * 2.9, 0.16], [s * 2.72, 0.28], [s * 1.98, 0.28], [s * 1.8, 0.1], [s * 1.8, -0.1]], 0.1), { at: [0, WHEEL.y, 0.3], color: DULL, kind: 0.18 });
    for (const x of [2.12, 2.64]) b.box('metal', s * x, WHEEL.y, 0.5, 0.16, 0.3, 0.26, { color: COPPER, b: 0.03, solid: false });
    b.box('metal', s * 1.36, WHEEL.y, 0.42, 0.14, 0.26, 0.3, { color: COPPER, b: 0.03, solid: false });
    for (const q of [-0.2, 0.2]) for (const x of [1.98, 2.38, 2.78]) studs(b, s * x, WHEEL.y + q * (x > 2.7 ? 0.7 : 1), 0, 0.4, 1, 0.03, 0, GOLD);
    for (const y of [1.66, 2.56]) b.box('metal', 0, cy + s * y, 0.47, 0.3, 0.16, 0.3, { color: COPPER, b: 0.03, solid: false });
  }
  for (const y of [1.98, 4.9]) {
    b.add('metal', plate([[-2.2, -0.09], [-2.46, -0.24], [-3.46, -0.27], [-3.46, 0.27], [-2.46, 0.24], [-2.2, 0.09]], 0.24, 0.035), { at: [0, y, 0.3], color: COPPER, kind: 0.06 });
    b.add('metal', strip([-2.4, 0], [-3.1, 0], 0.1, 0.06), { at: [0, y, 0.53], color: DULL, kind: 0.1 });
    for (const x of [2.5, 2.8, 3.1]) for (const e of [-1, 1]) studs(b, -x, y + e * 0.165, 0, 0.54, 1, 0.045, 0, GOLD);
    b.add('metal', lathe([[0, -0.2], [0.26, -0.2], [0.29, -0.17], [0.29, 0.17], [0.26, 0.2], [0, 0.2]], fine ? 20 : 10), { at: [HINGE.x, y, HINGE.z], color: DULL, kind: 0.05 });
  }
  b.walls.push([-2.1, cy - 2.1, -0.4, 2.1, cy + 2.1, 0.13], ...EYES.map(([x, y]) => [x - 0.7, y - 0.7, 0.1, x + 0.7, y + 0.7, 0.34]), [-0.19, cy - 2.3, 0.1, 0.19, cy + 2.3, 0.3], [-0.75, WHEEL.y - 0.75, 0.1, 0.75, WHEEL.y + 0.75, 0.3]);
  b.shade(0.5, 14);
  return b;
}
/** Hand wheel, shaft and its gear, around the origin. */
export function buildWheel(fine: boolean) {
  const b = new Builder(fine), R = 0.97, rim = tube(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * TAU) * R, Math.sin((i / 24) * TAU) * R, 0.74] as const), 0.085, fine ? 64 : 30, fine ? 10 : 6, true);
  delete rim.uv;
  b.add('metal', rim, { color: [0.105, 0.088, 0.072], kind: -0.25 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; b.add('metal', bevelBox(0.19, 0.09, 0.19, 0.02), { at: [Math.cos(a) * R, Math.sin(a) * R, 0.74], rot: [0, 0, a], color: k % 2 ? COPPER : GOLD, kind: -0.1 }); }
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); b.add('metal', strip([c * 0.2, s * 0.2], [c * 0.93, s * 0.93], 0.105, 0.09, 0.025), { at: [0, 0, 0.69], color: BRONZE, kind: -0.1 }); b.add('metal', strip([c * 0.3, s * 0.3], [c * 0.86, s * 0.86], 0.035, 0.03, 0.01), { at: [0, 0, 0.775], color: GOLD, kind: -0.15 }); }
  b.add('metal', gear(fine ? 32 : 24, 0.53, 0.09), { at: [0, 0, 0.5], color: BRASS, kind: -0.1 });
  b.add('metal', turned([[0.44, 0.58], [0.44, 0.62], [0.38, 0.63], [0.36, 0.59]], fine ? 32 : 18, 0.01), { color: COPPER, kind: -0.1 });
  b.add('metal', turned([[0.3, 0.3], [0.3, 0.68], [0.27, 0.72], [0.22, 0.84], [0.17, 0.86], [0.13, 0.93], [0.07, 0.94], [0.05, 0.9], [0, 0.9]], fine ? 32 : 16), { color: GOLD, kind: -0.15 });
  studs(b, 0, 0, 0.235, 0.76, 6, 0.028, 0, IRON);
  b.shade(0.3, 8);
  return b;
}
/** Small gear driven by the big one. */
export function buildPinion(fine: boolean) {
  const b = new Builder(fine);
  b.add('metal', gear(12, 0.205, 0.08), { at: [0, 0, 0.505], color: COPPER, kind: -0.05 });
  b.add('metal', turned([[0.07, 0.3], [0.07, 0.62], [0, 0.63]], 12, 0.012), { color: GOLD, kind: -0.1 });
  return b;
}
export const PINION = { x: 0.52, y: -0.49, ratio: -2.6 };
/** One sliding bolt along +X, as far from the centre as it goes. Four of them are drawn at once. */
export function buildBolt(fine: boolean) {
  const b = new Builder(fine), n = fine ? 16 : 9, bar = (p: P2[]) => along('x', turned(p, n, 0.012));
  b.add('metal', bar([[0, 1.2], [0.08, 1.2], [0.08, 3.5], [0.06, 3.56], [0, 3.56]]), { color: GOLD, kind: -0.15 });
  for (const x of [1.62, 2.9]) b.add('metal', bar([[0.08, x], [0.122, x + 0.01], [0.122, x + 0.11], [0.08, x + 0.12]]), { color: COPPER, kind: -0.1 });
  return b;
}
/** Needle of a dial of radius 1, pointing up. */
export function buildNeedle() { const b = new Builder(false); b.add('metal', plate([[-0.07, -0.25], [0.07, -0.25], [0.02, 0.86], [-0.02, 0.86]], 0.06, 0.01), { at: [0, 0, 0.3], color: [0.02, 0.012, 0.01], kind: -1 }); return b; }
