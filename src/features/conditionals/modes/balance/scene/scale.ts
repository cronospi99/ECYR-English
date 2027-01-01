/* The big scale: an art deco column with a dial at the top, a beam on a knife edge and two pans on chains. Between the beam
   and the needle runs a train of gears that really fits: a sector on the beam, a double wheel, a pinion behind the needle.
   With the long hook the beam goes on to the right, twice as far. Also the frame where the shelves of the sub are tried. */
import * as THREE from 'three';
import { Builder, lathe, raw, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, IRON, STONE, fan } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { assemble, type Mats } from '../../../scene/props';
import { along, plate, slice, strip, turned, type P2 } from '../../../vault/solids';
import { LIT, SCALE, TRIAL } from './layout';
import { ribbon, signPlate } from './letters';
import { digits } from './pieces';
import { bolt, bolts, cog, disc, fluted, ngon, sector, steps } from './solids';

const GOLD: RGB = [0.66, 0.40, 0.145], OLD: RGB = [0.30, 0.19, 0.085], STEEL: RGB = [0.46, 0.45, 0.42], INK: RGB = [0.02, 0.016, 0.012], GREEN: RGB = [0.05, 0.13, 0.095], DEG = Math.PI / 180, TAU = Math.PI * 2;
/** Of the needle: where each zone of the dial ends. */
export const DIAL = { green: 7 * DEG, amber: 37 * DEG, most: 66 * DEG } as const;
/** Needle for a beam that leans x (-1..1). */
export const needleOf = (x: number) => Math.max(-1.1, Math.min(1.1, x)) * 60 * DEG;
/** The train of gears: the sector of the beam, the small and the big half of the double wheel, the pinion of the needle. */
const TRAIN = { beam: 0.62, small: 0.2, big: 0.243, needle: 0.137, tooth: 0.125 } as const;
export const SHAFT = SCALE.pivot + TRAIN.beam + TRAIN.small;
const teeth = (r: number) => Math.round((TAU * r) / TRAIN.tooth);
/** Turn of the double wheel for an angle of the needle. */
export const trainOf = (needle: number) => needle * (teeth(TRAIN.needle) / teeth(TRAIN.big));

/** What stands still. Origin: the foot of the column. */
export function buildColumn(b: Builder, fine: boolean, colours: boolean) {
  const n = fine ? 40 : 20, { pivot, dial, dialR: R } = SCALE, low = pivot - 1.0;
  // ---- stepped base of green marble, brass in the joints and four buttresses
  for (const [r, y, h, c, m] of [[1.75, 0, 0.16, STONE, 0], [1.45, 0.16, 0.2, DARK, 1], [1.12, 0.38, 0.26, DARK, 1]] as const) b.add('stone', lathe([[0, y], [r, y], [r, y + h - 0.03], [r - 0.03, y + h], [0, y + h]], n), { color: c, kind: m ? KIND.marble : 0 });
  for (const [r, y] of [[1.49, 0.35], [1.16, 0.63]]) b.add('metal', along('y', turned([[r - 0.1, y - 0.035], [r, y - 0.035], [r, y + 0.03], [r - 0.1, y + 0.03]], n, 0.012)), { color: BRASS, kind: -0.12 });
  for (let k = 0; k < 4; k++) { const M = new THREE.Matrix4().makeRotationY((k + 0.5) * (Math.PI / 2)), T = new THREE.Matrix4(); b.add('metal', plate(steps(0.56, 1.25, 4).map(([x, y]) => [x + 0.38, y + 0.64] as const), 0.11, 0.022), { matrix: T.copy(M).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.055)), color: k % 2 ? GOLD : GOLD, kind: -0.1 }); b.add('metal', plate(steps(0.56, 1.25, 4).map(([x, y]) => [-x - 0.38, y + 0.64] as const), 0.11, 0.022), { matrix: T.copy(M).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.055)), color: GOLD, kind: -0.1 }); }
  // ---- fluted shaft between two collars
  fluted(b, 'stone', [[0.43, 0.64], [0.4, 1.0], [0.34, 2.2], [0.31, low - 0.32]], 12, 0.13, fine, [0.05, 0.13, 0.095], KIND.marble);
  const collar = (y: number, r: number, t = 1) => { b.add('metal', along('y', turned([[0.24, y - 0.13 * t], [r - 0.05, y - 0.13 * t], [r - 0.05, y - 0.07 * t], [r + 0.03, y - 0.05 * t], [r + 0.03, y + 0.05 * t], [r - 0.05, y + 0.07 * t], [r - 0.05, y + 0.13 * t], [0.24, y + 0.13 * t]], n, 0.012)), { color: BRASS, kind: -0.15 }); b.add('metal', lathe([[r - 0.048, y - 0.068 * t], [r - 0.04, y - 0.06 * t], [r - 0.048, y - 0.05 * t]], n), { color: OLD, kind: 0.4 }); };
  collar(0.78, 0.52, 1.1); collar(2.35, 0.41, 0.9); collar(low - 0.36, 0.4, 1.0);
  fan(b, 0, 1.0, 0.44, 0, 0.5, 9); if (fine) fan(b, 0, 2.52, 0.33, 0, 0.36, 7);
  // capital: stepped out to carry the head
  b.add('metal', along('y', turned([[0.3, low - 0.24], [0.37, low - 0.22], [0.37, low - 0.14], [0.47, low - 0.1], [0.47, low - 0.02], [0.57, low + 0.02], [0.57, low + 0.1], [0, low + 0.1]], n, 0.014)), { color: GOLD, kind: -0.12 });
  // ---- head: two open cheeks with a seat of steel for the knife edge, and the two pillars of the dial behind the beam
  const cheek: P2[] = [[-0.44, low + 0.1], [0.44, low + 0.1], [0.42, low + 0.24], [0.3, pivot - 0.34], [0.2, pivot - 0.1], [0.2, pivot + 0.07], [0.12, pivot + 0.07], [0.02, pivot - 0.07], [-0.02, pivot - 0.07], [-0.12, pivot + 0.07], [-0.2, pivot + 0.07], [-0.2, pivot - 0.1], [-0.3, pivot - 0.34], [-0.42, low + 0.24]], hole: P2[] = [[-0.29, low + 0.25], [0.29, low + 0.25], [0.2, pivot - 0.38], [0.08, pivot - 0.24], [-0.08, pivot - 0.24], [-0.2, pivot - 0.38]];
  for (const z of [-0.36, 0.28]) { b.add('metal', plate(cheek, 0.08, 0.018, [hole]), { at: [0, 0, z], color: GOLD, kind: -0.1 }); if (z > 0) { b.add('metal', ribbon([...hole, hole[0]], 0.035, 0.02), { at: [0, 0, z + 0.08], color: BRASS, kind: -0.25 }); b.add('metal', plate([[-0.13, pivot + 0.055], [-0.02, pivot - 0.085], [0.02, pivot - 0.085], [0.13, pivot + 0.055], [0.13, pivot - 0.02], [0.05, pivot - 0.14], [-0.05, pivot - 0.14], [-0.13, pivot - 0.02]], 0.03, 0.006), { at: [0, 0, z + 0.08], color: STEEL, kind: -0.5 }); for (const [x, y] of [[-0.35, low + 0.17], [0.35, low + 0.17], [-0.15, pivot - 0.19], [0.15, pivot - 0.19]]) bolt(b, 'metal', [x, y, z + 0.08], [0, 0, 1], 0.032, COPPER); } }
  for (const s of [-1, 1]) { b.add('metal', lathe([[0.075, low + 0.1], [0.075, low + 0.2], [0.045, low + 0.26], [0.04, pivot + 0.35], [0.07, pivot + 0.4], [0.07, pivot + 0.47], [0.04, pivot + 0.52], [0.04, dial - 0.28], [0.08, dial - 0.2]], fine ? 12 : 7), { at: [s * 0.5, 0, -0.3], color: BRASS, kind: -0.1 }); }
  b.box('metal', 0, SHAFT, -0.3, 1.0, 0.07, 0.05, { color: BRONZE, b: 0.012, solid: false }); b.add('metal', turned([[0.035, -0.3], [0.035, 0.44], [0.05, 0.445], [0.05, 0.47], [0, 0.48]], 10, 0.006), { at: [0, SHAFT, 0], color: STEEL, kind: -0.5 });
  // ---- the dial, over the head: a sun that rises
  const arcs = fine ? 34 : 17, face = dial, put = (g: ReturnType<typeof plate>, z: number, color: RGB, kind = -0.15, name = 'metal') => b.add(name, g, { at: [0, face, z], color, kind });
  const zone = (a0: number, a1: number, color: RGB) => { for (const s of [-1, 1]) put(plate(slice(R * 0.7, R * 0.88, Math.min(s * a0, s * a1), Math.max(s * a0, s * a1), fine ? 10 : 5), 0.02, 0.004), 0.13, color, LIT.dial, 'glow'); };
  for (let k = -6; k <= 6; k++) { const a = k * 14.5 * DEG, big = !(k & 1), l = R * (big ? 1.62 - 0.03 * Math.abs(k) : 1.44), w = big ? 0.075 : 0.05; put(plate([[Math.sin(a - w) * R * 1.16, Math.cos(a - w) * R * 1.16], [Math.sin(a + w) * R * 1.16, Math.cos(a + w) * R * 1.16], [Math.sin(a + w * 0.62) * l, Math.cos(a + w * 0.62) * l], [Math.sin(a) * (l + 0.05), Math.cos(a) * (l + 0.05)], [Math.sin(a - w * 0.62) * l, Math.cos(a - w * 0.62) * l]], big ? 0.08 : 0.05, 0.016), -0.08, big ? BRASS : COPPER, -0.1); }
  put(plate(slice(0.001, R * 1.24, -96 * DEG, 96 * DEG, arcs), 0.12, 0.03), -0.08, GOLD, -0.14); put(plate(slice(R * 1.17, R * 1.2, -96 * DEG, 96 * DEG, arcs), 0.012, 0.002), 0.04, OLD, 0.45);
  put(plate(slice(0.001, R, -93 * DEG, 93 * DEG, arcs), 0.02, 0.004), 0.06, [0.46, 0.38, 0.22], LIT.dial, 'glow');
  put(plate(slice(R * 0.68, R * 0.9, -DIAL.green, DIAL.green, 4), 0.024, 0.004), 0.13, [0.06, 1.25, 0.45], LIT.dial, 'glow');
  if (colours) { zone(DIAL.green * 1.25, DIAL.amber, [1.5, 0.62, 0.05]); zone(DIAL.amber * 1.04, DIAL.most, [1.25, 0.09, 0.04]); } else zone(DIAL.green * 1.25, DIAL.most, [0.30, 0.21, 0.09]);
  for (const [r0, r1, z, h, c] of [[1.06, 1.14, 0.05, 0.1, BRASS], [0.97, 1.06, 0.05, 0.14, GOLD]] as const) put(plate(slice(R * r0, R * r1, -95 * DEG, 95 * DEG, arcs), h, 0.016), z, c, -0.2);
  const tick = fine ? 2.2 : 5.5; for (let a = -66; a <= 66.1; a += tick) { const k = Math.round(a / tick), big = k % 5 === 0, t = a * DEG, r0 = R * (big ? 0.87 : 0.915); put(ribbon([[Math.sin(t) * r0, Math.cos(t) * r0], [Math.sin(t) * R * 0.965, Math.cos(t) * R * 0.965]], big ? 0.02 : 0.009), 0.0825, INK, -2); }
  put(ribbon(Array.from({ length: arcs + 1 }, (_, k) => { const a = (-66 + (132 * k) / arcs) * DEG; return [Math.sin(a) * R * 0.915, Math.cos(a) * R * 0.915] as const; }), 0.008), 0.0825, INK, -2);
  // stepped sill of the dial, with its finials
  for (const [y, w, h, d, c] of [[-0.09, 2.62, 0.1, 0.3, BRASS], [-0.17, 2.3, 0.07, 0.24, OLD], [-0.24, 1.5, 0.08, 0.2, GOLD]] as const) b.box('metal', 0, dial + y, -0.05, R * w, h, d, { color: c, kind: c === OLD ? 0.2 : -0.12, b: 0.02, solid: false });
  for (const s of [-1, 1]) b.add('metal', along('y', turned([[0.09, -0.04], [0.09, 0.02], [0.05, 0.05], [0.1, 0.13], [0.1, 0.19], [0.03, 0.3], [0, 0.32]], 12, 0.008)), { at: [s * R * 1.24, dial, 0], color: COPPER, kind: -0.1 });
  b.walls.push([-1.2, 0, -1.2, 1.2, 0.6, 1.2], [-0.35, 0.6, -0.35, 0.35, pivot - 1, 0.35]);
}
/** The double wheel of the train: the sector turns the small one, the big one turns the needle. Origin on its shaft. */
export function buildWheels(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 18 : 10; b.add('metal', cog(TRAIN.small, teeth(TRAIN.small), 0.08, 0), { at: [0, 0, 0.2], color: COPPER, kind: -0.2 }); b.add('metal', cog(TRAIN.big, teeth(TRAIN.big), 0.06, fine ? 5 : 0), { at: [0, 0, 0.31], color: BRASS, kind: -0.25 }); b.add('metal', turned([[0.08, 0.36], [0.08, 0.4], [0.03, 0.42]], n, 0.006), { color: BRONZE });
  const g = assemble(b, mats); g.name = 'wheels'; return g;
}
export function buildNeedle(mats: Mats) {
  const b = new Builder(true), R = SCALE.dialR; b.add('metal', plate([[-0.045, -0.14], [0.045, -0.14], [0.026, R * 0.58], [0.062, R * 0.62], [0, R * 0.9], [-0.062, R * 0.62], [-0.026, R * 0.58]], 0.03, 0.006), { color: [0.16, 0.018, 0.01], kind: -1 });
  b.add('metal', cog(TRAIN.needle, teeth(TRAIN.needle), 0.06, 0), { at: [0, 0, 0.16], color: BRASS, kind: -0.25 }); b.add('metal', turned([[0.05, 0], [0.05, 0.25], [0.03, 0.27], [0, 0.275]], 14, 0.008), { color: STEEL, kind: -0.5 }); const g = assemble(b, mats); g.name = 'needle'; return g;
}
/** The beam, from -reach to +reach, and as far again to the right when it has the long hook. Origin: the knife edge. */
export function buildBeam(mats: Mats, fine: boolean, reach: number, long: boolean) {
  const b = new Builder(fine), end = long ? reach * 2 : reach, web = (s: number) => {
    const h = (t: number) => 0.6 - 0.4 * t ** 0.8, n = 8, top: P2[] = [], low: P2[] = []; for (let k = 0; k <= n; k++) { const t = k / n; top.push([s * reach * t, h(t) * 0.55]); low.push([s * reach * t, -h(t) * 0.45]); }
    const windows = Array.from({ length: 4 }, (_, k): P2[] => { const a = 0.145 + k * 0.2, c = a + 0.155, q = (t: number, e: number) => h(t) * e; return [[s * reach * a, q(a, -0.25)], [s * reach * c, q(c, -0.24)], [s * reach * c, q(c, 0.34)], [s * reach * a, q(a, 0.35)]]; });
    for (const z of [0.03, -0.12]) b.add('metal', plate([...top, ...low.slice().reverse()], 0.08, 0.014, fine ? windows : []), { at: [0, 0, z], color: z > 0 ? GOLD : BRONZE, kind: -0.1 });
    for (const [edge, e] of [[top, -0.022], [low, 0.022]] as const) b.add('metal', ribbon(edge.map(([x, y]) => [x, y + e] as const), 0.045, 0.03), { at: [0, 0, 0.11], color: BRASS, kind: -0.25 });
    for (const [edge, y] of [[top, 0], [low, 0]] as const) for (let k = 0; k < n; k++) { const [x0, y0] = edge[k], [x1, y1] = edge[k + 1]; b.box('metal', (x0 + x1) / 2, (y0 + y1) / 2 + y, 0, Math.hypot(x1 - x0, y1 - y0) + 0.01, 0.025, 0.27, { rot: [0, 0, Math.atan2(y1 - y0, x1 - x0) * 1], color: BRONZE, kind: 0.02, b: 0, solid: false }); }
    if (fine) { for (const w of windows) b.add('metal', ribbon([...w, w[0]], 0.022, 0.014), { at: [0, 0, 0.11], color: OLD, kind: 0.3 }); for (let k = 0; k < 5; k++) { const t = 0.122 + k * 0.2; for (const e of [0.3, -0.2]) bolt(b, 'metal', [s * reach * t, h(t) * e, 0.11], [0, 0, 1], 0.022, COPPER, false); } }
  };
  web(1); web(-1);
  if (long) { b.box('metal', reach * 1.5, 0, 0, reach, 0.14, 0.12, { color: COPPER, b: 0.025, solid: false }); b.box('metal', reach * 1.5, 0, 0.065, reach, 0.05, 0.03, { color: BRASS, b: 0.01, solid: false }); for (const k of [1.06, 1.28, 1.5, 1.72, 1.94]) b.add('metal', along('x', turned([[0.06, -0.05], [0.115, -0.04], [0.115, 0.04], [0.06, 0.05]], 12, 0.01)), { at: [reach * k, 0, 0], color: BRASS, kind: -0.2 }); }
  // tie rods over a short king post
  for (const s of [-1, 1]) { b.add('metal', tube([[s * 0.05, 0.53, 0], [s * reach * 0.5, 0.36, 0], [s * reach * 0.94, 0.13, 0]], 0.026, fine ? 12 : 4, 7), { color: COPPER, kind: -0.1 }); b.add('metal', along('x', turned([[0.03, -0.1], [0.05, -0.08], [0.05, 0.08], [0.03, 0.1]], 8, 0.008)), { matrix: new THREE.Matrix4().makeRotationZ(-s * 0.16).setPosition(s * reach * 0.34, 0.425, 0), color: BRASS }); }
  b.add('metal', lathe([[0.1, 0.2], [0.06, 0.28], [0.06, 0.42], [0.1, 0.47], [0.1, 0.56], [0.04, 0.6], [0, 0.61]], 12), { color: BRASS, kind: -0.15 });
  // hub with the knife of steel, and the toothed sector in front of it
  b.add('metal', turned([[0.29, -0.15], [0.29, 0.15], [0.22, 0.18], [0.13, 0.19], [0, 0.19]], fine ? 30 : 15, 0.016), { color: GOLD, kind: -0.15 }); for (const s of [0]) b.add('metal', plate([[0, -0.07], [0.085, 0.075], [-0.085, 0.075]], 0.9, 0.006), { at: [s, 0, -0.44], color: STEEL, kind: -0.5 });
  b.add('metal', sector(TRAIN.beam, TRAIN.beam - 0.11, 31 * DEG, teeth(TRAIN.beam), 0.07), { at: [0, 0, 0.2], color: BRASS, kind: -0.25 }); for (const a of [-24, 0, 24]) b.add('metal', strip([Math.sin(a * DEG) * 0.12, Math.cos(a * DEG) * 0.12], [Math.sin(a * DEG) * (TRAIN.beam - 0.08), Math.cos(a * DEG) * (TRAIN.beam - 0.08)], a ? 0.05 : 0.065, 0.055, 0.01), { at: [0, 0, 0.2], color: BRONZE }); b.add('metal', turned([[0.15, 0.19], [0.15, 0.27], [0.11, 0.285]], fine ? 20 : 10, 0.01), { color: BRASS, kind: -0.2 });
  // ends: a fork with its pin, the ring of the pan, and a screw with the nut that sets the scale at zero
  for (const x of [-reach, reach, ...(long ? [end] : [])]) {
    const s = Math.sign(x); for (const z of [-0.15, 0.1]) b.add('metal', plate([[-0.1, 0.1], [-0.12, -0.02], [-0.06, -0.2], [0.06, -0.2], [0.12, -0.02], [0.1, 0.1]], 0.05, 0.012), { at: [x, 0, z], color: BRASS, kind: -0.15 }); b.add('metal', turned([[0.055, -0.2], [0.055, 0.17], [0.03, 0.19], [0, 0.19]], 10, 0.01), { at: [x, -0.02, 0], color: STEEL, kind: -0.5 });
    b.add('metal', raw(new THREE.TorusGeometry(0.085, 0.026, 6, fine ? 16 : 9)), { at: [x, -0.18, 0], color: COPPER, kind: -0.1 });
    if (x !== reach || !long) { b.add('metal', along('x', turned([[0.022, 0], [0.022, 0.34], [0, 0.35]], 8, 0.004)), { at: [x, 0, 0], rot: [0, s > 0 ? 0 : Math.PI, 0], color: STEEL, kind: -0.4 }); b.add('metal', along('x', turned([[0.02, 0.16], [0.075, 0.165], [0.075, 0.25], [0.02, 0.255]], 12, 0.01)), { at: [x, 0, 0], rot: [0, s > 0 ? 0 : Math.PI, 0], color: BRASS, kind: -0.2 }); }
  }
  const g = assemble(b, mats); g.name = 'beam'; return g;
}
/** Where the four chains of a pan take hold: on the yoke and on the rim, as [x, y, z] from the ring of the beam. */
export const slings = (r: number, drop: number) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => { const a = 25 * DEG; return [new THREE.Vector3(x * 0.15, -0.63, z * 0.1), new THREE.Vector3(x * Math.cos(a) * r * 0.985, -drop + 0.055, z * Math.sin(a) * r * 0.985)] as const; });
/** A pan with its yoke; the chains are drawn apart. Origin: the ring of the beam it hangs from. `r` = radius. */
export function buildPan(mats: Mats, fine: boolean, r: number, drop: number, mark: RGB) {
  const b = new Builder(fine), n = fine ? 34 : 15, y = -drop;
  b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.024, 6, fine ? 14 : 8)), { at: [0, -0.31, 0], rot: [0, Math.PI / 2, 0], color: BRASS, kind: -0.15 }); b.add('metal', along('y', turned([[0, -0.68], [0.05, -0.66], [0.11, -0.6], [0.11, -0.55], [0.055, -0.5], [0.05, -0.42], [0.08, -0.4], [0.05, -0.37], [0, -0.37]], 14, 0.008)), { color: GOLD, kind: -0.15 });
  for (const s of [-1, 1]) b.add('metal', strip([-0.19, s * 0.125], [0.19, -s * 0.125], 0.045, 0.045, 0.01), { at: [0, -0.56, 0], rot: [-Math.PI / 2, 0, 0], color: BRASS });
  // the dish: a turned bowl with a rolled rim, lined in old green enamel so that it does not dazzle
  b.add('metal', along('y', turned([[0, y - 0.3], [0.07, y - 0.29], [0.09, y - 0.23], [0.2, y - 0.2], [r * 0.5, y - 0.165], [r * 0.82, y - 0.1], [r * 0.97, y - 0.03], [r * 1.045, y - 0.02], [r * 1.06, y + 0.015], [r * 1.045, y + 0.05], [r * 0.99, y + 0.055], [r * 0.95, y + 0.02]], n, 0.01)), { color: GOLD, kind: -0.12 });
  b.add('metal', lathe([[r * 0.955, y + 0.02], [r * 0.9, y - 0.002], [0, y - 0.002]], n), { color: [0.05, 0.08, 0.06], kind: 0.55 }); b.add('metal', lathe([[r * 0.86, y - 0.001], [r * 0.845, y + 0.004], [r * 0.83, y - 0.001]], n), { color: BRASS });
  for (const [, [x, , z]] of slings(r, drop)) { b.add('metal', lathe([[0.03, 0], [0.045, 0.02], [0.035, 0.06], [0, 0.075]], 8), { at: [x, y + 0.03, z], color: COPPER }); }
  // a small lozenge of glass tells the arms apart
  b.add('metal', plate(ngon(0.1, 4).map(([x, q]) => [x * 1.35, q * 0.75] as const), 0.03, 0.01), { at: [0, y - 0.07, r * 0.985], rot: [0.5, 0, 0], color: BRASS, kind: -0.2 }); b.add('glow', plate(ngon(0.062, 4).map(([x, q]) => [x * 1.35, q * 0.75] as const), 0.012, 0.003), { at: [0, y - 0.058, r * 0.985 + 0.02], rot: [0.5, 0, 0], color: [mark[0] * 0.75, mark[1] * 0.75, mark[2] * 0.75], kind: LIT.dial });
  const g = assemble(b, mats); g.name = 'pan'; return g;
}
/** The frame of the shelves, each one with a plate that says how much it holds. Origin on the floor. */
export function buildTrial(mats: Mats, fine: boolean, plates: Readonly<Record<string, string>>) {
  const b = new Builder(fine), { width: w, top } = TRIAL, d = 1.1, n = fine ? 12 : 7, back = -d / 2 - 0.1;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const at = [(x * w) / 2, 0, (z * d) / 2 - 0.1] as const; b.add('metal', along('y', turned([[0.13, 0], [0.13, 0.08], [0.09, 0.1], [0.09, 0.2], [0.052, 0.24], [0.052, top + 0.9], [0.085, top + 0.94], [0.085, top + 1.02], [0.045, top + 1.06], [0.075, top + 1.14], [0, top + 1.26]], n, 0.01)), { at, color: BRASS, kind: -0.1 }); }
  // a back of dark enamel between brass laths: what is on a shelf is read against it
  b.add('metal', plate([[-w / 2, 0.55], [w / 2, 0.55], [w / 2, top + 0.9], [-w / 2, top + 0.9]], 0.04, 0.01), { at: [0, 0, back - 0.02], color: [0.022, 0.05, 0.042], kind: -0.55 }); for (const x of [-0.5, 0, 0.5]) b.box('trim', x * w * 0.62, (top + 1.45) / 2, back + 0.03, 0.03, top + 0.3, 0.03, { color: BRONZE, b: 0, solid: false });
  for (const [id, label] of Object.entries(plates)) {
    const y = TRIAL[id as 'top']; b.board('wood', 0, y - 0.05, -0.1, w - 0.06, 0.09, d, y * 3, { color: [0.26, 0.15, 0.075], b: 0.015 }); for (const z of [-1, 1]) b.box('metal', 0, y - 0.07, (z * d) / 2 - 0.1, w, 0.13, 0.07, { color: BRASS, kind: -0.1, b: 0.02, solid: false });
    for (const s of [-1, 1]) { b.add('metal', plate(steps(0.2, 0.3, 3).map(([q, e]) => [-s * (w / 2 - 0.04 - q), y - 0.13 - e] as const), 0.05, 0.01), { at: [0, 0, d / 2 - 0.13], color: GOLD }); b.add('metal', lathe([[0.05, -0.05], [0.075, -0.03], [0.075, 0.03], [0.05, 0.05]], n), { at: [(s * w) / 2, y - 0.07, d / 2 - 0.1], color: COPPER }); }
    signPlate(b, 0, y - 0.27, d / 2 - 0.11, 0.96, 0.32); digits(b, label, 0, y - 0.27, d / 2 - 0.055, 0.105);
    // socket of the lamp that answers, on its rod
    b.add('metal', turned([[0.12, -0.05], [0.12, 0.03], [0.095, 0.05], [0.09, 0]], n, 0.008), { at: [w / 2 + 0.16, y - 0.2, 0.43], color: BRASS, kind: -0.15 }); b.box('metal', w / 2 + 0.08, y - 0.2, 0.4, 0.16, 0.04, 0.04, { color: BRONZE, b: 0, solid: false });
  }
  b.box('metal', 0, top + 0.92, -0.1, w + 0.1, 0.1, d + 0.1, { color: GOLD, b: 0.03, solid: false }); b.box('metal', 0, top + 1.0, d / 2 - 0.1, w * 0.72, 0.09, 0.1, { color: BRASS, b: 0.02, solid: false }); fan(b, 0, top + 1.03, d / 2 - 0.13, 0, 0.42, 9);
  const g = assemble(b, mats); g.name = 'trial'; return g;
}
/** Counter on wheels. */
export function buildCounter(mats: Mats, fine: boolean, width: number) {
  const b = new Builder(fine), y = 1.02, d = 0.95, body = width - 0.3, face = d / 2 - 0.2, n = Math.round(width / 1.05), cell = body / n;
  for (let k = 0; k < 3; k++) b.board('wood', 0, y - 0.05, (k - 1) * (d / 3), width, 0.1, d / 3 - 0.008, 3 + k, { color: [0.27 - 0.03 * (k & 1), 0.145, 0.07], b: 0.012 }); for (const z of [-1, 1]) { b.box('metal', 0, y - 0.065, (z * d) / 2, width + 0.06, 0.12, 0.05, { color: BRASS, kind: -0.1, b: 0.015, solid: false }); b.box('metal', 0, y - 0.15, (z * (d - 0.1)) / 2, width - 0.06, 0.05, 0.05, { color: OLD, kind: 0.15, b: 0.01, solid: false }); }
  b.box('stone', 0, 0.58, -0.05, body, 0.66, d - 0.32, { color: GREEN, kind: KIND.marble, b: 0.03 });
  for (let k = 0; k <= n; k++) { const x = (k / n - 0.5) * body; b.box('metal', x, 0.58, face + 0.02, 0.1, 0.68, 0.06, { color: GOLD, kind: -0.1, b: 0.014, solid: false }); b.box('trim', x, 0.58, face + 0.055, 0.035, 0.6, 0.03, { color: BRASS, kind: -0.2, b: 0.008, solid: false }); if (k === n) break;
    const c = x + cell / 2, q = cell / 2 - 0.11, r = 0.25; b.add('trim', ribbon([[-q, -r], [q, -r], [q, r], [-q, r], [-q, -r]], 0.022, 0.016), { at: [c, 0.58, face], color: BRASS, kind: -0.1 });
    if (k & 1) fan(b, c, 0.42, face - 0.02, 0, 0.27, 7); else { b.add('trim', plate([[-0.15, 0], [0, -0.17], [0.15, 0], [0, 0.17]], 0.03, 0.012), { at: [c, 0.58, face], color: BRASS }); b.add('trim', ribbon([[-0.21, 0], [0, -0.23], [0.21, 0], [0, 0.23], [-0.21, 0]], 0.02, 0.014), { at: [c, 0.58, face], color: COPPER }); } }
  b.box('metal', 0, 0.235, face, body + 0.16, 0.07, 0.1, { color: BRONZE, b: 0.02, solid: false }); for (const s of [-1, 1]) { b.add('metal', tube([[s * (width / 2 - 0.02), 0.62, -0.28], [s * (width / 2 + 0.16), 0.66, -0.26], [s * (width / 2 + 0.16), 0.66, 0.26], [s * (width / 2 - 0.02), 0.62, 0.28]], 0.026, fine ? 14 : 6, 7), { color: BRASS, kind: -0.2 }); b.add('metal', along('x', turned([[0.07, 0], [0.07, 0.07], [0.045, 0.09], [0.045, 0.16], [0.1, 0.17], [0.1, 0.21], [0, 0.22]], 12, 0.008)), { at: [s * (body / 2 + 0.02), 0.34, 0.1], rot: [0, s > 0 ? 0 : Math.PI, 0], color: IRON }); }
  // wheels with a flange and five spokes, on their axles
  for (const s of [-1, 0, 1]) { const x = s * (width / 2 - 0.55); for (const z of [-0.3, 0.3]) { b.add('metal', turned([[0.17, -0.05], [0.19, -0.045], [0.19, -0.02], [0.16, -0.01], [0.16, 0.05], [0.125, 0.05], [0.12, 0.02], [0, 0.02]], fine ? 22 : 11, 0.008), { at: [x, 0.2, z], color: [0.12, 0.11, 0.09], kind: -0.3 }); if (z > 0) { for (let k = 0; k < 5; k++) b.add('metal', strip([0, 0.03], [0, 0.125], 0.03, 0.03, 0.005), { at: [x, 0.2, z + 0.02], rot: [0, 0, (k * TAU) / 5], color: BRONZE }); b.add('metal', turned([[0.05, 0.02], [0.05, 0.08], [0.02, 0.1], [0, 0.1]], 10, 0.008), { at: [x, 0.2, z], color: BRASS, kind: -0.2 }); } } b.box('metal', x, 0.3, 0.31, 0.3, 0.05, 0.05, { color: BRONZE, b: 0.01, solid: false }); }
  const g = assemble(b, mats); g.name = 'counter'; return g;
}
void disc; void bolts;
