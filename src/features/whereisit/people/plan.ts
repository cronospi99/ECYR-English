/**
 * "Where Is It?" · personas — dónde se pone cada persona. Genera sitios con sentido (al lado, detrás, delante, entre
 * dos cosas, en un asiento, en la esquina…), los valida con la geometría real y elige con semilla:
 *  - ningún contacto con muebles, paredes u otras personas: silueta de TODO el clip (brazos incluidos, bodies.json)
 *    contra las piezas que se dibujan (solids.ts), con margen;
 *  - asientos solo si esa persona cabe en ese asiento (probado con su malla en el bake);
 *  - cuerpo entero dentro del encuadre, cabeza a la vista y ≥ 45 % del cuerpo visible (mini-buffer de profundidad),
 *    y separación suficiente en pantalla para tocar a cada quien sin dudas.
 * Si no hay hueco bueno se usa menos gente: nunca un sitio malo.
 */
import { project, type Frame } from '../gfx/layout';
import { buildSolids, DIRS, DX, DZ, flatsOf, groundAt, SLABS, type SceneSolids, type Solid } from './solids';
import type { Bodies, StandClip } from './bodies';
import type { PeopleScene } from './scenes';
import { Judge, R, type Body } from './relations3d';

/** Free space kept around the whole swept body (metres). */
export const MARGIN = 0.03, APART = 0.05;
const TURN = (2 * Math.PI) / DIRS;

export interface Person extends Body {
  id: string;
  /** height of the model's origin (its soles then touch the ground) and of the ground there */
  y: number; ground: number;
  /** turned `rot` × 22.5° towards the player's right (0 = facing the player) */
  rot: number;
  clip: StandClip | 'seat';
  /** seated: how far the hips go down and the feet forward; may also look around */
  drop?: number; push?: number; looks?: boolean;
  seatKey?: string;
  /** gestures that fit where they stand */
  can: StandClip[];
}
export const yawOf = (p: Person) => p.rot * TURN;

export const heightOf = (id: string) => (/child/.test(id) ? 1.43 : /female|business-female/.test(id) ? 1.74 : 1.82);
export const childOf = (id: string) => /child/.test(id);
export const femaleOf = (id: string) => /female/.test(id);

/** Small seeded generator. */
export function rngOf(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const shuffleWith = <T,>(r: () => number, a: readonly T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };

const BW = 288, BH = 180;
interface Spot { x: number; z: number; kind: string }

export class Planner {
  readonly solids: SceneSolids;
  private envs = new Map<string, Int8Array>();
  private figs = new WeakMap<Person, { out: { k: number; z: number; head: boolean }[]; total: number; heads: number }>();
  private zbuf = new Float32Array(BW * BH).fill(Infinity);
  private flats: ReturnType<typeof flatsOf>;
  private pieces: { id: string; x0: number; x1: number; y0: number; y1: number; z: number; area: number; n: number }[] | null = null;

  constructor(readonly s: PeopleScene, readonly bodies: Bodies) {
    this.solids = buildSolids(s);
    this.flats = flatsOf(this.solids.all);
    this.depthMap();
  }

  /** Outline of a character's clip: cm per slab × direction, -128 = nothing there. */
  env(id: string, clip: StandClip | 'seat'): Int8Array | null {
    const k = `${id}|${clip}`;
    let e = this.envs.get(k);
    if (e) return e;
    const s = this.bodies.env[id]?.[clip];
    if (!s) return null;
    const bin = atob(s);
    e = new Int8Array(bin.length);
    for (let i = 0; i < bin.length; i++) e[i] = (bin.charCodeAt(i) << 24) >> 24;
    this.envs.set(k, e);
    return e;
  }

  // ---------------------------------------------------------------------------------------- free space
  /** Metres between the swept body and one piece (negative = they may touch). */
  private clearOf(e: Int8Array, rot: number, x: number, z: number, o: Solid): number {
    let worst = Infinity;
    for (let s = 0; s < SLABS; s++) {
      const so = o.slabs[s];
      if (!so || e[s * DIRS] === -128) continue;
      let best = -Infinity;
      for (let k = 0; k < DIRS; k++) {
        const g = -so[(k + DIRS / 2) % DIRS]! - (e[s * DIRS + ((k + rot + DIRS) % DIRS)]! / 100 + x * DX[k]! + z * DZ[k]!);
        if (g > best) best = g;
      }
      if (best < worst) worst = best;
    }
    return worst;
  }
  fits(id: string, clip: StandClip, rot: number, x: number, z: number, margin = MARGIN): boolean {
    const e = this.env(id, clip);
    if (!e) return false;
    const w = this.s.world;
    if (w.kind === 'room') {
      // walls
      for (let s = 0; s < SLABS; s++) if (e[s * DIRS] !== -128) for (let k = 0; k < DIRS; k++) {
        const q = e[s * DIRS + ((k + rot + DIRS) % DIRS)]! / 100;
        if ((k === 0 && x + q > (w.side ?? 99) - margin) || (k === DIRS / 2 && -x + q > (w.side ?? 99) - margin) || (k === (DIRS * 3) / 4 && -z + q > -w.wallZ - margin)) return false;
      }
    }
    for (const o of this.solids.near) {
      if (x + 1 < o.lo[0] || x - 1 > o.hi[0] || z + 1 < o.lo[2] || z - 1 > o.hi[2]) continue;
      if (this.clearOf(e, rot, x, z, o) < margin) return false;
    }
    return true;
  }
  /** Two people (whole clips) keep their distance. */
  apart(a: Person, b: Person, clipA: StandClip | 'seat' = a.clip, clipB: StandClip | 'seat' = b.clip, margin = APART): boolean {
    if (Math.hypot(a.x - b.x, a.z - b.z) > 2.2) return true;
    const ea = this.env(a.id, clipA), eb = this.env(b.id, clipB);
    if (!ea || !eb) return false;
    for (let s = 0; s < SLABS; s++) {
      if (ea[s * DIRS] === -128 || eb[s * DIRS] === -128) continue;
      let best = -Infinity;
      for (let k = 0; k < DIRS; k++) {
        const sa = ea[s * DIRS + ((k + a.rot + DIRS) % DIRS)]! / 100 + a.x * DX[k]! + a.z * DZ[k]!;
        const sb = eb[s * DIRS + ((k + DIRS / 2 + b.rot + DIRS) % DIRS)]! / 100 - b.x * DX[k]! - b.z * DZ[k]!;
        best = Math.max(best, -sb - sa);
      }
      if (best < margin) return false;
    }
    return true;
  }
  /** Puts the soles on the ground. False on an uneven spot (one foot on the rug and the other off it). */
  private stand(p: Person): boolean {
    const road = this.s.road;
    if (road && p.z > road[0] - 0.12 && p.z < road[1] + 0.12) {
      // nobody waits in the middle of the road: only on the crossing
      const c = this.s.world.frames.find((f) => f.type === 'crosswalk');
      if (!c || p.x < c.x0 + 0.2 || p.x > c.x1 - 0.2) return false;
    }
    const [lo, hi] = groundAt(this.flats, p.x, p.z);
    p.ground = (lo + hi) / 2;
    p.y = p.ground - (this.bodies.sole[p.id] ?? 0);
    return hi - lo < 0.013;
  }

  // ---------------------------------------------------------------------------------------- what is seen
  /** Depth of the furniture on a small picture of the scene. */
  private depthMap() {
    const c = this.s.world.cam;
    for (const o of this.solids.all) {
      if (o.bucket === 'glass') continue;
      const n = o.pts.length / 3, P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const p = project(c, [o.pts[i * 3]!, o.pts[i * 3 + 1]!, o.pts[i * 3 + 2]!]); P[i * 3] = p.sx * BW; P[i * 3 + 1] = p.sy * BH; P[i * 3 + 2] = p.depth; }
      for (let t = 0; t < o.idx.length; t += 3) {
        const a = o.idx[t]! * 3, b = o.idx[t + 1]! * 3, d = o.idx[t + 2]! * 3;
        const za = P[a + 2]!, zb = P[b + 2]!, zd = P[d + 2]!;
        if (za < 0.5 || zb < 0.5 || zd < 0.5) continue;
        const ax = P[a]!, ay = P[a + 1]!, bx = P[b]!, by = P[b + 1]!, dx = P[d]!, dy = P[d + 1]!;
        const den = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy);
        if (Math.abs(den) < 1e-6) continue;
        const x0 = Math.max(0, Math.floor(Math.min(ax, bx, dx))), x1 = Math.min(BW - 1, Math.ceil(Math.max(ax, bx, dx)));
        const y0 = Math.max(0, Math.floor(Math.min(ay, by, dy))), y1 = Math.min(BH - 1, Math.ceil(Math.max(ay, by, dy)));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = ((by - dy) * (x + 0.5 - dx) + (dx - bx) * (y + 0.5 - dy)) / den, v = ((dy - ay) * (x + 0.5 - dx) + (ax - dx) * (y + 0.5 - dy)) / den, w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const z = 1 / (u / za + v / zb + w / zd), k = y * BW + x;
          if (z < this.zbuf[k]!) this.zbuf[k] = z;
        }
      }
    }
  }
  /** Pixels of a person's figure (head apart) and its depth. */
  private figure(p: Person) {
    let f = this.figs.get(p);
    if (!f) this.figs.set(p, f = this.draw(p));
    return f;
  }
  private draw(p: Person) {
    const c = this.s.world.cam, out: { k: number; z: number; head: boolean }[] = [];
    let total = 0, heads = 0;
    const part = (y0: number, y1: number, half: number, dz: number, head: boolean) => {
      const zz = p.z + dz * Math.cos(yawOf(p)), xx = p.x + dz * Math.sin(yawOf(p));
      const a = project(c, [xx - half, y1, zz]), b = project(c, [xx + half, y0, zz]);
      for (let y = Math.floor(a.sy * BH); y < b.sy * BH; y++) for (let x = Math.floor(a.sx * BW); x < b.sx * BW; x++) {
        total++; if (head) heads++;
        if (x < 0 || y < 0 || x >= BW || y >= BH) continue;
        out.push({ k: y * BW + x, z: a.depth, head });
      }
    };
    const H = p.h + p.y;
    part(H - 0.26, H - 0.01, p.child ? 0.09 : 0.1, 0.05, true);
    if (p.seat) { part(0.46, H - 0.26, 0.2, 0, false); part(0.06, 0.58, 0.17, 0.38, false); }
    else { part(p.h * 0.5, H - 0.26, 0.21, 0, false); part(0.04, p.h * 0.5, 0.15, 0, false); }
    return { out, total, heads };
  }
  /** Share of the head and of the whole body that is really seen (furniture and people in front counted). */
  seen(list: Person[]): { head: number; body: number }[] {
    const fig = list.map((p) => this.figure(p));
    const top = new Map<number, [number, number]>();
    fig.forEach((f, i) => f.out.forEach((q) => { const t = top.get(q.k); if (!t || q.z < t[0]) top.set(q.k, [q.z, i]); }));
    return fig.map((f, i) => {
      let h = 0, b = 0;
      for (const q of f.out) if (q.z < this.zbuf[q.k]! + 0.02 && top.get(q.k)![1] === i) { b++; if (q.head) h++; }
      return { head: h / Math.max(1, f.heads), body: b / Math.max(1, f.total) };
    });
  }
  /** Behind the ropes of the swings: they would cross the face. */
  private striped(p: Person): boolean {
    const f = this.s.world.frames.find((q) => q.type === 'swings');
    if (!f || p.z > (f.zb + f.zf) / 2) return false;
    const c = this.s.world.cam, z = (f.zb + f.zf) / 2, a = project(c, [f.x0, f.y1, z]).sx, b = project(c, [f.x1, f.y1, z]).sx, x = project(c, [p.x, p.h, p.z]).sx;
    return x > a - 0.012 && x < b + 0.012;
  }
  /** Only the feet are behind something nearer: from here the person seems to be standing ON it (the back of a chair, a bin). */
  perched(p: Pick<Person, 'x' | 'z' | 'ground' | 'seat'>): boolean {
    if (p.seat) return false;
    const c = this.s.world.cam;
    let bad = 0;
    for (const dx of [-0.14, -0.07, 0, 0.07, 0.14]) {
      let top = -1;
      for (let y = -0.07; y < 0.7; y += 0.02) {
        const q = project(c, [p.x + dx, p.ground + y, p.z]), X = Math.floor(q.sx * BW), Y = Math.floor(q.sy * BH);
        // under the soles the picture shows the floor in front of them, a little nearer than the feet
        if (X >= 0 && Y >= 0 && X < BW && Y < BH && this.zbuf[Y * BW + X]! < q.depth - (y < 0.02 ? 0.45 : 0.06)) top = y;
      }
      if (top > -1 && top < 0.4) bad++;
    }
    return bad >= 2;
  }
  /** Some named piece disappears behind people: nobody could follow a sentence about it. */
  private hides(list: Person[]): boolean {
    this.pieces ??= this.s.world.frames.filter((f) => !this.s.info[f.id]!.mute && !this.s.info[f.id]!.standOn && f.type !== 'building' && f.type !== 'fence').map((f) => {
      const c = this.s.world.cam, q = [[f.x0, f.y0, f.zf], [f.x1, f.y1, f.zf], [f.x0, f.y0, f.zb], [f.x1, f.y1, f.zb]].map((v) => project(c, v as [number, number, number]));
      const lim = (v: number, m: number) => Math.max(0, Math.min(m, Math.round(v)));
      const x0 = lim(Math.min(...q.map((v) => v.sx)) * BW, BW), x1 = lim(Math.max(...q.map((v) => v.sx)) * BW, BW), y0 = lim(Math.min(...q.map((v) => v.sy)) * BH, BH), y1 = lim(Math.max(...q.map((v) => v.sy)) * BH, BH);
      return { id: f.id, x0, x1, y0, y1, z: q[0]!.depth, area: Math.max(1, (x1 - x0) * (y1 - y0)), n: 0 };
    });
    for (const b of this.pieces) b.n = 0;
    for (const p of list) {
      const out = this.figure(p).out;
      for (const b of this.pieces) if (p.seat !== b.id) for (const q of out) if (q.z < b.z) { const x = q.k % BW, y = (q.k - x) / BW; if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) b.n++; }
    }
    return this.pieces.some((b) => b.n / b.area > 0.5);
  }
  /** Whole swept body inside the picture, clear of the zoom buttons at the bottom right. */
  framed(p: Person, extra = 0): boolean {
    const e = this.env(p.id, p.clip), c = this.s.world.cam;
    if (!e) return false;
    const mx = 0.02 + extra, top = 0.03;
    let low = 0, right = 0;
    for (let s = 0; s < SLABS; s++) {
      if (e[s * DIRS] === -128) continue;
      const y1 = Math.min((s + 1) * 0.1, p.h + 0.06) + p.y;
      for (let k = 0; k < DIRS; k++) {
        const q = e[s * DIRS + ((k + p.rot + DIRS) % DIRS)]! / 100, X = p.x + q * DX[k]!, Z = p.z + q * DZ[k]!;
        const a = project(c, [X, s * 0.1, Z]), b = project(c, [X, y1, Z]);
        if (Math.min(a.sx, b.sx) < mx || Math.max(a.sx, b.sx) > 1 - mx || b.sy < top || a.sy > 0.975) return false;
        low = Math.max(low, a.sy); right = Math.max(right, a.sx, b.sx);
      }
    }
    return !(low > 0.8 && right > 0.93);
  }
  /** Far enough from the others on the screen to be tapped without doubt on a phone (44 px of a 370 px wide scene). */
  private tappable(j: Judge, a: Person, others: Person[]): boolean {
    const A = j.screenOf(a), ax = (A.x0 + A.x1) / 2, ay = (A.y0 + A.y1) / 2;
    return others.every((o) => { const B = j.screenOf(o), dx = Math.abs((B.x0 + B.x1) / 2 - ax), dy = Math.abs((B.y0 + B.y1) / 2 - ay); return dx > 0.122 || (dx > 0.05 && dy > 0.24); });
  }

  // ---------------------------------------------------------------------------------------- candidates
  /** Places worth trying around every piece (positions only). */
  spots(rnd: () => number): Spot[] {
    const { world: w, info, area } = this.s, out: Spot[] = [];
    const u = (a: number, b: number) => a + (b - a) * rnd();
    const add = (x: number, z: number, kind: string) => { if (x >= area[0] && x <= area[2] && z >= area[1] && z <= area[3]) out.push({ x, z, kind }); };
    const floor = w.frames.filter((f) => f.mount !== 'wall' && !info[f.id]!.mute);
    for (const f of w.frames) {
      const it = info[f.id]!, wall = f.mount === 'wall';
      if (it.mute || f.y0 > 1.45) continue;
      const cx = (f.x0 + f.x1) / 2, cz = (f.zb + f.zf) / 2;
      if (it.standOn) { for (let i = 0; i < 6; i++) add(u(f.x0 + 0.4, f.x1 - 0.4), u(f.zb + 0.35, f.zf - 0.35), 'on'); continue; }
      if (it.under) for (let i = 0; i < 6; i++) { const a = u(0, Math.PI * 2), d = u(0.6, 1.1); add(cx + Math.cos(a) * d, cz + Math.sin(a) * d, 'under'); }
      if (it.opposite) { for (let i = 0; i < 3; i++) add(u(f.x0 + 0.5, f.x1 - 0.5), u(this.s.road![1] + 0.45, area[3]), 'opposite'); for (let i = 0; i < 2; i++) add(u(f.x0 + 0.5, f.x1 - 0.5), u(f.zf + 0.4, this.s.road![0] - 0.35), 'front'); continue; }
      if (f.type === 'fence') { for (let i = 0; i < 3; i++) add(u(-3, 5), f.zf + u(0.45, 0.9), 'front'); continue; }
      if (f.type !== 'tree') for (let i = 0; i < 4; i++) add(u(f.x0 + 0.05, f.x1 - 0.05), f.zf + R + (wall ? u(0.05, 0.6) : u(0.12, 0.75)), 'front');
      if (it.behind) for (let i = 0; i < 6; i++) add(u(f.x0 + 0.2, f.x1 - 0.2), f.zb - R - u(0.02, 0.45), 'behind');
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
        const x = s < 0 ? f.x0 - R - u(0.05, 0.42) : f.x1 + R + u(0.05, 0.42);
        add(x, wall ? w.wallZ + u(0.3, 0.75) : u(f.zb + 0.05, f.zf + 0.1), 'beside');
      }
    }
    for (const a of floor) for (const b of floor) {
      if (a.x1 >= b.x0) continue;
      const g = b.x0 - a.x1;
      if (g < 0.62 || g > 2.4) continue;
      const z = ((a.zb + a.zf) / 2 + (b.zb + b.zf) / 2) / 2;
      for (let i = 0; i < 2; i++) add((a.x1 + b.x0) / 2 + u(-0.1, 0.1), z + u(-0.25, 0.25), 'between');
    }
    if (this.s.corners) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(s * ((w.side ?? 3) - u(0.42, 0.8)), w.wallZ + u(0.35, 0.8), 'corner');
    return out;
  }

  // ---------------------------------------------------------------------------------------- arrangement
  /**
   * Places a cast. `clips[i]` = what each one does standing. `pairs`: people who talk to each other (index of the
   * partner). Returns as many people as fit well, in the order of `ids`, or null if fewer than `min`.
   */
  arrange(rnd: () => number, ids: string[], o: { clips?: (StandClip | undefined)[]; min?: number; pair?: [number, number] | null; seats?: number }): Person[] | null {
    const need = o.min ?? Math.min(3, ids.length);
    let best: Person[] | null = null;
    for (let tries = 0; tries < 14; tries++) {
      const got = this.attempt(rnd, ids, o);
      if (!got) continue;
      if (!best || got.length > best.length) best = got;
      if (best.length === ids.length) return best;
    }
    return best && best.length >= need ? best : null;
  }

  private attempt(rnd: () => number, ids: string[], o: { clips?: (StandClip | undefined)[]; pair?: [number, number] | null; seats?: number }): Person[] | null {
    const spots = shuffleWith(rnd, this.spots(rnd)).filter((q) => !this.perched({ x: q.x, z: q.z, ground: groundAt(this.flats, q.x, q.z)[0] }));
    const placed: (Person | null)[] = ids.map(() => null);
    const list = () => placed.filter((p): p is Person => !!p);
    const kinds = new Map<string, number>();
    const seatsLeft = shuffleWith(rnd, Object.keys(this.bodies.seats).filter((k) => k.startsWith(`${this.s.id}|`)));
    let seated = 0;
    const maxSeats = o.seats ?? 2;
    const ok = (p: Person) => {
      const others = list();
      if (others.some((q) => !this.apart(p, q))) return false;
      if (!this.tappable(new Judge(this.s, []), p, others)) return false;
      if (!this.framed(p) || this.striped(p) || this.perched(p)) return false;
      return this.seen([...others, p]).every((v) => v.head > 0.88 && v.body > 0.49) && !this.hides([...others, p]);
    };
    const pairOf = (i: number) => (o.pair ? (o.pair[0] === i ? o.pair[1] : o.pair[1] === i ? o.pair[0] : -1) : -1);
    const order = shuffleWith(rnd, ids.map((_, i) => i)).sort((a, b) => (pairOf(b) >= 0 ? 1 : 0) - (pairOf(a) >= 0 ? 1 : 0));
    for (const i of order) {
      if (placed[i]) continue;
      const id = ids[i]!, h = heightOf(id), child = childOf(id), mate = pairOf(i);
      // seats first for a few, when this person fits one
      if (mate < 0 && !o.clips?.[i] && seated < maxSeats && rnd() < 0.62) {
        const free = seatsLeft.filter((k) => this.bodies.seats[k]![id] && !placed.some((p) => p?.seat === k.split('|')[1] && this.s.world.kind === 'room' && this.frame(p.seat!).x1 - this.frame(p.seat!).x0 < 1.7));
        let sat = false;
        for (const key of free) {
          const [z, drop, push, looks, aside] = this.bodies.seats[key]![id]!, [, fid, si] = key.split('|') as [string, string, string];
          const f = this.frame(fid), x = (f.x0 + f.x1) / 2 + this.s.info[fid]!.seats![+si]! + aside;
          const p: Person = { id, x, y: 0, ground: 0, z, h: (child ? 1.2 : 1.55) - drop, child, rot: 0, clip: 'seat', drop, push, looks: !!looks && !femaleOf(id), seat: fid, seatKey: key, can: [] };
          // the feet rest on whatever is in front of the seat (a rug), all of it at the same height
          const [lo, hi] = groundAt(this.flats, x, z + 0.3 + push);
          p.ground = (lo + hi) / 2;
          if (hi - lo < 0.013 && ok(p)) { placed[i] = p; seated++; seatsLeft.splice(seatsLeft.indexOf(key), 1); sat = true; break; }
        }
        if (sat) continue;
      }
      let done = false;
      const sorted = [...spots].sort((a, b) => (kinds.get(a.kind) ?? 0) - (kinds.get(b.kind) ?? 0));
      for (const s of sorted) {
        const base = o.clips?.[i];
        if (mate >= 0) {
          // two people talking: side by side, each turned towards the other
          const od = ids[mate]!, side = rnd() < 0.5 ? 1 : -1, d = 1.0 + rnd() * 0.25;
          const a: Person = { id, x: s.x, y: 0, ground: 0, z: s.z, h, child, rot: side * 3, clip: 'talk', can: [], partner: mate };
          const b: Person = { id: od, x: s.x + side * d, y: 0, ground: 0, z: s.z + (rnd() - 0.5) * 0.2, h: heightOf(od), child: childOf(od), rot: -side * 3, clip: 'listen', can: [], partner: i };
          if (!this.fits(a.id, 'talk', a.rot, a.x, a.z) || !this.fits(b.id, 'listen', b.rot, b.x, b.z)) continue;
          if (!this.stand(a) || !this.stand(b)) continue;
          if (!ok(a)) continue;
          placed[i] = a;
          if (!ok(b)) { placed[i] = null; continue; }
          placed[mate] = b;
          kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 2);
          done = true;
          break;
        }
        const wantRot = [0, 0, 1, -1, s.x > 0.8 ? -1 : 1][Math.floor(rnd() * 5)]!;
        const clip = base ?? (['idle', 'idle2', 'wait', 'listen'] as const)[Math.floor(rnd() * 4)]!;
        const rot = this.fits(id, clip, wantRot, s.x, s.z) ? wantRot : this.fits(id, clip, 0, s.x, s.z) ? 0 : null;
        if (rot === null) continue;
        const p: Person = { id, x: s.x, y: 0, ground: 0, z: s.z, h, child, rot, clip, can: [] };
        if (!this.stand(p)) continue;
        if (!ok(p)) continue;
        placed[i] = p;
        kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1);
        done = true;
        break;
      }
      if (!done && mate >= 0) return null;
    }
    const got = list();
    // the ones left out: indexes of the partners move with the list
    const map = new Map<number, number>();
    placed.forEach((p, i) => { if (p) map.set(i, got.indexOf(p)); });
    got.forEach((p) => { if (p.partner !== undefined) { const m = map.get(p.partner); if (m === undefined) delete p.partner; else p.partner = m; } });
    // gestures that fit right there (whole clip, everything and everybody around)
    for (const p of got) if (p.clip !== 'seat') for (const g of ['wave', 'clap', 'laugh'] as const) {
      if (p.clip === 'phone' && g !== 'laugh') continue; // nobody waves or claps with the phone in the hand
      if (this.fits(p.id, g, p.rot, p.x, p.z, 0.025) && got.every((q) => q === p || this.apart(p, q, g, q.clip, 0.02)) && this.framed({ ...p, clip: g })) p.can.push(g);
    }
    return got;
  }
  frame(id: string): Frame { return this.s.world.frames.find((f) => f.id === id)!; }
}
