/* What does not move in The Ballast Room: the wall with its windows over the city, cornice, pillars, pipes and lamps, and the
   ceiling. The tank is in tank.ts and the gear of the workshop in stock.ts. Everything lands in a handful of meshes. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, sheet } from '../../../scene/builder';
import { KIND } from '../../../scene/materials';
import { BRASS, BRONZE, COPPER, DARK, FLOOR as WHITE, LAMP, PALE, banner, fan, gauge, pipe, valve, vial, type P3 } from '../../../scene/kit';
import { along, plate, turned } from '../../../vault/solids';
import { CEILING, LAMPS, LIT, PILLARS, SIDE, WALL, WINDOWS } from './layout';
import { signPlate, write } from './letters';
import { buildColumn } from './scale';
import { bolts, steps } from './solids';
import { buildStock } from './stock';
import { buildTank } from './tank';

const FRONT: P3 = [0, 0, 1], GOLD = [0.66, 0.40, 0.145] as const, OLD = [0.30, 0.19, 0.085] as const;
/** Window with a stepped head, as a door of the exhibition of 1925. */
const outline = (hw: number, y0: number, y1: number, g = 0): [number, number][] => { const s = hw * 0.34, t = 0.62; return [[-hw - g, y0 - g], [hw + g, y0 - g], [hw + g, y1 - t * 2 + g], [hw - s + g, y1 - t * 2 + g], [hw - s + g, y1 - t + g], [hw - s * 2 + g, y1 - t + g], [hw - s * 2 + g, y1 + g], [-hw + s * 2 - g, y1 + g], [-hw + s * 2 - g, y1 - t + g], [-hw + s - g, y1 - t + g], [-hw + s - g, y1 - t * 2 + g], [-hw - g, y1 - t * 2 + g]]; };
const trace = <T extends THREE.Path>(o: T, pts: [number, number][]) => { pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); return o; };
const extrude = (s: THREE.Shape, depth: number, bevel = 0) => raw(new THREE.ExtrudeGeometry(s, bevel ? { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, bevelOffset: -bevel } : { depth, bevelEnabled: false }));

function windowBay(b: Builder, [x, hw, y0, y1]: readonly number[], fine: boolean) {
  for (const [out, inn, d, c, k] of [[0.40, 0.18, 0.12, BRONZE, 0.02], [0.24, 0.05, 0.2, GOLD, -0.1], [0.09, -0.08, 0.28, BRASS, -0.15]] as const) { const f = trace(new THREE.Shape(), outline(hw, y0, y1, out)); f.holes.push(trace(new THREE.Path(), outline(hw, y0, y1, inn))); b.add('metal', extrude(f, d, fine ? 0.02 : 0), { at: [x, 0, WALL], color: c, kind: k }); }
  const bar = (px: number, py: number, w: number, h: number, rz = 0, z = WALL - 0.16) => b.box('metal', x + px, py, z, w, h, 0.09, { rot: [0, 0, rz], color: BRONZE, kind: 0.05, b: 0, solid: false }), mid = y1 - 1.24;
  for (const k of [-1, 1]) bar((k * hw) / 3, (y0 + mid) / 2, 0.065, mid - y0); for (let y = y0 + 1.5; y < mid - 0.4; y += 1.5) bar(0, y, hw * 2, 0.05); bar(0, mid, hw * 2, 0.13);
  for (let k = -3; k <= 3; k++) bar(Math.sin(k * 0.36) * 0.7, mid + Math.cos(k * 0.36) * 0.7, k & 1 ? 0.035 : 0.055, 1.3, -k * 0.36);
  const arc = (r: number) => Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * r, Math.sin((i / 12) * Math.PI) * r] as const); b.add('metal', plate(arc(0.44), 0.1, 0.03), { at: [x, mid, WALL - 0.2], color: GOLD, kind: -0.1 }); b.add('metal', plate(arc(0.27), 0.16, 0.03), { at: [x, mid, WALL - 0.2], color: BRASS, kind: -0.15 });
  // sill on brackets, a keystone over the head
  b.box('stone', x, y0 - 0.3, WALL + 0.18, hw * 2 + 1.1, 0.16, 0.54, { color: PALE, solid: false }); b.box('metal', x, y0 - 0.42, WALL + 0.14, hw * 2 + 0.9, 0.07, 0.4, { color: GOLD, b: 0.015, solid: false }); for (const s of [-1, 1]) b.add('metal', plate([[-0.16, 0], [0.16, 0], [0.16, -0.14], [0.09, -0.14], [0.09, -0.34], [-0.09, -0.34], [-0.09, -0.14], [-0.16, -0.14]], 0.3, 0.02), { at: [x + s * (hw - 0.1), y0 - 0.45, WALL], color: BRONZE });
  b.add('metal', plate([[-0.2, 0.1], [0.2, 0.1], [0.3, 0.72], [0.14, 0.86], [-0.14, 0.86], [-0.3, 0.72]], 0.36, 0.04), { at: [x, y1, WALL], color: GOLD, kind: -0.1 }); b.add('metal', plate([[-0.06, 0.16], [0.06, 0.16], [0.11, 0.7], [-0.11, 0.7]], 0.42, 0.02), { at: [x, y1, WALL], color: BRASS, kind: -0.2 });
}
function pillar(b: Builder, x: number) {
  const z = WALL + 0.26, mid = CEILING / 2; b.box('stone', x, mid, z, 1.15, CEILING, 0.56, { color: DARK, kind: KIND.marble, b: 0.05 });
  for (const k of [-1, 0, 1]) { b.box('metal', x + k * 0.3, mid + 0.25, z + 0.32, 0.13, CEILING - 2.9, 0.06, { color: BRONZE, b: 0.01, solid: false }); b.box('metal', x + k * 0.3, mid + 0.25, z + 0.37, 0.06, CEILING - 3.1, 0.06, { color: BRASS, kind: -0.15, b: 0.02, solid: false }); }
  // foot of three steps and a capital that opens like a fan
  for (const [y, h, w, d, c] of [[0.17, 0.34, 1.5, 0.84, GOLD], [0.44, 0.2, 1.38, 0.74, BRONZE], [0.62, 0.16, 1.27, 0.66, BRASS]] as const) b.box('metal', x, y, z + 0.06, w, h, d, { color: c, kind: -0.05, b: 0.03, solid: false });
  const top = CEILING - 0.55; for (let k = 0; k < 4; k++) b.box('metal', x, top - k * 0.2, z + 0.1 - k * 0.03, 1.66 - k * 0.13, 0.17, 0.86 - k * 0.07, { color: k & 1 ? BRONZE : GOLD, kind: k & 1 ? 0.05 : -0.1, b: 0.025, solid: false });
  for (let k = -2; k <= 2; k++) b.add('metal', plate([[-0.05, 0], [0.05, 0], [0.12, 0.62 - 0.05 * Math.abs(k)], [0, 0.7 - 0.05 * Math.abs(k)], [-0.12, 0.62 - 0.05 * Math.abs(k)]], 0.07, 0.02), { at: [x + k * 0.17, top - 1.42, z + 0.3], rot: [0, 0, -k * 0.12], color: k & 1 ? COPPER : BRASS, kind: -0.1 }); b.box('metal', x, top - 1.47, z + 0.33, 1.0, 0.1, 0.14, { color: GOLD, b: 0.02, solid: false });
}
function sconce(b: Builder, x: number, y: number, z: number) {
  const n = b.bevel ? 12 : 8; b.add('metal', plate([[-0.24, -1.02], [0.24, -1.02], [0.24, 0.62], [0.15, 0.62], [0.15, 0.8], [-0.15, 0.8], [-0.15, 0.62], [-0.24, 0.62]], 0.08, 0.02), { at: [x, y, z - 0.4], color: BRONZE }); b.add('metal', plate([[-0.13, -1.14], [0.13, -1.14], [0.13, 0.92], [0, 1.06], [-0.13, 0.92]], 0.1, 0.02), { at: [x, y, z - 0.36], color: BRASS, kind: -0.1 });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS }); b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: LAMP, kind: LIT.warm }); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.2832 + 0.26; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); } for (const e of [-0.16, 0.16]) b.add('metal', lathe([[0.225, e], [0.25, e + 0.012], [0.225, e + 0.03]], n), { at: [x, y, z], color: BRONZE });
}
/** Lamp of three drums that hangs from the ceiling. */
function drum(b: Builder, x: number, y: number, z: number) {
  const n = b.bevel ? 12 : 8, bars = b.bevel ? 8 : 4; b.box('metal', x, (y + CEILING) / 2 + 0.3, z, 0.045, CEILING - y, 0.045, { color: BRONZE, b: 0, solid: false }); b.add('metal', lathe([[0.3, 0], [0.24, -0.1], [0.1, -0.16], [0.05, -0.3]], n), { at: [x, CEILING, z], color: GOLD });
  for (const [q, r, h] of [[0, 0.44, 0.34], [0.35, 0.33, 0.26], [-0.27, 0.3, 0.25]]) { b.add('glow', lathe([[r * 0.94, 0], [r, h * 0.5], [r * 0.94, h]], n), { at: [x, y + 0.3 + q, z], color: [2.9, 1.42, 0.46], kind: LIT.warm }); for (const e of [0, h]) b.add('metal', lathe([[0, e - 0.025], [r * 1.06, e - 0.025], [r * 1.09, e], [r * 1.06, e + 0.025], [0, e + 0.025]], n), { at: [x, y + 0.3 + q, z], color: BRASS }); for (let i = 0; i < bars; i++) { const a = ((i + 0.5) / bars) * 6.2832 + q; b.box('metal', x + Math.cos(a) * r * 1.01, y + 0.3 + q + h / 2, z + Math.sin(a) * r * 1.01, 0.022, h, 0.022, { color: BRONZE, b: 0, solid: false }); } }
  b.add('metal', lathe([[0, -0.3], [0.06, -0.22], [0.1, -0.1], [0.2, 0]], n), { at: [x, y, z], color: BRASS });
}
function wall(b: Builder, fine: boolean) {
  const s = trace(new THREE.Shape(), [[-SIDE, 0], [SIDE, 0], [SIDE, CEILING], [-SIDE, CEILING]]); for (const [x, hw, y0, y1] of WINDOWS) s.holes.push(trace(new THREE.Path(), outline(hw, y0, y1).map(([a, c]) => [a + x, c])));
  b.add('stone', extrude(s, 0.4), { at: [0, 0, WALL - 0.4], color: [0.085, 0.125, 0.092], kind: 0 }); b.trim = true; WINDOWS.forEach((v) => windowBay(b, v, fine));
  // the two ends of the hall, for wide screens
  for (const k of [-1, 1]) { b.box('stone', k * (SIDE - 0.2), CEILING / 2, 1.5, 0.6, CEILING, 13.4, { color: [0.06, 0.088, 0.065], solid: false }); b.box('stone', k * (SIDE - 0.56), 0.55, 1.5, 0.16, 1.1, 13.4, { color: DARK, kind: KIND.marble, solid: false }); b.box('metal', k * (SIDE - 0.62), 1.13, 1.5, 0.2, 0.07, 13.4, { color: BRASS, solid: false }); }
  // dado: panels of dark marble between two lines of brass
  for (const [x0, x1] of [[-SIDE, 1.5], [11.6, SIDE]]) { b.box('stone', (x0 + x1) / 2, 0.55, WALL + 0.08, x1 - x0, 1.1, 0.16, { color: DARK, kind: KIND.marble, solid: false }); for (const [y, t, d, c] of [[1.13, 0.07, 0.28, BRASS], [1.05, 0.05, 0.2, OLD], [0.22, 0.05, 0.2, BRONZE], [0.06, 0.12, 0.24, BRONZE]] as const) b.box('metal', (x0 + x1) / 2, y, WALL + 0.12, x1 - x0, t, d, { color: c, b: 0.012, solid: false }); for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.3) b.box('metal', x, 0.63, WALL + 0.19, 0.035, 0.76, 0.04, { color: BRONZE, b: 0, solid: false }); }
  PILLARS.forEach((x) => pillar(b, x)); for (const l of LAMPS) if (l.group === 'city') sconce(b, l.x, 3.75, l.z); else if (l.group === 'deck') drum(b, l.x, l.y0, l.z);
  // ---- cornice of four steps with its teeth, ceiling with ribs on brackets
  b.box('stone', 0, CEILING + 0.3, -1.4, SIDE * 2, 0.6, 9, { color: DARK, kind: KIND.marble }); for (const [y, t, d, c, k] of [[CEILING - 0.1, 0.18, 0.62, GOLD, -0.05], [CEILING - 0.25, 0.1, 0.46, OLD, 0.15], [CEILING - 0.52, 0.07, 0.24, BRASS, -0.1]] as const) b.box('metal', 0, y, WALL + d / 2, SIDE * 2, t, d, { color: c, kind: k, b: 0.015, solid: false });
  for (let x = -SIDE + 0.3; x < SIDE; x += fine ? 0.42 : 0.84) b.box('metal', x, CEILING - 0.39, WALL + 0.13, fine ? 0.2 : 0.4, 0.17, 0.26, { color: BRONZE, b: 0, solid: false });
  for (let x = -24.1; x < SIDE; x += 4.4) { b.box('metal', x, CEILING - 0.2, -1.2, 0.12, 0.4, 8, { color: BRONZE, kind: 0.1, b: 0.01, solid: false }); b.box('metal', x, CEILING - 0.41, -1.2, 0.38, 0.05, 8, { color: [0.3, 0.18, 0.06], kind: 0.02, b: 0.01, solid: false }); b.add('metal', along('x', plate(steps(1.0, 0.9, 4).map(([a, c]) => [-a, -c] as const), 0.1, 0.015)), { at: [x - 0.05, CEILING - 0.43, WALL], rot: [0, 0, 0], color: BRONZE }); }
  // over the open side, the front of the arch: on a tall screen it closes the picture
  b.box('stone', 0, CEILING + 7, 3.0, SIDE * 2, 14, 0.3, { color: [0.05, 0.075, 0.056], solid: false }); for (const [y, t, c] of [[CEILING + 0.02, 0.2, GOLD], [CEILING + 0.3, 0.08, BRONZE], [CEILING + 2.35, 0.08, BRONZE]] as const) b.box('metal', 0, y, 3.2, SIDE * 2, t, 0.24, { color: c, b: 0.03, solid: false }); write(b, 'THE BALLAST ROOM', 1.2, CEILING + 1.32, 3.16, 1.05, { w: 0.12, d: fine ? 0.1 : 0, color: BRASS, kind: -0.2, name: 'trim' });
  const step = fine ? 1.15 : 1.8; b.add('stone', sheet(2, WALL, 24, -SIDE, SIDE, 0, step), { color: WHITE, kind: KIND.floor });
}
function pipes(b: Builder, fine: boolean) {
  const z = WALL + 0.45, n = fine ? 12 : 7, clamp = (x: number, y: number, r: number, zz = z) => { b.add('metal', lathe([[r * 1.02, -0.06], [r * 1.22, -0.05], [r * 1.22, 0.05], [r * 1.02, 0.06]], n), { at: [x, y, zz], color: BRASS }); b.box('metal', x, y, (WALL + zz) / 2, 0.09, 0.09, zz - WALL, { color: BRONZE, b: 0, solid: false }); for (const s of [-1, 1]) b.box('metal', x + s * r * 1.35, y, zz, r * 0.5, 0.1, 0.06, { color: BRONZE, b: 0, solid: false }); };
  pipe(b, [[-8.55, 0, z], [-8.55, 10.2, z], [0.4, 10.2, z], [0.4, 9.6, z]], 0.15, 0.06); for (const y of [2.2, 5.0, 7.8]) clamp(-8.55, y, 0.15); b.add('metal', along('y', turned([[0.15, -0.3], [0.24, -0.28], [0.24, -0.2], [0.19, -0.18], [0.19, 0.18], [0.24, 0.2], [0.24, 0.28], [0.15, 0.3]], n, 0.01)), { at: [-8.55, 1.35, z], color: BRONZE }); valve(b, -8.55, 1.35, z + 0.42, 0.3, 0, [0.42, 0.10, 0.05]);
  // the panel of the keeper: two dials, a tube of water and the wheel that feeds them, on one board
  const px = 0.93, board: [number, number][] = [[-0.86, 2.0], [0.86, 2.0], [0.86, 5.85], [0.62, 5.85], [0.62, 6.15], [0.36, 6.15], [0.36, 6.42], [-0.36, 6.42], [-0.36, 6.15], [-0.62, 6.15], [-0.62, 5.85], [-0.86, 5.85]], f = WALL + 0.16;
  b.add('metal', plate(board.map(([x, y]) => [x * 1.06, y > 3 ? y + 0.07 : y - 0.07] as const), 0.1, 0.03), { at: [px, 0, WALL], color: GOLD, kind: -0.05 }); b.add('metal', plate(board, 0.05, 0.015), { at: [px, 0, WALL + 0.09], color: [0.035, 0.085, 0.066], kind: -0.6 }); if (fine) for (const s of [-1, 1]) bolts(b, 'metal', [px + s * 0.78, 2.15, WALL + 0.14], [px + s * 0.78, 5.7, WALL + 0.14], 9, FRONT, 0.03, COPPER, true);
  gauge(b, px, 5.3, f, 0.43, 0.9); gauge(b, px - 0.3, 4.15, f, 0.32, -0.6); signPlate(b, px, 4.66, WALL + 0.13, 1.3, 0.2, { color: [0.015, 0.03, 0.026], rim: 0.025 }); write(b, 'PRESSURE', px, 4.66, WALL + 0.185, 0.115, { w: 0.15 }); vial(b, px + 0.47, 2.45, WALL + 0.35, 1.95, 0.1, [0.09, 1.3, 0.5]); valve(b, px - 0.3, 3.05, WALL + 0.5, 0.33); b.add('metal', turned([[0.15, 0], [0.13, 0.1], [0.05, 0.14], [0.05, 0.34]], n, 0.01), { at: [px - 0.3, 3.05, WALL + 0.13], color: BRASS }); fan(b, px, 5.88, WALL + 0.12, 0, 0.42, 9);
  pipe(b, [[px - 0.3, 3.8, f + 0.06], [px - 0.3, 3.45, f + 0.06]], 0.045, 0, COPPER); pipe(b, [[px - 0.3, 2.65, WALL + 0.3], [px - 0.3, 1.5, WALL + 0.3], [px - 0.3, 1.5, WALL + 0.75], [px - 0.3, 0, WALL + 0.75]], 0.075, 0.04, BRASS); pipe(b, [[0.4, 9.6, z], [0.4, 8.4, z], [px, 8.4, z], [px, 6.35, z - 0.1]], 0.09, 0.02, COPPER);
  banner(b, -10.45, 8.4, WALL + 0.55, 1.15, 3.6); banner(b, 13.95, 8.4, WALL + 0.55, 1.15, 3.6);
}
export function buildHall(fine: boolean) {
  const b = new Builder(fine); wall(b, fine); pipes(b, fine); b.trim = false; buildTank(b, fine); buildStock(b, fine); b.shade(2.4, fine ? 14 : 9); return b;
}
/** The column of the scale, which changes its dial with the case. */
export function buildScale(fine: boolean, colours: boolean) { const b = new Builder(fine); buildColumn(b, fine, colours); b.shade(1.4, fine ? 12 : 8); return b; }
void prism;
