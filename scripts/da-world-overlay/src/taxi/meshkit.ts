/**
 * Taxi Rush — a tiny geometry kit for vehicles and props built from boxes,
 * slabs and wheels in a local frame (a forward, b sideways, y up), with
 * vertex colours, merged into one BufferGeometry (one draw call per kit).
 */
import { BufferGeometry, Float32BufferAttribute } from 'three';

export type RGB = readonly [number, number, number];
export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
};

export class Kit {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  // the frame: origin, forward (a) and right (b) unit vectors on the ground plane
  private ox = 0; private oy = 0; private oz = 0;
  private fx = 0; private fz = 1; private rx = 1; private rz = 0;

  /** Place the local frame: origin and heading (yaw: forward = (sin, cos)). */
  frame(x: number, y: number, z: number, yaw: number): this {
    this.ox = x; this.oy = y; this.oz = z;
    this.fx = Math.sin(yaw); this.fz = Math.cos(yaw);
    this.rx = this.fz; this.rz = -this.fx;
    return this;
  }

  private W(a: number, b: number, y: number): [number, number, number] {
    return [this.ox + this.fx * a + this.rx * b, this.oy + y, this.oz + this.fz * a + this.rz * b];
  }

  /** One triangle, its normal turned to face away from `cx, cy, cz` (a point inside the solid). */
  private tri(A: number[], B: number[], C: number[], c: RGB, inside: number[]): void {
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const mx = (A[0] + B[0] + C[0]) / 3 - inside[0], my = (A[1] + B[1] + C[1]) / 3 - inside[1], mz = (A[2] + B[2] + C[2]) / 3 - inside[2];
    if (nx * mx + ny * my + nz * mz < 0) { nx = -nx; ny = -ny; nz = -nz; [B, C] = [C, B]; }
    this.pos.push(...A, ...B, ...C);
    for (let i = 0; i < 3; i++) { this.nor.push(nx, ny, nz); this.col.push(c[0], c[1], c[2]); }
  }

  private quad(A: number[], B: number[], C: number[], D: number[], c: RGB, inside: number[]): void {
    this.tri(A, B, C, c, inside); this.tri(A, C, D, c, inside);
  }

  /**
   * A box in the local frame; its bottom and top may slope along a (y0a → y0b at a0 → a1,
   * same for the top), so the same call makes a level box or a tilted slab.
   */
  box(a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, c: RGB, top: RGB = c, slope0 = 0, slope1 = 0, skip = ''): this {
    const yb = (a: number, y: number, s: number) => y + s * (a - a0);
    const P = (a: number, b: number, lo: boolean) => this.W(a, b, lo ? yb(a, y0, slope0) : yb(a, y1, slope1));
    const am = (a0 + a1) / 2, bm = (b0 + b1) / 2;
    const inside = this.W(am, bm, (yb(am, y0, slope0) + yb(am, y1, slope1)) / 2);
    const A0 = P(a0, b0, true), A1 = P(a1, b0, true), A2 = P(a1, b1, true), A3 = P(a0, b1, true);
    const B0 = P(a0, b0, false), B1 = P(a1, b0, false), B2 = P(a1, b1, false), B3 = P(a0, b1, false);
    if (!skip.includes('t')) this.quad(B0, B1, B2, B3, top, inside);
    if (!skip.includes('d')) this.quad(A0, A1, A2, A3, c, inside);
    if (!skip.includes('l')) this.quad(A0, A1, B1, B0, c, inside);
    if (!skip.includes('r')) this.quad(A3, A2, B2, B3, c, inside);
    if (!skip.includes('f')) this.quad(A1, A2, B2, B1, c, inside);
    if (!skip.includes('k')) this.quad(A0, A3, B3, B0, c, inside);
    return this;
  }

  /** A wheel (axis sideways) centred at (a, b, y). */
  wheel(a: number, b: number, y: number, r: number, w: number, tyre: RGB, hub: RGB, n = 12): this {
    const ring = (bb: number, rr: number) => { const out: number[][] = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; out.push(this.W(a + Math.cos(t) * rr, bb, y + Math.sin(t) * rr)); } return out; };
    const o = ring(b - w / 2, r), p = ring(b + w / 2, r);
    const ctr = this.W(a, b, y);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(o[i], o[j], p[j], p[i], tyre, ctr); }
    // hub caps on both faces
    for (const [bb, s] of [[b - w / 2 - 0.005, -1], [b + w / 2 + 0.005, 1]] as const) {
      const h = ring(bb, r * 0.55), cc = this.W(a, bb, y);
      const inside = this.W(a, bb - s * 0.1, y);
      for (let i = 0; i < n; i++) this.tri(cc, h[i], h[(i + 1) % n], hub, inside);
    }
    return this;
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}
