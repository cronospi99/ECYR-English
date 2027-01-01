/* What is weighed and loaded: numbered barrels and crates, five bronzes, five pieces of luggage, three barrels by size.
   Every piece stands on y = 0, looks at +Z and is as wide as layout.ts says. Our own designs. */
import * as THREE from 'three';
import { Builder, lathe, raw, tube, type RGB, type Raw } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, type P3 } from '../../../scene/kit';
import { assemble, type Mats } from '../../../scene/props';
import { along, plate, turned, type P2 } from '../../../vault/solids';
import type { PieceId } from '../room';
import { LIT, sizeOfPiece } from './layout';

const TAU = Math.PI * 2, FACE: P3 = [Math.PI / 2, 0, 0], ENAMEL: RGB = [0.66, 0.60, 0.44], INK: RGB = [0.016, 0.014, 0.012], OAK: RGB = [0.34, 0.205, 0.10], LEATHER: RGB = [0.27, 0.095, 0.04];
/** Strokes of the digits in a box of 1 x 1.6. */
const DIGITS: Record<string, P2[][]> = {
  1: [[[-0.26, 0.5], [0.04, 0.8], [0.04, -0.8]], [[-0.24, -0.8], [0.32, -0.8]]],
  2: [[[-0.4, 0.42], [-0.28, 0.72], [0.04, 0.8], [0.34, 0.66], [0.38, 0.34], [0.14, -0.1], [-0.4, -0.8]], [[-0.4, -0.8], [0.42, -0.8]]],
  3: [[[-0.36, 0.62], [-0.06, 0.8], [0.3, 0.66], [0.34, 0.32], [0.08, 0.08], [-0.1, 0.06]], [[0.04, 0.07], [0.36, -0.16], [0.38, -0.5], [0.08, -0.8], [-0.24, -0.76], [-0.4, -0.56]]],
  4: [[[0.16, -0.8], [0.16, 0.8]], [[0.16, 0.8], [-0.42, -0.32]], [[-0.42, -0.32], [0.42, -0.32]]],
  5: [[[0.34, 0.8], [-0.28, 0.8]], [[-0.28, 0.8], [-0.32, 0.1]], [[-0.32, 0.1], [0.02, 0.24], [0.36, 0.04], [0.38, -0.42], [0.1, -0.78], [-0.22, -0.76], [-0.4, -0.56]]],
  6: [[[0.28, 0.74], [-0.04, 0.66], [-0.34, 0.2], [-0.38, -0.36], [-0.14, -0.76], [0.16, -0.78], [0.38, -0.48], [0.3, -0.1], [0.02, 0.04], [-0.3, -0.14]]],
  7: [[[-0.4, 0.8], [0.4, 0.8]], [[0.4, 0.8], [-0.1, -0.8]]],
  8: [[[0, 0.06], [-0.32, 0.28], [-0.28, 0.66], [0, 0.8], [0.28, 0.66], [0.32, 0.28], [0, 0.06], [-0.38, -0.2], [-0.36, -0.64], [0, -0.8], [0.36, -0.64], [0.38, -0.2], [0, 0.06]]],
  9: [[[-0.28, -0.74], [0.04, -0.66], [0.34, -0.2], [0.38, 0.36], [0.14, 0.76], [-0.16, 0.78], [-0.38, 0.48], [-0.3, 0.1], [-0.02, -0.04], [0.3, 0.14]]],
};
/** An enamel disc with a number, facing +Z at (x, y, z). */
function badge(b: Builder, digit: string, x: number, y: number, z: number, r: number, fine: boolean) {
  const n = fine ? 26 : 14;
  b.add('metal', turned([[r * 1.14, -0.05], [r * 1.14, 0.03], [r * 1.02, 0.05], [r * 0.96, 0.03]], n, 0.01), { at: [x, y, z], color: BRASS, kind: -0.2 });
  b.add('glow', turned([[r, 0.026], [0, 0.028]], n, 0), { at: [x, y, z], color: [0.50, 0.44, 0.29], kind: LIT.dial });
  const k = r * 0.68;
  for (const s of DIGITS[digit]) b.add('metal', s.length === 2 ? plate(bar(s[0], s[1], 0.2, k), 0.03, 0.004) : flatten(tube(s.map(([a, c]) => [a * k, c * k, 0] as const), 0.21 * k, fine ? 26 : 14, 7)), { at: [x, y, z + 0.022], color: INK, kind: -2 });
}
const bar = (a: P2, c: P2, w: number, k: number): P2[] => { const l = Math.hypot(c[0] - a[0], c[1] - a[1]), x = (-(c[1] - a[1]) / l) * w, y = ((c[0] - a[0]) / l) * w, e = 0.12, dx = ((c[0] - a[0]) / l) * e, dy = ((c[1] - a[1]) / l) * e; return [[a[0] + x - dx, a[1] + y - dy], [a[0] - x - dx, a[1] - y - dy], [c[0] - x + dx, c[1] - y + dy], [c[0] + x + dx, c[1] + y + dy]].map(([p, q]) => [p * k, q * k] as const); };
const flatten = (g: Raw): Raw => { for (let i = 2; i < g.p.length; i += 3) g.p[i] = Math.max(0, g.p[i] * 0.35) + 0.006; return g; };
/** Staves, hoops and two lids. */
function barrel(b: Builder, w: number, h: number, fine: boolean, tone: RGB = OAK, seed = 0) {
  const r = w / 2, n = fine ? 24 : 12, bulge = (t: number) => r * (0.84 + 0.16 * Math.sin(Math.PI * t)), rows = fine ? 9 : 5, g: Raw = { p: [], n: [], i: [], uv: [] };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n * 2; i++) { const k = Math.floor(i / 2), a = ((k + (i % 2 ? 0.94 : 0.06)) / n) * TAU, t = j / rows, R = bulge(t); g.p.push(Math.sin(a) * R, 0.03 + t * (h - 0.06), Math.cos(a) * R); const m = ((k + 0.5) / n) * TAU, lean = -0.5 * Math.cos(Math.PI * t) * (r / h); g.n.push(Math.sin(m * 0.4 + a * 0.6) * (1 - lean * lean), lean, Math.cos(m * 0.4 + a * 0.6)); g.uv!.push(seed * 0.17 + k * 0.137 + (i % 2) * 0.1, t * h * 0.5 + k * 0.31); }
  const q = n * 2 + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < n * 2; i++) { const o = j * q + i; g.i.push(o, o + 1, o + q, o + 1, o + q + 1, o + q); }
  b.add('wood', g, { color: tone });
  for (const [y, s] of [[0.06, -1], [h - 0.06, 1]]) { const d: Raw = { p: [0, y, 0], n: [0, s, 0], i: [], uv: [0.3, 0.3] }; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; d.p.push(Math.sin(a) * r * 0.83, y, Math.cos(a) * r * 0.83); d.n.push(0, s, 0); d.uv!.push(0.3 + Math.sin(a) * r, 0.3 + Math.cos(a) * r * 0.5); if (i) d.i.push(0, s > 0 ? i : i + 1, s > 0 ? i + 1 : i); } b.add('wood', d, { color: [tone[0] * 0.8, tone[1] * 0.8, tone[2] * 0.8] }); }
  for (const t of [0.06, 0.25, 0.75, 0.94]) { const R = bulge(t), e = 0.035 * (h / 0.74); b.add('metal', lathe([[R - 0.02, -e], [R + 0.016, -e], [R + 0.018, e], [R - 0.02, e]], n), { at: [0, 0.03 + t * (h - 0.06), 0], color: t === 0.06 || t === 0.94 ? BRONZE : COPPER, kind: 0.04 }); }
}
function crate(b: Builder, w: number, h: number, fine: boolean, seed: number) {
  const d = w, t = 0.055; b.box('wood', 0, h / 2, 0, w - 0.08, h - 0.06, d - 0.08, { color: [0.15, 0.092, 0.05], b: 0.01 });
  const rows = 3, tone = (k: number): RGB => { const q = 0.9 + 0.35 * (((seed * 7 + k * 5) % 9) / 9); return [OAK[0] * q, OAK[1] * q, OAK[2] * q]; };
  for (let k = 0; k < rows; k++) { const y = 0.05 + ((k + 0.5) * (h - 0.1)) / rows, l = (h - 0.1) / rows - 0.018; for (const s of [-1, 1]) { b.board('wood', 0, y, s * (d / 2 - 0.03), w - 0.04, l, t, seed + k + s * 3, { color: tone(k), b: 0.01 }); b.board('wood', s * (w / 2 - 0.03), y, 0, t, l, d - 0.04, seed + k + 9 + s, { color: tone(k + 2), b: 0.01 }); } b.board('wood', 0, h - 0.03, (k - 1) * (d / 3), w - 0.02, 0.05, d / 3 - 0.016, seed + k + 20, { color: tone(k + 4), b: 0.01 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { b.box('metal', x * (w / 2 - 0.02), h / 2, z * (d / 2 - 0.02), 0.085, h, 0.085, { color: BRONZE, kind: 0.06, b: 0.015, solid: false }); if (fine) for (const y of [0.12, h - 0.12]) b.add('metal', lathe([[0.02, 0], [0.016, 0.016], [0, 0.02]], 6), { at: [x * (w / 2 - 0.02), y, z * (d / 2 + 0.022)], rot: [z * Math.PI / 2, 0, 0], color: BRASS }); }
}
/** The same foot under each bronze, so that they stand up in a pan. */
const foot = (b: Builder, r: number, n: number) => b.add('metal', lathe([[0, 0], [r, 0], [r, 0.05], [r * 0.9, 0.08], [r * 0.45, 0.1], [0, 0.1]], n), { color: BRONZE, kind: 0.05 });
const MAKE: Record<string, (b: Builder, w: number, h: number, fine: boolean) => void> = {
  anchor(b, w, h, fine) {
    const n = fine ? 18 : 10, green = 0.02; foot(b, 0.22, n);
    b.add('metal', lathe([[0.045, 0.1], [0.055, 0.16], [0.04, h - 0.16], [0.05, h - 0.1]], 10), { color: BRASS, kind: green });
    b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.022, 7, 18)), { at: [0, h - 0.055, 0], color: COPPER });
    b.add('metal', along('x', turned([[0, -0.24], [0.045, -0.22], [0.026, -0.17], [0.03, 0], [0.026, 0.17], [0.045, 0.22], [0, 0.24]], 9, 0.005)), { at: [0, h - 0.24, 0], color: BRASS });
    const arm: P2[] = Array.from({ length: 11 }, (_, k) => { const a = (k / 10 - 0.5) * 2.5; return [Math.sin(a) * w * 0.43, 0.48 - Math.cos(a) * 0.33] as const; });
    b.add('metal', along2(tube(arm.map(([x, y]) => [x, y, 0] as const), 0.046, fine ? 26 : 14, 8)), { color: BRASS, kind: green });
    for (const s of [-1, 1]) b.add('metal', plate([[-0.085, -0.03], [0.085, -0.03], [0, 0.17]], 0.07, 0.015), { at: [s * w * 0.41, 0.35, -0.035], rot: [0, 0, s * 0.35], color: COPPER });
  },
  bell(b, w, h, fine) {
    const r = w / 2, n = fine ? 30 : 15, y = h - 0.14;
    b.add('metal', lathe([[r * 0.86, 0], [r, 0], [r * 0.99, 0.05], [r * 0.8, 0.17], [r * 0.64, 0.36], [r * 0.56, y - 0.09], [r * 0.3, y], [0, y + 0.01]], n), { color: BRASS, kind: -0.12 });
    for (const [k, q] of [[0.09, 0.93], [0.42, 0.625]]) b.add('metal', lathe([[r * q, k - 0.02], [r * q + 0.02, k - 0.01], [r * q + 0.02, k + 0.012], [r * q - 0.02, k + 0.03]], n), { color: COPPER });
    b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.026, 7, 16)), { at: [0, y + 0.065, 0], color: BRONZE });
  },
  wheel(b, w, h, fine) {
    const n = fine ? 30 : 16, R = w * 0.33, y = h - w / 2 + 0.01; foot(b, 0.2, 14); b.add('metal', lathe([[0.05, 0.08], [0.04, y]], 8), { at: [0, 0, -0.07], color: BRONZE });
    const wood = raw(new THREE.TorusGeometry(R, 0.046, fine ? 9 : 6, n), true); for (let k = 0; k < wood.uv!.length; k += 2) { wood.uv![k] *= 2; wood.uv![k + 1] *= 0.14; }
    b.add('wood', wood, { at: [0, y, 0], color: [0.38, 0.17, 0.08] }); b.add('metal', raw(new THREE.TorusGeometry(R, 0.018, 6, n)), { at: [0, y, 0.042], color: BRASS, kind: -0.2 });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + TAU / 16; b.add('wood', lathe([[0.02, 0.05], [0.028, 0.14], [0.02, R + 0.03], [0.034, R + 0.06], [0.028, w / 2 - 0.03], [0, w / 2]], 7), { at: [0, y, 0], rot: [0, 0, a], color: [0.38, 0.17, 0.08] }); }
    b.add('metal', turned([[0.085, -0.06], [0.085, 0.05], [0.05, 0.08], [0, 0.09]], 16, 0.012), { at: [0, y, 0], color: BRASS, kind: -0.2 });
  },
  lantern(b, w, h, fine) {
    const r = w / 2, n = 6, top = h - 0.2;
    b.add('metal', lathe([[0, 0], [r, 0], [r, 0.06], [r * 0.82, 0.1], [0, 0.1]], n), { color: BRASS }); b.add('glow', lathe([[r * 0.62, 0.1], [r * 0.72, top * 0.5], [r * 0.62, top]], n), { color: [2.3, 1.15, 0.36], kind: LIT.craft });
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU; b.box('metal', Math.sin(a) * r * 0.76, 0.1 + (top - 0.1) / 2, Math.cos(a) * r * 0.76, 0.034, top - 0.1, 0.034, { color: BRONZE, b: 0.006, solid: false }); }
    b.add('metal', lathe([[r * 0.95, top - 0.02], [r * 0.95, top + 0.03], [r * 0.45, top + 0.11], [r * 0.2, top + 0.14], [0, top + 0.15]], n), { color: COPPER }); b.add('metal', raw(new THREE.TorusGeometry(0.075, 0.02, 6, 16)), { at: [0, h - 0.04, 0], color: BRASS }); void fine;
  },
  horn(b, w, h, fine) {
    const n = fine ? 30 : 15; foot(b, 0.2, 14); b.add('metal', lathe([[0.05, 0.08], [0.035, 0.16], [0.04, h - 0.28]], 8), { at: [0.04, 0, 0], color: BRONZE });
    const M = new THREE.Matrix4().makeRotationY(0.62).setPosition(0.02, h - 0.25, 0);
    b.add('metal', along('x', turned([[0.05, -w * 0.54], [0.065, -w * 0.5], [0.05, -w * 0.34], [0.075, -0.02], [0.13, w * 0.2], [0.24, w * 0.44], [0.25, w * 0.46], [0.235, w * 0.46]], n, 0.004)), { matrix: M, color: BRASS, kind: -0.15 }); b.add('metal', along('x', turned([[0.235, w * 0.455], [0.12, w * 0.2], [0, 0.05]], n, 0.004)), { matrix: M, color: [0.1, 0.045, 0.02], kind: -0.6 });
    for (const [x, r] of [[-0.06, 0.085], [w * 0.2, 0.15]]) b.add('metal', along('x', turned([[r - 0.03, x - 0.022], [r, x - 0.018], [r, x + 0.018], [r - 0.03, x + 0.022]], n, 0.004)), { matrix: M, color: COPPER });
  },
  trunk(b, w, h, fine) {
    const d = 0.56, y = h * 0.62, n = fine ? 12 : 7; b.board('wood', 0, y / 2 + 0.02, 0, w, y - 0.02, d, 5, { color: [0.24, 0.13, 0.062], b: 0.03 });
    const lid: P2[] = [[-d / 2, 0], ...Array.from({ length: n + 1 }, (_, k) => { const a = Math.PI * (1 - k / n); return [Math.cos(a) * (d / 2), 0.06 + Math.sin(a) * (h - y - 0.06)] as const; }), [d / 2, 0]];
    b.add('wood', turnY(plate(lid, w / 2, 0.012)), { at: [0, y, 0], color: [0.27, 0.15, 0.072] }); b.add('wood', turnY(plate(lid, w / 2, 0.012), -1), { at: [0, y, 0], color: [0.27, 0.15, 0.072] });
    for (const x of [-0.3, 0, 0.3]) { const o = lid.map(([a, c]) => [a * 1.045, c * 1.05 + 0.002] as const); b.add('metal', turnY(plate(o, 0.045, 0.006)), { at: [x - 0.022, y, 0], color: BRASS }); b.box('metal', x, y / 2, 0, 0.08, y, d + 0.03, { color: BRASS, b: 0.008, solid: false }); }
    for (const q of [0.035, y - 0.012]) b.box('metal', 0, q, 0, w + 0.03, 0.055, d + 0.036, { color: BRONZE, b: 0.01, solid: false }); b.box('metal', 0, y - 0.03, d / 2 + 0.03, 0.15, 0.17, 0.05, { color: COPPER, b: 0.015, solid: false }); b.box('metal', 0, y - 0.05, d / 2 + 0.056, 0.03, 0.06, 0.012, { color: INK, kind: -2, b: 0, solid: false });
  },
  sack(b, w, h, fine) {
    const n = fine ? 24 : 13, rows: [number, number][] = [[0.0, 0], [0.8, 0.0], [0.97, 0.08], [1, 0.22], [0.92, 0.4], [0.7, 0.55], [0.34, 0.66], [0.27, 0.7], [0.36, 0.78], [0.46, 0.84], [0.3, 0.83], [0, 0.78]], g: Raw = { p: [], n: [], i: [], uv: [] };
    rows.forEach(([r, y], j) => { for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, fold = 1 + (j > 4 && j < 11 ? 0.10 : 0.018) * Math.sin(a * (j > 4 ? 9 : 5) + j), R = r * (w / 2) * fold; g.p.push(Math.sin(a) * R, y * (h / 0.84), Math.cos(a) * R * 0.92); g.n.push(0, 0, 0); g.uv!.push(y * 1.15, (i / n) * 2); } });
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, q = o + n + 1; g.i.push(o, o + 1, q, o + 1, q + 1, q); }
    b.add('rope', smooth(g), { color: [0.52, 0.42, 0.26] }); b.add('rope', raw(new THREE.TorusGeometry(w * 0.15, 0.024, 6, 18), true), { at: [0, 0.69 * (h / 0.84), 0], rot: FACE, color: [0.34, 0.1, 0.04] });
    b.add('metal', plate([[-0.1, -0.13], [0.1, -0.13], [0.1, 0.09], [0, 0.15], [-0.1, 0.09]], 0.018, 0.005), { at: [0, 0.27, w * 0.447], rot: [-0.12, 0, 0], color: BRASS });
  },
  drum(b, w, h, fine) {
    const r = w / 2 - 0.02, n = fine ? 32 : 16; b.add('metal', lathe([[r * 0.95, 0.05], [r * 0.95, h - 0.05]], n), { color: [0.045, 0.19, 0.125], kind: -0.35 });
    b.add('stone', lathe([[0, h - 0.035], [r * 0.95, h - 0.035]].reverse() as [number, number][], n), { color: [0.62, 0.55, 0.4], kind: 4 }); b.add('stone', lathe([[r * 0.95, h - 0.036], [0, h - 0.03]], n), { color: [0.60, 0.54, 0.4] });
    for (const y of [0.05, h - 0.05]) b.add('metal', lathe([[r * 0.9, y - 0.05], [r, y - 0.05], [r + 0.02, y], [r, y + 0.05], [r * 0.9, y + 0.05]], n), { color: BRASS, kind: -0.15 });
    const k = 10; for (let i = 0; i < k; i++) { const a = (i / k) * TAU, c = ((i + 0.5) / k) * TAU, e = ((i + 1) / k) * TAU, p = (t: number, y: number) => [Math.sin(t) * (r * 0.97 + 0.008), y, Math.cos(t) * (r * 0.97 + 0.008)] as const; b.add('rope', tube([p(a, h - 0.1), p((a + c) / 2, h / 2), p(c, 0.1)], 0.013, 4, 4), { color: [0.72, 0.62, 0.42] }); b.add('rope', tube([p(c, 0.1), p((c + e) / 2, h / 2), p(e, h - 0.1)], 0.013, 4, 4), { color: [0.72, 0.62, 0.42] }); }
  },
  basket(b, w, h, fine) {
    const r = w / 2 - 0.02, n = fine ? 30 : 15, H = h * 0.62, g: Raw = { p: [], n: [], i: [], uv: [] }, rows = 8;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, t = j / rows, R = r * (0.78 + 0.22 * t) * (1 + 0.022 * ((i + j) % 2 ? 1 : -1)); g.p.push(Math.sin(a) * R, t * H, Math.cos(a) * R); g.n.push(0, 0, 0); g.uv!.push(t * 1.4, a); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const o = j * (n + 1) + i, q = o + n + 1; g.i.push(o, o + 1, q, o + 1, q + 1, q); }
    b.add('rope', smooth(g), { color: [0.56, 0.36, 0.16] }); for (const [y, R] of [[H, r], [0.03, r * 0.8]]) b.add('rope', raw(new THREE.TorusGeometry(R, 0.034, 7, n), true), { at: [0, y, 0], rot: FACE, color: [0.46, 0.27, 0.11] });
    const q = 9, rr = fine ? [10, 7] : [7, 5]; for (let k = 0; k < q; k++) { const a = k * 2.4, R = k ? r * 0.56 : 0; b.add('metal', raw(new THREE.SphereGeometry(0.125, rr[0], rr[1])), { at: [Math.sin(a) * R * (k % 2 ? 1 : 0.9), H - 0.0 + (k ? 0 : 0.06), Math.cos(a) * R * 0.95], color: k % 3 ? [0.30, 0.05, 0.02] : [0.34, 0.26, 0.04], kind: -1 }); }
    b.add('rope', tube([[-r, H, 0], [-r * 0.82, H + 0.17, 0], [0, h, 0], [r * 0.82, H + 0.17, 0], [r, H, 0]], 0.028, fine ? 20 : 10, 6), { color: [0.46, 0.27, 0.11] });
  },
  suitcase(b, w, h, fine) {
    const H = h - 0.12, d = 0.3; b.box('stone', 0, H / 2, 0, w, H, d, { color: LEATHER, b: 0.05 });
    for (const x of [-0.24, 0.24]) { b.box('stone', x, H / 2, 0, 0.07, H + 0.02, d + 0.02, { color: [0.1, 0.04, 0.02], b: 0.01, solid: false }); b.box('metal', x, H * 0.64, d / 2 + 0.02, 0.11, 0.1, 0.03, { color: BRASS, b: 0.01, solid: false }); }
    for (const x of [-1, 1]) for (const y of [0.05, H - 0.05]) b.box('metal', x * (w / 2 - 0.045), y, 0, 0.115, 0.125, d + 0.025, { color: BRASS, b: 0.03, solid: false });
    b.add('rope', tube([[-0.15, H, 0], [-0.14, h - 0.03, 0], [0, h, 0], [0.14, h - 0.03, 0], [0.15, H, 0]], 0.026, 14, 6), { color: [0.1, 0.045, 0.02] }); b.add('metal', turned([[0.1, 0], [0.1, 0.02], [0, 0.03]], fine ? 20 : 10, 0.005), { at: [0, H * 0.45, d / 2], color: [0.05, 0.17, 0.11], kind: -0.6 }); for (let k = -2; k <= 2; k++) b.add('metal', plate([[-0.009, 0.02], [0.009, 0.02], [0.015, 0.085], [-0.015, 0.085]], 0.012, 0.002), { at: [0, H * 0.45 - 0.045, d / 2 + 0.022], rot: [0, 0, k * 0.5], color: BRASS });
  },
};
const along2 = (g: Raw) => { delete g.uv; return g; };
/** Plate of the front plane turned so that its depth goes along X. */
const turnY = (g: Raw, s = 1): Raw => { for (const v of [g.p, g.n]) for (let k = 0; k < v.length; k += 3) { const [x, y, z] = [v[k], v[k + 1], v[k + 2]]; v[k] = z * s; v[k + 1] = y; v[k + 2] = -x * s; } return g; };
function smooth(g: Raw): Raw {
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); q.setIndex(g.i); q.computeVertexNormals(); g.n = Array.from(q.attributes.normal.array); q.dispose(); return g;
}
export function buildPiece(mats: Mats, fine: boolean, id: PieceId, kind: 'barrel' | 'crate' = 'barrel') {
  const b = new Builder(fine), [w, h] = sizeOfPiece(id), digit = /^n(\d)$/.exec(id)?.[1];
  if (digit && kind === 'crate') { crate(b, w, 0.76, fine, +digit); badge(b, digit, 0, 0.385, w / 2 + 0.03, 0.25, fine); }
  else if (digit) { barrel(b, w, h, fine, OAK, +digit); badge(b, digit, 0, h / 2, w / 2 + 0.01, 0.25, fine); }
  else if (id === 'small' || id === 'medium' || id === 'big') { barrel(b, w, h, fine, [0.38, 0.17, 0.075], w * 9); b.add('metal', plate([[-w * 0.17, -w * 0.17], [w * 0.17, -w * 0.17], [w * 0.17, w * 0.1], [0, w * 0.24], [-w * 0.17, w * 0.1]], 0.03, 0.008), { at: [0, h / 2 - 0.01, w / 2 - 0.012], color: BRASS, kind: -0.1 }); b.add('metal', lathe([[0.055, 0], [0.05, 0.06], [0, 0.07]], 10), { at: [0, h - 0.07, 0], color: IRON }); }
  else MAKE[id](b, w, h, fine);
  const g = assemble(b, mats); g.name = id; g.userData.anchor = new THREE.Vector3(0, h * 0.5, w * 0.4); g.userData.high = h; return g;
}
void ENAMEL;
/** A number in brass, `k` = half its height / 0.8. */
export function digits(b: Builder, text: string, x: number, y: number, z: number, k: number, color: RGB = BRASS) {
  [...text].forEach((c, i) => { for (const s of c === '0' ? ZERO : DIGITS[c] ?? []) b.add('metal', s.length === 2 ? plate(bar(s[0], s[1], 0.13, k), 0.02, 0.003) : flatten(tube(s.map(([a, q]) => [a * k, q * k, 0] as const), 0.13 * k, 16, 5)), { at: [x + (i - (text.length - 1) / 2) * k * 1.25, y, z], color, kind: -0.5 }); });
}
const ZERO: P2[][] = [[[0, 0.8], [-0.34, 0.56], [-0.4, 0], [-0.34, -0.56], [0, -0.8], [0.34, -0.56], [0.4, 0], [0.34, 0.56], [0, 0.8]]];
