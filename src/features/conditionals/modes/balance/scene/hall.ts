/* What does not move in The Ballast Room: the wall with its windows over the city, the tank with its crane, pipes, ingots of
   ballast and the spare barrels. Everything lands in a handful of meshes. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, sheet, type RGB } from '../../../scene/builder';
import { KIND } from '../../../scene/materials';
import { BRASS, BRONZE, COPPER, DARK, FLOOR as WHITE, IRON, LAMP, PALE, STONE, banner, fan, gauge, gear, pipe, rail, rivets, valve, vial, type P3 } from '../../../scene/kit';
import { along, turned } from '../../../vault/solids';
import { CEILING, LAMPS, LIT, PILLARS, SCALE, SIDE, TANK, WALL, WINDOWS } from './layout';
import { buildColumn } from './scale';

const FACE: P3 = [Math.PI / 2, 0, 0], LEAD: RGB = [0.11, 0.115, 0.12];
/** Window with a stepped head, as a door of the exhibition of 1925. */
const outline = (hw: number, y0: number, y1: number, g = 0): [number, number][] => { const s = hw * 0.34, t = 0.62; return [[-hw - g, y0 - g], [hw + g, y0 - g], [hw + g, y1 - t * 2 + g], [hw - s + g, y1 - t * 2 + g], [hw - s + g, y1 - t + g], [hw - s * 2 + g, y1 - t + g], [hw - s * 2 + g, y1 + g], [-hw + s * 2 - g, y1 + g], [-hw + s * 2 - g, y1 - t + g], [-hw + s - g, y1 - t + g], [-hw + s - g, y1 - t * 2 + g], [-hw - g, y1 - t * 2 + g]]; };
const trace = <T extends THREE.Path>(o: T, pts: [number, number][]) => { pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); return o; };
const extrude = (s: THREE.Shape, depth: number) => raw(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }));

function wall(b: Builder, fine: boolean) {
  const s = trace(new THREE.Shape(), [[-SIDE, 0], [SIDE, 0], [SIDE, CEILING], [-SIDE, CEILING]]); for (const [x, hw, y0, y1] of WINDOWS) s.holes.push(trace(new THREE.Path(), outline(hw, y0, y1).map(([a, c]) => [a + x, c])));
  b.add('stone', extrude(s, 0.4), { at: [0, 0, WALL - 0.4], color: [0.085, 0.125, 0.092], kind: 0 });
  for (const [x, hw, y0, y1] of WINDOWS) {
    for (const [out, inn, d, c, k] of [[0.34, 0.1, 0.14, BRONZE, 0.1], [0.1, -0.08, 0.26, BRASS, 0]] as const) { const f = trace(new THREE.Shape(), outline(hw, y0, y1, out)); f.holes.push(trace(new THREE.Path(), outline(hw, y0, y1, inn))); b.add('metal', extrude(f, d), { at: [x, 0, WALL], color: c, kind: k }); }
    const bar = (px: number, py: number, w: number, h: number, rz = 0) => b.box('metal', x + px, py, WALL - 0.16, w, h, 0.09, { rot: [0, 0, rz], color: BRONZE, kind: 0.08, b: 0, solid: false });
    const mid = y1 - 1.24; for (const k of [-1, 1]) bar((k * hw) / 3, (y0 + mid) / 2, 0.065, mid - y0); for (let y = y0 + 1.5; y < mid - 0.4; y += 1.5) bar(0, y, hw * 2, 0.05); bar(0, mid, hw * 2, 0.12);
    for (let k = -3; k <= 3; k++) bar(Math.sin(k * 0.36) * 0.7, mid + Math.cos(k * 0.36) * 0.7, 0.05, 1.3, -k * 0.36); b.add('metal', prism(Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.42, Math.sin((i / 12) * Math.PI) * 0.42] as const), 0.14), { at: [x, mid, WALL - 0.2], color: BRASS });
    b.box('stone', x, y0 - 0.22, WALL + 0.16, hw * 2 + 1.0, 0.18, 0.5, { color: PALE, solid: false });
  }
  // the two ends of the hall, for wide screens
  for (const k of [-1, 1]) { b.box('stone', k * (SIDE - 0.2), CEILING / 2, 1.5, 0.6, CEILING, 13.4, { color: [0.06, 0.088, 0.065], solid: false }); b.box('stone', k * (SIDE - 0.56), 0.55, 1.5, 0.16, 1.1, 13.4, { color: DARK, kind: KIND.marble, solid: false }); b.box('metal', k * (SIDE - 0.62), 1.13, 1.5, 0.2, 0.07, 13.4, { color: BRASS, solid: false }); }
  // dado of dark marble with a brass line
  for (const [x0, x1] of [[-SIDE, 2.4], [11.6, SIDE]]) { b.box('stone', (x0 + x1) / 2, 0.55, WALL + 0.08, x1 - x0, 1.1, 0.16, { color: DARK, kind: KIND.marble, solid: false }); b.box('metal', (x0 + x1) / 2, 1.13, WALL + 0.12, x1 - x0, 0.07, 0.26, { color: BRASS, solid: false }); }
  PILLARS.forEach((x) => {
    b.box('stone', x, CEILING / 2, WALL + 0.26, 1.15, CEILING, 0.56, { color: DARK, kind: KIND.marble, b: 0.05 }); for (const k of [-1, 0, 1]) b.box('metal', x + k * 0.3, CEILING / 2 + 0.4, WALL + 0.58, 0.1, CEILING - 1.4, 0.1, { color: k ? BRONZE : BRASS, b: 0.02, solid: false });
    for (const [y, t] of [[0.5, 0.2], [CEILING - 0.9, 0.16]]) b.box('metal', x, y, WALL + 0.3, 1.34, t, 0.74, { color: BRASS, b: 0.03, solid: false });
  });
  for (const l of LAMPS) if (l.group === 'city') sconce(b, l.x, 3.75, l.z); else if (l.group === 'deck') drum(b, l.x, l.y0, l.z);
  b.box('stone', 0, CEILING + 0.3, -1.4, SIDE * 2, 0.6, 9, { color: DARK, kind: KIND.marble }); for (const [y, t, c] of [[CEILING - 0.14, 0.16, BRASS], [CEILING - 0.4, 0.07, BRONZE]] as const) b.box('metal', 0, y, WALL + 0.12, SIDE * 2, t, 0.3, { color: c, solid: false });
  for (let x = -17.5; x < SIDE; x += 4.4) b.box('metal', x, CEILING - 0.18, -1.2, 0.3, 0.44, 8, { color: BRONZE, kind: 0.16, b: 0.04 });
  const step = fine ? 0.8 : 1.6; b.add('stone', sheet(2, WALL, 24, -SIDE, SIDE, 0, step), { color: WHITE, kind: KIND.floor });
  for (const z of [2.45, 3.05]) b.box('metal', 1, 0.02, z, 19, 0.045, 0.07, { color: [0.4, 0.36, 0.28], kind: -0.3, b: 0.01, solid: false }); // rails of the counter
}
function sconce(b: Builder, x: number, y: number, z: number) {
  const n = b.bevel ? 12 : 8; b.box('metal', x, y - 0.15, z - 0.34, 0.42, 1.7, 0.1, { color: BRONZE, solid: false }); b.box('metal', x, y - 0.1, z - 0.28, 0.24, 1.95, 0.1, { color: BRASS, solid: false });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS }); b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: LAMP, kind: LIT.warm }); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); }
}
/** Lamp of three drums that hangs from the ceiling. */
function drum(b: Builder, x: number, y: number, z: number) {
  b.box('metal', x, (y + CEILING) / 2 + 0.3, z, 0.05, CEILING - y, 0.05, { color: BRONZE, b: 0, solid: false });
  for (const [q, r, h] of [[0, 0.44, 0.34], [0.35, 0.33, 0.26], [-0.27, 0.3, 0.25]]) { b.add('glow', lathe([[r * 0.94, 0], [r, h * 0.5], [r * 0.94, h]], 10), { at: [x, y + 0.3 + q, z], color: [3.6, 1.8, 0.6], kind: LIT.warm }); for (const e of [0, h]) b.add('metal', lathe([[0, e - 0.025], [r * 1.06, e - 0.025], [r * 1.06, e + 0.025], [0, e + 0.025]], 10), { at: [x, y + 0.3 + q, z], color: BRASS }); }
}
/** Tank of glass on a stone base, the crane over it, and its stairs of light at the bottom. */
function tank(b: Builder, fine: boolean) {
  const { x0, x1, z0, z1, floor, top, x } = TANK, w = x1 - x0, d = z1 - z0, zc = (z0 + z1) / 2;
  b.box('stone', x, floor / 2, zc, w + 0.5, floor, d + 0.5, { color: STONE, b: 0.05 }); b.box('metal', x, floor - 0.03, z1 + 0.2, w + 0.56, 0.1, 0.12, { color: BRASS, b: 0.02, solid: false }); b.box('metal', x, 0.1, z1 + 0.27, w + 0.56, 0.1, 0.06, { color: BRONZE, b: 0.01, solid: false });
  // its back: tiles of sea green with a sun of lamps, and two plates at the sides
  b.box('stone', x, (floor + top) / 2, z0 - 0.1, w, top - floor, 0.2, { color: [0.05, 0.15, 0.125], kind: KIND.marble, b: 0.02 });
  for (const [r, c] of [[2.5, [0.16, 0.95, 0.72]], [1.5, [0.9, 0.62, 0.22]]] as const) for (let k = -5; k <= 5; k++) { const a = k * 0.27; b.box('glow', x + Math.sin(a) * r * 1.5, floor + 0.55 + Math.cos(a) * r, z0 + 0.04, 0.07, r * 0.42, 0.05, { rot: [0, 0, -a], color: c as RGB, kind: LIT.tank, b: 0, solid: false }); }
  for (const s of [-1, 1]) { const q = s < 0 ? x0 : x1; b.box('stone', q + s * 0.06, (floor + top) / 2, zc, 0.14, top - floor, d, { color: [0.05, 0.13, 0.105], kind: KIND.marble, b: 0.02 }); }
  // frame
  for (const q of [x0, x1]) for (const z of [z0, z1]) { b.box('metal', q, (floor + top) / 2, z, 0.24, top - floor + 0.1, 0.24, { color: BRONZE, kind: 0.08, b: 0.03, solid: false }); b.box('metal', q, (floor + top) / 2, z + 0.13, 0.09, top - floor, 0.06, { color: BRASS, b: 0.015, solid: false }); b.add('metal', lathe([[0.17, 0], [0.19, 0.08], [0.1, 0.16], [0.12, 0.26], [0.05, 0.36], [0, 0.44]], 12), { at: [q, top + 0.06, z], color: BRASS }); }
  for (const [y, t] of [[top, 0.17], [floor + 0.1, 0.16]]) { b.box('metal', x, y, z1 + 0.02, w, t, 0.2, { color: BRASS, b: 0.03, solid: false }); b.box('metal', x, y, z0, w, t, 0.2, { color: BRONZE, b: 0.03, solid: false }); for (const q of [x0, x1]) b.box('metal', q, y, zc, 0.2, t, d, { color: BRASS, b: 0.03, solid: false }); }
  if (fine) for (const s of [-1, 1]) rivets(b, [x + s * (w / 2), floor + 0.4, z1 + 0.16], [x + s * (w / 2), top - 0.3, z1 + 0.16], 12, FACE, BRASS);
  // crane: two columns behind and a beam from back to front, over the hull
  for (const s of [-1, 1]) { const q = x + s * 2.9; b.box('metal', q, (CEILING + top) / 2, z0 - 0.45, 0.34, CEILING - top + 4, 0.34, { color: BRONZE, kind: 0.1, b: 0.04 }); b.box('metal', q, (CEILING + top) / 2, z0 - 0.27, 0.12, CEILING - top + 4, 0.06, { color: BRASS, b: 0.015, solid: false }); }
  b.box('metal', x, 10.75, z0 - 0.4, 6.4, 0.46, 0.34, { color: [0.34, 0.2, 0.06], kind: 0.08, b: 0.03 }); b.box('metal', x, 10.75, -1.0, 0.4, 0.42, 5.4, { color: [0.34, 0.2, 0.06], kind: 0.08, b: 0.03 }); for (const e of [-1, 1]) b.add('metal', along('x', gear(20, 0.34, 0.14)), { at: [x + e * 1.0, 10.5, -0.6], color: COPPER });
  // gangway on the left, where the one who pulls the lever stands
  rail(b, x1 + 0.9, 1.9, x1 + 5.2, 1.9, 0);
}
function stock(b: Builder, fine: boolean) {
  const r = random(7), pig = (x: number, y: number, z: number, ry: number) => { const g = raw(new THREE.CylinderGeometry(0.11, 0.16, 0.5, 4, 1)); b.add('metal', g, { matrix: new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).setPosition(x, y, z), color: LEAD, kind: -0.35 }); };
  for (let y = 0; y < 4; y++) for (let k = 0; k < 5 - y; k++) for (const z of [0, 0.52]) pig(-11.9 + (k + y / 2) * 0.34, 0.13 + y * 0.22, -3.7 + z, Math.PI / 2 + (r() - 0.5) * 0.1); // ingots of ballast
  const cask = (x: number, y: number, z: number, s: number, lie = false) => { const n = fine ? 18 : 10, q = lie ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : new THREE.Matrix4(); q.setPosition(x, y, z); b.add('wood', lathe([[0, 0], [0.34 * s, 0], [0.42 * s, 0.25 * s], [0.45 * s, 0.5 * s], [0.42 * s, 0.75 * s], [0.34 * s, s], [0, s]], n, true), { matrix: q, color: [0.26, 0.155, 0.08] }); for (const t of [0.06, 0.28, 0.72, 0.94]) { const R = (0.34 + 0.11 * Math.sin(Math.PI * t)) * s; b.add('metal', lathe([[R - 0.02, t * s - 0.03], [R + 0.02, t * s - 0.03], [R + 0.02, t * s + 0.03], [R - 0.02, t * s + 0.03]], n), { matrix: q, color: IRON }); } };
  for (const [x, y] of [[-15.3, 0.46], [-14.3, 0.46], [-13.3, 0.46], [-14.8, 1.3], [-13.8, 1.3]]) cask(x, y, -4.1, 1.02, true); cask(-11.0, 0, 0.3, 0.95); cask(-11.9, 0, 0.0, 1.1);
  // a wall of weights behind the scale, pipes and dials between the windows
  pipe(b, [[-8.55, 0, WALL + 0.45], [-8.55, 10.9, WALL + 0.45], [2.0, 10.9, WALL + 0.45], [2.0, 6.0, WALL + 0.45], [TANK.x0 - 0.3, 6.0, WALL + 0.45], [TANK.x0 - 0.3, 4.6, WALL + 0.45]], 0.15); pipe(b, [[-1.4, 0, WALL + 0.4], [-1.4, 1.4, WALL + 0.4], [0.4, 1.4, WALL + 0.4], [0.4, 10.4, WALL + 0.4], [6, 10.4, WALL + 0.4]], 0.1, 0.05, BRASS);
  gauge(b, 1.15, 4.3, WALL + 0.3, 0.42, -0.6); gauge(b, 1.15, 5.55, WALL + 0.3, 0.3, 0.9); valve(b, 0.4, 2.6, WALL + 0.75, 0.38); fan(b, 1.15, 6.2, WALL + 0.1, 0, 0.6, 7);
  vial(b, 1.9, 2.0, WALL + 0.5, 2.0, 0.11, [0.09, 1.3, 0.5]); banner(b, -10.45, 8.4, WALL + 0.55, 1.15, 3.6); banner(b, 13.95, 8.4, WALL + 0.55, 1.15, 3.6);
  // hooks with the brass weights of the scale
  for (let k = 0; k < 5; k++) { const s = 0.5 + k * 0.1, x = 12.3 + k * 0.95; b.add('metal', along('y', turned([[0, 0], [0.3 * s, 0], [0.34 * s, 0.06], [0.34 * s, 0.62 * s], [0.16 * s, 0.76 * s], [0.1 * s, 0.9 * s], [0.18 * s, 1.0 * s], [0, 1.08 * s]], fine ? 20 : 10, 0.02)), { at: [x, 0.0, -3.6], color: BRASS, kind: -0.1 }); }
}
export function buildHall(fine: boolean) {
  const b = new Builder(fine); wall(b, fine); tank(b, fine); stock(b, fine); b.shade(2.4, fine ? 14 : 9); return b;
}
/** The column of the scale, which changes its dial with the case. */
export function buildScale(fine: boolean, colours: boolean) { const b = new Builder(fine); buildColumn(b, fine, colours); b.shade(1.4, fine ? 12 : 8); return b; }
void SCALE;
