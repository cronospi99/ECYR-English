/* What does not move in The Records Room: the walls of drawers, the booths with their horns, the window on the sea, pillars,
   the glass tubes' collars, ladders and lamps. Everything lands in a handful of meshes. Our own design. */
import * as THREE from 'three';
import { Builder, lathe, prism, raw, sheet, tube, type RGB, type Raw } from '../../../scene/builder';
import { KIND } from '../../../scene/materials';
import { BRASS, BRONZE, COPPER, DARK, FLOOR as WHITE, IRON, PALE, banner, fan, gauge, pipe, rail, rivets, type P3 } from '../../../scene/kit';
import { along, plate, strip, turned } from '../../../vault/solids';
import { BANK, BOOTH, CEILING, CELL, LAMPS, LIT, SIDE, WALL, WINDOW, tubePath } from './layout';

const GOLD: RGB = [0.74, 0.44, 0.15], WALNUT: RGB = [0.24, 0.125, 0.06], OAK: RGB = [0.33, 0.185, 0.09], GREEN: RGB = [0.045, 0.125, 0.09], FACE: P3 = [Math.PI / 2, 0, 0], CARD: RGB = [0.5, 0.42, 0.26];
const trace = <T extends THREE.Path>(o: T, pts: readonly (readonly [number, number])[]) => { pts.forEach(([x, y], i) => (i ? o.lineTo(x, y) : o.moveTo(x, y))); o.closePath(); return o; };
const extrude = (s: THREE.Shape, depth: number) => raw(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }));
/** Window of steps, wide and low, as the front of a theatre. */
const steps = (hw: number, y0: number, y1: number, g = 0): [number, number][] => { const s = hw * 0.2, t = 0.62; return [[-hw - g, y0 - g], [hw + g, y0 - g], [hw + g, y1 - t * 3 + g], [hw - s + g, y1 - t * 3 + g], [hw - s + g, y1 - t * 2 + g], [hw - s * 2 + g, y1 - t * 2 + g], [hw - s * 2 + g, y1 - t + g], [hw - s * 3 + g, y1 - t + g], [hw - s * 3 + g, y1 + g], [-hw + s * 3 - g, y1 + g], [-hw + s * 3 - g, y1 - t + g], [-hw + s * 2 - g, y1 - t + g], [-hw + s * 2 - g, y1 - t * 2 + g], [-hw + s - g, y1 - t * 2 + g], [-hw + s - g, y1 - t * 3 + g], [-hw - g, y1 - t * 3 + g]]; };

function shell(b: Builder, fine: boolean) {
  const { hw, y0, y1 } = WINDOW, s = trace(new THREE.Shape(), [[-SIDE, 0], [SIDE, 0], [SIDE, CEILING], [-SIDE, CEILING]]), far: [number, number, number, number][] = [[-17, 2.5, 1.9, 9.6], [17, 2.5, 1.9, 9.6]];
  s.holes.push(trace(new THREE.Path(), steps(hw, y0, y1))); for (const [x, w, a, c] of far) s.holes.push(trace(new THREE.Path(), steps(w, a, c).map(([p, q]) => [p + x, q])));
  b.add('stone', extrude(s, 0.4), { at: [0, 0, WALL - 0.4], color: [0.085, 0.12, 0.088] });
  for (const [x, w, a, c] of [[0, hw, y0, y1] as const, ...far]) {
    for (const [out, inn, d, col] of [[0.3, 0.1, 0.16, BRONZE], [0.1, -0.08, 0.28, BRASS]] as const) { const f = trace(new THREE.Shape(), steps(w, a, c, out)); f.holes.push(trace(new THREE.Path(), steps(w, a, c, inn))); b.add('metal', extrude(f, d), { at: [x, 0, WALL], color: col }); }
    const bar = (px: number, py: number, W: number, h: number, rz = 0) => b.box('metal', x + px, py, WALL - 0.14, W, h, 0.08, { rot: [0, 0, rz], color: BRONZE, kind: 0.08, b: 0, solid: false }), mid = c - 1.86;
    for (const k of [-2, -1, 0, 1, 2]) bar((k * w) / 3, (a + mid) / 2, 0.055, mid - a); for (let y = a + 1.25; y < mid - 0.3; y += 1.25) bar(0, y, w * 2, 0.045); bar(0, mid, w * 2, 0.12);
    for (let k = -4; k <= 4; k++) bar(Math.sin(k * 0.34) * 0.95, mid + Math.cos(k * 0.34) * 0.95, 0.05, 1.75, -k * 0.34); b.add('metal', prism(Array.from({ length: 15 }, (_, i) => [Math.cos((i / 14) * Math.PI) * 0.5, Math.sin((i / 14) * Math.PI) * 0.5] as const), 0.14), { at: [x, mid, WALL - 0.18], color: BRASS });
  }
  // floor, ceiling with beams and its border of brass
  b.add('stone', sheet(2, WALL, 24, -SIDE, SIDE, 0, fine ? 0.9 : 1.8), { color: WHITE, kind: KIND.floor });
  b.box('stone', 0, CEILING + 0.3, -0.8, SIDE * 2, 0.6, 9, { color: DARK, kind: KIND.marble }); for (const [y, t, c] of [[CEILING - 0.14, 0.16, BRASS], [CEILING - 0.4, 0.07, BRONZE]] as const) b.box('metal', 0, y, WALL + 0.14, SIDE * 2, t, 0.3, { color: c, solid: false });
  for (let x = -16; x <= 16; x += 4) b.box('metal', x, CEILING - 0.18, -0.9, 0.3, 0.44, 8, { color: BRONZE, kind: 0.16, b: 0.04 });
  for (const k of [-1, 1]) { b.box('stone', k * (SIDE - 0.2), CEILING / 2, 1.5, 0.6, CEILING, 13, { color: [0.06, 0.085, 0.062], solid: false });
    // the pillars that separate the booths from the drawers, and the drawers from the corridor
    for (const [x, w] of [[4.92, 0.8], [13.4, 1.1]] as const) {
      b.box('stone', k * x, CEILING / 2, -3.85, w, CEILING, 1.5, { color: DARK, kind: KIND.marble, b: 0.05 }); for (const q of x < 10 ? [0] : [-1, 0, 1]) b.box('metal', k * x + q * 0.3, CEILING / 2 + 0.6, -3.05, 0.11, CEILING - 1.8, 0.1, { color: q ? BRONZE : BRASS, b: 0.02, solid: false });
      for (const [y, t] of [[0.28, 0.56], [CEILING - 0.9, 0.18]]) b.box('metal', k * x, y, -3.82, w + 0.18, t, 1.62, { color: y < 1 ? BRONZE : BRASS, b: 0.04, solid: false }); b.box('metal', k * x, 0.6, -3.8, w + 0.22, 0.08, 1.66, { color: BRASS, b: 0.02, solid: false });
      for (let q = 0; q < 3; q++) b.add('metal', plate([[-0.26 + q * 0.07, 0], [0, -0.3 + q * 0.06], [0.26 - q * 0.07, 0], [0.26 - q * 0.07, 0.1], [0, -0.2 + q * 0.06], [-0.26 + q * 0.07, 0.1]], 0.06, 0.012), { at: [k * x, 1.35 + q * 0.3, -3.1], color: q & 1 ? BRONZE : BRASS });
    }
    banner(b, k * 17, 9.0, WALL + 0.55, 1.3, 3.6); rail(b, k * 14.4, -1.9, k * 21, -1.9, 0);
  }
}
/** Lamp of two drums on an arm, beside the pillars. */
function sconce(b: Builder, x: number, y: number, z: number) {
  const n = b.bevel ? 12 : 8; b.box('metal', x, y - 0.1, z - 0.34, 0.34, 1.7, 0.1, { color: BRONZE, solid: false }); b.box('metal', x, y - 0.05, z - 0.28, 0.18, 1.95, 0.1, { color: BRASS, solid: false });
  b.add('metal', lathe([[0.02, -0.42], [0.1, -0.28], [0.13, -0.14], [0.26, -0.05], [0.28, 0.02], [0.2, 0.05]], n), { at: [x, y - 0.45, z], color: BRASS }); b.add('metal', lathe([[0.26, 0], [0.23, 0.07], [0.12, 0.12], [0.1, 0.22], [0.03, 0.3], [0, 0.5]], n), { at: [x, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.16, -0.42], [0.21, -0.3], [0.21, 0.3], [0.16, 0.44]], n), { at: [x, y, z], color: [6.2, 2.8, 0.75], kind: LIT.warm }); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; b.box('metal', x + Math.cos(a) * 0.235, y, z + Math.sin(a) * 0.235, 0.025, 0.9, 0.025, { color: BRONZE, b: 0, solid: false }); }
}
function drum(b: Builder, x: number, y: number, z: number) {
  b.box('metal', x, (y + CEILING) / 2 + 0.3, z, 0.05, CEILING - y, 0.05, { color: BRONZE, b: 0, solid: false });
  for (const [q, r, h] of [[0, 0.44, 0.34], [0.35, 0.33, 0.26], [-0.27, 0.3, 0.25]]) { b.add('glow', lathe([[r * 0.94, 0], [r, h * 0.5], [r * 0.94, h]], 10), { at: [x, y + 0.3 + q, z], color: [3.4, 1.7, 0.58], kind: LIT.warm }); for (const e of [0, h]) b.add('metal', lathe([[0, e - 0.025], [r * 1.06, e - 0.025], [r * 1.06, e + 0.025], [0, e + 0.025]], 10), { at: [x, y + 0.3 + q, z], color: BRASS }); }
}
/** A wall of card drawers with its ladder. `s` = side. */
function bank(b: Builder, s: 1 | -1, fine: boolean) {
  const { x0, x1, y0, y1, z, cols, rows } = BANK, cx = (s * (x0 + x1)) / 2, w = x1 - x0;
  b.box('wood', cx, (y0 + y1) / 2, z - 0.55, w + 0.1, y1 - y0 + 0.1, 1.0, { color: [0.075, 0.042, 0.024], b: 0.02 });
  b.box('stone', cx, y0 / 2, z - 0.45, w + 0.2, y0, 1.2, { color: DARK, kind: KIND.marble, b: 0.03 }); b.box('metal', cx, y0 - 0.03, z + 0.12, w + 0.2, 0.07, 0.1, { color: BRASS, b: 0.015, solid: false }); b.box('wood', cx, y1 + 0.16, z - 0.4, w + 0.3, 0.3, 1.25, { color: WALNUT, b: 0.05 }); b.box('metal', cx, y1 + 0.05, z + 0.2, w + 0.3, 0.07, 0.1, { color: BRASS, b: 0.015, solid: false });
  const front = (i: number, j: number): Raw => { const near = j < 9 && fine; void i; return near ? plate([[-CELL.w / 2 + 0.03, -CELL.h / 2 + 0.03], [CELL.w / 2 - 0.03, -CELL.h / 2 + 0.03], [CELL.w / 2 - 0.03, CELL.h / 2 - 0.03], [-CELL.w / 2 + 0.03, CELL.h / 2 - 0.03]], 0.09, 0.022) : plate([[-CELL.w / 2 + 0.03, -CELL.h / 2 + 0.03], [CELL.w / 2 - 0.03, -CELL.h / 2 + 0.03], [CELL.w / 2 - 0.03, CELL.h / 2 - 0.03], [-CELL.w / 2 + 0.03, CELL.h / 2 - 0.03]], 0.07, 0.001); };
  const pull = turned([[0.03, 0], [0.03, 0.035], [0.05, 0.05], [0.045, 0.085], [0, 0.095]], fine ? 9 : 5, 0.006), frame = prism([[-0.17, -0.055], [0.17, -0.055], [0.17, 0.055], [-0.17, 0.055]], 0.016), card = prism([[-0.145, -0.036], [0.145, -0.036], [0.145, 0.036], [-0.145, 0.036]], 0.004);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = s * (x0 + (i + 0.5) * CELL.w), y = y0 + (j + 0.5) * CELL.h, q = ((i * 7 + j * 13 + (s > 0 ? 3 : 0)) % 9) / 9, tone: RGB = [OAK[0] * (0.62 + q * 0.5), OAK[1] * (0.6 + q * 0.5), OAK[2] * (0.6 + q * 0.5)], g = front(i, j);
    g.uv = []; for (let k = 0; k < g.p.length; k += 3) g.uv.push(q * 3.1 + g.p[k + 1] * 0.9, q * 5.3 + i * 0.37 + g.p[k] * 0.5); // the grain runs along the drawer
    b.add('wood', g, { at: [x, y, z - 0.05], color: tone });
    if (fine || j < 10) { b.add('metal', frame, { at: [x, y + 0.095, z + 0.035], color: BRASS, kind: -0.1 }); b.add('stone', card, { at: [x, y + 0.095, z + 0.051], color: CARD, kind: KIND.paint }); b.add('metal', pull, { at: [x, y - 0.075, z + 0.035], color: GOLD }); }
  }
  for (let i = 0; i <= cols; i += 2) b.box('metal', s * (x0 + i * CELL.w), (y0 + y1) / 2, z + 0.03, 0.06, y1 - y0, 0.09, { color: i % 4 ? BRONZE : BRASS, b: 0.012, solid: false });
  // rail and ladder
  const lx = s * 10.6, top = 6.6; b.add('metal', along('x', turned([[0.035, -w / 2], [0.035, w / 2], [0, w / 2]], 8, 0)), { at: [cx, top, z + 0.34], color: BRASS }); for (let k = 0; k <= 4; k++) b.box('metal', s * (x0 + (k * w) / 4), top, z + 0.2, 0.05, 0.07, 0.3, { color: BRONZE, b: 0, solid: false });
  const lean = Math.atan2(1.05, top), M = new THREE.Matrix4().makeRotationX(-lean).setPosition(lx, 0, z + 1.42), len = Math.hypot(1.05, top) + 0.1;
  for (const e of [-1, 1]) { const g = lathe([[0, 0], [0.035, 0], [0.03, len], [0, len]], 7); b.add('wood', g, { matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(e * 0.3, 0, 0)), color: WALNUT }); b.add('metal', lathe([[0.03, 0], [0.05, 0.02], [0.05, 0.16], [0.035, 0.18]], 8), { matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(e * 0.3, 0, 0)), color: BRASS }); b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.02, 6, 12)), { at: [lx + e * 0.3, top, z + 0.34], rot: [0, Math.PI / 2, 0], color: BRASS }); }
  for (let y = 0.45; y < len - 0.3; y += 0.42) b.add('metal', along('x', turned([[0.02, -0.3], [0.02, 0.3], [0, 0.3]], 6, 0)), { matrix: M.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, 0)), color: BRONZE });
}
/** One booth: a niche lined with green marble, the counter with its horn and two sockets, the frame and the sign for the lamp. */
function booth(b: Builder, i: number, fine: boolean) {
  const { w, sill, top, front, back, floor } = BOOTH, x = BOOTH.xs[i], hw = w / 2, d = front - back, n = fine ? 30 : 16;
  b.box('stone', x, (floor + top) / 2, back - 0.05, w + 0.3, top + 0.3, 0.12, { color: [0.055, 0.12, 0.09], kind: KIND.marble, b: 0, solid: false }); for (const s of [-1, 1]) b.box('stone', x + s * (hw + 0.03), (top + 0.4) / 2, (front + back) / 2, 0.1, top + 0.4, d, { color: [0.05, 0.1, 0.075], kind: KIND.marble, b: 0 });
  b.box('stone', x, floor - 0.06, (front + back) / 2, w, 0.1, d, { color: DARK, b: 0 }); b.box('metal', x, top + 0.36, (front + back) / 2, w, 0.06, d, { color: BRONZE, b: 0 });
  // light of the booth: a fan of glass over the head of the witness and two bars
  for (let k = -3; k <= 3; k++) { const a = k * 0.34; b.add('glow', strip([Math.sin(a) * 0.3, Math.cos(a) * 0.3], [Math.sin(a) * 0.74, Math.cos(a) * 0.74], 0.1, 0.04, 0.008), { at: [x, top - 0.72, back + 0.04], color: [1.9, 0.85, 0.24], kind: LIT.booth[i] }); }
  b.box('glow', x, (sill + top) / 2 - 0.3, back + 0.03, w - 0.62, top - sill - 1.0, 0.02, { color: [0.62, 0.3, 0.095], kind: LIT.booth[i], b: 0, solid: false }); for (const q of [-1, 0, 1]) b.box('metal', x + q * 0.33, (sill + top) / 2 - 0.3, back + 0.06, 0.03, top - sill - 1.0, 0.03, { color: BRONZE, b: 0, solid: false }); // alabaster behind the witness
  for (const s of [-1, 1]) b.box('glow', x + s * (hw - 0.16), (sill + top) / 2 - 0.2, back + 0.05, 0.05, top - sill - 0.9, 0.04, { color: [1.7, 0.8, 0.24], kind: LIT.booth[i], b: 0, solid: false });
  // counter: marble with a frame, and the horn that comes out of it
  b.box('stone', x, sill / 2 + 0.02, front - 0.1, w, sill - 0.04, 0.34, { color: GREEN, kind: KIND.marble, b: 0.03 }); b.box('wood', x, sill + 0.03, front - 0.02, w + 0.02, 0.09, 0.62, { color: WALNUT, b: 0.025 }); b.box('metal', x, sill - 0.05, front + 0.1, w, 0.06, 0.08, { color: BRASS, b: 0.015, solid: false }); b.box('metal', x, 0.16, front + 0.1, w, 0.3, 0.08, { color: BRONZE, b: 0.02, solid: false });
  const hx = x, hy = BOOTH.hornY, hz = front + 0.09;
  b.add('metal', turned([[0.36, 0], [0.36, 0.04], [0.3, 0.07], [0.1, 0.07]], n, 0.012), { at: [hx, hy, hz], color: BRONZE }); b.add('metal', turned([[0.1, 0.05], [0.075, 0.12], [0.075, 0.2], [0.1, 0.3], [0.17, 0.39], [0.3, 0.45], [0.315, 0.465], [0.3, 0.475], [0.16, 0.41], [0.085, 0.31], [0.05, 0.2], [0, 0.18]], n, 0.006), { at: [hx, hy, hz], color: BRASS, kind: -0.2 });
  for (let k = 0; k < 8; k++) b.add('metal', strip([0, 0.1], [0, 0.285], 0.014, 0.01, 0.002), { matrix: new THREE.Matrix4().makeRotationZ((k / 8) * Math.PI * 2 + 0.2).premultiply(new THREE.Matrix4().makeTranslation(hx, hy, hz + 0.452)), color: COPPER });
  for (const s of [-1, 1]) { b.add('metal', turned([[0.1, 0], [0.1, 0.03], [0.065, 0.055], [0.045, 0.055], [0.045, 0.02], [0, 0.02]], fine ? 18 : 10, 0.006), { at: [hx + s * 0.66, hy + 0.1, hz], color: BRASS }); b.add('metal', turned([[0.04, 0.021], [0, 0.021]], 10, 0), { at: [hx + s * 0.66, hy + 0.1, hz], color: [0.01, 0.01, 0.01], kind: -2 }); b.box('metal', hx + s * 0.66, hy - 0.12, hz + 0.02, 0.3, 0.1, 0.03, { color: BRONZE, b: 0.01, solid: false }); }
  // posts and arch of steps with a small sun
  const c = 0.42, out: [number, number][] = [[-hw - 0.12, sill], [-hw - 0.12, top - c + 0.3], [-hw + c - 0.12, top + 0.3], [hw - c + 0.12, top + 0.3], [hw + 0.12, top - c + 0.3], [hw + 0.12, sill]], inn: [number, number][] = [[hw - 0.02, sill], [hw - 0.02, top - c], [hw - c - 0.02, top], [-hw + c + 0.02, top], [-hw + 0.02, top - c], [-hw + 0.02, sill]];
  b.add('metal', plate([...out, ...inn], 0.16, 0.025), { at: [x, 0, front], color: GOLD, kind: 0.02 }); b.add('metal', plate([...out.map(([p, q]) => [p * 0.94, q - 0.1] as [number, number]), ...inn.map(([p, q]) => [p * 1.03, q + 0.03] as [number, number])], 0.2, 0.02), { at: [x, 0, front], color: BRONZE });
  if (fine) for (const s of [-1, 1]) rivets(b, [x + s * (hw + 0.05), sill + 0.25, front + 0.17], [x + s * (hw + 0.05), top - 0.25, front + 0.17], 7, FACE, BRASS);
  // plate and cup of the lamp
  b.add('metal', plate([[-0.62, top + 0.34], [0.62, top + 0.34], [0.5, top + 0.52], [0.28, top + 0.52], [0.2, top + 0.84], [-0.2, top + 0.84], [-0.28, top + 0.52], [-0.5, top + 0.52]], 0.14, 0.02), { at: [x, 0, front + 0.02], color: BRASS }); for (let k = -3; k <= 3; k++) if (k) b.add('metal', strip([Math.sin(k * 0.42) * 0.26, Math.cos(k * 0.42) * 0.26], [Math.sin(k * 0.42) * 0.56, Math.cos(k * 0.42) * 0.56], 0.07, 0.05, 0.012), { at: [x, BOOTH.lampY, front + 0.03], color: k & 1 ? BRONZE : BRASS });
  b.add('metal', turned([[0.24, 0], [0.24, 0.1], [0.19, 0.14], [0.16, 0.12]], n, 0.012), { at: [x, BOOTH.lampY, front + 0.1], color: BRASS, kind: -0.15 });
}
/** Lintel over the four booths, with dials, and the collars and brackets that hold the glass tubes. */
function works(b: Builder, fine: boolean) {
  const z = BOOTH.front; b.box('stone', 0, 4.42, -3.8, 9.1, 0.34, 1.5, { color: DARK, kind: KIND.marble, b: 0.04 }); b.box('metal', 0, 4.63, -3.72, 9.2, 0.1, 1.62, { color: BRASS, b: 0.025, solid: false }); b.box('metal', 0, 4.25, -3.76, 9.1, 0.06, 1.56, { color: BRONZE, b: 0.015, solid: false });
  b.box('stone', 0, 2.3, -4.62, 9.6, 4.5, 0.1, { color: DARK, b: 0 }); for (const x of [-2.36, 0, 2.36]) { b.box('stone', x, 2.1, -3.75, 0.24, 4.3, 1.62, { color: DARK, kind: KIND.marble, b: 0.03 }); b.box('metal', x, 2.35, -2.91, 0.1, 4.0, 0.1, { color: BRASS, b: 0.02, solid: false }); }
  for (const x of BOOTH.xs) { b.box('stone', x, 3.92, -3.12, 2.14, 0.72, 0.2, { color: GREEN, kind: KIND.marble, b: 0.03 }); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box('metal', x + s * (0.99 - k * 0.09), 3.92, -3.0, 0.03, 0.6 - k * 0.12, 0.04, { color: k & 1 ? BRONZE : BRASS, b: 0.008, solid: false }); }
  for (const x of [-2.36, 2.36]) gauge(b, x, 4.05, z + 0.12, 0.2, x * 0.3); fan(b, 0, 4.66, z - 0.25, 0, 0.62, 9); for (const x of [-3.54, 3.54]) fan(b, x, 4.66, z - 0.3, 0, 0.4, 7);
  b.box('stone', 0, 0.09, -2.55, 9.5, 0.18, 1.0, { color: PALE, b: 0.03 }); b.box('metal', 0, 0.17, -2.06, 9.5, 0.05, 0.05, { color: BRASS, b: 0.01, solid: false });
  for (const s of [-1, 1] as const) {
    const c = new THREE.CatmullRomCurve3(tubePath(s).map((p) => new THREE.Vector3(...p))), up = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), ring = turned([[0.15, -0.06], [0.2, -0.05], [0.2, 0.05], [0.15, 0.06]], fine ? 18 : 10, 0.01);
    for (let k = 0; k <= 12; k++) { const t = 0.02 + (k / 12) * 0.97, p = c.getPointAt(t), M = new THREE.Matrix4().makeRotationFromQuaternion(q.setFromUnitVectors(up, c.getTangentAt(t))).setPosition(p); b.add('metal', ring, { matrix: M, color: k % 2 ? BRASS : COPPER, kind: -0.05 }); }
    b.box('metal', s * 4.92, 3.05, -1.45, 0.06, 0.06, 3.0, { color: BRONZE, b: 0, solid: false }); for (const x of [7.2, 9.6, 12]) b.box('metal', s * x, 4.5, BANK.z + 0.24, 0.06, 0.08, 0.5, { color: BRONZE, b: 0, solid: false });
    b.add('metal', lathe([[0, -0.42], [0.1, -0.36], [0.22, -0.16], [0.22, 0.16], [0.1, 0.36], [0, 0.42]], 14), { at: [s * 5.42, 0.95, 0.2], color: COPPER, kind: 0.05 }); pipe(b, [[s * 5.42, 0, 0.2], [s * 5.42, 1.5, 0.2], [s * 5.1, 1.75, 0.16]], 0.06, 0.08, COPPER); gauge(b, s * 5.42, 0.98, 0.42, 0.14, s * 0.8);
  }
  void tube;
}
export function buildHall(fine: boolean) {
  const b = new Builder(fine); shell(b, fine); for (const s of [-1, 1] as const) bank(b, s, fine); for (let i = 0; i < 4; i++) booth(b, i, fine); works(b, fine);
  for (const l of LAMPS) if (l.group === 'city' && l.x) sconce(b, l.x, 3.65, l.z); else if (l.group === 'deck' && Math.abs(l.x) > 2) drum(b, l.x, l.y0, l.z);
  void IRON; b.shade(2.2, fine ? 13 : 8); return b;
}
