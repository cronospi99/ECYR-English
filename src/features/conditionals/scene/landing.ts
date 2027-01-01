/* The landing stage of both banks: a flight of stone steps cut into the quay, a low landing almost at the water and a
   small gangway on chains that comes down on the raft, follows it on its rollers and folds up when it leaves.
   Everything still goes into the meshes of the dock; what moves is three instanced meshes. Measures: LANDING. */
import * as THREE from 'three';
import { BODY, FEET, LANDING, RAFT_X, STRIDE, deckAt, treadY } from '../physics/layout';
import { Builder, lathe, prism, sheet, tube, type RGB } from './builder';
import { BRASS, BRONZE, COPPER, DARK, FLOOR, IRON, LAMP, OLD, PALE, STONE, TIMBER, gear, rail, rivets } from './kit';
import { GLOW, KIND } from './materials';

const L = LANDING, R = LANDING.ramp, FOOT = L.top - L.treads * L.tread;
const MOSS: RGB = [0.05, 0.1, 0.028];
/** Where the chains of the gangway hang from: the two posts at the corners of the landing. */
const POST = { x: L.edge + 0.13, z: [L.z0 + 0.1, L.z1 - 0.1], y: L.y + 1.12 } as const;
/** Where the lamp of each stage stands. */
export const STAGE_LAMP = { x: L.edge + 0.4, y: 3.1, z: L.z0 - 0.2 } as const;

/** Floor and river wall of one bank (the sheets of the dock), with the room for the flight left open. */
export function quaySheets(b: Builder, s: number, x0: number, x1: number) {
  const floor = (za: number, zb: number, xa: number, xb: number) => b.add('stone', sheet(2, za, zb, xa, xb, 1.185, 0.75), { color: FLOOR, kind: KIND.floor });
  floor(-14.6, L.z0, x0, x1); floor(L.z1, 20, x0, x1);
  if (s > 0) floor(L.z0, L.z1, L.top, x1); else floor(L.z0, L.z1, x0, -L.top);
  const face = (-s) as 1 | -1, wall = (y0: number, y1: number, za: number, zb: number) => b.add('stone', sheet(face, y0, y1, za, zb, s * 6, 0.6), { color: STONE });
  wall(-2.6, 1.05, -14, L.z0); wall(-2.6, 1.05, L.z1, 20); wall(-2.6, 0.24, L.z0, L.z1);
  for (const [za, zb] of [[-13, L.z0], [L.z1, 18]]) b.box('metal', s * 5.98, 0.45, (za + zb) / 2, 0.05, 0.09, zb - za, { color: COPPER, kind: 0.3, b: 0, solid: false });
  // what throws contact shade: the quay around the hole, and the steps
  b.walls.push([x0, -3, -19, x1, 1.19, L.z0], [x0, -3, L.z1, x1, 1.19, 20], s > 0 ? [L.top, -3, L.z0, x1, 1.19, L.z1] : [x0, -3, L.z0, -L.top, 1.19, L.z1]);
}
/** Is a coping stone from z to z + l in the way of the flight? */
export const inFlight = (z: number, l: number) => z < L.z1 && z + l > L.z0;

export function buildLanding(b: Builder, s: number, fine: boolean) {
  const X = (x: number) => s * x, zm = (L.z0 + L.z1) / 2, W = L.z1 - L.z0, over = 0.03;
  // ---- steps: a body of cast stone, a pale tread with a round edge and a brass nosing with two grooves
  for (let k = 0; k <= L.treads; k++) {
    const last = k === L.treads, a = last ? L.edge : L.top - L.tread * (k + 1), c = L.top - L.tread * k, y = last ? L.y : treadY(k), w = c - a;
    b.box('stone', X(a + w / 2), y - 0.27, zm, w, 0.44, W, { color: STONE, b: 0.012 });
    b.box('stone', X(a + w / 2 - over / 2), y - 0.03, zm, w + over, 0.06, W, { color: PALE, b: 0.014, solid: false });
    b.box('metal', X(a - over + 0.022), y - 0.012, zm, 0.05, 0.032, W - 0.04, { color: BRASS, b: 0.008, solid: false });
    if (fine) b.box('metal', X(a + 0.055), y - 0.003, zm, 0.014, 0.01, W - 0.2, { color: BRASS, b: 0, solid: false });
  }
  // the landing: green marble with a brass frame, set in the stone
  b.box('stone', X((L.edge + FOOT) / 2), L.y - 0.008, zm, 0.4, 0.022, W - 0.5, { color: DARK, kind: KIND.marble, b: 0.004, solid: false });
  for (const q of [-1, 1]) b.box('metal', X((L.edge + FOOT) / 2), L.y - 0.006, zm + q * (W / 2 - 0.24), 0.42, 0.022, 0.018, { color: BRASS, b: 0, solid: false });
  // ---- side walls of the cut, with a bronze string that follows the steps
  for (const q of [-1, 1]) {
    const z = q < 0 ? L.z0 : L.z1, lip = z + q * 0.13, rise = L.quay - L.y, yTop = L.quay + 0.03;
    b.add('stone', sheet((-q * 3) as 3 | -3, s > 0 ? L.edge : -L.top, s > 0 ? L.top : -L.edge, 0, 1.06, z, 0.5), { color: STONE });
    b.box('stone', X((L.edge + L.top) / 2 + 0.06), 1.1, lip, L.top - L.edge + 0.2, 0.27, 0.26, { color: PALE, b: 0.03, solid: false }); // coping, a little proud
    b.box('metal', X((L.edge + L.top) / 2 + 0.06), yTop + 0.012, z + q * 0.035, L.top - L.edge + 0.14, 0.02, 0.05, { color: BRASS, b: 0.006, solid: false });
    const line = (x: number) => L.y + Math.max(0, ((x - FOOT) / (L.top - FOOT)) * rise);
    b.add('metal', prism([[X(L.top), line(L.top) + 0.07], [X(FOOT), L.y + 0.17], [X(L.edge), L.y + 0.17], [X(L.edge), L.y - 0.1], [X(FOOT), L.y - 0.1], [X(L.top), line(L.top) - 0.12]], 0.022), { at: [0, 0, z - (q > 0 ? 0.022 : 0)], color: BRONZE, kind: 0.16 });
    if (fine) { const f = z - q * 0.022, rot = [(-q * Math.PI) / 2, 0, 0] as const; rivets(b, [X(L.top - 0.1), line(L.top - 0.1) + 0.02, f], [X(FOOT), L.y + 0.1, f], 9, rot, BRASS); rivets(b, [X(FOOT - 0.15), L.y + 0.1, f], [X(L.edge + 0.08), L.y + 0.1, f], 4, rot, BRASS); }
    // handrail along the wall: brass tube on short arms
    const hz = z - q * 0.085, hand = (x: number) => line(x) + 0.86, path = [[X(L.top + 0.16), hand(L.top) + 0.02, hz], [X(L.top - 0.05), hand(L.top - 0.05), hz], [X(FOOT), hand(FOOT), hz], [X(L.edge + 0.16), hand(FOOT) - 0.03, hz]] as const;
    const g = tube(path, 0.026, fine ? 14 : 6, fine ? 7 : 5); delete g.uv;
    b.add('metal', g, { color: BRASS, kind: -0.2 });
    for (const [x, r] of [[L.top + 0.16, 0.05], [L.edge + 0.16, 0.05]]) b.add('metal', lathe([[0, -r], [r * 0.9, -r * 0.5], [r, 0], [r * 0.9, r * 0.5], [0, r]], 8), { at: [X(x), (x > 7 ? hand(L.top) + 0.02 : hand(FOOT) - 0.03), hz], color: BRASS });
    for (const x of [L.top - 0.12, (L.top + FOOT) / 2, FOOT + 0.05]) { const y = hand(x); b.box('metal', X(x), (Math.max(yTop, 0) + y) / 2, hz + q * 0.02, 0.026, Math.max(0.05, Math.abs(y - yTop)), 0.026, { color: BRONZE, b: 0, solid: false }); b.box('metal', X(x), yTop + 0.01, z + q * 0.03, 0.07, 0.03, 0.15, { color: BRONZE, b: 0.006, solid: false }); }
    // post at the water's edge: it carries a chain of the gangway
    b.add('metal', lathe([[0.085, 0], [0.085, 0.05], [0.05, 0.1], [0.045, 0.9], [0.075, 0.94], [0.075, 1.0], [0.045, 1.03], [0.05, 1.1], [0.07, 1.16], [0.05, 1.23], [0, 1.26]], fine ? 12 : 7), { at: [X(POST.x), L.y, q < 0 ? POST.z[0] : POST.z[1]], color: BRASS });
    // oak fenders with iron bands, and a mooring ring on each side of the mouth
    b.board('wood', X(L.edge - 0.04), 0.12, z + q * 0.1, 0.13, 1.9, 0.17, 7 + q + s * 3, { color: OLD, b: 0.02 });
    for (const y of [0.78, -0.02]) b.box('metal', X(L.edge - 0.045), y, z + q * 0.1, 0.15, 0.07, 0.19, { color: IRON, kind: 0.3, b: 0.01, solid: false });
    const ring = tube(Array.from({ length: 10 }, (_, i) => [0, Math.cos(i * 0.6283) * 0.12 - 0.11, Math.sin(i * 0.6283) * 0.12] as const), 0.02, fine ? 16 : 8, fine ? 6 : 4, true); delete ring.uv;
    b.add('metal', ring, { at: [X(L.edge - 0.07), 0.86, z + q * 0.46], rot: [0, 0, s * 0.12], color: BRONZE, kind: 0.15 });
    b.add('metal', lathe([[0.075, 0], [0.07, 0.03], [0.03, 0.05], [0.025, 0.1], [0, 0.11]], 8), { at: [X(L.edge), 0.88, z + q * 0.46], rot: [0, 0, (s * Math.PI) / 2], color: BRASS });
    // weed where the stone is always wet
    for (let k = 0; k < (fine ? 9 : 4); k++) {
      const x = L.edge + 0.06 + ((k * 0.37 + (q > 0 ? 0.2 : 0)) % 1) * 1.05, r = 0.05 + ((k * 7) % 5) * 0.016, step = x < FOOT ? L.y : treadY(Math.floor((L.top - x) / L.tread));
      b.add('stone', lathe([[r, 0], [r * 0.8, 0.014], [r * 0.4, 0.024], [0, 0.026]], 6), { at: [X(x), step, z - q * (r * 0.6 + 0.01)], rot: [0, k, 0], color: [MOSS[0] * (0.7 + (k % 3) * 0.25), MOSS[1] * (0.7 + (k % 3) * 0.25), MOSS[2]] });
    }
  }
  for (let k = 0; k < (fine ? 12 : 5); k++) { const r = 0.06 + ((k * 5) % 4) * 0.02; b.add('stone', lathe([[r, 0], [r * 0.75, 0.016], [0, 0.03]], 6), { at: [X(L.edge), -0.02 + ((k * 3) % 7) * 0.035, L.z0 + 0.1 + (k / 11) * (W - 0.2)], rot: [0, 0, (s * Math.PI) / 2], color: MOSS }); }
  // ---- top of the flight: a brass threshold, a parapet upstream and a light rail downstream, which hides nothing
  b.box('stone', X(L.top + 0.13), 1.1, zm, 0.26, 0.19, W + 0.52, { color: PALE, b: 0.02, solid: false });
  b.box('metal', X(L.top + 0.02), L.quay + 0.004, zm, 0.04, 0.012, W, { color: BRASS, b: 0, solid: false });
  rail(b, X(L.top - 0.05), L.z0 - 0.2, X(L.edge + 0.75), L.z0 - 0.2, L.quay + 0.03);
  const thin = lathe([[0.06, 0], [0.055, 0.03], [0.022, 0.06], [0.02, 0.72], [0.04, 0.75], [0.04, 0.8], [0, 0.84]], fine ? 9 : 5);
  for (const x of [L.top - 0.05, (L.top + L.edge) / 2 + 0.05, L.edge + 0.15]) b.add('metal', thin, { at: [X(x), L.quay + 0.03, L.z1 + 0.2], color: BRASS });
  b.box('metal', X((L.top + L.edge) / 2 + 0.05), L.quay + 0.79, L.z1 + 0.2, L.top - L.edge - 0.2, 0.032, 0.032, { color: BRASS, b: 0.008, solid: false });
  // ---- lamp at the water's edge: a fluted post, an arm and a caged light over the gangway
  const { x: lx, y: ly, z: lz } = STAGE_LAMP, n = fine ? 10 : 6;
  b.add('metal', lathe([[0.15, 0], [0.15, 0.08], [0.1, 0.13], [0.06, 0.3], [0.045, 0.5], [0.04, 1.5], [0.07, 1.54], [0.07, 1.6], [0.035, 1.64], [0.03, ly - 1.42], [0.11, ly - 1.34], [0.13, ly - 1.28], [0, ly - 1.27]], n), { at: [X(lx), 1.22, lz], color: BRASS });
  b.add('glow', lathe([[0.075, 0], [0.105, 0.06], [0.105, 0.24], [0.07, 0.3]], fine ? 10 : 6), { at: [X(lx), ly - 0.04, lz], color: [LAMP[0] * 0.7, LAMP[1] * 0.7, LAMP[2] * 0.7], kind: GLOW.warm });
  b.add('metal', lathe([[0.17, 0], [0.15, 0.04], [0.07, 0.1], [0.03, 0.17], [0, 0.22]], n), { at: [X(lx), ly + 0.25, lz], color: BRASS });
  for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785; b.box('metal', X(lx) + Math.cos(a) * 0.115, ly + 0.11, lz + Math.sin(a) * 0.115, 0.014, 0.3, 0.014, { color: BRONZE, b: 0, solid: false }); }
  // ---- the winch that folds the gangway, on the quay beside the mouth
  const wx = X(L.edge + 0.36), wz = L.z0 - 0.74;
  b.box('metal', wx, L.quay + 0.28, wz, 0.34, 0.5, 0.2, { color: COPPER, kind: 0.12, b: 0.04 });
  b.box('metal', wx, L.quay + 0.55, wz, 0.4, 0.05, 0.26, { color: BRASS, b: 0.012, solid: false });
  b.add('metal', gear(fine ? 14 : 9, 0.19, 0.05), { at: [wx, L.quay + 0.3, wz + 0.1], color: BRASS });
  b.add('metal', lathe([[0.06, 0], [0.05, 0.05], [0.02, 0.07], [0.02, 0.16], [0, 0.17]], 8), { at: [wx, L.quay + 0.3, wz + 0.13], rot: [Math.PI / 2, 0, 0], color: BRONZE });
  b.box('metal', wx, L.quay + 0.38, wz + 0.27, 0.03, 0.22, 0.03, { rot: [0, 0, 0.5], color: BRONZE, b: 0.006, solid: false });
}

/* ---------- the gangways ---------- */

/** One gangway along +X from its hinge; the walking surface is y = 0. */
function rampParts(fine: boolean) {
  const wood = new Builder(fine), metal = new Builder(fine), len = R.length, half = R.width / 2, n = 6, w = (len - 0.08) / n;
  for (let i = 0; i < n; i++) wood.board('wood', 0.03 + w * (i + 0.5), -0.018, 0, w - 0.012, 0.036, R.width - 0.06, 90 + i, { color: i % 2 ? TIMBER : OLD, b: 0.006 });
  for (const q of [-1, 1]) {
    metal.box('metal', len / 2 - 0.02, -0.01, q * half, len - 0.02, 0.075, 0.035, { color: BRONZE, kind: 0.12, b: 0.008 });
    if (fine) rivets(metal, [0.08, -0.005, q * (half + 0.018)], [len - 0.14, -0.005, q * (half + 0.018)], 7, [(q * Math.PI) / 2, 0, 0], BRASS);
    metal.add('metal', lathe([[0.012, -0.03], [0.055, -0.03], [0.06, -0.015], [0.06, 0.015], [0.055, 0.03], [0.012, 0.03]], fine ? 12 : 7), { at: [len - 0.03, 0, q * (half + 0.05)], rot: [Math.PI / 2, 0, 0], color: BRASS }); // roller
    metal.add('metal', lathe([[0.03, -0.05], [0.03, 0.05]], 7), { at: [0, -0.012, q * (half - 0.16)], rot: [Math.PI / 2, 0, 0], color: BRASS }); // hinge
    metal.add('metal', lathe([[0.02, 0], [0.028, 0.02], [0.012, 0.05], [0, 0.055]], 6), { at: [len - 0.1, 0.025, q * half], color: BRASS }); // eye of the chain
  }
  metal.box('metal', len - 0.03, -0.012, 0, 0.05, 0.03, R.width, { color: BRASS, b: 0.008 });
  for (let i = 1; i < 4; i++) metal.box('metal', (len * i) / 4, 0.004, 0, 0.02, 0.01, R.width - 0.1, { color: BRASS, b: 0 }); // cleats, for the shoes
  return { wood: wood.geometry('wood'), metal: metal.geometry('metal') };
}
function linkGeometry(fine: boolean) {
  const b = new Builder(false), g = tube([[0, -0.034, 0], [0.02, -0.02, 0], [0.02, 0.02, 0], [0, 0.034, 0], [-0.02, 0.02, 0], [-0.02, -0.02, 0]], 0.0085, 6, fine ? 4 : 3, true);
  delete g.uv;
  b.add('metal', g, { color: BRONZE, kind: 0.05 });
  return b.geometry('metal');
}
const LINKS = 15;

/** What there is to stand on over the raft, seen from above: its boards and, when it is reinforced, every plank as it lies. */
class DeckMap {
  private static CELL = 0.02; private static W = 166; private static D = 196;
  private h = new Float32Array(DeckMap.W * DeckMap.D);
  private a = new THREE.Vector3(); private b = new THREE.Vector3(); private c = new THREE.Vector3(); private m = new THREE.Matrix4(); private own = new THREE.Matrix4();
  /** `over` = meshes that may lie on the raft (rows of planks). */
  survey(raft: THREE.Object3D, over: THREE.Object3D) {
    const { CELL, W, D } = DeckMap, { h, a, b, c } = this;
    h.fill(-9);
    raft.updateMatrixWorld(true);
    const inverse = raft.matrixWorld.clone().invert(), lay = (g: THREE.BufferGeometry, m: THREE.Matrix4) => {
      const p = g.attributes.position, i = g.index!;
      for (let t = 0; t < i.count; t += 3) {
        a.fromBufferAttribute(p, i.getX(t)).applyMatrix4(m); b.fromBufferAttribute(p, i.getX(t + 1)).applyMatrix4(m); c.fromBufferAttribute(p, i.getX(t + 2)).applyMatrix4(m);
        const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
        if (Math.abs(area) < 1e-7) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x) / CELL + W / 2)), x1 = Math.min(W - 1, Math.floor(Math.max(a.x, b.x, c.x) / CELL + W / 2)), z0 = Math.max(0, Math.ceil(Math.min(a.z, b.z, c.z) / CELL + D / 2)), z1 = Math.min(D - 1, Math.floor(Math.max(a.z, b.z, c.z) / CELL + D / 2));
        for (let j = z0; j <= z1; j++) for (let k = x0; k <= x1; k++) {
          const x = (k - W / 2) * CELL, z = (j - D / 2) * CELL, v = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area, w = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
          if (v >= 0 && w >= 0 && v + w <= 1) h[j * W + k] = Math.max(h[j * W + k], a.y + (b.y - a.y) * v + (c.y - a.y) * w);
        }
      }
    };
    raft.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && q.name === 'wood') lay(q.geometry, this.m.multiplyMatrices(inverse, q.matrixWorld)); });
    over.traverse((o) => {
      const q = o as THREE.InstancedMesh;
      if (!q.isInstancedMesh) return;
      for (let k = 0; k < q.count; k++) { q.getMatrixAt(k, this.own); this.m.multiplyMatrices(inverse, q.matrixWorld).multiply(this.own); if (Math.hypot(this.m.elements[12], this.m.elements[14]) < 1.75 && Math.abs(this.m.elements[13]) < 0.5) lay(q.geometry, this.m); }
    });
  }
  private cell(x: number, z: number) { const { CELL, W, D } = DeckMap, i = Math.round(x / CELL + W / 2), j = Math.round(z / CELL + D / 2); return i < 0 || j < 0 || i >= W || j >= D ? -9 : this.h[j * W + i]; }
  /** What a shoe rests on: the highest thing under its sole. `yaw` in the axes of the raft; x, z = its middle. */
  shoe(x: number, z: number, yaw: number) {
    let top = -9;
    for (const d of [-0.105, -0.035, 0.035, 0.105]) for (const e of [-0.045, 0, 0.045]) top = Math.max(top, this.cell(x + Math.sin(yaw) * d + Math.cos(yaw) * e, z + Math.cos(yaw) * d - Math.sin(yaw) * e));
    return top > -1 ? top : FEET.bare;
  }
  /** How uneven the ground is under a shoe, metres. */
  private rough(x: number, z: number, yaw: number) {
    let top = -9, low = 9;
    for (const d of [-0.13, -0.04, 0.04, 0.13]) for (const e of [-0.065, 0, 0.065]) { const h = this.cell(x + Math.sin(yaw) * d + Math.cos(yaw) * e, z + Math.cos(yaw) * d - Math.sin(yaw) * e); if (h > -1) { top = Math.max(top, h); low = Math.min(low, h); } }
    return top < -1 ? 0 : top - low;
  }
  /** The nearest place to (x, z) where a shoe lies flat, as anybody does on loose boards: not half on an edge. */
  firm(x: number, z: number, yaw: number): [x: number, z: number, y: number] {
    let px = x, pz = z;
    if (this.rough(x, z, yaw) > 0.015) {
      let least = Infinity;
      for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const cost = Math.hypot(i, j) * 0.03 + this.rough(x + i * 0.03, z + j * 0.03, yaw) * 4; if (cost < least) { least = cost; px = x + i * 0.03; pz = z + j * 0.03; } }
    }
    return [px, pz, this.shoe(px, pz, yaw)];
  }
  /** The nearest place to (x, z) where somebody who looks to `yaw` stands level; `reach` = how far along x, in steps of 4 cm; `feet` = middles of the shoes, in their own axes. */
  level(x: number, z: number, yaw: number, feet: readonly (readonly [x: number, z: number])[], reach = 8): [x: number, z: number, y: number] {
    let best: [number, number, number] = [x, z, this.shoe(x, z, yaw)], least = Infinity;
    const c = Math.cos(yaw), q = Math.sin(yaw);
    for (let i = -reach; i <= reach; i++) for (let j = -8; j <= 8; j++) {
      const px = x + i * 0.04, pz = z + j * 0.04;
      if (Math.abs(px) > 1.05 || Math.abs(pz) > 1.6) continue;
      let top = -9, low = 9, bad = 0;
      for (const [fx, fz] of feet) { const sx = px + c * fx + q * fz, sz = pz - q * fx + c * fz, h = this.shoe(sx, sz, yaw); top = Math.max(top, h); low = Math.min(low, h); bad = Math.max(bad, this.rough(sx, sz, yaw)); }
      const cost = Math.hypot(i, j) * 0.04 + Math.max(0, top - low - 0.012) * 12 + bad * 5;
      if (cost < least) { least = cost; best = [px, pz, top]; }
    }
    return best;
  }
}

/** Both gangways. Down while the raft lies at their bank, folded otherwise. */
export class Gangways {
  group = new THREE.Group();
  /** Frame of each one, near and far: +X towards the river along the boards, y = 0 what is stepped on. */
  readonly ramps = [new THREE.Object3D(), new THREE.Object3D()] as const;
  /** 0 = folded, 1 = on the raft. */
  readonly down = [0, 0];
  /** The raft carries the planks. */
  planked = false;
  /** Casting off: both stay folded although the raft is still there. */
  away = false;
  readonly deck = new DeckMap();
  private wood: THREE.InstancedMesh; private metal: THREE.InstancedMesh; private chain: THREE.InstancedMesh;
  private fresh = true;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private a = new THREE.Vector3(); private c = new THREE.Vector3(); private d = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1); private yAxis = new THREE.Vector3(0, 1, 0); private turned = new THREE.Quaternion(); private half = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  constructor(mats: { wood: THREE.Material; metal: THREE.Material }, fine: boolean, private raft: THREE.Object3D, private boards: THREE.Object3D) {
    const g = rampParts(fine);
    this.wood = new THREE.InstancedMesh(g.wood, mats.wood, 2);
    this.metal = new THREE.InstancedMesh(g.metal, mats.metal, 2);
    this.chain = new THREE.InstancedMesh(linkGeometry(fine), mats.metal, LINKS * 4);
    this.group.name = 'gangways';
    [this.wood, this.metal, this.chain].forEach((m, i) => { m.name = `gangway-${i}`; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = i < (fine ? 2 : 1); m.receiveShadow = true; this.group.add(m); });
    this.ramps.forEach((r, k) => { r.position.set(k ? L.edge : -L.edge, L.y, R.z); });
  }
  /** Looks again at what there is over the deck: call it when somebody is going to step there. */
  survey() { this.deck.survey(this.raft, this.boards); }
  /** Other detail, same objects. */
  rebuild(fine: boolean) {
    const g = rampParts(fine);
    for (const [m, to] of [[this.wood, g.wood], [this.metal, g.metal], [this.chain, linkGeometry(fine)]] as const) { m.geometry.dispose(); m.geometry = to; }
    this.metal.castShadow = fine;
  }
  /** Is the raft lying at that bank? */
  docked(rows: Float32Array, side: 0 | 1, slack = 0.13) { const k = BODY.raft * STRIDE; return Math.abs(rows[k] - (side ? RAFT_X : -RAFT_X)) < slack && Math.abs(rows[k + 2]) < 0.25; }
  /** Every frame, with the poses of the raft. `now` = without moving there (less motion, going back in time). */
  step(rows: Float32Array, dt: number, now = false) {
    const raft = this.raft;
    const p = BODY.plank * STRIDE, k0 = BODY.raft * STRIDE;
    this.planked = rows[p + 7] > 0 && Math.hypot(rows[p] - rows[k0], rows[p + 2] - rows[k0 + 2]) < 1.7 && Math.abs(rows[p + 1] - rows[k0 + 1]) < 0.5;
    raft.updateMatrixWorld();
    for (const side of [0, 1] as const) {
      const want = !this.away && this.docked(rows, side) ? 1 : 0, r = this.ramps[side], s = side ? -1 : 1;
      this.down[side] = now || this.fresh ? want : THREE.MathUtils.clamp(this.down[side] + Math.sign(want - this.down[side]) * (dt / R.seconds), 0, 1);
      // the angle at which the rollers touch the deck, found in three short steps
      let low = -0.1;
      if (this.down[side] > 0) for (let i = 0; i < 3; i++) {
        this.p.set(r.position.x + s * Math.cos(low) * R.length, 0, R.z); this.p.y = raft.position.y; raft.worldToLocal(this.p);
        this.p.y = deckAt(this.p.x, this.planked) + R.rest; raft.localToWorld(this.p);
        low = Math.asin(THREE.MathUtils.clamp((this.p.y - L.y) / R.length, -0.5, 0.4));
      }
      const u = this.down[side], e = u * u * (3 - 2 * u), angle = R.up + (low - R.up) * e;
      r.quaternion.setFromAxisAngle(this.yAxis, side ? Math.PI : 0).multiply(this.q.set(0, 0, Math.sin(angle / 2), Math.cos(angle / 2)));
      r.updateMatrixWorld();
      this.wood.setMatrixAt(side, r.matrixWorld); this.metal.setMatrixAt(side, r.matrixWorld);
      for (const [j, z] of POST.z.entries()) { // chain from the post to the end of the gangway, slack when it is up
        this.a.set((side ? 1 : -1) * POST.x, POST.y, z);
        this.c.set(R.length - 0.1, 0.06, (j ? 1 : -1) * s * (R.width / 2)).applyMatrix4(r.matrixWorld);
        const len = (LINKS - 1) * 0.0605 * 1.35, gap = this.a.distanceTo(this.c), sag = Math.min(0.5, Math.sqrt(Math.max(0, (len * len - gap * gap) * 0.19)));
        for (let i = 0; i < LINKS; i++) {
          const t = i / (LINKS - 1), at = (v: number, out: THREE.Vector3) => { out.lerpVectors(this.a, this.c, v); out.y -= sag * 4 * v * (1 - v); return out; };
          at(Math.max(0, t - 0.03), this.d); at(Math.min(1, t + 0.03), this.p).sub(this.d).normalize();
          this.q.setFromUnitVectors(this.yAxis, this.p);
          if (i % 2) this.q.multiply(this.turned.copy(this.half));
          at(t, this.p);
          this.chain.setMatrixAt(side * LINKS * 2 + j * LINKS + i, this.m.compose(this.p, this.q, this.one.set(1, Math.max(1, gap / ((LINKS - 1) * 0.0605)), 1)));
        }
      }
    }
    this.fresh = false;
    for (const m of [this.wood, this.metal, this.chain]) m.instanceMatrix.needsUpdate = true;
  }
  dispose() { for (const m of [this.wood, this.metal, this.chain]) m.dispose(); }
}
