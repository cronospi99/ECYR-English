/* The moving half of the vault, built as a machine: leaf, hinge arms, hand wheel, gear train, racks and bolts,
   keeps in the ring, and the passage behind. Every part has its own place in depth; nothing crosses.
   Depth over the leaf's recessed plate: sector and racks 0.35-0.45, main and back gears 0.50-0.58, pinion and lay
   gears 0.62-0.70, bridge 0.76-0.82, hand wheel 1.05-1.3. */
import { Builder, bevelBox, lathe, tube, type RGB, type Raw } from '../scene/builder';
import { BRONZE, IRON, PAINT, pipe, type P3 } from '../scene/kit';
import { GLOW, KIND } from '../scene/materials';
import { along, plate, slice, strip, turned, type P2 } from './solids';
import { LAY, LAY_KEY, MODULE, PITCH, REACH, SECTOR_TEETH, TRAVEL, Z, radius, teeth } from './gears';
import { C, COPPER, DULL, EYES, EYE_R, GOLD, HINGE, HOLE, OLD_BRONZE, TAU, studs } from './model';

const STEEL: RGB = [0.42, 0.4, 0.36], BLACK: RGB = [0.012, 0.011, 0.01];
/** Axis of a bolt: distance to the line through the centre, height over the leaf; tip when shut. */
export const AXIS = 0.6, LIFT = 0.4, TIP = 3.42;
/** Heights of the two hinge arms over and under the centre. */
const ARMS = [-1.46, 1.46];
const spin = ([x, y]: P2, a: number): P2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Fixed parts of the lock and the hinge; they belong to the wall. */
export function buildFrame(b: Builder, fine: boolean) {
  const cy = C.y, seg = fine ? 72 : 36;
  // the ring: a rounded front, a seat cut in two steps for the leaf and its rubber, and the mouth of the passage
  b.add('metal', turned([[3.4, 0], [3.4, 0.14], [3.34, 0.22], [3.12, 0.22], [3.06, 0.15], [3.02, 0.1], [3.02, -0.16], [2.72, -0.18], [2.72, -0.34], [HOLE, -0.36], [HOLE, -0.62]], seg, 0.025), { at: [0, cy, 0], color: COPPER, kind: 0.02 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + TAU / 24; b.add('metal', plate(slice(3.07, 3.44, a - 0.035, a + 0.035, 2), 0.27, 0.02), { at: [0, cy, 0], color: DULL, kind: 0.34 }); studs(b, Math.sin(a) * 3.24, cy + Math.cos(a) * 3.24, 0, 0.27, 1, 0.058, 0, GOLD); }
  studs(b, 0, cy, 3.23, 0.22, fine ? 48 : 24, 0.036, TAU / 96, GOLD);
  // four keeps: two cheeks, a back and a strap in front; the bolt is seen inside them
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, put = (x: number, y: number, z: number, w: number, h: number, d: number, color: RGB, kind = 0.05) => { const q = spin([x, y], a), s = i % 2; b.box('metal', q[0], cy + q[1], z, s ? h : w, s ? w : h, d, { color, kind, b: 0.02, solid: false }); };
    for (const e of [-1, 1]) { put(3.27, AXIS + e * 0.215, 0.4, 0.42, 0.11, 0.42, DULL, 0.1); const q = spin([3.27, AXIS + e * 0.215], a); studs(b, q[0], cy + q[1], 0, 0.61, 1, 0.042, 0, GOLD); }
    put(3.52, AXIS, 0.38, 0.1, 0.54, 0.46, COPPER); put(3.33, AXIS, 0.6, 0.09, 0.4, 0.05, GOLD, 0);
    put(3.27, AXIS, 0.235, 0.42, 0.34, 0.03, BLACK, -1);
  }
  // fixed knuckles of the hinge: heavy blocks on the wall with the pin through them
  const barrel = lathe([[0, -0.17], [0.27, -0.17], [0.3, -0.14], [0.3, 0.14], [0.27, 0.17], [0, 0.17]], fine ? 22 : 10);
  for (const arm of ARMS) for (const e of [-1, 1]) {
    const y = cy + arm + e * 0.47;
    b.add('metal', barrel, { at: [HINGE.x, y, HINGE.z], color: COPPER, kind: 0.03 });
    b.box('metal', HINGE.x, y, 0.2, 0.5, 0.32, 0.4, { color: DULL, b: 0.035, kind: 0.14 });
    b.box('metal', HINGE.x - 0.02, y, 0.045, 0.74, 0.42, 0.09, { color: COPPER, b: 0.02, kind: 0.22, solid: false });
    for (const s of [-1, 1]) studs(b, HINGE.x - 0.02 + s * 0.31, y, 0, 0.09, 1, 0.042, 0, GOLD);
  }
  for (const arm of ARMS) b.add('metal', lathe([[0, -0.82], [0.12, -0.8], [0.16, -0.72], [0.16, -0.68], [0.1, -0.64], [0.1, 0.64], [0.19, 0.645], [0.19, 0.7], [0.15, 0.76], [0.08, 0.84], [0, 0.86]], fine ? 14 : 8), { at: [HINGE.x, cy + arm, HINGE.z], color: GOLD });
}

/** The leaf: a thick stepped plug with its rubber, a recessed plate for the works, and a wet side of its own. */
export function buildLeaf(fine: boolean) {
  const b = new Builder(fine), seg = fine ? 64 : 36, cy = C.y, at: P3 = [0, cy, 0], eye = fine ? 40 : 20;
  b.patina = -0.26; // clean plates; the verdigris stays where pieces meet
  b.add('metal', turned([[0, -0.66], [0.4, -0.66], [0.46, -0.6], [2.05, -0.6], [2.12, -0.72], [2.32, -0.72], [2.44, -0.64], [2.44, -0.44], [2.56, -0.4], [2.58, -0.2], [2.68, -0.17], [2.68, -0.06], [2.97, -0.05], [2.97, 0.02], [2.93, 0.04], [2.93, 0.1], [2.97, 0.12], [2.97, 0.2], [2.91, 0.25], [2.66, 0.25], [2.61, 0.19], [2.6, 0.04], [0, 0.04]], seg, 0.02), { at, color: OLD_BRONZE, kind: 0.1 });
  b.add('stone', turned([[2.9, -0.05], [2.9, -0.1], [2.87, -0.13], [2.79, -0.13], [2.76, -0.1], [2.76, -0.05]].map(([r, z]): P2 => [r, z]).reverse(), seg, 0.012), { at, color: BLACK, kind: KIND.cast }); // rubber joint
  // wet side: ribs, a boss with its nut, lugs, the backs of the eyes
  const wet = (g: Raw, x: number, y: number, z: number, color: RGB, kind: number) => b.add('metal', g, { at: [x, cy + y, z], rot: [0, Math.PI, 0], color, kind });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.157; wet(strip([Math.cos(a) * 0.5, Math.sin(a) * 0.5], [Math.cos(a) * 2.06, Math.sin(a) * 2.06], 0.13, 0.13), 0, 0, -0.59, DULL, 0.34); wet(small2(0.05), Math.cos(a) * -2.22, Math.sin(a) * 2.22, -0.72, GOLD, 0.1); }
  wet(turned([[0.44, 0], [0.44, 0.14], [0.36, 0.2], [0.22, 0.2], [0.2, 0.3], [0, 0.32]], 6, 0.02), 0, 0, -0.64, COPPER, 0.2);
  for (const r of [1.3]) wet(turned([[r, 0], [r, 0.07], [r - 0.1, 0.07], [r - 0.1, 0]], seg, 0.012), 0, 0, -0.6, COPPER, 0.3);
  for (const [x, y] of EYES) wet(turned([[0.62, 0], [0.62, 0.1], [0.55, 0.15], [0.48, 0.15], [0.46, 0.02]], eye), x, y - cy, -0.6, COPPER, 0.24);
  for (let k = 0; k < (fine ? 30 : 16); k++) { const a = (k / (fine ? 30 : 16)) * TAU; b.add('metal', lathe([[0.04, 0], [0.034, 0.02], [0, 0.034]], 6), { at: [Math.cos(a) * 2.44, cy + Math.sin(a) * 2.44, -0.54], rot: [0, 0, a - Math.PI / 2], color: GOLD, kind: 0 }); }
  // front rim: brass lines and big heads, left out where guides and arms sit
  for (const r of [2.9, 2.69]) b.add('metal', turned([[r, 0.24], [r, 0.277], [r - 0.03, 0.277], [r - 0.03, 0.24]], seg, 0.007), { at, color: r > 2.8 ? COPPER : GOLD });
  for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * TAU, x = Math.cos(a) * 2.79, y = Math.sin(a) * 2.79, busy = [0, 1, 2, 3].some((i) => { const q = spin([x, y], (-i * Math.PI) / 2); return q[0] > 2 && Math.abs(q[1] - AXIS) < 0.34; }) || (x < -2 && ARMS.some((h) => Math.abs(y - h) < 0.34)); if (!busy) studs(b, x, cy + y, 0, 0.25, 1, 0.08, 0, GOLD); }
  b.add('metal', turned([[2.5, 0.04], [2.5, 0.09], [2.44, 0.09], [2.44, 0.04]], seg, 0.01), { at, color: COPPER });
  // bed of the gear train: two steps, a ring of screws
  b.add('metal', turned([[1.3, 0.04], [1.3, 0.1], [1.24, 0.13], [1.2, 0.13], [1.18, 0.1], [0, 0.1]], fine ? 56 : 28, 0.012), { at, color: [0.13, 0.082, 0.05], kind: 0.06 });
  b.add('metal', turned([[1.235, 0.1], [1.235, 0.155], [1.205, 0.155], [1.205, 0.1]], fine ? 56 : 28, 0.007), { at, color: GOLD });
  studs(b, 0, cy, 1.1, 0.1, 16, 0.03, 0.2, GOLD);
  // rays in the two lower quarters, a stepped sun over the wheel
  for (const mid of [-2.11, -0.54]) for (let k = -3; k <= 3; k++) {
    const a = Math.PI / 2 - (mid + k * 0.165), r0 = 1.42 + Math.abs(k) * 0.05;
    b.add('metal', plate(slice(r0, 2.38, a - 0.07, a + 0.07, 2), 0.07, 0.016), { at: [0, cy, 0.04], color: k % 2 ? OLD_BRONZE : BRONZE, kind: 0.06 });
    b.add('metal', strip([Math.sin(a) * (r0 + 0.1), cy + Math.cos(a) * (r0 + 0.1)], [Math.sin(a) * 2.28, cy + Math.cos(a) * 2.28], 0.045, 0.03, 0.01), { at: [0, 0, 0.1], color: k % 2 ? COPPER : GOLD });
  }
  for (let k = -2; k <= 2; k++) { const a = 0.1 + k * 0.1; b.add('metal', plate(slice(1.42, 2.36 - Math.abs(k) * 0.2, a - 0.042, a + 0.042, 2), 0.1 - Math.abs(k) * 0.018, 0.014), { at: [0, cy, 0.04], color: k % 2 ? COPPER : GOLD, kind: 0.03 }); }
  // eyes: thick flange, seat and bolts
  for (const [x, y] of EYES) {
    b.add('metal', turned([[0.6, 0.02], [0.6, 0.2], [0.55, 0.26], [0.5, 0.26], [0.48, 0.23], [EYE_R, 0.2], [EYE_R, 0.02]], eye, 0.016), { at: [x, y, 0], color: COPPER, kind: 0.06 });
    b.add('metal', turned([[0.505, 0.25], [0.505, 0.29], [0.47, 0.29], [0.47, 0.2]], eye, 0.008), { at: [x, y, 0], color: GOLD });
    studs(b, x, y, 0.555, 0.235, 12, 0.034, 0.26, GOLD);
  }
  // for every bolt: a bracket with its stop, a guide let into the rim, a roller behind the rack
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, s = i % 2, put = (x: number, y: number, z: number, w: number, h: number, d: number, color: RGB, kind = 0.04) => { const q = spin([x, y], a); b.box('metal', q[0], cy + q[1], z, s ? h : w, s ? w : h, d, { color, kind, b: 0.022, solid: false }); }, stud = (x: number, y: number, z: number, r: number) => { const q = spin([x, y], a); studs(b, q[0], cy + q[1], 0, z, 1, r, 0, GOLD); };
    put(1.58, AXIS, 0.1, 0.44, 0.56, 0.1, DULL); put(1.58, AXIS, 0.34, 0.14, 0.27, 0.42, COPPER); for (const [x, y] of [[-0.16, -0.22], [0.16, -0.22], [-0.16, 0.22], [0.16, 0.22]]) stud(1.58 + x, AXIS + y, 0.15, 0.028);
    put(2.72, AXIS, 0.27, 0.5, 0.66, 0.06, DULL, 0.1); for (const e of [-1, 1]) { put(2.72, AXIS + e * 0.205, 0.4, 0.4, 0.1, 0.34, COPPER); stud(2.56, AXIS + e * 0.285, 0.3, 0.026); stud(2.88, AXIS + e * 0.285, 0.3, 0.026); }
    for (const x of [2.58, 2.86]) put(x, AXIS, 0.575, 0.09, 0.5, 0.05, GOLD, -0.05);
    const q = spin([0.14, AXIS + 0.165], a); b.add('metal', turned([[0.05, 0.1], [0.05, 0.47], [0.02, 0.49], [0, 0.49]], 10, 0.01), { at: [q[0], cy + q[1], 0], color: STEEL, kind: -0.2 });
  }
  // arms of the hinge: bolted across the rim, they end in a knuckle on the pin and turn with the leaf
  for (const arm of ARMS) {
    const y = cy + arm;
    b.add('metal', plate([[-2.06, -0.13], [-2.2, -0.27], [-3.3, -0.27], [-3.46, -0.2], [-3.46, 0.2], [-3.3, 0.27], [-2.2, 0.27], [-2.06, 0.13]], 0.28, 0.035), { at: [0, y, 0.24], color: COPPER, kind: 0.05 });
    b.add('metal', plate([[-2.3, -0.1], [-3.22, -0.15], [-3.22, 0.15], [-2.3, 0.1]], 0.09, 0.02), { at: [0, y, 0.52], color: DULL, kind: 0.08 });
    for (const x of [2.24, 2.5, 2.9]) for (const e of [-1, 1]) studs(b, -x, y + e * 0.19, 0, 0.52, 1, 0.044, 0, GOLD);
    b.add('metal', lathe([[0, -0.28], [0.29, -0.28], [0.32, -0.25], [0.32, -0.12], [0.3, -0.1], [0.3, 0.1], [0.32, 0.12], [0.32, 0.25], [0.29, 0.28], [0, 0.28]], fine ? 22 : 12), { at: [HINGE.x, y, HINGE.z], color: DULL, kind: 0.03 });
    b.add('metal', plate([[-2.5, -0.2], [-3.2, -0.2], [-3.2, 0.2], [-2.5, 0.2]], 0.3, 0.02), { at: [0, y, -0.06], color: DULL, kind: 0.2 });
  }
  // bridge over the gears: it holds the far end of the three shafts
  const [l, r] = LAY.map((a): P2 => [Math.cos(a) * REACH, Math.sin(a) * REACH]), top: P2 = [0, 1.02];
  for (const [p, q] of [[l, [0, 0]], [r, [0, 0]], [[0, 0], top]] as [P2, P2][]) b.add('metal', strip([p[0], cy + p[1]], [q[0], cy + q[1]], 0.13, 0.06, 0.016), { at: [0, 0, 0.765], color: BRONZE, kind: 0 });
  for (const p of [l, r, top]) { b.add('metal', turned([[0.1, 0.755], [0.1, 0.85], [0.07, 0.87], [0.045, 0.87], [0.04, 0.9], [0, 0.905]], fine ? 18 : 10, 0.01), { at: [p[0], cy + p[1], 0], color: GOLD, kind: -0.1 }); }
  b.add('metal', turned([[0.08, 0.1], [0.08, 0.77], [0, 0.77]], 12, 0.01), { at: [top[0], cy + top[1], 0], color: STEEL });
  b.add('metal', turned([[0.16, 0.755], [0.16, 0.86], [0.1, 0.87], [0.1, 0.8]], fine ? 24 : 12, 0.01), { at, color: GOLD, kind: -0.1 });
  b.walls.push([-2.1, cy - 2.1, -0.5, 2.1, cy + 2.1, 0.04], ...EYES.map(([x, y]) => [x - 0.45, y - 0.45, 0.04, x + 0.45, y + 0.45, 0.2]), [-0.5, cy - 0.5, 0.1, 0.5, cy + 0.5, 0.5]);
  b.shade(0.5, 14);
  return b;
}
const small2 = (s: number) => turned([[s, 0], [s * 0.8, s * 0.55], [0, s * 0.8]], 7, s * 0.1);

/** Gear with windows, so the wheel behind is seen through it. */
function wheelGear(z: number, h: number, hub: number, windows: number, from = 0): Raw {
  const r0 = hub + 0.035, r1 = radius(z) - 2.9 * MODULE, holes: P2[][] = [];
  if (r1 - r0 > 0.05) for (let k = 0; k < windows; k++) { const a = (k / windows) * TAU, half = Math.PI / windows, g = 0.03; holes.push(slice(r0, r1, a - half + g / r0, a + half - g / r0, 5).map(([x, y], i, all) => (i < all.length / 2 ? [x, y] : [x, y]) as P2)); }
  return plate(teeth(z, from), h, 0.008, holes);
}
/** Hand wheel, its shaft and the pinion cut on it, around the door's axis. */
export function buildWheel(fine: boolean) {
  const b = new Builder(fine), R = 0.86, z = 1.12, arms = 5, n = fine ? 70 : 35, rim = tube(Array.from({ length: 25 }, (_, i) => [Math.cos((i / 25) * TAU) * R, Math.sin((i / 25) * TAU) * R, z] as const), 0.072, n, fine ? 12 : 7, true);
  delete rim.uv;
  b.add('metal', rim, { color: [0.2, 0.105, 0.06], kind: -0.2 });
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), mid = a + Math.PI / arms;
    // spoke: wide at the hub, narrow at the rim, with a rib on top
    const q = (d: number, w: number): P2 => [c * d - s * w, s * d + c * w];
    b.add('metal', plate([q(0.13, -0.085), q(0.8, -0.04), q(0.8, 0.04), q(0.13, 0.085)], 0.1, 0.022), { at: [0, 0, z - 0.05], color: BRONZE, kind: -0.15 });
    b.add('metal', strip([c * 0.2, s * 0.2], [c * 0.76, s * 0.76], 0.03, 0.035, 0.01), { at: [0, 0, z + 0.045], color: GOLD, kind: -0.2 });
    b.add('metal', bevelBox(0.19, 0.13, 0.19, 0.03), { at: [c * R, s * R, z], rot: [0, 0, a], color: GOLD, kind: -0.15 }); // ferrule where it meets the rim
    studs(b, c * R, s * R, 0, z + 0.095, 1, 0.026, 0, IRON);
    // black grip between two ferrules, worn bright at its edges
    const grip = tube(Array.from({ length: 7 }, (_, i) => { const t = mid + (i / 6 - 0.5) * 0.62; return [Math.cos(t) * R, Math.sin(t) * R, z] as const; }), 0.088, fine ? 12 : 6, fine ? 10 : 6); delete grip.uv;
    b.add('metal', grip, { color: [0.045, 0.04, 0.036], kind: -0.3 });
    for (const e of [-1, 1]) { const t = mid + e * 0.33; b.add('metal', bevelBox(0.19, 0.035, 0.19, 0.01), { at: [Math.cos(t) * R, Math.sin(t) * R, z], rot: [0, 0, t], color: COPPER, kind: -0.1 }); }
  }
  // crank handle on one grip: it tells at a glance how far the wheel has turned
  const h = Math.PI / 2 + Math.PI / arms; b.add('metal', turned([[0.06, 0.05], [0.06, 0.12], [0.04, 0.14], [0.055, 0.2], [0.062, 0.32], [0.045, 0.39], [0, 0.41]], fine ? 14 : 8, 0.012), { at: [Math.cos(h) * R, Math.sin(h) * R, z], color: [0.3, 0.05, 0.03], kind: -0.3 });
  b.add('metal', turned([[0.25, z - 0.13], [0.25, z + 0.05], [0.22, z + 0.09], [0.17, z + 0.1], [0.15, z + 0.15], [0.1, z + 0.16]], fine ? 30 : 14, 0.014), { color: GOLD, kind: -0.15 });
  b.add('metal', turned([[0.1, z + 0.14], [0.1, z + 0.22], [0.045, z + 0.235], [0.04, z + 0.27], [0, z + 0.275]], 6, 0.012), { color: STEEL, kind: -0.2 }); // hexagonal nut
  studs(b, 0, 0, 0.2, z + 0.085, 10, 0.02, 0, IRON);
  b.add('metal', turned([[0.075, 0.1], [0.075, 1.02], [0.12, 1.03], [0.12, z]], fine ? 16 : 9, 0.01), { color: STEEL, kind: -0.2 });
  b.add('metal', plate(teeth(Z.hand), 0.08, 0.008), { at: [0, 0, 0.62], color: GOLD, kind: -0.15 });
  b.shade(0.25, 8);
  return b;
}
/** One lay shaft: the big gear takes the pinion, the small one behind it drives the centre. */
export function buildLay(fine: boolean, k: number) {
  const b = new Builder(fine);
  b.add('metal', wheelGear(Z.lay, 0.08, 0.13, 5), { at: [0, 0, 0.62], color: k ? COPPER : GOLD, kind: -0.1 });
  b.add('metal', turned([[radius(Z.lay) - 2.1 * MODULE, 0.69], [radius(Z.lay) - 2.1 * MODULE, 0.715], [radius(Z.lay) - 2.9 * MODULE, 0.715], [radius(Z.lay) - 2.9 * MODULE, 0.69]], fine ? 40 : 20, 0.006), { color: BRONZE, kind: -0.1 });
  b.add('metal', plate(teeth(Z.back, LAY_KEY[k]), 0.08, 0.008), { at: [0, 0, 0.5], color: BRONZE, kind: -0.1 });
  b.add('metal', turned([[0.055, 0.1], [0.055, 0.6], [0.13, 0.61], [0.13, 0.735], [0.09, 0.75], [0, 0.75]], fine ? 16 : 9, 0.01), { color: STEEL, kind: -0.2 });
  b.shade(0.2, 8);
  return b;
}
/** Main gear and, behind it, the sector that finds the racks one by one. */
export function buildMain(fine: boolean) {
  const b = new Builder(fine), p = (2 * Math.PI) / Z.sector;
  b.add('metal', wheelGear(Z.main, 0.08, 0.14, 4), { at: [0, 0, 0.5], color: COPPER, kind: -0.1 });
  b.add('metal', plate(teeth(Z.sector, -(SECTOR_TEETH - 0.5) * p, SECTOR_TEETH, radius(Z.sector) - 2.6 * MODULE), 0.1, 0.01), { at: [0, 0, 0.35], color: GOLD, kind: -0.1 });
  b.add('metal', turned([[0.16, 0.1], [0.16, 0.6], [0.09, 0.61]], fine ? 20 : 10, 0.01), { color: STEEL, kind: -0.2 });
  b.shade(0.2, 8);
  return b;
}
/** Bolt that points to +X: rack, rod, stop collar and a thick head. Four of them are drawn at once, turned about the centre. */
export function buildBolt(fine: boolean) {
  const b = new Builder(fine), n = fine ? 18 : 9, r = radius(Z.sector), bar: P2[] = [[-0.14, AXIS + 0.1], [-0.14, r + 1.25 * MODULE]];
  for (let k = 0; k <= SECTOR_TEETH; k++) { const x = k * PITCH; bar.push([x - 0.33 * PITCH, r + 1.2 * MODULE], [x - 0.14 * PITCH, r - MODULE], [x + 0.14 * PITCH, r - MODULE], [x + 0.33 * PITCH, r + 1.2 * MODULE]); }
  bar.push([TRAVEL + 0.18, r + 1.25 * MODULE], [TRAVEL + 0.18, AXIS + 0.1]);
  b.add('metal', plate(bar, 0.1, 0.01), { at: [0, 0, 0.35], color: STEEL, kind: -0.2 });
  const rod = (p: P2[], color: RGB, kind = -0.2) => b.add('metal', along('x', turned(p, n, 0.014)), { at: [0, AXIS, LIFT], color, kind });
  rod([[0, 0.74], [0.072, 0.74], [0.072, 2.1]], GOLD);
  const stop = 1.66 + TRAVEL; // it lands on the bracket when the bolt is all the way in
  rod([[0.07, stop - 0.002], [0.125, stop], [0.125, stop + 0.07], [0.1, stop + 0.09], [0.1, stop + 0.12]], COPPER, -0.1);
  rod([[0.1, stop + 0.1], [0.136, stop + 0.14], [0.136, TIP - 0.06], [0.1, TIP], [0, TIP]], STEEL, -0.25);
  for (const x of [2.46, 2.56]) rod([[0.136, x], [0.143, x + 0.005], [0.143, x + 0.03], [0.136, x + 0.035]], GOLD);
  b.shade(0.2, 8);
  return b;
}
/** The passage behind: ribs, lamps along both sides, a walkway, pipes, and the sea at the far end. */
export const TUNNEL = 13;
export function buildTunnel(fine: boolean) {
  const b = new Builder(fine), p: P2[] = [[HOLE, -0.6]], L = -TUNNEL, cy = C.y;
  for (let z = -1.5; z > L + 1; z -= 1.6) p.push([HOLE, z], [HOLE - 0.24, z - 0.06], [HOLE - 0.24, z - 0.26], [HOLE, z - 0.32]);
  p.push([HOLE, L]);
  b.add('stone', turned(p, fine ? 40 : 20), { at: [0, cy, 0], color: [PAINT[0] * 1.15, PAINT[1] * 1.2, PAINT[2] * 1.3], kind: KIND.paint });
  for (let z = -1.5; z > L + 1; z -= 1.6) {
    b.add('metal', turned([[HOLE - 0.23, z - 0.09], [HOLE - 0.27, z - 0.1], [HOLE - 0.27, z - 0.22], [HOLE - 0.23, z - 0.23]].reverse().map(([r, q]): P2 => [r, q]), fine ? 40 : 20, 0.01), { at: [0, cy, 0], color: COPPER, kind: 0.1 });
    for (const s of [-1, 1]) { // caged lamp on every rib
      const a = 0.42, x = s * Math.cos(a) * 2.3, y = cy + Math.sin(a) * 2.3;
      b.add('glow', lathe([[0.02, -0.19], [0.085, -0.14], [0.085, 0.14], [0.02, 0.19]], 8), { at: [x, y, z - 0.16], color: [4.2, 1.9, 0.5], kind: GLOW.win });
      for (const e of [-0.2, 0.2]) b.box('metal', x, y + e, z - 0.16, 0.22, 0.05, 0.22, { color: GOLD, b: 0.01, solid: false });
    }
  }
  const floorY = cy - 1.95; b.box('metal', 0, floorY - 0.04, L / 2 - 0.4, 2.3, 0.08, TUNNEL - 1, { color: IRON, kind: 0.1, b: 0.01, solid: false });
  for (let z = -1; z > L; z -= 0.8) b.box('metal', 0, floorY + 0.01, z, 2.2, 0.04, 0.1, { color: OLD_BRONZE, b: 0, kind: 0.1, solid: false });
  for (const s of [-1, 1]) { pipe(b, [[s * 2.15, cy - 0.9, -0.9], [s * 2.15, cy - 0.9, L + 0.2]], 0.09, 0.1, COPPER); pipe(b, [[s * 1.2, cy + 2.05, -0.9], [s * 1.2, cy + 2.05, L + 0.2]], 0.07, 0.14, DULL); }
  // far end: a round hatch with the light of the sea in its glass
  b.add('metal', turned([[HOLE, L], [HOLE, L + 0.2], [1.5, L + 0.2], [1.42, L + 0.34], [1.2, L + 0.34], [1.16, L + 0.1]], fine ? 40 : 20), { at: [0, cy, 0], color: DULL, kind: 0.2 });
  b.add('glow', turned([[1.2, L + 0.12], [0, L + 0.13]], 20), { at: [0, cy, 0], color: [0.05, 0.42, 0.37], kind: GLOW.win });
  for (const a of [0, Math.PI / 2]) b.add('metal', strip([-Math.cos(a) * 1.2, -Math.sin(a) * 1.2], [Math.cos(a) * 1.2, Math.sin(a) * 1.2], 0.09, 0.08), { at: [0, cy, L + 0.14], color: DULL });
  return b;
}
/** Hanging lamp with an enamelled shade; the origin is where it swings from. */
export const HANG = 2.5;
export function buildPendant(fine: boolean) {
  const b = new Builder(fine), n = fine ? 20 : 10, t = (p: P2[], color: RGB, kind = 0) => b.add('metal', lathe(p, n), { color, kind });
  t([[0.016, -HANG + 0.3], [0.016, 0]], GOLD); t([[0, -HANG + 0.42], [0.05, -HANG + 0.4], [0.07, -HANG + 0.28], [0.05, -HANG + 0.22]], GOLD);
  t([[0.3, -HANG - 0.02], [0.315, -HANG], [0.24, -HANG + 0.12], [0.1, -HANG + 0.2], [0.05, -HANG + 0.24]], [0.02, 0.14, 0.085], -1); t([[0.318, -HANG - 0.025], [0.325, -HANG], [0.31, -HANG + 0.02]], GOLD); t([[0.05, -HANG + 0.18], [0.27, -HANG]], [0.5, 0.4, 0.25], -1);
  b.add('glow', lathe([[0, -HANG - 0.07], [0.07, -HANG - 0.04], [0.085, -HANG + 0.03], [0.05, -HANG + 0.12]], n), { color: [3.6, 1.6, 0.4], kind: GLOW.warm });
  return b;
}
export const PENDANTS: P3[] = [[-2.78, 9.2, 2.0], [2.78, 9.2, 2.0]];
