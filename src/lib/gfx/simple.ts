/* 3D for every game — simpler shapes of what moves (karts, drivers), made from the real ones.
   simplify() joins the corners that fall in the same small cube and drops the triangles that vanish with it: bolts, springs
   and round edges go, the outline and the colours stay. With a cube of 3 cm, from 13 m on, no corner moves two pixels. */
import * as THREE from 'three';
import { optimize } from './zones';

export function simplify(g: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), C = g.getAttribute('color'), ix = g.getIndex(), n = P.count;
  if (!g.boundingBox) g.computeBoundingBox();
  const lo = g.boundingBox!.min, hi = g.boundingBox!.max, nx = Math.floor((hi.x - lo.x) / cell) + 2, ny = Math.floor((hi.y - lo.y) / cell) + 2;
  const place = new Map<number, [number, number, number, number]>(), at = new Float64Array(n), who = new Int32Array(n), keep: number[] = [], seen = new Map<number, number>(), nor: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), c = Math.floor((x - lo.x) / cell + 0.5) + nx * (Math.floor((y - lo.y) / cell + 0.5) + ny * Math.floor((z - lo.z) / cell + 0.5));
    at[i] = c;
    const p = place.get(c);
    if (p) { p[0] += x; p[1] += y; p[2] += z; p[3]++; } else place.set(c, [x, y, z, 1]);
    // corners of another colour, or that look another way, stay apart: the edges stay sharp
    const a = N ? N.getX(i) : 0, b = N ? N.getY(i) : 1, d = N ? N.getZ(i) : 0, A = Math.abs(a), B = Math.abs(b), D = Math.abs(d);
    const side = A > B && A > D ? (a > 0 ? 0 : 1) : B > D ? (b > 0 ? 2 : 3) : d > 0 ? 4 : 5, hue = C ? ((C.getX(i) * 15) | 0) + 16 * ((C.getY(i) * 15) | 0) + 256 * ((C.getZ(i) * 15) | 0) : 0;
    const key = (c * 6 + side) * 65536 + (hue & 65535);
    let k = seen.get(key);
    if (k === undefined) { k = keep.length; seen.set(key, k); keep.push(i); nor.push(0, 0, 0); }
    nor[k * 3]! += a; nor[k * 3 + 1]! += b; nor[k * 3 + 2]! += d;
    who[i] = k;
  }
  const index: number[] = [], once = new Set<string>(), m = ix ? ix.count : n;
  for (let t = 0; t + 2 < m; t += 3) {
    const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2, A = at[a]!, B = at[b]!, D = at[c]!;
    if (A === B || B === D || A === D) continue;
    const id = A < B && A < D ? `${A},${B},${D}` : B < D ? `${B},${D},${A}` : `${D},${A},${B}`;
    if (once.has(id)) continue;
    once.add(id);
    index.push(who[a]!, who[b]!, who[c]!);
  }
  const out = new THREE.BufferGeometry(), v = new THREE.Vector3();
  for (const [name, a] of Object.entries(g.attributes)) {
    const w = a.itemSize, d = new Float32Array(keep.length * w);
    keep.forEach((s, k) => {
      if (name === 'position') { const p = place.get(at[s]!)!; d.set([p[0] / p[3], p[1] / p[3], p[2] / p[3]], k * 3); }
      else if (name === 'normal') { v.fromArray(nor, k * 3).normalize(); d.set([v.x, v.y, v.z], k * 3); }
      else for (let j = 0; j < w; j++) d[k * w + j] = a.getComponent(s, j);
    });
    out.setAttribute(name, new THREE.BufferAttribute(d, w));
  }
  out.setIndex(index);
  out.boundingBox = g.boundingBox!.clone(); out.boundingSphere = (g.boundingSphere ?? out.boundingBox.getBoundingSphere(new THREE.Sphere())).clone();
  return out;
}

const made = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
/** The same model may ride in several games at once (the drivers): each simpler shape is made once. */
function simpler(g: THREE.BufferGeometry, cell: number) {
  let by = made.get(g);
  if (!by) made.set(g, (by = new Map()));
  let s = by.get(cell);
  if (!s) by.set(cell, (s = simplify(g, cell)));
  return s;
}

const tris = (g: THREE.BufferGeometry) => (g.getIndex()?.count ?? g.getAttribute('position').count) / 3;

/* Making them takes a few milliseconds each: one at a time, a little every frame. Meanwhile the real shape is drawn. */
let todo: { who: Afar; run: () => void }[] = [];
export function makeShapes(ms = 4) {
  if (!todo.length) return;
  const t0 = performance.now();
  do todo.shift()!.run(); while (todo.length && performance.now() - t0 < ms);
}

interface Part { m: THREE.Mesh; shapes: (THREE.BufferGeometry | undefined)[] }
/** Something that moves, with simpler shapes for afar and for its shadow. `steps`: from so many metres on, cubes of so many metres. */
export class Afar {
  private list: Part[] = [];
  private now = 0;
  /** `shadow`: the size of the cubes for the shape that casts the shadow. */
  constructor(root: THREE.Object3D, private steps: { at: number; cell: number }[], shadow: number, skip: (m: THREE.Mesh) => boolean = () => false) {
    if (!optimize()) return;
    root.updateWorldMatrix(true, true);
    const base = root.getWorldScale(new THREE.Vector3()).x || 1, s = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || tris(m.geometry) < 300 || skip(m)) return;
      const k = Math.max(1e-3, m.getWorldScale(s).x / base), g = m.geometry, x: Part = { m, shapes: [g] }, all = [{ at: 0, shape: g }];
      this.list.push(x);
      // (closeScene() frees them all; hidden, because three copies userData as text when a mesh is cloned)
      Object.defineProperty(m.userData, 'detail', { value: all, enumerable: false, configurable: true });
      [...steps.map((q) => q.cell), shadow].forEach((c, i) => todo.push({ who: this, run: () => {
        const q = (x.shapes[i + 1] = simpler(i ? x.shapes[1]! : g, Math.round((c / k) * 1e4) / 1e4)); // (the plainer ones, from the first: four times faster)
        all.push({ at: steps[i]?.at ?? Infinity, shape: q });
      } }));
    });
  }
  /** Once a frame, how far the camera is. */
  look(d: number) {
    let k = this.steps.length;
    while (k > 0 && d < this.steps[k - 1]!.at + (k > this.now ? 1.5 : 0)) k--;
    this.now = k;
    this.wear(k);
  }
  /** While shadows are drawn: a shadow has no bolts. */
  shade(on: boolean) { const n = this.steps.length; this.wear(on && this.now < n ? n + 1 : this.now); }
  dispose() { todo = todo.filter((t) => t.who !== this); for (const x of this.list) for (const g of x.shapes) g?.dispose(); }
  private wear(k: number) { for (const x of this.list) x.m.geometry = x.shapes[k] ?? (k ? x.shapes[1] : undefined) ?? x.shapes[0]!; }
}
