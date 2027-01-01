/* Solids with true bevels for the vault: turned pieces and cut plates whose flat faces stay flat
   and whose edges catch the light. They go into the scene's Builder like any other piece. */
import * as THREE from 'three';
import type { Raw } from '../scene/builder';

export type P2 = readonly [number, number];
/** Piece turned around +Z. Profile as [radius, z]: from the back edge, round the front, to the axis. */
export function turned(profile: readonly P2[], seg: number, b = 0.02, from = 0, to = Math.PI * 2): Raw {
  const line: { r: number; z: number; nr: number; nz: number }[] = [];
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, z0] = profile[i], [r1, z1] = profile[i + 1], l = Math.hypot(r1 - r0, z1 - z0) || 1, c = Math.min(b, l * 0.4) / l, nr = (z1 - z0) / l, nz = -(r1 - r0) / l, a = i ? c : 0, e = i + 2 < profile.length ? c : 0;
    line.push({ r: r0 + (r1 - r0) * a, z: z0 + (z1 - z0) * a, nr, nz }, { r: r1 + (r0 - r1) * e, z: z1 + (z0 - z1) * e, nr, nz });
  }
  const out: Raw = { p: [], n: [], i: [] }, n = line.length;
  for (let j = 0; j <= seg; j++) { const t = from + ((to - from) * j) / seg, c = Math.cos(t), s = Math.sin(t); for (const q of line) { out.p.push(q.r * c, q.r * s, q.z); out.n.push(q.nr * c, q.nr * s, q.nz); } }
  for (let j = 0; j < seg; j++) for (let i = 0; i + 1 < n; i++) {
    const a = j * n + i, d = a + 1, e = a + n, f = e + 1;
    if (line[i].r > 1e-3) out.i.push(a, e, f);
    if (line[i + 1].r > 1e-3) out.i.push(a, f, d);
  }
  return out;
}
/** Plate cut along an outline, from z = 0 to z = h, with a bevelled front edge and no back. It may have windows. */
export function plate(points: readonly P2[], h: number, b = 0.02, windows: readonly (readonly P2[])[] = []): Raw {
  const pts = points.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const n = pts.length, out: Raw = { p: [], n: [], i: [] }, nor = pts.map((p, i) => { const q = pts[(i + 1) % n], l = p.distanceTo(q) || 1; return [(q.y - p.y) / l, -(q.x - p.x) / l]; });
  const inner = pts.map((p, i) => { const a = nor[(i + n - 1) % n], c = nor[i], k = b / Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]); return new THREE.Vector2(p.x - (a[0] + c[0]) * k, p.y - (a[1] + c[1]) * k); });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [x, y] = nor[i], o = out.p.length / 3;
    out.p.push(pts[i].x, pts[i].y, 0, pts[j].x, pts[j].y, 0, pts[j].x, pts[j].y, h - b, pts[i].x, pts[i].y, h - b, inner[j].x, inner[j].y, h, inner[i].x, inner[i].y, h);
    for (let k = 0; k < 4; k++) out.n.push(x, y, 0);
    out.n.push(0, 0, 1, 0, 0, 1);
    out.i.push(o, o + 1, o + 2, o, o + 2, o + 3, o + 3, o + 2, o + 4, o + 3, o + 4, o + 5);
  }
  const o = out.p.length / 3;
  const holes = windows.map((w) => { const q = w.map(([x, y]) => new THREE.Vector2(x, y)); if (!THREE.ShapeUtils.isClockWise(q)) q.reverse(); return q; });
  for (const v of [...inner, ...holes.flat()]) { out.p.push(v.x, v.y, h); out.n.push(0, 0, 1); }
  for (const q of holes) q.forEach((a, i) => { // their walls look inwards
    const c = q[(i + 1) % q.length], l = a.distanceTo(c) || 1, k = out.p.length / 3, x = (c.y - a.y) / l, y = -(c.x - a.x) / l;
    out.p.push(a.x, a.y, 0, c.x, c.y, 0, c.x, c.y, h, a.x, a.y, h); for (let j = 0; j < 4; j++) out.n.push(x, y, 0);
    out.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(inner, holes)) out.i.push(o + a, o + c, o + d);
  return out;
}
/** Outline of a slice of ring. Angles from straight up, clockwise. */
export function slice(r0: number, r1: number, a0: number, a1: number, n = 6): P2[] {
  const at = (r: number, a: number): P2 => [Math.sin(a) * r, Math.cos(a) * r], k = Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n);
  return [...k.map((a) => at(r1, a)), ...k.slice().reverse().map((a) => at(r0, a))];
}
/** Straight bar between two points of the front plane. */
export function strip(a: P2, c: P2, w: number, h: number, b = 0.015): Raw {
  const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, x = (-(c[1] - a[1]) / l) * (w / 2), y = ((c[0] - a[0]) / l) * (w / 2);
  return plate([[a[0] + x, a[1] + y], [a[0] - x, a[1] - y], [c[0] - x, c[1] - y], [c[0] + x, c[1] + y]], h, b);
}
/** The same turned piece laid along another axis: +Y or +X. */
export function along(axis: 'x' | 'y', g: Raw, flat = 1): Raw {
  for (const v of [g.p, g.n]) for (let k = 0; k < v.length; k += 3) {
    const [x, y, z] = [v[k], v[k + 1], v[k + 2]];
    if (axis === 'y') { v[k + 1] = z; v[k + 2] = -y * flat; } else { v[k] = z; v[k + 2] = -x; }
  }
  return g;
}
