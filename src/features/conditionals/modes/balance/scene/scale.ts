/* The big scale: an art deco column with a dial at the top, a beam on a knife edge and two pans on rods. With the long hook
   the beam goes on to the right, twice as far. Also the frame where the shelves of the sub are tried, with its gauge. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, tube, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, IRON, STONE, fan, type P3 } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { assemble, type Mats } from '../../../scene/props';
import { along, plate, slice, strip, turned } from '../../../vault/solids';
import { LIT, SCALE, TRIAL } from './layout';
import { digits } from './pieces';

const GOLD: RGB = [0.74, 0.44, 0.15], ENAMEL: RGB = [0.05, 0.13, 0.098], UP: P3 = [Math.PI / 2, 0, 0], DEG = Math.PI / 180;
/** Of the needle: where each zone of the dial ends. */
export const DIAL = { green: 7 * DEG, amber: 37 * DEG, most: 66 * DEG } as const;
/** Needle for a beam that leans x (-1..1). */
export const needleOf = (x: number) => Math.max(-1.1, Math.min(1.1, x)) * 60 * DEG;

/** What stands still. Origin: the foot of the column. */
export function buildColumn(b: Builder, fine: boolean, colours: boolean) {
  const n = fine ? 40 : 20, { pivot, dial, dialR: R } = SCALE;
  // stepped base of green marble and brass
  for (const [r, y, h, c, m] of [[1.75, 0, 0.16, STONE, 0], [1.45, 0.16, 0.2, DARK, 1], [1.12, 0.38, 0.26, DARK, 1]] as const) b.add('stone', lathe([[0, y], [r, y], [r, y + h - 0.03], [r - 0.03, y + h], [0, y + h]], 8 * (fine ? 4 : 2)), { color: c, kind: m ? KIND.marble : 0 });
  for (const [r, y] of [[1.49, 0.35], [1.16, 0.63]]) b.add('metal', lathe([[r - 0.1, y - 0.03], [r, y - 0.03], [r, y + 0.03], [r - 0.1, y + 0.03]], n), { color: BRASS });
  // column: a fluted shaft that narrows, with collars
  const flutes = 12, shaft: [number, number][] = [[0.5, 0.64], [0.52, 0.78], [0.42, 0.9], [0.36, 1.1], [0.27, pivot - 1.1], [0.3, pivot - 0.85]];
  b.add('stone', lathe(shaft, n), { color: [0.05, 0.13, 0.095], kind: KIND.marble });
  for (let k = 0; k < flutes; k++) { const a = ((k + 0.5) / flutes) * Math.PI * 2; b.add('metal', strip([0, 1.2], [0, pivot - 1.2], 0.07, 0.05, 0.015), { matrix: new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-0.024)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.34)), color: k % 2 ? BRONZE : BRASS }); }
  for (const [y, r] of [[1.0, 0.5], [2.35, 0.42], [pivot - 1.15, 0.38]]) { b.add('metal', lathe([[0.2, y - 0.09], [r, y - 0.07], [r + 0.03, y], [r, y + 0.07], [0.2, y + 0.09]], n), { color: BRASS, kind: -0.1 }); b.add('metal', lathe([[0.2, y - 0.15], [r - 0.03, y - 0.14], [r - 0.03, y - 0.09], [0.2, y - 0.09]], n), { color: COPPER }); }
  fan(b, 0, 1.28, 0.36, 0, 0.62, 9); fan(b, 0, 2.5, 0.3, 0, 0.44, 7);
  // fork that holds the knife edge, behind the beam
  for (const z of [-0.34, 0.34]) { b.add('metal', plate([[-0.34, pivot - 1.0], [0.34, pivot - 1.0], [0.3, pivot - 0.3], [0.17, pivot + 0.12], [-0.17, pivot + 0.12], [-0.3, pivot - 0.3]], 0.07, 0.02), { at: [0, 0, z - 0.035], color: GOLD, kind: 0.02 }); b.add('metal', turned([[0.16, 0], [0.16, 0.05], [0.1, 0.08], [0, 0.09]], fine ? 24 : 12, 0.012), { at: [0, pivot, z + 0.035], color: BRASS, kind: -0.2 }); }
  // the dial, over the fork: an arc like a rising sun
  const zone = (a0: number, a1: number, color: RGB) => { for (const s of [-1, 1]) b.add('glow', plate(slice(R * 0.68, R * 0.9, Math.min(s * a0, s * a1), Math.max(s * a0, s * a1), fine ? 10 : 5), 0.02, 0.004), { at: [0, dial, 0.13], color, kind: LIT.dial }); };
  b.add('metal', plate([...slice(0.001, R * 1.22, -105 * DEG, 105 * DEG, fine ? 30 : 15)], 0.14, 0.03), { at: [0, dial, -0.08], color: GOLD, kind: 0.02 });
  b.add('glow', plate(slice(0.001, R, -92 * DEG, 92 * DEG, fine ? 30 : 15), 0.02, 0.004), { at: [0, dial, 0.06], color: [0.46, 0.38, 0.22], kind: LIT.dial });
  b.add('glow', plate(slice(R * 0.66, R * 0.92, -DIAL.green, DIAL.green, 4), 0.024, 0.004), { at: [0, dial, 0.13], color: [0.06, 1.25, 0.45], kind: LIT.dial });
  if (colours) { zone(DIAL.green * 1.25, DIAL.amber, [1.5, 0.62, 0.05]); zone(DIAL.amber * 1.04, DIAL.most, [1.25, 0.09, 0.04]); } else zone(DIAL.green * 1.25, DIAL.most, [0.30, 0.21, 0.09]);
  b.add('metal', plate(slice(R * 0.97, R * 1.08, -94 * DEG, 94 * DEG, fine ? 34 : 17), 0.1, 0.015), { at: [0, dial, 0.06], color: BRASS, kind: -0.15 });
  for (let k = -6; k <= 6; k++) b.add('metal', plate(slice(R * 0.9, R * 0.97, k * 11 * DEG - 0.012, k * 11 * DEG + 0.012, 1), 0.012, 0), { at: [0, dial, 0.08], color: IRON, kind: -1 });
  for (let k = -5; k <= 5; k++) b.add('metal', plate(slice(R * 1.24, R * (1.62 - 0.045 * Math.abs(k)), k * 17 * DEG - 0.065, k * 17 * DEG + 0.065, 1), 0.07 + 0.03 * (k & 1), 0.015), { at: [0, dial, -0.07], color: k & 1 ? BRONZE : BRASS });
  b.add('metal', lathe([[0.2, pivot + 0.1], [0.14, pivot + 0.3], [0.2, dial - 0.1], [0.3, dial - 0.02]], fine ? 16 : 8), { at: [0, 0, -0.12], color: GOLD }); b.box('metal', 0, dial - 0.11, -0.01, R * 2.5, 0.14, 0.24, { color: BRASS, b: 0.03, solid: false });
  for (const s of [-1, 1]) b.add('metal', lathe([[0, -0.1], [0.09, -0.06], [0.11, 0], [0.09, 0.08], [0.03, 0.14], [0, 0.22]], 12), { at: [s * R * 1.24, dial - 0.06, 0], color: COPPER });
  b.walls.push([-1.2, 0, -1.2, 1.2, 0.6, 1.2], [-0.35, 0.6, -0.35, 0.35, pivot, 0.35]);
}
export function buildNeedle(mats: Mats) {
  const b = new Builder(true), R = SCALE.dialR; b.add('metal', plate([[-0.04, -0.14], [0.04, -0.14], [0.022, R * 0.6], [0.05, R * 0.62], [0, R * 0.86], [-0.05, R * 0.62], [-0.022, R * 0.6]], 0.03, 0.006), { color: [0.16, 0.018, 0.01], kind: -1 }); b.add('metal', turned([[0.085, 0], [0.085, 0.05], [0, 0.07]], 18, 0.01), { color: BRASS }); const g = assemble(b, mats); g.name = 'needle'; return g;
}
/** The beam, from -reach to +reach, and as far again to the right when it has the long hook. Origin: the knife edge. */
export function buildBeam(mats: Mats, fine: boolean, reach: number, long: boolean) {
  const b = new Builder(fine), end = long ? reach * 2 : reach, web = (from: number, to: number, h0: number, h1: number) => {
    const top: [number, number][] = [], low: [number, number][] = [], n = 8; for (let k = 0; k <= n; k++) { const t = k / n, x = from + (to - from) * t, h = h0 + (h1 - h0) * t ** 0.8; top.push([x, h * 0.55]); low.push([x, -h * 0.45]); }
    const windows = Array.from({ length: 3 }, (_, k) => { const a = from + (to - from) * (0.16 + k * 0.25), c = from + (to - from) * (0.35 + k * 0.25), h = (h0 + (h1 - h0) * ((0.25 + k * 0.25) ** 0.8)) * 0.3; return [[a, -h * 0.75], [c, -h * 0.65], [c, h * 0.8], [a, h]] as [number, number][]; });
    b.add('metal', plate([...top, ...low.reverse()], 0.09, 0.02, fine ? windows : []), { at: [0, 0, 0.03], color: GOLD, kind: -0.02 }); b.add('metal', plate([...top, ...low], 0.09, 0.02, fine ? windows.map((w) => w.map(([x, y]) => [-x, y] as [number, number])) : []), { at: [0, 0, -0.03], rot: [0, Math.PI, 0], color: BRONZE });
  };
  web(0, reach, 0.62, 0.2); web(0, -reach, 0.62, 0.2); if (long) { b.box('metal', reach * 1.5, 0, 0, reach, 0.13, 0.13, { color: COPPER, b: 0.03, solid: false }); for (const k of [1.06, 1.35, 1.65, 1.94]) b.add('metal', along('x', turned([[0.06, -0.05], [0.11, -0.04], [0.11, 0.04], [0.06, 0.05]], 12, 0.01)), { at: [reach * k, 0, 0], color: BRASS }); }
  for (const s of [-1, 1]) { b.add('metal', tube([[0, 0.72, 0], [s * reach * 0.5, 0.42, 0], [s * reach * 0.97, 0.1, 0]], 0.035, 16, 7), { color: COPPER }); }
  b.add('metal', turned([[0.3, -0.13], [0.3, 0.13], [0.2, 0.18], [0.1, 0.2], [0, 0.2]], fine ? 30 : 15, 0.02), { color: BRASS, kind: -0.15 }); b.add('metal', lathe([[0.1, 0.2], [0.07, 0.6], [0.12, 0.68], [0.12, 0.76], [0, 0.88]], 12), { color: BRASS });
  for (const x of [-reach, reach, ...(long ? [end] : [])]) { b.add('metal', turned([[0.13, -0.12], [0.13, 0.12], [0.06, 0.16], [0, 0.17]], fine ? 20 : 10, 0.015), { at: [x, 0, 0], color: BRASS, kind: -0.1 }); b.add('metal', raw(new THREE.TorusGeometry(0.085, 0.03, 6, 14)), { at: [x, -0.18, 0], color: COPPER }); }
  const g = assemble(b, mats); g.name = 'beam'; return g;
}
/** A pan and its three rods. Origin: the ring of the beam it hangs from. `r` = radius. */
export function buildPan(mats: Mats, fine: boolean, r: number, drop: number, mark: RGB) {
  const b = new Builder(fine), n = fine ? 40 : 20, y = -drop;
  b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.026, 6, 14)), { at: [0, -0.31, 0], rot: [0, Math.PI / 2, 0], color: BRASS }); b.add('metal', lathe([[0, -0.72], [0.07, -0.68], [0.12, -0.56], [0.07, -0.42], [0, -0.38]], 14), { color: GOLD });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + Math.PI / 3 + Math.PI / 2 - Math.PI / 6, x = Math.cos(a) * r * 0.97, z = Math.sin(a) * r * 0.97; b.add('metal', tube([[0, -0.64, 0], [x * 0.5, (y - 0.64) / 2, z * 0.5], [x, y + 0.03, z]], 0.02, 2, fine ? 7 : 4), { color: [0.55, 0.36, 0.14] }); b.add('metal', lathe([[0, -0.05], [0.05, -0.02], [0.05, 0.05], [0, 0.1]], 8), { at: [x, y + 0.02, z], color: COPPER }); }
  b.add('metal', lathe([[0, y - 0.24], [r * 0.3, y - 0.22], [r * 0.72, y - 0.13], [r * 0.98, y - 0.02], [r * 1.03, y + 0.015], [r * 1.0, y + 0.05], [r * 0.95, y + 0.03], [r * 0.9, y], [0, y]], n), { color: GOLD, kind: -0.05 });
  b.add('metal', lathe([[r * 0.99, y - 0.03], [r * 1.04, y - 0.02], [r * 1.045, y + 0.02], [r * 1.0, y + 0.03]], n), { color: COPPER }); b.add('glow', plate([[-0.13, -0.05], [0.13, -0.05], [0.13, 0.05], [-0.13, 0.05]], 0.015, 0.004), { at: [0, y - 0.085, r * 0.86], rot: [0.5, 0, 0], color: mark, kind: LIT.dial });
  const g = assemble(b, mats); g.name = 'pan'; return g;
}
/** The frame of the shelves, each one with a plate that says how much it holds. Origin on the floor. */
export function buildTrial(mats: Mats, fine: boolean, plates: Readonly<Record<string, string>>) {
  const b = new Builder(fine), { width: w, top } = TRIAL, d = 1.1;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('metal', lathe([[0.1, 0], [0.1, 0.1], [0.05, 0.14], [0.045, top + 0.95], [0.08, top + 1.0], [0.04, top + 1.12], [0, top + 1.14]], fine ? 12 : 7), { at: [x * w / 2, 0, (z * d) / 2 - 0.1], color: BRASS });
  for (const [id, label] of Object.entries(plates)) { const y = TRIAL[id as 'top']; b.box('wood', 0, y - 0.05, -0.1, w - 0.06, 0.09, d, { color: [0.26, 0.15, 0.075], b: 0.015 }); for (const z of [-1, 1]) b.box('metal', 0, y - 0.07, (z * d) / 2 - 0.1, w, 0.13, 0.07, { color: BRONZE, b: 0.02, solid: false }); b.box('metal', 0, y - 0.24, d / 2 - 0.06, 1.0, 0.34, 0.06, { color: ENAMEL, kind: -0.7, b: 0.02, solid: false }); digits(b, label, 0, y - 0.24, d / 2 - 0.025, 0.1); }
  for (const s of [-1, 1]) b.add('metal', strip([0, 0.15], [s * (w / 2), top + 0.9], 0.05, 0.03, 0.01), { at: [0, 0, -d / 2 - 0.12], color: BRONZE }); b.box('metal', 0, top + 0.95, -0.1, w + 0.1, 0.12, 0.16, { color: BRASS, b: 0.03, solid: false }); fan(b, 0, top + 1.0, 0.0, 0, 0.5, 7);
  const g = assemble(b, mats); g.name = 'trial'; return g;
}
/** Counter on wheels. */
export function buildCounter(mats: Mats, fine: boolean, width: number) {
  const b = new Builder(fine), y = 1.02, d = 0.95; b.board('wood', 0, y - 0.05, 0, width, 0.1, d, 3, { color: [0.25, 0.135, 0.065], b: 0.02 }); for (const z of [-1, 1]) b.box('metal', 0, y - 0.06, (z * d) / 2, width + 0.06, 0.13, 0.05, { color: BRASS, b: 0.015, solid: false });
  b.box('stone', 0, 0.56, -0.05, width - 0.3, 0.72, d - 0.3, { color: [0.05, 0.13, 0.095], kind: KIND.marble, b: 0.03 }); const n = Math.round(width / 1.05);
  for (let k = 0; k <= n; k++) { const x = (k / n - 0.5) * (width - 0.3); b.box('metal', x, 0.56, d / 2 - 0.19, 0.07, 0.72, 0.05, { color: BRONZE, b: 0.012, solid: false }); if (k < n) b.add('metal', prism([[-0.17, 0], [0, -0.17], [0.17, 0], [0, 0.17]], 0.03), { at: [x + (width - 0.3) / n / 2, 0.57, d / 2 - 0.2], color: BRASS }); }
  for (const s of [-1, 0, 1]) for (const z of [-0.3, 0.3]) b.add('metal', turned([[0.16, -0.05], [0.16, 0.05], [0.08, 0.07], [0, 0.07]], fine ? 20 : 10, 0.012), { at: [s * (width / 2 - 0.5), 0.17, z], color: IRON, kind: -0.2 });
  const g = assemble(b, mats); g.name = 'counter'; return g;
}
void UP;
