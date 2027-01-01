/* The vocabulary of the gallery: colours and the art deco pieces everything is built from. Original design. */
import * as THREE from 'three';
import { type Builder, lathe, prism, raw, type RGB, type Raw } from './builder';
import { GLOW, KIND } from './materials';

export const STONE: RGB = [0.118, 0.106, 0.08], PALE: RGB = [0.225, 0.205, 0.158], DARK: RGB = [0.026, 0.046, 0.034], PAINT: RGB = [0.088, 0.118, 0.074], FLOOR: RGB = [1, 1, 1];
export const BRASS: RGB = [0.78, 0.47, 0.15], BRONZE: RGB = [0.4, 0.245, 0.105], COPPER: RGB = [0.52, 0.24, 0.12], IRON: RGB = [0.075, 0.08, 0.078];
export const TIMBER: RGB = [0.13, 0.086, 0.052], OLD: RGB = [0.19, 0.132, 0.084];
export const LAMP: RGB = [6.5, 2.9, 0.75], GREEN: RGB = [0.09, 1.55, 0.56], AMBER: RGB = [3.0, 1.05, 0.2];
export type P3 = readonly [number, number, number];

export const chevron = (w: number, h: number, t: number): Raw => prism([[-w / 2, h], [0, h - w * 0.42], [w / 2, h], [w / 2, h - t], [0, h - w * 0.42 - t], [-w / 2, h - t]], 0.09);
const dome = lathe([[0.034, 0], [0.028, 0.018], [0, 0.028]], 6);
/** A line of rivet heads. `rot` turns their axis (up by default) to the wall's normal. */
export function rivets(b: Builder, a: P3, c: P3, n: number, rot: P3, color: RGB = BRONZE) {
  for (let i = 0; i < n; i++) { const t = n < 2 ? 0.5 : i / (n - 1); b.add('metal', dome, { at: [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], rot, color, kind: 0.05 }); }
}
/** Shell or sunrise in relief, opening upwards, facing +Z before `ry`. */
export function fan(b: Builder, x: number, y: number, z: number, ry: number, R: number, petals = 7, color: RGB = BRASS) {
  const M = new THREE.Matrix4(), T = new THREE.Matrix4();
  for (let k = 0; k < petals; k++) {
    const a = ((k + 0.5) / petals - 0.5) * Math.PI * 0.98, w = (Math.PI * R) / petals / 2.15, l = R * (1 - 0.1 * Math.abs(Math.sin(a)));
    M.makeRotationY(ry).setPosition(x, y, z).multiply(T.makeRotationZ(-a));
    b.add('metal', prism([[-w * 0.18, 0.12 * R], [w * 0.18, 0.12 * R], [w, l * 0.86], [w * 0.55, l], [-w * 0.55, l], [-w, l * 0.86]], 0.05 + 0.05 * (k % 2)), { matrix: M, color: k % 2 ? color : BRONZE });
  }
  M.makeRotationY(ry).setPosition(x, y, z).multiply(T.makeRotationX(Math.PI / 2));
  b.add('metal', lathe([[R * 0.24, 0], [R * 0.2, 0.1], [R * 0.09, 0.15], [0, 0.16]], 10), { matrix: M, color });
}
/** Octagon-topped doorway outline, from the outside in. */
export function archFrame(b: Builder, x: number, y: number, z: number, ry: number, w: number, h: number, t: number, depth: number, color: RGB, kind = 0) {
  const c = w * 0.3, i = w / 2 - t, ic = c - t * 0.42;
  b.add('metal', prism([[-w / 2, 0], [-w / 2, h - c], [-w / 2 + c, h], [w / 2 - c, h], [w / 2, h - c], [w / 2, 0], [i, 0], [i, h - t - ic], [i - ic, h - t], [-i + ic, h - t], [-i, h - t - ic], [-i, 0]], depth), { at: [x, y, z], rot: [0, ry, 0], color, kind });
}
export function rail(b: Builder, x0: number, z0: number, x1: number, z1: number, y: number) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.55)), ry = -Math.atan2(z1 - z0, x1 - x0);
  const post = lathe([[0.1, 0], [0.1, 0.06], [0.055, 0.1], [0.05, 0.98], [0.085, 1.02], [0.085, 1.08], [0.045, 1.11], [0.085, 1.17], [0.095, 1.24], [0.06, 1.32], [0, 1.35]], b.bevel ? 9 : 5);
  for (let i = 0; i <= n; i++) b.add('metal', post, { at: [x0 + ((x1 - x0) * i) / n, y, z0 + ((z1 - z0) * i) / n], color: BRASS });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (const [h, t] of [[0.95, 0.075], [0.78, 0.035], [0.2, 0.05]]) b.box('metal', cx, y + h, cz, L, t, t, { rot: [0, ry, 0], color: BRASS, b: 0.012 });
  for (let i = 0; i < n; i++) { // rising-sun bars in each bay
    const s = L / n, dx = (x1 - x0) / L, dz = (z1 - z0) / L, u = (i + 0.5) * s;
    for (const q of [-1, 0, 1]) { const w = q * (s * 0.3), l = Math.hypot(0.54, w); b.box('metal', x0 + dx * (u + w / 2), y + 0.48, z0 + dz * (u + w / 2), 0.03, l, 0.03, { rot: [0, ry, -Math.atan2(w, 0.54)], color: BRONZE, b: 0 }); }
    b.box('metal', x0 + dx * u, y + 0.25, z0 + dz * u, 0.2, 0.1, 0.05, { rot: [0, ry, 0], color: BRASS, b: 0.01 });
  }
}
/** Caged lamp on a side wall. */
export function sconce(b: Builder, side: number, y: number, z: number, group: number, color: RGB) {
  const cx = side * 12.35, n = b.bevel ? 12 : 8;
  b.box('metal', side * 12.62, y - 0.2, z, 0.18, 1.5, 0.34, { color: BRASS, solid: false });
  b.box('metal', side * 12.57, y - 1.05, z, 0.14, 0.4, 0.2, { color: BRONZE, solid: false });
  b.add('metal', lathe([[0.02, -0.34], [0.1, -0.22], [0.12, -0.12], [0.24, -0.04], [0.26, 0.02], [0.2, 0.05]], n), { at: [cx, y - 0.45, z], color: BRASS });
  b.add('metal', lathe([[0.24, 0], [0.22, 0.07], [0.12, 0.12], [0.1, 0.2], [0.03, 0.28], [0, 0.46]], n), { at: [cx, y + 0.45, z], color: BRASS });
  b.add('glow', lathe([[0.15, -0.42], [0.2, -0.3], [0.2, 0.3], [0.15, 0.44]], n), { at: [cx, y, z], color, kind: group });
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; b.box('metal', cx + Math.cos(a) * 0.225, y, z + Math.sin(a) * 0.225, 0.025, 0.9, 0.025, { color: BRONZE, b: 0 }); }
  for (const h of [-0.16, 0.16]) b.add('metal', lathe([[0.215, h], [0.24, h + 0.012], [0.215, h + 0.03]], n), { at: [cx, y, z], color: BRONZE });
}
/** Copper pipe through points, with flanges at both ends and along the straight runs. */
export function pipe(b: Builder, pts: P3[], r: number, kind = 0.12, color: RGB = COPPER) {
  const path: P3[] = [];
  pts.forEach((p, i) => { // round the corners
    if (!i || i === pts.length - 1) { path.push(p); return; }
    const near = (q: P3): P3 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), k = Math.min(0.5, (r * 2.4) / l); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; };
    const a = near(pts[i - 1]), c = near(pts[i + 1]);
    for (let k = 0; k <= 4; k++) { const t = k / 4, s = 1 - t; path.push([0, 1, 2].map((q) => s * s * a[q] + 2 * s * t * p[q] + t * t * c[q]) as unknown as P3); }
  });
  const up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), n = b.bevel ? 10 : 6;
  for (let i = 0; i + 1 < path.length; i++) {
    A.set(...path[i]); B.set(...path[i + 1]).sub(A);
    const l = B.length(); if (l < 1e-3) continue;
    M.makeRotationFromQuaternion(Q.setFromUnitVectors(up, B.normalize())).setPosition(A);
    b.add('metal', lathe([[r, -r * 0.12], [r, l + r * 0.12]], n), { matrix: M, color, kind });
    if (i === 0 || i === path.length - 2 || l > r * 6) b.add('metal', lathe([[r, r * 0.3], [r * 1.38, r * 0.35], [r * 1.38, r * 0.75], [r, r * 0.8]], n), { matrix: M, color: BRONZE, kind });
  }
}
/** Pressure dial facing +Z. */
export function gauge(b: Builder, x: number, y: number, z: number, r: number, turn: number) {
  const n = b.bevel ? 18 : 10, rot: P3 = [Math.PI / 2, 0, 0];
  b.add('metal', lathe([[r * 0.7, 0], [r * 1.12, 0.02], [r * 1.16, 0.1], [r, 0.14], [r * 0.93, 0.1]], n), { at: [x, y, z], rot, color: BRASS });
  b.add('glow', lathe([[r * 0.95, 0.07], [0, 0.071]], n), { at: [x, y, z], rot, color: [0.42, 0.29, 0.13], kind: GLOW.dial });
  for (let k = -3; k <= 3; k++) b.box('metal', x + Math.sin(k * 0.7) * r * 0.76, y + Math.cos(k * 0.7) * r * 0.76, z + 0.085, 0.018, r * 0.2, 0.01, { rot: [0, 0, -k * 0.7], color: IRON, kind: -1, b: 0, solid: false });
  b.box('metal', x + Math.sin(turn) * r * 0.3, y + Math.cos(turn) * r * 0.3, z + 0.1, 0.025, r * 0.75, 0.012, { rot: [0, 0, -turn], color: [0.02, 0.015, 0.012], kind: -1, b: 0, solid: false });
}
export function gear(teeth: number, r: number, d: number): Raw {
  const p: [number, number][] = [];
  for (let k = 0; k < teeth; k++) for (const [o, q] of [[0, 0.86], [0.22, 1], [0.5, 1], [0.72, 0.86]]) { const a = ((k + o) / teeth) * Math.PI * 2; p.push([Math.cos(a) * r * q, Math.sin(a) * r * q]); }
  return prism(p, d);
}
/** Glass tube with glowing liquid, standing at (x, y, z). */
export function vial(b: Builder, x: number, y: number, z: number, h: number, r: number, color: RGB) {
  const n = b.bevel ? 12 : 7;
  b.add('glow', lathe([[r, 0], [r, h]], n), { at: [x, y, z], color, kind: GLOW.vial });
  for (const q of [-0.09, h - 0.05]) b.add('metal', lathe([[0, 0], [r * 1.35, 0], [r * 1.35, 0.13], [r * 1.05, 0.17], [0, 0.17]], n), { at: [x, y + q, z], color: BRASS });
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; b.box('metal', x + Math.cos(a) * r * 1.14, y + h / 2, z + Math.sin(a) * r * 1.14, 0.03, h, 0.03, { color: BRONZE, b: 0, solid: false }); }
}
/** Heavy green banner with our own emblem: one path that forks in two, inside a ring. Faces +Z; hangs from (x, y). */
export function banner(b: Builder, x: number, y: number, z: number, w = 1.5, h = 3.3) {
  const nx = b.bevel ? 10 : 6, ny = b.bevel ? 8 : 4, g: Raw = { p: [], n: [], i: [], uv: [] }, k = w / 1.5;
  const fold = (u: number, v: number) => Math.sin(u * 9.4 + v * 1.3) * 0.05 * (0.3 + v) + Math.sin(u * 21) * 0.012, foot = (u: number) => h - Math.abs(u - 0.5) * 0.9 * w;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, e = 0.01, sx = (fold(u + e, v) - fold(u - e, v)) / (2 * e * w), l = Math.hypot(sx, 1);
    g.p.push((u - 0.5) * w, -foot(u) * v, fold(u, v)); g.n.push(-sx / l, 0, 1 / l); g.uv!.push(u, foot(u) * v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i, q = o + nx + 1; g.i.push(o, q, o + 1, o + 1, q, q + 1); }
  b.add('stone', g, { at: [x, y, z], color: [0.05, 0.165, 0.085], kind: KIND.cloth });
  b.box('metal', x, y + 0.04, z, w + 0.36, 0.09, 0.09, { color: BRASS, solid: false });
  for (const s of [-1, 1]) b.add('metal', lathe([[0, -0.1], [0.08, -0.03], [0.08, 0.03], [0, 0.1]], 8), { at: [x + s * (w / 2 + 0.2), y + 0.04, z], rot: [0, 0, Math.PI / 2], color: BRASS });
  const n = b.bevel ? 20 : 12, R = 0.42 * k, cy = y - h * 0.4, f = z + 0.09, ring: [number, number][] = [];
  for (const r of [R, R * 0.86]) for (let i = 0; i <= n; i++) { const a = ((r === R ? i : n - i) / n) * Math.PI * 1.999; ring.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const put = (q: Raw, dx: number, dy: number, rz = 0) => b.add('metal', q, { at: [x + dx, cy + dy, f], rot: [0, 0, rz], color: BRASS, kind: -0.3 });
  put(prism(ring, 0.03), 0, 0);
  const bar = (l: number) => prism([[-0.035 * k, 0], [0.035 * k, 0], [0.035 * k, l], [-0.035 * k, l]], 0.03), dot = prism(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 0.085 * k, Math.sin(i * 0.785) * 0.085 * k] as const), 0.035);
  put(bar(R * 0.72), 0, -R * 0.72); for (const s of [-1, 1]) { put(bar(R * 0.6), 0, 0, s * 0.72); put(dot, -s * R * 0.42, R * 0.48); }
  for (let i = -2; i <= 2; i++) put(prism([[-0.02 * k, R * 1.12], [0.02 * k, R * 1.12], [0.045 * k, R * 1.5], [-0.045 * k, R * 1.5]], 0.03), 0, 0, i * 0.3); // small sunrise
}
/** Hand wheel of a valve, axis towards +Z before `ry`. */
export function valve(b: Builder, x: number, y: number, z: number, r: number, ry = 0, color: RGB = [0.42, 0.1, 0.05]) {
  const T = new THREE.Matrix4(), M = new THREE.Matrix4(), base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), n = b.bevel ? 16 : 9, rim: [number, number][] = [[r * 0.84, -0.03], [r, -0.03], [r, 0.03], [r * 0.84, 0.03], [r * 0.84, -0.03]];
  b.add('metal', lathe(rim, n), { matrix: M.copy(base).multiply(T.makeRotationX(Math.PI / 2)), color, kind: 0.05 });
  b.add('metal', lathe([[0.05, -0.22], [0.05, 0.02], [r * 0.24, 0.02], [r * 0.2, 0.07], [0, 0.08]], 8), { matrix: M.copy(base).multiply(T.makeRotationX(Math.PI / 2)), color: BRASS });
  for (let k = 0; k < 4; k++) b.add('metal', prism([[-0.022, 0], [0.022, 0], [0.018, r * 0.9], [-0.018, r * 0.9]], 0.03), { matrix: M.copy(base).multiply(T.makeRotationZ((k * Math.PI) / 2 + 0.4)), color, kind: 0.05 });
}
/** Hanging lamp of stepped glass drums. */
export function lantern(b: Builder, x: number, y: number, z: number, k = 1) {
  b.box('metal', x, y + 3, z, 0.05, 4.4, 0.05, { color: BRONZE, b: 0, solid: false });
  for (const [q, r, h] of [[0, 0.5, 0.5], [0.52, 0.36, 0.34], [-0.36, 0.34, 0.34]].map((v) => v.map((n) => n * k))) {
    b.add('glow', lathe([[r * 0.92, 0], [r, h * 0.5], [r * 0.92, h]], 8), { at: [x, y + q, z], color: [3.8, 1.95, 0.66], kind: GLOW.warm });
    for (const e of [0, h]) b.add('metal', lathe([[0, e - 0.03], [r * 1.06, e - 0.03], [r * 1.06, e + 0.03], [0, e + 0.03]], 8), { at: [x, y + q, z], color: BRASS });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box('metal', x + Math.cos(a) * r, y + q + h / 2, z + Math.sin(a) * r, 0.03, h, 0.03, { color: BRASS, b: 0, solid: false }); }
  }
  b.add('metal', lathe([[0, -0.3], [0.1, -0.12], [0.2, 0]], 8), { at: [x, y - 0.36 * k, z], color: BRASS });
}
/** Rounded rectangle path. */
export function rounded(o: THREE.Path, hw: number, hh: number, q: number) {
  o.moveTo(-hw + q, -hh); o.lineTo(hw - q, -hh); o.quadraticCurveTo(hw, -hh, hw, -hh + q); o.lineTo(hw, hh - q); o.quadraticCurveTo(hw, hh, hw - q, hh);
  o.lineTo(-hw + q, hh); o.quadraticCurveTo(-hw, hh, -hw, hh - q); o.lineTo(-hw, -hh + q); o.quadraticCurveTo(-hw, -hh, -hw + q, -hh);
  return o;
}
/** Golden relief in a lit niche: a sun, layered waves and three fish of plain geometry. Local +Z looks out. */
export function relief(b: Builder, x: number, y: number, z: number, ry: number, w: number, h: number, group: number) {
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const put = (g: Raw, dx: number, dy: number, dz: number, rz: number, color: RGB, name = 'metal', kind = 0) => b.add(name, g, { matrix: M.copy(base).multiply(T.makeRotationZ(rz).setPosition(dx, dy, dz)), color, kind });
  const s = new THREE.Shape(); rounded(s, w / 2 + 0.16, h / 2 + 0.16, 0.3); s.holes.push(rounded(new THREE.Path(), w / 2, h / 2, 0.24));
  put(raw(new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false, curveSegments: 4 })), 0, 0, 0, 0, BRASS);
  put(prism([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], 0.03), 0, 0, 0.0, 0, [0.3, 0.2, 0.09]);
  put(prism([[-w / 2 + 0.1, 0], [w / 2 - 0.1, 0], [w / 2 - 0.1, 0.07], [-w / 2 + 0.1, 0.07]], 0.05), 0, -h / 2 + 0.03, 0.16, 0, [5, 2.9, 1.1], 'glow', group);
  for (let k = 0; k < 9; k++) { const a = (k / 8 - 0.5) * 2.6; put(prism([[-0.03, 0.42], [0.03, 0.42], [0.09, h * 0.62], [-0.09, h * 0.62]], 0.05), 0, -h * 0.1, 0.03, a, k % 2 ? BRONZE : BRASS); }
  put(prism(Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * 6.2832) * 0.36, Math.sin((i / 14) * 6.2832) * 0.36] as const), 0.1), 0, -h * 0.1, 0.04, 0, BRASS);
  for (let k = 0; k < 3; k++) { // waves
    const n = 13, pts: [number, number][] = [[w / 2 - 0.02, -h / 2], [-w / 2 + 0.02, -h / 2]];
    for (let i = 0; i <= n; i++) pts.splice(2 + i, 0, [-w / 2 + 0.02 + ((w - 0.04) * i) / n, -h * (0.12 + k * 0.1) + 0.07 * Math.sin(i * 1.45 + k * 2)]);
    put(prism(pts, 0.06 + k * 0.05), 0, 0, 0.03, 0, k % 2 ? BRONZE : BRASS);
  }
  for (const [dx, dy, r] of [[-w * 0.26, h * 0.22, 0.3], [w * 0.24, h * 0.3, -0.35], [w * 0.05, h * 0.4, 0.15]]) put(prism([[-0.24, 0], [-0.08, 0.09], [0.1, 0.07], [0.17, 0], [0.28, 0.1], [0.28, -0.1], [0.17, 0], [0.1, -0.07], [-0.08, -0.09]].filter((_, i) => i !== 6) as [number, number][], 0.07), dx, dy, 0.05, r, BRASS);
}
