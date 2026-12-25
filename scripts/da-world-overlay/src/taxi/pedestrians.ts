/**
 * Taxi Rush — people on the pavements (ECYR).
 *
 * A crowd that lives around the taxi, the way the traffic does: every walker follows the
 * loop round one city block (TaxiWorld.walks), along the middle of the pavement, at their
 * own pace, some of them standing about. Busy downtown and in the markets, quiet in the
 * suburbs. They leap out of the way of a cab that comes at them (Crazy-style: nobody is
 * ever hit), and a walker the taxi has left far behind is dealt again on a block ahead.
 *
 * Bodies (v3, Dec 2026): Rocketbox people with motion-captured clips, instanced with their
 * animation baked into textures (people/crowd.ts). Some jog, some check their phone or chat
 * in pairs, some wave at a passing taxi, everybody turns their head to look at a cab close
 * by. If the files cannot be had, the jointed bodies of boxpeople.ts take their place.
 * This file only decides what everybody does; nothing is allocated per frame.
 */
import * as THREE from 'three';
import { hillAt } from './grid';
import { TRAFFIC_LAYER } from './traffic';
import { BoxPeople } from './boxpeople';
import { Crowd, LEAP_T, TOP_COLOURS, BOTTOM_COLOURS, type CrowdClip, type CrowdItem } from '../people/crowd';
import { CROWD } from '../people/cast';
import { onRocketboxFail, rocketboxOK } from '../people/rocketbox';

export interface Walk { x0: number; x1: number; z0: number; z1: number; busy: number }

/** What a walker does: walk the block, or stand (idly, on the phone, chatting). */
export const IDLE_WALK = 0, IDLE_STAND = 1, IDLE_PHONE = 2, IDLE_CHAT = 3;

export interface Walker {
  walk: number;
  /** Position along the loop, metres from its north-west corner, clockwise. */
  p: number;
  speed: number;
  dir: 1 | -1;
  phase: number;
  scale: number;
  /** Shoulders a little broader or narrower than the next person's. */
  build: number;
  idle: number;
  bag: boolean;
  /** Seconds left of a dodge, and which way. */
  dodge: number; dx: number; dz: number;
  /** Seconds left of a wave at the taxi. */
  wave: number;
  /** Head turn (smoothed), towards the taxi when it is close. */
  look: number;
  /** A little off the middle of the pavement, so people pass each other. */
  side: number;
  x: number; z: number; yaw: number;
  live: boolean;
}

/** People per quality tier: how many, how many different ones, and how far the good mesh goes. */
export interface CrowdTier { count: number; bodies: number; near: number; nearDist: number; farDist: number }
export const CROWD_TIERS: Record<string, CrowdTier> = {
  low: { count: 34, bodies: 3, near: 6, nearDist: 14, farDist: 55 },
  medium: { count: 60, bodies: 5, near: 12, nearDist: 20, farDist: 70 },
  high: { count: 100, bodies: 7, near: 24, nearDist: 28, farDist: 80 },
  ultra: { count: 120, bodies: 7, near: 28, nearDist: 34, farDist: 80 },
};

/** Walkers live within this distance of the taxi. */
const RANGE = 78;
/** Dealt again at least this far away (initial fill: anywhere in range). */
const RESPAWN_MIN = 34;
export const DODGE_T = LEAP_T;
const WAVE_T = 2.6;
/** World units per metre of a person (the waiting passengers are the same size). */
export const PERSON_UNIT = 0.84;
/** Pavement height. */
const KERB = 0.16;

export class Pedestrians {
  readonly group = new THREE.Group();
  private readonly walkers: Walker[] = [];
  private readonly items: CrowdItem[] = [];
  private readonly crowd: Crowd | null = null;
  private boxes: BoxPeople | null = null;
  private seed = 11;
  private filled = false;
  private readonly cand: number[] = [];
  private readonly candW: number[] = [];
  private readonly offFail: (() => void) | null = null;
  /** One more character of the crowd has arrived (the taxi builds its shaders ahead). */
  onBody: (() => void) | null = null;
  /** A walker has just leapt out of the way (or waved): the taxi's people react (reactions.ts). */
  onDodge: ((x: number, z: number) => void) | null = null;

  constructor(private readonly walks: Walk[], tier: CrowdTier, private readonly camera: THREE.Camera) {
    this.group.name = 'taxi-pedestrians';
    const count = tier.count;
    for (let i = 0; i < count; i++) {
      const r = this.rand();
      const idle = r < 0.1 ? IDLE_STAND : r < 0.18 ? IDLE_PHONE : r < 0.24 ? IDLE_CHAT : IDLE_WALK;
      const jog = idle === IDLE_WALK && this.rand() < 0.07;
      this.walkers.push({
        walk: 0, p: 0, speed: idle === IDLE_WALK ? (jog ? 2.5 : 0.85 + this.rand() * 0.55) : 0, dir: this.rand() < 0.5 ? 1 : -1,
        phase: this.rand() * 6.28, scale: 0.94 + this.rand() * 0.11, build: 0.95 + this.rand() * 0.12, idle,
        bag: this.rand() < 0.3, dodge: 0, dx: 0, dz: 0, wave: 0, look: 0, side: (this.rand() - 0.5) * 0.9, x: 0, z: 0, yaw: 0, live: false,
      });
      const clip: CrowdClip = idle === IDLE_WALK ? (jog ? 'run' : 'walk') : idle === IDLE_PHONE ? 'phone' : idle === IDLE_CHAT ? 'talk' : 'idle';
      // the first of each character keeps their own clothes, the rest wear other colours
      const again = i >= tier.bodies;
      this.items.push({
        who: i % tier.bodies, x: 0, y: 0, z: 0, ground: 0, yaw: 0, scale: 1, build: 1, clip, t: this.rand() * 8, prev: clip, prevT: 0, fade: 0, look: 0,
        top: again && this.rand() < 0.75 ? this.rnd(TOP_COLOURS) : -1, bottom: again && this.rand() < 0.5 ? this.rnd(BOTTOM_COLOURS) : -1,
      });
    }
    if (rocketboxOK()) {
      this.crowd = new Crowd(count, { near: tier.near, nearDist: tier.nearDist, farDist: tier.farDist, layer: TRAFFIC_LAYER });
      this.group.add(this.crowd.group);
      this.offFail = onRocketboxFail(() => this.useBoxes());
      this.crowd.load(CROWD.slice(0, tier.bodies), () => this.onBody?.()).catch((e) => { console.warn('[Taxi Rush] crowd:', e); this.useBoxes(); });
    } else this.useBoxes();
  }

  private useBoxes(): void {
    if (this.boxes || this.disposed) return;
    this.boxes = new BoxPeople(this.walkers.length);
    this.group.add(this.boxes.group);
  }

  /** Everybody on the pavements now (the taxi look gives some of them an umbrella). */
  get people(): readonly { x: number; z: number; live: boolean; scale: number; dodge: number; speed: number }[] { return this.walkers; }

  private rand(): number { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  private rnd(n: number): number { return Math.floor(this.rand() * n) % n; }

  private perimeter(w: Walk): number { return 2 * (w.x1 - w.x0) + 2 * (w.z1 - w.z0); }

  /** Where on its loop a walker is, and which way it faces. */
  private place(k: Walker): void {
    const w = this.walks[k.walk];
    const a = w.x1 - w.x0, b = w.z1 - w.z0, per = 2 * (a + b);
    let p = k.p % per; if (p < 0) p += per;
    let x: number, z: number, hx: number, hz: number;
    if (p < a) { x = w.x0 + p; z = w.z0; hx = 1; hz = 0; }
    else if (p < a + b) { x = w.x1; z = w.z0 + (p - a); hx = 0; hz = 1; }
    else if (p < 2 * a + b) { x = w.x1 - (p - a - b); z = w.z1; hx = -1; hz = 0; }
    else { x = w.x0; z = w.z1 - (p - 2 * a - b); hx = 0; hz = -1; }
    // (hx, hz) is along the loop: `side` is across it
    k.x = x - hz * k.side; k.z = z + hx * k.side;
    if (k.speed > 0) k.yaw = Math.atan2(hx * k.dir, hz * k.dir);
  }

  /** Deal a walker onto a block near the taxi (ahead of it when `ahead` is given). */
  private spawn(k: Walker, tx: number, tz: number, minD: number, fx: number, fz: number, ahead: boolean): void {
    const cand = this.cand, candW = this.candW;
    let total = 0, m = 0; // (`m` of them are in use: emptying an array throws its memory away)
    for (let i = 0; i < this.walks.length; i++) {
      const w = this.walks[i];
      const cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2;
      const dx = cx - tx, dz = cz - tz, d = Math.hypot(dx, dz);
      if (d > RANGE - 10 || d < minD) continue;
      if (ahead && dx * fx + dz * fz < -8) continue;
      const wt = w.busy * w.busy;
      cand[m] = i; candW[m] = wt; m++; total += wt;
    }
    if (!m) { k.live = false; return; }
    let r = this.rand() * total, pick = cand[0];
    for (let i = 0; i < m; i++) { r -= candW[i]; if (r <= 0) { pick = cand[i]; break; } }
    k.walk = pick;
    k.p = this.rand() * this.perimeter(this.walks[pick]);
    k.dodge = 0; k.wave = 0; k.look = 0;
    k.live = true;
    if (k.speed === 0) k.yaw = this.rand() * Math.PI * 2;
    this.place(k);
  }

  /** The nearest walker about the cab's path: metres ahead of it (99: nobody), and on which side (+1 left). */
  nearAhead = 99;
  nearSide: 1 | -1 = 1;

  update(dt: number, taxi: { x: number; z: number; yaw: number; speed: number }, time: number): void {
    if (!this.walks.length) return;
    const tx = taxi.x, tz = taxi.z, fx = Math.sin(taxi.yaw), fz = Math.cos(taxi.yaw);
    const sp = Math.abs(taxi.speed);
    let spawns = this.filled ? 4 : this.walkers.length;
    this.nearAhead = 99;
    for (let i = 0; i < this.walkers.length; i++) {
      const k = this.walkers[i];
      if (k.live) {
        const dx = k.x - tx, dz = k.z - tz, d2 = dx * dx + dz * dz;
        const behind = d2 > 30 * 30 && dx * fx + dz * fz < 0;
        if (d2 > RANGE * RANGE || behind) k.live = false;
      }
      if (!k.live) {
        if (spawns > 0) { spawns--; this.spawn(k, tx, tz, this.filled ? RESPAWN_MIN : 0, fx, fz, this.filled); }
        if (!k.live) { this.items[i].who = -1; this.boxes?.hide(i); continue; }
      }
      // walk on (a dodging walker stops to leap)
      if (k.dodge <= 0) { k.p += k.speed * k.dir * dt; this.place(k); }
      // a cab coming at them: jump clear, sideways from its path
      const rx = k.x - tx, rz = k.z - tz;
      const along = rx * fx + rz * fz, side = rx * fz - rz * fx;
      if (along > 0 && along < this.nearAhead && Math.abs(side) < 2.9) { this.nearAhead = along; this.nearSide = side >= 0 ? 1 : -1; }
      if (k.dodge <= 0 && sp > 3 && along > -1 && along < 2.5 + sp * 0.32 && Math.abs(side) < 2.4) {
        const sg = side >= 0 ? 1 : -1;
        k.dodge = DODGE_T; k.dx = fz * sg; k.dz = -fx * sg; k.wave = 0;
        this.onDodge?.(k.x, k.z);
      }
      if (k.dodge > 0) k.dodge = Math.max(0, k.dodge - dt);
      // the taxi close by: look at it; some of those standing wave it down
      const d2 = rx * rx + rz * rz;
      let want = 0;
      if (d2 < 15 * 15 && k.dodge <= 0) {
        let rel = Math.atan2(-rx, -rz) - k.yaw;
        rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        want = Math.max(-1.1, Math.min(1.1, rel));
        if (k.speed === 0 && k.idle !== IDLE_PHONE && k.wave <= 0 && d2 < 11 * 11 && Math.abs(rel) < 1.2 && (i + Math.floor(time * 0.2)) % 3 === 0) k.wave = WAVE_T;
      }
      k.look += (want - k.look) * Math.min(1, dt * 5);
      if (k.wave > 0) k.wave = Math.max(0, k.wave - dt);
      if (this.boxes) this.boxes.draw(i, k, time); else this.pose(i, k, dt);
    }
    this.filled = true;
    if (this.boxes) this.boxes.commit();
    else this.crowd?.draw(this.items, this.items.length, this.camera, PERSON_UNIT);
  }

  /** What the renderer needs to know about one walker: where, which clip, how far into it. */
  private pose(i: number, k: Walker, dt: number): void {
    const it = this.items[i], c = this.crowd!;
    const nb = c.bodies.length;
    it.who = nb ? i % nb : -1;
    if (!nb) return;
    let clip: CrowdClip = k.speed > 2 ? 'run' : k.speed > 0 ? 'walk' : k.idle === IDLE_PHONE ? 'phone' : k.idle === IDLE_CHAT ? 'talk' : 'idle';
    if (k.dodge > 0) clip = 'leap'; else if (k.wave > 0) clip = 'wave';
    if (clip !== it.clip) {
      it.prev = it.clip; it.prevT = it.t; it.fade = 1;
      it.clip = clip;
      it.t = clip === 'leap' || clip === 'wave' ? 0 : k.phase;
    }
    // feet do not slide: the clip runs at the pace the walker really goes
    const baked = c.clip(it.who, clip);
    const pace = (clip === 'walk' || clip === 'run') && baked?.speed ? k.speed / (baked.speed * PERSON_UNIT * k.scale) : 1;
    it.t += dt * pace;
    if (it.fade > 0) { it.prevT += dt; it.fade = Math.max(0, it.fade - dt / (clip === 'leap' ? 0.1 : 0.28)); }
    // the leap: out and back in an arc (the clip tucks the knees and throws the arms up)
    let ox = 0, oz = 0, hop = 0, yaw = k.yaw;
    if (k.dodge > 0) {
      const t = 1 - k.dodge / DODGE_T;
      const out = Math.min(1, t * 3) * (1 - Math.max(0, t - 0.6) / 0.4);
      ox = k.dx * 2.3 * out; oz = k.dz * 2.3 * out;
      hop = 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.6));
      yaw = Math.atan2(k.dx, k.dz);
      it.t = t * DODGE_T;
    }
    // turn, do not snap (corners, landing from a leap)
    let dy = yaw - it.yaw;
    if (dy > Math.PI) dy -= Math.PI * 2; else if (dy < -Math.PI) dy += Math.PI * 2;
    it.yaw += dt > 0 && Math.abs(dy) > 0.001 ? dy * Math.min(1, dt * (k.dodge > 0 ? 18 : 7)) : 0;
    if (it.yaw > Math.PI) it.yaw -= Math.PI * 2; else if (it.yaw < -Math.PI) it.yaw += Math.PI * 2;
    it.x = k.x + ox; it.z = k.z + oz;
    it.ground = hillAt(it.x, it.z) + KERB;
    it.y = it.ground + hop;
    it.scale = k.scale; it.build = k.build;
    it.look = k.dodge > 0 ? 0 : k.look;
  }

  /** How many walkers are out right now (tests). */
  get live(): number { let n = 0; for (const k of this.walkers) if (k.live) n++; return n; }
  /** The bodies are here (tests, and the loading screen). */
  get ready(): boolean { return !!this.boxes || (this.crowd?.bodies.length ?? 0) > 0; }

  setVisible(v: boolean): void { this.group.visible = v; }

  private disposed = false;
  dispose(): void {
    this.disposed = true;
    this.offFail?.();
    this.crowd?.dispose();
    this.boxes?.dispose();
    this.group.parent?.remove(this.group);
  }
}
