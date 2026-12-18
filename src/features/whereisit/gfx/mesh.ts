/**
 * "Where Is It?" 3D — constructor de geometría procedural. Cada modelo se arma con primitivas (cajas biseladas,
 * cilindros, esferas, tornos...) que se FUSIONAN por "cubo" de material: un modelo completo (o la escena estática
 * entera) acaba en 1–3 draw calls. Color, rugosidad, metalicidad y patrón viajan como atributos por vértice
 * (`color`, `pbr`) y los lee el material TSL de materials.ts.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, LatheGeometry, Matrix3, Matrix4,
  Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3, IcosahedronGeometry, Shape, ExtrudeGeometry,
} from 'three/webgpu';
import { GEO } from './quality';

/** Round parts follow the quality tier: segment counts scale with GEO.detail. Counts under 8 are a shape on purpose
 *  (a triangle blade, a square post, a hexagonal pencil) and stay as they are. */
const seg8 = (n: number) => (n < 8 ? n : Math.max(8, Math.round(n * GEO.detail)));
const seg6 = (n: number) => (n < 6 ? n : Math.max(5, Math.round(n * GEO.detail)));

/** solid: opaco con patrón · glow: sin luz (emisivo) · glass: vidrio · front: frente de contenedor que se desvanece ·
 * door: puerta (o tapa) que gira sobre su bisagra y se abre cuando algo entra (ver Builder.door) */
/** 'shell' = room side walls: drawn like 'solid' but cast no shadow (they stand outside the resting view). */
export type Bucket = 'solid' | 'glow' | 'glass' | 'front' | 'door' | 'shell';
/** A door of a container: the anchor it belongs to, its hinge (world), the axis it turns on and how far it opens.
 * axis 'z' is a drawer: it slides forward `angle` metres. `band` (world Y) is the shelf it holds: only that drawer
 * opens when something goes in at that height. */
export interface DoorMeta { anchor: string; pivot: [number, number, number]; axis: 'x' | 'y' | 'z'; angle: number; band?: [number, number] }
/** c: color sRGB · r: rugosidad · m: metalicidad · p: patrón (ver materials.ts) · b: cubo */
export interface Mat { c: number; r?: number; m?: number; p?: number; b?: Bucket }

export const P = { plain: 0, wood: 1, planks: 2, fabric: 3, grass: 4, asphalt: 5, brick: 6, tiles: 7, pavers: 8, checker: 9, leaves: 10, water: 11, stripes: 12, metal: 13, soil: 14, fur: 15, subway: 16, porcelain: 17, lawn: 18, stone: 19, hedge: 20, siding: 21, bark: 22 } as const;

class Buf { pos: number[] = []; nor: number[] = []; col: number[] = []; pbr: number[] = []; idx: number[] = []; }

const _m = new Matrix4(), _n = new Matrix3(), _v = new Vector3(), _c = new Color(), _q = new Quaternion(), _e = new Euler();

export interface Xf { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
export function xf(t: Xf = {}): Matrix4 {
  _e.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0, 'YXZ');
  _q.setFromEuler(_e);
  return new Matrix4().compose(new Vector3(t.x ?? 0, t.y ?? 0, t.z ?? 0), _q.clone(), new Vector3(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1));
}

export class Builder {
  private bufs = new Map<string, Buf>();
  private stack: Matrix4[] = [new Matrix4()];
  /** key for 'front' parts (one fading mesh per container) */
  frontKey = '';
  /** current door (parts with bucket 'door' go to `door:<doorKey>`) and every door built so far */
  doorKey = '';
  readonly doors = new Map<string, DoorMeta>();
  tris = 0;

  /** Starts a door of `anchor`: its hinge at `pivot` (current local frame), turning on `axis` by `angle` radians to open
   * (or, for a drawer, sliding forward `angle` metres along z; `band` is the local Y range of what it holds). */
  door(anchor: string, pivot: [number, number, number], axis: 'x' | 'y' | 'z', angle: number, band?: [number, number]) {
    const n = [...this.doors.values()].filter((d) => d.anchor === anchor).length;
    this.doorKey = `${anchor}#${n}`;
    const oy = new Vector3(0, 0, 0).applyMatrix4(this.top).y;
    _v.set(pivot[0], pivot[1], pivot[2]).applyMatrix4(this.top);
    this.doors.set(this.doorKey, { anchor, pivot: [_v.x, _v.y, _v.z], axis, angle, band: band ? [band[0] + oy, band[1] + oy] : undefined });
  }

  push(t: Xf | Matrix4) { this.stack.push(this.top.clone().multiply(t instanceof Matrix4 ? t : xf(t))); }
  pop() { if (this.stack.length > 1) this.stack.pop(); }
  get top() { return this.stack[this.stack.length - 1] as Matrix4; }
  with(t: Xf, fn: () => void) { this.push(t); fn(); this.pop(); }

  /** Appends a (temporary) geometry transformed by the current matrix and `t`, then disposes it. */
  add(g: BufferGeometry, mat: Mat, t?: Xf) {
    const bucket = mat.b ?? 'solid';
    const key = bucket === 'front' ? `front:${this.frontKey}` : bucket === 'door' ? `door:${this.doorKey}` : bucket;
    let b = this.bufs.get(key);
    if (!b) { b = new Buf(); this.bufs.set(key, b); }
    _m.copy(this.top);
    if (t) _m.multiply(xf(t));
    _n.getNormalMatrix(_m);
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    const base = b.pos.length / 3;
    _c.setHex(mat.c);
    const pb = [mat.r ?? 0.6, mat.m ?? 0, mat.p ?? 0];
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_m);
      b.pos.push(_v.x, _v.y, _v.z);
      if (nor) _v.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize();
      else _v.set(0, 1, 0);
      b.nor.push(_v.x, _v.y, _v.z);
      b.col.push(_c.r, _c.g, _c.b);
      b.pbr.push(pb[0] as number, pb[1] as number, pb[2] as number);
    }
    const flip = _m.determinant() < 0;
    if (g.index) {
      const ix = g.index;
      for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i), c = ix.getX(i + 1), d = ix.getX(i + 2);
        if (flip) b.idx.push(base + a, base + d, base + c); else b.idx.push(base + a, base + c, base + d);
      }
      this.tris += ix.count / 3;
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        if (flip) b.idx.push(base + i, base + i + 2, base + i + 1); else b.idx.push(base + i, base + i + 1, base + i + 2);
      }
      this.tris += pos.count / 3;
    }
    g.dispose();
  }

  // ---------------------------------------------------------------------------------- primitives (centred)
  /** Box centred on (x,y,z); `bev` rounds its edges (absolute radius). */
  box(w: number, h: number, d: number, at: Xf, mat: Mat, bev = 0) {
    if (bev <= 0) { this.add(new BoxGeometry(w, h, d), mat, at); return; }
    const g = new BoxGeometry(w, h, d, 2, 2, 2).toNonIndexed();
    const r = Math.min(bev, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
    const p = g.getAttribute('position') as BufferAttribute, n = g.getAttribute('normal') as BufferAttribute;
    const inner = new Vector3(), v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      inner.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z)));
      v.sub(inner);
      if (v.lengthSq() < 1e-12) v.fromBufferAttribute(n, i);
      v.normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      v.multiplyScalar(r).add(inner);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    this.add(g, mat, at);
  }
  /** Box whose base sits at y (centred in x/z). */
  boxB(w: number, h: number, d: number, at: Xf, mat: Mat, bev = 0) { this.box(w, h, d, { ...at, y: (at.y ?? 0) + h / 2 }, mat, bev); }
  cyl(rt: number, rb: number, h: number, at: Xf, mat: Mat, seg = 16, open = false) { this.add(new CylinderGeometry(rt, rb, h, seg8(seg), 1, open), mat, at); }
  /** Cylinder whose base sits at y (`open`: no caps, e.g. a grass blade whose ends are never seen). */
  cylB(rt: number, rb: number, h: number, at: Xf, mat: Mat, seg = 16, open = false) { this.cyl(rt, rb, h, { ...at, y: (at.y ?? 0) + h / 2 }, mat, seg, open); }
  sphere(r: number, at: Xf, mat: Mat, ws = 16, hs = 12) { this.add(new SphereGeometry(r, seg8(ws), seg6(hs)), mat, at); }
  blob(r: number, at: Xf, mat: Mat, detail = 1) { this.add(new IcosahedronGeometry(r, detail), mat, at); }
  torus(R: number, r: number, at: Xf, mat: Mat, arc = Math.PI * 2, rs = 8, ts = 24) { this.add(new TorusGeometry(R, r, seg6(rs), seg8(ts), arc), mat, at); }
  lathe(pts: [number, number][], at: Xf, mat: Mat, seg = 20) { this.add(new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg8(seg)), mat, at); }
  /** Extruded 2D outline (x,y points) of thickness `d`, centred in z. */
  extrude(pts: [number, number][], d: number, at: Xf, mat: Mat, bevel = 0) {
    const s = new Shape(pts.map(([x, y]) => new Vector2(x, y)));
    const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: seg8(12) });
    g.translate(0, 0, -d / 2);
    this.add(g, mat, at);
  }
  /** Thin rod between two points. */
  rod(a: [number, number, number], b: [number, number, number], r: number, mat: Mat, seg = 8) {
    const va = new Vector3(...a), vb = new Vector3(...b);
    const len = va.distanceTo(vb);
    if (len < 1e-5) return;
    const g = new CylinderGeometry(r, r, len, seg8(seg), 1, false);
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    const m = new Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), q, new Vector3(1, 1, 1));
    g.applyMatrix4(m);
    this.add(g, mat);
  }
  /** Flat quad on the XZ plane (y up), centred. */
  quad(w: number, d: number, at: Xf, mat: Mat) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-w / 2, 0, d / 2, w / 2, 0, d / 2, w / 2, 0, -d / 2, -w / 2, 0, -d / 2]), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.add(g, mat, at);
  }

  /**
   * Grass blades straight into a bucket (no temporary geometry: thousands of them stay cheap to build). The lawn puts
   * them in 'shell', which takes shadows but casts none, so the shadow pass does not redraw every blade.
   * Each blade is a tapered, bent strip of `seg` segments; its colour runs from `root` (shaded, at the ground) to `tip`
   * (sunlit), and its normals lean up so the blade is lit like the lawn it grows from, from either side.
   */
  blade(x: number, z: number, h: number, w: number, yaw: number, bend: number, root: number, tip: number, rough = 0.85, seg = 2, key = 'solid') {
    let b = this.bufs.get(key);
    if (!b) { b = new Buf(); this.bufs.set(key, b); }
    const base = b.pos.length / 3;
    const cr = new Color(root), ct = new Color(tip);
    const dx = Math.cos(yaw), dz = -Math.sin(yaw);
    // the blade's facing direction (perpendicular to its width), where it bends to
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const hw = i === seg ? 0 : (w / 2) * (1 - t * 0.85);
      const off = bend * t * t * h, y = h * t * (1 - 0.25 * bend * t);
      const cx = x + fx * off, cz = z + fz * off;
      const c = cr.clone().lerp(ct, Math.pow(t, 0.8));
      const ny = 0.82, nf = 0.57;
      const reps = i === seg ? 1 : 2;
      for (let k = 0; k < reps; k++) {
        const s = reps === 1 ? 0 : k === 0 ? -1 : 1;
        b.pos.push(cx + dx * hw * s, y, cz + dz * hw * s);
        b.nor.push(fx * nf, ny, fz * nf);
        b.col.push(c.r, c.g, c.b);
        b.pbr.push(rough, 0, 0);
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = base + i * 2, n = a + 2;
      if (i === seg - 1) { b.idx.push(a, a + 1, n); this.tris += 1; }
      else { b.idx.push(a, a + 1, n + 1, a, n + 1, n); this.tris += 2; }
    }
  }

  keys(): string[] { return [...this.bufs.keys()]; }
  /** Builds the merged geometry for one bucket key (null when empty). */
  geometry(key: string): BufferGeometry | null {
    const b = this.bufs.get(key);
    if (!b || !b.idx.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(b.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(b.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(b.col), 3));
    g.setAttribute('pbr', new BufferAttribute(new Float32Array(b.pbr), 3));
    const n = b.pos.length / 3;
    g.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx), 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}
