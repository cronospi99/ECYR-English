/* The lift on the move. The rules decide, this only acts it out: everything is a function of the
   time of the event, so it is the same at any frame rate and always ends in the pose of its state. */
import { balance, type LiftState } from '../../maps/lift';
import { BODIES, BRAKE, CABIN, CHANNEL as C, CHANNELS, channelsOf, DOOR, FLOOR, LEVELS, pose, still, STRIDE, TANK, WHEEL, type Shown } from './layout';

/* ---------- how it feels (seconds and metres) ---------- */
export const TUNING = {
  /** A ride, doors included, slow enough to watch it: gentle with little difference of weight, lively near the limit of the brake. */
  ride: { slow: 6.8, fast: 6.45 },
  winch: 6.8, runaway: 2.3, flood: 1.5, fuse: 0.9, water: 1.1, door: 0.6, refuse: 0.6, jolt: 0.7, small: 0.45, rewind: 1.2,
  /** Rebound on arrival (m), swing of the cabin (rad) and how much the cable gives per unit of weight (m). */
  rebound: 0.05, swing: 0.008, stretch: 0.008,
  /** How far it runs before the emergency brake bites (0..1 of the way). */
  runs: 0.62,
  /** Share of a ride with each door. */
  doors: 0.11,
  impacts: { perSecond: 12, gap: 0.05 },
  maxFrame: 0.25,
} as const;

export type LiftImpactKind = 'splash' | 'metal' | 'cable' | 'spark' | 'door';
/** The same object is reused in every call: read it, do not keep it. */
export interface LiftImpact { tipo: LiftImpactKind; x: number; y: number; z: number; fuerza: number }
/** Events that leave everything as it was. */
export type LiftEvent = 'runaway' | 'level' | 'too-heavy' | 'too-light' | 'no-lever';
type Scene = 'rest' | 'ride' | 'winch' | 'flood' | 'both' | 'fuse' | 'free' | 'change' | 'rewind' | LiftEvent;
export type Ending = 'done' | 'skipped';
export interface LiftPlay {
  /** Seconds it may last at most; under 0.05 it jumps to the end. */
  duracionMax?: number;
  /** Weight on board (see `weigh` and `balance` in maps/lift.ts). */
  weight?: number;
  /** Difference of weight over the limit of the brake, 0..1: a livelier ride. */
  force?: number;
}
export interface LiftPhysics {
  readonly engine: 'kinematic';
  /** Seconds shown since the start: use it for the water and the light too. */
  readonly time: number;
  readonly busy: boolean;
  readonly paused: boolean;
  update(dt: number): void;
  /** BODIES rows of STRIDE numbers (see BODY). Always the same array. */
  transforms(): Float32Array;
  /** Water, lights, brake, sparks (see LEVEL). Always the same array. */
  levels(): Float32Array;
  /** Something that does not change the state: the brake jumps, equal weights, nobody at the lever... */
  play(event: LiftEvent, options?: LiftPlay): Promise<Ending>;
  /** Plays what leads from the present state to that one and ends exactly in it. */
  playTo(next: Shown, options?: LiftPlay): Promise<Ending>;
  skip(): void;
  applyState(state: Shown, weight?: number): void;
  /** Goes back in time to that state. */
  reverse(seconds: number, state: Shown, options?: Pick<LiftPlay, 'duracionMax'>): Promise<Ending>;
  /** Weight of who is in the cabin: the cable gives a little. */
  setRiders(weight: number): void;
  onImpact(cb: (i: LiftImpact) => void): () => void;
  pause(): void;
  resume(): void;
  dispose(): void;
}
export interface LiftOptions {
  state: Shown;
  /** Ends an event by the clock if nobody calls update(). Default: true. */
  watchdog?: boolean;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (u: number) => { const x = clamp(u, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** A bump that starts and ends at 0, at rest. */
const bump = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2);
/** Vibration that dies out before the end of its stretch. */
const ring = (u: number, turns: number) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * turns * Math.PI * 2) * (1 - u) ** 2 * smooth(u * 12));

/** Which piece of theatre leads from one state to another. */
function sceneOf(a: Shown, b: Shown, moved: boolean): Scene {
  if (a.raftSide !== b.raftSide) return a.raftSide === 1 && !moved ? 'winch' : 'ride';
  if (a.vars.cabin === 'dry' && b.vars.cabin === 'wet') return b.vars.doors === 'bottom' ? 'flood' : 'both';
  if (b.vars.power === 'off' && a.vars.power !== 'off') return 'fuse';
  if (a.vars.cable === 'jammed' && b.vars.cable === 'free') return 'free';
  return 'change';
}

export function createLift(options: LiftOptions): LiftPhysics {
  const out = new Float32Array(BODIES * STRIDE), levels = new Float32Array(LEVELS);
  let state = options.state, riders = 0, sag = 0, clock = 0, frozen = false, dead = false, justBack = false;
  const from = channelsOf(state), to = channelsOf(state), now = channelsOf(state), extra = still();
  let heightWas = 0, held = 1;

  interface Show { scene: Scene; time: number; length: number; speed: number; end: Shown; done: (e: Ending) => void; beats: readonly Beat[]; beat: number; timer?: ReturnType<typeof setTimeout>; unload: boolean }
  interface Beat { at: number; tipo: LiftImpactKind; x: number; y: number | 'cabin'; z: number; fuerza: number }
  let show: Show | null = null;

  /* ---------- impacts ---------- */
  const listeners = new Set<(i: LiftImpact) => void>();
  const impact: LiftImpact = { tipo: 'metal', x: 0, y: 0, z: 0, fuerza: 0 };
  const stamps = new Float64Array(TUNING.impacts.perSecond).fill(-9);
  let stamp = 0;
  function hit(b: Beat) {
    if (!listeners.size || clock - stamps[stamp] < 1) return;
    stamps[stamp] = clock;
    stamp = (stamp + 1) % stamps.length;
    impact.tipo = b.tipo; impact.x = b.x; impact.y = b.y === 'cabin' ? out[1] : b.y; impact.z = b.z; impact.fuerza = b.fuerza;
    for (const cb of listeners) cb(impact);
  }
  const doorAt = (up: boolean) => (up ? FLOOR.deck : FLOOR.lobby) + DOOR.height / 2;
  /** The moments with a sound of their own, in shares of the event. */
  function beatsOf(scene: Scene, a: Shown, b: Shown): Beat[] {
    const up = b.raftSide === 1, D = TUNING.doors, top: Beat = { at: 0, tipo: 'cable', x: WHEEL.x, y: WHEEL.y, z: WHEEL.z, fuerza: 0.4 };
    const floorHit = (at: number, f: number): Beat => ({ at, tipo: 'metal', x: CABIN.x, y: 'cabin', z: CABIN.z, fuerza: f });
    const spark = (at: number, f: number): Beat => ({ at, tipo: 'spark', x: BRAKE.x, y: BRAKE.y, z: BRAKE.z, fuerza: f });
    const wave = (at: number, x: number, y: number, f: number): Beat => ({ at, tipo: 'splash', x, y, z: 0, fuerza: f });
    const door = (at: number, high: boolean, f = 0.45): Beat => ({ at, tipo: 'door', x: 0, y: doorAt(high), z: DOOR.z, fuerza: f });
    switch (scene) {
      case 'ride': return [door(D * 0.9, !up), { ...top, at: D + 0.03 }, floorHit(1 - D - 0.12, 0.6), up ? wave(1 - D - 0.06, TANK.x, 0.2, 0.7) : wave(1 - D - 0.06, TANK.x, FLOOR.deck + 1, 0.3), door(0.97, up)];
      case 'winch': return [...[0.2, 0.32, 0.44, 0.56, 0.68].map((at) => ({ ...top, at, fuerza: 0.25 })), floorHit(0.86, 0.35), door(0.97, false)];
      case 'flood': return [door(0.12, false), wave(0.2, 0, 0.6, 1), wave(0.45, 0.4, 0.5, 0.6)];
      case 'both': return [door(0.1, false), wave(0.18, 0, 3, 1), wave(0.35, 1.5, 1, 0.9), door(0.6, true, 0.8), door(0.64, false, 0.8)];
      case 'fuse': return [spark(0.1, 1), spark(0.24, 0.6), { at: 0.5, tipo: 'metal', x: -5.9, y: 1.45, z: -1.2, fuerza: 0.3 }];
      case 'free': return [{ ...top, at: 0.15, fuerza: 0.8 }, floorHit(0.3, 0.5)];
      case 'runaway': return [{ ...top, at: 0.06, fuerza: 0.7 }, spark(0.33, 1), floorHit(0.36, 0.9), spark(0.42, 0.7), spark(0.52, 0.4), floorHit(0.92, 0.35)];
      case 'level': return [{ ...top, at: 0.2, fuerza: 0.2 }];
      case 'too-heavy': case 'too-light': return [floorHit(0.25, 0.3)];
      case 'no-lever': return [{ at: 0.3, tipo: 'metal', x: -2.25, y: 1, z: 1.9, fuerza: 0.25 }];
      case 'change': {
        const list: Beat[] = [];
        if (a.vars.doors !== b.vars.doors) list.push(door(0.85, a.vars.doors === 'top'));
        if (a.vars.tank !== b.vars.tank) list.push(wave(0.15, TANK.x, FLOOR.deck + 1, 0.4));
        if (a.vars.lobby !== b.vars.lobby) list.push(wave(0.2, 5.1, 0.4, 0.5));
        if (a.vars.cabin !== b.vars.cabin) list.push(wave(0.3, 0, 0.3, 0.4));
        if (a.vars.brake !== b.vars.brake) list.push({ at: 0.6, tipo: 'metal', x: BRAKE.x, y: BRAKE.y, z: BRAKE.z, fuerza: 0.5 });
        if (a.vars.power !== b.vars.power) list.push({ at: 0.2, tipo: 'metal', x: -5.9, y: 1.45, z: -1.2, fuerza: 0.45 });
        return list.sort((p, q) => p.at - q.at);
      }
      default: return [];
    }
  }

  /* ---------- the picture at a moment ---------- */
  function draw() {
    Object.assign(extra, REST);
    held = 1;
    if (show) act(show.scene, clamp(show.time / show.length, 0, 1));
    else now.set(to);
    const y = now[C.lift] + extra.bounce / FLOOR.deck;
    pose(now, extra, sag * held, out, levels);
    return y;
  }
  const mixed = (k: number, e: number) => { now[k] = from[k] + (to[k] - from[k]) * e; };
  function act(scene: Scene, p: number) {
    const all = smooth(p);
    for (let k = 0; k < CHANNELS; k++) mixed(k, all);
    const D = TUNING.doors;
    if (scene === 'ride' || scene === 'winch') {
      // One door closes, the cabin goes, it rebounds a little and the other door opens.
      const up = to[C.lift] > from[C.lift], go = clamp((p - D) / (1 - 2 * D - 0.1), 0, 1);
      const e = scene === 'winch' ? smooth(go) + Math.sin(go * Math.PI * 10) * bump(go) * 0.006 : smooth(go);
      mixed(C.lift, e);
      mixed(up ? C.lower : C.upper, smooth(p / D));
      mixed(up ? C.upper : C.lower, smooth((p - 1 + D) / D));
      const after = clamp((p - 1 + D + 0.1) / (D + 0.1), 0, 1), R = TUNING.rebound * (scene === 'winch' ? 0.3 : 1);
      extra.bounce = (up ? -1 : 1) * R * Math.sin(after * Math.PI * 2) * (1 - after) ** 2 * smooth(after * 2);
      extra.sway = TUNING.swing * ring(clamp((p - D * 0.5) / (1 - D * 0.5), 0, 1), 3);
      extra.lever = bump(clamp(p / 0.5, 0, 1));
      // The lock of the floor takes the weight as the door opens: it ends exactly level with the floor.
      held = 1 - smooth((p - 1 + D) / D);
      // Up: the tank arrives below and empties into the lobby. Down: it is filled again above.
      const water = (p - (up ? 0.72 : 0.6)) / (up ? 0.28 : 0.4);
      mixed(C.tank, smooth(water)); mixed(C.lobby, smooth(water));
      if (up) extra.spill = bump(water); else extra.fill = bump(water) * 0.7;
    } else if (scene === 'flood') {
      mixed(C.lower, smooth(p / 0.3));
      mixed(C.cabin, smooth((p - 0.15) / 0.6));
      extra.sway = 0.02 * ring(clamp((p - 0.15) / 0.85, 0, 1), 3);
      extra.bounce = -0.03 * bump((p - 0.15) / 0.5);
    } else if (scene === 'both') {
      // The sea rushes through the shaft; the safety lock slams both doors.
      now[C.lower] = bump(p / 0.64) * 0.8;
      mixed(C.upper, smooth((p - 0.42) / 0.2));
      mixed(C.lobby, smooth((p - 0.12) / 0.5));
      mixed(C.cabin, smooth((p - 0.15) / 0.5));
      extra.sway = 0.03 * ring(clamp((p - 0.12) / 0.88, 0, 1), 4);
      extra.spill = bump(p / 0.7);
    } else if (scene === 'fuse') {
      // Two soft dips, not a strobe: safe for eyes that cannot stand flashes.
      const flicker = p < 0.5 ? (1 - smooth(p * 2)) * (0.7 + 0.3 * Math.cos(p * 25)) : 0;
      for (const k of [C.pump, C.brake, C.light]) now[k] = Math.max(from[k] * flicker, bump(p / 0.24));
      extra.sparks = bump(p / 0.5);
    } else if (scene === 'free') {
      mixed(C.jam, smooth((p - 0.1) / 0.3));
      extra.bounce = 0.05 * ring(clamp((p - 0.15) / 0.85, 0, 1), 2);
      extra.sway = 0.02 * ring(clamp((p - 0.1) / 0.9, 0, 1), 2);
    } else if (scene === 'runaway') {
      // It bolts, the emergency brake bites with sparks, and it comes back slowly.
      const way = from[C.lift] > 0.5 ? -1 : 1, out1 = clamp(p / 0.36, 0, 1), back = smooth((p - 0.5) / 0.42);
      const far = TUNING.runs * FLOOR.deck * (1.5 * out1 * out1 - 0.5 * out1 ** 3);
      extra.bounce = way * (far * (1 - back) + 0.09 * ring(clamp((p - 0.36) / 0.3, 0, 1), 4));
      const door = from[C.lift] > 0.5 ? C.upper : C.lower;
      now[door] = from[door] * (1 - smooth(p / 0.1) + smooth((p - 0.9) / 0.1));
      extra.sparks = p < 0.31 ? 0 : bump((p - 0.31) / 0.36);
      extra.sway = 0.02 * ring(clamp((p - 0.3) / 0.7, 0, 1), 4);
      extra.lever = bump(p / 0.5);
    } else if (scene === 'level') {
      extra.bounce = 0.02 * ring(p, 3);
      extra.lever = bump(p / 0.8);
    } else if (scene === 'too-heavy' || scene === 'too-light') {
      // The pull is not enough: the cable strains and nothing leaves the floor.
      extra.bounce = (scene === 'too-heavy' ? -0.03 : 0.03) * bump(p / 0.7);
      extra.sway = 0.004 * ring(p, 3);
      extra.lever = bump(p / 0.8);
    } else if (scene === 'no-lever') {
      extra.lever = 0.25 * bump(p / 0.5);
    } else if (scene === 'change') {
      if (to[C.tank] > from[C.tank]) extra.fill = bump(p);
      if (to[C.tank] < from[C.tank]) extra.spill = bump(p);
      if (to[C.grip] !== from[C.grip]) extra.sway = 0.002 * ring(p, 3);
    }
  }
  const REST = still();

  /* ---------- events ---------- */
  const lasts = (scene: Scene, a: Shown, b: Shown, force: number): number => {
    const T = TUNING;
    if (scene === 'ride') return T.ride.slow + (T.ride.fast - T.ride.slow) * clamp(force, 0, 1);
    if (scene === 'winch' || scene === 'runaway' || scene === 'fuse' || scene === 'flood') return T[scene];
    if (scene === 'both') return T.flood;
    if (scene === 'free') return T.jolt;
    if (scene === 'rewind') return T.rewind;
    if (scene !== 'change') return T.refuse;
    return a.vars.tank !== b.vars.tank || a.vars.lobby !== b.vars.lobby || a.vars.cabin !== b.vars.cabin ? T.water : a.vars.doors !== b.vars.doors ? T.door : T.small;
  };
  function settle(s: Shown) {
    state = s;
    channelsOf(s, to); from.set(to); now.set(to);
    sag = riders * TUNING.stretch;
    heightWas = draw();
  }
  function close(how: Ending) {
    const s = show!;
    show = null;
    clearTimeout(s.timer);
    if (s.unload) { riders = 0; sag = 0; }
    state = s.end;
    channelsOf(state, to); from.set(to);
    s.done(how);
  }
  function watch(s: Show) {
    clearTimeout(s.timer);
    if (options.watchdog === false) return;
    // a slow computer takes longer than that and is not stopped: only when nothing has moved since the last look
    let seen = -1;
    const look = () => { if (show !== s || frozen) return; if (clock === seen) { api.skip(); return; } seen = clock; s.timer = setTimeout(look, 1500); };
    s.timer = setTimeout(look, (s.length / s.speed) * 1000);
  }
  function start(scene: Scene, end: Shown, o: LiftPlay): Promise<Ending> {
    if (dead) return Promise.resolve('skipped');
    if (show) api.skip();
    if (o.weight !== undefined) riders = o.weight;
    const length = lasts(scene, state, end, o.force ?? 0.4), wanted = Math.min(length, o.duracionMax ?? length);
    return new Promise((done) => {
      from.set(now);
      channelsOf(end, to);
      show = { scene, time: 0, length, speed: length / Math.max(0.001, wanted), end, done, beats: beatsOf(scene, state, end), beat: 0, unload: scene === 'ride' };
      if (wanted < 0.05) api.skip(); else watch(show);
    });
  }

  const api: LiftPhysics = {
    engine: 'kinematic',
    get time() { return clock; },
    get busy() { return !!show; },
    get paused() { return frozen; },
    update(dt) {
      if (frozen || dead || !(dt > 0)) return;
      const step = Math.min(dt, justBack ? 1 / 60 : TUNING.maxFrame);
      justBack = false;
      clock += step;
      sag += (riders * TUNING.stretch - sag) * (1 - Math.exp(-step * 9));
      const s = show;
      if (s) s.time = Math.min(s.length, s.time + step * s.speed);
      const y = draw();
      levels[LEVELS - 1] = ((y - heightWas) * FLOOR.deck) / step;
      heightWas = y;
      if (!s) return;
      const p = s.time / s.length;
      while (s.beat < s.beats.length && s.beats[s.beat].at <= p) hit(s.beats[s.beat++]);
      if (p >= 1 && show === s) close('done');
    },
    transforms: () => out,
    levels: () => levels,
    play: (event, o = {}) => start(event, state, o),
    playTo(next, o = {}) {
      if (show) api.skip();
      return start(sceneOf(state, next, o.weight !== undefined && o.weight > 0), next, o);
    },
    skip() {
      if (!show) return;
      const end = show.end;
      close('skipped');
      settle(end);
    },
    applyState(s, weight) {
      if (weight !== undefined) riders = weight;
      if (show) close('skipped');
      settle(s);
    },
    reverse: (_, s, o = {}) => { riders = 0; return start('rewind', s, o); },
    setRiders(weight) { riders = weight; },
    onImpact(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
    pause() { frozen = true; if (show) clearTimeout(show.timer); },
    resume() {
      if (!frozen) return;
      frozen = false;
      justBack = true;
      if (show) watch(show);
    },
    dispose() {
      if (dead) return;
      if (show) close('skipped');
      dead = true;
      listeners.clear();
    },
  };
  settle(state);
  return api;
}

/** Options for playTo() of a trip: how heavy the load is and how lively the ride. */
export function rideOf(s: LiftState, load: Parameters<typeof balance>[1], def: Parameters<typeof balance>[2]): Required<Pick<LiftPlay, 'weight' | 'force'>> {
  const b = balance(s, load, def);
  return { weight: b.cabin, force: clamp(b.pull / b.limit, 0, 1) };
}
