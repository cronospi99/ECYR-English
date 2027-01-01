/* The still part of the map: a canal inside a drowned art deco gallery. Quays with
   inlaid marble, riveted steel walls with windows to the sea, the two gate towers
   and their machinery. Everything lands in four meshes (stone, metal, wood, glow)
   and one sheet of glass. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, sheet, tube, type RGB } from './builder';
import { GLOW, KIND } from './materials';
import { RIVER } from './layout';
import { buildLanding, inFlight, quaySheets } from './landing';
import { LANDING, POSTS } from '../physics/layout';
import { AMBER, BRASS, BRONZE, COPPER, DARK, FLOOR, GREEN, IRON, LAMP, OLD, PAINT, PALE, STONE, TIMBER, archFrame, banner, chevron, fan, gauge, gear, lantern, pipe, rail, relief, rivets, rounded, sconce, valve, vial, type P3 } from './kit';

function tower(b: Builder, side: number, fine: boolean) {
  const x = side * 7.75, z = -15.7;
  b.box('stone', x, -0.2, z + 0.1, 4.1, 4.8, 4.0, { color: STONE, b: 0.08 });
  b.box('stone', x, 2.35, z + 0.05, 3.7, 0.36, 3.7, { color: PALE, b: 0.06 });
  b.box('stone', x, 4.2, z, 3.1, 3.7, 3.2, { color: DARK, kind: KIND.marble, b: 0.05 });
  for (const s of [-1, 1]) { // ribbed corners, taller than the shaft
    b.box('stone', x + s * 1.42, 4.3, z + 1.42, 0.52, 4.3, 0.6, { color: PAINT, kind: KIND.paint, b: 0.05 });
    b.box('metal', x + s * 1.42, 4.35, z + 1.75, 0.16, 3.9, 0.1, { color: BRASS });
    b.box('metal', x + s * 1.14, 4.35, z + 1.66, 0.07, 3.9, 0.1, { color: BRONZE });
    if (fine) rivets(b, [x + s * 1.6, 2.6, z + 1.73], [x + s * 1.6, 6.3, z + 1.73], 12, [Math.PI / 2, 0, 0]);
  }
  let w = 3.3, y = 6.1; // stepped crown
  for (let k = 0; k < 7; k++) {
    const h = 0.52 + k * 0.05;
    b.box('stone', x, y + h / 2, z, w, h, w, k % 2 ? { color: DARK, kind: KIND.marble, b: 0.045 } : { color: PALE, b: 0.045 });
    b.box('metal', x, y + h - 0.05, z, w + 0.1, 0.1, w + 0.1, { color: k % 3 === 1 ? COPPER : BRASS, b: 0.02 });
    y += h; w -= 0.4;
  }
  for (let k = -2; k <= 2; k++) b.box('metal', x + k * 0.3, 8.0 - Math.abs(k) * 0.55, z + 1.62 - Math.abs(k) * 0.05, 0.13, 4.6 - Math.abs(k) * 1.1, 0.26, { color: BRASS, b: 0.02 });
  b.box('stone', x, 4.05, z + 1.62, 1.15, 3.1, 0.1, { color: DARK, kind: KIND.marble, solid: false });
  if (side > 0) { // machine face: dials and gears
    gauge(b, x, 5.1, z + 1.68, 0.42, 0.7);
    gauge(b, x - 0.33, 4.25, z + 1.68, 0.24, -0.9);
    gauge(b, x + 0.33, 4.25, z + 1.68, 0.24, 1.6);
    b.add('metal', gear(14, 0.44, 0.1), { at: [x - 0.12, 3.35, z + 1.67], color: BRONZE });
    b.add('metal', gear(9, 0.27, 0.13), { at: [x + 0.4, 2.95, z + 1.67], color: COPPER });
    for (const [gx, gy, r] of [[-0.12, 3.35, 0.13], [0.4, 2.95, 0.09]]) b.add('metal', lathe([[r, 0], [r * 0.8, 0.17], [0, 0.2]], 8), { at: [x + gx, gy, z + 1.67], rot: [Math.PI / 2, 0, 0], color: BRASS });
  } else for (let k = 0; k < 5; k++) b.add('metal', chevron(0.94, 0.62, 0.2), { at: [x, 2.55 + k * 0.6, z + 1.66], color: k % 2 ? BRONZE : BRASS });
  const px = side * 5.0; // pier that guides the gate
  b.box('stone', px, 0.7, -15.35, 1.25, 6.4, 1.5, { color: STONE, b: 0.06 });
  b.box('stone', px, 4.02, -15.35, 1.45, 0.3, 1.7, { color: PALE, b: 0.05 });
  for (let k = 0; k < 3; k++) b.add('metal', chevron(0.6, 0.4, 0.13), { at: [px, 2.1 + k * 0.5, -14.6], color: BRONZE });
  fan(b, px, 4.18, -15.1, 0, 0.62, 7);
  b.box('metal', px - side * 0.66, 2.0, -15.95, 0.09, 6, 0.5, { color: BRONZE, solid: false });
  for (const s of [-1, 1]) b.box('metal', px + s * 0.5, 2.2, -14.6, 0.06, 3.2, 0.08, { color: BRASS, solid: false });
  b.box('stone', side * 6.35, 0.1, -13.55, 1.1, 2.4, 0.9, { color: STONE, b: 0.12 }); // buttress in the water
  // a small plant beside each tower: thick tubes of liquid over a riveted tank, fed by copper pipes with valves
  const g0 = side < 0 ? GREEN : AMBER, g1 = side < 0 ? AMBER : GREEN;
  vial(b, side * 9.75, 2.62, -13.7, 2.5, 0.31, g0);
  vial(b, side * 10.6, 2.62, -13.7, 1.95, 0.31, g1);
  vial(b, side * 11.35, 2.62, -13.7, 1.45, 0.24, g0);
  b.box('metal', side * 10.5, 1.9, -13.8, 2.4, 1.4, 1.0, { color: COPPER, kind: 0.12, b: 0.1 });
  b.box('metal', side * 10.5, 2.52, -13.8, 2.55, 0.12, 1.12, { color: BRASS, solid: false });
  fan(b, side * 10.0, 1.42, -13.29, 0, 0.55, 7);
  gauge(b, side * 10.95, 1.95, -13.3, 0.27, side * 0.8);
  valve(b, side * 11.5, 1.95, -13.2, 0.24);
  pipe(b, [[side * 9.75, 5.2, -13.7], [side * 9.75, 6.0, -13.7], [side * 9.2, 6.0, -14.4], [side * 9.2, 6.0, -15.2]], 0.16);
  pipe(b, [[side * 10.6, 4.65, -13.7], [side * 10.6, 5.5, -13.7], [side * 12.2, 5.5, -13.7], [side * 12.2, 9.4, -13.7]], 0.19, 0.16);
  pipe(b, [[side * 11.35, 4.15, -13.7], [side * 11.35, 4.7, -13.7], [side * 12.6, 4.7, -13.7]], 0.12, 0.2);
  valve(b, side * 12.2, 6.5, -13.42, 0.32);
  // copper mains up the shaft of the tower and over the pier, into the frame of the gate
  pipe(b, [[side * 6.0, 1.3, -13.75], [side * 6.0, 3.3, -13.75], [side * 6.0, 5.0, -14.1], [side * 6.0, 7.4, -14.1]], 0.14, 0.14);
  pipe(b, [[side * 9.62, 2.7, -14.6], [side * 9.62, 8.2, -14.6]], 0.13, 0.2, BRONZE);
  valve(b, side * 6.0, 2.55, -13.5, 0.27);
  const lx = side * 7.05, lz = -13.9; // lantern on the shoulder of the tower
  b.box('metal', lx, 4.72, lz + 0.02, 0.5, 0.12, 0.5, { color: BRASS, solid: false });
  b.add('glow', lathe([[0.13, 0], [0.17, 0.1], [0.17, 0.6], [0.12, 0.72]], fine ? 12 : 8), { at: [lx, 4.98, lz], color: LAMP, kind: GLOW.warm });
  b.add('metal', lathe([[0.24, 0], [0.2, 0.1], [0.06, 0.18], [0.04, 0.4], [0, 0.5]], 10), { at: [lx, 5.7, lz], color: BRASS });
}

export interface Pane { axis: 'x' | 'z'; at: number; u0: number; u1: number; v0: number; v1: number }
export const PANES: Pane[] = [];
const L_WIN: [number, number][] = [[-9.9, 4.3], [4.4, 4.4], [10.6, 4.4], [16.6, 4.4]], R_WIN: [number, number][] = [[-12.2, 3.0], [0.9, 3.9], [6.6, 4.4], [12.6, 4.4]];
const WIN = { y0: 2.75, y1: 6.05 };
/** Riveted wall along one bank, with a doorway and windows to the sea. */
function wall(b: Builder, side: number, fine: boolean) {
  const X = side * RIVER.wallX, inward = -side, face = (side > 0 ? -1 : 1) as 1 | -1, ry = (inward * Math.PI) / 2;
  const wins = side < 0 ? L_WIN : R_WIN, door = side < 0 ? -1.8 : -5.5, half = side < 0 ? 1.55 : 1.45;
  const steel = { color: PAINT, kind: KIND.paint } as const;
  b.walls.push(side < 0 ? [X - 1, 0, -23, X, 2.6, 20] : [X, 0, -23, X + 1, 2.6, 20]);
  b.add('stone', sheet(face, 0.8, WIN.y0, -23, 20, X, 0.8), steel);
  b.add('stone', sheet(face, WIN.y1, 14, -23, 20, X, 1.1), steel);
  const edges = [-23, ...wins.flatMap(([z, w]) => [z - w / 2, z + w / 2]), 20];
  for (let i = 0; i < edges.length; i += 2) b.add('stone', sheet(face, WIN.y0, WIN.y1, edges[i], edges[i + 1], X, 0.8), steel);
  for (const [z, w] of wins) {
    PANES.push({ axis: 'x', at: X - inward * 0.3, u0: z - w / 2, u1: z + w / 2, v0: WIN.y0, v1: WIN.y1 });
    const h = WIN.y1 - WIN.y0, mid = (WIN.y0 + WIN.y1) / 2;
    for (const [out, gap, d, c, q] of [[0.32, 0.16, 0.42, BRONZE, 0.3], [0.1, 0.29, 0.5, IRON, 0.75]] as const) {
      const s = new THREE.Shape(); rounded(s, w / 2 + out, h / 2 + out, q); s.holes.push(rounded(new THREE.Path(), w / 2 - gap, h / 2 - gap, 0.75));
      b.add('metal', raw(new THREE.ExtrudeGeometry(s, { depth: d, curveSegments: fine ? 6 : 3, bevelEnabled: fine, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1 })), { at: [X - inward * 0.28, mid, z], rot: [0, ry, 0], color: c, kind: 0.16 });
    }
    const f = X + inward * 0.165, rot: P3 = [0, 0, -inward * Math.PI / 2], e = 0.16;
    if (fine) for (const s of [-1, 1]) { rivets(b, [f, mid + s * (h / 2 + e), z - w / 2], [f, mid + s * (h / 2 + e), z + w / 2], 12, rot, BRASS); rivets(b, [f, WIN.y0 + 0.25, z + s * (w / 2 + e)], [f, WIN.y1 - 0.25, z + s * (w / 2 + e)], 8, rot, BRASS); }
    if (w > 4) b.box('metal', X - inward * 0.1, mid, z, 0.16, h, 0.1, { color: BRONZE, kind: 0.1, solid: false });
    fan(b, X + inward * 0.12, WIN.y1 + 0.42, z, ry, 0.72, 9);
    b.box('stone', X + inward * 0.2, WIN.y0 - 0.36, z, 0.5, 0.16, w + 0.5, { color: PALE, b: 0.03, solid: false });
  }
  for (const [a, c] of [[-14.6, door - half], [door + half, 20]]) { // marble skirting with a band of lozenges
    b.box('stone', X + inward * 0.14, 1.7, (a + c) / 2, 0.3, 1.1, c - a, { color: DARK, kind: KIND.marble });
    b.box('metal', X + inward * 0.16, 2.28, (a + c) / 2, 0.36, 0.07, c - a, { color: BRASS, solid: false });
    b.box('metal', X + inward * 0.3, 1.3, (a + c) / 2, 0.05, 0.05, c - a, { color: BRONZE, b: 0, solid: false });
    if (fine) for (let z = a + 0.4; z < Math.min(c, 13) - 0.2; z += 0.56) b.box('metal', X + inward * 0.3, 1.86, z, 0.05, 0.24, 0.24, { rot: [Math.PI / 4, 0, 0], color: BRONZE, b: 0.012, solid: false });
  }
  for (const [y, h, d] of [[6.95, 0.3, 0.35], [7.28, 0.42, 0.62], [7.8, 0.16, 0.85]]) b.box('stone', X + (inward * d) / 2, y, -1.5, d, h, 43, { color: PALE, b: 0.05 });
  b.box('metal', X + inward * 0.46, 7.56, -1.5, 0.74, 0.1, 43, { color: COPPER, kind: 0.2, solid: false });
  rail(b, X + inward * 0.45, -12.5, X + inward * 0.45, 13, 7.88);
  pipe(b, [[X + inward * 0.55, 6.5, -14], [X + inward * 0.55, 6.5, -1.5], [X + inward * 0.55, 6.5, 14]], 0.15, 0.22);
  pipe(b, [[X + inward * 0.42, 6.74, -14], [X + inward * 0.42, 6.74, 14]], 0.07, 0.1, BRONZE);
  // pilasters: green marble, stepped brass fins that curl out at the foot, ribs that start the vault
  for (const z of side < 0 ? [-6.7, 1.75, 7.5, 13.6] : [-10.1, -2.3, 3.6, 9.6]) {
    b.box('stone', X + inward * 0.3, 4.3, z, 0.6, 5.0, 1.15, { color: DARK, kind: KIND.marble, b: 0.05 });
    b.box('stone', X + inward * 0.45, 1.8, z, 0.9, 1.4, 1.4, { color: STONE, b: 0.06 });
    if (side < 0 || z !== -2.3) for (const k of [-1, 0, 1]) {
      const h = 3.4 - Math.abs(k) * 0.45;
      b.box('metal', X + inward * 0.64, 2.72 + h / 2, z + k * 0.28, 0.14, h, 0.13, { color: BRASS, solid: false });
      b.add('metal', prism([[0.6, 0], [0.82, 0], [0.76, 0.24], [0.7, 0.5], [0.6, 0.5]], 0.13), { at: [X, 2.52, z + k * 0.28 - inward * 0.065], rot: [0, inward > 0 ? 0 : Math.PI, 0], color: BRASS });
    }
    b.box('metal', X + inward * 0.34, 2.56, z, 0.72, 0.1, 1.24, { color: BRASS, solid: false });
    b.add('stone', prism([[0, 0], [0.55, 0], [0.75, 0.9], [1.5, 1.9], [2.6, 2.7], [2.4, 3.1], [1.0, 2.5], [0, 1.4]], 0.5), { at: [X, 7.9, z - inward * 0.25], rot: [0, inward > 0 ? 0 : Math.PI, 0], color: PAINT, kind: KIND.paint });
  }
  if (fine) for (let z = -21; z < 14; z += 3.05) if (!wins.some(([c, w]) => Math.abs(c - z) < w / 2 + 0.4)) rivets(b, [X + inward * 0.01, 2.5, z], [X + inward * 0.01, 6.3, z], 14, [0, 0, -inward * Math.PI / 2], IRON);
  // doorway: nested frames; the arrival one is taller, with a sunrise and side reliefs
  const W = half * 2 + 0.3;
  b.patina = side > 0 ? -0.3 : -0.1;
  [0, 1, 2].forEach((k) => archFrame(b, X + inward * (k === 2 ? 0 : 0.02), 1.2, door, ry, W - k * 0.42, 4.0 - k * 0.24, 0.24, 0.62 - k * 0.17, k === 1 ? COPPER : BRASS));
  if (side < 0) fan(b, X + inward * 0.2, 5.26, door, ry, 0.95, 9);
  b.patina = 0;
}
/** The goal: a tall brass arch over the lit door, with a sunrise and golden reliefs beside it. */
function arrival(b: Builder) {
  const ry = -Math.PI / 2, z = -5.5;
  b.patina = -0.3;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { // bevelled glass, brighter at the foot
    const g = 1.05 - j * 0.16;
    b.box('glow', 12.86, 1.72 + j * 0.62, z - 0.4 + i * 0.8, 0.09, 0.54, 0.68, { color: [3.6 * g, 2.2 * g, 0.95 * g], kind: GLOW.door, b: 0.09, solid: false });
  }
  for (const q of [-0.86, 0, 0.86]) b.box('metal', 12.82, 2.7, z + q, 0.16, 3.0, 0.09, { color: BRASS, solid: false });
  for (let j = 0; j < 4; j++) b.box('metal', 12.82, 1.4 + j * 0.62, z, 0.13, 0.07, 1.8, { color: BRASS, solid: false });
  b.add('glow', prism([[-0.82, 0], [0.82, 0], [0.5, 0.42], [-0.5, 0.42]], 0.06), { at: [12.88, 4.12, z], rot: [0, ry, 0], color: [2.4, 1.4, 0.55], kind: GLOW.door });
  b.box('stone', 12.2, 1.24, z, 1.5, 0.12, 3.4, { color: PALE });
  const ring = (r0: number, r1: number) => { const p: [number, number][] = []; for (let i = 0; i <= 16; i++) p.push([Math.cos((i / 16) * Math.PI) * r1, Math.sin((i / 16) * Math.PI) * r1]); for (let i = 16; i >= 0; i--) p.push([Math.cos((i / 16) * Math.PI) * r0, Math.sin((i / 16) * Math.PI) * r0]); return prism(p, 0.4); };
  b.add('metal', ring(1.72, 2.02), { at: [13, 4.55, z], rot: [0, ry, 0], color: BRASS });
  b.add('metal', ring(1.55, 1.7), { at: [12.95, 4.55, z], rot: [0, ry, 0], color: COPPER });
  b.add('glow', ring(1.49, 1.55), { at: [13.05, 4.55, z], rot: [0, ry, 0], color: [4.4, 2.5, 0.95], kind: GLOW.arch });
  fan(b, 12.8, 4.75, z, ry, 1.42, 11);
  for (const s of [-1, 1]) {
    for (const k of [0, 1]) b.box('metal', 12.86 - k * 0.1, 2.9 - k * 0.3, z + s * (1.92 + k * 0.17), 0.3, 3.5 - k * 0.6, 0.15, { color: k ? BRONZE : BRASS });
    b.box('metal', 12.7, 1.45, z + s * 2.0, 0.6, 0.5, 0.5, { color: BRONZE });
  }
  relief(b, 12.98, 4.0, -8.45, ry, 1.5, 2.6, GLOW.relief);
  b.add('glow', tube([[12.12, 2.9, -2.3], [12.12, 3.7, -2.3], [12.12, 4.7, -2.3], [12.12, 5.5, -2.3]], 0.05, 6, 8), { color: [5, 0.2, 0.13], kind: GLOW.neon });
  for (const y of [2.82, 5.58]) b.box('metal', 12.25, y, -2.3, 0.42, 0.2, 0.2, { color: BRASS, solid: false });
  sconce(b, 1, 4.2, 3.6, GLOW.win, [6.5, 3.2, 0.95]);
  sconce(b, 1, 4.2, -10.1, GLOW.win, [6.5, 3.2, 0.95]);
  b.patina = 0;
}
/** End of the gallery: one great window over the reservoir. */
function endWall(b: Builder, fine: boolean) {
  const z = -23, s = new THREE.Shape(), o = new THREE.Path(), W = 8.8, base = 2.7, spring = 5.6;
  s.moveTo(-13, -1); s.lineTo(13, -1); s.lineTo(13, 15); s.lineTo(-13, 15); s.closePath();
  o.moveTo(-W, base); o.lineTo(W, base); o.lineTo(W, spring); o.absellipse(0, spring, W, 7, 0, Math.PI, false); o.closePath();
  s.holes.push(o);
  b.add('stone', raw(new THREE.ExtrudeGeometry(s, { depth: 0.5, curveSegments: fine ? 20 : 10, bevelEnabled: false })), { at: [0, 0, z - 0.5], color: PAINT, kind: KIND.paint });
  PANES.push({ axis: 'z', at: z - 0.4, u0: -W, u1: W, v0: base - 0.1, v1: 12.8 });
  const arc = (k: number): P3[] => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [Math.cos(a) * W * k, spring + Math.sin(a) * 7 * k, z + 0.05] as const; });
  for (const [k, r] of [[1.02, 0.17], [0.7, 0.09], [0.38, 0.08]]) { const g = tube(arc(k), r, fine ? 40 : 20, 6); delete g.uv; b.add('metal', g, { color: k > 1 ? BRASS : BRONZE, kind: 0.12 }); }
  for (let i = -4; i <= 4; i++) { const x = (i / 4) * W, h = spring - base; b.box('metal', x, base + h / 2, z + 0.03, i % 2 ? 0.13 : 0.24, h, i % 2 ? 0.16 : 0.3, { color: i % 2 ? BRONZE : BRASS, kind: 0.1, solid: false }); }
  for (const [y, t] of [[base, 0.3], [4.15, 0.1], [spring, 0.2]]) b.box('metal', 0, y, z + 0.05, W * 2 + 0.3, t, 0.24, { color: BRASS, kind: 0.1, solid: false });
  for (let i = 1; i < 8; i++) { const a = (i / 8) * Math.PI, c = Math.cos(a), q = Math.sin(a), l = Math.hypot(c * W, q * 7) * 0.62; b.box('metal', c * W * 0.69, spring + q * 7 * 0.69, z + 0.03, l, 0.11, 0.14, { rot: [0, 0, Math.atan2(q * 7, c * W)], color: BRONZE, kind: 0.1, solid: false }); }
  if (fine) rivets(b, [-W, base - 0.02, z + 0.18], [W, base - 0.02, z + 0.18], 40, [Math.PI / 2, 0, 0], BRONZE);
  lantern(b, -3.3, 5.2, -19.6);
  lantern(b, 3.3, 5.2, -19.6);
}
/** Mouths of the leaks: x, y, z, how far each one jumps towards the canal, width. */
export const LEAKS: readonly (readonly [number, number, number, number, number])[] = [
  [-4.55, 2.0, -14.4, 0.0, 0.26], [5.95, 0.72, -3.4, -0.5, 0.24], [-5.95, 0.72, 5.3, 0.5, 0.24], [4.55, 2.0, -14.4, 0.0, 0.26],
];
/** Where steam comes out: floor grates and the foot of the gate. */
export const VENTS = [[-10.5, 1.3, 8.2], [10.5, 1.3, 1.4], [-3.4, 0.3, -14.9], [3.2, 0.3, -14.9]] as const;

export function buildDock(fine: boolean) {
  PANES.length = 0;
  const b = new Builder(fine), r = random(7);
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * 6, s * 13.2), x1 = Math.max(s * 6, s * 13.2);
    quaySheets(b, s, x0, x1);
    for (let z = -13.6; z < 19; ) { // coping stones
      const l = 1.25 + r() * 0.7, t = 0.85 + r() * 0.3, stone = (a: number, c: number) => { if (c - a > 0.05) b.box('stone', s * 6.27, 1.06, (a + c) / 2, 0.58, 0.28, fine ? c - a - 0.02 : c - a, { color: [PALE[0] * t, PALE[1] * t, PALE[2] * t], b: 0.035, solid: false }); };
      // the ones that meet the flight down to the water are cut there
      if (inFlight(z, l)) { stone(z, LANDING.z0); stone(LANDING.z1, z + l); } else stone(z, z + l);
      z += l;
    }
    for (let z = -11; z < 18; z += 3.4) b.box('stone', s * 6.02, -0.7, z, 0.22, 3.2, 0.5, { color: STONE, b: 0.05, solid: false });
    buildLanding(b, s, fine);
    b.trim = true;
    wall(b, s, fine);
    tower(b, s, fine);
    b.trim = false;
    b.box('stone', s * 11.4, 0.6, -16.6, 3.6, 5.2, 1.8, { color: STONE, b: 0.06 });
    b.box('stone', s * 11.4, 3.3, -16.5, 3.8, 0.24, 2.1, { color: PALE, b: 0.05 });
    b.box('metal', s * 11.4, 3.12, -15.5, 3.7, 0.07, 0.1, { color: BRASS, solid: false });
    rail(b, s * 10.3, -15.55, s * 12.9, -15.55, 3.42);
    b.box('metal', s * 10.5, 1.2, s < 0 ? 8.2 : 1.4, 1.0, 0.05, 1.0, { color: BRONZE, kind: 0.1, solid: false }); // grate
    for (let k = -3; k <= 3; k++) b.box('metal', s * 10.5 + k * 0.13, 1.235, s < 0 ? 8.2 : 1.4, 0.045, 0.04, 0.86, { color: BRASS, b: 0, solid: false });
  }
  b.trim = true;
  endWall(b, fine);
  b.trim = false;
  for (const [s, z] of [[1, -3.4], [-1, 5.3]]) pipe(b, [[s * 6.5, 0.72, z], [s * 5.98, 0.72, z]], 0.17, 0.25); // outfalls
  for (const s of [-1, 1]) pipe(b, [[s * 5.3, 2.05, -14.9], [s * 4.75, 2.05, -14.9], [s * 4.6, 2.05, -14.5]], 0.15, 0.2);
  // ---- departure bank: landing with steps, bronze door, stairs to the upper walk
  const L = RIVER.landing, lx = (L.x0 + L.x1) / 2, lw = L.x1 - L.x0;
  b.box('stone', lx, 1.42, (L.z0 + L.z1) / 2, lw, 0.86, L.z1 - L.z0, { color: PALE, b: 0.05 });
  b.add('stone', sheet(2, L.z0 + 0.05, L.z1 - 0.05, L.x0, L.x1 - 0.05, L.y + 0.006, 0.6), { color: FLOOR, kind: KIND.floor });
  b.box('metal', L.x1 + 0.01, 1.72, (L.z0 + L.z1) / 2, 0.04, 0.05, L.z1 - L.z0, { color: BRASS, b: 0, solid: false });
  for (let k = 0; k < 2; k++) {
    b.box('stone', lx, 1.3 + k * 0.11, L.z1 + 0.62 - k * 0.32, lw, 0.24 + k * 0.2, 0.36, { color: PALE, b: 0.035 });
    b.box('stone', L.x1 + 0.52 - k * 0.32, 1.3 + k * 0.11, (L.z0 + L.z1) / 2 + 0.2, 0.36, 0.24 + k * 0.2, L.z1 - L.z0 + 0.4, { color: PALE, b: 0.035 });
  }
  for (let k = 0; k < 7; k++) b.box('stone', -11.9, 1.6 + k * 0.13, -12.35 - k * 0.42, 2.0, 0.5 + k * 0.26, 0.44, { color: STONE, b: 0.03 });
  b.box('metal', -12.88, 2.85, -1.8, 0.12, 3.1, 2.5, { color: [BRONZE[0] * 0.55, BRONZE[1] * 0.55, BRONZE[2] * 0.55], kind: 0.1, solid: false });
  for (let k = 0; k < 9; k++) b.box('metal', -12.86, 2.85, -2.95 + k * 0.288, 0.16, 3.1, 0.2, { color: k % 2 ? BRONZE : COPPER, kind: 0.1, b: 0.06, solid: false }); // ribbed bronze leaves
  b.add('metal', gear(12, 0.42, 0.12), { at: [-12.76, 2.5, -1.8], rot: [0, Math.PI / 2, 0], color: BRASS });
  sconce(b, -1, 4.2, -4.9, GLOW.warm, LAMP);
  sconce(b, -1, 4.2, 0.65, GLOW.warm, LAMP);
  rail(b, -6.42, -13.2, -6.42, -9.35, 1.2);
  rail(b, -6.42, -6.5, -6.42, -2.75, 1.2);
  b.trim = true;
  arrival(b);
  banner(b, -11.75, 6.75, -10.7, 1.55, 3.1);
  banner(b, 11.75, 6.75, -11.4, 1.55, 3.1);
  b.trim = false;
  // bollards and mooring rings
  const bollard = lathe([[0.24, 0], [0.24, 0.07], [0.17, 0.12], [0.11, 0.2], [0.1, 0.46], [0.17, 0.52], [0.19, 0.58], [0.1, 0.64], [0.07, 0.7], [0.12, 0.76], [0.13, 0.84], [0.08, 0.93], [0, 0.96]], fine ? 14 : 9);
  for (const z of [-11.6, -10.1, -6.2, -4.9, -3.6, 3.2, 4.6, 6.0, 7.4]) b.add('metal', bollard, { at: [6.62, 1.2, z], color: BRASS });
  for (const z of [4.4, 7.2]) b.add('metal', bollard, { at: [-6.62, 1.2, z], color: BRASS });
  const ring = tube(Array.from({ length: 10 }, (_, i) => [Math.cos((i / 10) * 6.2832) * 0.17, Math.sin((i / 10) * 6.2832) * 0.17, 0] as const), 0.04, fine ? 18 : 10, 6, true);
  delete ring.uv;
  for (const [x, y, z] of [[-6.4, 1.93, 9], [6.4, 1.93, 9], ...POSTS.rope, ...POSTS.spare, ...POSTS.guide]) {
    const h = Math.max(0.12, y - 1.2 - 0.13);
    b.add('metal', lathe([[0.17, 0], [0.17, 0.06], [0.08, 0.1], [0.07, h - 0.1], [0.1, h - 0.05], [0.05, h]], 10), { at: [x, 1.2, z], color: BRONZE });
    b.add('metal', ring, { at: [x, y, z], rot: [0, 0.5, 0], color: BRASS });
  }
  const n = fine ? 18 : 11;
  const staves = (t: number) => { const g = lathe([[0.3, 0], [0.345, 0.12], [0.385, 0.32], [0.395, 0.47], [0.385, 0.62], [0.345, 0.82], [0.3, 0.94]], n, true); g.uv = g.uv!.map((v, i) => (i % 2 ? v * 0.5 + t : v * 2.4 + t)); return g; };
  const lid = lathe([[0.3, 0.94], [0.3, 0.9], [0, 0.9]], n), hoop = (h: number, q: number) => lathe([[q, h], [q + 0.014, h], [q + 0.014, h + 0.055], [q, h + 0.055]], n);
  ([[-12.0, 2.6, 0], [-12.05, 3.5, 0], [-11.2, 3.05, 0], [-12.0, 3.05, 0.95], [-12.0, 5.6, 0], [-11.3, 6.1, 0]] as const).forEach(([x, z, y], i) => {
    const at = [x, 1.2 + y, z] as const, rot = [0, i * 1.3, 0] as const, t = 0.75 + r() * 0.5, color: RGB = [TIMBER[0] * t, TIMBER[1] * t, TIMBER[2] * t];
    b.add('wood', staves(i * 0.17), { at, rot, color }); b.add('wood', lid, { at, rot, color });
    for (const [h, q] of [[0.05, 0.318], [0.26, 0.375], [0.62, 0.38], [0.84, 0.332]]) b.add('metal', hoop(h, q), { at, color: BRONZE, kind: 0.1 });
    b.walls.push([x - 0.3, at[1], z - 0.3, x + 0.3, at[1] + 0.94, z + 0.3]);
  });
  for (const [x, y, z, s] of [[12.1, 1.6, 6.4, 0.8], [12.2, 1.55, 5.5, 0.7]]) { // crates
    b.box('wood', x, y, z, s - 0.06, s - 0.06, s - 0.06, { color: OLD });
    for (const q of [-1, 1]) for (const w of [-1, 1]) { b.board('wood', x + q * s * 0.46, y, z + w * s * 0.46, 0.09, s, 0.09, 3 + q + w * 2, { color: TIMBER }); b.board('wood', x, y + q * s * 0.46, z + w * s * 0.46, s, 0.09, 0.09, 9 + q + w, { color: TIMBER }); }
  }
  b.shade();
  return b;
}
/** All the glass in one sheet: two triangles per window. */
export function glassGeometry() {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  for (const q of PANES) {
    const o = p.length / 3, s = q.axis === 'x' ? -Math.sign(q.at) : 1;
    for (const [u, v] of [[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1], [q.u0, q.v1]]) { if (q.axis === 'x') { p.push(q.at, v, u); n.push(s, 0, 0); } else { p.push(u, v, q.at); n.push(0, 0, s); } }
    i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(i);
  return g;
}
