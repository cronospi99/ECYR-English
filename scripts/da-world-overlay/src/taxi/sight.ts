/**
 * Taxi Rush — what can hide the cab from the camera (ECYR, Dec 2026): the houses and the crowns of
 * the trees, on a grid of one metre. Filled once while the city is built; asked once a frame, with
 * nothing but sums: no rays against meshes, no materials that fade, not one draw call more.
 */
const WALL = 255, CLASS = 20;
/** Metres between looks along the line. */
const PACE = 0.4;
/** Thin things are kept by squares of this many metres; half of the cab's width (m). */
const BIN = 8, CAB = 0.95;

export class Sight {
  private readonly cells: Uint8Array;
  /** Posts, signs and trunks: x, z, half their width, one after another. */
  private readonly posts = new Map<number, number[]>();
  constructor(private readonly x0: number, private readonly z0: number, private readonly w: number, private readonly h: number) { this.cells = new Uint8Array(w * h); }

  private set(x: number, z: number, v: number): void {
    const i = x - this.x0, j = z - this.z0;
    if (i >= 0 && j >= 0 && i < this.w && j < this.h) { const k = j * this.w + i; if (this.cells[k] < v) this.cells[k] = v; }
  }

  /** A house: from the street to above any camera. */
  house(x0: number, x1: number, z0: number, z1: number): void {
    for (let z = Math.floor(z0); z < Math.ceil(z1); z++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) this.set(x, z, WALL);
  }

  /** A tree of size `s` (city.ts, tree()): only its crown hides anything. */
  crown(x: number, z: number, s: number): void {
    const r = 1.05 * s;
    for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) {
      const dx = Math.max(i - x, 0, x - i - 1), dz = Math.max(j - z, 0, z - j - 1);
      if (dx * dx + dz * dz < r * r) this.set(i, j, Math.max(1, Math.min(WALL - 1, Math.round(s * CLASS))));
    }
  }

  /** How much of the way from A (the cab) to B (the camera) is clear, 0..1. `land`: the height of the street. */
  free(ax: number, ay: number, az: number, bx: number, by: number, bz: number, land: { groundAt(x: number, z: number): number }): number {
    const dx = bx - ax, dz = bz - az, n = Math.ceil(Math.sqrt(dx * dx + dz * dz) / PACE);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = ax + dx * t, z = az + dz * t, cx = Math.floor(x) - this.x0, cz = Math.floor(z) - this.z0;
      if (cx < 0 || cz < 0 || cx >= this.w || cz >= this.h) continue;
      const v = this.cells[cz * this.w + cx];
      if (!v) continue;
      if (v !== WALL) { const s = v / CLASS, y = ay + (by - ay) * t - land.groundAt(x, z); if (y < 0.16 + 0.8 * s || y > 0.16 + 3.45 * s) continue; }
      return (i - 1) / n;
    }
    return 1;
  }

  /** Something thin and tall: a lamp post, a road sign, the trunk of a palm. `r`: half its width. */
  post(x: number, z: number, r: number): void {
    const k = Math.floor(x / BIN) * 4096 + Math.floor(z / BIN), l = this.posts.get(k);
    if (l) l.push(x, z, r); else this.posts.set(k, [x, z, r]);
  }

  /**
   * How far to one side (m, + to the right seen from the camera) the camera at B has to step for no
   * post to stand between it and the cab at A; `now`: where it already is, so that it does not hesitate.
   */
  step(ax: number, az: number, bx: number, bz: number, now: number): number {
    const dx = bx - ax, dz = bz - az, L = Math.sqrt(dx * dx + dz * dz);
    if (L < 2) return 0;
    const ux = dx / L, uz = dz / L, i0 = Math.floor((Math.min(ax, bx) - 1) / BIN), i1 = Math.floor((Math.max(ax, bx) + 1) / BIN), j0 = Math.floor((Math.min(az, bz) - 1) / BIN), j1 = Math.floor((Math.max(az, bz) + 1) / BIN);
    let need = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const l = this.posts.get(i * 4096 + j);
      if (!l) continue;
      for (let n = 0; n < l.length; n += 3) {
        const x = l[n] - ax, z = l[n + 1] - az, f = (x * ux + z * uz) / L;
        if (f < 0.3 || f > 0.98) continue;
        const p = x * uz - z * ux, half = l[n + 2] + (1 - f) * CAB;
        if (Math.abs(p) >= half) continue;
        const a = (p + half) / f, b = (p - half) / f, s = Math.abs(a - now) < Math.abs(b - now) ? a : b;
        if (Math.abs(s) > Math.abs(need)) need = s;
      }
    }
    return need;
  }
}
