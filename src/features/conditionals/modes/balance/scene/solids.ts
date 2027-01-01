/* Shapes that only this room needs: a skin from any rule, fluted shafts, toothed sectors, bolts and stepped brackets. */
import * as THREE from 'three';
import { lathe, prism, type Builder, type RGB, type Raw } from '../../../scene/builder';
import { BRONZE, type P3 } from '../../../scene/kit';
import { plate, type P2 } from '../../../vault/solids';

/** Skin of nu x nv patches over a rule; it looks to the left of u towards v, or the other way with `flip`. Soft normals. */
export function skin(nu: number, nv: number, at: (u: number, v: number) => readonly [number, number, number], flip = false): Raw {
  const g: Raw = { p: [], n: [], i: [], uv: [] }, w = nu + 1, a = new THREE.Vector3(), b = new THREE.Vector3(), e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu; let v = j / nv; const p = at(u, v); g.p.push(...p); g.uv!.push((p[0] + p[2] * 0.6) / 3, (p[1] + p[2] * 0.8) / 3);
    v = Math.min(0.97, Math.max(0.03, v)); // at a pole, the slope is the one next to it
    const x0 = at(Math.max(0, u - e), v), x1 = at(Math.min(1, u + e), v), y0 = at(u, Math.max(0, v - e)), y1 = at(u, Math.min(1, v + e)); a.set(x1[0] - x0[0], x1[1] - x0[1], x1[2] - x0[2]).cross(b.set(y1[0] - y0[0], y1[1] - y0[1], y1[2] - y0[2])).normalize().multiplyScalar(flip ? -1 : 1); g.n.push(a.x, a.y, a.z);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * w + i, q = o + w; if (flip) g.i.push(o, q, o + 1, o + 1, q, q + 1); else g.i.push(o, o + 1, q, o + 1, q + 1, q); }
  return g;
}
/** Shaft with hollow flutes between narrow fillets. Rows of [radius, height] from the bottom up. */
export function fluted(b: Builder, name: string, rows: readonly P2[], flutes: number, deep: number, fine: boolean, color: RGB, kind: number, at: P3 = [0, 0, 0]) {
  const n = rows.length - 1, radius = (v: number) => { const k = Math.min(n - 1, Math.floor(v * n)), t = v * n - k; return [rows[k][0] + (rows[k + 1][0] - rows[k][0]) * t, rows[k][1] + (rows[k + 1][1] - rows[k][1]) * t]; };
  for (let k = 0; k < flutes; k++) { const a0 = (k / flutes) * Math.PI * 2, wide = (Math.PI * 2) / flutes, gap = 0.16; for (const fillet of [false, true]) b.add(name, skin(fillet ? 1 : fine ? 5 : 2, n, (u, v) => { const [r, y] = radius(v), a = a0 + wide * (fillet ? -gap / 2 + gap * u : gap / 2 + (1 - gap) * u), R = r * (1 - (fillet ? 0 : deep * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)))); return [Math.sin(a) * R, y, Math.cos(a) * R]; }), { at, color, kind }); }
}
/** Toothed sector around +Y, flat on z = 0..d. `teeth` = of the whole circle; `r` = where it meshes. */
export function sector(r: number, r0: number, half: number, teeth: number, d: number, b = 0.01): Raw {
  const pitch = (Math.PI * 2) / teeth, n = Math.floor(half / pitch), h = (Math.PI * 2 * r) / teeth * 0.32, out: P2[] = [], at = (q: number, a: number) => out.push([Math.sin(a) * q, Math.cos(a) * q]);
  for (let k = -n; k <= n; k++) for (const [o, q] of [[-0.5, r - h], [-0.3, r - h], [-0.16, r + h], [0.16, r + h], [0.3, r - h]] as const) at(q, (k + o) * pitch); at(r - h, (n + 0.5) * pitch);
  for (let k = 8; k >= 0; k--) at(r0, (k / 4 - 1) * (n + 0.5) * pitch); return plate(out, d, b);
}
/** Whole wheel with the same teeth, and round windows when it is big enough. Axis +Z. */
export function cog(r: number, teeth: number, d: number, holes = 0, b = 0.008): Raw {
  const out: P2[] = [], h = (Math.PI * 2 * r) / teeth * 0.32, win: P2[][] = Array.from({ length: holes }, (_, k) => { const a = (k / holes) * Math.PI * 2, q = r * 0.56, s = Math.min(r * 0.2, (r * 1.9) / holes); return Array.from({ length: 8 }, (_, i) => [Math.cos(a) * q + Math.cos(i * 0.785) * s, Math.sin(a) * q + Math.sin(i * 0.785) * s] as const); });
  for (let k = 0; k < teeth; k++) for (const [o, q] of [[-0.3, r - h], [-0.16, r + h], [0.16, r + h], [0.3, r - h]] as const) { const a = ((k + o) / teeth) * Math.PI * 2; out.push([Math.sin(a) * q, Math.cos(a) * q]); }
  return plate(out, d, b, win);
}
const HEX = lathe([[1, 0], [1, 0.55], [0.78, 0.8], [0, 0.84]], 6), DOME = lathe([[1, 0], [0.82, 0.5], [0, 0.8]], 6), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), S = new THREE.Vector3();
/** Head of a bolt at `at`, looking along `to`. */
export function bolt(b: Builder, name: string, at: P3, to: P3, r: number, color: RGB = BRONZE, hex = true) { b.add(name, hex ? HEX : DOME, { matrix: M.compose(D.set(...at), Q.setFromUnitVectors(UP, S.set(...to).normalize()), S.set(r, r, r)), color, kind: -0.15 }); }
export function bolts(b: Builder, name: string, a: P3, c: P3, n: number, to: P3, r: number, color: RGB = BRONZE, hex = false) { for (let k = 0; k < n; k++) { const t = n < 2 ? 0.5 : k / (n - 1); bolt(b, name, [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], to, r, color, hex); } }
/** Flat circle facing +Z: two triangles per side, for faces and glass. */
export const disc = (r: number, n: number, z = 0): Raw => { const g: Raw = { p: [0, 0, z], n: [0, 0, 1], i: [] }; for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; g.p.push(Math.cos(a) * r, Math.sin(a) * r, z); g.n.push(0, 0, 1); if (k) g.i.push(0, k, k + 1); } return g; };
/** A stone worn by water: a ball pushed in and out, flat underneath. */
export function rock(seed: number, sx: number, sy: number, sz: number, fine: boolean): Raw {
  const f = (a: number, k: number) => Math.sin(a * k + seed * 1.7 + k) * 0.5 + Math.sin(a * (k + 1.3) - seed * 2.3) * 0.5;
  return skin(fine ? 12 : 7, fine ? 8 : 5, (u, v) => { const a = u * Math.PI * 2, e = v * Math.PI, x = Math.sin(e) * Math.cos(a), z = Math.sin(e) * Math.sin(a), y = Math.cos(e), q = 1 + 0.17 * f(x * 2.1 + y, 1.7) + 0.13 * f(z * 2.7 - y * 1.3, 2.3) + 0.07 * f(x * 5 + z * 4, 1.9); return [x * q * sx, Math.max(-0.25, y * q) * sy, z * q * sz]; }, false);
}
/** Stepped bracket of 1930, standing on x = 0 and growing towards +X; `w` out, `h` tall, `n` steps. */
export function steps(w: number, h: number, n: number): P2[] { const p: P2[] = [[0, 0]]; for (let k = 0; k < n; k++) p.push([(w * (n - k)) / n, (h * k) / n * 1.0], [(w * (n - k)) / n, (h * (k + 1)) / n]); p.push([0, h]); return p; }
export const ngon = (r: number, n: number, turn = 0): P2[] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2 + turn) * r, Math.sin((k / n) * Math.PI * 2 + turn) * r] as const);
void prism;
