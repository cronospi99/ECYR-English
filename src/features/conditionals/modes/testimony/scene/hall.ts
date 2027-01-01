/* What does not move in The Records Room. Here is the building: the wall with its windows on the sea, floor, ceiling, columns and
   lamps. The booths, the archive and the tubes have files of their own. Everything lands in a handful of meshes. Our own design. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, sheet, type RGB } from '../../../scene/builder';
import { KIND } from '../../../scene/materials';
import { BRASS, BRONZE, DARK, FLOOR as WHITE, PALE, banner, fan, rail } from '../../../scene/kit';
import { plate, strip, turned } from '../../../vault/solids';
import { buildArchive } from './archive';
import { buildBooths } from './booths';
import { CEILING, CLOCK, LAMPS, LIT, SIDE, WALL, WINDOW } from './layout';
import { BLACK, GOLD, GREEN, TAU, fluted } from './shapes';
import { buildTubes } from './tubes';

const trace = <T extends THREE.Path>(o: T, pts: readonly (readonly [number, number])[]) => { pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); return o; };
const extrude = (s: THREE.Shape, depth: number) => raw(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }));
/** Window of steps, wide and low, as the front of a theatre. */
const steps = (hw: number, y0: number, y1: number, g = 0): [number, number][] => { const s = hw * 0.2, t = 0.62; return [[-hw - g, y0 - g], [hw + g, y0 - g], [hw + g, y1 - t * 3 + g], [hw - s + g, y1 - t * 3 + g], [hw - s + g, y1 - t * 2 + g], [hw - s * 2 + g, y1 - t * 2 + g], [hw - s * 2 + g, y1 - t + g], [hw - s * 3 + g, y1 - t + g], [hw - s * 3 + g, y1 + g], [-hw + s * 3 - g, y1 + g], [-hw + s * 3 - g, y1 - t + g], [-hw + s * 2 - g, y1 - t + g], [-hw + s * 2 - g, y1 - t * 2 + g], [-hw + s - g, y1 - t * 2 + g], [-hw + s - g, y1 - t * 3 + g], [-hw - g, y1 - t * 3 + g]]; };

function shell(b: Builder, fine: boolean) {
  const { hw, y0, y1 } = WINDOW, s = trace(new THREE.Shape(), [[-SIDE, 0], [SIDE, 0], [SIDE, CEILING], [-SIDE, CEILING]]), far: [number, number, number, number][] = [[-17, 2.5, 1.9, 9.6], [17, 2.5, 1.9, 9.6]];
  s.holes.push(trace(new THREE.Path(), steps(hw, y0, y1))); for (const [x, w, a, c] of far) s.holes.push(trace(new THREE.Path(), steps(w, a, c).map(([p, q]) => [p + x, q])));
  b.add('stone', extrude(s, 0.4), { at: [0, 0, WALL - 0.4], color: [0.085, 0.12, 0.088] });
  for (const [x, w, a, c] of [[0, hw, y0, y1] as const, ...far]) {
    for (const [out, inn, d, col] of [[0.3, 0.1, 0.16, BRONZE], [0.1, -0.08, 0.28, GOLD]] as const) { const f = trace(new THREE.Shape(), steps(w, a, c, out)); f.holes.push(trace(new THREE.Path(), steps(w, a, c, inn))); b.add('metal', extrude(f, d), { at: [x, 0, WALL], color: col, kind: -0.15 }); }
    const bar = (px: number, py: number, W: number, h: number, rz = 0) => b.box('metal', x + px, py, WALL - 0.14, W, h, 0.08, { rot: [0, 0, rz], color: BRONZE, kind: 0.08, b: 0, solid: false }), mid = c - 1.86;
    for (const k of [-2, -1, 0, 1, 2]) bar((k * w) / 3, (a + mid) / 2, 0.055, mid - a); for (let y = a + 1.25; y < mid - 0.3; y += 1.25) bar(0, y, w * 2, 0.045); bar(0, mid, w * 2, 0.12);
    for (let k = -4; k <= 4; k++) bar(Math.sin(k * 0.34) * 0.95, mid + Math.cos(k * 0.34) * 0.95, 0.05, 1.75, -k * 0.34); b.add('metal', prism(Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI) * 0.5, Math.sin((i / 14) * Math.PI) * 0.5] as const), 0.14), { at: [x, mid, WALL - 0.18], color: BRASS });
  }
  // floor, ceiling with beams and its border of brass
  b.add('stone', sheet(2, WALL, 24, -SIDE, SIDE, 0, fine ? 0.9 : 1.8), { color: WHITE, kind: KIND.floor });
  b.box('stone', 0, CEILING + 0.3, -0.8, SIDE * 2, 0.6, 9, { color: DARK, kind: KIND.marble }); for (const [y, t, c] of [[CEILING - 0.14, 0.16, BRASS], [CEILING - 0.4, 0.07, BRONZE]] as const) b.box('metal', 0, y, WALL + 0.14, SIDE * 2, t, 0.3, { color: c, solid: false });
  for (let x = -16; x <= 16; x += 4) b.box('metal', x, CEILING - 0.18, -0.9, 0.3, 0.44, 8, { color: BRONZE, kind: 0.16, b: 0.04 });
  for (const k of [-1, 1]) { b.box('stone', k * (SIDE - 0.2), CEILING / 2, 1.5, 0.6, CEILING, 13, { color: [0.06, 0.085, 0.062], solid: false });
    for (const [x, w, r] of [[4.92, 0.8, 0.33], [13.4, 1.1, 0.42]] as const) column(b, k * x, w, r, fine);
    banner(b, k * 17, 9.0, WALL + 0.55, 1.3, 3.6); rail(b, k * 14.4, -1.9, k * 21, -1.9, 0);
  }
}
/** Lamp of two drums on an arm, beside the pillars. */
function sconce(b: Builder, x: number, y: number, z: number) {
  const n = b.bevel ? 12 : 8; b.box('metal', x, y - 0.1, z - 0.34, 0.34, 1.7, 0.1, { color: BRONZE, solid: false }); b.box('metal', x, y - 0.05, z - 0.28, 0.18, 1.95, 0.1, { color: BRASS, solid: false });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS }); b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: [3.5, 1.5, 0.38], kind: LIT.warm }); for (const h of [-0.17, 0.17]) b.add('metal', lathe([[0.215, h - 0.018], [0.245, h], [0.215, h + 0.018]], n), { at: [x, y, z], color: BRONZE }); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); }
}
function drum(b: Builder, x: number, y: number, z: number) {
  b.box('metal', x, (y + CEILING) / 2 + 0.3, z, 0.05, CEILING - y, 0.05, { color: BRONZE, b: 0, solid: false });
  for (const [q, r, h] of [[0, 0.44, 0.34], [0.35, 0.33, 0.26], [-0.27, 0.3, 0.25]]) { b.add('glow', lathe([[r * 0.94, 0], [r, h * 0.5], [r * 0.94, h]], 10), { at: [x, y + 0.3 + q, z], color: [3.4, 1.7, 0.58], kind: LIT.warm }); for (const e of [0, h]) b.add('metal', lathe([[0, e - 0.025], [r * 1.06, e - 0.025], [r * 1.06, e + 0.025], [0, e + 0.025]], 10), { at: [x, y + 0.3 + q, z], color: BRASS }); }
}
/** A pier of dark marble with a fluted half column before it, on a stepped base and under a capital of leaves. */
function column(b: Builder, x: number, w: number, r: number, fine: boolean) {
  const n = fine ? 22 : 11, z = -3.12, top = CEILING - 1.5, ring = (y: number, p: readonly (readonly [number, number])[], color: RGB, kind = 0) => b.add('metal', lathe(p.map(([q, t]) => [r * q, t] as const), n), { at: [x, y, z], color, kind });
  b.box('stone', x, CEILING / 2, -3.9, w, CEILING, 1.5, { color: DARK, kind: KIND.marble, b: 0.05 }); b.add('stone', fluted(r, 0.5, top, 9, fine), { at: [x, 0, z], color: GREEN, kind: KIND.marble });
  b.box('stone', x, 0.14, -3.6, w + 0.14, 0.28, 1.72, { color: DARK, kind: KIND.marble, b: 0.03 }); b.box('metal', x, 0.3, -3.6, w + 0.1, 0.05, 1.68, { color: GOLD, b: 0.015, solid: false }); ring(0.32, [[1.28, 0], [1.28, 0.05], [1.12, 0.09], [1.18, 0.13], [1.0, 0.18], [1.0, 0.22]], GOLD); // it stands on two rings
  for (const y of [2.55, 4.55]) ring(y, [[1, -0.05], [1.06, -0.04], [1.06, 0.04], [1, 0.05]], BRASS); ring(top, [[1, -0.06], [1.1, -0.04], [1.1, 0.02], [1.02, 0.05], [1.14, 0.3], [1.5, 0.52], [1.5, 0.6], [0.9, 0.6]], BRONZE); b.box('metal', x, top + 0.68, -3.5, w + 0.24, 0.14, 1.5, { color: GOLD, b: 0.03, solid: false });
  for (let k = -3; k <= 3; k++) { const a = k * 0.42; b.add('metal', plate([[-0.07, 0], [0.07, 0], [0.09, 0.34], [0, 0.46], [-0.09, 0.34]], 0.03, 0.01), { matrix: new THREE.Matrix4().makeRotationY(a).setPosition(x + Math.sin(a) * r * 1.06, top + 0.06, z + Math.cos(a) * r * 1.06), color: k & 1 ? BRASS : GOLD }); }
}
/** The wall beside the window: reeded pilasters that go up to the beams, and the sill it rests on. */
function bay(b: Builder, fine: boolean) {
  const { hw, y0 } = WINDOW; for (const s of [-1, 1]) { const x = s * (hw + 0.62); b.box('stone', x, 7.5, WALL + 0.14, 0.56, 5.7, 0.3, { color: GREEN, kind: KIND.marble, b: 0.03, solid: false }); for (const q of [-1, 0, 1]) b.add('metal', fluted(0.055, 5.0, 9.5, 1, false), { at: [x + q * 0.15, 0, WALL + 0.3], color: q ? BRONZE : GOLD }); for (const y of [5.0, 9.6]) b.box('metal', x, y, WALL + 0.2, 0.66, 0.16, 0.42, { color: GOLD, b: 0.03, solid: false }); fan(b, x, 9.7, WALL + 0.3, 0, 0.34, fine ? 7 : 5); }
  b.box('stone', 0, y0 - 0.1, WALL + 0.3, hw * 2 + 1.9, 0.16, 0.7, { color: PALE, b: 0.03, solid: false });
  for (let k = -3; k <= 3; k++) if (Math.abs(k) > 0) b.add('metal', lathe([[0.09, 0], [0.09, 0.03], [0.05, 0.05], [0.1, 0.15], [0.085, 0.24], [0.05, 0.27], [0.06, 0.3]], fine ? 10 : 6), { at: [k * 0.98, y0 - 0.02, WALL + 0.42], color: k & 1 ? BRONZE : GOLD }); // urns on the sill
}
/** The great clock over the booths: a stepped foot of marble, two scrolls, a drum of brass and a lit face. Its hands say nothing of the case. */
function clock(b: Builder, fine: boolean) {
  const { x, y, z, r } = CLOCK, n = fine ? 40 : 20, foot = 4.73; b.box('stone', x, foot + 0.05, z, 2.0, 0.1, 0.5, { color: GREEN, kind: KIND.marble, b: 0.02, solid: false }); b.box('metal', x, foot + 0.11, z, 1.7, 0.03, 0.42, { color: GOLD, b: 0.008, solid: false });
  for (const s of [-1, 1]) { b.add('metal', plate([[0.2, 0], [0.82, 0], [0.82, 0.07], [0.68, 0.12], [0.6, 0.3], [0.6, 0.5], [0.44, 0.5], [0.2, 0.2]].map(([p, q]) => [p * s, q] as const), 0.2, 0.02), { at: [x, foot + 0.12, z - 0.12], color: BRONZE }); b.add('metal', turned([[0.1, 0], [0.1, 0.22], [0.06, 0.24], [0.03, 0.24], [0, 0.26]], fine ? 16 : 8, 0.01), { at: [x + s * 0.74, foot + 0.22, z - 0.12], color: GOLD }); }
  b.add('metal', turned([[r + 0.02, -0.2], [r + 0.02, 0.1], [r + 0.085, 0.12], [r + 0.085, 0.17], [r + 0.03, 0.2], [r, 0.2], [r - 0.03, 0.15]], n, 0.012), { at: [x, y, z], color: GOLD, kind: -0.1 }); b.add('glow', turned([[r - 0.02, 0.15], [0, 0.152]], n, 0), { at: [x, y, z], color: [0.50, 0.36, 0.17], kind: LIT.dial });
  for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU, h = k % 15 === 0 ? 0.13 : k % 5 === 0 ? 0.085 : 0.028; if (!fine && k % 5) continue; b.add('metal', prism([[-(k % 5 ? 0.004 : 0.013), 0], [k % 5 ? 0.004 : 0.013, 0], [k % 5 ? 0.004 : 0.013, h], [-(k % 5 ? 0.004 : 0.013), h]], 0.006), { matrix: new THREE.Matrix4().makeRotationZ(-a).multiply(new THREE.Matrix4().makeTranslation(0, r - 0.05 - h, 0)).premultiply(new THREE.Matrix4().makeTranslation(x, y, z + 0.153)), color: BLACK, kind: -1 }); }
  for (const [a, l, w] of [[-((4 + 2 / 3) / 12) * TAU, 0.3, 0.034], [-(40 / 60) * TAU, 0.44, 0.024]]) b.add('metal', plate([[-w * 0.5, -0.08], [w * 0.5, -0.08], [w, l * 0.62], [0, l], [-w, l * 0.62]], 0.012, 0.004), { at: [x, y, z + 0.16 + (l > 0.4 ? 0.014 : 0)], rot: [0, 0, a], color: BLACK, kind: -1 });
  b.add('metal', turned([[0.035, 0], [0.035, 0.03], [0, 0.045]], 12, 0.004), { at: [x, y, z + 0.165], color: GOLD }); for (let k = -3; k <= 3; k++) { const a = k * 0.27; b.add('metal', strip([Math.sin(a) * (r + 0.08), Math.cos(a) * (r + 0.08)], [Math.sin(a) * (r + (k & 1 ? 0.2 : 0.28)), Math.cos(a) * (r + (k & 1 ? 0.2 : 0.28))], 0.05, 0.05, 0.012), { at: [x, y, z], color: k & 1 ? BRONZE : GOLD }); }
}
export function buildHall(fine: boolean) {
  const b = new Builder(fine), none = { p: [], n: [], i: [] }; b.trim = true; // metal here hangs on walls: it throws no shadow
  for (const name of ['stone', 'wood', 'metal', 'glow', 'rope']) b.add(name, none); // the same meshes in the same order at every quality
  shell(b, fine); bay(b, fine); clock(b, fine); for (const s of [-1, 1] as const) buildArchive(b, s, fine); buildBooths(b, fine); buildTubes(b, fine);
  for (const l of LAMPS) if (l.group === 'city' && l.x) sconce(b, l.x, 3.65, l.z); else if (l.group === 'deck' && Math.abs(l.x) > 2) drum(b, l.x, l.y0, l.z);
  b.shade(2.2, fine ? 10 : 7); return b;
}
