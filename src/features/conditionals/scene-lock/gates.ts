/* The two gates, made to be read at a glance from across the hall: an enamel leaf with a pale lit edge in a dark
   frame, tubes of light on both sides of the way through (amber to the city, sea green to the sea) and a big lamp on
   the rim. Shut, they are a shield; open, a hole with something behind it. */
import * as THREE from 'three';
import { Builder, lathe, type RGB, type Raw } from '../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, rivets, type P3 } from '../scene/kit';
import { KIND } from '../scene/materials';
import { assemble, type Mats } from '../scene/props';
import { plate, slice, strip, turned } from '../vault/solids';
import { CHAMBER, GATE, atGate, facing, type Side } from '../physics/lock/layout';
import { LIT } from './layout';

const UP: P3 = [Math.PI / 2, 0, 0], TAU = Math.PI * 2, W = GATE.width / 2;
const CREAM: RGB = [0.86, 0.74, 0.47];
/** Lamp of each gate on the rim of the tower. */
export const PILOT: Record<Side, P3> = { inner: [-2.72, CHAMBER.top + 0.34, 2.46], outer: [2.72, CHAMBER.top + 0.34, 2.46] };
export const PILOT_R = 0.3;
/** Puts a piece in the frame of a gate: local X along the opening, Y up, Z towards the axis of the tower. */
export const gateFrame = (side: Side, y = 0) => new THREE.Matrix4().makeRotationY(facing(side)).setPosition(...atGate(side, 0, y, 0));

/** Leaf that goes up and down. Origin: middle of its foot. */
export function buildLeaf(mats: Mats, fine: boolean, side: Side) {
  const b = new Builder(fine), w = W + 0.12, h = GATE.height + 0.2, sea = side === 'outer', lit = sea ? LIT.outer : LIT.inner;
  const body: RGB = sea ? [0.075, 0.30, 0.235] : [0.44, 0.235, 0.075], edge: RGB = sea ? [0.62, 0.40, 0.17] : BRASS;
  b.box('stone', 0, h / 2, -0.02, w * 2, h, 0.3, { color: body, kind: KIND.paint, b: 0.04 });
  for (const y of [0.13, h - 0.13]) b.box('metal', 0, y, 0.17, w * 2, 0.26, 0.16, { color: edge, kind: -0.15, b: 0.04, solid: false });
  for (const s of [-1, 1]) { b.box('metal', s * (w - 0.13), h / 2, 0.17, 0.26, h, 0.16, { color: edge, kind: -0.15, b: 0.04, solid: false }); rivets(b, [s * (w - 0.13), 0.3, 0.26], [s * (w - 0.13), h - 0.3, 0.26], fine ? 13 : 6, UP, CREAM); }
  rivets(b, [-w + 0.4, 0.13, 0.26], [w - 0.4, 0.13, 0.26], fine ? 10 : 5, UP, CREAM); rivets(b, [-w + 0.4, h - 0.13, 0.26], [w - 0.4, h - 0.13, 0.26], fine ? 10 : 5, UP, CREAM);
  for (const y of [h * 0.3, h * 0.7]) b.box('metal', 0, y, -0.2, w * 2, 0.2, 0.12, { color: edge, kind: 0.12, b: 0.03, solid: false });
  // line of pale enamel that catches the light all the way round, and along the foot, where it leaves the floor
  const line: RGB = sea ? [0.30, 0.62, 0.46] : [0.95, 0.62, 0.22], i = w - 0.33;
  for (const s of [-1, 1]) b.box('glow', s * i, h / 2, 0.145, 0.07, h - 0.62, 0.03, { color: line, kind: lit, b: 0, solid: false });
  for (const y of [0.33, h - 0.33]) b.box('glow', 0, y, 0.145, i * 2 + 0.07, 0.07, 0.03, { color: line, kind: lit, b: 0, solid: false });
  if (sea) { // the boss and stays of a bulkhead
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.add('metal', strip([sx * 0.4, h / 2 + sy * 0.4], [sx * (i - 0.1), h / 2 + sy * (h / 2 - 0.48)], 0.2, 0.16), { at: [0, 0, 0.11], color: edge, kind: -0.1 });
    b.add('metal', turned([[0.74, 0.1], [0.74, 0.26], [0.6, 0.34], [0.4, 0.34], [0.34, 0.46], [0, 0.5]], fine ? 30 : 14, 0.02), { at: [0, h / 2, 0], color: COPPER, kind: -0.2 });
    b.add('metal', turned([[0.56, 0.33], [0.56, 0.4], [0.44, 0.4], [0.44, 0.33]], fine ? 30 : 14, 0.01), { at: [0, h / 2, 0], color: CREAM, kind: -0.3 });
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.add('metal', lathe([[0.06, 0], [0.05, 0.045], [0, 0.06]], 7), { at: [Math.cos(a) * 0.67, h / 2 + Math.sin(a) * 0.67, 0.3], rot: UP, color: CREAM, kind: -0.3 }); }
  } else { // a sunrise: this way is home
    const y = h * 0.33;
    for (let k = 0; k < 9; k++) { const a = ((k + 0.5) / 9) * Math.PI; b.add('metal', plate(slice(0.52, 1.12 + (k % 2 ? 0 : 0.5), a - 0.11, a + 0.11, 2), 0.1, 0.02), { at: [0, y, 0.12], color: k % 2 ? COPPER : BRASS, kind: -0.2 }); }
    b.add('metal', turned([[0.42, 0.1], [0.42, 0.24], [0.28, 0.32], [0, 0.36]], fine ? 26 : 13, 0.02), { at: [0, y, 0], color: CREAM, kind: -0.3 });
    b.box('metal', 0, y - 0.04, 0.18, i * 2 - 0.15, 0.13, 0.14, { color: BRASS, kind: -0.15, b: 0.03, solid: false });
    for (let k = -3; k <= 3; k++) b.box('metal', k * 0.33, y * 0.62, 0.15, 0.1, y * 0.42, 0.08, { color: k % 2 ? BRASS : COPPER, kind: -0.1, b: 0.02, solid: false });
  }
  b.box('metal', 0, -0.02, 0, w * 2, 0.07, 0.36, { color: [0.015, 0.014, 0.013], kind: -1, b: 0.02, solid: false }); // rubber seal
  for (const s of [-1, 1]) b.box('metal', s * 1.05, h + 0.14, 0, 0.18, 0.34, 0.2, { color: BRASS, b: 0.03, solid: false });
  const g = assemble(b, mats); g.name = side; g.userData.anchor = new THREE.Vector3(0, h / 2, 0.3); return g;
}
/** Posts, head and guides of the counterweights over each gate; the dark frame with its tubes of light. */
export function gateTower(b: Builder, side: Side, fine: boolean) {
  const M = gateFrame(side), T = new THREE.Matrix4(), sea = side === 'outer', color = sea ? BRONZE : BRASS, n = fine ? 12 : 8, NIGHT: RGB = [0.02, 0.022, 0.02];
  const put = (name: string, g: Raw, x: number, y: number, z: number, c: RGB, kind = 0) => b.add(name, g, { matrix: new THREE.Matrix4().copy(M).multiply(T.makeTranslation(x, y, z)), color: c, kind });
  const box = (x: number, y: number, z: number, a: number, h: number, d: number, c: RGB, kind = 0, name = 'metal') => put(name, plate([[-a / 2, -h / 2], [a / 2, -h / 2], [a / 2, h / 2], [-a / 2, h / 2]], d, 0.02), x, y, z - d / 2, c, kind);
  for (const s of [-1, 1]) {
    box(s * (W + 0.2), GATE.head / 2, 0, 0.26, GATE.head, 0.62, BRONZE, 0.1); box(s * (W + 0.2), GATE.head / 2, 0.33, 0.1, GATE.head, 0.08, color); // guides
    box(s * (W + 0.62), 7.9, -0.1, 0.06, 2.6, 0.4, IRON);
    put('metal', turned([[0.3, 0], [0.3, 0.3], [0.2, 0.42], [0, 0.42]], n, 0.02), s * 1.05, GATE.head, 0.05, color);
  }
  box(0, GATE.head, 0, W * 2 + 1.5, 0.3, 0.5, BRONZE, 0.08); box(0, GATE.head + 0.22, 0, W * 2 + 1.1, 0.12, 0.4, color);
  const mid = GATE.sill + GATE.height / 2, top = GATE.sill + GATE.height, tube: RGB = sea ? [0.34, 2.1, 1.55] : [3.6, 1.55, 0.36];
  for (const s of [-1, 1]) {
    box(s * (W + 0.03), mid, 0.42, 0.34, GATE.height + 0.3, 0.5, NIGHT, -0.6); // dark reveal: whatever is beyond it stands out
    box(s * (W + 0.18), mid, 0.56, 0.1, GATE.height + 0.3, 0.44, color, -0.1);
    put('glow', lathe([[0, -GATE.height / 2 + 0.25], [0.055, -GATE.height / 2 + 0.3], [0.055, GATE.height / 2 - 0.3], [0, GATE.height / 2 - 0.25]], fine ? 9 : 6), s * (W - 0.01), mid, 0.74, tube, sea ? LIT.outer : LIT.inner);
    for (const y of [-1, 0, 1]) box(s * (W - 0.01), mid + y * (GATE.height / 2 - 0.3), 0.74, 0.2, 0.1, 0.18, BRASS, -0.1);
  }
  box(0, top + 0.1, 0.42, W * 2 + 0.5, 0.3, 0.5, NIGHT, -0.6); box(0, top + 0.28, 0.56, W * 2 + 0.6, 0.1, 0.5, color, -0.1);
  box(0, GATE.sill - 0.08, 0.3, W * 2 + 0.3, 0.14, 1.1, color, -0.05);
  // cup of the big lamp on the rim
  const [px, py, pz] = PILOT[side];
  b.add('metal', lathe([[0.06, -0.44], [0.16, -0.38], [0.3, -0.22], [0.37, -0.1], [0.33, -0.06], [0.2, -0.16]], fine ? 18 : 10), { at: [px, py, pz], color: BRASS, kind: -0.1 });
  for (let k = 0; k < 3; k++) b.add('metal', lathe([[0.345, -0.016], [0.36, 0], [0.345, 0.016]], fine ? 20 : 10), { at: [px, py, pz], rot: [0, (k * Math.PI) / 3, Math.PI / 2], color: BRONZE });
}
