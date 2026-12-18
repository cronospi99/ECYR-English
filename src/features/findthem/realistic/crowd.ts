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
 * - Comportamiento: metas con propósito (lejos y sin vueltas en U), giros con inercia (sin tirones), cada quien con
 *   su ritmo, seguir detrás de alguien más lento en vez de chocar, rodear a los grupos que conversan sin pasar
 *   entre ellos, y miradas: quien camina voltea a ver a la gente que pasa cerca y quien está quieto sigue con la
 *   cabeza a los que caminan junto a él. Nadie cambia lo que hace (las preguntas siguen siendo ciertas).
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
  /** Dirección deseada suavizada y velocidad de giro (rad/s): giros con inercia. */
  dx: number; dz: number; turnV: number;
  /** A quién mira con la cabeza y hasta cuándo; próxima vez que puede mirar a alguien. */
  look: Agent | null; lookUntil: number; lookNext: number;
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
/** Acciones de pie o sentadas en las que la persona puede voltear la cabeza (no con el celular ni la cámara en la mano). */
const CAN_LOOK = new Set<Action>(['waiting', 'sitting', 'listening', 'talking', 'waving', 'clapping', 'laughing']);
/** Zona de un grupo que conversa: los caminantes la rodean en vez de pasar entre las personas. */
interface Zone { x: number; z: number; r: number }

export class Crowd {
  readonly agents: Agent[] = [];
  private time = 0;
  private zones: Zone[] | null = null;

  constructor(private obstacles: Obstacle[], private area: Area, private rand: () => number, private reducedMotion: boolean) {}

  /** ¿Cabe una persona de radio r aquí (sin tocar obstáculos ni a nadie)? */
  free(x: number, z: number, r: number, margin = 0.1): boolean {
    if (!this.area.inside(x, z)) return false;
    for (const o of this.obstacles) if (obstacleDist(o, x, z, tmp).d < r + margin) return false;
    for (const a of this.agents) if (Math.hypot(a.x - x, a.z - z) < a.r + r + margin) return false;
    return true;
  }

  /**
   * Próxima meta de un caminante: entre varias candidatas libres prefiere las que quedan lejos (recorridos largos,
   * como quien va a algún lado) y más o menos hacia adelante (sin dar media vuelta de golpe).
   */
  private nextGoal(a: Agent): [number, number] {
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const ideal = a.action === 'running' ? 11 : 7.5;
    let best: [number, number] | null = null, bestS = -Infinity;
    for (let i = 0; i < 10; i++) {
      const p = this.freeSample(a.r, 12);
      if (!p) continue;
      const px = p[0] - a.x, pz = p[1] - a.z, d = Math.hypot(px, pz);
      if (d < 2.5) continue;
      const fwd = (px * fx + pz * fz) / d; // 1 adelante, -1 atrás
      const s = -Math.abs(d - ideal) / ideal + fwd * 0.9 + this.rand() * 0.35;
      if (s > bestS) { bestS = s; best = p; }
    }
    return best ?? this.freeSample(a.r) ?? a.goal;
  }

  /** Zonas de conversación (las personas que hablan no se mueven: se calculan una vez). */
  private groupZones(): Zone[] {
    if (this.zones) return this.zones;
    const talk = this.agents.filter((a) => !a.moving && (a.action === 'talking' || a.action === 'listening'));
    const zones: Zone[] = [];
    const used = new Set<Agent>();
    for (const a of talk) {
      if (used.has(a)) continue;
      const g = talk.filter((b) => !used.has(b) && Math.hypot(b.x - a.x, b.z - a.z) < 2.4);
      if (g.length < 2) continue;
      g.forEach((b) => used.add(b));
      const cx = g.reduce((s, b) => s + b.x, 0) / g.length, cz = g.reduce((s, b) => s + b.z, 0) / g.length;
      const r = Math.max(...g.map((b) => Math.hypot(b.x - cx, b.z - cz))) + 0.35;
      zones.push({ x: cx, z: cz, r });
    }
    return (this.zones = zones);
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
      // cada quien con su ritmo: unos pasean despacio, otros van con prisa
      cruise: (running ? c.speedOf('run') * (0.9 + this.rand() * 0.15) : c.speedOf('walk') * (this.rand() < 0.22 ? 0.74 + this.rand() * 0.1 : 0.9 + this.rand() * 0.22)), tint,
      dx: 0, dz: 1, turnV: 0, look: null, lookUntil: 0, lookNext: 1 + this.rand() * 3,
    };
    a.goal = this.nextGoal(a);
    a.yaw = Math.atan2(a.goal[0] - a.x, a.goal[1] - a.z);
    a.dx = Math.sin(a.yaw); a.dz = Math.cos(a.yaw);
    this.zones = null;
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
      dx: Math.sin(yaw), dz: Math.cos(yaw), turnV: 0, look: null, lookUntil: 0, lookNext: this.rand() * 4,
    };
    this.zones = null;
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
      // la meta siguiente se elige un poco antes de llegar: la curva sale suave, sin frenar
      if (gd < 1.6) { a.goal = this.nextGoal(a); continue; }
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
      // grupos que conversan: rodearlos por fuera (suave, no es un obstáculo duro)
      for (const zn of this.groupZones()) {
        const px = a.x - zn.x, pz = a.z - zn.z, d = Math.hypot(px, pz) || 1e-6;
        const gap = d - zn.r - a.r;
        if (gap > 1.4) continue;
        const nx = px / d, nz = pz / d;
        const ahead = -(nx * fx + nz * fz);
        const w = Math.pow(1 - Math.max(0, gap) / 1.4, 2) * (0.5 + Math.max(0, ahead) * 1.4);
        let tx = -nz, tz = nx;
        if (tx * gx + tz * gz < 0) { tx = -tx; tz = -tz; }
        dx += (nx * 0.6 + tx) * w; dz += (nz * 0.6 + tz) * w;
      }
      // personas: anticipar el choque (tiempo hasta el acercamiento máximo)
      const vx = fx * a.v, vz = fz * a.v;
      let follow = Infinity; // velocidad de alguien más lento justo delante, en la misma dirección
      for (const b of A) {
        if (b === a) continue;
        const px = b.x - a.x, pz = b.z - a.z;
        const dist = Math.hypot(px, pz);
        if (dist > 4) continue;
        const rs = a.r + b.r + 0.18;
        if (b.moving && dist < 2.2) {
          const along = (px * fx + pz * fz) / (dist || 1), same = Math.sin(b.yaw) * fx + Math.cos(b.yaw) * fz;
          // va delante, casi en la misma línea y en la misma dirección: mejor seguirle el paso que esquivar a cada rato
          if (along > 0.82 && same > 0.75 && b.v < a.v) follow = Math.min(follow, b.v * (0.75 + 0.25 * Math.min(1, (dist - rs) / 1.2)));
        }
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
      // la dirección deseada se suaviza (las fuerzas de evasión cambian de un fotograma a otro: sin esto, tiembla)
      const dl = Math.hypot(dx, dz) || 1;
      const ks = 1 - Math.exp(-dt * 6);
      a.dx += (dx / dl - a.dx) * ks; a.dz += (dz / dl - a.dz) * ks;
      const want = Math.atan2(a.dx, a.dz);
      const diff = wrap(want - a.yaw);
      // giro con inercia: la velocidad de giro se acelera y frena como un cuerpo real
      const maxTurn = a.action === 'running' ? 2.6 : 2.2;
      const wantV = Math.max(-maxTurn, Math.min(maxTurn, diff * 3.2));
      a.turnV += (wantV - a.turnV) * (1 - Math.exp(-dt * 7));
      a.yaw = wrap(a.yaw + a.turnV * dt);
      const align = Math.max(0, Math.cos(diff));
      let target = a.cruise * (0.3 + 0.7 * align * align);
      if (follow < target) target = Math.max(a.cruise * 0.45, follow);
      a.v += (target - a.v) * Math.min(1, dt * 2.4);
    }
    // avance
    for (const a of A) {
      if (!a.moving) continue;
      const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
      if (this.area.inside(nx, nz)) { a.x = nx; a.z = nz; } else { a.goal = this.nextGoal(a); a.v *= 0.5; }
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
      if (a.stuck > 3.5) { a.goal = this.nextGoal(a); a.stuck = 0; }
      const real = dt > 0 ? moved / dt : 0;
      const base = a.c.speedOf(a.action === 'running' ? 'run' : 'walk');
      a.c.setTimeScale(Math.max(0.35, Math.min(1.3, real / base)));
      this.place(a.c, a.x, a.z, a.yaw);
    }
    if (!this.reducedMotion) this.updateLooks();
  }

  /**
   * Miradas: quien camina voltea un momento hacia alguien que pasa cerca; quien está quieto sigue con la cabeza a
   * un caminante cercano (o a su compañero de conversación). Solo la cabeza y el cuello: la acción no cambia.
   */
  private updateLooks() {
    const A = this.agents, now = this.time;
    for (const a of A) {
      const still = !a.moving;
      if (still && !CAN_LOOK.has(a.action)) { a.c.lookYaw(0); continue; }
      if (a.look && (now > a.lookUntil || Math.hypot(a.look.x - a.x, a.look.z - a.z) > 5)) {
        a.look = null; a.lookNext = now + (still ? 1.5 : 2.5) + this.rand() * 4;
      }
      if (!a.look && now >= a.lookNext) {
        // la persona más cercana que se pueda mirar sin torcer el cuello (y, si estamos quietos, que se mueva)
        let best: Agent | null = null, bestD = still ? 4.2 : 3.2;
        for (const b of A) {
          if (b === a || (still && !b.moving && a.action !== 'talking' && a.action !== 'listening')) continue;
          const d = Math.hypot(b.x - a.x, b.z - a.z);
          if (d >= bestD) continue;
          const rel = Math.abs(wrap(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw));
          if (rel > (still ? 1.9 : 1.6) || (!still && rel < 0.35)) continue; // caminando no mira lo que tiene justo delante
          best = b; bestD = d;
        }
        if (best) { a.look = best; a.lookUntil = now + (still ? 2 + this.rand() * 3 : 0.8 + this.rand() * 1.2); }
        else a.lookNext = now + 0.6 + this.rand();
      }
      if (a.look) {
        const rel = wrap(Math.atan2(a.look.x - a.x, a.look.z - a.z) - a.yaw);
        a.c.lookYaw(Math.abs(rel) > 2.1 ? 0 : rel * 0.85);
      } else a.c.lookYaw(0);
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
