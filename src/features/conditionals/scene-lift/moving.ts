/* What moves: cabin, tank, wheel, gear, doors, lever, cable, brake and the luggage that floats. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, tube, type RGB } from '../scene/builder';
import { KIND } from '../scene/materials';
import { BRASS, BRONZE, COPPER, PALE, TIMBER, fan, gear, rivets, type P3 } from '../scene/kit';
import { assemble, type Mats } from '../scene/props';
import { BRAKE, CABIN, DOOR, GEAR, TANK, WHEEL } from '../physics/lift/layout';
import { LIT } from './layout';

const FRONT: P3 = [Math.PI / 2, 0, 0], STEEL: RGB = [0.3, 0.27, 0.22];
const named = (b: Builder, mats: Mats, name: string) => { const g = assemble(b, mats); g.name = name; return g; };
/** Thin bar between two points of a plane z = const. */
const bar = (b: Builder, x0: number, y0: number, x1: number, y1: number, z: number, t: number, color: RGB) => b.box('metal', (x0 + x1) / 2, (y0 + y1) / 2, z, t, Math.hypot(x1 - x0, y1 - y0), t, { rot: [0, 0, -Math.atan2(x1 - x0, y1 - y0)], color, b: 0, solid: false });

/** Brass cage open at the front; fan of bars behind the passengers, lit ceiling, stepped crown. */
export function buildCabin(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = CABIN.width / 2, d = CABIN.depth / 2, h = CABIN.height, n = fine ? 10 : 6;
  b.patina = -0.12;
  b.box('metal', 0, -0.09, 0, CABIN.width, 0.18, CABIN.depth, { color: BRONZE, b: 0.03 });
  b.box('metal', 0, -0.02, d + 0.01, CABIN.width + 0.06, 0.1, 0.06, { color: BRASS, solid: false });
  b.box('wood', 0, 0.015, 0, CABIN.width - 0.16, 0.03, CABIN.depth - 0.12, { color: [0.3, 0.19, 0.1], b: 0, solid: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    b.add('metal', lathe([[0.085, 0], [0.085, 0.12], [0.05, 0.17], [0.045, h - 0.25], [0.085, h - 0.18], [0.085, h - 0.05]], n), { at: [x * (w - 0.09), 0, z * (d - 0.09)], color: BRASS });
  }
  for (const [y, t] of [[h - 0.06, 0.16], [h - 0.36, 0.05]]) { b.box('metal', 0, y, d - 0.07, CABIN.width, t, 0.1, { color: BRASS, solid: false }); b.box('metal', 0, y, -d + 0.07, CABIN.width, t, 0.1, { color: BRASS, solid: false }); for (const s of [-1, 1]) b.box('metal', s * (w - 0.07), y, 0, 0.1, t, CABIN.depth, { color: BRASS, solid: false }); }
  for (let k = -5; k <= 5; k++) bar(b, k * 0.2, h - 0.34, k * 0.2, h - 0.14, d - 0.07, 0.022, k % 2 ? BRONZE : BRASS);
  const z = -d + 0.07, sun = [0, 0.5] as const; // back: rays and two hoops
  for (let k = -6; k <= 6; k++) { const a = k * 0.24, l = Math.min(Math.abs((w - 0.1) / Math.sin(a || 1e-3)), (h - 0.9) / Math.cos(a)); bar(b, sun[0] + Math.sin(a) * 0.3, sun[1] + Math.cos(a) * 0.3, Math.sin(a) * l, sun[1] + Math.cos(a) * l, z, 0.028, k % 2 ? BRONZE : BRASS); }
  for (const r of [0.3, 0.85, 1.4]) for (let k = 0; k < 10; k++) { const a = -1.5 + k * 0.3, c = a + 0.3, e = (v: number) => Math.max(-w + 0.1, Math.min(w - 0.1, v)); bar(b, e(Math.sin(a) * r), sun[1] + Math.cos(a) * r, e(Math.sin(c) * r), sun[1] + Math.cos(c) * r, z, 0.026, BRASS); }
  for (const s of [-1, 1]) { for (const y of [0.45, 0.95]) b.box('metal', s * (w - 0.07), y, 0, 0.045, 0.045, CABIN.depth - 0.2, { color: BRASS, b: 0, solid: false }); for (let k = -2; k <= 2; k++) b.box('metal', s * (w - 0.07), 1.2, k * 0.42, 0.024, 2.2, 0.024, { color: BRONZE, b: 0, solid: false }); }
  for (let k = -3; k <= 3; k++) b.add('glow', prism([[-0.15, 0.5], [0.15, 0.5], [0.15, h - 0.42], [-0.15, h - 0.42]], 0.02), { at: [k * 0.31, 0, z - 0.05], color: k % 2 ? [0.46, 0.17, 0.03] : [0.60, 0.25, 0.05], kind: LIT.lobby }); // amber glass behind them
  b.box('metal', 0, 0.45, z, CABIN.width - 0.2, 0.06, 0.05, { color: BRASS, b: 0, solid: false });
  b.box('stone', 0, 0.24, z - 0.02, CABIN.width - 0.24, 0.4, 0.04, { color: [0.045, 0.11, 0.085], kind: 0.5, solid: false });
  b.box('glow', 0, h - 0.17, 0, 1.3, 0.05, 1.3, { color: [3.4, 1.85, 0.65], kind: LIT.lobby, b: 0, solid: false });
  b.add('glow', lathe([[0.05, 0], [0.16, 0.05], [0.2, 0.18], [0.14, 0.26]], n), { at: [0, h - 0.44, 0], color: [4.4, 2.3, 0.8], kind: LIT.lobby });
  for (const [y, q, t, c] of [[h + 0.06, 2.46, 0.12, BRONZE], [h + 0.15, 1.9, 0.1, BRASS], [h + 0.23, 1.2, 0.08, BRONZE], [h + 0.29, 0.6, 0.06, BRASS]] as const) b.box('metal', 0, y, 0, q, t, q, { color: c, b: 0.03, solid: false });
  fan(b, 0, h + 0.04, d - 0.06, 0, 0.5, 9);
  b.add('metal', lathe([[0.16, h + 0.28], [0.1, h + 0.34], [0.05, h + 0.4], [0.05, CABIN.hook + 0.28], [0, CABIN.hook + 0.3]], n), { color: BRASS });
  if (fine) rivets(b, [-w + 0.15, -0.09, d + 0.005], [w - 0.15, -0.09, d + 0.005], 13, FRONT, BRASS);
  const g = named(b, mats, 'cabin'); g.userData.anchor = new THREE.Vector3(0, h + 0.5, d); return g;
}
/** Frame of the counterweight; the glass and its water are drawn apart. */
export function buildTank(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = TANK.width / 2, d = TANK.depth / 2, h = TANK.height, n = fine ? 10 : 6;
  for (const [y, t, o] of [[0, 0.2, 0.05], [0.14, 0.07, 0.0], [h - 0.02, 0.16, 0.05], [h + 0.1, 0.08, -0.06]]) b.box('metal', 0, y, 0, TANK.width + o * 2, t, TANK.depth + o * 2, { color: y > 0.1 && y < 1 ? BRONZE : BRASS, b: 0.03, solid: false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.add('metal', lathe([[0.06, 0.05], [0.06, 0.2], [0.04, 0.24], [0.04, h - 0.16], [0.06, h - 0.1]], n), { at: [x * w, 0, z * d], color: COPPER, kind: 0.1 });
  // marks at half and full
  for (const y of [0.18 + TANK.water / 2, 0.18 + TANK.water]) { b.box('metal', -w + 0.16, y, d + 0.02, 0.3, 0.045, 0.05, { color: BRASS, b: 0, solid: false }); b.box('metal', w - 0.16, y, d + 0.02, 0.3, 0.045, 0.05, { color: BRASS, b: 0, solid: false }); }
  for (let k = 1; k < 8; k++) b.box('metal', -w + 0.09, 0.18 + (TANK.water * k) / 8, d + 0.02, 0.13, 0.02, 0.04, { color: BRASS, b: 0, solid: false });
  b.add('metal', lathe([[0.2, h + 0.1], [0.14, h + 0.18], [0.05, h + 0.24], [0.05, TANK.hook + 0.05], [0, TANK.hook + 0.07]], n), { color: BRASS });
  b.add('metal', lathe([[0.1, -0.34], [0.13, -0.3], [0.1, -0.1]], n), { color: BRONZE }); // outlet
  fan(b, 0, h + 0.06, d, 0, 0.3, 7);
  const g = named(b, mats, 'tank'); g.userData.anchor = new THREE.Vector3(0, h + 0.35, d); return g;
}
export function buildWheel(mats: Mats, fine: boolean) {
  const b = new Builder(fine), r = WHEEL.radius, n = fine ? 40 : 18, t = WHEEL.width / 2;
  b.add('metal', lathe([[r * 0.86, -t], [r + 0.07, -t], [r + 0.07, -t * 0.6], [r - 0.04, -t * 0.2], [r - 0.04, t * 0.2], [r + 0.07, t * 0.6], [r + 0.07, t], [r * 0.86, t], [r * 0.86, -t]], n), { rot: FRONT, color: BRASS });
  b.add('metal', lathe([[0.1, -0.3], [0.24, -0.26], [0.3, -t], [0.3, t], [0.24, 0.26], [0.1, 0.34], [0, 0.34]], 16), { rot: FRONT, color: BRONZE });
  for (let k = 0; k < 8; k++) b.add('metal', prism([[-0.085, 0.2], [0.085, 0.2], [0.05, r * 0.9], [-0.05, r * 0.9]], 0.14), { at: [0, 0, -0.07], rot: [0, 0, (k * Math.PI) / 4], color: k % 2 ? COPPER : BRASS });
  b.add('metal', raw(new THREE.TorusGeometry(r * 0.56, 0.045, 6, n)), { color: BRONZE });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832; b.add('metal', lathe([[0.05, 0], [0.04, 0.04], [0, 0.05]], 6), { at: [Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93, t], rot: FRONT, color: BRONZE }); }
  return named(b, mats, 'wheel');
}
export function buildGear(mats: Mats, fine: boolean) {
  const b = new Builder(fine), r = GEAR.radius;
  b.add('metal', gear(18, r, 0.16), { color: COPPER });
  b.add('metal', lathe([[r * 0.66, 0.16], [r * 0.6, 0.2], [r * 0.2, 0.2], [r * 0.16, 0.3], [0, 0.32]], 14), { rot: FRONT, color: BRASS });
  for (let k = 0; k < 6; k++) { const a = k * 1.047; b.add('metal', lathe([[0.07, 0.2], [0.06, 0.24], [0, 0.25]], 8), { at: [Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, 0], rot: FRONT, color: [0.04, 0.03, 0.02], kind: -1 }); }
  return named(b, mats, 'gear');
}
/** One sliding leaf: open brass lattice, half a sunrise that closes with the other one. `s` = -1 left, 1 right. */
export function buildLeaf(mats: Mats, fine: boolean, s: number) {
  const b = new Builder(fine), w = DOOR.leaf / 2 - 0.015, h = DOOR.height - 0.08, inner = -s * w;
  for (const x of [-1, 1]) b.box('metal', x * (w - 0.035), h / 2 + 0.03, 0, 0.07, h, 0.07, { color: BRASS, b: 0.012, solid: false });
  for (const [y, t] of [[0.09, 0.16], [0.72, 0.06], [h, 0.08]]) b.box('metal', 0, y, 0, w * 2, t, 0.07, { color: BRASS, b: 0.012, solid: false });
  b.box('metal', 0, 0.42, -0.005, w * 2 - 0.14, 0.52, 0.03, { color: COPPER, kind: 0.06, solid: false });
  for (let k = 0; k < 4; k++) bar(b, inner, 0.18, inner + s * (0.2 + k * 0.17), 0.66, 0.025, 0.03, BRASS);
  for (let k = 0; k <= 5; k++) { const a = (k / 5) * 1.5, l = Math.min((w * 2 - 0.05) / Math.max(0.04, Math.sin(a)), (h - 0.8) / Math.max(0.04, Math.cos(a))); bar(b, inner, 0.76, inner + s * Math.sin(a) * l, 0.76 + Math.cos(a) * l, 0, 0.024, k % 2 ? BRONZE : BRASS); }
  for (const r of [0.34, 0.66]) for (let k = 0; k < 4; k++) { const a = k * 0.39, c = a + 0.39; bar(b, inner + s * Math.sin(a) * r, 0.76 + Math.cos(a) * r, inner + s * Math.sin(c) * r, 0.76 + Math.cos(c) * r, 0, 0.022, BRASS); }
  b.add('metal', lathe([[0.02, -0.16], [0.03, 0], [0.02, 0.16]], 6), { at: [inner + s * 0.05, 1.05, 0.07], color: PALE, kind: -0.4 });
  return named(b, mats, 'leaf');
}
export function buildLever(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  b.add('metal', lathe([[0.1, 0.02], [0.04, 0.08], [0.03, 0.7], [0.05, 0.74]], 8), { color: BRASS });
  b.add('metal', lathe([[0.045, 0.72], [0.075, 0.8], [0.07, 0.94], [0, 1.0]], 10), { color: [0.16, 0.05, 0.03], kind: -0.6 });
  b.add('metal', lathe([[0.12, -0.05], [0.12, 0.2], [0.07, 0.24], [0, 0.25]], 12), { rot: FRONT, color: BRONZE });
  const g = named(b, mats, 'lever'); g.userData.anchor = new THREE.Vector3(0, 1.1, 0); return g;
}

/** Two strands on each side and the turn over the wheel. */
export class Cable {
  root = new THREE.Group();
  private runs: THREE.Mesh[] = [];
  constructor(mat: THREE.Material) {
    const strand = (x: number) => { const g = new THREE.CylinderGeometry(0.036, 0.036, 1, 7, 1, true).translate(x, 0.5, 0); return g; };
    const pair = new Builder(false);
    for (const x of [-0.07, 0.07]) pair.add('rope', raw(strand(0).rotateY(0.4), true), { at: [0, 0, x], color: STEEL });
    for (let k = 0; k < 2; k++) this.runs.push(new THREE.Mesh(pair.geometry('rope'), mat));
    const top = new Builder(false), R = WHEEL.radius;
    for (const z of [-0.07, 0.07]) top.add('rope', tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [WHEEL.x - Math.cos(a) * R, WHEEL.y + Math.sin(a) * R, z] as P3; }), 0.036, 28, 7), { color: STEEL });
    this.runs.push(new THREE.Mesh(top.geometry('rope'), mat));
    for (const m of this.runs) { m.castShadow = true; m.frustumCulled = false; this.root.add(m); }
    this.root.name = 'cable';
  }
  /** Hooks of the cabin and of the tank. */
  set(cx: number, cy: number, tx: number, ty: number) {
    [[cx, cy, WHEEL.x - WHEEL.radius], [tx, ty, WHEEL.x + WHEEL.radius]].forEach(([x, y, top], k) => {
      const l = Math.hypot(top - x, WHEEL.y - y), m = this.runs[k];
      m.position.set(x, y, 0); m.scale.set(1, l, 1); m.rotation.z = -Math.atan2(top - x, WHEEL.y - y);
    });
  }
}
export type BrakeLook = 'rusted' | 'worn' | 'tight';
const RUST: RGB = [0.2, 0.062, 0.02];
/** The two lamps of the brake, lit while it has power. They never move: they go in the body of the hotel. */
export function brakeLamps(b: Builder) {
  const at = new THREE.Matrix4().compose(new THREE.Vector3(BRAKE.x, BRAKE.y, BRAKE.z), new THREE.Quaternion(), new THREE.Vector3().setScalar(BRAKE_SIZE));
  for (const s of [-1, 1]) {
    const matrix = at.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 0.86, 0.12, -0.08));
    b.add('glow', lathe([[0.1, 0], [0.13, 0.05], [0.1, 0.13], [0, 0.17]], 10), { matrix, color: [2.6, 0.27, 0.035], kind: LIT.brake });
    b.add('metal', lathe([[0.16, -0.16], [0.18, 0], [0.13, 0.03]], 10), { matrix, color: BRONZE });
  }
  return b;
}
export const BRAKE_SIZE = 1.2;
/** Brake on the cabin's cable. Three dresses, so each state is told apart from afar; the shoes close with `grip`. */
export function buildBrake(mats: Mats, fine: boolean) {
  const root = new THREE.Group(); root.name = 'brake'; root.userData.anchor = new THREE.Vector3(0, 0.6, 0.3);
  const shoes: THREE.Object3D[] = [];
  for (const look of ['rusted', 'worn', 'tight'] as const) {
    const rust = look === 'rusted', c: RGB = rust ? RUST : look === 'worn' ? [0.3, 0.2, 0.09] : BRASS, kind = rust ? -0.3 : look === 'worn' ? 0.16 : -0.35, group = new THREE.Group(); group.name = look;
    for (const s of [-1, 1]) {
      const b = new Builder(fine); // the cable passes at x = 0, z = -BRAKE.z
      b.add('metal', prism([[0.02, -0.42], [0.2, -0.5], [0.42, -0.34], [0.46, 0], [0.42, 0.34], [0.2, 0.5], [0.02, 0.42]].map(([x, y]) => [x * s, y] as const), 0.3), { at: [0, 0, -0.32], color: c, kind });
      b.box('metal', s * 0.05, 0, -0.17, look === 'worn' ? 0.03 : 0.08, 0.76, 0.32, { color: rust ? [0.1, 0.04, 0.02] : look === 'worn' ? [0.03, 0.025, 0.02] : [0.5, 0.2, 0.09], kind: -0.5, solid: false }); // lining
      for (const y of [-0.26, 0, 0.26]) b.add('metal', lathe([[0.075, 0], [0.075, 0.05], [0.04, 0.07], [0, 0.07]], 6), { at: [s * 0.27, y, -0.02], rot: FRONT, color: look === 'tight' ? COPPER : c, kind });
      b.box('metal', s * 0.74, 0.12, -0.17, 0.66, 0.12, 0.14, { color: c, kind, solid: false }); // arm
      if (rust) for (let k = 0; k < 5; k++) b.add('metal', lathe([[0.03 + 0.012 * k, 0], [0, -0.16 - 0.09 * ((k * 7) % 4)]], 5), { at: [s * (0.1 + 0.16 * k), -0.38 + 0.12 * (k % 3), 0], color: [0.075, 0.13, 0.05], kind: -1 }); // weed
      const g = assemble(b, mats); g.userData.side = s; group.add(g); shoes.push(g);
    }
    if (look === 'tight') { const b = new Builder(fine); for (const y of [-0.3, 0.3]) { b.add('metal', lathe([[0.045, -0.62], [0.045, 0.62]], 8), { at: [0, y, 0.08], rot: [0, 0, Math.PI / 2], color: BRASS, kind: -0.4 }); for (const s of [-1, 1]) b.add('metal', lathe([[0.1, 0], [0.1, 0.1], [0.05, 0.14], [0, 0.14]], 6), { at: [s * 0.52, y, 0.08], rot: [0, 0, -s * Math.PI / 2], color: BRASS, kind: -0.4 }); } group.add(assemble(b, mats)); }
    root.add(group);
  }
  return Object.assign(root, { show(look: BrakeLook) { root.children.forEach((g) => { g.visible = g.name === look; }); }, grip(g: number) { for (const s of shoes) s.position.x = s.userData.side * (0.03 + 0.13 * (1 - g)); } });
}
/** What jams the lift: turns of cable thrown off the wheel and a fallen beam across the gear. */
export function buildTangle(mats: Mats, fine: boolean) {
  const b = new Builder(fine), seg = fine ? 90 : 46, loop: P3[] = [];
  for (let i = 0; i <= 34; i++) { const t = i / 34, a = t * 24; loop.push([0.1 + Math.cos(a) * (0.42 + 0.22 * Math.sin(t * 9)) + 0.25 * t, 10.0 - t * 1.25 + Math.sin(a * 1.3) * 0.3, 0.28 + Math.sin(a) * 0.3]); }
  b.add('rope', tube(loop, 0.045, seg, 6), { color: STEEL });
  b.add('rope', tube([[0.5, 11.2, 0.3], [0.1, 10.9, 0.5], [-0.5, 10.1, 0.55], [-0.2, 9.0, 0.45], [-0.75, 8.1, 0.4], [-0.5, 7.6, 0.45]], 0.045, 30, 6), { color: STEEL });
  b.box('metal', -0.15, 10.35, 0.62, 2.9, 0.2, 0.14, { rot: [0, 0, -0.5], color: RUST, kind: -0.1, solid: false });
  b.box('metal', -0.15, 10.35, 0.7, 2.9, 0.05, 0.14, { rot: [0, 0, -0.5], color: [0.13, 0.05, 0.02], kind: -0.1, solid: false });
  return named(b, mats, 'tangle');
}
/** Cases that drift when the lobby is flooded and lie on the floor when it is not. */
export function buildCase(mats: Mats, fine: boolean, w: number, color: RGB) {
  const b = new Builder(fine), h = 0.3, d = w * 0.64;
  b.box('stone', 0, h / 2, 0, w, h, d, { color, kind: 0.5, b: 0.05, solid: false });
  for (const s of [-1, 1]) { b.box('metal', s * w * 0.3, h / 2, 0, 0.06, h + 0.03, d + 0.03, { color: BRONZE, b: 0.01, solid: false }); for (const q of [-1, 1]) b.box('metal', s * (w / 2 - 0.05), h / 2, q * (d / 2 - 0.05), 0.13, h + 0.02, 0.13, { color: BRASS, b: 0.02, solid: false }); }
  b.add('metal', tube([[-0.12, h * 0.6, d / 2], [-0.1, h * 0.75, d / 2 + 0.07], [0.1, h * 0.75, d / 2 + 0.07], [0.12, h * 0.6, d / 2]], 0.018, 8, 5), { color: TIMBER });
  b.box('stone', 0, h + 0.004, 0, w * 0.28, 0.01, d * 0.4, { color: [0.3, 0.26, 0.17], kind: KIND.cast, b: 0, solid: false });
  return named(b, mats, 'case');
}
