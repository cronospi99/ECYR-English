/* The two walls of the archive. From the floor up: a plinth, a row of deep drawers, the card drawers (some left ajar), a lit
   niche with ledgers and tied papers, open shelves at the far end, and a walkway with its rail over the tubes. */
import * as THREE from 'three';
import { bevelBox, lathe, random, raw, tube, type Builder, type RGB, type Raw } from '../../../scene/builder';
import { BRASS, BRONZE, DARK, IRON, rail } from '../../../scene/kit';
import { KIND } from '../../../scene/materials';
import { along, plate, strip, turned, type P2 } from '../../../vault/solids';
import { AJAR, BANK, BAY, CELL, LIT, isDrawer } from './layout';
import { FACE, GOLD, MANILA, OAK, PAPER, WALNUT, bundle, dome, filebox, ledgers, plain } from './shapes';

const { x0, x1, y0, y1, z, cols } = BANK, W = x1 - x0, BAYS = cols / 2, BW = W / BAYS;
const rect = (w: number, h: number): P2[] => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
/** Front of a drawer: a frame, a field that stands out, a holder with its card and a cup to pull. Origin in the middle of its face. */
function drawer(b: Builder, x: number, y: number, at: number, w: number, h: number, tone: RGB, grain: number, fine: boolean, pulls: readonly number[] = [0]) {
  const wood = (g: Raw, dz: number, k: number) => { g.uv = []; for (let q = 0; q < g.p.length; q += 3) g.uv.push(grain * 3.1 + g.p[q + 1] * 0.9, grain * 5.3 + g.p[q] * 0.5); b.add('wood', g, { at: [x, y, at + dz], color: [tone[0] * k, tone[1] * k, tone[2] * k] }); };
  wood(plate(rect(w, h), 0.075, fine ? 0.016 : 0.001), -0.05, 0.86); if (fine) wood(plate(rect(w - 0.13, h - 0.12), 0.022, 0.014), 0.025, 1.12);
  const face = fine ? 0.045 : 0.025;
  b.add('metal', plate(rect(0.34, 0.118), 0.02, 0.006, [rect(0.288, 0.074)]), { at: [x, y + 0.095, at + face], color: GOLD, kind: -0.12 }); b.add('rope', plain(plate(rect(0.29, 0.076), 0.006, 0.001)), { at: [x, y + 0.095, at + face], color: [PAPER[0] * 0.72, PAPER[1] * 0.72, PAPER[2] * 0.72], kind: 0.9 });
  for (const q of pulls) { b.add('metal', turned([[0.088, 0], [0.082, 0.024], [0.055, 0.046], [0, 0.052]], fine ? 9 : 5, 0.004, 0, Math.PI), { at: [x + q, y - 0.115, at + face], color: BRASS, kind: -0.05 }); b.add('metal', bevelBox(0.19, 0.014, 0.05, 0), { at: [x + q, y - 0.118, at + face + 0.012], color: BRONZE }); }
}
const toneOf = (k: number): RGB => [OAK[0] * (0.58 + k * 0.5), OAK[1] * (0.56 + k * 0.5), OAK[2] * (0.56 + k * 0.5)];

function drawers(b: Builder, s: 1 | -1, fine: boolean) {
  const mix = (i: number, j: number) => ((i * 7 + j * 13 + (s > 0 ? 3 : 0)) % 9) / 9;
  for (let i = 0; i < cols; i++) for (let j = BAY.rows[0]; j <= BAY.rows[1]; j++) if (isDrawer(s, i, j)) drawer(b, s * (x0 + (i + 0.5) * CELL.w), y0 + (j + 0.5) * CELL.h, z, CELL.w - 0.05, CELL.h - 0.04, toneOf(mix(i, j)), mix(i, j), fine);
  // the ones somebody left open: their box, the cards inside and one card that stands out
  AJAR.forEach(([side, i, j, out], n) => {
    if (side !== s) return; const x = s * (x0 + (i + 0.5) * CELL.w), y = y0 + (j + 0.5) * CELL.h, w = CELL.w - 0.05, h = CELL.h - 0.04, r = random(n * 31 + 7), dark: RGB = [0.13, 0.066, 0.032];
    b.box('wood', x, y, z - 0.06, w, h, 0.02, { color: [0.012, 0.007, 0.004], b: 0, solid: false }); drawer(b, x, y, z + out, w, h, toneOf(mix(i, j)), mix(i, j), fine);
    for (const q of [-1, 1]) b.box('wood', x + q * (w / 2 - 0.03), y - 0.03, z + out / 2 - 0.02, 0.03, h - 0.1, out, { color: dark, b: 0, solid: false }); b.box('wood', x, y - h / 2 + 0.03, z + out / 2 - 0.02, w - 0.05, 0.02, out, { color: dark, b: 0, solid: false });
    const cards = Math.max(3, Math.round(out * (fine ? 26 : 12))); for (let k = 0; k < cards; k++) { const up = r() > 0.78 ? 0.05 : 0; b.add('rope', plain(bevelBox(w - 0.13 - r() * 0.03, h - 0.12, 0.008, 0)), { at: [x + (r() - 0.5) * 0.02, y - 0.005 + r() * 0.012 + up, z + out - 0.07 - (k / cards) * (out - 0.04)], rot: [-0.12 - r() * 0.05, 0, (r() - 0.5) * 0.02], color: k % 4 === 1 ? MANILA : [PAPER[0] * (0.8 + r() * 0.3), PAPER[1] * (0.8 + r() * 0.3), PAPER[2] * (0.8 + r() * 0.3)], kind: 0.9 }); }
  });
}
/** Two rows of deep drawers in one bay, or a cupboard of lattice with rolled plans. */
function low(b: Builder, s: 1 | -1, bay: number, fine: boolean) {
  const cx = s * (x0 + (bay + 0.5) * BW), y = y0, h = CELL.h * 2;
  if (bay % 2 === 0) { for (const j of [0, 1]) drawer(b, cx, y + (j + 0.5) * CELL.h, z, BW - 0.14, CELL.h - 0.04, toneOf(((bay * 3 + j * 5) % 7) / 7), bay + j * 0.4, fine, [-0.48, 0.48]); return; }
  const w = BW - 0.14, hh = h - 0.05, r = random(bay * 11 + s); b.box('wood', cx, y + h / 2, z - 0.07, w, hh, 0.02, { color: [0.014, 0.008, 0.005], b: 0, solid: false });
  for (let k = 0; k < 9; k++) { const R = 0.05 + r() * 0.035, px = cx - w / 2 + 0.16 + k * ((w - 0.3) / 8), py = y + 0.1 + R + (k % 3) * 0.17; b.add('rope', plain(turned([[R, -0.05], [R, 0.02], [R * 0.55, 0.02], [R * 0.5, -0.03], [0, -0.03]], fine ? 10 : 6, 0.004)), { at: [px, py, z - 0.02], color: k % 3 ? PAPER : MANILA, kind: 0.9 }); }
  for (const q of [-1, 1]) { const dx = cx + (q * w) / 4, dw = w / 2 - 0.01; b.add('wood', plate(rect(dw, hh), 0.05, 0.014, [rect(dw - 0.16, hh - 0.18)]), { at: [dx, y + h / 2, z - 0.015], color: [0.3, 0.16, 0.075] });
    const a = dw - 0.16, c = hh - 0.18; for (let k = -3; k <= 3; k++) for (const t of [-1, 1]) { const sx = (k * a) / 4, lim = a / 2, p0 = Math.max(-lim, Math.min(lim, sx - (t * c) / 2)), p1 = Math.max(-lim, Math.min(lim, sx + (t * c) / 2)); if (Math.abs(p1 - p0) < 0.03) continue; b.add('metal', strip([p0, ((p0 - sx) / t) * 1], [p1, ((p1 - sx) / t) * 1], 0.016, t > 0 ? 0.014 : 0.02, 0.003), { at: [dx, y + h / 2, z + 0.004], color: t > 0 ? BRASS : BRONZE }); }
    b.add('metal', dome(0.03, 0.04, fine ? 10 : 6), { at: [cx + q * 0.055, y + h / 2, z + 0.035], rot: FACE, color: GOLD }); }
}
/** A recess with its own small lamp: ledgers, tied papers and a shelf to write on. */
function niche(b: Builder, s: 1 | -1, fine: boolean) {
  const { bay, rows } = BAY.niche, cx = s * (x0 + (bay + 0.5) * BW), a = y0 + rows[0] * CELL.h, h = CELL.h * rows.length, w = BW - 0.1, d = 0.46, back = z - d;
  b.box('wood', cx, a + h / 2, back, w, h, 0.03, { color: [0.24, 0.115, 0.05], b: 0, solid: false }); for (const q of [-1, 1]) b.box('wood', cx + q * (w / 2 - 0.01), a + h / 2, z - d / 2, 0.03, h, d, { color: [0.22, 0.11, 0.05], b: 0, solid: false }); for (const y of [a + 0.01, a + h - 0.01]) b.box('wood', cx, y, z - d / 2, w, 0.03, d, { color: [0.26, 0.13, 0.058], b: 0, solid: false });
  b.add('metal', plate(rect(w + 0.02, h), 0.035, 0.01, [rect(w - 0.07, h - 0.09)]), { at: [cx, a + h / 2, z], color: BRONZE, kind: 0 });
  // shelf that slides out, and the light under the head of the recess
  b.box('wood', cx, a + 0.05, z + 0.11, w - 0.12, 0.035, 0.34, { color: WALNUT, b: 0.012, solid: false }); b.box('metal', cx, a + 0.05, z + 0.285, w - 0.12, 0.04, 0.016, { color: BRASS, b: 0.005, solid: false });
  b.add('metal', along('x', turned([[0.05, -0.34], [0.05, 0.34]], fine ? 10 : 6, 0, -0.5, Math.PI - 0.5)), { at: [cx, a + h - 0.11, z - 0.12], color: BRASS }); b.add('glow', along('x', turned([[0.03, -0.32], [0.03, 0.32]], 8, 0)), { at: [cx, a + h - 0.125, z - 0.12], color: [3.6, 1.9, 0.72], kind: LIT.warm });
  const by = a + 0.03, lo = cx - w / 2 + 0.05, mid = lo + w * 0.56;
  ledgers(b, lo, mid, by, z - 0.08, 0.66, 21 + s, { deep: 0.3 }); bundle(b, [mid + 0.3, by, z - 0.18], 0.12, 0.44, 0.15, 0.3, 5 + s); bundle(b, [mid + 0.27, by + 0.165, z - 0.2], -0.16, 0.4, 0.12, 0.28, 9 + s); filebox(b, [mid + 0.3, by + 0.3, z - 0.21], 0.05, 0.4, 0.24, 0.26, [0.03, 0.085, 0.062]);
  // on the sliding shelf: an open ledger on one side of the room, a magnifier on the other
  const sy = a + 0.07; if (s < 0) { for (const q of [-1, 1]) b.add('rope', plain(bevelBox(0.2, 0.02, 0.24, 0.006)), { at: [cx + q * 0.1, sy + 0.014, z + 0.13], rot: [0, 0, q * 0.07], color: PAPER, kind: 0.9 }); b.add('rope', plain(bevelBox(0.43, 0.01, 0.26, 0)), { at: [cx, sy, z + 0.13], color: [0.1, 0.045, 0.02], kind: 0.5 }); }
  else { b.add('metal', raw(new THREE.TorusGeometry(0.06, 0.009, 5, fine ? 18 : 10)), { at: [cx - 0.1, sy + 0.01, z + 0.14], rot: FACE, color: BRASS }); b.add('wood', lathe([[0.01, 0], [0.016, 0.05], [0.012, 0.14], [0, 0.15]], 7), { at: [cx - 0.04, sy + 0.012, z + 0.13], rot: [0, 0, -Math.PI / 2], color: WALNUT }); bundle(b, [cx + 0.34, sy, z + 0.13], 0.3, 0.3, 0.06, 0.2, 3); }
}
/** The bay at the far end: open shelves with boxes and bundles. */
function files(b: Builder, s: 1 | -1) {
  const bay = BAY.files.bay, cx = s * (x0 + (bay + 0.5) * BW), a = y0 + BAY.rows[0] * CELL.h, w = BW - 0.12, n = 3, h = (CELL.h * 5) / n, d = 0.5, r = random(40 + s);
  b.box('wood', cx, a + (h * n) / 2, z - d, w, h * n, 0.03, { color: [0.06, 0.032, 0.017], b: 0, solid: false });
  for (let j = 0; j <= n; j++) b.box('wood', cx, a + j * h, z - d / 2, w, 0.045, d + 0.06, { color: WALNUT, b: 0.01, solid: false });
  for (let j = 0; j < n; j++) { const y = a + j * h + 0.022, lo = cx - w / 2 + 0.03; if ((j + (s > 0 ? 1 : 0)) % 2) { for (let k = 0; k < 3; k++) filebox(b, [lo + 0.27 + k * 0.5, y, z - 0.24], (r() - 0.5) * 0.12, 0.44, 0.42 + r() * 0.14, 0.34, k % 2 ? [0.12, 0.055, 0.026] : [0.03, 0.085, 0.062]); } else { ledgers(b, lo, lo + w * 0.5, y, z - 0.1, 0.72, 60 + j + s); for (let k = 0; k < 3; k++) bundle(b, [lo + w * 0.76, y + k * 0.17, z - 0.22], (r() - 0.5) * 0.3, 0.5, 0.15, 0.32, j * 7 + k); } }
}
/** Ladder on its rail: two stiles, rungs, wheels below and hooks above. */
function ladder(b: Builder, lx: number, fine: boolean) {
  const foot = z + 1.72, head = z + 1.16, top = BAY.walk + 0.34, lean = Math.atan2(foot - head, top), len = Math.hypot(foot - head, top), M = new THREE.Matrix4().makeRotationX(-lean).setPosition(lx, 0, foot), T = new THREE.Matrix4(), put = (name: string, g: Raw, x: number, y: number, q: number, color: RGB) => b.add(name, g, { matrix: new THREE.Matrix4().copy(M).multiply(T.makeTranslation(x, y, q)), color });
  for (const e of [-1, 1]) {
    put('wood', bevelBox(0.055, len - 0.1, 0.1, fine ? 0.012 : 0), e * 0.29, len / 2 + 0.06, 0, [0.36, 0.19, 0.085]); put('metal', bevelBox(0.075, 0.14, 0.12, 0.01), e * 0.29, 0.16, 0, BRASS);
    b.add('metal', along('x', turned([[0.085, -0.02], [0.085, 0.02], [0.03, 0.03], [0, 0.03]], fine ? 16 : 8, 0.006)), { at: [lx + e * 0.34, 0.085, foot - 0.02], color: BRONZE }); b.add('metal', raw(new THREE.TorusGeometry(0.06, 0.016, 5, fine ? 12 : 7, 4.2)), { at: [lx + e * 0.29, top + 0.0, head - 0.02], rot: [0, Math.PI / 2, 0], color: GOLD });
  }
  for (let y = 0.42; y < len - 0.15; y += 0.38) { put('wood', bevelBox(0.53, 0.028, 0.085, fine ? 0.006 : 0), 0, y, 0, [0.34, 0.18, 0.08]); if (fine) put('metal', bevelBox(0.5, 0.01, 0.012, 0), 0, y + 0.016, 0.042, BRASS); }
}
/** The walkway over the tubes: a slab with a brass edge, hangers, the rail, and what was left on it. */
function walkway(b: Builder, s: 1 | -1, fine: boolean) {
  const a = 5.34, c = 12.9, cx = (s * (a + c)) / 2, w = c - a, y = BAY.walk, out = z + 1.1;
  b.box('metal', cx, y + 0.06, (z + out) / 2, w, 0.1, out - z, { color: IRON, kind: 0.1, b: 0.02 }); b.box('wood', cx, y + 0.13, (z + out) / 2, w, 0.04, out - z - 0.06, { color: [0.16, 0.08, 0.038], b: 0, solid: false });
  b.box('wood', cx, y + 0.04, out + 0.02, w, 0.22, 0.04, { color: [0.15, 0.073, 0.034], b: 0.01, solid: false }); for (const q of [-0.05, 0.13]) b.box('metal', cx, y + q, out + 0.045, w, 0.022, 0.02, { color: GOLD, b: 0.005, solid: false });
  b.add('metal', along('x', turned([[0.022, -w / 2], [0.022, w / 2]], 8, 0)), { at: [cx, y + 0.32, out - 0.02], color: BRASS }); rail(b, s * (a + 0.1), out - 0.08, s * (c - 0.1), out - 0.08, y + 0.14);
  for (let k = 0; k <= BAYS; k++) { // consoles: a scroll against the pier
    const x = s * (x0 + k * BW); b.add('metal', plate([[0, 0], [0.52, 0], [0.5, -0.07], [0.3, -0.1], [0.14, -0.2], [0.08, -0.36], [0, -0.42]], 0.06, 0.012), { at: [x + 0.03, y, z + 0.04], rot: [0, -Math.PI / 2, 0], color: BRONZE }); b.add('metal', turned([[0.05, 0], [0.05, 0.09], [0.02, 0.1], [0, 0.1]], fine ? 12 : 7, 0.006), { matrix: new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x - 0.05, y - 0.12, z + 0.2), color: GOLD });
  }
  const f = y + 0.15; filebox(b, [s * 6.5, f, z + 0.62], 0.2, 0.5, 0.36, 0.36, [0.12, 0.055, 0.026]); filebox(b, [s * 7.1, f, z + 0.56], -0.1, 0.46, 0.4, 0.36, [0.03, 0.085, 0.062]); bundle(b, [s * 6.52, f + 0.37, z + 0.6], -0.2, 0.42, 0.14, 0.3, 4);
}
/** What is over the walkway: shelves of ledgers, seen from below and from afar. */
function upper(b: Builder, s: 1 | -1, fine: boolean) {
  const a = BAY.walk + 0.2, n = 4, h = (y1 - a) / n; b.box('wood', (s * (x0 + x1)) / 2, (a + y1) / 2, z - 0.42, W, y1 - a, 0.04, { color: [0.05, 0.027, 0.015], b: 0, solid: false });
  for (let j = 0; j <= n; j++) b.box('wood', (s * (x0 + x1)) / 2, a + j * h, z - 0.2, W, 0.06, 0.46, { color: WALNUT, b: 0.012, solid: false });
  for (let j = 0; j < n; j++) for (let k = 0; k < BAYS; k++) { const cx = s * (x0 + (k + 0.5) * BW), y = a + j * h + 0.03, lo = cx - BW / 2 + 0.1; if (j > 1 && !fine) continue; if ((j + k) % 3 === 2) for (let q = 0; q < 3; q++) filebox(b, [lo + 0.28 + q * 0.5, y, z - 0.2], 0, 0.45, 0.62 + (q % 2) * 0.2, 0.3, q % 2 ? [0.10, 0.05, 0.025] : [0.03, 0.085, 0.062]); else ledgers(b, lo, lo + BW - 0.2, y, z - 0.06, h * 0.78, j * 17 + k * 5 + s, { full: 0.93 }); }
}
/** On the floor before the wall: boxes that wait on the left, a trolley with ledgers on the right. */
function waiting(b: Builder, s: 1 | -1, fine: boolean) {
  const q = z + 0.75;
  if (s < 0) { filebox(b, [-7.35, 0, q], 0.14, 0.66, 0.46, 0.46, [0.12, 0.055, 0.026]); filebox(b, [-7.38, 0.465, q - 0.02], -0.08, 0.58, 0.42, 0.42, [0.03, 0.085, 0.062]); filebox(b, [-6.58, 0, q + 0.06], -0.24, 0.6, 0.42, 0.42, [0.14, 0.075, 0.032]); bundle(b, [-6.58, 0.425, q + 0.06], 0.3, 0.46, 0.16, 0.34, 8); return; }
  const cx = 7.15, w = 1.1, d = 0.48, n = fine ? 16 : 8; for (const y of [0.3, 0.82]) { b.box('wood', cx, y, q, w, 0.04, d, { color: WALNUT, b: 0.012, solid: false }); b.box('metal', cx, y + 0.06, q + d / 2, w, 0.02, 0.02, { color: BRASS, b: 0, solid: false }); }
  for (const e of [-1, 1]) for (const g of [-1, 1]) { b.add('metal', lathe([[0.018, 0.14], [0.018, 1.02], [0.03, 1.04], [0, 1.07]], 7), { at: [cx + e * (w / 2 - 0.02), 0, q + g * (d / 2 - 0.02)], color: BRASS }); b.add('metal', turned([[0.09, -0.014], [0.09, 0.014], [0.03, 0.022], [0, 0.022]], n, 0.005), { at: [cx + e * (w / 2 - 0.02), 0.09, q + g * (d / 2 - 0.02)], color: IRON }); }
  b.add('metal', tube([[cx + w / 2, 0.84, q - 0.2], [cx + w / 2 + 0.16, 1.02, q - 0.2], [cx + w / 2 + 0.16, 1.02, q + 0.2], [cx + w / 2, 0.84, q + 0.2]], 0.014, 12, 5), { color: BRASS });
  ledgers(b, cx - w / 2 + 0.06, cx + w / 2 - 0.06, 0.32, q + 0.16, 0.42, 77); ledgers(b, cx - w / 2 + 0.06, cx + 0.05, 0.84, q + 0.16, 0.4, 78); bundle(b, [cx + 0.28, 0.84, q], 0.2, 0.36, 0.16, 0.28, 12);
}
export function buildArchive(b: Builder, s: 1 | -1, fine: boolean) {
  const cx = (s * (x0 + x1)) / 2, wall = BAY.walk - y0;
  // carcass: a dark back with the recesses in front of it
  b.box('wood', cx, y0 + wall / 2, z - 0.8, W + 0.1, wall + 0.1, 0.5, { color: [0.075, 0.042, 0.024], b: 0 });
  for (let k = 0; k < BAYS; k++) { if (k === BAY.files.bay) { b.box('wood', s * (x0 + (k + 0.5) * BW), y0 + CELL.h, z - 0.3, BW, CELL.h * 2, 0.46, { color: [0.05, 0.027, 0.015], b: 0 }); continue; }
    const x = s * (x0 + (k + 0.5) * BW), inNiche = k === BAY.niche.bay, a = y0 + CELL.h * BAY.niche.rows[0], c = a + CELL.h * BAY.niche.rows.length, t = y0 + wall; for (const [p, q] of inNiche ? [[y0, a], [c, t]] : [[y0, t]]) b.box('wood', x, (p + q) / 2, z - 0.3, BW, q - p, 0.48, { color: [0.05, 0.027, 0.015], b: 0 }); }
  b.box('stone', cx, y0 / 2 - 0.03, z - 0.42, W + 0.2, y0 - 0.06, 1.24, { color: DARK, kind: KIND.marble, b: 0.03 }); b.box('metal', cx, y0 - 0.045, z + 0.14, W + 0.2, 0.05, 0.12, { color: GOLD, b: 0.015, solid: false }); b.box('metal', cx, 0.06, z + 0.2, W + 0.2, 0.1, 0.04, { color: BRONZE, b: 0.012, solid: false });
  drawers(b, s, fine); for (let k = 0; k < BAYS; k++) low(b, s, k, fine); niche(b, s, fine); files(b, s);
  // string course over the deep drawers, frieze under the walkway, piers between the bays
  const c0 = y0 + CELL.h * 2, top = y0 + CELL.h * 7; b.box('metal', cx, c0, z + 0.045, W, 0.035, 0.06, { color: GOLD, b: 0.01, solid: false });
  b.box('wood', cx, (top + BAY.walk) / 2, z + 0.0, W, BAY.walk - top, 0.1, { color: [0.2, 0.1, 0.046], b: 0, solid: false }); b.box('metal', cx, top + 0.02, z + 0.06, W, 0.035, 0.05, { color: BRASS, b: 0.01, solid: false });
  for (let k = 0; k < BAYS; k++) { const x = s * (x0 + (k + 0.5) * BW); b.add('wood', plate(rect(BW - 0.26, 0.3), 0.025, 0.012), { at: [x, (top + BAY.walk) / 2 + 0.01, z + 0.05], color: [0.34, 0.18, 0.082] }); }
  for (let k = 0; k <= BAYS; k++) { const x = s * (x0 + k * BW); b.box('wood', x, (y0 + BAY.walk) / 2, z + 0.02, 0.13, BAY.walk - y0, 0.13, { color: [0.36, 0.19, 0.085], b: 0.02, solid: false }); for (const q of [-1, 1]) b.box('metal', x + q * 0.026, (c0 + top) / 2, z + 0.088, 0.014, top - c0 - 0.3, 0.012, { color: BRONZE, kind: 0.12, b: 0, solid: false }); for (const y of [c0 + 0.07, top - 0.07]) b.add('metal', plate(rect(0.15, 0.1), 0.03, 0.01), { at: [x, y, z + 0.08], color: BRASS }); b.box('metal', x, y0 + 0.07, z + 0.05, 0.17, 0.15, 0.14, { color: BRONZE, b: 0.015, solid: false }); }
  walkway(b, s, fine); upper(b, s, fine); ladder(b, s * 10.18, fine); waiting(b, s, fine);
  b.box('wood', cx, y1 + 0.16, z - 0.4, W + 0.3, 0.3, 1.25, { color: WALNUT, b: 0.05 }); b.box('metal', cx, y1 + 0.05, z + 0.2, W + 0.3, 0.07, 0.1, { color: GOLD, b: 0.015, solid: false });
  for (let k = 0; k <= BAYS; k++) b.box('wood', s * (x0 + k * BW), (BAY.walk + y1) / 2, z + 0.02, 0.12, y1 - BAY.walk, 0.12, { color: [0.3, 0.155, 0.07], b: 0.02, solid: false });
}
