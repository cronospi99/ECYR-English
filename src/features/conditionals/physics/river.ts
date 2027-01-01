/* The physical river. The rules decide and this only acts it out: every event ends in
   the resting pose of its state (layout.ts), with Jolt or without it, skipped or not. */
import { kinematicEngine, type Engine, type Run } from './engine';
import {
  BODIES, BODY, clamp, mix, NET_FACE, NODES, PLANKS, physOf, plankX, RAFT_SIZE, RAFT_X, raftPose, raftSpot, restPose, samePhys, SEATS,
  setTurn, smooth, STRIDE, yawOf, type Drift, type HeightAt, type Phys, type Rider,
} from './layout';
import type { State } from '../rules';
import { DURATION, STEP, TUNING, type EventName } from './tuning';
import { strokesAt, VOYAGE, wayAt } from './voyage';

export type RiverState = Pick<State, 'vars' | 'raftSide'>;
export type ImpactKind = 'splash' | 'wood' | 'rope' | 'net' | 'dock';
/** The same object is reused in every call: read it, do not keep it. */
export interface Impact { tipo: ImpactKind; x: number; y: number; z: number; fuerza: number }

export interface PlayOptions {
  /** Seconds it may last at most; under 0.05 it jumps to the end. */
  duracionMax?: number;
  /** planksDrift / bridgeFalls: where the planks are going (default: by the current). */
  to?: Drift;
  /** cross: +1 to the far bank, -1 back. Default: to the other one. */
  dir?: 1 | -1;
  riders?: number | readonly Rider[];
  guided?: boolean;
  /** reinforce: the rope ties the planks to the raft (hard level). */
  lash?: boolean;
  /** bridgeFalls: x of whoever steps on it. */
  x?: number;
}
export type Cue = EventName | ({ event: EventName } & PlayOptions);
export type Ending = 'done' | 'skipped';

export interface RiverPhysics {
  readonly engine: 'jolt' | 'kinematic';
  /** Water time of the frame on screen: draw the waves with exactly this. */
  readonly time: number;
  readonly busy: boolean;
  readonly paused: boolean;
  /** Net: x where it is hit and how deep it bulges (m). Reused array. */
  readonly net: Float32Array;
  /** Strokes rowed on the crossing that is being shown (a whole number = the blades are about to go in); -1 = nobody rows. */
  readonly stroke: number;
  /** Advances to the next frame (seconds since the last one). */
  update(dt: number): void;
  /** BODIES rows of STRIDE numbers (see BODY), already interpolated. Always the same array. */
  transforms(): Float32Array;
  play(event: EventName | readonly Cue[], options?: PlayOptions): Promise<Ending>;
  /** Plays whatever leads from the present state to that one and ends exactly in it. */
  playTo(next: RiverState, options?: PlayOptions): Promise<Ending>;
  /** Jumps to the end of what is playing. */
  skip(): void;
  /** Puts everything in its place at once (load, undo). Does nothing if it is already there. */
  applyState(state: RiverState, riders?: number | readonly Rider[]): void;
  /** Shows the last events backwards and ends in `state`. */
  reverse(seconds: number, state: RiverState, options?: Pick<PlayOptions, 'duracionMax'>): Promise<Ending>;
  setRiders(riders: number | readonly Rider[]): void;
  onImpact(cb: (i: Impact) => void): () => void;
  pause(): void;
  resume(): void;
  dispose(): void;
}
export interface RiverOptions {
  heightAt: HeightAt;
  /** 1 = strong, 0 = slow; only until the first applyState. */
  flow?: number;
  state?: RiverState;
  seed?: number;
  startTime?: number;
  /** Ends an event by the clock if nobody calls update() (lost context, hidden tab). Default: true. */
  watchdog?: boolean;
}

const START: Phys = { bridge: 'hanging', rope: 'bridge', planks: 'bridge', drift: 'net', raft: 'shore', side: 0 };
const ridersOf = (r: number | readonly Rider[]): readonly Rider[] => (typeof r === 'number' ? SEATS[clamp(Math.round(r), 0, 3)] : r.slice(0, 3));
/** Nobody watches an empty raft: it goes over quickly. */
const lengthOf = (c: { event: EventName; o: PlayOptions }) => (c.event === 'cross' && c.o.riders !== undefined && !ridersOf(c.o.riders).length ? VOYAGE.empty : DURATION[c.event]);
const RECORD_EVERY = 2, RECORD_FRAMES = 240;

/** The events that lead from one state to another, in order. */
export function eventsBetween(a: Phys, b: Phys, o: PlayOptions = {}): Cue[] {
  const list: Cue[] = [];
  const drift: Drift = b.planks === 'net' ? 'net' : b.planks === 'near' ? 'near' : 'none';
  if (a.bridge === 'hanging' && b.bridge === 'fallen') {
    if (a.rope === 'bridge' && b.rope === 'hand') list.push('untieRope');
    list.push({ event: 'bridgeFalls', to: drift, x: o.x });
    if (a.planks === 'bridge' && drift !== 'none') list.push({ event: 'planksDrift', to: drift });
  }
  if (a.rope === 'water' && b.rope === 'hand') list.push('recoverRope');
  if ((a.planks === 'net' || a.planks === 'near') && b.planks === 'hand') list.push('collectPlanks');
  if (a.planks === 'hand' && b.planks === 'raft') list.push({ event: 'reinforce', lash: b.rope === 'raft' });
  if (a.planks === 'raft' && b.planks === 'hand') list.push('untieRaft');
  if (a.rope === 'hand' && b.rope === 'guide') list.push('tieRope');
  if (a.raft === 'shore' && b.raft === 'net') list.push('launchRaft', 'raftSwept');
  else if (a.rope === 'guide' && b.rope === 'hand') list.push('untieGuide');
  if (a.raft === 'net' && b.raft === 'shore') list.push('fetchRaft');
  if (a.side !== b.side) list.push({ event: 'cross', dir: b.side ? 1 : -1, riders: o.riders, guided: o.guided ?? b.rope === 'guide' });
  return list;
}

export function createRiver(options: RiverOptions, engine: Engine = kinematicEngine()): RiverPhysics {
  const { heightAt } = options;
  let phys: Phys = options.state ? physOf(options.state) : { ...START, drift: (options.flow ?? 1) > 0.5 ? 'net' : 'near' };
  let riders: readonly Rider[] = [];
  let clock = options.startTime ?? 0, spare = 0, frozen = false, dead = false, justBack = false;
  let seed = (options.seed ?? 1) >>> 0;

  const N = BODIES * STRIDE;
  const now = new Float32Array(N), was = new Float32Array(N), shown = new Float32Array(N), goal = new Float32Array(N), kept = new Float32Array(N);
  const spot = new Float64Array(3), aim = new Float64Array(6), rail = new Float64Array(3), railWas = new Float64Array(3);
  const net = new Float32Array(2);
  const rawRaft = engine.raw.subarray(0, STRIDE), nowRaft = now.subarray(0, STRIDE), old = new Float32Array(STRIDE);

  /* ---------- what is playing ---------- */
  interface Show { cues: { event: EventName; o: PlayOptions }[]; done: (e: Ending) => void; speed: number; debt: number; last: Phys | null; unload: boolean; timer?: ReturnType<typeof setTimeout>; endsAt: number }
  interface Rewind { from: number; frames: number; time: number; length: number; to: Phys }
  let show: Show | null = null, run: Run | null = null, rewind: Rewind | null = null;

  /* ---------- impacts ---------- */
  const listeners = new Set<(i: Impact) => void>();
  const impact: Impact = { tipo: 'splash', x: 0, y: 0, z: 0, fuerza: 0 };
  const stamps = new Float64Array(TUNING.impacts.perSecond).fill(-9);
  const lastOf: Record<ImpactKind, number> = { splash: -9, wood: -9, rope: -9, net: -9, dock: -9 };
  let stamp = 0, beat = 0; // `beat` = seconds shown, also when an event is hurried
  function hit(tipo: ImpactKind, x: number, y: number, z: number, fuerza: number) {
    if (!listeners.size || fuerza < 0.04 || beat - lastOf[tipo] < TUNING.impacts.gap) return;
    // The last three places of each second are kept for the strong ones.
    if (beat - stamps[fuerza < 0.5 ? (stamp + 3) % stamps.length : stamp] < 1) return;
    stamps[stamp] = beat;
    stamp = (stamp + 1) % stamps.length;
    lastOf[tipo] = beat;
    impact.tipo = tipo; impact.x = x; impact.y = y; impact.z = z; impact.fuerza = Math.min(1, fuerza);
    for (const cb of listeners) cb(impact);
  }

  /* ---------- recording, for the trip back in time ---------- */
  let tape: Float32Array | null = null, taped = 0, tick = 0;
  function record() {
    if (tick++ % RECORD_EVERY) return;
    tape ??= new Float32Array(N * RECORD_FRAMES);
    tape.set(now, (taped % RECORD_FRAMES) * N);
    taped++;
  }

  /* ---------- scripted paths ---------- */
  /** Where the raft should be at p. */
  function raftRail(r: Run, p: number, out: Float64Array) {
    const s = r.start, x0 = s[0], z0 = s[2], yaw0 = yawOf(s, 0);
    raftSpot(r.to, clock, spot);
    if (r.name === 'cross') {
      const u = wayAt(p), bow = Math.sin(Math.PI * u); // with the way, not the clock: no drifting aside before it moves
      out[0] = x0 + (spot[0] - x0) * u;
      out[1] = z0 + (spot[1] - z0) * u + bow * bow * (r.guided ? 0.14 : 0.75);
      out[2] = yaw0 + (spot[2] - yaw0) * u + (r.guided ? 0.015 : 0.05) * Math.sin(2 * Math.PI * strokesAt(p)) * bow;
    } else if (r.name === 'launchRaft') {
      const u = r.raftGoesOn ? p * p : Math.sin(Math.PI * smooth(p)) ** 2;
      out[0] = x0 + (r.raftGoesOn ? 0.9 : 0.55) * u;
      out[1] = z0 + (r.raftGoesOn ? 0.35 : 0) * u;
      out[2] = yaw0 - 0.12 * u;
    } else if (r.name === 'raftSwept') {
      // With planks already in the net it keeps to its own side.
      const wild = r.to.planks === 'net' ? 0.4 : 1;
      const u = clamp(p / 0.66, 0, 1), e = u * u * (1.6 - 0.6 * u), after = Math.max(0, p - 0.66) * r.length;
      out[0] = x0 + (spot[0] - x0) * smooth(p / 0.8) + wild * 1.3 * Math.sin(Math.PI * clamp(p / 0.8, 0, 1)) ** 2;
      out[1] = z0 + (spot[1] - z0) * e + (u < 1 ? 0 : 0.35 * Math.exp(-4 * after) * Math.sin(9 * after));
      out[2] = yaw0 + (spot[2] - yaw0) * smooth(p / 0.85) + wild * 0.55 * Math.sin(Math.PI * clamp(p / 0.85, 0, 1)) ** 2;
    } else {
      const u = smooth(p);
      for (let k = 0; k < 3; k++) out[k] = (k === 0 ? x0 : k === 1 ? z0 : yaw0) * (1 - u) + spot[k] * u;
    }
  }
  const movesRaft = (r: Run) => r.name === 'cross' || r.name === 'launchRaft' || r.name === 'raftSwept' || r.name === 'fetchRaft';

  /** From where it was to its goal in an arc; `delay` and `lift` make a group look handled one by one. */
  function carry(i: number, r: Run, delay: number, lift: number) {
    const o = i * STRIDE, u = clamp((r.p - delay) / (1 - delay), 0, 1), e = smooth(u);
    mix(now, o, r.start, o, goal, o, e);
    now[o + 1] += lift * 4 * e * (1 - e);
    now[o + 7] = Math.max(r.start[o + 7], goal[o + 7]);
    return u;
  }
  /** Fallback fall of a plank: drops, touches the water and drifts. */
  function drop(i: number, k: number, r: Run) {
    const o = i * STRIDE, fall = Math.max(0, r.time - r.loose[k]), d = Math.min(0.9, r.loose[k] / r.length), e = smooth((r.p - d) / (1 - d));
    mix(now, o, r.start, o, goal, o, e);
    // Sideways first and downstream later: around the raft, not through it.
    now[o] = r.start[o] + (goal[o] - r.start[o]) * smooth((r.p - d) / (0.6 * (1 - d)));
    now[o + 2] = r.start[o + 2] + (goal[o + 2] - r.start[o + 2]) * e * e;
    const y = r.start[o + 1] - 0.5 * TUNING.gravity * fall * fall, water = heightAt(now[o], now[o + 2], clock) + TUNING.plank.freeboard;
    now[o + 1] = fall <= 0 ? r.start[o + 1] + 0.05 * Math.sin(r.time * 40 + k) * smooth(r.time * 4) : Math.max(y, goal[o + 1] < -1 ? goal[o + 1] * e : water);
    now[o + 7] = 1;
  }

  /* ---------- one fixed step ---------- */
  const landed = new Uint8Array(PLANKS), speedY = new Float32Array(PLANKS), speedH = new Float32Array(PLANKS);
  let deep = 0, struck = false;

  function pose(dt: number) {
    const r = run;
    /* raft */
    if (r && movesRaft(r)) {
      raftRail(r, r.p, rail);
      for (let k = 0; k < 3; k++) { aim[k] = rail[k]; aim[3 + k] = clamp((rail[k] - railWas[k]) / dt, -16, 16); railWas[k] = rail[k]; }
    } else {
      raftSpot(phys, clock, spot);
      for (let k = 0; k < 3; k++) { aim[k] = spot[k]; aim[3 + k] = 0; }
    }
    engine.step(dt, clock, aim, riders, r, goal);
    if (engine.kind === 'jolt') {
      now.set(rawRaft);
      if (r && movesRaft(r) && !r.raftGoesOn) {
        raftSpot(r.to, clock, spot);
        const e = smooth((r.p - 0.7) / 0.3);
        if (e > 0) turnRaft((spot[0] - now[0]) * e, (spot[1] - now[2]) * e, (spot[2] - yawOf(now, 0)) * e);
      }
    } else {
      // Height and tilt catch up in a few steps, so that nobody gets on with a jump.
      old.set(nowRaft);
      raftPose(now, aim, riders, clock, heightAt);
      old[0] = now[0]; old[2] = now[2];
      mix(now, 0, old, 0, now, 0, 0.3);
    }
    /* everything else, from the goal */
    goal.set(nowRaft);
    restPose(goal, r ? r.to : phys, clock, heightAt);
    if (!r) { now.set(goal); return; }
    const { from, to, name, p } = r;
    const deck = from.bridge !== to.bridge, slump = from.rope !== to.rope && from.bridge === 'hanging';
    for (let k = 0; k < PLANKS; k++) {
      const i = BODY.plank + k, o = i * STRIDE, j = BODY.deck + k;
      if (engine.sim[i]) land(i, r.planksGoOn ? 0 : smooth((p - 0.55) / 0.45), 1);
      else if (from.planks === to.planks) {
        if (slump && to.planks === 'bridge') carry(i, r, 0.2, 0); else copy(i);
      } else if (to.planks === 'spilled') drop(i, k, r);
      else {
        const pile = to.planks === 'hand' || to.planks === 'raft';
        const order = to.planks === 'hand' && from.planks === 'raft' ? PLANKS - 1 - k : k;
        const u = carry(i, r, pile ? (order / PLANKS) * 0.3 : 0, pile ? 1.1 : 0);
        // Without Jolt it still rides on the water all the way.
        if (!pile && to.planks !== 'none') now[o + 1] = heightAt(now[o], now[o + 2], clock) + goal[o + 1] - heightAt(goal[o], goal[o + 2], clock);
        if (pile && u > 0.86 && !landed[k]) { landed[k] = 1; hit('wood', goal[o], goal[o + 1], goal[o + 2], 0.35); }
      }
      if (engine.sim[j]) land(j, smooth((p - 0.55) / 0.45), 1);
      else if (deck && from.planks !== 'bridge') drop(j, k, r);
      else if (slump) carry(j, r, 0.2, 0);
      else copy(j);
    }
    copy(BODY.ring); copy(BODY.cleat);
    if (from.rope !== to.rope && to.rope === 'guide') now[BODY.ring * STRIDE + 7] = now[BODY.cleat * STRIDE + 7] = p > 0.7 ? 1 : 0;
    for (let n = 0; n < NODES; n++) {
      const i = BODY.rope + n, j = BODY.spare + n, u = n / (NODES - 1);
      if (engine.sim[i]) {
        // Pulled in: the near points arrive first. Thrown or falling: all together.
        const b = to.rope === 'hand' ? 0.12 + 0.13 * u : to.rope === 'water' ? 0.4 : 0.62;
        land(i, smooth((p - b) / (1 - b)), 1);
      } else if (from.rope !== to.rope) carry(i, r, 0.15 * u, to.rope === 'water' ? 0 : 0.5);
      else copy(i);
      if (engine.sim[j]) land(j, smooth((p - 0.55) / 0.45), 1);
      else if (deck) carry(j, r, 0.1, 0);
      else copy(j);
    }
    notice(r, dt, name);
  }
  function copy(i: number) { const o = i * STRIDE; for (let k = 0; k < STRIDE; k++) now[o + k] = goal[o + k]; }
  /** Simulated pose that melts into its resting pose. Both ends have zero slope: no tug. */
  function land(i: number, e: number, visible: number) {
    const o = i * STRIDE;
    mix(now, o, engine.raw, o, goal, o, e);
    now[o + 7] = visible;
  }
  const spin = new Float32Array(7);
  /** Moves and yaws the raft on screen without touching its height or tilt. */
  function turnRaft(dx: number, dz: number, yaw: number) {
    now[0] += dx; now[2] += dz;
    setTurn(spin, 0, yaw, 0, 0);
    const sy = spin[4], sw = spin[6], x = now[3], y = now[4], z = now[5], w = now[6];
    now[3] = sw * x + sy * z; now[4] = sw * y + sy * w; now[5] = sw * z - sy * x; now[6] = sw * w - sy * y;
  }

  /** Looks for things worth a sound, a splash or a buzz. Works the same with both engines. */
  function notice(r: Run, dt: number, name: EventName) {
    if (name === 'bridgeFalls' || name === 'planksDrift') {
      const first = r.from.planks === 'bridge' || name === 'planksDrift' ? BODY.plank : BODY.deck;
      for (let k = 0; k < PLANKS; k++) {
        const o = (first + k) * STRIDE, x = now[o], y = now[o + 1], z = now[o + 2];
        const vy = (y - kept[o + 1]) / dt, vh = Math.hypot(x - kept[o], z - kept[o + 2]) / dt;
        const h = heightAt(x, z, clock);
        if (vy < -0.8 && y < h + 0.1 && kept[o + 1] >= h + 0.1) hit('splash', x, h, z, -vy / 4.5);
        else if (speedH[k] - vh > 0.9 && z > NET_FACE - 2.6) hit('net', x, y, z, (speedH[k] - vh) / 3);
        else if (vy - speedY[k] > 1.4 && y > h + 0.12) hit('wood', x, y, z, (vy - speedY[k]) / 5);
        if (!struck && r.to.planks === 'net' && z > NET_FACE - 1.15) { struck = true; hit('net', x, y, NET_FACE, 0.75); }
        speedY[k] = vy; speedH[k] = vh;
      }
      if (name === 'bridgeFalls') {
        if (r.time - dt < 0.28 && r.time >= 0.28) hit('rope', plankX(r.breakAt), 1, -8, 1);
        for (let k = 0; k < PLANKS; k++) if (r.time - dt < r.loose[k] && r.time >= r.loose[k]) hit('wood', now[(first + k) * STRIDE], now[(first + k) * STRIDE + 1], -8, 0.5);
      }
    }
    if (movesRaft(r)) {
      const front = now[2] + RAFT_SIZE[2] / 2;
      if (name === 'raftSwept' && !struck && front > NET_FACE) { struck = true; hit('net', now[0], 0.1, NET_FACE, 1); hit('splash', now[0], 0, front, 0.9); }
      if (name === 'raftSwept' && r.time < dt * 1.5) hit('splash', now[0], 0, now[2], 0.6);
      if (name === 'launchRaft' && r.time < dt * 1.5) hit('dock', -5.4, 0.1, 0, 0.45);
      if (name === 'cross') {
        const side = Math.sign(now[0] - r.start[0]) || 1;
        if (!struck && wayAt(r.p) > 0.985) { struck = true; hit('dock', side * (RAFT_X + 1.5), 0.1, 0, 0.35); }
        // the blades go in on the right-hand side of the rowers; the guide rope creaks at the end of each pull
        if (riders.length) for (const [at, kind] of [[0.08, 'splash'], [0.5, 'rope']] as const) {
          const a = strokesAt((r.time - dt) / r.length) - at, b = strokesAt(r.p) - at;
          if (Math.floor(b) !== Math.floor(a) && b >= 0 && b < VOYAGE.strokes - 0.5 && (kind === 'splash' || r.guided)) hit(kind, now[0] + (kind === 'rope' ? 0 : side * 0.5), kind === 'rope' ? 1.5 : 0, kind === 'rope' ? -1.95 : side * 2.05, kind === 'rope' ? 0.2 : 0.3);
        }
      }
    }
    if (r.from.rope !== r.to.rope && r.time - dt < r.length * 0.64 && r.time >= r.length * 0.64 && name !== 'bridgeFalls') {
      const o = (BODY.rope + (NODES >> 1)) * STRIDE;
      hit('rope', now[o], now[o + 1], now[o + 2], r.to.rope === 'guide' ? 0.8 : 0.35);
    }
  }
  /** How far the net gives at each moment. */
  function pressNet() {
    let most = 0, where = net[0];
    const s = run ? run.to : phys, d = now[2] + RAFT_SIZE[2] / 2 - NET_FACE;
    if (d > 0 && s.raft === 'net') { most = d; where = now[0]; }
    if (s.planks === 'net') for (let k = 0; k < PLANKS; k++) {
      const o = (BODY.plank + k) * STRIDE, q = now[o + 2] + 0.95 - NET_FACE;
      if (q > most) { most = q; where = now[o]; }
    }
    deep += (Math.min(0.7, most) - deep) * 0.35;
    net[0] = where; net[1] = deep;
  }

  /* ---------- events ---------- */
  function after(s: Phys, event: EventName, o: PlayOptions): Phys {
    const n = { ...s };
    if (event === 'bridgeFalls') {
      n.bridge = 'fallen';
      n.drift = o.to && o.to !== 'none' ? o.to : s.drift;
      if (s.planks === 'bridge') n.planks = o.to === 'none' ? 'none' : 'spilled';
      if (s.rope === 'bridge') n.rope = 'water';
    } else if (event === 'planksDrift') { n.planks = o.to === 'none' ? 'none' : (o.to ?? (s.drift === 'net' ? 'net' : 'near')); if (o.to) n.drift = o.to; }
    else if (event === 'untieRope' || event === 'untieGuide' || event === 'recoverRope') n.rope = 'hand';
    else if (event === 'tieRope') n.rope = 'guide';
    else if (event === 'collectPlanks') n.planks = 'hand';
    else if (event === 'reinforce') { n.planks = 'raft'; if (o.lash) n.rope = 'raft'; }
    else if (event === 'untieRaft') { n.planks = 'hand'; if (s.rope === 'raft') n.rope = 'hand'; }
    else if (event === 'raftSwept') { n.raft = 'net'; if (s.rope === 'guide') n.rope = 'hand'; }
    else if (event === 'fetchRaft') n.raft = 'shore';
    else if (event === 'cross') n.side = o.dir ? (o.dir > 0 ? 1 : 0) : s.side ? 0 : 1;
    return n;
  }
  function random() {
    let s = (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function nextCue() {
    const s = show!;
    const cue = s.cues.shift()!;
    const o = cue.o, next = s.cues[0]?.event;
    if (o.riders !== undefined) riders = ridersOf(o.riders);
    const rnd = random();
    const breakAt = o.x !== undefined ? clamp(Math.round(o.x / 0.845 + (PLANKS - 1) / 2), 1, PLANKS - 2) : 3 + Math.floor(rnd() * 7);
    const length = lengthOf(cue);
    run = {
      name: cue.event, from: phys, to: after(phys, cue.event, o), length, time: 0, p: 0,
      planksGoOn: cue.event === 'bridgeFalls' && next === 'planksDrift' && phys.planks === 'bridge',
      raftGoesOn: cue.event === 'launchRaft' && next === 'raftSwept',
      guided: o.guided ?? phys.rope === 'guide',
      start: now.slice(), rnd, breakAt, loose: Float32Array.from({ length: PLANKS }, (_, k) => 0.3 + Math.abs(k - breakAt) * 0.055 + rnd() * 0.06),
    };
    landed.fill(0); speedY.fill(0); speedH.fill(0);
    struck = false;
    kept.set(now);
    raftRail(run, 0, railWas);
    goal.set(nowRaft);
    restPose(goal, run.to, clock, heightAt);
    engine.begin(run, now);
  }
  function endRun() {
    const r = run!;
    // Exactly in place, whatever the simulation did.
    phys = r.to;
    if (!r.planksGoOn) { goal.set(nowRaft); restPose(goal, phys, clock, heightAt); now.set(goal); }
    engine.end(r, now);
    run = null;
  }
  function closeShow(how: Ending) {
    const s = show!;
    show = null;
    clearTimeout(s.timer);
    if (s.unload) riders = [];
    s.done(how);
  }
  function watch(s: Show, seconds: number) {
    clearTimeout(s.timer);
    if (options.watchdog === false) return;
    s.endsAt = seconds;
    // a slow computer takes longer than that and is not stopped: only when nothing has moved since the last look
    let seen = -1;
    const look = () => { if (show !== s || frozen) return; if (beat === seen) { api.skip(); return; } seen = beat; s.timer = setTimeout(look, 1500); };
    s.timer = setTimeout(look, seconds * 1000);
  }

  function step() {
    beat += STEP;
    if (rewind) { clock += STEP; stepRewind(); return; }
    let turns = 1;
    if (show) { show.debt += show.speed; turns = Math.floor(show.debt + 1e-9); show.debt -= turns; }
    const dt = STEP / Math.max(1, turns);
    for (let i = 0; i < turns; i++) {
      clock += dt;
      if (show && !run) nextCue();
      if (run) { run.time = Math.min(run.length, run.time + STEP); run.p = run.time / run.length; }
      pose(STEP);
      kept.set(now);
      if (run && run.p >= 1 - 1e-6) {
        endRun();
        if (!show!.cues.length) { pressNet(); record(); closeShow('done'); return; }
      }
    }
    pressNet();
    if (show) record();
  }

  function stepRewind() {
    const w = rewind!;
    w.time += STEP;
    const u = Math.min(1, w.time / w.length), at = w.from + (w.frames - 1) * (1 - u);
    const a = Math.floor(at), b = Math.min(w.from + w.frames - 1, a + 1), into = smooth(u / 0.15), out = smooth((u - 0.7) / 0.3);
    raftSpot(w.to, clock, spot);
    raftPose(goal, spot, riders, clock, heightAt);
    restPose(goal, w.to, clock, heightAt);
    const ta = (a % RECORD_FRAMES) * N, tb = (b % RECORD_FRAMES) * N, f = at - a;
    for (let i = 0; i < BODIES; i++) {
      const o = i * STRIDE;
      mix(now, o, tape!, ta + o, tape!, tb + o, f);
      if (into < 1) mix(now, o, kept, o, now, o, into);
      if (out > 0) mix(now, o, now, o, goal, o, out);
      now[o + 7] = u >= 1 ? goal[o + 7] : tape![ta + o + 7];
    }
    if (u >= 1) { settle(w.to, false); rewind = null; closeShow('done'); }
    pressNet();
  }

  /** Everything at rest in this state; `cut` also forgets the previous frame. */
  function settle(s: Phys, cut = true) {
    phys = s;
    // The previous step too, so that the picture and the water keep sharing the same clock.
    if (cut) still(was, clock - STEP);
    still(now, clock);
    engine.place(now);
    if (cut) blendShown();
  }
  function still(out: Float32Array, t: number) {
    raftSpot(phys, t, spot);
    raftPose(out, spot, riders, t, heightAt);
    restPose(out, phys, t, heightAt);
  }
  function blendShown() {
    const u = clamp(spare / STEP, 0, 1);
    for (let i = 0; i < BODIES; i++) { const o = i * STRIDE; mix(shown, o, was, o, now, o, u); shown[o + 7] = now[o + 7]; }
  }
  /** Drops what is playing and tells whoever waits. */
  function cancel(): boolean {
    if (!show) return false;
    if (run) { engine.end({ ...run, planksGoOn: false }, now); run = null; }
    rewind = null;
    closeShow('skipped');
    return true;
  }
  function lastOfShow(s: Show): Phys {
    if (rewind) return rewind.to;
    let p = run ? run.to : phys;
    for (const c of s.cues) { p = after(p, c.event, c.o); if (c.o.riders !== undefined) riders = ridersOf(c.o.riders); }
    return s.last ?? p;
  }

  settle(phys);

  const api: RiverPhysics = {
    engine: engine.kind,
    get time() { return clock - STEP + Math.min(STEP, spare); },
    get busy() { return !!show; },
    get paused() { return frozen; },
    net,
    get stroke() { return run?.name === 'cross' && riders.length ? strokesAt((run.time - STEP + Math.min(STEP, spare)) / run.length) : -1; },
    update(dt) {
      if (frozen || dead || !(dt > 0)) return;
      spare += Math.min(dt, justBack ? STEP : TUNING.maxFrame);
      justBack = false;
      while (spare >= STEP - 1e-9) {
        spare -= STEP;
        was.set(now);
        const playing = show;
        step();
        // Whoever was waiting speaks first: the rest of this frame waits for the next one.
        if (playing && !show) break;
      }
      blendShown();
    },
    transforms: () => shown,
    play(event, o = {}) {
      if (dead) return Promise.resolve('skipped');
      if (show) api.skip();
      const list = (typeof event === 'string' ? [event] : event).map((c) => (typeof c === 'string' ? { event: c, o: { ...o, duracionMax: undefined } } : { event: c.event, o: c as PlayOptions }));
      if (!list.length) return Promise.resolve('done');
      const natural = list.reduce((s, c) => s + lengthOf(c), 0), wanted = Math.min(natural, o.duracionMax ?? natural);
      return new Promise((done) => {
        show = { cues: list, done, speed: natural / Math.max(STEP, wanted), debt: 0, last: null, unload: false, endsAt: 0 };
        taped = 0; tick = 0;
        if (wanted < 0.05) api.skip(); else watch(show, wanted);
      });
    },
    playTo(next, o = {}) {
      if (show) api.skip();
      const target = physOf(next), list = eventsBetween(phys, target, o);
      const crossed = phys.side !== target.side;
      if (!list.length) { api.applyState(next, o.riders); return Promise.resolve('done'); }
      const wait = api.play(list, o);
      const playing = show as Show | null;
      if (playing) { playing.last = target; playing.unload = crossed; }
      return wait.then((how) => {
        if (!show && !dead) {
          // Nothing left to chance: whatever the events forgot is put in place here.
          if (!samePhys(phys, target)) settle(target); else phys = target;
        }
        return how;
      });
    },
    skip() {
      if (!show) return;
      const end = lastOfShow(show);
      cancel();
      settle(end);
      pressNet();
    },
    applyState(state, who) {
      const target = physOf(state), same = !show && samePhys(target, phys);
      if (who !== undefined) riders = ridersOf(who);
      if (same) { phys = target; return; }
      cancel();
      taped = 0;
      settle(target);
      pressNet();
    },
    reverse(seconds, state, o = {}) {
      if (show) api.skip();
      // a crossing is undone whole, or the raft would leap the rest of the way
      const to = physOf(state), over = to.side !== phys.side, frames = Math.min(taped, RECORD_FRAMES, over ? RECORD_FRAMES : Math.round(seconds / (STEP * RECORD_EVERY)));
      const most = over ? 2 : 1.2, length = Math.min(o.duracionMax ?? most, most);
      riders = [];
      if (frames < 2 || length < 0.05 || dead) { taped = 0; settle(to); return Promise.resolve('skipped'); }
      return new Promise((done) => {
        kept.set(now);
        rewind = { from: taped - frames, frames, time: 0, length, to };
        show = { cues: [], done, speed: 1, debt: 0, last: null, unload: false, endsAt: 0 };
        watch(show, length);
      });
    },
    setRiders(r) { riders = ridersOf(r); },
    onImpact(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
    pause() { frozen = true; if (show) clearTimeout(show.timer); },
    resume() {
      if (!frozen) return;
      frozen = false;
      justBack = true;
      if (show) watch(show, show.endsAt);
    },
    dispose() {
      if (dead) return;
      cancel();
      dead = true;
      listeners.clear();
      tape = null;
      engine.dispose();
    },
  };
  return api;
}
