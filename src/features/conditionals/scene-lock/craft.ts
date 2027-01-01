/* The bathyscaphe, our own design: a round copper cabin with a great eye, a ribbed tank of air behind it, a hatch
   tower, and shoes of lead under rubber feet. Bow towards +X, origin in the middle of the hull. */
import * as THREE from 'three';
import { Builder, bevelBox, lathe, raw, type RGB } from '../scene/builder';
import { BRASS, BRONZE, COPPER, pipe, type P3 } from '../scene/kit';
import { assemble, type Mats } from '../scene/props';
import { along, plate, turned, type P2 } from '../vault/solids';
import { CRAFT } from '../physics/lock/layout';
import { LIT } from './layout';

const TAU = Math.PI * 2, LEAD: RGB = [0.1, 0.1, 0.1], RUBBER: RGB = [0.014, 0.013, 0.012], ENAMEL: RGB = [0.56, 0.50, 0.36], SHELL: RGB = [0.62, 0.27, 0.125];
/** A porthole on a sphere: `a` turn about Y from the bow towards the camera, `e` height. */
function eye(b: Builder, cx: number, R: number, a: number, e: number, r: number, n: number, pane: RGB) {
  const d = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)), M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)).setPosition(d.x * R * 0.93 + cx, d.y * R * 0.93, d.z * R * 0.93);
  b.add('metal', turned([[r * 1.42, -0.06], [r * 1.42, 0.1], [r * 1.26, 0.17], [r * 1.05, 0.17], [r * 0.95, 0.09]], n, 0.015), { matrix: M, color: BRASS, kind: -0.1 });
  b.add('glow', turned([[r * 1.0, 0.07], [r * 0.6, 0.115], [0, 0.13]], n, 0), { matrix: M, color: pane, kind: LIT.craft });
  for (let k = 0; k < 8; k++) { const t = (k / 8) * TAU; b.add('metal', lathe([[0.03, 0], [0.024, 0.025], [0, 0.03]], 6), { matrix: new THREE.Matrix4().copy(M).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(Math.cos(t) * r * 1.17, Math.sin(t) * r * 1.17, 0.165)), color: COPPER }); }
}
export function buildCraft(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 36 : 18, R = CRAFT.radius, bow = 0.92, pane: RGB = [1.55, 0.74, 0.19];
  // cabin: a sphere made of plates, with a belt
  const ball: P2[] = Array.from({ length: fine ? 19 : 10 }, (_, k) => { const t = (k / (fine ? 18 : 9)) * Math.PI; return [Math.sin(t) * R, -Math.cos(t) * R]; });
  b.add('metal', along('x', lathe2(ball, n)), { at: [bow, 0, 0], color: SHELL, kind: -0.06 });
  for (const x of [-0.34, 0.3]) { const r = Math.sqrt(R * R - x * x); b.add('metal', along('x', turned([[r - 0.02, x - 0.07], [r + 0.045, x - 0.06], [r + 0.045, x + 0.06], [r - 0.02, x + 0.07]], n, 0.01)), { at: [bow, 0, 0], color: BRASS }); if (fine) for (let k = 0; k < 24; k++) { const t = (k / 24) * TAU; b.add('metal', lathe([[0.026, 0], [0.02, 0.02], [0, 0.026]], 5), { matrix: new THREE.Matrix4().makeRotationX(t).multiply(new THREE.Matrix4().makeTranslation(bow + x, r + 0.04, 0)), color: COPPER }); } }
  eye(b, bow, R, 0.02, 0.02, 0.4, fine ? 30 : 16, pane); for (const s of [-1, 1]) eye(b, bow, R, s * 1.18, 0.1, 0.27, fine ? 24 : 14, pane);
  // tank: ribbed barrel that narrows to the tail
  b.add('metal', along('x', turned([[R * 0.72, -2.02], [R * 0.86, -1.7], [R * 0.93, -1.2], [R * 0.93, 0.1], [R * 0.8, 0.42]], n, 0.03)), { at: [0, 0, 0], color: ENAMEL, kind: -0.28 });
  b.add('metal', along('x', turned([[0.1, -2.62], [0.2, -2.56], [0.46, -2.3], [R * 0.72, -2.02]], n, 0.02)), { color: SHELL, kind: 0.02 });
  for (const x of [-1.72, -1.16, -0.6, -0.04]) { const r = x < -1.6 ? R * 0.86 : R * 0.93; b.add('metal', along('x', turned([[r - 0.01, x - 0.075], [r + 0.05, x - 0.06], [r + 0.05, x + 0.06], [r - 0.01, x + 0.075]], n, 0.01)), { color: BRASS, kind: 0.02 }); }
  // stripe of enamel, two small eyes in the tank
  for (const s of [-1, 1]) for (const x of [-0.88, -1.44]) { const M = new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI).setPosition(x, 0.16, s * R * 0.9); b.add('metal', turned([[0.2, 0], [0.2, 0.08], [0.15, 0.1], [0.13, 0.05]], n / 2, 0.01), { matrix: M, color: BRASS }); b.add('glow', turned([[0.14, 0.05], [0, 0.07]], 14, 0), { matrix: M, color: pane, kind: LIT.craft }); }
  // hatch tower, its wheel, the eyes the chains take hold of
  b.add('metal', along('y', turned([[0.5, 0.72], [0.44, 0.9], [0.42, 1.14], [0.48, 1.18], [0.48, 1.26], [0.3, 1.34], [0, 1.38]], n, 0.02)), { at: [0.0, 0, 0], color: SHELL, kind: -0.02 });
  b.add('metal', raw(new THREE.TorusGeometry(0.17, 0.026, 6, 16)), { at: [0, 1.44, 0], rot: UPY, color: [0.34, 0.07, 0.035] }); b.add('metal', lathe([[0.04, 1.34], [0.04, 1.46], [0, 1.48]], 8), { color: BRASS });
  for (const a of [0.6, 2.5]) { b.add('glow', turned([[0.1, 0.02], [0, 0.04]], 12, 0), { matrix: new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(Math.cos(a) * 0.41, 1.03, Math.sin(a) * 0.41), color: pane, kind: LIT.craft }); }
  for (const s of [-1, 1]) { const x = s * CRAFT.eyes; b.box('metal', x, 0.96, 0, 0.3, 0.14, 0.34, { color: BRONZE, b: 0.03, solid: false }); b.add('metal', raw(new THREE.TorusGeometry(0.13, 0.04, 8, 16)), { at: [x, 1.1, 0], color: BRASS, kind: -0.2 }); }
  pipe(b, [[0.42, 0.98, 0.2], [0.42, 1.0, 0.62], [-0.5, 0.78, 0.66], [-1.5, 0.66, 0.62]], 0.04, 0, COPPER); pipe(b, [[0.42, 0.98, -0.2], [0.42, 1.0, -0.62], [-0.5, 0.78, -0.66], [-1.5, 0.66, -0.62]], 0.04, 0, COPPER);
  // ballast: lead shoes on both sides of a keel, rubber feet
  b.box('metal', -0.35, -0.98, 0, 2.7, 0.2, 0.34, { color: BRONZE, kind: 0.1, b: 0.04, solid: false });
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) b.add('metal', bevelBox(0.52, 0.3, 0.3, 0.05), { at: [-1.3 + k * 0.6, -1.02, s * 0.42], color: LEAD, kind: -0.5 }); b.box('metal', -0.4, -1.02, s * 0.6, 2.5, 0.06, 0.06, { color: BRASS, b: 0.015, solid: false }); for (const x of [-1.35, 0.6]) { b.add('metal', lathe([[0.06, -1.3], [0.05, -1.1]], 8), { at: [x, 0, s * 0.56], color: BRASS }); b.add('metal', along('y', turned([[0, -CRAFT.keel], [0.17, -CRAFT.keel], [0.19, -CRAFT.keel + 0.07], [0.1, -CRAFT.keel + 0.14]], 14, 0.02)), { at: [x, 0, s * 0.56], color: RUBBER, kind: -1 }); } }
  // tail: cross of fins and a ring round the screw
  for (let k = 0; k < 4; k++) { const g = plate([[-1.85, R * 0.72], [-2.1, 1.02], [-2.72, 1.02], [-2.62, 0.42], [-2.42, 0.24]], 0.06, 0.02); b.add('metal', g, { matrix: new THREE.Matrix4().makeRotationX((k * Math.PI) / 2 + Math.PI / 4).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.03)), color: k % 2 ? COPPER : BRONZE }); }
  b.add('metal', along('x', turned([[0.98, -2.72], [1.04, -2.7], [1.04, -2.46], [0.98, -2.44], [0.98, -2.72]], n, 0.01)), { color: BRASS });
  // headlamps on two arms
  for (const s of [-1, 1]) { const at: P3 = [1.5, 0.72, s * 0.62]; pipe(b, [[1.1, 0.5, s * 0.5], [1.28, 0.74, s * 0.62], at], 0.035, 0, BRONZE); b.add('metal', along('x', turned([[0.05, -0.16], [0.13, -0.12], [0.18, 0.06], [0.2, 0.1], [0.16, 0.1]], 16, 0.01)), { at, color: BRASS }); b.add('glow', along('x', turned([[0.165, 0.07], [0, 0.11]], 14, 0)), { at, color: [2.3, 1.85, 0.95], kind: LIT.craft }); }
  const g = assemble(b, mats); g.name = 'craft';
  const s = new Builder(fine); for (let k = 0; k < 4; k++) s.add('metal', plate([[-0.05, 0.08], [0.06, 0.08], [0.2, 0.7], [0.02, 0.84], [-0.16, 0.62]], 0.04, 0.01), { matrix: new THREE.Matrix4().makeRotationX((k * TAU) / 4).multiply(new THREE.Matrix4().makeRotationY(0.6)), color: BRASS, kind: -0.2 }); s.add('metal', along('x', turned([[0.02, -0.16], [0.09, -0.08], [0.11, 0.1], [0, 0.12]], 12, 0.01)), { color: COPPER });
  const screw = assemble(s, mats); screw.name = 'screw'; screw.position.x = -2.66; g.add(screw); g.userData.screw = screw;
  g.userData.anchor = new THREE.Vector3(0, 0.1, 0.9);
  return g;
}
const UPY: P3 = [Math.PI / 2, 0, 0];
/** Smooth turned skin around +Z (no creases between its rows). */
function lathe2(profile: readonly P2[], seg: number) {
  const g = lathe(profile, seg); // turned about Y
  for (const v of [g.p, g.n]) for (let k = 0; k < v.length; k += 3) { const [x, y, z] = [v[k], v[k + 1], v[k + 2]]; v[k] = x; v[k + 1] = -z; v[k + 2] = y; }
  return g;
}
