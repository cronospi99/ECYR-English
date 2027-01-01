/* What moves: gate leaves with their wheels and counterweights, hand wheels, pistons, needle, bell, chains and hook. */
import * as THREE from 'three';
import { Builder, lathe, raw, type RGB } from '../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, fan, gear, rivets, type P3 } from '../scene/kit';
import { KIND } from '../scene/materials';
import { assemble, type Mats } from '../scene/props';
import { along, plate, strip, turned } from '../vault/solids';
import { CRAFT, GATE, type Side } from '../physics/lock/layout';

const UP: P3 = [Math.PI / 2, 0, 0], TAU = Math.PI * 2;
const named = (b: Builder, mats: Mats, name: string) => { const g = assemble(b, mats); g.name = name; return g; };

/** Leaf that goes up and down. Origin: middle of its foot. Warm brass for the city, riveted green steel for the sea. */
export function buildLeaf(mats: Mats, fine: boolean, side: Side) {
  const b = new Builder(fine), w = GATE.width / 2 + 0.12, h = GATE.height + 0.2, sea = side === 'outer', edge = sea ? BRONZE : BRASS, body: RGB = sea ? [0.052, 0.13, 0.1] : [0.30, 0.17, 0.075];
  if (sea) b.box('stone', 0, h / 2, -0.02, w * 2, h, 0.3, { color: body, kind: KIND.paint, b: 0.04 }); else b.box('metal', 0, h / 2, -0.02, w * 2, h, 0.3, { color: body, kind: 0.04, b: 0.04 });
  for (const y of [0.12, h * 0.34, h * 0.67, h - 0.12]) { b.box('metal', 0, y, 0.18, w * 2, 0.2, 0.14, { color: edge, kind: 0.05, b: 0.03, solid: false }); b.box('metal', 0, y, -0.2, w * 2, 0.16, 0.12, { color: edge, kind: 0.12, b: 0.03, solid: false }); }
  for (const s of [-1, 1]) { b.box('metal', s * (w - 0.1), h / 2, 0.18, 0.2, h, 0.16, { color: edge, kind: 0.05, b: 0.03, solid: false }); if (fine) rivets(b, [s * (w - 0.1), 0.3, 0.26], [s * (w - 0.1), h - 0.3, 0.26], 15, UP, BRASS); }
  if (sea) { // a boss with stays to the corners, like the keel of a ship
    b.add('metal', turned([[0.62, 0.1], [0.62, 0.24], [0.5, 0.3], [0.3, 0.3], [0.26, 0.4], [0, 0.42]], fine ? 28 : 14, 0.02), { at: [0, h / 2, 0], color: COPPER });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.add('metal', strip([sx * 0.42, h / 2 + sy * 0.42], [sx * (w - 0.2), h / 2 + sy * (h / 2 - 0.25)], 0.16, 0.14), { at: [0, 0, 0.12], color: BRONZE, kind: 0.08 });
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.add('metal', lathe([[0.05, 0], [0.04, 0.035], [0, 0.05]], 7), { at: [Math.cos(a) * 0.52, h / 2 + Math.sin(a) * 0.52, 0.28], rot: UP, color: BRASS }); }
  } else {
    b.box('metal', 0, h * 0.5, 0.13, w * 2 - 0.5, 0.08, 0.1, { color: BRASS, solid: false }); fan(b, 0, h * 0.36, 0.15, 0, 0.95, 11); // a sunrise: this way is home
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box('metal', s * (0.45 + k * 0.3), h * 0.18, 0.15, 0.08, h * 0.24, 0.08, { color: k % 2 ? COPPER : BRASS, b: 0.015, solid: false });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box('metal', s * (0.45 + k * 0.3), h * 0.83, 0.15, 0.08, h * 0.24, 0.08, { color: k % 2 ? COPPER : BRASS, b: 0.015, solid: false });
  }
  b.box('metal', 0, -0.02, 0, w * 2, 0.06, 0.36, { color: [0.015, 0.014, 0.013], kind: -1, b: 0.02, solid: false }); // rubber seal
  for (const s of [-1, 1]) b.box('metal', s * 1.05, h + 0.14, 0, 0.18, 0.34, 0.2, { color: BRASS, b: 0.03, solid: false });
  const g = named(b, mats, side); g.userData.anchor = new THREE.Vector3(0, h / 2, 0.3); return g;
}
/** Toothed wheel over the gate: the chain of the leaf goes round it. Axis +Z. */
export function buildSheave(mats: Mats, fine: boolean) {
  const b = new Builder(fine), r = 0.5, n = fine ? 24 : 12;
  b.add('metal', gear(22, r, 0.12), { at: [0, 0, 0.02], color: COPPER });
  b.add('metal', turned([[r * 0.8, 0.1], [r * 0.8, 0.18], [r * 0.64, 0.2], [r * 0.64, 0.15], [r * 0.3, 0.15], [r * 0.24, 0.3], [0, 0.32]], n, 0.01), { color: BRASS });
  for (let k = 0; k < 5; k++) b.add('metal', plate([[-0.05, 0.1], [0.05, 0.1], [0.035, r * 0.7], [-0.035, r * 0.7]], 0.05, 0.01), { at: [0, 0, 0.15], rot: [0, 0, (k * TAU) / 5], color: BRONZE });
  return named(b, mats, 'sheave');
}
export function buildWeight(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  b.add('metal', along('y', turned([[0, 0], [0.2, 0], [0.24, 0.08], [0.24, 1.0], [0.16, 1.12], [0.05, 1.16], [0.05, 1.3], [0, 1.3]], fine ? 14 : 8, 0.02)), { color: IRON, kind: -0.1 });
  for (const y of [0.2, 0.55, 0.9]) b.add('metal', lathe([[0.24, y], [0.265, y + 0.01], [0.265, y + 0.06], [0.24, y + 0.07]], fine ? 14 : 8), { color: BRASS });
  return named(b, mats, 'weight');
}
/** Hand wheel, axis +Z, with a worn red rim. */
export function buildHandwheel(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 28 : 14;
  b.add('metal', raw(new THREE.TorusGeometry(0.9, 0.1, fine ? 8 : 5, n)), { color: [0.34, 0.07, 0.035], kind: -0.1 });
  b.add('metal', turned([[0.24, -0.12], [0.24, 0.06], [0.16, 0.14], [0, 0.16]], 14, 0.02), { color: BRASS });
  for (let k = 0; k < 5; k++) b.add('metal', lathe([[0.05, 0.16], [0.075, 0.5], [0.05, 0.88]], 7), { rot: [0, 0, (k * TAU) / 5], color: BRONZE });
  b.add('metal', lathe([[0.05, 0], [0.085, 0.06], [0.07, 0.26], [0, 0.3]], 8), { at: [0, 0.9, 0.06], rot: UP, color: [0.03, 0.02, 0.015], kind: -1 });
  return named(b, mats, 'handwheel');
}
/** Rod and yoke of a piston; 0 = down. */
export function buildPiston(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  b.add('metal', lathe([[0.065, -0.3], [0.065, 0.55]], 10), { color: [0.5, 0.47, 0.4], kind: -0.6 });
  b.add('metal', along('y', turned([[0, 0.5], [0.19, 0.5], [0.19, 0.72], [0.1, 0.8], [0, 0.8]], 14, 0.02)), { color: BRASS });
  b.box('metal', 0, 0.6, 0, 0.62, 0.1, 0.14, { color: COPPER, b: 0.02, solid: false });
  return named(b, mats, 'piston');
}
export function buildFlywheel(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 32 : 16;
  b.add('metal', turned([[0.78, -0.1], [0.78, 0.1], [0.64, 0.1], [0.64, 0.02]], n, 0.02), { color: [0.05, 0.14, 0.095], kind: -0.2 }); b.add('metal', turned([[0.66, -0.1], [0.66, -0.08], [0.78, -0.1]], n, 0), { color: BRONZE });
  for (let k = 0; k < 6; k++) b.add('metal', plate([[-0.05, 0.1], [0.05, 0.1], [0.04, 0.68], [-0.04, 0.68]], 0.07, 0.015), { at: [0, 0, -0.03], rot: [0, 0, (k * TAU) / 6], color: BRASS });
  b.add('metal', turned([[0.16, -0.14], [0.16, 0.14], [0.08, 0.2], [0, 0.2]], 14, 0.02), { color: COPPER }); b.add('metal', lathe([[0.05, 0], [0.05, 0.26], [0, 0.28]], 8), { at: [0.34, 0, 0.04], rot: UP, color: BRASS });
  return named(b, mats, 'flywheel');
}
export function buildNeedle(mats: Mats) {
  const b = new Builder(false);
  b.add('metal', plate([[-0.085, -0.26], [0.085, -0.26], [0.03, 0.8], [-0.03, 0.8]], 0.05, 0.01), { color: [0.20, 0.022, 0.012], kind: -1 }); b.add('metal', turned([[0.1, 0.02], [0.1, 0.08], [0, 0.1]], 14, 0.01), { color: BRASS });
  return named(b, mats, 'needle');
}
export function buildBell(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 26 : 13;
  b.add('metal', lathe([[0.40, -0.74], [0.47, -0.74], [0.45, -0.66], [0.36, -0.5], [0.29, -0.26], [0.26, -0.1], [0.16, 0], [0, 0.02]], n), { color: BRASS, kind: -0.15 }); b.add('metal', lathe([[0.40, -0.74], [0.3, -0.5], [0.24, -0.1]], n), { color: BRONZE });
  for (const [y, r] of [[-0.56, 0.4], [-0.16, 0.285]]) b.add('metal', lathe([[r, y], [r + 0.02, y + 0.01], [r + 0.01, y + 0.04], [r - 0.02, y + 0.05]], n), { color: COPPER });
  b.add('metal', lathe([[0, -0.86], [0.09, -0.8], [0.08, -0.72], [0.02, -0.66], [0.02, -0.2]], 8), { color: IRON }); b.add('metal', raw(new THREE.TorusGeometry(0.1, 0.035, 6, 12)), { at: [0, 0.1, 0], color: BRASS });
  const g = named(b, mats, 'bell'); g.userData.anchor = new THREE.Vector3(0, -0.4, 0.4); return g;
}
/** Block with its two sheaves and the spreader that ends in two hooks. Origin at the height of the eyes of the load. */
export function buildHook(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  b.box('metal', 0, 0.62, 0, CRAFT.eyes * 2 + 0.4, 0.14, 0.16, { color: [0.36, 0.21, 0.06], kind: 0.05, b: 0.03 });
  for (const s of [-1, 1]) { const x = s * CRAFT.eyes; b.add('metal', along('y', turned([[0.1, 0.36], [0.13, 0.4], [0.13, 0.54], [0.06, 0.56]], 12, 0.01)), { at: [x, 0, 0], color: BRASS }); b.add('metal', raw(new THREE.TorusGeometry(0.11, 0.035, 7, 14, 4.3)), { at: [x, 0.13, 0], rot: [0, 0, -2.6], color: [0.42, 0.4, 0.36], kind: -0.4 }); b.add('metal', lathe([[0.035, 0.22], [0.035, 0.4]], 8), { at: [x, 0, 0], color: [0.42, 0.4, 0.36], kind: -0.4 }); b.add('metal', lathe([[0.04, 0.68], [0.07, 0.72], [0.07, 0.8], [0, 0.84]], 10), { at: [x, 0, 0], color: BRASS }); }
  return named(b, mats, 'hook');
}
const PITCH = 0.17;
/** All the chains in one draw: runs between two heights, drawn link by link. Each run is x, z, top, bottom. */
export class Chains {
  mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3(1, 1, 1);
  constructor(mats: Mats, fine: boolean, private room = 260) {
    const b = new Builder(false), t = raw(new THREE.TorusGeometry(0.062, 0.02, fine ? 5 : 4, fine ? 10 : 7)); for (let k = 0; k < t.p.length; k += 3) t.p[k + 1] *= 1.62;
    b.add('metal', t, { color: [0.34, 0.30, 0.24], kind: -0.1 });
    this.mesh = new THREE.InstancedMesh(b.geometry('metal'), mats.metal, room); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }
  set(runs: readonly (readonly [number, number, number, number])[]) {
    let k = 0;
    for (const [x, z, top, low] of runs) for (let y = low + PITCH / 2, i = 0; y < top && k < this.room; y += PITCH, i++) { this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(0, i % 2 ? 0.5 : 0.5 + Math.PI / 2, 0)), this.s); this.mesh.setMatrixAt(k++, this.m); }
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
