/* The machines of the lobby that do not move: generator, board with its three circuits, pump, winch, foot of the
   lever and the round door that holds the sea. Each circuit is a lit tube you can follow from the board to what it feeds. */
import * as THREE from 'three';
import { type Builder, lathe, prism, raw, tube, type RGB } from '../scene/builder';
import { KIND } from '../scene/materials';
import { AMBER, BRASS, BRONZE, COPPER, DARK, GREEN, IRON, PAINT, PALE, STONE, fan, gauge, gear, pipe, rivets, valve, vial, type P3 } from '../scene/kit';
import { BRAKE, LEVER, PLANT, SHAFT } from '../physics/lift/layout';
import { CIRCUIT, LIT, WALL } from './layout';

const FRONT: P3 = [Math.PI / 2, 0, 0], SIDE: P3 = [0, 0, Math.PI / 2];
const disc = (r: number, n: number) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r] as const);

/** The symbol on each switch: a drop, a shoe over a wheel, a sun. Flat brass over the lit glass. */
function symbol(b: Builder, kind: 'pump' | 'brake' | 'light', x: number, y: number, z: number, r: number) {
  const put = (g: ReturnType<typeof prism>, dx = 0, dy = 0, rz = 0) => b.add('metal', g, { at: [x + dx, y + dy, z], rot: [0, 0, rz], color: [0.05, 0.035, 0.02], kind: -1 });
  if (kind === 'pump') put(prism([[0, r * 0.66], [r * 0.2, r * 0.22], [r * 0.38, -r * 0.12], [r * 0.34, -r * 0.42], [0, -r * 0.6], [-r * 0.34, -r * 0.42], [-r * 0.38, -r * 0.12], [-r * 0.2, r * 0.22]], 0.03));
  else if (kind === 'brake') { put(prism(disc(r * 0.34, 14), 0.03)); for (const s of [-1, 1]) put(prism([[-0.07 * r, -r * 0.5], [0.07 * r, -r * 0.5], [0.12 * r, 0], [0.07 * r, r * 0.5], [-0.07 * r, r * 0.5]], 0.03), s * r * 0.56); }
  else { put(prism(disc(r * 0.24, 12), 0.03)); for (let k = 0; k < 8; k++) put(prism([[-0.05 * r, r * 0.36], [0.05 * r, r * 0.36], [0.05 * r, r * 0.68], [-0.05 * r, r * 0.68]], 0.03), 0, 0, k * 0.7854); }
}
/** Glass tube with light inside, clipped to the wall. */
function neon(b: Builder, pts: P3[], color: RGB, group: number, r = 0.045) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const A = new THREE.Vector3(...pts[i]), B = new THREE.Vector3(...pts[i + 1]).sub(A), l = B.length(), M = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.normalize())).setPosition(A);
    b.add('glow', lathe([[r, 0], [r, l]], 6), { matrix: M, color, kind: group });
    for (let d = 0.02; d < l; d += 1.3) b.add('metal', lathe([[r, d], [r * 2, d], [r * 2, d + 0.09], [r, d + 0.09]], 6), { matrix: M, color: BRASS });
  }
}
export type Part = 'generator' | 'panel' | 'pump' | 'sea' | 'winch' | 'lever';
/** One machine at a time, so the same piece can be built again alone for its outline. */
export const PARTS: Record<Part, (b: Builder, fine: boolean, n: number) => void> = {
  // ---- generator: a copper drum with cooling rings, a flywheel and a boiler behind
  generator(b, _fine, n) {
    const [x, , z] = PLANT.generator;
    b.box('stone', x, 0.16, z, 2.2, 0.32, 1.7, { color: STONE, b: 0.05 });
    b.add('metal', lathe([[0, -0.85], [0.5, -0.85], [0.62, -0.78], [0.62, 0.78], [0.5, 0.85], [0, 0.85]], n), { at: [x, 1.02, z], rot: SIDE, color: COPPER, kind: 0.08 });
    for (let k = -3; k <= 3; k++) b.add('metal', lathe([[0.6, -0.05], [0.7, -0.04], [0.7, 0.04], [0.6, 0.05]], n), { at: [x + k * 0.2, 1.02, z], rot: SIDE, color: k % 3 ? BRONZE : BRASS });
    b.add('metal', lathe([[0, -1.02], [0.2, -1.02], [0.24, -0.86], [0.24, 0.86], [0.2, 1.0], [0, 1.0]], 10), { at: [x, 1.02, z], rot: SIDE, color: BRASS });
    b.add('metal', gear(18, 0.72, 0.14), { at: [x - 0.98, 1.02, z], rot: [0, Math.PI / 2, 0], color: BRONZE });
    for (const s of [-0.6, 0.6]) b.box('metal', x + s, 0.5, z, 0.24, 0.4, 1.25, { color: IRON });
    b.add('metal', lathe([[0.34, 0], [0.36, 1.1], [0.3, 1.3], [0.12, 1.42], [0.12, 2.1]], n), { at: [x - 0.5, 1.5, z - 0.85], color: COPPER, kind: 0.16 });
    gauge(b, x + 0.3, 1.85, z + 0.15, 0.25, -0.5); gauge(b, x - 0.3, 1.85, z + 0.15, 0.25, 0.9);
    vial(b, x - 1.15, 1.5, z - 0.6, 1.5, 0.17, AMBER); vial(b, x - 1.6, 1.5, z - 0.6, 1.1, 0.17, GREEN);
    b.box('metal', x - 1.37, 1.2, z - 0.6, 0.95, 0.5, 0.5, { color: COPPER, kind: 0.1, b: 0.05 }); b.box('stone', x - 1.37, 0.5, z - 0.6, 1.0, 1.0, 0.6, { color: DARK, kind: KIND.marble });
    pipe(b, [[x - 0.5, 3.5, z - 0.85], [x - 0.5, 4.3, z - 0.85], [x - 0.5, 4.3, WALL + 0.5]], 0.11);
  },
  // ---- board: three big lights, one per circuit
  panel(b, fine, n) {
    const [x, y, z] = PLANT.panel, w = 2.3, h = 2.1, cy = y + 0.45;
    b.box('stone', x, cy, z - 0.14, w, h, 0.26, { color: DARK, kind: KIND.marble, b: 0.05 });
    b.box('metal', x, cy - h / 2 - 0.05, z - 0.1, w + 0.24, 0.13, 0.4, { color: BRASS, solid: false }); b.box('metal', x, cy + h / 2 + 0.05, z - 0.1, w + 0.24, 0.13, 0.4, { color: BRASS, solid: false });
    for (const s of [-1, 1]) { b.box('metal', x + s * (w / 2 + 0.05), cy, z - 0.1, 0.13, h, 0.36, { color: BRASS, solid: false }); b.box('metal', x + s * 0.9, 0.28, z - 0.14, 0.16, 0.56, 0.2, { color: BRONZE, solid: false }); }
    fan(b, x, cy + h / 2 + 0.12, z - 0.1, 0, 0.5, 9);
    if (fine) rivets(b, [x - w / 2, cy + h / 2 + 0.05, z + 0.1], [x + w / 2, cy + h / 2 + 0.05, z + 0.1], 12, FRONT, BRONZE);
    (['pump', 'brake', 'light'] as const).forEach((k, i) => {
      const px = x + (i - 1) * 0.72, py = cy + 0.42, r = 0.31;
      b.add('metal', lathe([[r * 0.9, 0], [r * 1.18, 0.02], [r * 1.2, 0.1], [r, 0.13], [r * 0.95, 0.08]], n), { at: [px, py, z], rot: FRONT, color: BRASS });
      b.add('glow', lathe([[r * 0.97, 0.06], [0, 0.085]], n), { at: [px, py, z], rot: FRONT, color: CIRCUIT[k].map((v) => v * 0.85) as unknown as RGB, kind: LIT[k] });
      symbol(b, k, px, py, z + 0.085, r);
      b.box('metal', px, cy - 0.3, z + 0.02, 0.3, 0.62, 0.05, { color: BRONZE, solid: false }); // knife switch
      b.box('metal', px, cy - 0.3, z + 0.1, 0.07, 0.5, 0.05, { color: BRASS, solid: false }); b.add('metal', lathe([[0.05, 0], [0.07, 0.06], [0.05, 0.13], [0, 0.15]], 8), { at: [px, cy - 0.06, z + 0.12], color: [0.05, 0.03, 0.02], kind: -1 });
      b.box('glow', px, cy - 0.72, z + 0.02, 0.44, 0.09, 0.05, { color: CIRCUIT[k], kind: LIT[k], b: 0, solid: false });
    });
    const top = cy + h / 2 + 0.1, wall = WALL + 0.4, gx = SHAFT.x0 - 0.3;
    neon(b, [[x - 0.72, top, z - 0.1], [x - 0.72, 4.15, z - 0.1], [x - 0.72, 4.15, wall], [4.55, 4.15, wall], [4.55, 4.15, -1.0], [4.55, 2.1, -1.0]], CIRCUIT.pump, LIT.pump);
    neon(b, [[x, top, z - 0.1], [x, 4.4, z - 0.1], [x, 4.4, wall], [gx, 4.4, wall], [gx, 4.4, -1.75], [gx, BRAKE.y + 0.35, -1.75], [gx, BRAKE.y + 0.35, 0.35], [BRAKE.x - 0.55, BRAKE.y + 0.35, 0.35]], CIRCUIT.brake, LIT.brake);
    neon(b, [[x + 0.72, top, z - 0.1], [x + 0.72, 4.65, z - 0.1], [x + 0.72, 4.65, wall], [-6.9, 4.65, wall], [-6.9, 4.1, wall + 0.2]], CIRCUIT.light, LIT.light); neon(b, [[x + 0.72, 4.65, wall], [gx - 0.16, 4.65, wall], [gx - 0.16, 4.65, 1.75], [-1.3, 4.65, 1.75], [-1.3, 3.0, 1.75]], CIRCUIT.light, LIT.light);
  },
  // ---- pump: cast body with a glass column that bubbles when it runs
  pump(b, _fine, n) {
    const [x, , z] = PLANT.pump;
    b.box('stone', x, 0.14, z, 1.5, 0.28, 1.4, { color: STONE });
    b.add('metal', lathe([[0.55, 0], [0.6, 0.1], [0.5, 0.2], [0.46, 0.75], [0.56, 0.84], [0.56, 0.94], [0.2, 1.0], [0, 1.0]], n), { at: [x, 0.28, z], color: COPPER, kind: 0.1 });
    b.add('metal', gear(12, 0.34, 0.1), { at: [x, 0.78, z + 0.5], color: BRASS }); valve(b, x, 0.78, z + 0.72, 0.25);
    b.add('glow', lathe([[0.19, 0], [0.19, 0.95]], 12), { at: [x, 1.32, z], color: [0.06, 1.4, 0.55], kind: LIT.pump });
    for (const q of [1.24, 2.22]) b.add('metal', lathe([[0, 0], [0.27, 0], [0.27, 0.12], [0.2, 0.17], [0, 0.17]], 12), { at: [x, q, z], color: BRASS });
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.4; b.box('metal', x + Math.cos(a) * 0.23, 1.8, z + Math.sin(a) * 0.23, 0.035, 1.0, 0.035, { color: BRONZE, b: 0, solid: false }); }
    gauge(b, x - 0.5, 1.5, z + 0.25, 0.19, 0.5);
    pipe(b, [[x, 2.35, z], [x, 2.9, z], [x, 2.9, WALL + 0.55], [x - 0.3, 5.3, WALL + 0.55]], 0.13); // to the tank upstairs
    pipe(b, [[x + 0.45, 0.6, z], [x + 1.15, 0.6, z], [x + 1.15, 0.6, 0.85], [x + 1.15, 0.05, 0.95]], 0.14); // to the outlet of the floor
    pipe(b, [[x - 0.3, 6, WALL + 0.55], [x - 0.3, 9.4, WALL + 0.55], [2.9, 9.4, WALL + 0.55], [2.9, 9.4, -1.0], [2.5, 9.1, -0.6]], 0.11, 0.14);
  },
  // ---- bulkhead: the sea is behind this door
  sea(b, fine) {
    const [x, y, z] = PLANT.sea, back = WALL, d = z - 0.15 - back;
    b.box('stone', x + 0.15, 2.1, back + d / 2, 3.3, 4.2, d, { color: PAINT, kind: KIND.paint, b: 0.06 });
    b.box('stone', x + 0.15, 4.28, back + d / 2, 3.6, 0.22, d + 0.2, { color: PALE, solid: false });
    b.add('metal', lathe([[1.28, 0], [1.52, 0], [1.56, 0.08], [1.56, 0.2], [1.44, 0.28], [1.28, 0.28]], fine ? 36 : 16), { at: [x, y, z - 0.16], rot: FRONT, color: BRONZE, kind: 0.14 });
    b.add('metal', lathe([[1.3, 0.05], [1.26, 0.16], [0.95, 0.24], [0.9, 0.19], [0.55, 0.3], [0.3, 0.3], [0.26, 0.44], [0, 0.46]], fine ? 36 : 16), { at: [x, y, z - 0.1], rot: FRONT, color: COPPER, kind: 0.1 });
    for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832; b.add('metal', lathe([[0.075, 0], [0.065, 0.05], [0, 0.07]], 6), { at: [x + Math.cos(a) * 1.42, y + Math.sin(a) * 1.42, z + 0.1], rot: FRONT, color: BRASS }); }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832 + 0.2; b.box('metal', x + Math.cos(a) * 0.78, y + Math.sin(a) * 0.78, z + 0.13, 0.5, 0.11, 0.08, { rot: [0, 0, a], color: k % 2 ? BRASS : BRONZE, solid: false }); }
    valve(b, x, y, z + 0.52, 0.52);
    b.add('metal', raw(new THREE.TorusGeometry(1.06, 0.045, 6, fine ? 32 : 16)), { at: [x, y, z + 0.1], color: BRASS });
    for (const s of [-1, 1]) for (const q of [-0.55, 0.55]) b.box('metal', x + s * 1.6, y + q, z + 0.02, 0.3, 0.26, 0.24, { color: BRASS, kind: 0.1, solid: false });
    b.add('stone', prism([[-0.9, 0], [0.9, 0], [0.6, 0.5], [-0.6, 0.5]], 0.5), { at: [x, 0, z - 0.1], color: STONE });
    gauge(b, x + 1.38, 3.7, z - 0.12, 0.22, 1.3); gauge(b, x - 1.1, 3.75, z - 0.12, 0.2, -0.6);
  },
  // ---- hand winch: its drum and the line that goes up to the cabin's cable
  winch(b, _fine, n) {
    const [x, y, z] = PLANT.winch;
    for (const s of [-1, 1]) b.add('metal', prism([[-0.34, 0], [0.34, 0], [0.13, y + 0.16], [-0.13, y + 0.16]], 0.09), { at: [x + s * 0.34 - 0.045, 0, z], rot: [0, Math.PI / 2, 0], color: PAINT, kind: 0.1 });
    b.box('metal', x, 0.05, z, 1.0, 0.1, 0.8, { color: BRONZE, solid: false });
    b.add('metal', lathe([[0.3, -0.3], [0.3, -0.24], [0.17, -0.22], [0.17, 0.22], [0.3, 0.24], [0.3, 0.3]], n), { at: [x, y, z], rot: SIDE, color: BRASS });
    for (let k = -4; k <= 4; k++) b.add('metal', raw(new THREE.TorusGeometry(0.19, 0.024, 5, 14)), { at: [x + k * 0.046, y, z], rot: [0, Math.PI / 2, 0], color: [0.2, 0.18, 0.15] });
    b.add('metal', gear(14, 0.33, 0.06), { at: [x + 0.38, y, z], rot: [0, Math.PI / 2, 0], color: COPPER });
    b.add('metal', tube([[x + 0.44, y, z], [x + 0.62, y, z], [x + 0.64, y + 0.2, z + 0.02], [x + 0.64, y + 0.42, z + 0.05], [x + 0.9, y + 0.44, z + 0.05]], 0.035, 14, 6), { color: BRASS });
    b.add('metal', lathe([[0.05, 0], [0.065, 0.1], [0.05, 0.24], [0, 0.25]], 8), { at: [x + 0.96, y + 0.44, z + 0.05], rot: SIDE, color: [0.14, 0.05, 0.03], kind: -0.5 });
    b.add('metal', tube([[x - 0.1, y + 0.18, z], [x - 0.35, 4, z - 0.05], [SHAFT.x1 + 0.02, 5.5, z - 0.2]], 0.02, 10, 5), { color: [0.2, 0.18, 0.15] });
  },
  // ---- foot of the watchman's lever
  lever(b, fine) {
    const { x, y, z } = LEVER;
    b.add('metal', lathe([[0.3, 0], [0.32, 0.08], [0.2, 0.16], [0.13, 0.28], [0.12, y - 0.3], [0.2, y - 0.2]], fine ? 12 : 7), { at: [x, 0, z], color: PAINT, kind: 0.08 });
    b.box('metal', x, y - 0.06, z, 0.52, 0.3, 0.34, { color: BRASS, b: 0.05 });
    const q = Array.from({ length: 9 }, (_, i) => { const a = -0.75 + (i / 8) * 1.5; return [Math.sin(a) * 0.5, Math.cos(a) * 0.5] as const; });
    b.add('metal', prism([...q, ...q.map(([a, c]) => [a * 0.82, c * 0.82] as const).reverse()], 0.05), { at: [x, y - 0.02, z + 0.1], color: BRONZE });
    b.add('glow', lathe([[0.06, 0], [0.05, 0.05], [0, 0.07]], 8), { at: [x - 0.17, y - 0.06, z + 0.17], rot: FRONT, color: GREEN, kind: LIT.dial });
  },
};
export const buildPart = (b: Builder, part: Part, fine: boolean) => PARTS[part](b, fine, fine ? 20 : 10);
export const buildPlant = (b: Builder, fine: boolean) => (Object.keys(PARTS) as Part[]).forEach((k) => buildPart(b, k, fine));
