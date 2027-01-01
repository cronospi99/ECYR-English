/* Pneumatic post: glass runs, brass elbows with their flanges, a station at each side of the desk, hangers under the
   walkway, and the capsule. It all follows tubePath(), so the capsule always goes inside. */
import * as THREE from 'three';
import { bevelBox, lathe, raw, type Builder, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, gauge, type P3 } from '../../../scene/kit';
import { plate, turned, type P2 } from '../../../vault/solids';
import { BANK, BAY, LIT, tubePath } from './layout';
import { ENAMEL, FACE, GOLD, TAU, dome, plain } from './shapes';

export const wayOf = (s: -1 | 1) => new THREE.CatmullRomCurve3(tubePath(s).map((p) => new THREE.Vector3(...p)));
const first = (c: THREE.CatmullRomCurve3, from: number, ok: (p: THREE.Vector3) => boolean) => { const p = new THREE.Vector3(); for (let t = from; t <= 1; t += 0.0025) if (ok(c.getPointAt(t, p))) return t; return 1; };
const cache = new Map<number, ReturnType<typeof cut>>();
/** Where each run begins and ends, as parts of the way. */
function cut(s: -1 | 1) {
  const c = wayOf(s), desk = first(c, 0.05, (p) => p.z < 0.84), boot = first(c, desk, (p) => Math.abs(p.x) > 4.5), over = first(c, boot, (p) => p.y > 1.56), bend = first(c, over, (p) => p.y > 3.92), flat = first(c, bend, (p) => p.z < -0.78), turn = first(c, flat, (p) => p.z < -2.0), wall = first(c, turn, (p) => Math.abs(p.x) > 5.85);
  return { c, glass: [[desk, boot, 30], [over, bend, 8], [flat, turn, 10], [wall, 0.997, 14]] as const, brass: [[bend, flat], [turn, wall]] as const };
}
export const runs = (s: -1 | 1) => { if (!cache.has(s)) cache.set(s, cut(s)); return cache.get(s)!; };
/** The glass in one mesh. */
export function pipeGeometry(fine: boolean) {
  const all = ([-1, 1] as const).flatMap((s) => { const { c, glass } = runs(s); return glass.map(([a, b, n]) => { const pts = Array.from({ length: n + 1 }, (_, k) => c.getPointAt(a + ((b - a) * k) / n)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), fine ? n * 2 : n, 0.15, fine ? 16 : 9); }); }), g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.Float32BufferAttribute(all.flatMap((a) => Array.from(a.attributes[k].array)), 3)); let base = 0; g.setIndex(all.flatMap((a) => { const i = Array.from(a.index!.array, (v) => v + base); base += a.attributes.position.count; return i; })); all.forEach((a) => a.dispose()); return g;
}
const Z = new THREE.Vector3(0, 0, 1);
function frameAt(c: THREE.CatmullRomCurve3, t: number) { return new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Z, c.getTangentAt(t))).setPosition(c.getPointAt(t)); }
/** Two rings bolted together, or one plain collar. */
function flange(b: Builder, M: THREE.Matrix4, fine: boolean, bolts = true) {
  const n = fine ? 18 : 10; b.add('metal', turned(bolts ? [[0.152, -0.1], [0.172, -0.095], [0.172, -0.04], [0.215, -0.036], [0.215, 0.036], [0.172, 0.04], [0.172, 0.095], [0.152, 0.1]] : [[0.152, -0.04], [0.19, -0.032], [0.19, 0.032], [0.152, 0.04]], n, 0.006), { matrix: M, color: bolts ? GOLD : BRONZE, kind: -0.05 });
  if (bolts && fine) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3; b.add('metal', bevelBox(0.022, 0.022, 0.092, 0), { matrix: new THREE.Matrix4().copy(M).multiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.196, Math.sin(a) * 0.196, 0)), color: COPPER }); }
}
/** Where a capsule gets in and out: a cast boot, a chamber with a small window in its door, a lever, and three capsules that wait. */
function station(b: Builder, s: -1 | 1, fine: boolean) {
  const x = s * 4.92, z = 0.15, n = fine ? 26 : 13, out = s;
  b.add('metal', lathe([[0.36, 0], [0.36, 0.05], [0.3, 0.09], [0.26, 0.2], [0.255, 0.5], [0.3, 0.54], [0.3, 0.6], [0.25, 0.63]], n), { at: [x, 0, z], color: BRONZE, kind: 0.04 }); b.add('rope', plain(lathe([[0.25, 0.62], [0.25, 1.28]], n)), { at: [x, 0, z], color: ENAMEL, kind: 0.22 });
  b.add('metal', lathe([[0.25, 1.26], [0.29, 1.29], [0.29, 1.34], [0.24, 1.4], [0.19, 1.48], [0.18, 1.57], [0.152, 1.58]], n), { at: [x, 0, z], color: GOLD, kind: -0.05 }); for (const y of [0.66, 1.24]) b.add('metal', lathe([[0.25, y - 0.014], [0.262, y], [0.25, y + 0.014]], n), { at: [x, 0, z], color: BRASS });
  if (fine) for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; b.add('metal', dome(0.02, 0.022, 6), { at: [x + Math.cos(a) * 0.33, 0.055, z + Math.sin(a) * 0.33], color: BRASS }); }
  // boot where the run along the floor comes in
  b.add('metal', turned([[0.152, -0.02], [0.23, 0], [0.23, 0.07], [0.19, 0.1], [0.19, 0.26]], n, 0.01), { matrix: new THREE.Matrix4().makeRotationY(out * Math.PI * 0.5).setPosition(x - out * 0.42, 0.34, z + 0.03), color: GOLD });
  // door, hinged on the inner side, with a pane that glows
  const fz = z + 0.245, arch: P2[] = [[-0.14, -0.24], [0.14, -0.24], [0.14, 0.14], [0.08, 0.22], [-0.08, 0.22], [-0.14, 0.14]], k = 0.56; b.add('metal', plate(arch, 0.06, 0.014, [arch.map(([p, q]) => [p * k, q * 0.62 + 0.02] as const)]), { at: [x, 0.95, fz], color: GOLD, kind: -0.1 }); b.add('glow', plate(arch.map(([p, q]) => [p * k, q * 0.62 + 0.02] as const), 0.02, 0.002), { at: [x, 0.95, fz + 0.01], color: [0.62, 0.28, 0.085], kind: LIT.desk });
  for (const y of [0.8, 1.1]) b.add('metal', lathe([[0.016, -0.045], [0.022, -0.04], [0.022, 0.04], [0.016, 0.045]], 8), { at: [x - out * 0.155, y, fz + 0.03], color: BRASS }); b.add('metal', lathe([[0.01, 0], [0.012, 0.07], [0.026, 0.085], [0.026, 0.11], [0, 0.125]], 8), { at: [x + out * 0.11, 0.93, fz + 0.05], rot: FACE, color: COPPER });
  // lever on a quadrant
  b.add('metal', turned([[0.1, 0], [0.1, 0.03], [0, 0.03]], fine ? 18 : 9, 0.006, 0, Math.PI), { matrix: new THREE.Matrix4().makeRotationY(out * Math.PI * 0.5).setPosition(x + out * 0.25, 1.06, z), color: BRONZE }); b.add('metal', lathe([[0.011, 0], [0.009, 0.3], [0.026, 0.31], [0.03, 0.35], [0, 0.38]], 8), { at: [x + out * 0.3, 1.06, z], rot: [0.5, 0, -out * 0.12], color: BRASS });
  // rack
  const rx = x + out * 0.62; b.box('metal', rx, 0.62, z, 0.66, 0.04, 0.26, { color: BRONZE, b: 0.012, solid: false }); b.box('metal', rx, 0.9, z + 0.06, 0.66, 0.03, 0.03, { color: BRASS, b: 0.008, solid: false }); b.add('metal', lathe([[0.17, 0], [0.17, 0.03], [0.05, 0.07], [0.035, 0.12], [0.035, 0.6]], fine ? 14 : 8), { at: [rx, 0, z], color: IRON }); for (const e of [-1, 1]) b.box('metal', rx + e * 0.32, 0.76, z + 0.06, 0.025, 0.3, 0.025, { color: BRASS, b: 0, solid: false });
  for (const e of [-1, 0, 1]) capsule(b, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(rx + e * 0.21, 0.845, z), fine, 0.84, [0.6, 0.26, 0.075]);
  gauge(b, x, 1.44, z + 0.2, 0.085, s * 0.9);
}
/** A capsule, axis +Z: felt at both ends, brass caps, a window with the record inside. */
export function capsule(b: Builder, M: THREE.Matrix4, fine: boolean, k = 1, light: RGB = [4.2, 2.1, 0.7]) {
  const n = fine ? 16 : 9, put = (name: string, p: P2[], color: RGB, kind = 0) => b.add(name, name === 'rope' ? plain(turned(p.map(([r, z]) => [r * k, z * k] as const), n, 0.006)) : turned(p.map(([r, z]) => [r * k, z * k] as const), n, 0.006), { matrix: M, color, kind });
  put('glow', [[0.082, -0.1], [0.082, 0.1]], light, LIT.desk);
  for (const s of [-1, 1]) { const q = (a: P2[]): P2[] => (s > 0 ? a : a.map(([r, z]) => [r, -z] as const).reverse()); put('rope', q([[0.1, 0.1], [0.122, 0.105], [0.122, 0.145], [0.1, 0.15]]), [0.035, 0.03, 0.022], 0.95); put('metal', q([[0.1, 0.15], [0.108, 0.16], [0.1, 0.19], [0.05, 0.215], [0.03, 0.215], [0.03, 0.235], [0, 0.235]]), GOLD, -0.2); put('metal', q([[0.086, 0.075], [0.1, 0.08], [0.1, 0.1]]), BRASS, -0.1); }
  for (let e = 0; e < 4; e++) { const a = (e / 4) * TAU + 0.4; b.add('metal', bevelBox(0.016 * k, 0.016 * k, 0.2 * k, 0), { matrix: new THREE.Matrix4().copy(M).multiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.09 * k, Math.sin(a) * 0.09 * k, 0)), color: BRONZE }); }
}
export function buildTubes(b: Builder, fine: boolean) {
  for (const s of [-1, 1] as const) {
    const { c, glass, brass } = runs(s);
    for (const [a, e] of brass) { const pts = Array.from({ length: 9 }, (_, k) => c.getPointAt(a + ((e - a) * k) / 8)); b.add('metal', raw(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), fine ? 18 : 9, 0.168, fine ? 16 : 9)), { color: COPPER, kind: 0.02 }); for (const t of [a, e]) flange(b, frameAt(c, t), fine); if (fine) for (const t of [0.36, 0.68]) flange(b, frameAt(c, a + (e - a) * t), fine, false); }
    for (const t of [0.33, 0.7]) flange(b, frameAt(c, glass[1][0] + (glass[1][1] - glass[1][0]) * t), fine, t > 0.5); flange(b, frameAt(c, 0.996), fine);
    // saddles for the run on the floor
    for (const t of [0.35, 0.72]) { const u = glass[0][0] + (glass[0][1] - glass[0][0]) * t, q = c.getPointAt(u); flange(b, frameAt(c, u), fine, false); b.box('metal', q.x, 0.09, q.z, 0.34, 0.18, 0.2, { color: BRONZE, b: 0.03, solid: false }); }
    for (const x of [7.2, 8.9, 10.6, 12.25]) { const t = first(c, glass[3][0], (q) => Math.abs(q.x) >= x), q: P3 = [s * x, 4.5, BANK.z + 0.55]; flange(b, frameAt(c, t), fine, false); b.box('metal', q[0], (4.66 + BAY.walk) / 2 + 0.01, q[2], 0.05, BAY.walk - 4.64, 0.05, { color: BRONZE, b: 0, solid: false }); }
    station(b, s, fine);
  }
}
