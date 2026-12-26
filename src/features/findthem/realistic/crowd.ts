/**
 * Multitud con colisiones de verdad: nadie atraviesa bancas, árboles, postes, edificios ni a otras personas.
 *
 * - Obstáculos estáticos: círculos y cajas orientadas (los da cada escenario).
 * - Personas: círculos. Las que caminan o trotan van de un sitio a otro con un propósito: o hacia un punto de
 *   interés del mapa (la fuente, un puesto, la rueda de la fortuna…) donde pasan despacio mirándolo, o a un
 *   punto lejano (recorridos largos, sin vueltas en U). Evitan obstáculos (desvío tangencial) y a los demás
 *   (tiempo hasta el choque, como en las simulaciones de peatones). Siempre avanzan hacia donde miran, con giro
 *   limitado: así los pies no patinan de lado.
 * - Después de mover a todos se corrigen las penetraciones (empujar fuera de obstáculos y separar parejas): es la
 *   garantía dura de que nunca se ven "fantasmas", aunque la evasión falle.
 * - Paso estable: el tiempo del fotograma se reparte en sub-pasos de 1/30 s como máximo (sin túneles).
 * - La animación de caminar va al ritmo del avance real hacia adelante (pies pegados al suelo); al pasear mirando
 *   algo se usa el clip de paseo (más lento) en vez de caminar a cámara lenta.
 * - Nadie se queda atascado: si alguien no avanza cambia de meta y, si sigue sin avanzar, se reubica.
 * - Comportamiento: giros con inercia (sin tirones), cada quien con su ritmo, seguir detrás de alguien más lento en
 *   vez de chocar, rodear a los grupos que conversan sin pasar entre ellos, y miradas: quien camina voltea a ver a
 *   la gente que pasa cerca y quien está quieto sigue con la cabeza a los que caminan junto a él. Nadie cambia lo
 *   que hace (las preguntas siguen siendo ciertas: quien "is walking" nunca se detiene del todo).
 *
 * Constantes de ajuste: ver TUNING (abajo).
 */
import type { Character, CharacterInfo } from '@/lib/characters';
import type { Obstacle } from './world/kit';
import { NavGrid } from './nav';
import type { Look } from './looks';

export type Action =
  | 'walking' | 'running' | 'sitting' | 'phone' | 'photo' | 'talking' | 'listening' | 'waving'
  | 'clapping' | 'dancing' | 'laughing' | 'stretching' | 'waiting' | 'lookingAround'
  | 'coffee' | 'iceCream' | 'umbrella' | 'reading' | 'balloons' | 'pointing' | 'cheering';

/** Clip y modo de repetición de cada acción. Los gestos de una vez se repiten con pausas. */
export const ACTION_CLIP: Record<Action, { clip: string; repeat?: [number, number] }> = {
  walking: { clip: 'walk' }, running: { clip: 'run' }, sitting: { clip: 'sit' }, phone: { clip: 'phone' },
  photo: { clip: 'photo' }, talking: { clip: 'talk' }, listening: { clip: 'listen' }, waving: { clip: 'wave', repeat: [0.2, 0.8] },
  clapping: { clip: 'clap' }, dancing: { clip: 'dance' }, laughing: { clip: 'laugh' }, stretching: { clip: 'stretch', repeat: [0.4, 1.2] },
  waiting: { clip: 'wait' }, lookingAround: { clip: 'lookAround', repeat: [0.2, 0.8] },
  // pausas cortas entre gesto y gesto: la pista ("is pointing", "is cheering") se ve casi todo el tiempo
  pointing: { clip: 'point', repeat: [0.2, 0.7] }, cheering: { clip: 'cheer', repeat: [0.2, 0.7] },
  // con objeto en la mano: el brazo lo pone handProps.ts (IK) sobre la pose de reposo
  coffee: { clip: 'idle' }, iceCream: { clip: 'idle' }, umbrella: { clip: 'idle' }, reading: { clip: 'idle' }, balloons: { clip: 'idle' },
};

/** Constantes de ajuste de la multitud (metros, segundos, radianes). */
export const TUNING = {
  /** Sub-paso máximo de la simulación (s). A 3 m/s son 10 cm por sub-paso: menos que el poste más fino. */
  maxStep: 1 / 30,
  /** Radio de una persona adulta / niño. */
  radiusAdult: 0.3, radiusChild: 0.24,
  /** Radio de quien sostiene un paraguas abierto (la tela sobresale). */
  radiusUmbrella: 0.45,
  /** Distancia a la que se empieza a esquivar un obstáculo. */
  obstacleLook: 1.6,
  /** Holgura extra entre personas al anticipar choques. */
  personGap: 0.18,
  /** Sesgo para pasar por la derecha al esquivar a alguien que camina. */
  passRight: 0.45,
  /** Distancia a la que se empieza a rodear a una persona quieta. */
  stillLook: 1.0,
  /** Velocidad de giro máxima caminando / corriendo (rad/s) y respuesta del giro. */
  maxTurnWalk: 2.2, maxTurnRun: 2.6, turnGain: 3.2, turnInertia: 7,
  /** Aceleración (respuesta de la velocidad, 1/s). */
  accel: 2.4,
  /** Probabilidad de que la siguiente meta sea un punto de interés y cuánto se pasea junto a él (s). */
  poiChance: 0.55, browseMin: 2.2, browseMax: 4.5, poiCrowd: 2,
  /** Velocidad al pasear mirando algo (fracción de la de crucero, si no hay clip de paseo). */
  browseSpeed: 0.62,
  /**
   * Atascos: cada stuckWindow s se mira cuánto se alejó del punto de la revisión anterior; menos de stuckDist m
   * suma ese tiempo. Con stuckTime s acumulados → otra meta; tras stuckRelocate metas fallidas seguidas → se reubica.
   */
  stuckWindow: 1.5, stuckDist: 0.45, stuckTime: 3, stuckRelocate: 2,
  /** Iteraciones de la corrección dura de penetraciones. */
  solverIters: 3,
  /** Penetración que ya no se corrige empujando sino deshaciendo el avance del sub-paso (m). */
  rollbackPen: 0.004,
  /** Distancia a la que se da por alcanzado un punto intermedio de la ruta. */
  waypointReach: 0.8,
} as const;

export interface Area {
  /** Rectángulo que contiene el área: [x0, x1, z0, z1] (para la rejilla de caminables). */
  bounds: [number, number, number, number];
  inside(x: number, z: number): boolean;
  sample(rand: () => number): [number, number];
}

/** Punto de interés: los caminantes van hacia él y pasan despacio mirándolo. */
export interface POI { x: number; z: number; r: number }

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
  /** Apariencia (modo "What do they look like?"); null en el modo de acciones. */
  appearance: Look | null;
  /** Dirección deseada suavizada y velocidad de giro (rad/s): giros con inercia. */
  dx: number; dz: number; turnV: number;
  /** A quién mira con la cabeza y hasta cuándo; próxima vez que puede mirar a alguien. */
  look: Agent | null; lookUntil: number; lookNext: number;
  /** Punto de interés al que va (-1 ninguno), tiempo que le queda paseando junto a él y el último visitado. */
  poi: number; browse: number; lastPoi: number;
  /** Metas fallidas seguidas por atasco y veces que se reubicó (pruebas). */
  stuckN: number; relocated: number;
  /** Velocidad real hacia adelante, suavizada (para el ritmo de la animación). */
  spd: number;
  /** Posición al empezar el fotograma (para medir el avance real). */
  px: number; pz: number;
  /** Clip de locomoción actual ('walk', 'run' o 'stroll'). */
  gait: string;
  /** Ruta a la meta por la rejilla de caminables: [x, z, x, z…] (el último punto es la meta) y punto actual. */
  path: number[]; pathI: number; seeNext: number;
  /** Revisiones seguidas sin ver el punto actual de la ruta (se recalcula a la segunda). */
  blind: number;
  /** Posición al empezar el sub-paso (para deshacer un avance imposible). */
  sx: number; sz: number;
  /** Revisión de atascos: tiempo hasta la próxima y posición en la anterior. */
  chkT: number; chkX: number; chkZ: number;
}

const TAU = Math.PI * 2;
const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

/** Distancia con signo de un punto a un obstáculo y normal hacia afuera. */
export function obstacleDist(o: Obstacle, x: number, z: number, out: { d: number; nx: number; nz: number }) {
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
const CAN_LOOK = new Set<Action>(['waiting', 'sitting', 'listening', 'talking', 'waving', 'clapping', 'laughing', 'umbrella', 'balloons']);
/** Zona de un grupo que conversa: los caminantes la rodean en vez de pasar entre las personas. */
interface Zone { x: number; z: number; r: number }

export class Crowd {
  readonly agents: Agent[] = [];
  private time = 0;
  private zones: Zone[] | null = null;
  private pois: POI[] = [];
  private nav: NavGrid | null = null;

  constructor(private obstacles: Obstacle[], private area: Area, private rand: () => number, private reducedMotion: boolean) {}

  /** Puntos de interés del mapa (normalmente, el centro de cada lugar con nombre). */
  setPOIs(p: POI[]) { this.pois = p; }

  /** ¿Cabe una persona de radio r aquí (sin tocar obstáculos ni a nadie)? */
  free(x: number, z: number, r: number, margin = 0.1): boolean {
    if (!this.area.inside(x, z)) return false;
    for (const o of this.obstacles) if (obstacleDist(o, x, z, tmp).d < r + margin) return false;
    return this.freeOfPeople(x, z, r, margin);
  }

  /** ¿Hay sitio sin tocar a nadie? (para los asientos, que están dentro de la caja de su banca). */
  freeOfPeople(x: number, z: number, r: number, margin = 0.1): boolean {
    for (const a of this.agents) if (Math.hypot(a.x - x, a.z - z) < a.r + r + margin) return false;
    return true;
  }

  /** Meta libre cerca de un punto de interés, del lado por donde llega el caminante. */
  private poiGoal(a: Agent, k: number): [number, number] | null {
    const p = this.pois[k];
    const base = Math.atan2(a.x - p.x, a.z - p.z);
    for (let i = 0; i < 10; i++) {
      const ang = base + (this.rand() - 0.5) * 2.2;
      const d = p.r + 0.9 + this.rand() * 1.4;
      const x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
      if (this.free(x, z, a.r, 0.25) && this.routeTo(a, x, z)) return [x, z];
    }
    return null;
  }

  /** Rejilla de caminables (se arma con la utilería y la gente quieta la primera vez que alguien camina). */
  private grid(): NavGrid {
    if (!this.nav) {
      const blockers = this.agents.filter((a) => !a.moving).map((a) => ({ x: a.x, z: a.z, r: a.r }));
      this.nav = new NavGrid(this.area.bounds, (x, z) => this.area.inside(x, z), this.obstacles, blockers, TUNING.radiusAdult + 0.04, obstacleDist);
    }
    return this.nav;
  }

  /** Calcula la ruta hasta (x, z); false si no se puede llegar caminando. */
  private routeTo(a: Agent, x: number, z: number): boolean {
    const p = this.grid().path(a.x, a.z, x, z);
    if (!p) return false;
    a.path = p; a.pathI = 0; a.seeNext = 0;
    return true;
  }

  /**
   * Próxima meta de un caminante: a veces un punto de interés (que no sea el último visitado); si no, entre varias
   * candidatas libres prefiere las que quedan lejos (recorridos largos, como quien va a algún lado) y más o menos
   * hacia adelante (sin dar media vuelta de golpe).
   */
  private nextGoal(a: Agent): [number, number] {
    a.poi = -1;
    if (a.action === 'walking' && this.pois.length > 1 && this.rand() < TUNING.poiChance) {
      let k = Math.floor(this.rand() * this.pois.length);
      if (k === a.lastPoi) k = (k + 1) % this.pois.length;
      // sin amontonarse: como mucho TUNING.poiCrowd caminantes yendo o paseando junto al mismo sitio
      let busy = 0;
      for (const b of this.agents) if (b !== a && b.moving && (b.poi === k || (b.browse > 0 && b.lastPoi === k))) busy++;
      const g = busy < TUNING.poiCrowd ? this.poiGoal(a, k) : null;
      if (g && Math.hypot(g[0] - a.x, g[1] - a.z) > 3) { a.poi = k; return g; }
    }
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const ideal = a.action === 'running' ? 11 : 7.5;
    let best: [number, number] | null = null, bestS = -Infinity;
    const nav = this.grid();
    for (let i = 0; i < 10; i++) {
      const p = this.freeSample(a.r, 12);
      if (!p || !nav.connected(a.x, a.z, p[0], p[1])) continue;
      const px = p[0] - a.x, pz = p[1] - a.z, d = Math.hypot(px, pz);
      if (d < 2.5) continue;
      const fwd = (px * fx + pz * fz) / d; // 1 adelante, -1 atrás
      const s = -Math.abs(d - ideal) / ideal + fwd * 0.9 + this.rand() * 0.35;
      if (s > bestS) { bestS = s; best = p; }
    }
    if (best && this.routeTo(a, best[0], best[1])) return best;
    for (let i = 0; i < 20; i++) {
      const p = this.freeSample(a.r, 12);
      if (p && this.routeTo(a, p[0], p[1])) return p;
    }
    a.path = [a.goal[0], a.goal[1]]; a.pathI = 0;
    return a.goal;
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

  private newAgent(c: Character, info: CharacterInfo, action: Action, x: number, z: number, yaw: number, place: string | null, tint: number | null): Agent {
    return {
      idx: this.agents.length, c, info, action, place, x, z, yaw, v: 0, r: info.child ? TUNING.radiusChild : TUNING.radiusAdult,
      moving: false, goal: [x, z], stuck: 0, gestureAt: this.rand() * 2, cruise: 0, tint, appearance: null,
      dx: Math.sin(yaw), dz: Math.cos(yaw), turnV: 0, look: null, lookUntil: 0, lookNext: this.rand() * 4,
      poi: -1, browse: 0, lastPoi: -1, stuckN: 0, relocated: 0, spd: 0, px: x, pz: z, gait: '',
      path: [x, z], pathI: 0, seeNext: 0, blind: 0, sx: x, sz: z, chkT: TUNING.stuckWindow, chkX: x, chkZ: z,
    };
  }

  addMover(c: Character, info: CharacterInfo, running: boolean, tint: number | null): Agent | null {
    const r = info.child ? TUNING.radiusChild : TUNING.radiusAdult;
    const p = this.freeSample(r);
    if (!p) return null;
    const a = this.newAgent(c, info, running ? 'running' : 'walking', p[0], p[1], this.rand() * TAU, null, tint);
    a.moving = !this.reducedMotion;
    a.gestureAt = 0;
    a.lookNext = 1 + this.rand() * 3;
    // cada quien con su ritmo: unos pasean despacio, otros van con prisa
    a.cruise = running ? c.speedOf('run') * (0.9 + this.rand() * 0.15) : c.speedOf('walk') * (this.rand() < 0.22 ? 0.74 + this.rand() * 0.1 : 0.9 + this.rand() * 0.22);
    a.goal = this.nextGoal(a);
    a.yaw = Math.atan2(a.goal[0] - a.x, a.goal[1] - a.z);
    a.dx = Math.sin(a.yaw); a.dz = Math.cos(a.yaw);
    this.zones = null;
    this.agents.push(a);
    this.place(c, a.x, a.z, a.yaw);
    if (this.reducedMotion) c.play('idle', { fade: 0, phase: this.rand() * 4 });
    else { a.gait = running ? 'run' : 'walk'; c.play(a.gait, { fade: 0, phase: this.rand() * 2 }); }
    return a;
  }

  /** Persona quieta en un sitio dado (de pie o sentada en una banca). */
  addStill(c: Character, info: CharacterInfo, x: number, z: number, yaw: number, action: Action, place: string | null, tint: number | null): Agent {
    // si el personaje no tiene el clip de la acción, la pista sería falsa: espera de pie
    if (!c.has(ACTION_CLIP[action].clip)) action = 'waiting';
    const a = this.newAgent(c, info, action, x, z, yaw, place, tint);
    // el paraguas abierto ocupa más que la persona: los demás pasan sin meterse debajo
    if (action === 'umbrella') a.r = TUNING.radiusUmbrella;
    this.zones = null;
    this.nav = null; // la gente quieta también bloquea el paso
    this.agents.push(a);
    this.place(c, x, z, yaw);
    const spec = ACTION_CLIP[action];
    // el clip de mujer sentada mirando alrededor va doblado hasta las rodillas: solo lo usan los hombres
    if (action === 'sitting' && this.rand() < 0.5 && c.has('sitLook') && info.gender === 'm') c.play('sitLook', { fade: 0, phase: this.rand() * 8 });
    // con objeto en la mano: dos reposos distintos (no todos se balancean igual)
    else if (spec.clip === 'idle' && c.has('idle2') && this.rand() < 0.5) c.play('idle2', { fade: 0, phase: this.rand() * 8 });
    else if (!spec.repeat) c.play(spec.clip, { fade: 0, phase: this.rand() * 6 });
    else c.play('idle', { fade: 0, phase: this.rand() * 3 });
    return a;
  }

  update(dt: number) {
    if (dt <= 0) return;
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
    for (const a of A) { a.px = a.x; a.pz = a.z; }
    const n = Math.max(1, Math.ceil(dt / TUNING.maxStep - 1e-6));
    const h = dt / n;
    for (let k = 0; k < n; k++) this.step(h);
    this.post(dt);
    if (!this.reducedMotion) this.updateLooks();
  }

  /** Un sub-paso de simulación: dirección deseada, avance y corrección dura. */
  private step(dt: number) {
    const A = this.agents;
    for (const a of A) {
      if (!a.moving) continue;
      if (a.browse > 0) a.browse -= dt;
      const gd = Math.hypot(a.goal[0] - a.x, a.goal[1] - a.z);
      // la meta siguiente se elige un poco antes de llegar: la curva sale suave, sin frenar
      if (gd < 1.6) {
        if (a.poi >= 0 && a.browse <= 0 && a.lastPoi !== a.poi) {
          // llegó junto a un punto de interés: pasa despacio rodeándolo y mirándolo
          a.lastPoi = a.poi;
          a.browse = TUNING.browseMin + this.rand() * (TUNING.browseMax - TUNING.browseMin);
          const p = this.pois[a.poi];
          const ang = Math.atan2(a.x - p.x, a.z - p.z) + (this.rand() < 0.5 ? 1 : -1) * (0.9 + this.rand() * 0.6);
          const d = p.r + 1 + this.rand();
          const x = p.x + Math.sin(ang) * d, z = p.z + Math.cos(ang) * d;
          if (this.free(x, z, a.r, 0.2) && this.routeTo(a, x, z)) { a.goal = [x, z]; continue; }
        }
        a.goal = this.nextGoal(a);
        continue;
      }
      // punto intermedio de la ruta: se pasa al siguiente al llegar o en cuanto se ve el siguiente en línea recta
      // (y si un empujón le tapó el punto actual, recalcula la ruta desde donde está)
      const last = a.path.length / 2 - 1;
      const wx = a.path[a.pathI * 2], wz = a.path[a.pathI * 2 + 1];
      if (a.pathI < last && Math.hypot(wx - a.x, wz - a.z) < TUNING.waypointReach) a.pathI++;
      else if ((a.seeNext -= dt) <= 0 && this.nav) {
        a.seeNext = 0.25;
        if (a.pathI < last && this.nav.clear(a.x, a.z, a.path[a.pathI * 2 + 2], a.path[a.pathI * 2 + 3])) { a.pathI++; a.blind = 0; }
        else if (this.nav.clear(a.x, a.z, wx, wz)) a.blind = 0;
        else if (++a.blind >= 2) { a.blind = 0; this.routeTo(a, a.goal[0], a.goal[1]); } // tapado dos veces seguidas: otra ruta
      }
      let gx = a.path[a.pathI * 2] - a.x, gz = a.path[a.pathI * 2 + 1] - a.z;
      const wd = Math.hypot(gx, gz) || 1e-6;
      gx /= wd; gz /= wd;
      let dx = gx, dz = gz;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
      // obstáculos: empuje + desvío tangencial (rodear, no rebotar)
      for (const o of this.obstacles) {
        obstacleDist(o, a.x, a.z, tmp);
        const gap = tmp.d - a.r;
        const look = TUNING.obstacleLook;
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
        if (Math.abs(px) > 4 || Math.abs(pz) > 4) continue;
        const dist = Math.hypot(px, pz);
        if (dist > 4) continue;
        if (!b.moving) {
          // persona quieta: se rodea como un poste (la ruta ya la esquiva; esto solo afina sin pelear con ella)
          const gap = dist - a.r - b.r;
          if (gap > TUNING.stillLook) continue;
          const nx = -px / (dist || 1), nz = -pz / (dist || 1);
          const ahead = -(nx * fx + nz * fz);
          const w = Math.pow(1 - Math.max(0, gap) / TUNING.stillLook, 2) * (0.6 + Math.max(0, ahead) * 1.6);
          let tx = -nz, tz = nx;
          if (tx * gx + tz * gz < 0) { tx = -tx; tz = -tz; }
          dx += (nx * 0.7 + tx) * w; dz += (nz * 0.7 + tz) * w;
          continue;
        }
        const rs = a.r + b.r + TUNING.personGap;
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
          const nn = cd || 1;
          dx -= (cx / nn) * w; dz -= (cz / nn) * w;
          // convención peatonal: ante un choque los dos se abren hacia su derecha (rompe los "bailes" en que dos
          // personas se esquivan hacia el mismo lado una y otra vez)
          dx -= fz * w * TUNING.passRight; dz += fx * w * TUNING.passRight;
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
      const maxTurn = a.action === 'running' ? TUNING.maxTurnRun : TUNING.maxTurnWalk;
      const wantV = Math.max(-maxTurn, Math.min(maxTurn, diff * TUNING.turnGain));
      a.turnV += (wantV - a.turnV) * (1 - Math.exp(-dt * TUNING.turnInertia));
      a.yaw = wrap(a.yaw + a.turnV * dt);
      const align = Math.max(0, Math.cos(diff));
      const cruise = a.browse > 0 ? this.browseSpeed(a) : a.cruise;
      let target = cruise * (0.3 + 0.7 * align * align);
      // punto de la ruta cerca y muy de lado: frenar para girar en vez de orbitar a su alrededor
      if (wd < 1.5 && Math.abs(diff) > 1.0) target *= 0.45;
      if (follow < target) target = Math.max(cruise * 0.45, follow);
      a.v += (target - a.v) * Math.min(1, dt * TUNING.accel);
    }
    // avance
    for (const a of A) {
      if (!a.moving) continue;
      a.sx = a.x; a.sz = a.z;
      const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt;
      // en el borde del área se desliza a lo largo de él (sin cambiar de meta a cada paso)
      if (this.area.inside(nx, nz)) { a.x = nx; a.z = nz; }
      else if (this.area.inside(nx, a.z)) { a.x = nx; a.v *= 0.9; }
      else if (this.area.inside(a.x, nz)) { a.z = nz; a.v *= 0.9; }
      else a.v *= 0.5;
    }
    this.solve();
  }

  /** Velocidad al pasear junto a un punto de interés: la del clip de paseo, si lo hay. */
  private browseSpeed(a: Agent) {
    return a.c.has('stroll') ? Math.min(a.cruise, a.c.speedOf('stroll')) : a.cruise * TUNING.browseSpeed;
  }

  /** Restricciones duras: nadie dentro de un obstáculo ni de otra persona (los obstáculos mandan al final). */
  private solve() {
    const A = this.agents;
    for (let it = 0; it < TUNING.solverIters; it++) {
      for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
        const a = A[i], b = A[j];
        if (!a.moving && !b.moving) continue;
        const px = b.x - a.x, pz = b.z - a.z;
        const rr = a.r + b.r;
        if (Math.abs(px) >= rr || Math.abs(pz) >= rr) continue;
        const d = Math.hypot(px, pz) || 1e-6;
        const pen = rr - d;
        if (pen <= 0) continue;
        const ka = a.moving ? (b.moving ? 0.5 : 1) : 0, kb = b.moving ? (a.moving ? 0.5 : 1) : 0;
        a.x -= (px / d) * pen * ka; a.z -= (pz / d) * pen * ka;
        b.x += (px / d) * pen * kb; b.z += (pz / d) * pen * kb;
      }
      for (const a of A) {
        if (!a.moving) continue;
        for (const o of this.obstacles) {
          obstacleDist(o, a.x, a.z, tmp);
          const pen = a.r - tmp.d;
          if (pen > 0) { a.x += tmp.nx * pen; a.z += tmp.nz * pen; }
        }
      }
    }
    // garantía dura: quien sigue metido en algo (encajonado entre dos cosas) o fuera del área deshace su avance
    // de este sub-paso, que era válido; se repite por si al deshacer choca con alguien que sí avanzó
    for (let it = 0; it < 4; it++) {
      let undone = false;
      for (const a of A) {
        if (!a.moving || (a.x === a.sx && a.z === a.sz) || (this.area.inside(a.x, a.z) && !this.overlaps(a))) continue;
        a.x = a.sx; a.z = a.sz; a.v *= 0.5;
        undone = true;
      }
      if (!undone) break;
    }
  }

  /** ¿Se mete en un obstáculo o en otra persona más allá de la tolerancia? */
  private overlaps(a: Agent): boolean {
    const eps = TUNING.rollbackPen;
    for (const o of this.obstacles) if (a.r - obstacleDist(o, a.x, a.z, tmp).d > eps) return true;
    for (const b of this.agents) {
      if (b === a) continue;
      const px = b.x - a.x, pz = b.z - a.z, rr = a.r + b.r - eps;
      if (Math.abs(px) < rr && Math.abs(pz) < rr && px * px + pz * pz < rr * rr) return true;
    }
    return false;
  }

  /** Tras los sub-pasos: atascos, ritmo de la animación y transformaciones. */
  private post(dt: number) {
    for (const a of this.agents) {
      if (!a.moving) continue;
      const mx = a.x - a.px, mz = a.z - a.pz;
      // atascos por ventanas (también pilla a quien se mueve pero en el mismo sitio, p. ej. dos que no se ceden el paso)
      if ((a.chkT -= dt) <= 0) {
        a.chkT = TUNING.stuckWindow;
        if (Math.hypot(a.x - a.chkX, a.z - a.chkZ) < TUNING.stuckDist) a.stuck += TUNING.stuckWindow;
        else { a.stuck = 0; a.stuckN = 0; }
        a.chkX = a.x; a.chkZ = a.z;
        if (a.stuck >= TUNING.stuckTime) {
          a.stuck = 0;
          if (++a.stuckN >= TUNING.stuckRelocate) this.relocate(a);
          else a.goal = this.nextGoal(a);
        }
      }
      // ritmo de los pies = avance real hacia adelante (los empujones de lado no cuentan)
      const fwd = Math.max(0, (mx * Math.sin(a.yaw) + mz * Math.cos(a.yaw)) / dt);
      a.spd += (fwd - a.spd) * (1 - Math.exp(-dt * 10));
      // paseo solo cuando de verdad va despacio (con margen para no alternar): el clip nunca va muy acelerado
      let gait = a.action === 'running' ? 'run' : 'walk';
      if (gait === 'walk' && a.c.has('stroll')) {
        const sv = a.c.speedOf('stroll');
        if (a.gait === 'stroll' ? a.spd < sv * 1.25 : a.browse > 0 && a.spd < sv * 1.1) gait = 'stroll';
      }
      if (gait !== a.gait) { a.gait = gait; a.c.play(gait, { fade: 0.45 }); }
      a.c.setTimeScale(Math.max(0.2, Math.min(1.6, a.spd / a.c.speedOf(gait))));
      this.place(a.c, a.x, a.z, a.yaw);
    }
  }

  /** Último recurso contra atascos: aparece en otro sitio libre (lejos de todos) con una meta nueva. */
  private relocate(a: Agent) {
    const p = this.freeSample(a.r, 120);
    a.stuckN = 0;
    if (!p) { a.goal = this.nextGoal(a); return; }
    a.x = a.px = a.sx = a.chkX = p[0]; a.z = a.pz = a.sz = a.chkZ = p[1];
    a.v = 0; a.turnV = 0; a.spd = 0; a.browse = 0; a.relocated++;
    a.goal = this.nextGoal(a);
    a.yaw = Math.atan2(a.goal[0] - a.x, a.goal[1] - a.z);
    a.dx = Math.sin(a.yaw); a.dz = Math.cos(a.yaw);
  }

  /**
   * Miradas: quien camina voltea un momento hacia alguien que pasa cerca (o hacia el punto de interés junto al
   * que pasea); quien está quieto sigue con la cabeza a un caminante cercano (o a su compañero de conversación).
   * Solo la cabeza y el cuello: la acción no cambia.
   */
  private updateLooks() {
    const A = this.agents, now = this.time;
    for (const a of A) {
      const still = !a.moving;
      if (still && !CAN_LOOK.has(a.action)) { a.c.lookYaw(0); continue; }
      if (a.moving && a.browse > 0 && a.lastPoi >= 0) {
        const p = this.pois[a.lastPoi];
        const rel = wrap(Math.atan2(p.x - a.x, p.z - a.z) - a.yaw);
        a.c.lookYaw(Math.abs(rel) > 1.9 ? 0 : rel * 0.9);
        continue;
      }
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

  /**
   * Comprobación para pruebas: mayor penetración actual entre personas y con obstáculos (metros). Los sentados
   * están, a propósito, dentro de la caja de su banca: no cuentan contra obstáculos.
   */
  maxPenetration(): { agents: number; obstacles: number } {
    let ag = 0, ob = 0;
    const A = this.agents;
    for (let i = 0; i < A.length; i++) {
      for (let j = i + 1; j < A.length; j++) ag = Math.max(ag, A[i].r + A[j].r - Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z));
      if (A[i].action !== 'sitting') for (const o of this.obstacles) ob = Math.max(ob, A[i].r - obstacleDist(o, A[i].x, A[i].z, tmp).d);
    }
    return { agents: Math.max(0, ag), obstacles: Math.max(0, ob) };
  }
}
