/* Round walls for the tower. Angles from +X towards the back (-Z). */
import type { Raw } from '../scene/builder';

export type P3 = readonly [number, number, number];
export const around = (r: number, a: number, y: number): [number, number, number] => [Math.cos(a) * r, y, -Math.sin(a) * r];
/** Thick slice of a ring, closed on its six sides; the edges that show are softened by a narrow chamfer. */
export function shell(r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, seg: number, rows = 1): Raw {
  const out: Raw = { p: [], n: [], i: [] }, c = Math.min(0.025, (r1 - r0) / 4);
  const face = (pts: (readonly [number, number, number, number, number, number])[][]) => { // rows of points with their normals
    const o = out.p.length / 3, w = pts[0].length;
    for (const row of pts) for (const [x, y, z, a, b, d] of row) { out.p.push(x, y, z); out.n.push(a, b, d); }
    for (let j = 0; j + 1 < pts.length; j++) for (let i = 0; i + 1 < w; i++) {
      const q = o + j * w + i, [A, B, C] = [q, q + 1, q + w].map((k) => out.p.slice(k * 3, k * 3 + 3)), u = [0, 1, 2].map((k) => B[k] - A[k]), v = [0, 1, 2].map((k) => C[k] - A[k]);
      const d = (u[1] * v[2] - u[2] * v[1]) * out.n[q * 3] + (u[2] * v[0] - u[0] * v[2]) * out.n[q * 3 + 1] + (u[0] * v[1] - u[1] * v[0]) * out.n[q * 3 + 2];
      if (d > 0) out.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); else out.i.push(q, q + w, q + 1, q + 1, q + w, q + w + 1);
    }
  };
  const turn = Array.from({ length: seg + 1 }, (_, k) => a0 + ((a1 - a0) * k) / seg);
  const ring = (r: number, y: number, nr: number, ny: number) => turn.map((a) => { const [x, , z] = around(r, a, 0); return [x, y, z, Math.cos(a) * nr, ny, -Math.sin(a) * nr] as const; });
  const up = Array.from({ length: rows + 1 }, (_, k) => y0 + c + ((y1 - y0 - 2 * c) * k) / rows);
  face(up.map((y) => ring(r0, y, -1, 0)));
  face(up.map((y) => ring(r1, y, 1, 0)));
  for (const [y, s] of [[y1, 1], [y0, -1]] as const) { face([ring(r0 + c, y, 0, s), ring(r1 - c, y, 0, s)]); face([ring(r0, y - s * c, -0.7, 0.7 * s), ring(r0 + c, y, -0.7, 0.7 * s)]); face([ring(r1, y - s * c, 0.7, 0.7 * s), ring(r1 - c, y, 0.7, 0.7 * s)]); }
  for (const [a, s] of [[a0, -1], [a1, 1]] as const) { const n: P3 = [-Math.sin(a) * s, 0, -Math.cos(a) * s]; face([y0, y1].map((y) => [r0, r1].map((r) => [...around(r, a, y), ...n] as const))); }
  return out;
}
