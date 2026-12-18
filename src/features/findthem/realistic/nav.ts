/**
 * Rejilla de caminables para la multitud: celdas de NAV_CELL m marcadas como libres si una persona cabe en su
 * centro (lejos de la utilería y de la gente quieta), componentes conexas (para no elegir metas inalcanzables,
 * p. ej. detrás de una reja) y A* con 8 vecinos más "tirar de la cuerda" (string pulling) para que la ruta sean
 * pocos puntos en línea recta. Todo con arreglos tipados reutilizados: buscar una ruta no reserva memoria salvo
 * el arreglo de puntos que devuelve.
 */
import type { Obstacle } from './world/kit';

export const NAV_CELL = 0.4;

export interface NavBlocker { x: number; z: number; r: number }

type DistFn = (o: Obstacle, x: number, z: number, out: { d: number; nx: number; nz: number }) => { d: number };

export class NavGrid {
  readonly w: number;
  readonly h: number;
  readonly x0: number;
  readonly z0: number;
  /** 1 = caminable. */
  readonly walk: Uint8Array;
  /** Componente conexa de cada celda caminable (0 = ninguna). */
  readonly comp: Int32Array;
  private g: Float32Array;
  private f: Float32Array;
  private from: Int32Array;
  private stamp: Uint32Array;
  private closed: Uint32Array;
  private run = 0;
  private heap: Int32Array;
  private heapN = 0;

  constructor(
    bounds: [number, number, number, number],
    inside: (x: number, z: number) => boolean,
    obstacles: Obstacle[],
    blockers: NavBlocker[],
    clearance: number,
    dist: DistFn,
  ) {
    const [bx0, bx1, bz0, bz1] = bounds;
    this.x0 = bx0; this.z0 = bz0;
    this.w = Math.max(1, Math.ceil((bx1 - bx0) / NAV_CELL));
    this.h = Math.max(1, Math.ceil((bz1 - bz0) / NAV_CELL));
    const n = this.w * this.h;
    this.walk = new Uint8Array(n);
    this.comp = new Int32Array(n);
    this.g = new Float32Array(n); this.f = new Float32Array(n);
    this.from = new Int32Array(n); this.stamp = new Uint32Array(n); this.closed = new Uint32Array(n);
    this.heap = new Int32Array(n * 8 + 8);
    const tmp = { d: 0, nx: 0, nz: 0 };
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = bx0 + (i + 0.5) * NAV_CELL, z = bz0 + (j + 0.5) * NAV_CELL;
      // también lejos del borde del área (si no, las rutas van pegadas al borde y ahí no caben dos)
      let ok = inside(x, z) && inside(x - clearance, z) && inside(x + clearance, z) && inside(x, z - clearance) && inside(x, z + clearance);
      if (ok) for (const o of obstacles) if (dist(o, x, z, tmp).d < clearance) { ok = false; break; }
      if (ok) for (const b of blockers) if (Math.hypot(b.x - x, b.z - z) < b.r + clearance) { ok = false; break; }
      this.walk[j * this.w + i] = ok ? 1 : 0;
    }
    // componentes conexas (4 vecinos, con una pila reutilizada)
    let label = 0;
    const stack = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (!this.walk[s] || this.comp[s]) continue;
      label++;
      let top = 0;
      stack[top++] = s; this.comp[s] = label;
      while (top) {
        const c = stack[--top], ci = c % this.w, cj = (c - ci) / this.w;
        if (ci > 0 && this.walk[c - 1] && !this.comp[c - 1]) { this.comp[c - 1] = label; stack[top++] = c - 1; }
        if (ci < this.w - 1 && this.walk[c + 1] && !this.comp[c + 1]) { this.comp[c + 1] = label; stack[top++] = c + 1; }
        if (cj > 0 && this.walk[c - this.w] && !this.comp[c - this.w]) { this.comp[c - this.w] = label; stack[top++] = c - this.w; }
        if (cj < this.h - 1 && this.walk[c + this.w] && !this.comp[c + this.w]) { this.comp[c + this.w] = label; stack[top++] = c + this.w; }
      }
    }
  }

  cellOf(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / NAV_CELL), j = Math.floor((z - this.z0) / NAV_CELL);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }

  /** Celda caminable más cercana (radio de búsqueda en celdas), o -1. */
  nearestWalkable(x: number, z: number, maxR = 4): number {
    const c = this.cellOf(x, z);
    if (c >= 0 && this.walk[c]) return c;
    const ci = Math.floor((x - this.x0) / NAV_CELL), cj = Math.floor((z - this.z0) / NAV_CELL);
    let best = -1, bestD = Infinity;
    for (let r = 1; r <= maxR && best < 0; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
        const k = j * this.w + i;
        if (!this.walk[k]) continue;
        const d = di * di + dj * dj;
        if (d < bestD) { bestD = d; best = k; }
      }
    }
    return best;
  }

  /** Mismo componente (se puede llegar caminando de uno a otro). */
  connected(ax: number, az: number, bx: number, bz: number): boolean {
    const a = this.nearestWalkable(ax, az), b = this.nearestWalkable(bx, bz, 1);
    return a >= 0 && b >= 0 && this.comp[a] === this.comp[b];
  }

  private cx(c: number) { return this.x0 + ((c % this.w) + 0.5) * NAV_CELL; }
  private cz(c: number) { return this.z0 + (Math.floor(c / this.w) + 0.5) * NAV_CELL; }

  /**
   * ¿Se ve de un punto a otro sin pisar celdas bloqueadas? (muestras cada cuarto de celda). Se ignora el primer
   * tramo junto al origen: una persona pegada a un poste está en una celda "bloqueada" (la holgura de la rejilla es
   * algo mayor que su radio) y aun así puede alejarse.
   */
  clear(ax: number, az: number, bx: number, bz: number, skip = NAV_CELL * 1.25): boolean {
    const d = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(d / (NAV_CELL * 0.25)));
    for (let k = 1; k < n; k++) {
      const t = k / n;
      if (t * d < skip) continue;
      const c = this.cellOf(ax + (bx - ax) * t, az + (bz - az) * t);
      if (c < 0 || !this.walk[c]) return false;
    }
    return true;
  }

  private push(c: number) {
    const H = this.heap, f = this.f;
    let i = this.heapN++;
    H[i] = c;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (f[H[p]] <= f[H[i]]) break;
      const t = H[p]; H[p] = H[i]; H[i] = t; i = p;
    }
  }

  private pop(): number {
    const H = this.heap, f = this.f;
    const top = H[0];
    H[0] = H[--this.heapN];
    let i = 0;
    for (;;) {
      const l = i * 2 + 1, r = l + 1;
      let m = i;
      if (l < this.heapN && f[H[l]] < f[H[m]]) m = l;
      if (r < this.heapN && f[H[r]] < f[H[m]]) m = r;
      if (m === i) break;
      const t = H[m]; H[m] = H[i]; H[i] = t; i = m;
    }
    return top;
  }

  /**
   * Ruta de (ax, az) a (bx, bz): puntos intermedios [x0, z0, x1, z1, …] terminando en la meta exacta, o null si no
   * hay camino. Ya viene "tirada de la cuerda": solo los quiebres necesarios.
   */
  path(ax: number, az: number, bx: number, bz: number): number[] | null {
    if (this.clear(ax, az, bx, bz)) return [bx, bz];
    const s = this.nearestWalkable(ax, az), t = this.nearestWalkable(bx, bz, 1);
    if (s < 0 || t < 0 || this.comp[s] !== this.comp[t]) return null;
    const run = ++this.run;
    const W = this.w, tx = t % W, tz = Math.floor(t / W);
    const hOf = (c: number) => { const dx = Math.abs((c % W) - tx), dz = Math.abs(Math.floor(c / W) - tz); return (dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz)); };
    this.heapN = 0;
    this.stamp[s] = run; this.g[s] = 0; this.f[s] = hOf(s); this.from[s] = -1;
    this.push(s);
    let found = false;
    while (this.heapN) {
      const c = this.pop();
      if (this.closed[c] === run) continue;
      this.closed[c] = run;
      if (c === t) { found = true; break; }
      const ci = c % W, cj = (c - ci) / W;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= W || j >= this.h) continue;
        const k = j * W + i;
        if (!this.walk[k] || this.closed[k] === run) continue;
        // en diagonal solo si las dos celdas de al lado también están libres (no cortar esquinas)
        if (di && dj && (!this.walk[cj * W + i] || !this.walk[j * W + ci])) continue;
        const ng = this.g[c] + (di && dj ? Math.SQRT2 : 1);
        if (this.stamp[k] === run && ng >= this.g[k]) continue;
        this.stamp[k] = run; this.g[k] = ng; this.f[k] = ng + hOf(k); this.from[k] = c;
        this.push(k);
      }
    }
    if (!found) return null;
    // celdas de la meta al inicio → puntos; luego tirar de la cuerda desde la posición real
    const cells: number[] = [];
    for (let c = t; c !== -1; c = this.from[c]) cells.push(c);
    cells.reverse();
    const out: number[] = [];
    let px = ax, pz = az, i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      // ¿se ve la meta final directamente?
      if (this.clear(px, pz, bx, bz)) break;
      while (j > i && !this.clear(px, pz, this.cx(cells[j]), this.cz(cells[j]))) j--;
      px = this.cx(cells[j]); pz = this.cz(cells[j]);
      out.push(px, pz);
      i = j + 1;
    }
    out.push(bx, bz);
    return out;
  }
}
