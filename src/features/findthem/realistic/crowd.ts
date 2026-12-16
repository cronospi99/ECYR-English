/**
 * Multitud con colisiones de verdad: nadie atraviesa bancas, árboles, postes, edificios ni a otras personas.
 *
 * - Obstáculos estáticos: círculos y cajas orientadas (los da cada escenario).
 * - Personas: círculos. Las que caminan o trotan eligen metas al azar dentro del área transitable y se dirigen a
 *   ellas evitando obstáculos (desvío tangencial) y a los demás (tiempo hasta el choque, como en las simulaciones
 *   de peatones). Siempre avanzan hacia donde miran, con giro limitado: así los pies no patinan de lado.
 * - Después de mover a todos se corrigen las penetraciones (empujar fuera de obstáculos y separar parejas): es la
 *   garantía dura de que nunca se ven "fantasmas", aunque la evasión falle.
 * - La animación de caminar se acelera o frena con la velocidad real (pies pegados al suelo).
 */
import type { Character, CharacterInfo } from '@/lib/characters';
import type { Obstacle } from './world/kit';

export type Action =
  | 'walking' | 'running' | 'sitting' | 'phone' | 'photo' | 'talking' | 'listening' | 'waving'
  | 'clapping' | 'dancing' | 'laughing' | 'stretching' | 'waiting' | 'lookingAround';

/** Clip y modo de repetición de cada acción. Los gestos de una vez se repiten con pausas. */
export const ACTION_CLIP: Record<Action, { clip: string; repeat?: [number, number] }> = {
  walking: { clip: 'walk' }, running: { clip: 'run' }, sitting: { clip: 'sit' }, phone: { clip: 'phone' },
  photo: { clip: 'photo' }, talking: { clip: 'talk' }, listening: { clip: 'listen' }, waving: { clip: 'wave', repeat: [0.4, 1.6] },
  clapping: { clip: 'clap' }, dancing: { clip: 'dance' }, laughing: { clip: 'laugh' }, stretching: { clip: 'stretch', repeat: [0.8, 2.2] },
  waiting: { clip: 'wait' }, lookingAround: { clip: 'lookAround', repeat: [0.3, 1.2] },
};

export interface Area {
  inside(x: number, z: number): boolean;
  sample(rand: () => number): [number, number];
}

export interface Agent {
  idx: number;
  c: Character;
  info: CharacterInfo;
  action: Action;
  /** Lugar (id del escenario) donde está, solo para quienes no se mueven. */
  place: string | null;
  x: number; z: number; yaw: number;
  v: number;
  r: number;
  moving: boolean;
  goal: [number, number];
  stuck: number;
  gestureAt: number;
  cruise: number;
  /** Para la retroalimentación: color de ropa aplicado, si lo hay. */
  tint: number | null;
}

const TAU = Math.PI * 2;
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

/** Distancia con signo de un punto a un obstáculo y normal hacia afuera. */
function obstacleDist(o: Obstacle, x: number, z: number, out: { d: number; nx: number; nz: number }) {
  if (o.kind === 'circle') {
    const dx = x - o.x, dz = z - o.z;
    const len = Math.hypot(dx, dz) || 1e-6;
    out.d = len - o.r; out.nx = dx / len; out.nz = dz / len;
    return out;
  }
  const c = Math.cos(o.rot), s = Math.sin(o.rot);
  const wx = x - o.x, wz = z - o.z;
  const lx = wx * c - wz * s, lz = wx * s + wz * c;
  const qx = Math.abs(lx) - o.hx, qz = Math.abs(lz) - o.hz;
  let nlx: number, nlz: number, d: number;
  if (qx > 0 || qz > 0) {
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
    d = Math.hypot(ox, oz);
    nlx = (ox * Math.sign(lx)) / (d || 1); nlz = (oz * Math.sign(lz)) / (d || 1);
  } else if (qx > qz) { d = qx; nlx = Math.sign(lx) || 1; nlz = 0; } else { d = qz; nlx = 0; nlz = Math.sign(lz) || 1; }
  // de local a mundo (rotación inversa)
  out.d = d; out.nx = nlx * c + nlz * s; out.nz = -nlx * s + nlz * c;
  return out;
}

const tmp = { d: 0, nx: 0, nz: 0 };

export class Crowd {
  readonly agents: Agent[] = [];
  private time = 0;

  constructor(private obstacles: Obstacle[], private area: Area, private rand: () => number, private reducedMotion: boolean) {}

  /** ¿Cabe una persona de radio r aquí (sin tocar obstáculos ni a nadie)? */
  free(x: number, z: number, r: number, margin = 0.1): boolean {
    if (!this.area.inside(x, z)) return false;
    for (const o of this.obstacles) if (obstacleDist(o, x, z, tmp).d < r + margin) return false;
    for (const a of this.agents) if (Math.hypot(a.x - x, a.z - z) < a.r + r + margin) return false;
    return true;
  }

  private freeSample(r: number, tries = 60): [number, number] | null {
    for (let i = 0; i < tries; i++) {
      const p = this.area.sample(this.rand);
      if (this.free(p[0], p[1], r, 0.25)) return p;
    }
    return null;
  }

  private place(c: Character, x: number, z: number, yaw: number) {
    c.root.position.set(x, 0, z);
    c.root.rotation.y = yaw;
  }

  addMover(c: Character, info: CharacterInfo, running: boolean, tint: number | null): Agent | null {
    const r = info.child ? 0.24 : 0.3;
    const p = this.freeSample(r);
    if (!p) return null;
    const a: Agent = {
      idx: this.agents.length, c, info, action: running ? 'running' : 'walking', place: null,
      x: p[0], z: p[1], yaw: this.rand() * TAU, v: 0, r, moving: !this.reducedMotion, goal: p, stuck: 0, gestureAt: 0,
      cruise: (running ? c.speedOf('run') : c.speedOf('walk')) * (0.92 + this.rand() * 0.14), tint,
    };
    a.goal = this.freeSample(r) ?? p;
    a.yaw = Math.atan2(a.goal[0] - a.x, a.goal[1] - a.z);
    this.agents.push(a);
    this.place(c, a.x, a.z, a.yaw);
    if (this.reducedMotion) c.play('idle', { fade: 0, phase: this.rand() * 4 });
    else c.play(running ? 'run' : 'walk', { fade: 0, phase: this.rand() * 2 });
    return a;
  }

  /** Persona quieta en un sitio dado (de pie o sentada en una banca). */
  addStill(c: Character, info: CharacterInfo, x: number, z: number, yaw: number, action: Action, place: string | null, tint: number | null): Agent {
    const a: Agent = {
      idx: this.agents.length, c, info, action, place, x, z, yaw, v: 0, r: info.child ? 0.24 : 0.3,
      moving: false, goal: [x, z], stuck: 0, gestureAt: this.rand() * 2, cruise: 0, tint,
    };
    this.agents.push(a);
    this.place(c, x, z, yaw);
    const spec = ACTION_CLIP[action];
    if (action === 'sitting' && this.rand() < 0.5 && c.has('sitLook')) c.play('sitLook', { fade: 0, phase: this.rand() * 8 });
    else if (!spec.repeat) c.play(spec.clip, { fade: 0, phase: this.rand() * 6 });
    else c.play('idle', { fade: 0, phase: this.rand() * 3 });
    return a;
  }

  update(dt: number) {
    this.time += dt;
    const A = this.agents;
    // gestos repetidos (saludar, estirarse, mirar alrededor)
    for (const a of A) {
      const spec = ACTION_CLIP[a.action];
      if (!spec.repeat || a.moving || this.reducedMotion || this.time < a.gestureAt) continue;
      a.gestureAt = Infinity;
      const [lo, hi] = spec.repeat;
      a.c.play(spec.clip, { once: true, onEnd: () => { a.c.play('idle', { fade: 0.3 }); a.gestureAt = this.time + lo + this.rand() * (hi - lo); } });
    }
    // dirección deseada de cada caminante
    for (const a of A) {
      if (!a.moving) continue;
      let gx = a.goal[0] - a.x, gz = a.goal[1] - a.z;
      const gd = Math.hypot(gx, gz);
      if (gd < 0.9) { a.goal = this.freeSample(a.r) ?? a.goal; continue; }
      gx /= gd; gz /= gd;
      let dx = gx, dz = gz;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
      // obstáculos: empuje + desvío tangencial (rodear, no rebotar)
      for (const o of this.obstacles) {
        obstacleDist(o, a.x, a.z, tmp);
        const gap = tmp.d - a.r;
        const look = 1.6;
        if (gap > look) continue;
        const ahead = -(tmp.nx * fx + tmp.nz * fz); // > 0 si vamos hacia él
        const w = Math.pow(1 - Math.max(0, gap) / look, 2) * (0.6 + Math.max(0, ahead) * 1.6);
        let tx = -tmp.nz, tz = tmp.nx;
        if (tx * gx + tz * gz < 0) { tx = -tx; tz = -tz; }
        dx += (tmp.nx * 0.7 + tx) * w;
        dz += (tmp.nz * 0.7 + tz) * w;
      }
      // personas: anticipar el choque (tiempo hasta el acercamiento máximo)
      const vx = fx * a.v, vz = fz * a.v;
      for (const b of A) {
        if (b === a) continue;
        const px = b.x - a.x, pz = b.z - a.z;
        const dist = Math.hypot(px, pz);
        if (dist > 4) continue;
        const rs = a.r + b.r + 0.18;
        const bvx = b.moving ? Math.sin(b.yaw) * b.v : 0, bvz = b.moving ? Math.cos(b.yaw) * b.v : 0;
        const rvx = bvx - vx, rvz = bvz - vz;
        const rv2 = rvx * rvx + rvz * rvz;
        let t = rv2 > 1e-4 ? -(px * rvx + pz * rvz) / rv2 : 0;
        t = Math.min(3, Math.max(0, t));
        const cx = px + rvx * t, cz = pz + rvz * t;
        const cd = Math.hypot(cx, cz);
        if (cd < rs + 0.35) {
          const w = ((rs + 0.35 - cd) / (rs + 0.35)) * (1.6 / (t + 0.4));
          const n = cd || 1;
          dx -= (cx / n) * w; dz -= (cz / n) * w;
        }
        if (dist < rs + 0.4) { // muy cerca: separación directa
          const w = (rs + 0.4 - dist) * 2.5;
          dx -= (px / (dist || 1)) * w; dz -= (pz / (dist || 1)) * w;
        }
      }
      const want = Math.atan2(dx, dz);
      const diff = wrap(want - a.yaw);
      const turn = (a.action === 'running' ? 3.2 : 2.6) * dt;
      a.yaw = wrap(a.yaw + Math.max(-turn, Math.min(turn, diff)));
      const align = Math.max(0, Math.cos(diff));
      const target = a.cruise * (0.25 + 0.75 * align * align);
      a.v += (target - a.v) * Math.min(1, dt * 3);
    }
    // avance
    for (const a of A) {
      if (!a.moving) continue;
      const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
      if (this.area.inside(nx, nz)) { a.x = nx; a.z = nz; } else { a.goal = this.freeSample(a.r) ?? a.goal; a.v *= 0.5; }
    }
    // restricciones duras (dos pasadas)
    for (let it = 0; it < 2; it++) {
      for (const a of A) {
        if (!a.moving) continue;
        for (const o of this.obstacles) {
          obstacleDist(o, a.x, a.z, tmp);
          const pen = a.r - tmp.d;
          if (pen > 0) { a.x += tmp.nx * pen; a.z += tmp.nz * pen; }
        }
      }
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
        const a = A[i], b = A[j];
        if (!a.moving && !b.moving) continue;
        const px = b.x - a.x, pz = b.z - a.z;
        const d = Math.hypot(px, pz) || 1e-6;
        const pen = a.r + b.r - d;
        if (pen <= 0) continue;
        const ka = a.moving ? (b.moving ? 0.5 : 1) : 0, kb = b.moving ? (a.moving ? 0.5 : 1) : 0;
        a.x -= (px / d) * pen * ka; a.z -= (pz / d) * pen * ka;
        b.x += (px / d) * pen * kb; b.z += (pz / d) * pen * kb;
      }
    }
    // atascos, animación y transformaciones
    for (const a of A) {
      if (!a.moving) continue;
      const moved = Math.hypot(a.x - a.c.root.position.x, a.z - a.c.root.position.z);
      a.stuck = moved < a.cruise * dt * 0.25 ? a.stuck + dt : Math.max(0, a.stuck - dt * 2);
      if (a.stuck > 3.5) { a.goal = this.freeSample(a.r) ?? a.goal; a.stuck = 0; }
      const real = dt > 0 ? moved / dt : 0;
      const base = a.c.speedOf(a.action === 'running' ? 'run' : 'walk');
      a.c.setTimeScale(Math.max(0.35, Math.min(1.3, real / base)));
      this.place(a.c, a.x, a.z, a.yaw);
    }
  }

  /** Comprobación para pruebas: mayor penetración actual entre personas y con obstáculos (metros). */
  maxPenetration(): { agents: number; obstacles: number } {
    let ag = 0, ob = 0;
    const A = this.agents;
    for (let i = 0; i < A.length; i++) {
      for (let j = i + 1; j < A.length; j++) ag = Math.max(ag, A[i].r + A[j].r - Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z));
      if (A[i].moving) for (const o of this.obstacles) ob = Math.max(ob, A[i].r - obstacleDist(o, A[i].x, A[i].z, tmp).d);
    }
    return { agents: Math.max(0, ag), obstacles: Math.max(0, ob) };
  }
}
