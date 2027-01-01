/* Solids this room adds to the shared vocabulary: surfaces with folds, mouldings, flutes, books and bundles of paper.
   Everything is a Raw, so it lands in the same few meshes as the rest. */
import * as THREE from 'three';
import { bevelBox, lathe, random, raw, type Builder, type RGB, type Raw } from '../../../scene/builder';
import { BRASS, type P3 } from '../../../scene/kit';
import type { P2 } from '../../../vault/solids';

export const TAU = Math.PI * 2;
export const GOLD: RGB = [0.66, 0.42, 0.16], WALNUT: RGB = [0.26, 0.135, 0.064], OAK: RGB = [0.33, 0.185, 0.09], GREEN: RGB = [0.036, 0.096, 0.073], IVORY: RGB = [0.62, 0.55, 0.4], BLACK: RGB = [0.014, 0.016, 0.015];
export const ENAMEL: RGB = [0.014, 0.052, 0.038], PAPER: RGB = [0.60, 0.53, 0.38], MANILA: RGB = [0.42, 0.29, 0.14], STEEL: RGB = [0.44, 0.42, 0.37], COGNAC: RGB = [0.30, 0.142, 0.064], DRAPE: RGB = [0.035, 0.115, 0.105];

/** Leather, cloth, paper, enamel: the shared rope without its twist (one fixed point of its texture). `kind` of the piece = roughness. */
export function plain(g: Raw): Raw { g.uv = []; for (let k = 0; k < g.p.length; k += 3) g.uv.push(0.5 / 60, 0); return g; }
/** Darkens what was added last to a mesh, vertex by vertex: the dirt and shade of a fold. `f` gets the vertex inside its piece. */
export function stain(b: Builder, name: string, g: Raw, f: (k: number) => number) { const c = b.buckets.get(name)!.c, o = c.length - g.p.length; for (let k = 0; k < g.p.length / 3; k++) { const v = f(k); for (let q = 0; q < 3; q++) c[o + k * 3 + q] *= v; } }
/** Smooth skin over a grid of points. `wrap`: the last column meets the first. */
export function skin(rows: number, cols: number, at: (r: number, c: number) => P3, wrap = false): Raw {
  const g = new THREE.BufferGeometry(), p: number[] = [], i: number[] = [], w = wrap ? cols : cols + 1;
  for (let r = 0; r <= rows; r++) for (let c = 0; c < w; c++) p.push(...at(r / rows, c / cols));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * w + c, b = r * w + ((c + 1) % w), d = a + w, e = b + w; i.push(a, b, d, b, e, d); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals(); return raw(g);
}
/** Buttoned leather, w × h, looking to +Z: diamonds that swell between their buttons. Returns the skin and where the buttons go. */
export function tufted(w: number, h: number, fine: boolean, px = 0.3, py = 0.36, deep = 0.085) {
  const s = fine ? 4 : 2, nx = Math.round((w / px) * s), ny = Math.round((h / py) * s), buttons: P2[] = [];
  const g = skin(ny, nx, (r, c) => { const x = (c - 0.5) * w, y = r * h, a = x / px + y / py, b = x / px - y / py, edge = Math.min(1, (0.5 - Math.abs(c - 0.5)) * w * 14, (0.5 - Math.abs(r - 0.5)) * h * 14 + 0.25); return [x, y, deep * Math.pow(Math.abs(Math.sin(Math.PI * a) * Math.sin(Math.PI * b)), 0.42) * edge]; });
  for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const x = (px * (a + b)) / 2, y = (py * (a - b)) / 2; if (Math.abs(x) < w / 2 - 0.05 && y > 0.05 && y < h - 0.05) buttons.push([x, y]); }
  return { g: plain(g), buttons, shade: (k: number) => 0.16 + 0.84 * Math.min(1, Math.max(0, g.p[k * 3 + 2] / deep) ** 0.8) };
}
/** A curtain that is gathered by a tie: outer edge at x = 0, it opens to `dir`. Hangs from y = 0 down to -h. */
export function drape(h: number, top: number, waist: number, foot: number, tie: number, dir: 1 | -1, fine: boolean): Raw {
  const wide = (y: number) => { const t = y / h, k = tie / h; return t < k ? waist + (top - waist) * Math.pow(1 - t / k, 0.62) : waist + (foot - waist) * Math.pow((t - k) / (1 - k), 0.55); };
  const g = skin(fine ? 16 : 7, fine ? 20 : 10, (r, c) => { const y = (1 - r) * h, w = wide(y), q = dir > 0 ? c : 1 - c, near = Math.exp(-(((y - tie) / 0.16) ** 2)); return [dir * q * w, -y, Math.sin(q * TAU * 3.5 + 0.6) * (0.052 - 0.02 * near) + 0.03 * near]; });
  return plain(g);
}
/** Column with flutes that looks to +Z; only the part that is seen. */
export function fluted(r: number, y0: number, y1: number, flutes: number, fine: boolean): Raw {
  const s = fine ? 5 : 3; return skin(1, flutes * s, (v, c) => { const a = (0.5 - c) * Math.PI * 1.25 + Math.PI / 2, q = r * (1 - 0.085 * Math.pow(Math.abs(Math.sin(c * flutes * Math.PI)), 0.7)); return [Math.cos(a) * q, y0 + (y1 - y0) * v, Math.sin(a) * q]; });
}
/** Mouth of a horn, axis +Z: gores that swell between their seams, a lip that rolls back. */
export function horn(R: number, L: number, gores: number, fine: boolean): Raw {
  const line: P2[] = [[0.055, 0.02], [0.062, 0.3], [0.1, 0.55], [0.19, 0.75], [0.36, 0.9], [0.62, 0.985], [0.88, 1], [1, 0.97], [1.02, 0.93]], n = gores * (fine ? 5 : 3);
  return skin(line.length - 1, n, (v, c) => { const [r, z] = line[Math.round(v * (line.length - 1))], k = 1 + 0.07 * r * (Math.pow(Math.abs(Math.sin(c * gores * Math.PI)), 0.6) - 0.5); return [Math.cos(c * TAU) * r * R * k, -Math.sin(c * TAU) * r * R * k, z * L]; }, true);
}
export const dome = (r: number, h: number, n: number) => lathe([[r, 0], [r * 0.82, h * 0.6], [0, h]], n);
export const UP: P3 = [0, 0, 0], FACE: P3 = [Math.PI / 2, 0, 0];

const SPINES: RGB[] = [[0.10, 0.045, 0.022], [0.025, 0.07, 0.05], [0.16, 0.085, 0.035], [0.045, 0.05, 0.045], [0.02, 0.055, 0.06], [0.2, 0.12, 0.06]];
/** Ledgers on a shelf, from x0 to x1, standing on y and with their backs at z. */
export function ledgers(b: Builder, x0: number, x1: number, y: number, z: number, h: number, seed: number, { deep = 0.3, full = 1 } = {}) {
  const r = random(seed); let x = x0 + 0.02;
  while (x < x1 - 0.04) {
    const w = Math.min(x1 - x, 0.055 + r() * 0.065), t = h * (0.74 + r() * 0.24); if (r() > full) { x += w * 2.5; continue; }
    const lean = x > x0 + 0.3 && r() > 0.9 ? 0.12 : 0, c = SPINES[Math.floor(r() * SPINES.length)];
    b.add('rope', plain(bevelBox(w - 0.008, t, deep, 0)), { at: [x + w / 2 + lean * t * 0.5, y + t / 2, z - deep / 2], rot: [0, 0, lean], color: c, kind: 0.55 });
    if (!lean) { b.add('rope', plain(bevelBox(w - 0.022, t * 0.16, 0.006, 0)), { at: [x + w / 2, y + t * 0.72, z + 0.002], color: PAPER, kind: 0.9 }); if (b.bevel) for (const q of [0.2, 0.9]) b.box('metal', x + w / 2, y + t * q, z + 0.002, w - 0.008, 0.012, 0.008, { color: BRASS, b: 0, solid: false }); }
    x += w + lean * t;
  }
}
/** A bundle of papers between two boards, tied with cord and a bow. */
export function bundle(b: Builder, at: P3, ry: number, w: number, h: number, d: number, seed: number) {
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition(...at), T = new THREE.Matrix4(), r = random(seed), n = b.bevel ? 4 : 2;
  const put = (g: Raw, x: number, y: number, z: number, turn: number, color: RGB, kind: number) => b.add('rope', plain(g), { matrix: new THREE.Matrix4().copy(M).multiply(T.makeRotationY(turn).setPosition(x, y, z)), color, kind });
  for (let k = 0; k < n; k++) put(bevelBox(w * (0.93 + r() * 0.05), (h - 0.03) / n - 0.004, d * (0.93 + r() * 0.05), 0), (r() - 0.5) * 0.012, 0.012 + ((k + 0.5) * (h - 0.03)) / n, (r() - 0.5) * 0.012, (r() - 0.5) * 0.06, k % 2 ? PAPER : [PAPER[0] * 0.8, PAPER[1] * 0.78, PAPER[2] * 0.72], 0.9);
  for (const y of [0.006, h - 0.012]) put(bevelBox(w, 0.016, d, 0), 0, y, 0, 0, MANILA, 0.8);
  const cord: RGB = [0.30, 0.16, 0.07], t = 0.012; for (const s of [-1, 1]) { put(bevelBox(t, h + 0.004, t, 0), 0, h / 2, s * (d / 2 + t / 2), 0, cord, 0.9); put(bevelBox(t, h + 0.004, t, 0), s * (w / 2 + t / 2), h / 2, 0, 0, cord, 0.9); }
  put(bevelBox(t, t, d + t * 2, 0), 0, h + 0.004, 0, 0, cord, 0.9); put(bevelBox(w + t * 2, t, t, 0), 0, h + 0.004, 0, 0, cord, 0.9);
  for (const s of [-1, 1]) { const g = raw(new THREE.TorusGeometry(0.032, 0.0075, 4, b.bevel ? 10 : 6)); for (const v of [g.p, g.n]) for (let k = 0; k < v.length; k += 3) { const [y, z] = [v[k + 1], v[k + 2]]; v[k + 1] = z * 0.9; v[k + 2] = y * 0.55; } put(g, s * 0.03, h + 0.014, 0.004, s * 0.35, cord, 0.9); }
}
/** Box for papers with its lid, a label and a ring to pull it by. */
export function filebox(b: Builder, at: P3, ry: number, w: number, h: number, d: number, color: RGB) {
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition(...at), T = new THREE.Matrix4(), put = (name: string, g: Raw, x: number, y: number, z: number, c: RGB, kind: number) => b.add(name, name === 'rope' ? plain(g) : g, { matrix: new THREE.Matrix4().copy(M).multiply(T.makeTranslation(x, y, z)), color: c, kind });
  put('rope', bevelBox(w, h * 0.74, d, 0.01), 0, h * 0.37, 0, color, 0.75); put('rope', bevelBox(w + 0.03, h * 0.28, d + 0.03, 0.012), 0, h * 0.86, 0, [color[0] * 0.8, color[1] * 0.8, color[2] * 0.8], 0.7);
  put('rope', bevelBox(w * 0.34, h * 0.2, 0.008, 0), 0, h * 0.45, d / 2 + 0.004, PAPER, 0.9); for (const s of [-1, 1]) put('metal', bevelBox(0.05, 0.05, 0.035, 0), s * (w / 2 - 0.02), 0.03, d / 2 - 0.01, BRASS, 0);
  put('metal', raw(new THREE.TorusGeometry(0.032, 0.007, 4, b.bevel ? 12 : 7)), 0, h * 0.22, d / 2 + 0.01, BRASS, 0);
}
