/**
 * "Where Is It?" · personas — ¿cuánto se mete un punto dentro de una pieza? Sobre los triángulos REALES de cada
 * primitiva del mobiliario (los mismos que se dibujan): piezas convexas por sus planos; el resto por paridad de rayos y
 * distancia al triángulo más cercano. Independiente de la silueta por rodajas que usa el juego para colocar.
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function shape(s) {
  const at = (i) => [s.pts[i * 3], s.pts[i * 3 + 1], s.pts[i * 3 + 2]];
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.pts.length; i++) { const a = i % 3; if (s.pts[i] < lo[a]) lo[a] = s.pts[i]; if (s.pts[i] > hi[a]) hi[a] = s.pts[i]; }
  const c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  const planes = [], tris = [];
  let edges = new Map(), convex = true;
  const key = (p) => p.map((v) => Math.round(v * 1e4)).join(',');
  for (let i = 0; i < s.idx.length; i += 3) {
    const A = at(s.idx[i]), B = at(s.idx[i + 1]), C = at(s.idx[i + 2]);
    let n = cross(sub(B, A), sub(C, A));
    const l = Math.hypot(...n);
    if (l < 1e-10) continue;
    n = n.map((v) => v / l);
    tris.push([A, B, C]);
    for (const [p, q] of [[A, B], [B, C], [C, A]]) { const a = key(p), b = key(q); const k = a < b ? `${a}|${b}` : `${b}|${a}`; edges.set(k, (edges.get(k) ?? 0) + 1); }
    if (dot(n, sub(c, A)) > 0) n = n.map((v) => -v);
    planes.push([...n, dot(n, A)]);
  }
  // a closed skin: every edge has two triangles (open sheets — a rug, a quad — have no inside)
  let open = 0;
  for (const v of edges.values()) if (v % 2) open++;
  for (let i = 0; i < s.pts.length && convex; i += 3) for (const p of planes) if (p[0] * s.pts[i] + p[1] * s.pts[i + 1] + p[2] * s.pts[i + 2] - p[3] > 2e-3) { convex = false; break; }
  const flat = Math.min(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < 1e-4;
  const closed = convex || open === 0;
  // an open pot or bin (a lathe without lid): what counts is its outline at each height
  const slabs = !closed && !flat && s.slabs ? s.slabs : null;
  return { tag: s.tag, bucket: s.bucket, lo, hi, planes: convex ? dedupe(planes) : null, tris, slabs, solid: !flat && tris.length > 3 && (closed || !!slabs) };
}
function dedupe(ps) {
  const m = new Map();
  for (const p of ps) m.set(p.map((v) => Math.round(v * 1e3)).join(','), p);
  return [...m.values()];
}
function triDist(p, [a, b, c]) {
  // closest point on a triangle (Ericson)
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  const L = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  if (d1 <= 0 && d2 <= 0) return L(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return L(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return L([a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return L(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return L([a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]); }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return L([b[0] + (c[0] - b[0]) * w, b[1] + (c[1] - b[1]) * w, b[2] + (c[2] - b[2]) * w]); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  return L([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
function insideMesh(p, tris) {
  // parity along a slanted ray, so it never runs along a face
  const d = [0.4376, 0.7681, 0.4672];
  let n = 0;
  for (const [a, b, c] of tris) {
    const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det, s = sub(p, a), u = f * dot(s, h);
    if (u < 0 || u > 1) continue;
    const q = cross(s, e1), v = f * dot(d, q);
    if (v < 0 || u + v > 1) continue;
    if (f * dot(e2, q) > 0) n++;
  }
  return n % 2 === 1;
}
/** Depth of a point inside a piece (0 = outside). */
export function depth(sh, x, y, z) {
  if (!sh.solid || x <= sh.lo[0] || x >= sh.hi[0] || y <= sh.lo[1] || y >= sh.hi[1] || z <= sh.lo[2] || z >= sh.hi[2]) return 0;
  if (sh.planes) {
    let d = Infinity;
    for (const p of sh.planes) { const k = p[3] - (p[0] * x + p[1] * y + p[2] * z); if (k <= 0) return 0; if (k < d) d = k; }
    return d;
  }
  if (sh.slabs) {
    const sl = sh.slabs[Math.floor(y / 0.1)];
    if (!sl) return 0;
    let d = Infinity;
    for (let k = 0; k < sl.length; k++) { const a = (k * 2 * Math.PI) / sl.length, q = sl[k] - (x * Math.cos(a) + z * Math.sin(a)); if (q <= 0) return 0; if (q < d) d = q; }
    return d;
  }
  const P = [x, y, z];
  if (!insideMesh(P, sh.tris)) return 0;
  let d = Infinity;
  for (const t of sh.tris) { const k = triDist(P, t); if (k < d) d = k; }
  return d;
}
/** Deepest point of a cloud (moved by dx, dy, dz) inside any of the pieces. */
export function deepest(pts, shapes, dx = 0, dy = 0, dz = 0, stopAt = Infinity) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pts.length; i++) { const a = i % 3; if (pts[i] < lo[a]) lo[a] = pts[i]; if (pts[i] > hi[a]) hi[a] = pts[i]; }
  const near = shapes.filter((s) => s.solid && s.hi[0] > lo[0] + dx && s.lo[0] < hi[0] + dx && s.hi[1] > lo[1] + dy && s.lo[1] < hi[1] + dy && s.hi[2] > lo[2] + dz && s.lo[2] < hi[2] + dz);
  let best = 0, tag = '', at = null, index = -1;
  for (const s of near) for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i] + dx, y = pts[i + 1] + dy, z = pts[i + 2] + dz, d = depth(s, x, y, z);
    if (d > best) { best = d; tag = s.tag || 'decor'; at = [x, y, z]; index = i / 3; if (d > stopAt) return { d: best, tag, at, index }; }
  }
  return { d: best, tag, at, index };
}
