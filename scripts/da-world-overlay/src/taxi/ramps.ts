/**
 * Taxi Rush — jump ramps on the beach.
 *
 * The sand strip between the boardwalk and the water is open to the taxi and
 * carries no traffic, so it is where the jumps live: humps of painted timber
 * (up, a short flat top, down) that launch the cab from either direction. The
 * whole set is one merged mesh (one draw call) and the physics only asks
 * `heightAt(x, z)`: the surface under a point, 0 off the ramps.
 */
import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { ARC, BAND, SPOT, coastPoint, coastS, coastU, type CoastPt } from './coast';

/** One hump, in coast space: centre along the drive (u) and out to sea (s). */
interface Ramp { u: number; s: number }

/** Run-up and run-down length, flat top, height and width (m). */
const SLOPE = 5.2, TOP = 2.2, H = 1.45, HALF_W = 2.1;
const HALF_L = SLOPE + TOP / 2;

/** Middle of the open sand: clear of the boardwalk and of the water's edge. */
const S_MID = (BAND.rail + BAND.driveBeach) / 2 + 1;
/** Lines along the sand a ramp may sit on: the middle, or nearer the boardwalk (clear of the lifeguard towers). */
const LINES = [S_MID, BAND.rail + HALF_W + 3.2, S_MID + 3.5];

/** Clear sand needed before and after a hump: the run-up and the landing (m). */
const RUN = 36;

/**
 * Places along the beach (u), on the straights only, each with a clear run-up and landing
 * strip on both sides (no squares, pier, towers or arena in the way) and spaced apart.
 */
function plan(u0: number, u1: number, open: (x: number, z: number) => boolean): Ramp[] {
  const out: Ramp[] = [];
  const p: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
  const clearStrip = (u: number, sm: number): boolean => {
    for (let du = -RUN; du <= RUN; du += 1) for (let ds = -HALF_W - 0.8; ds <= HALF_W + 0.8; ds += 0.7) {
      coastPoint(u + du, sm + ds, p);
      if (!open(p.x, p.z)) return false;
    }
    return true;
  };
  const far = (u: number): boolean => {
    if (Math.abs(u - SPOT.pier.u) < RUN) return false;
    if (Math.abs(u - SPOT.amph.u) < RUN + 14) return false;
    for (const P of [SPOT.plazaA, SPOT.plazaB]) if (u > P.u0 - RUN && u < P.u1 + RUN) return false;
    return true;
  };
  const scan = (a: number, b: number): void => {
    let last = -1e9;
    for (let u = a; u <= b; u += 2) {
      if (u - last < 64 || !far(u)) continue;
      const sm = LINES.find((v) => clearStrip(u, v));
      if (sm === undefined) continue;
      out.push({ u, s: sm });
      last = u;
    }
  };
  scan(u0 + RUN + 2, -RUN);
  scan(ARC + RUN, u1 - RUN - 2);
  return out;
}

export class Ramps {
  readonly list: Ramp[];
  readonly mesh: Mesh;

  constructor(u0: number, u1: number, open: (x: number, z: number) => boolean) {
    this.list = plan(u0, u1, open);
    this.mesh = new Mesh(build(this.list), new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.name = 'taxi-ramps';
    this.mesh.matrixAutoUpdate = false;
    this.mesh.updateMatrix();
  }

  /** Surface height at (x, z): 0 on the flat, up to H on a ramp. */
  heightAt(x: number, z: number): number {
    const s = coastS(x, z);
    if (s < LINES[1] - HALF_W - 0.5 || s > LINES[2] + HALF_W + 0.5) return 0;
    const u = coastU(x, z);
    for (const r of this.list) {
      const du = Math.abs(u - r.u);
      if (du > HALF_L || Math.abs(s - r.s) > HALF_W) continue;
      return du <= TOP / 2 ? H : H * (1 - (du - TOP / 2) / SLOPE);
    }
    return 0;
  }

  /** World positions of the ramps (minimap). */
  points(): { x: number; z: number }[] {
    const p: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
    return this.list.map((r) => { coastPoint(r.u, r.s, p); return { x: p.x, z: p.z }; });
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
  }
}

/* ------------------------------------------------------------------ */

const YELLOW: [number, number, number] = [1.0, 0.78, 0.08];
const BLACK: [number, number, number] = [0.06, 0.06, 0.07];
const WOOD: [number, number, number] = [0.55, 0.38, 0.22];
const WOOD_D: [number, number, number] = [0.36, 0.24, 0.14];
const WHITE: [number, number, number] = [0.95, 0.95, 0.93];

/** The humps as one triangle soup with normals and vertex colours. */
function build(list: Ramp[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const p: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
  for (const r of list) {
    coastPoint(r.u, r.s, p);
    // local frame: a along the drive (tangent), b out to sea (normal), y up
    const ax = p.tx, az = p.tz;
    // seaward normal: coast space s grows away from the land; on the straights it is (-tz, tx) or (tz, -tx)
    const q: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
    coastPoint(r.u, r.s + 1, q);
    const bx = q.x - p.x, bz = q.z - p.z;
    const W = (a: number, b: number, y: number): [number, number, number] => [p.x + ax * a + bx * b, y, p.z + az * a + bz * b];
    const tri = (A: number[], B: number[], C: number[], c: number[]): void => {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
      const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      // keep every face pointing outwards/up whatever the frame's handedness
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; [B, C] = [C, B]; }
      pos.push(...A, ...B, ...C);
      for (let i = 0; i < 3; i++) { nor.push(nx, ny, nz); col.push(...c); }
    };
    const quad = (A: number[], B: number[], C: number[], D: number[], c: number[]): void => { tri(A, B, C, c); tri(A, C, D, c); };
    const side = (A: number[], B: number[], C: number[], D: number[], c: number[], out: [number, number]): void => {
      // vertical faces: orient by the given outward direction in the (a, b) plane
      const nx = ax * out[0] + bx * out[1], nz = az * out[0] + bz * out[1];
      const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cz = e1[0] * e2[1] - e1[1] * e2[0];
      const flip = cx * nx + cz * nz < 0;
      const push = (X: number[], Y: number[], Z: number[]): void => { pos.push(...X, ...Y, ...Z); for (let i = 0; i < 3; i++) { nor.push(nx, 0, nz); col.push(...c); } };
      if (flip) { push(A, C, B); push(A, D, C); } else { push(A, B, C); push(A, C, D); }
    };
    // the profile along a: run-up strips (chevron stripes), the flat top, the run-down
    const prof: [number, number][] = [[-HALF_L, 0]];
    const N = 6;
    for (let i = 1; i <= N; i++) prof.push([-HALF_L + (SLOPE * i) / N, (H * i) / N]);
    prof.push([TOP / 2, H]);
    for (let i = 1; i <= N; i++) prof.push([TOP / 2 + (SLOPE * i) / N, H - (H * i) / N]);
    for (let i = 0; i < prof.length - 1; i++) {
      const [a0, y0] = prof[i], [a1, y1] = prof[i + 1];
      const flat = y0 === y1;
      const c = flat ? WOOD : i % 2 ? BLACK : YELLOW;
      quad(W(a0, -HALF_W, y0 + 0.02), W(a1, -HALF_W, y1 + 0.02), W(a1, HALF_W, y1 + 0.02), W(a0, HALF_W, y0 + 0.02), c);
      // timber sides
      side(W(a0, -HALF_W, 0), W(a1, -HALF_W, 0), W(a1, -HALF_W, y1 + 0.02), W(a0, -HALF_W, y0 + 0.02), WOOD_D, [0, -1]);
      side(W(a0, HALF_W, 0), W(a1, HALF_W, 0), W(a1, HALF_W, y1 + 0.02), W(a0, HALF_W, y0 + 0.02), WOOD_D, [0, 1]);
    }
    // white edge rails on the top
    for (const b of [-HALF_W, HALF_W]) {
      const bb = b - Math.sign(b) * 0.18;
      quad(W(-TOP / 2, Math.min(b, bb), H + 0.03), W(TOP / 2, Math.min(b, bb), H + 0.03), W(TOP / 2, Math.max(b, bb), H + 0.03), W(-TOP / 2, Math.max(b, bb), H + 0.03), WHITE);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
