/**
 * "Where Is It?" · personas — la geometría REAL del lugar como piezas sólidas. Un Builder que anota cada primitiva
 * (caja, cilindro, esfera…) con la que se dibujan los muebles y el decorado: las mismas piezas que se ven. Cada una se
 * corta en rodajas horizontales de 10 cm y de cada rodaja se guarda su contorno convexo (función de soporte en 16
 * direcciones), que es con lo que plan.ts compara la silueta del cuerpo.
 */
import type { BufferGeometry } from 'three/webgpu';
import { Vector3 } from 'three/webgpu';
import { Builder, xf, type Mat, type Xf } from '../gfx/mesh';
import { buildAnchor } from '../gfx/anchors3d';
import { buildBackdrop } from '../gfx/env3d';
import { GEO } from '../gfx/quality';
import { buildWorld, type World } from '../gfx/layout';
import type { PeopleScene } from './scenes';

export const SLAB = 0.1, SLABS = 21, DIRS = 16;
export const DX = Array.from({ length: DIRS }, (_, k) => Math.cos((k * 2 * Math.PI) / DIRS));
export const DZ = Array.from({ length: DIRS }, (_, k) => Math.sin((k * 2 * Math.PI) / DIRS));

export interface Solid {
  /** frame it belongs to ('' = floor, walls, decor) */
  tag: string; bucket: string;
  pts: Float32Array; idx: Uint32Array;
  lo: [number, number, number]; hi: [number, number, number];
  /** per slab: support of its outline in each direction (null where it has nothing) */
  slabs: (Float32Array | null)[];
}

const v = new Vector3();
class Recorder extends Builder {
  tag = '';
  readonly solids: { tag: string; bucket: string; pts: Float32Array; idx: Uint32Array }[] = [];
  override add(g: BufferGeometry, mat: Mat, t?: Xf) {
    const m = this.top.clone();
    if (t) m.multiply(xf(t));
    const p = g.getAttribute('position'), pts = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pts[i * 3] = v.x; pts[i * 3 + 1] = v.y; pts[i * 3 + 2] = v.z; }
    const idx = g.index ? Uint32Array.from(g.index.array as ArrayLike<number>) : Uint32Array.from({ length: p.count }, (_, i) => i);
    this.solids.push({ tag: this.tag, bucket: mat.b ?? 'solid', pts, idx });
    super.add(g, mat, t);
  }
}

/** Points of a triangle mesh between two heights, folded into a support function. */
function slabSupport(pts: Float32Array, idx: Uint32Array, y0: number, y1: number): Float32Array | null {
  const out = new Float32Array(DIRS).fill(-Infinity);
  let any = false;
  const put = (x: number, z: number) => { any = true; for (let k = 0; k < DIRS; k++) { const s = x * DX[k]! + z * DZ[k]!; if (s > out[k]!) out[k] = s; } };
  for (let i = 0; i < idx.length; i += 3) {
    for (let e = 0; e < 3; e++) {
      const a = idx[i + e]! * 3, b = idx[i + ((e + 1) % 3)]! * 3;
      const ya = pts[a + 1]!, yb = pts[b + 1]!;
      if ((ya < y0 && yb < y0) || (ya > y1 && yb > y1)) continue;
      if (ya >= y0 && ya <= y1) put(pts[a]!, pts[a + 2]!);
      if (yb >= y0 && yb <= y1) put(pts[b]!, pts[b + 2]!);
      for (const y of [y0, y1]) if ((ya - y) * (yb - y) < 0) { const t = (y - ya) / (yb - ya); put(pts[a]! + (pts[b]! - pts[a]!) * t, pts[a + 2]! + (pts[b + 2]! - pts[a + 2]!) * t); }
    }
  }
  return any ? out : null;
}

export interface SceneSolids { world: World; all: { tag: string; bucket: string; pts: Float32Array; idx: Uint32Array }[]; near: Solid[] }

/** Builds the place once more, only to know what is where (nothing is sent to the GPU). */
export function buildSolids(s: PeopleScene): SceneSolids {
  const keep = { ...GEO };
  GEO.detail = 1; GEO.meadow = 0; GEO.flowers = 1;
  const world = buildWorld({ id: s.id, title: '', anchors: [], world: () => ({ ...s.world, rugs: undefined }) });
  const b = new Recorder();
  buildBackdrop(b, world, s.id);
  for (const f of world.frames) {
    b.tag = f.id;
    b.push({ x: (f.x0 + f.x1) / 2, y: f.y0, z: f.zf });
    buildAnchor(b, f, world.kind, s.info[f.id]!.word);
    b.pop();
  }
  Object.assign(GEO, keep);
  const [ax0, az0, ax1, az1] = s.area, M = 1.2;
  const near: Solid[] = [];
  for (const r of b.solids) {
    const lo: [number, number, number] = [Infinity, Infinity, Infinity], hi: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < r.pts.length; i += 3) for (let k = 0; k < 3; k++) { const q = r.pts[i + k]!; if (q < lo[k]!) lo[k] = q; if (q > hi[k]!) hi[k] = q; }
    if (hi[1] <= 0.021 || lo[1] > SLAB * SLABS || hi[0] < ax0 - M || lo[0] > ax1 + M || hi[2] < az0 - M || lo[2] > az1 + M) continue;
    // a blade of grass or a meadow flower: soft, people stand on it
    if (!r.tag && world.kind === 'garden' && hi[1] < 0.3 && hi[0] - lo[0] < 0.08 && hi[2] - lo[2] < 0.08) continue;
    const slabs = Array.from({ length: SLABS }, (_, k) => (hi[1] < k * SLAB || lo[1] > (k + 1) * SLAB ? null : slabSupport(r.pts, r.idx, k * SLAB, (k + 1) * SLAB)));
    near.push({ ...r, lo, hi, slabs });
  }
  return { world, all: b.solids, near };
}

/** Thin things people step on: rugs, the stripes of the crossing, flat stones (x0, z0, x1, z1, top). */
export function flatsOf(all: SceneSolids['all']): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [];
  for (const s of all) {
    let lx = Infinity, hx = -Infinity, lz = Infinity, hz = -Infinity, hy = -Infinity;
    for (let i = 0; i < s.pts.length; i += 3) { lx = Math.min(lx, s.pts[i]!); hx = Math.max(hx, s.pts[i]!); hy = Math.max(hy, s.pts[i + 1]!); lz = Math.min(lz, s.pts[i + 2]!); hz = Math.max(hz, s.pts[i + 2]!); }
    if (hy > 0 && hy <= 0.021 && hx - lx < 30) out.push([lx, lz, hx, hz, hy]);
  }
  return out;
}
/** Lowest and highest ground under somebody's feet. */
export function groundAt(flats: [number, number, number, number, number][], x: number, z: number): [number, number] {
  let lo = Infinity, hi = 0;
  for (const dx of [-0.2, 0, 0.2]) for (const dz of [-0.16, 0.04, 0.24]) {
    let y = 0;
    for (const f of flats) if (x + dx > f[0] && x + dx < f[2] && z + dz > f[1] && z + dz < f[3]) y = Math.max(y, f[4]);
    lo = Math.min(lo, y); hi = Math.max(hi, y);
  }
  return [lo, hi];
}
