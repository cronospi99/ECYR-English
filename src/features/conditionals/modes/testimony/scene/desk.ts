/* The desk of the clerk and all that moves on it and around it: typewriter, seal press, pneumatic hatch, capsule, drawer, lamp,
   cords and the shutter of an empty booth. Our own design: no machine of a real maker. */
import * as THREE from 'three';
import { Builder, bevelBox, lathe, prism, raw, tube, type Raw, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, DARK, IRON, gauge, rounded, type P3 } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { assemble, Rope, type Mats } from '../../../scene/props';
import { STRIDE } from '../../../physics/layout';
import { along, plate, slice, strip, turned, type P2 } from '../../../vault/solids';
import { BOOTH, CELL, DESK, LAMP, LIT } from './layout';
import { BLACK, ENAMEL, FACE, GOLD, GREEN, IVORY, MANILA, PAPER, STEEL, WALNUT, bundle, dome, fluted, plain } from './shapes';
import { capsule } from './tubes';

const part = (b: Builder, mats: Mats, name: string) => { const g = assemble(b, mats); g.name = name; return g; };

/** Desk with what never moves on it. */
export function buildDesk(mats: Mats, fine: boolean) {
  const b = new Builder(fine), { x, y, z, w, d } = DESK, f = z + d / 2;
  b.trim = true; // small metal throws no shadow; the body of the desk does
  b.box('stone', x, y / 2 - 0.05, z, w - 0.5, y - 0.18, d - 0.3, { color: GREEN, kind: KIND.marble, b: 0.03 }); b.box('metal', x, 0.07, z, w - 0.36, 0.14, d - 0.16, { color: BRONZE, b: 0.03 }); b.box('wood', x, y - 0.06, z, w, 0.12, d, { color: WALNUT, b: 0.035 }); b.box('metal', x, y - 0.145, z, w - 0.08, 0.05, d - 0.08, { color: GOLD, b: 0.015, solid: false });
  b.add('rope', plain(bevelBox(3.3, 0.014, 0.9, 0)), { at: [x, y + 0.006, z + 0.12], color: [0.018, 0.075, 0.052], kind: 0.95 }); for (const [a, c, l, t] of [[0, 0.575, 3.34, 0.03], [0, -0.335, 3.34, 0.03], [1.66, 0.12, 0.03, 0.94], [-1.66, 0.12, 0.03, 0.94]]) b.box('metal', x + a, y + 0.008, z + c, l, 0.014, t, { color: BRASS, b: 0, solid: false });
  for (const s of [-1, 1]) { b.box('stone', x + s * (w / 2 - 0.22), (y - 0.12) / 2, z, 0.42, y - 0.12, d - 0.14, { color: DARK, kind: KIND.marble, b: 0.05 }); for (const q of [-1, 0, 1]) b.add('metal', fluted(0.05, 0.16, y - 0.22, 1, false), { at: [x + s * (w / 2 - 0.22) + q * 0.13, 0, f - 0.075], color: q ? BRONZE : GOLD }); for (const h of [0.17, y - 0.2]) b.box('metal', x + s * (w / 2 - 0.22), h, f - 0.05, 0.44, 0.05, 0.08, { color: GOLD, b: 0.014, solid: false }); }
  for (let k = -9; k <= 9; k++) b.add('metal', strip([0, 0.17], [Math.sin(k * 0.155) * 2.15, 0.17 + Math.cos(k * 0.155) * 0.56 * (1 - Math.abs(k) * 0.028)], 0.045, 0.03, 0.008), { at: [x, 0, f - 0.155], color: k & 1 ? BRONZE : GOLD }); b.add('metal', plate(slice(0, 0.24, -Math.PI / 2, Math.PI / 2, 14), 0.06, 0.015), { at: [x, 0.17, f - 0.15], color: GOLD });
  const top = y + 0.016; typewriter(b, DESK.type, top, z - 0.05, fine); press(b, DESK.press, top, z - 0.05, fine); hatch(b, DESK.hatch, top, z - 0.1, fine); papers(b, top, z, fine);
  b.shade(1.1, fine ? 11 : 7); return part(b, mats, 'desk');
}
/** Body of the typewriter: enamel cheeks, a stepped deck for the keys, the basket of type bars and the two spools of ribbon. */
function typewriter(b: Builder, tx: number, top: number, tz: number, fine: boolean) {
  const n = fine ? 22 : 11, paint = (g: Raw, at: P3, rot: P3 = [0, 0, 0]) => b.add('rope', plain(g), { at, rot, color: ENAMEL, kind: 0.24 });
  paint(bevelBox(1.1, 0.07, 1.06, 0.03), [tx, top + 0.055, tz + 0.07]); b.box('metal', tx, top + 0.093, tz + 0.07, 1.08, 0.012, 1.04, { color: BRASS, b: 0.004, solid: false }); for (const s of [-1, 1]) for (const q of [-0.36, 0.5]) b.add('metal', lathe([[0.05, 0], [0.045, 0.03]], 8), { at: [tx + s * 0.46, top - 0.005, tz + q], color: BLACK, kind: -1 });
  const side: P2[] = [[0.58, 0.07], [0.58, 0.13], [0.52, 0.17], [0.34, 0.2], [0.18, 0.28], [0.08, 0.38], [-0.02, 0.43], [-0.38, 0.43], [-0.42, 0.38], [-0.42, 0.07]]; // (towards the clerk, up)
  for (const s of [-1, 1]) { const x = tx + s * 0.52 + 0.03; paint(prism(side, 0.06), [x, top, tz], [0, -Math.PI / 2, 0]); const inset = side.map(([p, q]) => [0.08 + (p - 0.08) * 0.8, 0.245 + (q - 0.245) * 0.74] as const); b.add('metal', prism(inset, 0.006), { at: [s > 0 ? x + 0.006 : x - 0.06, top, tz], rot: [0, -Math.PI / 2, 0], color: BRONZE }); }
  paint(bevelBox(0.98, 0.02, 0.48, 0.006), [tx, top + 0.145, tz + 0.345], [0.48, 0, 0]); paint(bevelBox(0.98, 0.2, 0.3, 0.05), [tx, top + 0.2, tz - 0.25]); paint(bevelBox(0.9, 0.1, 0.26, 0.04), [tx, top + 0.34, tz - 0.25]);
  // the basket: bars of steel that lie in a fan, over a dark well, with a segment of brass
  const M = new THREE.Matrix4().makeRotationX(-0.95).setPosition(tx, top + 0.19, tz + 0.085), well = slice(0.05, 0.34, -1.45, 1.45, fine ? 18 : 9); b.add('rope', plain(plate(well, 0.012, 0.002)), { matrix: M, color: BLACK, kind: 0.8 });
  const bars = fine ? 28 : 12; for (let k = 0; k < bars; k++) { const a = (k / (bars - 1) - 0.5) * 2.6, r = 0.3; b.add('rope', plain(strip([Math.sin(a) * 0.1, Math.cos(a) * 0.1], [Math.sin(a) * r, Math.cos(a) * r], 0.011, 0.022, 0.003)), { matrix: M, color: [0.19, 0.18, 0.155], kind: 0.45 }); if (fine) b.add('rope', plain(strip([Math.sin(a) * 0.085, Math.cos(a) * 0.085], [Math.sin(a) * 0.108, Math.cos(a) * 0.108], 0.016, 0.034, 0.004)), { matrix: M, color: [0.30, 0.18, 0.07], kind: 0.4 }); }
  b.add('rope', plain(plate(slice(0.295, 0.34, -1.45, 1.45, fine ? 18 : 9), 0.036, 0.008)), { matrix: M, color: [0.34, 0.20, 0.075], kind: 0.35 });
  for (const s of [-1, 1]) { // spools, with the ribbon that goes to the middle
    b.add('metal', along('y', turned([[0.105, 0], [0.105, 0.014], [0.07, 0.014], [0.07, 0.05], [0.105, 0.05], [0.105, 0.064], [0.03, 0.07], [0.02, 0.095], [0, 0.095]], n, 0.003)), { at: [tx + s * 0.33, top + 0.385, tz - 0.22], color: GOLD, kind: -0.1 }); if (fine) for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.4; b.add('metal', lathe([[0.02, 0], [0, 0.003]], 8), { at: [tx + s * 0.33 + Math.cos(a) * 0.064, top + 0.452, tz - 0.22 + Math.sin(a) * 0.064], color: BLACK, kind: -1 }); }
    b.add('rope', plain(bevelBox(0.25, 0.028, 0.004, 0)), { at: [tx + s * 0.17, top + 0.43, tz - 0.155], rot: [0, s * 0.28, 0], color: [0.02, 0.012, 0.01], kind: 0.9 });
  }
  b.box('metal', tx, top + 0.42, tz - 0.13, 0.05, 0.08, 0.012, { color: STEEL, kind: -0.5, b: 0, solid: false });
  for (const e of [0, 0.11]) b.add('metal', along('x', turned([[0.014, -0.66], [0.014, 0.66], [0, 0.66]], 8, 0)), { at: [tx, top + 0.45, tz - 0.3 + e], color: BRASS }); for (const s of [-1, 1]) b.box('metal', tx + s * 0.64, top + 0.44, tz - 0.245, 0.02, 0.05, 0.16, { color: BRONZE, b: 0.005, solid: false });
  b.add('metal', plate([[-0.2, -0.022], [0.2, -0.022], [0.23, 0], [0.2, 0.022], [-0.2, 0.022], [-0.23, 0]], 0.01, 0.004), { at: [tx, top + 0.3, tz - 0.1], color: GOLD }); // plate of the maker, without a name
}
/** What does not move of the seal press: a cast foot, the anvil, two ground guides and the crown with its bronze nut. */
function press(b: Builder, px: number, top: number, pz: number, fine: boolean) {
  const n = fine ? 24 : 12, crown = 0.86; b.add('rope', plain(bevelBox(0.96, 0.09, 0.76, 0.03)), { at: [px, top + 0.055, pz], color: ENAMEL, kind: 0.26 }); b.box('metal', px, top + 0.104, pz, 0.9, 0.014, 0.7, { color: GOLD, b: 0.005, solid: false }); b.add('rope', plain(bevelBox(0.78, 0.05, 0.58, 0.02)), { at: [px, top + 0.13, pz], color: ENAMEL, kind: 0.26 }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.add('metal', lathe([[0.035, 0], [0.035, 0.016], [0.02, 0.03], [0, 0.032]], 6), { at: [px + s * 0.43, top + 0.1, pz + q * 0.33], color: BRASS });
  b.add('metal', lathe([[0.25, 0], [0.25, 0.03], [0.2, 0.05], [0.19, 0.1], [0.215, 0.115], [0.215, 0.135], [0, 0.135]], n), { at: [px, top + 0.155, pz + 0.05], color: GOLD, kind: -0.1 }); b.add('metal', lathe([[0.16, 0], [0.155, 0.012], [0, 0.012]], n), { at: [px, top + 0.29, pz + 0.05], color: STEEL, kind: -0.5 });
  for (const s of [-1, 1]) { const x = px + s * 0.33; b.add('metal', lathe([[0.036, 0.14], [0.036, crown + 0.02]], n), { at: [x, top, pz], color: STEEL, kind: -0.6 }); for (const [a, r] of [[0.15, 0.075], [crown - 0.05, 0.06]]) b.add('metal', lathe([[r, a], [r, a + 0.03], [r * 0.72, a + 0.055], [0.036, a + 0.06]], n), { at: [x, top, pz], color: GOLD }); b.add('metal', lathe([[0.055, 0], [0.055, 0.03], [0.03, 0.045], [0, 0.07]], fine ? 12 : 6), { at: [x, top + crown + 0.13, pz], color: BRASS }); }
  const c: P2[] = [[-0.46, 0], [-0.24, 0], [-0.14, 0.05], [0.14, 0.05], [0.24, 0], [0.46, 0], [0.46, 0.1], [0.38, 0.14], [0.24, 0.16], [0.16, 0.24], [-0.16, 0.24], [-0.24, 0.16], [-0.38, 0.14], [-0.46, 0.1]]; b.add('rope', plain(plate(c, 0.24, 0.022)), { at: [px, top + crown, pz - 0.12], color: ENAMEL, kind: 0.26 }); b.add('metal', plate(c.map(([u, v]) => [u * 0.9, 0.12 + (v - 0.12) * 0.72] as const), 0.012, 0.004, [c.map(([u, v]) => [u * 0.84, 0.12 + (v - 0.12) * 0.56] as const)]), { at: [px, top + crown, pz + 0.118], color: GOLD });
  for (let k = -3; k <= 3; k++) b.add('metal', strip([Math.sin(k * 0.36) * 0.035, 0.085 + Math.cos(k * 0.36) * 0.02], [Math.sin(k * 0.36) * 0.12, 0.085 + Math.cos(k * 0.36) * 0.1], 0.02, 0.014, 0.004), { at: [px, top + crown, pz + 0.12], color: k & 1 ? BRONZE : GOLD });
  b.add('metal', lathe([[0.1, 0.2], [0.1, 0.27], [0.085, 0.29], [0.052, 0.29]], fine ? 6 : 6), { at: [px, top + crown, pz], color: COPPER, kind: -0.05 });
}
/** Mouth of the tubes on the desk, with a pane and a dial. */
function hatch(b: Builder, hx: number, top: number, hz: number, fine: boolean) {
  const n = fine ? 26 : 14; b.add('metal', lathe([[0.3, 0], [0.3, 0.04], [0.25, 0.07], [0.22, 0.1]], n), { at: [hx, top, hz], color: GOLD }); b.add('rope', plain(lathe([[0.21, 0.09], [0.21, 0.3]], n)), { at: [hx, top, hz], color: ENAMEL, kind: 0.22 }); b.add('metal', lathe([[0.21, 0.28], [0.25, 0.32], [0.255, 0.37], [0.225, 0.395], [0.165, 0.38], [0.15, 0.3], [0.145, 0.1]], n), { at: [hx, top, hz], color: GOLD, kind: -0.12 });
  b.add('metal', lathe([[0, 0.2], [0.15, 0.2]], n), { at: [hx, top, hz], rot: [0, 0, 0], color: BLACK, kind: -2 });
  b.add('metal', plate([[-0.1, -0.06], [0.1, -0.06], [0.1, 0.06], [-0.1, 0.06]], 0.03, 0.008, [[[-0.07, -0.035], [0.07, -0.035], [0.07, 0.035], [-0.07, 0.035]]]), { at: [hx, top + 0.19, hz + 0.195], color: GOLD }); b.box('glow', hx, top + 0.19, hz + 0.208, 0.14, 0.07, 0.01, { color: [2.4, 1.15, 0.36], kind: LIT.desk, b: 0, solid: false });
  gauge(b, hx + 0.4, top + 0.2, hz + 0.1, 0.1, -0.6); b.add('metal', lathe([[0.1, 0], [0.1, 0.02], [0.03, 0.05], [0.025, 0.12]], fine ? 14 : 8), { at: [hx + 0.4, top, hz + 0.1], color: BRONZE });
}
/** What a clerk keeps at hand: a banker's lamp, trays, tied papers, ink, stamps, a bell and the plates to come. */
function papers(b: Builder, top: number, z: number, fine: boolean) {
  const n = fine ? 20 : 10, rod = (pts: readonly P3[], r: number) => b.add('metal', tube(pts, r, fine ? 12 : 6, 6), { color: BRASS });
  { const x = -1.5, q = z - 0.36; b.add('metal', lathe([[0.15, 0], [0.15, 0.02], [0.12, 0.04], [0.04, 0.06], [0.028, 0.1], [0.018, 0.14], [0.018, 0.42], [0.03, 0.44], [0.026, 0.47], [0, 0.49]], n), { at: [x, top, q], color: GOLD }); rod([[x, top + 0.4, q], [x, top + 0.47, q + 0.04], [x, top + 0.48, q + 0.1]], 0.011);
    b.add('glow', along('x', turned([[0.1, -0.24], [0.1, 0.24]], fine ? 12 : 7, 0, -0.35, Math.PI + 0.35)), { at: [x, top + 0.38, q + 0.08], color: [0.010, 0.105, 0.046], kind: LIT.desk }); for (const s of [-1, 1]) b.add('metal', along('x', turned([[0.108, -0.014], [0.108, 0.014], [0.02, 0.02], [0, 0.02]], n, 0.004, -0.35, Math.PI + 0.35)), { at: [x + s * 0.245 - (s < 0 ? 0.012 : 0), top + 0.38, q + 0.08], color: BRASS }); b.add('glow', along('x', turned([[0.03, -0.2], [0.03, 0.2]], 8, 0)), { at: [x, top + 0.35, q + 0.085], color: [4.2, 2.4, 0.95], kind: LIT.desk }); rod([[x + 0.12, top + 0.34, q + 0.12], [x + 0.122, top + 0.26, q + 0.125], [x + 0.12, top + 0.2, q + 0.12]], 0.004); }
  bundle(b, [-1.5, top, z + 0.3], 0.22, 0.44, 0.13, 0.32, 2); bundle(b, [-1.47, top + 0.145, z + 0.28], -0.1, 0.4, 0.1, 0.3, 6);
  b.add('metal', lathe([[0.095, 0], [0.1, 0.014], [0.09, 0.03], [0.082, 0.065], [0.045, 0.09], [0.013, 0.1], [0.018, 0.125], [0, 0.13]], n), { at: [-0.92, top, z + 0.42], color: GOLD, kind: -0.2 });
  // ink: a tray, two wells of glass and the pen
  b.box('wood', -0.95, top + 0.014, z - 0.3, 0.38, 0.028, 0.22, { color: WALNUT, b: 0.01, solid: false }); for (const s of [-1, 1]) { b.add('rope', plain(lathe([[0.05, 0], [0.056, 0.01], [0.05, 0.05], [0.03, 0.06]], n)), { at: [-0.95 + s * 0.1, top + 0.026, z - 0.33], color: [0.05, 0.075, 0.07], kind: 0.1 }); b.add('metal', lathe([[0.036, 0.055], [0.04, 0.065], [0.03, 0.085], [0.008, 0.095], [0, 0.1]], n), { at: [-0.95 + s * 0.1, top + 0.026, z - 0.33], color: GOLD }); } b.add('rope', plain(lathe([[0.002, -0.14], [0.006, -0.1], [0.008, 0.02], [0.004, 0.15], [0, 0.155]], 6)), { at: [-0.95, top + 0.04, z - 0.23], rot: [0, 0.1, Math.PI / 2], color: [0.16, 0.05, 0.03], kind: 0.3 });
  // trays of walnut, one over the other
  const tx = 1.28, tq = z - 0.34; for (const [k, h] of [[0, 0.02], [1, 0.15]]) { b.box('wood', tx, top + h, tq, 0.56, 0.02, 0.4, { color: [0.3, 0.155, 0.07], b: 0.006, solid: false }); for (const s of [-1, 1]) b.box('wood', tx + s * 0.272, top + h + 0.03, tq, 0.018, 0.06, 0.4, { color: [0.34, 0.18, 0.08], b: 0.005, solid: false }); b.box('wood', tx, top + h + 0.03, tq - 0.19, 0.54, 0.06, 0.018, { color: [0.34, 0.18, 0.08], b: 0, solid: false }); for (let q = 0; q < (fine ? 4 : 2); q++) b.add('rope', plain(bevelBox(0.44, 0.009, 0.31, 0)), { at: [tx + q * 0.006 * (k ? -1 : 1), top + h + 0.016 + q * 0.01, tq + 0.01], rot: [0, (q - 1.5) * 0.035 * (k ? 1 : -1), 0], color: q & 1 ? [0.5, 0.44, 0.31] : IVORY, kind: 0.9 }); } for (const s of [-1, 1]) for (const e of [-1, 1]) b.add('metal', lathe([[0.01, 0.02], [0.01, 0.15]], 5), { at: [tx + s * 0.26, top, tq + e * 0.18], color: BRASS });
  for (let k = 0; k < 5; k++) b.box('metal', 1.28 + (k % 2) * 0.014, top + 0.012 + k * 0.014, z + 0.24, 0.42, 0.009, 0.3, { rot: [0, 0.1 - k * 0.05, 0], color: COPPER, kind: -0.15, b: 0, solid: false }); // plates to come
  // rack of stamps
  const sx = 0.86, sz = z - 0.3; b.add('metal', lathe([[0.1, 0], [0.1, 0.014], [0.03, 0.03], [0.012, 0.05], [0.012, 0.25], [0.022, 0.265], [0, 0.29]], n), { at: [sx, top, sz], color: GOLD }); b.add('metal', raw(new THREE.TorusGeometry(0.085, 0.007, 5, n)), { at: [sx, top + 0.19, sz], rot: FACE, color: BRASS });
  for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.6; b.add('wood', lathe([[0.03, 0.045], [0.014, 0.07], [0.012, 0.13], [0.024, 0.17], [0.024, 0.2], [0, 0.215]], fine ? 10 : 6), { at: [sx + Math.cos(a) * 0.085, top + 0.02, sz + Math.sin(a) * 0.085], color: k & 1 ? [0.4, 0.2, 0.09] : [0.16, 0.07, 0.035] }); b.add('metal', lathe([[0.034, 0.02], [0.034, 0.05], [0, 0.05]], fine ? 10 : 6), { at: [sx + Math.cos(a) * 0.085, top + 0.02, sz + Math.sin(a) * 0.085], color: BRASS }); }
}
/** Keys of the typewriter, in two halves that go down by turns. */
export function buildKeys(mats: Mats, fine: boolean, half: 0 | 1) {
  const b = new Builder(fine), n = fine ? 12 : 7, cap = lathe([[0.029, 0.012], [0.02, 0.0155], [0, 0.0145]], n), ring = lathe([[0.03, 0], [0.037, 0.002], [0.037, 0.014], [0.029, 0.016]], n), stem = lathe([[0.008, -0.07], [0.008, 0]], 5);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) if ((k + r) % 2 === half) { const p: P3 = [-0.4 + k * 0.083 + r * 0.02, 0.125 + r * 0.046, 0.5 - r * 0.088], red = (k * 5 + r * 3) % 11 === 0; b.add('metal', cap, { at: p, rot: [0.12, 0, 0], color: red ? [0.25, 0.05, 0.03] : IVORY, kind: -1 }); b.add('metal', ring, { at: p, rot: [0.12, 0, 0], color: GOLD, kind: -0.15 }); b.add('metal', stem, { at: p, color: STEEL, kind: -0.5 }); }
  if (half) b.box('metal', 0, 0.112, 0.585, 0.56, 0.02, 0.045, { color: BLACK, kind: -1, b: 0.008, solid: false }); return part(b, mats, `keys-${half}`);
}
/** Carriage: roller with its knobs, the rest for the plate, the scale, the bail with two small rollers and the lever of the line. */
export function buildCarriage(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 18 : 10; b.add('metal', along('x', turned([[0.066, -0.5], [0.066, 0.5], [0, 0.5]], n, 0.01)), { color: BLACK, kind: -0.3 });
  for (const s of [-1, 1]) { b.add('metal', along('x', turned([[0.02, 0], [0.02, 0.05], [0.07, 0.055], [0.078, 0.07], [0.078, 0.11], [0.05, 0.125], [0, 0.125]], n, 0.006)), { at: [s > 0 ? 0.5 : -0.625, 0, 0], color: s > 0 ? GOLD : GOLD }); b.add('rope', plain(prism([[-0.1, -0.08], [0.1, -0.08], [0.1, 0.03], [0.04, 0.09], [-0.05, 0.09], [-0.1, 0.04]], 0.03)), { at: [s * 0.49 + 0.015, 0, 0], rot: [0, -Math.PI / 2, 0], color: ENAMEL, kind: 0.24 }); }
  b.add('rope', plain(bevelBox(0.84, 0.2, 0.012, 0.004)), { at: [0, 0.09, -0.115], rot: [-0.3, 0, 0], color: ENAMEL, kind: 0.24 }); b.box('metal', 0, 0.187, -0.145, 0.84, 0.014, 0.018, { color: GOLD, b: 0.004, solid: false });
  b.box('metal', 0, -0.06, -0.06, 1.02, 0.045, 0.07, { color: BRONZE, b: 0.015, solid: false }); b.box('metal', 0, 0.018, 0.082, 0.92, 0.026, 0.006, { color: STEEL, kind: -0.5, b: 0, solid: false }); if (fine) for (let k = -14; k <= 14; k++) b.box('metal', k * 0.031, 0.02, 0.087, 0.003, k % 7 ? 0.011 : 0.022, 0.002, { color: BLACK, kind: -1, b: 0, solid: false });
  b.add('metal', along('x', turned([[0.008, -0.44], [0.008, 0.44], [0, 0.44]], 6, 0)), { at: [0, 0.07, 0.055], color: BRASS }); for (const s of [-1, 1]) { b.add('metal', along('x', turned([[0.018, -0.03], [0.018, 0.03], [0, 0.03]], 10, 0.004)), { at: [s * 0.24, 0.068, 0.055], color: BLACK, kind: -1 }); b.box('metal', s * 0.44, 0.04, 0.04, 0.012, 0.075, 0.014, { color: BRASS, b: 0, solid: false }); }
  b.add('metal', tube([[-0.5, 0.03, 0.06], [-0.58, 0.05, 0.1], [-0.66, 0.1, 0.13], [-0.71, 0.13, 0.13]], 0.011, fine ? 10 : 5, 6), { color: STEEL, kind: -0.5 }); b.add('metal', dome(0.024, 0.02, fine ? 10 : 6), { at: [-0.71, 0.13, 0.13], rot: [1.2, 0, 0], color: GOLD }); return part(b, mats, 'carriage');
}
export function buildPlate(mats: Mats) {
  const s = new THREE.Shape(), b = new Builder(true); rounded(s, 0.29, 0.21, 0.04); b.add('metal', raw(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: false })), { at: [0, 0.21, 0], color: COPPER, kind: -0.3 });
  for (let k = 0; k < 4; k++) b.box('metal', k === 3 ? -0.08 : 0, 0.33 - k * 0.065, 0.01, k === 3 ? 0.26 : 0.43, 0.018, 0.004, { color: [0.16, 0.06, 0.03], b: 0, solid: false }); b.box('metal', 0, 0.39, 0.01, 0.2, 0.012, 0.004, { color: BRASS, b: 0, solid: false }); return part(b, mats, 'plate');
}
/** What goes down in the press: the screw with its thread, the crosshead on its bushings and the die. Its origin is at rest. */
export function buildRam(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 18 : 10, thread: P2[] = [], turns = fine ? 15 : 7, h = 0.66 / turns; for (let k = 0; k < turns; k++) thread.push([0.04, 0.14 + k * h], [0.05, 0.14 + (k + 0.35) * h], [0.05, 0.14 + (k + 0.6) * h], [0.04, 0.14 + (k + 0.95) * h]);
  b.add('metal', lathe([...thread, [0.04, 0.82], [0, 0.82]], n), { color: STEEL, kind: -0.4 }); b.add('rope', plain(bevelBox(0.8, 0.085, 0.15, 0.025)), { at: [0, 0.1, 0], color: ENAMEL, kind: 0.26 }); b.box('metal', 0, 0.1, 0.077, 0.46, 0.03, 0.008, { color: GOLD, b: 0, solid: false });
  for (const s of [-1, 1]) b.add('metal', lathe([[0.04, 0.03], [0.066, 0.035], [0.066, 0.165], [0.04, 0.17]], n), { at: [s * 0.33, 0, 0], color: GOLD, kind: -0.1 });
  b.add('metal', lathe([[0, -0.1], [0.15, -0.1], [0.155, -0.07], [0.11, -0.05], [0.075, 0.0], [0.07, 0.06], [0.1, 0.075], [0, 0.075]], n), { at: [0, 0, 0.05], color: GOLD, kind: -0.15 }); return part(b, mats, 'ram');
}
/** Hand wheel that turns the screw: a heavy rim with two weights, curved spokes and a grip that stands up. */
export function buildPressWheel(mats: Mats, fine: boolean) {
  const b = new Builder(fine), R = 0.31, rim = raw(new THREE.TorusGeometry(R, 0.026, fine ? 8 : 5, fine ? 36 : 18)); b.add('metal', rim, { rot: FACE, color: GOLD, kind: -0.15 });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832; b.add('metal', tube([[0.04, 0.01, 0], [0.14, 0.03, 0.045], [0.24, 0.018, 0.04], [R, 0, 0]], 0.017, fine ? 8 : 4, fine ? 6 : 4), { rot: [0, a, 0], color: BRONZE }); }
  for (const s of [-1, 1]) b.add('metal', lathe([[0, -0.06], [0.04, -0.052], [0.062, -0.02], [0.062, 0.02], [0.04, 0.052], [0, 0.06]], fine ? 14 : 8), { at: [s * (R + 0.02), 0, 0], color: IRON, kind: -0.1 });
  b.add('wood', lathe([[0.016, 0.02], [0.03, 0.05], [0.032, 0.11], [0.018, 0.155], [0, 0.16]], fine ? 12 : 7), { at: [0, 0, R], color: [0.3, 0.14, 0.06] }); b.add('metal', lathe([[0.075, -0.045], [0.075, 0.035], [0.05, 0.05], [0.045, 0.075], [0, 0.09]], fine ? 16 : 9), { color: COPPER }); return part(b, mats, 'press-wheel');
}
export function buildCapsule(mats: Mats, fine: boolean) { const b = new Builder(fine); capsule(b, new THREE.Matrix4(), fine); return part(b, mats, 'capsule'); }
/** A drawer with its box and cards: it stands in front of the one of the wall and slides out. */
export function buildDrawer(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = CELL.w - 0.05, h = CELL.h - 0.05, L = 0.95;
  b.add('wood', plate([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.1, 0.022), { at: [0, 0, -0.04], color: [0.27, 0.15, 0.072] }); for (const s of [-1, 1]) b.box('wood', s * (w / 2 - 0.05), -0.03, -L / 2, 0.035, h - 0.1, L, { color: WALNUT, b: 0, solid: false }); b.box('wood', 0, -h / 2 + 0.05, -L / 2, w - 0.1, 0.03, L, { color: WALNUT, b: 0, solid: false });
  for (let k = 0; k < 9; k++) b.add('rope', plain(bevelBox(w - 0.17, h - 0.14, 0.01, 0)), { at: [(k % 3) * 0.006, -0.015 + (k % 2) * 0.01, -0.14 - k * 0.085], rot: [-0.1, 0, 0], color: k % 4 === 1 ? MANILA : PAPER, kind: 0.9 });
  b.add('metal', plate([[-0.17, 0.036], [0.17, 0.036], [0.17, 0.154], [-0.17, 0.154]], 0.02, 0.006, [[[-0.144, 0.058], [0.144, 0.058], [0.144, 0.132], [-0.144, 0.132]]]), { at: [0, 0, 0.055], color: GOLD, kind: -0.1 }); b.add('rope', plain(bevelBox(0.29, 0.076, 0.006, 0)), { at: [0, 0.095, 0.06], color: PAPER, kind: 0.9 });
  b.add('metal', turned([[0.088, 0], [0.082, 0.024], [0.055, 0.046], [0, 0.052]], fine ? 10 : 6, 0.004, 0, Math.PI), { at: [0, -0.115, 0.058], color: BRASS, kind: -0.05 }); b.box('metal', 0, -0.118, 0.07, 0.19, 0.014, 0.05, { color: BRONZE, b: 0, solid: false }); return part(b, mats, 'drawer');
}
/** Shade of enamel on its cable. The origin is where it hangs from. */
export function buildLamp(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 32 : 16, y = -LAMP.length; b.add('metal', lathe([[0.016, y + 0.35], [0.016, 3.3]], 6), { color: BRONZE }); b.add('metal', lathe([[0.05, 0.4], [0.07, 0.36], [0.075, 0.26], [0.12, 0.22], [0.13, 0.16]], n), { at: [0, y, 0], color: BRASS });
  b.add('rope', plain(lathe([[0.13, 0.17], [0.2, 0.15], [0.36, 0.04], [0.47, -0.1], [0.5, -0.17], [0.52, -0.17], [0.52, -0.155], [0.49, -0.08], [0.38, 0.07], [0.21, 0.19], [0.12, 0.2]].reverse() as [number, number][], n)), { at: [0, y, 0], color: ENAMEL, kind: 0.3 }); b.add('metal', raw(new THREE.TorusGeometry(0.512, 0.014, 6, n)), { at: [0, y - 0.165, 0], rot: FACE, color: BRASS }); b.add('glow', lathe([[0, -0.15], [0.07, -0.13], [0.1, -0.05], [0.07, 0.05], [0.04, 0.1]], 14), { at: [0, y, 0], color: [3.4, 1.9, 0.7], kind: LIT.warm }); return part(b, mats, 'lamp');
}
/** Blind of round slats over a booth with nobody, with its bar, two cords and a plate that says so. */
export function buildShutter(mats: Mats, fine: boolean) {
  const b = new Builder(fine), w = BOOTH.w - 0.02, n = 17, h = (BOOTH.top - BOOTH.sill - 0.1) / n; for (let k = 0; k < n; k++) b.add('wood', along('x', turned([[h * 0.52, -w / 2], [h * 0.52, w / 2]], fine ? 6 : 3, 0, 0, Math.PI), 1), { at: [0, BOOTH.sill + 0.16 + (k + 0.5) * h, 0], rot: [Math.PI / 2, 0, 0], color: k % 2 ? [0.28, 0.14, 0.062] : [0.24, 0.118, 0.052] });
  b.box('metal', 0, BOOTH.sill + 0.12, 0.02, w, 0.07, 0.07, { color: GOLD, b: 0.02, solid: false }); for (const s of [-1, 1]) { b.add('metal', raw(new THREE.TorusGeometry(0.04, 0.009, 5, fine ? 14 : 8, Math.PI)), { at: [s * 0.3, BOOTH.sill + 0.12, 0.055], rot: [Math.PI, 0, 0], color: BRASS }); b.add('rope', plain(bevelBox(0.014, 2.0, 0.01, 0)), { at: [s * 0.62, 2.2, 0.075], color: [0.3, 0.2, 0.09], kind: 0.9 }); }
  b.add('metal', plate([[-0.36, -0.13], [0.36, -0.13], [0.44, 0], [0.36, 0.13], [-0.36, 0.13], [-0.44, 0]], 0.03, 0.012), { at: [0, 2.3, 0.075], color: GOLD }); b.add('rope', plain(plate([[-0.33, -0.1], [0.33, -0.1], [0.4, 0], [0.33, 0.1], [-0.33, 0.1], [-0.4, 0]], 0.006, 0.002)), { at: [0, 2.3, 0.105], color: ENAMEL, kind: 0.25 }); return part(b, mats, 'shutter');
}

/** Where the plug of a cord goes in: `side` -1 or 1 of the horn of a booth. */
export const jackAt = (booth: number, side: number): P3 => [BOOTH.xs[booth] + side * 0.66, BOOTH.hornY + 0.1, BOOTH.front + 0.2];
const COLOURS: RGB[] = [[1.9, 0.85, 0.14], [0.2, 0.75, 0.55], [1.5, 0.3, 0.14], [0.75, 0.68, 0.45]];
interface Cord { rope: Rope; rows: Float32Array; a: P3; b: P3; on: number; fall: number; live: boolean }
/** Cords that join what two witnesses said: silk, with plugs. They sag, and a wrong one lets go and falls. */
export class Cords {
  group = new THREE.Group(); plugs: THREE.InstancedMesh; list: Cord[]; private m = new THREE.Matrix4(); private none = new THREE.Matrix4().makeScale(0, 0, 0);
  constructor(mats: Mats, fine: boolean) {
    this.list = COLOURS.map((c) => { const rope = new Rope(mats.rope, 0.042, fine ? 34 : 18, fine ? 8 : 5, c as unknown as number[]); rope.mesh.visible = false; rope.mesh.castShadow = false; this.group.add(rope.mesh); return { rope, rows: new Float32Array(9 * STRIDE), a: [0, 0, 0], b: [0, 0, 0], on: 0, fall: -1, live: false }; });
    const b = new Builder(fine); b.add('metal', turned([[0.02, -0.08], [0.02, 0], [0.045, 0.01], [0.05, 0.12], [0.035, 0.17], [0.03, 0.22], [0, 0.22]], fine ? 12 : 7, 0.005), { color: BRASS, kind: -0.2 }); this.plugs = new THREE.InstancedMesh(b.geometry('metal'), mats.metal, 8); this.plugs.frustumCulled = false; this.plugs.castShadow = false; this.group.add(this.plugs); this.group.name = 'cords';
  }
  /** Cords that stay: [booth, booth]. The same booth twice = a loop from one side to the other. */
  set(pairs: readonly (readonly [number, number])[], now = false) { this.list.forEach((c, i) => { const p = pairs[i]; if (!p) { if (c.fall < 0) c.live = false; return; } const same = p[0] === p[1], [l, r] = p[0] <= p[1] ? p : [p[1], p[0]]; c.a = [...jackAt(l, same ? -1 : 1)]; c.b = [...jackAt(r, same ? 1 : -1)]; if (!c.live || c.fall >= 0) c.on = now ? 1 : 0; c.live = true; c.fall = -1; }); }
  /** A cord that does not hold: it goes in, and then falls. */
  drop(pair: readonly [number, number]) { const i = this.list.findIndex((c) => !c.live), c = this.list[i < 0 ? 3 : i], same = pair[0] === pair[1], [l, r] = pair[0] <= pair[1] ? pair : [pair[1], pair[0]]; c.a = [...jackAt(l, same ? -1 : 1)]; c.b = [...jackAt(r, same ? 1 : -1)]; c.live = true; c.on = 0.6; c.fall = 0; }
  update(dt: number, time: number) {
    this.list.forEach((c, i) => {
      c.on = Math.min(1, c.on + dt / 0.55); if (c.fall >= 0) { c.fall += dt; if (c.fall > 1.5) { c.live = false; c.fall = -1; } }
      c.rope.mesh.visible = c.live; for (const e of [0, 1]) { const p = e ? c.b : c.a, f = Math.max(0, c.fall - 0.45), y = p[1] - f * f * 4.9; if (!c.live || y < 0.22) this.plugs.setMatrixAt(i * 2 + e, this.none); else this.plugs.setMatrixAt(i * 2 + e, this.m.makeRotationX(f * 3).setPosition(p[0], y, p[2])); }
      if (!c.live) return; const f = Math.max(0, c.fall - 0.45), down = f * f * 4.9, [ax, ay, az] = c.a, [bx, by, bz] = c.b, L = Math.abs(bx - ax), bob = 1 + 0.25 * Math.exp(-c.on * 4) * Math.sin(c.on * 20) + 0.012 * Math.sin(time * 1.3 + i), sag = (0.2 + L * 0.055 + i * 0.05) * bob;
      for (let k = 0; k < 9; k++) { const t = k / 8, o = k * STRIDE, s = 4 * t * (1 - t); c.rows[o] = ax + (bx - ax) * t; c.rows[o + 1] = Math.max(0.24, ay + (by - ay) * t - s * sag - down * (0.75 + 0.35 * s)); c.rows[o + 2] = az + (bz - az) * t + 0.1 + s * (0.3 + 0.07 * i) + f * 0.3; } c.rope.setRows(c.rows, 0, 9);
    });
    this.plugs.instanceMatrix.needsUpdate = true;
  }
}
