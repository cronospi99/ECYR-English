/* The four booths of the witnesses. Each one is a small room: panelled walls, a bench with a high buttoned back, gathered
   curtains, its own lamp, a mouthpiece that feeds the horn outside, an earpiece on its hook and a shelf with water.
   All four are the same, so the room says nothing about who is in them. */
import * as THREE from 'three';
import { bevelBox, lathe, raw, sheet, tube, type Builder, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, PALE, fan, gauge, rivets, type P3 } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { plate, strip, turned, type P2 } from '../../../vault/solids';
import { BOOTH, BOOTH_LAMP, LIT } from './layout';
import { BLACK, COGNAC, DRAPE, FACE, GOLD, GREEN, PAPER, TAU, WALNUT, dome, drape, fluted, horn, plain, stain, tufted } from './shapes';

const { w: W, sill, top, front, back } = BOOTH, HW = W / 2, CUT = 0.42;
/** Outline of the opening, moved outwards by `o`, from the left foot over the arch to the right one. */
const arch = (o: number): P2[] => { const k = o * 0.414; return [[-HW - o, sill], [-HW - o, top - CUT + k], [-HW + CUT - k, top + o], [HW - CUT + k, top + o], [HW + o, top - CUT + k], [HW + o, sill]]; };
const band = (a: number, c: number): P2[] => [...arch(c), ...arch(a).reverse()];
const WOOD: RGB = [0.30, 0.15, 0.068], EDGE: RGB = [0.5, 0.33, 0.145];

/** Everything behind the glass. */
function room(b: Builder, x: number, i: number, fine: boolean) {
  const n = fine ? 16 : 9, d = front - back, mid = (front + back) / 2, bz = back + 0.08;
  for (const s of [-1, 1]) { // side walls, with a raised panel over the dado
    b.box('wood', x + s * (HW + 0.05), 1.9, mid, 0.08, 3.5, d, { color: WOOD, b: 0 });
    for (const [z, l] of [[-3.3, 0.5], [-4.0, 0.66]]) b.box('wood', x + s * HW, 2.36, z, 0.05, 1.3, l, { color: [0.24, 0.115, 0.052], b: 0.022, solid: false });
    b.box('metal', x + s * (HW - 0.01), 1.6, mid, 0.05, 0.04, d, { color: BRASS, b: 0.01, solid: false });
  }
  b.box('wood', x, 1.9, back + 0.02, W, 3.4, 0.08, { color: WOOD, b: 0 }); b.box('wood', x, 0.3, mid, W, 0.1, d, { color: [0.12, 0.06, 0.03], b: 0, solid: false }); b.box('wood', x, top + 0.4, mid, W + 0.1, 0.06, d, { color: WOOD, b: 0, solid: false });
  // cornice with a cove of light behind it
  b.box('wood', x, 3.14, bz + 0.1, W, 0.1, 0.2, { color: WALNUT, b: 0.02, solid: false }); b.box('metal', x, 3.075, bz + 0.17, W, 0.025, 0.06, { color: BRASS, b: 0.008, solid: false }); b.box('glow', x, 3.24, bz + 0.05, W - 0.5, 0.045, 0.05, { color: [0.62, 0.30, 0.10], kind: LIT.booth[i], b: 0, solid: false });
  // bench: seat, high buttoned back, arms with a scroll
  const t = tufted(1.2, 1.56, fine), lean: P3 = [-0.05, 0, 0], ty = 1.28, tz = bz + 0.09; b.add('rope', t.g, { at: [x, ty, tz], rot: lean, color: COGNAC, kind: 0.42 }); stain(b, 'rope', t.g, t.shade);
  if (fine) for (const [u, v] of t.buttons) b.add('metal', dome(0.021, 0.014, 5), { at: [x + u, ty + v, tz - v * 0.05 + 0.012], rot: FACE, color: BRASS, kind: -0.15 });
  b.add('wood', plate([[-0.68, 0], [-0.68, 1.62], [-0.5, 1.74], [-0.2, 1.74], [-0.14, 1.8], [0.14, 1.8], [0.2, 1.74], [0.5, 1.74], [0.68, 1.62], [0.68, 0], [0.6, 0], [0.6, 1.56], [-0.6, 1.56], [-0.6, 0]], 0.13, 0.025), { at: [x, ty, tz - 0.05], rot: lean, color: WALNUT });
  fan(b, x, ty + 1.68, tz - 0.01, 0, 0.13, 5); b.add('rope', plain(bevelBox(1.24, 0.16, 0.5, 0.05)), { at: [x, 1.0, tz + 0.27], color: COGNAC, kind: 0.42 });
  for (const s of [-1, 1]) { b.box('wood', x + s * 0.66, 1.42, tz + 0.28, 0.1, 0.07, 0.5, { color: WALNUT, b: 0.03, solid: false }); b.add('metal', turned([[0.062, 0], [0.062, 0.02], [0.035, 0.035], [0, 0.035]], n, 0.006), { at: [x + s * 0.66, 1.41, tz + 0.52], color: BRASS }); }
  // curtains gathered on both sides, under a rod with rings
  for (const s of [-1, 1] as const) {
    const cz = -4.02; b.add('rope', drape(2.0, 0.46, 0.13, 0.27, 1.16, -s as 1 | -1, fine), { at: [x + s * (HW - 0.02), 3.02, cz], color: DRAPE, kind: 0.8 });
    b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.012, 5, n)), { at: [x + s * (HW - 0.1), 1.87, cz + 0.02], rot: [Math.PI / 2 + 0.2, 0, 0], color: BRASS }); if (fine) for (let k = 0; k < 4; k++) b.add('metal', raw(new THREE.TorusGeometry(0.03, 0.007, 4, 8)), { at: [x + s * (HW - 0.06 - k * 0.12), 3.03, cz], rot: [0, 0.5, 0], color: BRASS });
  }
  b.add('metal', lathe([[0.014, -HW], [0.014, HW]], 6), { at: [x, 3.05, -4.02], rot: [0, 0, Math.PI / 2], color: BRASS });
  // the lamp over the glass: a cap of brass on a shade of milk glass
  const ly = BOOTH_LAMP.y, lz = BOOTH_LAMP.z; b.add('glow', lathe([[0, -0.085], [0.12, -0.075], [0.175, -0.05], [0.18, -0.03], [0.13, 0.03], [0.05, 0.065]], n), { at: [x, ly, lz], color: [2.1, 1.12, 0.46], kind: LIT.booth[i] });
  b.add('metal', lathe([[0.184, -0.045], [0.19, -0.03], [0.184, -0.018]], n), { at: [x, ly, lz], color: BRASS }); b.add('metal', lathe([[0.075, 0.05], [0.06, 0.09], [0.02, 0.12], [0.016, 0.42]], n), { at: [x, ly, lz], color: BRASS });
  // the ledge inside: mouthpiece on its swan neck, and a carafe under its glass
  const ey = sill + 0.07, mx = x + 0.56; b.add('metal', lathe([[0.1, 0], [0.1, 0.02], [0.05, 0.045], [0.02, 0.06]], n), { at: [mx, ey, -3.08], color: BRASS }); b.add('metal', tube([[mx, ey + 0.04, -3.08], [mx + 0.015, ey + 0.3, -3.09], [mx - 0.03, ey + 0.46, -3.13], [mx - 0.11, ey + 0.5, -3.2]], 0.014, fine ? 14 : 7, 6), { color: BRASS });
  { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12, -2.55, 0)).setPosition(mx - 0.09, ey + 0.5, -3.18); b.add('metal', turned([[0.035, -0.05], [0.05, -0.02], [0.05, 0.03], [0.095, 0.1], [0.1, 0.115], [0.085, 0.115], [0.02, 0.03], [0, 0.03]], n, 0.004), { matrix: M, color: GOLD }); }
  b.add('rope', plain(lathe([[0, 0], [0.085, 0.004], [0.095, 0.05], [0.07, 0.13], [0.034, 0.19], [0.036, 0.25], [0, 0.25]], n)), { at: [x - 0.83, ey, -3.1], color: [0.045, 0.085, 0.072], kind: 0.1 }); b.add('rope', plain(lathe([[0.046, 0.21], [0.05, 0.31], [0, 0.312]], n)), { at: [x - 0.83, ey, -3.1], color: [0.075, 0.12, 0.10], kind: 0.1 }); b.add('metal', lathe([[0.12, 0], [0.125, 0.014], [0, 0.014]], n), { at: [x - 0.83, ey - 0.004, -3.1], color: BRASS });
  // earpiece on a hook of the left wall, with its cord
  const hx = x + HW - 0.09; b.box('wood', hx + 0.05, 2.18, -3.3, 0.04, 0.34, 0.16, { color: WALNUT, b: 0.012, solid: false }); b.add('metal', tube([[hx + 0.03, 2.2, -3.3], [hx - 0.03, 2.19, -3.27], [hx - 0.05, 2.24, -3.25]], 0.009, 6, 5), { color: BRASS });
  b.add('rope', plain(lathe([[0, -0.17], [0.026, -0.17], [0.024, 0], [0.055, 0.045], [0.058, 0.07], [0, 0.072]], n)), { at: [hx - 0.04, 2.13, -3.26], rot: [0.12, 0, 0.16], color: BLACK, kind: 0.25 });
  b.add('rope', plain(tube([[hx - 0.065, 1.96, -3.27], [hx - 0.05, 1.7, -3.2], [hx + 0.0, 1.5, -3.2], [hx + 0.04, 1.78, -3.3], [hx + 0.05, 2.02, -3.32]], 0.008, fine ? 18 : 8, 4)), { color: [0.05, 0.035, 0.02], kind: 0.8 });
}
/** What is seen from outside: the frame of the glass, the counter with its horn, the sockets for the cords and the sign of the lamp. */
function face(b: Builder, x: number, fine: boolean) {
  const n = fine ? 28 : 14, z = front;
  b.add('stone', plate([[-1.18, sill - 0.1], [-1.18, 3.64], [1.18, 3.64], [1.18, sill - 0.1], ...arch(0.09).reverse()], 0.05, 0.012), { at: [x, 0, z - 0.035], color: GREEN, kind: KIND.marble });
  for (const [a, c, h, col, k] of [[-0.02, 0.022, 0.15, GOLD, -0.2], [0.02, 0.068, 0.085, EDGE, 0.02], [0.066, 0.084, 0.13, GOLD, -0.15], [0.084, 0.142, 0.065, BRONZE, 0.06]] as const) b.add('metal', plate(band(a, c), h, 0.011), { at: [x, 0, z], color: col, kind: k });
  if (fine) { for (const s of [-1, 1]) rivets(b, [x + s * (HW + 0.113), sill + 0.16, z + 0.062], [x + s * (HW + 0.113), top - CUT - 0.05, z + 0.062], 9, FACE, BRASS); rivets(b, [x - HW + CUT + 0.1, top + 0.113, z + 0.062], [x + HW - CUT - 0.1, top + 0.113, z + 0.062], 6, FACE, BRASS); }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.add('metal', strip([s * 1.1, 3.58], [s * (1.1 - Math.cos(0.32 + k * 0.465) * (k === 1 ? 0.25 : 0.34)), 3.58 - Math.sin(0.32 + k * 0.465) * (k === 1 ? 0.25 : 0.34)], 0.03, 0.03, 0.008), { at: [x, 0, z + 0.012], color: k === 1 ? GOLD : BRONZE }); // a small sun in each corner
  // counter
  b.box('stone', x, sill / 2 + 0.02, z - 0.1, W + 0.12, sill - 0.04, 0.34, { color: GREEN, kind: KIND.marble, b: 0.03 }); b.box('wood', x, sill + 0.03, z - 0.02, W + 0.06, 0.08, 0.62, { color: WALNUT, b: 0.03 });
  b.box('metal', x, sill - 0.04, z + 0.12, W + 0.1, 0.05, 0.09, { color: BRASS, b: 0.02, solid: false }); for (const s of [-1, 1]) b.box('metal', x + s * (HW + 0.0), 0.68, z + 0.085, 0.04, 0.78, 0.04, { color: BRONZE, b: 0.012, solid: false }); b.box('metal', x, 0.2, z + 0.1, W + 0.1, 0.24, 0.07, { color: BRONZE, b: 0.02, solid: false }); b.box('metal', x, 0.34, z + 0.1, W + 0.1, 0.03, 0.09, { color: BRASS, b: 0.01, solid: false });
  // the horn, on a flange with bolts
  const hy = BOOTH.hornY, hz = z + 0.09; b.add('metal', turned([[0.35, 0], [0.35, 0.03], [0.3, 0.05], [0.1, 0.05]], n, 0.01), { at: [x, hy, hz], color: BRONZE }); if (fine) for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; b.add('metal', dome(0.018, 0.016, 6), { at: [x + Math.cos(a) * 0.322, hy + Math.sin(a) * 0.322, hz + 0.036], rot: FACE, color: BRASS }); }
  b.add('metal', turned([[0.11, 0.04], [0.075, 0.1], [0.07, 0.2], [0.095, 0.27], [0.16, 0.34], [0.28, 0.4]], n, 0.006), { at: [x, hy, hz], color: BRONZE }); b.add('metal', horn(0.305, 0.44, 8, fine), { at: [x, hy, hz], color: GOLD, kind: -0.12 });
  b.add('metal', turned([[0.062, 0.135], [0, 0.14]], 12, 0), { at: [x, hy, hz], color: BLACK, kind: -2 }); b.add('metal', raw(new THREE.TorusGeometry(0.305, 0.012, 6, n)), { at: [x, hy, hz + 0.418], color: BRASS, kind: -0.2 });
  for (const s of [-1, 1]) { // sockets, each with a card in its holder
    b.add('metal', turned([[0.105, 0], [0.105, 0.025], [0.075, 0.05], [0.05, 0.05], [0.045, 0.02], [0, 0.02]], fine ? 18 : 10, 0.006), { at: [x + s * 0.66, hy + 0.1, hz - 0.01], color: BRASS }); b.add('metal', turned([[0.042, 0.021], [0, 0.021]], 10, 0), { at: [x + s * 0.66, hy + 0.1, hz - 0.01], color: BLACK, kind: -2 });
    b.add('metal', plate([[-0.15, -0.05], [0.15, -0.05], [0.15, 0.05], [-0.15, 0.05]], 0.022, 0.006, [[[-0.125, -0.03], [0.125, -0.03], [0.125, 0.03], [-0.125, 0.03]]]), { at: [x + s * 0.66, hy - 0.14, hz - 0.01], color: BRONZE }); b.add('rope', plain(sheet(3, -0.125, 0.125, -0.03, 0.03, 0.006, 9)), { at: [x + s * 0.66, hy - 0.14, hz - 0.01], color: PAPER, kind: 0.9 });
  }
  // sign of the lamp: stepped plate, cup and a sunrise
  b.add('metal', plate([[-0.6, 3.64], [0.6, 3.64], [0.6, 3.7], [0.44, 3.7], [0.36, 3.8], [0.24, 3.8], [0.24, 4.1], [-0.24, 4.1], [-0.24, 3.8], [-0.36, 3.8], [-0.44, 3.7], [-0.6, 3.7]], 0.1, 0.016), { at: [x, 0, z - 0.04], color: BRONZE });
  for (let k = -4; k <= 4; k++) { const a = k * 0.34, far = k & 1 ? 0.36 : 0.44; b.add('metal', strip([Math.sin(a) * 0.25, Math.cos(a) * 0.25], [Math.sin(a) * far, Math.cos(a) * far], k & 1 ? 0.03 : 0.05, k & 1 ? 0.05 : 0.075, 0.012), { at: [x, BOOTH.lampY, z + 0.0], color: k & 1 ? BRONZE : GOLD }); }
  b.add('metal', turned([[0.245, 0], [0.245, 0.06], [0.21, 0.1], [0.185, 0.1], [0.165, 0.05]], n, 0.01), { at: [x, BOOTH.lampY, z + 0.1], color: GOLD, kind: -0.15 }); b.add('metal', raw(new THREE.TorusGeometry(0.2, 0.011, 5, n)), { at: [x, BOOTH.lampY, z + 0.202], color: BRASS });
  // number of the booth, in a cartouche on the arch
  b.add('metal', plate([[-0.17, -0.07], [0.17, -0.07], [0.21, 0], [0.17, 0.07], [-0.17, 0.07], [-0.21, 0]], 0.05, 0.012), { at: [x, top + 0.07, z + 0.11], color: GOLD, kind: -0.1 });
}
/** The lintel over the four, the posts between them and the step they stand on. */
function front4(b: Builder, fine: boolean) {
  const z = front; b.box('stone', 0, 2.3, -4.72, 9.6, 4.5, 0.1, { color: DARK, b: 0 });
  b.box('stone', 0, 4.43, -3.8, 9.3, 0.36, 1.5, { color: DARK, kind: KIND.marble, b: 0.03 }); b.box('stone', 0, 4.68, -3.74, 9.5, 0.1, 1.66, { color: PALE, b: 0.03, solid: false }); b.box('metal', 0, 4.6, -3.74, 9.4, 0.05, 1.62, { color: GOLD, b: 0.015, solid: false }); b.box('metal', 0, 4.25, -3.76, 9.3, 0.05, 1.56, { color: BRASS, b: 0.015, solid: false });
  for (let k = 0; k < 47; k++) { const q = -4.6 + k * 0.2; if (Math.abs(q) > 1.5) b.box('metal', q, 4.53, -3.02, 0.08, 0.07, 0.07, { color: BRONZE, b: 0, solid: false }); } // dentils, with a place for the name of the room
  for (const x of [-2.36, 0, 2.36]) {
    b.box('stone', x, 2.1, -3.8, 0.24, 4.3, 1.62, { color: DARK, kind: KIND.marble, b: 0.03 }); b.add('metal', fluted(0.085, 0.42, 3.62, 3, fine), { at: [x, 0, -2.93], color: BRONZE, kind: -0.1 });
    b.add('metal', turned([[0.1, -0.05], [0.1, 0.05]], 12, 0), { at: [x, 0.38, -2.9], rot: FACE, color: BRASS }); b.box('metal', x, 0.3, -2.9, 0.26, 0.12, 0.2, { color: GOLD, b: 0.02, solid: false }); b.box('metal', x, 3.66, -2.9, 0.26, 0.09, 0.18, { color: GOLD, b: 0.02, solid: false });
  }
  for (const x of BOOTH.xs) { b.box('stone', x, 3.94, -3.12, 2.2, 0.62, 0.2, { color: GREEN, kind: KIND.marble, b: 0.02 }); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box('metal', x + s * (0.98 - k * 0.07), 3.94, -3.005, 0.022, 0.5 - k * 0.09, 0.035, { color: k & 1 ? BRONZE : BRASS, b: 0.006, solid: false }); }
  for (const x of [-2.36, 2.36]) gauge(b, x, 3.96, z + 0.02, 0.17, x * 0.3);
  // a speaking pipe runs behind the sign of each booth, and up into the wall
  for (const x of [-3.54, 3.54]) { fan(b, x, 4.73, z - 0.3, 0, 0.36, 7); for (const s of [-1, 1]) b.add('metal', lathe([[0.1, 0], [0.1, 0.03], [0.05, 0.06], [0.07, 0.16], [0.11, 0.2], [0.05, 0.26], [0, 0.36]], fine ? 12 : 7), { at: [x + s * 0.72, 4.73, z - 0.3], color: COPPER }); }
  b.box('stone', 0, 0.06, -2.4, 9.9, 0.12, 1.5, { color: PALE, b: 0.03 }); b.box('stone', 0, 0.17, -2.6, 9.6, 0.12, 1.0, { color: PALE, b: 0.03 }); for (const [y, q, l] of [[0.115, -1.645, 9.9], [0.225, -2.095, 9.6]]) b.box('metal', 0, y, q, l, 0.025, 0.03, { color: GOLD, b: 0.006, solid: false });
}
export function buildBooths(b: Builder, fine: boolean) {
  front4(b, fine); BOOTH.xs.forEach((x, i) => { room(b, x, i, fine); face(b, x, fine); });
}
