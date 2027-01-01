/* Collects the pieces of the scene into a few big meshes, one per material, and
   bakes soft contact shade into them. */
import * as THREE from 'three';

export type RGB = readonly [number, number, number];
export interface Raw { p: number[]; n: number[]; i: number[]; uv?: number[] }
interface Bucket { p: number[]; n: number[]; uv: number[]; c: number[]; s: number[]; i: number[] }
export interface Put { at?: readonly [number, number, number]; rot?: readonly [number, number, number]; color?: RGB; kind?: number; matrix?: THREE.Matrix4 }

export const random = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Box with softened edges: the faces share their normals with the bevels, so edges catch light. */
export function bevelBox(w: number, h: number, d: number, b = 0.03): Raw {
  const H = [w / 2, h / 2, d / 2];
  b = Math.min(b, H[0] * 0.8, H[1] * 0.8, H[2] * 0.8);
  const out: Raw = { p: [], n: [], i: [] };
  const id = new Map<string, number>();
  const corner = (axis: number, s: number[]) => {
    const key = `${axis}|${s}`;
    if (id.has(key)) return id.get(key)!;
    const v = [0, 1, 2].map((a) => s[a] * (H[a] - (a === axis || b === 0 ? 0 : b)));
    out.p.push(...v);
    out.n.push(...[0, 1, 2].map((a) => (a === axis ? s[a] : 0)));
    id.set(key, out.p.length / 3 - 1);
    return out.p.length / 3 - 1;
  };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const tri = (a: number, e: number, f: number, dir: number[]) => {
    A.fromArray(out.p, a * 3); B.fromArray(out.p, e * 3).sub(A); C.fromArray(out.p, f * 3).sub(A);
    if (B.cross(C).dot(A.fromArray(dir)) < 0) out.i.push(a, f, e); else out.i.push(a, e, f);
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const t = [0, 0, 0]; t[a] = s; t[u] = x; t[v] = y; return corner(a, t); });
    const dir = [0, 0, 0]; dir[a] = s;
    tri(q[0], q[1], q[2], dir); tri(q[0], q[2], q[3], dir);
  }
  if (b > 0) {
    for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const r of [-1, 1]) {
      const u = (a + 1) % 3, v = (a + 2) % 3;
      const t1 = [0, 0, 0], t2 = [0, 0, 0];
      t1[a] = -1; t2[a] = 1; t1[u] = t2[u] = s; t1[v] = t2[v] = r;
      const dir = [0, 0, 0]; dir[u] = s; dir[v] = r;
      const q = [corner(u, t1), corner(u, t2), corner(v, t2), corner(v, t1)];
      tri(q[0], q[1], q[2], dir); tri(q[0], q[2], q[3], dir);
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z]), [x, y, z]);
  }
  return out;
}
/** Flat polygon (x, y) extruded from z = 0 to z = depth. */
export function prism(points: readonly (readonly [number, number])[], depth: number): Raw {
  const pts = points.map(([x, y]) => new THREE.Vector2(x, y));
  if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
  const out: Raw = { p: [], n: [], i: [] };
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  for (const [z, nz] of [[0, -1], [depth, 1]]) {
    const o = out.p.length / 3;
    for (const v of pts) { out.p.push(v.x, v.y, z); out.n.push(0, 0, nz); }
    for (const [a, b, c] of tris) if (nz > 0) out.i.push(o + a, o + b, o + c); else out.i.push(o + a, o + c, o + b);
  }
  pts.forEach((a, k) => {
    const b = pts[(k + 1) % pts.length], l = a.distanceTo(b) || 1, o = out.p.length / 3;
    const nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l;
    out.p.push(a.x, a.y, 0, b.x, b.y, 0, b.x, b.y, depth, a.x, a.y, depth);
    for (let q = 0; q < 4; q++) out.n.push(nx, ny, 0);
    out.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return out;
}
export function raw(g: THREE.BufferGeometry, uv = false): Raw {
  const i = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, k) => k);
  const r: Raw = { p: Array.from(g.attributes.position.array), n: Array.from(g.attributes.normal.array), i, uv: uv ? Array.from(g.attributes.uv.array) : undefined };
  g.dispose();
  return r;
}
/** Turned piece: [radius, height] pairs from the bottom up. */
export const lathe = (profile: readonly (readonly [number, number])[], seg = 14, uv = false) => raw(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg), uv);
export const tube = (points: readonly (readonly [number, number, number])[], r: number, seg: number, sides = 6, closed = false) =>
  raw(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), seg, r, sides, closed), true);
/** Subdivided rectangle in the plane whose normal is the given axis (+/-1..3), so shade can vary across it. */
export function sheet(axis: 1 | -1 | 2 | -2 | 3 | -3, u0: number, u1: number, v0: number, v1: number, at: number, step: number): Raw {
  const a = Math.abs(axis) - 1, s = Math.sign(axis), u = (a + 1) % 3, v = (a + 2) % 3;
  const nu = Math.max(1, Math.round(Math.abs(u1 - u0) / step)), nv = Math.max(1, Math.round(Math.abs(v1 - v0) / step));
  const out: Raw = { p: [], n: [], i: [] };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const q = [0, 0, 0], m = [0, 0, 0];
    q[a] = at; q[u] = u0 + ((u1 - u0) * i) / nu; q[v] = v0 + ((v1 - v0) * j) / nv; m[a] = s;
    out.p.push(...q); out.n.push(...m);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const o = j * (nu + 1) + i, w = o + nu + 1;
    if (s > 0) out.i.push(o, o + 1, w + 1, o, w + 1, w); else out.i.push(o, w + 1, o + 1, o, w, w + 1);
  }
  return out;
}

const M = new THREE.Matrix4(), N = new THREE.Matrix3(), V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);

export class Builder {
  buckets = new Map<string, Bucket>();
  walls: number[][] = [];
  /** Added to `kind` of every metal piece: negative = polished, positive = greener. */
  patina = 0;
  /** Metal that hangs on walls goes to a mesh of its own, 'trim', that throws no shadow: half the cost. */
  trim = false;
  constructor(public bevel = true) {}
  private bucket(name: string) {
    let b = this.buckets.get(name);
    if (!b) this.buckets.set(name, (b = { p: [], n: [], uv: [], c: [], s: [], i: [] }));
    return b;
  }
  add(name: string, g: Raw, { at = [0, 0, 0], rot = [0, 0, 0], color = [1, 1, 1], kind = 0, matrix }: Put = {}) {
    const b = this.bucket(name === 'metal' && this.trim ? 'trim' : name), base = b.p.length / 3;
    if (matrix) M.copy(matrix); else M.compose(V.set(at[0], at[1], at[2]), Q.setFromEuler(E.set(rot[0], rot[1], rot[2])), ONE);
    N.getNormalMatrix(M);
    for (let k = 0; k < g.p.length; k += 3) {
      V.set(g.p[k], g.p[k + 1], g.p[k + 2]).applyMatrix4(M);
      W.set(g.n[k], g.n[k + 1], g.n[k + 2]).applyMatrix3(N).normalize();
      b.p.push(V.x, V.y, V.z);
      b.n.push(W.x, W.y, W.z);
      if (g.uv) b.uv.push(g.uv[(k / 3) * 2], g.uv[(k / 3) * 2 + 1]);
      else { // world-size projection on the axis the face looks to
        const x = Math.abs(W.x), y = Math.abs(W.y), z = Math.abs(W.z);
        if (y >= x && y >= z) b.uv.push(V.x / 3, V.z / 3); else if (x >= z) b.uv.push(V.z / 3, V.y / 3); else b.uv.push(V.x / 3, V.y / 3);
      }
      b.c.push(color[0], color[1], color[2]);
      b.s.push(name === 'metal' ? kind + this.patina : kind, 0);
    }
    for (const q of g.i) b.i.push(base + q);
  }
  /** Box by its centre and size. `solid` boxes darken what stands next to them. */
  box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, o: Put & { b?: number; solid?: boolean } = {}) {
    this.add(name, bevelBox(w, h, d, this.bevel ? (o.b ?? 0.03) : 0), { ...o, at: [x, y, z] });
    if (o.solid !== false && Math.min(w, h, d) > 0.16 && !o.rot) this.walls.push([x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2]);
  }
  /** Board with the grain along its longest side. */
  board(name: string, x: number, y: number, z: number, w: number, h: number, d: number, seed: number, o: Put & { b?: number } = {}) {
    const g = bevelBox(w, h, d, this.bevel ? (o.b ?? 0.018) : 0);
    g.uv = grain(g, w, h, d, seed);
    this.add(name, g, { ...o, at: [x, y, z] });
  }
  /** Soft shade where surfaces meet: a dozen short rays per vertex against the solid boxes nearby. */
  shade(reach = 2.6, rays = 14) {
    const cell = 2.6, grid = new Map<string, number[][]>();
    for (const w of this.walls) for (let i = Math.floor((w[0] - reach) / cell); i <= Math.floor((w[3] + reach) / cell); i++)
      for (let k = Math.floor((w[2] - reach) / cell); k <= Math.floor((w[5] + reach) / cell); k++) { const q = `${i},${k}`; if (!grid.has(q)) grid.set(q, []); grid.get(q)!.push(w); }
    const dirs = Array.from({ length: rays }, (_, i) => { const y = 1 - (2 * i + 1) / rays, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; });
    for (const [name, b] of this.buckets) {
      if (name === 'glow') continue;
      for (let v = 0; v < b.p.length / 3; v++) {
        const n = [b.n[v * 3], b.n[v * 3 + 1], b.n[v * 3 + 2]];
        const o = [0, 1, 2].map((a) => b.p[v * 3 + a] + n[a] * 0.05);
        const near = grid.get(`${Math.floor(o[0] / cell)},${Math.floor(o[2] / cell)}`);
        if (!near) continue;
        let sum = 0, all = 0;
        for (const d0 of dirs) {
          let c = d0[0] * n[0] + d0[1] * n[1] + d0[2] * n[2];
          const f = c < 0 ? -1 : 1; c *= f;
          if (c < 0.08) continue;
          all += c;
          let best = reach;
          for (const w of near) {
            let t0 = 0, t1 = best;
            for (let a = 0; a < 3 && t0 < t1; a++) {
              const d = d0[a] * f;
              if (Math.abs(d) < 1e-5) { if (o[a] < w[a] || o[a] > w[a + 3]) t0 = 1e9; continue; }
              const p = (w[a] - o[a]) / d, q = (w[a + 3] - o[a]) / d;
              t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
            }
            if (t0 < t1) best = Math.min(best, t0);
          }
          sum += c * (1 - best / reach);
        }
        b.s[v * 2 + 1] = Math.min(1, (sum / all) * 1.25);
      }
    }
  }
  geometry(name: string) {
    const b = this.bucket(name), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(b.n, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(b.s, 2));
    g.setIndex(b.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(b.i, 1) : new THREE.Uint16BufferAttribute(b.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}
/** Texture coordinates of a board: 1 m across the tile, 2 m along it, starting anywhere. */
export function grain(g: Raw, w: number, h: number, d: number, seed: number) {
  const r = random(seed * 977 + 13), u0 = r(), v0 = r(), size = [w, h, d], long = size.indexOf(Math.max(w, h, d));
  const uv: number[] = [];
  for (let k = 0; k < g.p.length; k += 3) {
    const face = [0, 1, 2].reduce((a, q) => (Math.abs(g.n[k + q]) > Math.abs(g.n[k + a]) ? q : a), 0);
    const across = [0, 1, 2].find((a) => a !== face && a !== long)!;
    if (face === long) uv.push(u0 + g.p[k + (long + 1) % 3], v0 + g.p[k + (long + 2) % 3] * 0.04);
    else uv.push(u0 + g.p[k + across] + face * 0.31, v0 + g.p[k + long] / 2);
  }
  return uv;
}
