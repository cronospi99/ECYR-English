/**
 * Taxi Rush — the cab and the arcade handling that drives it.
 *
 * The default cab is the classic 1950s convertible built in classiccab.ts (fins,
 * chrome, checker band, TAXI sign on a hoop, red benches); the "Sport" body is
 * the GLB concept car of sportcar.ts, streamed only when it is chosen. Paint,
 * livery, rims and roof sign come from the setup screen and travel to the other
 * players in a class. On top of either body: the driver at the wheel, up to two
 * passengers on the back bench, and the body language of an arcade car — roll in
 * the corners, dive under braking, squat on the throttle, a bounce on landing,
 * front wheels that steer — all smoothed, and dead still when parked.
 */
import { Group, Vector3 } from 'three';
import { Character, type CharacterColors } from '../city/character';
import { buildSportCar, loadSportCar, onSportCar, type DriverSeat, type SportCar } from './sportcar';
import { buildClassicCab, type ClassicCab } from './classiccab';
import type { Emotion, Gesture } from '../people/person';
import type { Cast, Who } from './reactions';
import { DRIFT, ENGINE, HANDLING, RESCUE, type DriveLevel, type Handling } from './tuning';
import { ROAD_W } from './grid';
import { DriveAssist, len, newStreet, streetAt, wrapAngle } from './assist';

export type Stripe = 'checker' | 'stripe' | 'flames' | 'none';
export type Rims = 'chrome' | 'black' | 'gold';
export type RoofSign = 'classic' | 'neon' | 'none';
export type CabBody = 'classic' | 'sport';

export interface TaxiLook {
  /** The cab number on the doors and the plate. */
  number?: string;
  color: string;
  stripe: Stripe;
  rims: Rims;
  roof: RoofSign;
  driver: CharacterColors;
  /** The 1950s convertible (default) or the modern sports car. */
  body?: CabBody;
}

export const PAINTS = ['#ffcc1a', '#f06b1f', '#e8384f', '#2bb673', '#2f7de1', '#8f5be8', '#ff6fb5', '#f2f2f2', '#1f2329'];
export const DRIVER_SHIRTS = ['#19b8e8', '#e8637c', '#4fbf8f', '#f0d060', '#8f5be8', '#e8a33f', '#f5f2e8', '#2c2f3a'];
export const DRIVER_SKINS = ['#f1c7a3', '#e0ac85', '#c58c62', '#8d5a3b', '#5c3a24'];
export const DRIVER_HAIR = ['#2b1a10', '#4a2b1d', '#c0662f', '#e5c27a', '#111111', '#8a8a8a', '#e94f8a'];
export const DRIVER_OUTFITS: CharacterColors['outfit'][] = ['cap', 'hat', 'glasses', undefined];

export const DEFAULT_LOOK: TaxiLook = {
  color: '#ffcc1a',
  stripe: 'checker',
  rims: 'chrome',
  roof: 'classic',
  driver: { shirt: '#19b8e8', pants: '#2d3a5a', skin: '#e0ac85', hair: '#2b1a10', outfit: 'cap' },
  body: 'classic',
};

const KEY = 'da-world:taxi-look';
export function loadLook(): TaxiLook {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (v && typeof v.color === 'string' && v.driver) return { ...DEFAULT_LOOK, ...v, driver: { ...DEFAULT_LOOK.driver, ...v.driver } };
  } catch { /* ignore */ }
  return { ...DEFAULT_LOOK, driver: { ...DEFAULT_LOOK.driver } };
}
export function saveLook(l: TaxiLook): void {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* ignore */ }
}

/** The chase camera's field of view: 62° parked, opening to 74° at speed (spec §B). */
export function cabFov(speed: number, boost = false): number {
  return 62 + 12 * Math.min(1, Math.abs(speed) / (boost ? 20 : 26));
}

/* ------------------------------------------------------------------ *
 * The model                                                           *
 * ------------------------------------------------------------------ */

const DEG = Math.PI / 180;
/** Spec feedback: roll ±5° (±9° drifting), pitch 3° nose-down braking, 2.5° squat accelerating. */
const ROLL = 5 * DEG, ROLL_DRIFT = 9 * DEG, DIVE = 3 * DEG, SQUAT = 2.5 * DEG, LAND = 4 * DEG;
/** Lateral acceleration (game units/s²) that earns the full roll. */
const LAT_FULL = 26;
const APPEAR = 0.25, WAVE = 0.6;

interface Rider {
  person: Character;
  seat: DriverSeat;
  /** Hands/feet the IK reads every frame: a copy we can move (the wave). */
  pose: { hips: Vector3; hands: [Vector3, Vector3]; feet: [Vector3, Vector3]; recline: number };
  rest: Vector3;
  t: number;
  /** >0 while leaving: counts the wave, then the shrink. */
  leaving: number;
  wave: boolean;
}

export class TaxiModel implements Cast {
  readonly group = new Group();
  private driver: Character;
  private classic: ClassicCab | null = null;
  private sport: SportCar | null = null;
  private unsubscribe: (() => void) | null = null;
  private riders: Rider[] = [];
  /* feedback state (smoothed) */
  private roll = 0;
  private pitch = 0;
  private heave = 0;
  private lastYaw = NaN;
  private lastSpeed = 0;
  private accel = 0;
  private yawRate = 0;
  private dist = 0;
  private landT = 1;
  private landK = 0;

  /** `detail`: 'lite' for the other players' cabs in a class (their driver is seen from afar). */
  constructor(readonly look: TaxiLook, private readonly detail: 'full' | 'lite' = 'full') {
    this.driver = new Character(look.driver, 1, { detail });
    this.driver.setDriving(true);
    this.classic = buildClassicCab({ color: look.color, stripe: look.stripe, rims: look.rims, roof: look.roof, number: look.number ?? '07' });
    this.group.add(this.classic.root);
    this.seat(this.driver, this.classic.driver, this.classic.sprung);
    this.driver.update(0, 0);
    if (look.body === 'sport') {
      void loadSportCar();
      this.unsubscribe = onSportCar(() => this.useSportCar());
    }
  }

  /** Sit a person on a seat (pose given in the seat's own space, the person in its rig units). */
  private seat(person: Character, seat: DriverSeat, parent: Group, pose?: Rider['pose']): void {
    const k = seat.scale;
    const local = (p: Vector3): Vector3 => p.clone().divideScalar(k);
    person.group.scale.setScalar(k);
    person.group.position.set(0, 0, 0);
    person.group.rotation.set(0, 0, 0);
    parent.add(person.group);
    const p = pose ?? { hips: local(seat.hips), hands: [local(seat.hands[0]), local(seat.hands[1])] as [Vector3, Vector3], feet: [local(seat.feet[0]), local(seat.feet[1])] as [Vector3, Vector3], recline: seat.recline };
    person.setSeated(true, p);
  }

  private useSportCar(): void {
    this.unsubscribe = null;
    if (this.sport) return;
    const look = this.look;
    this.sport = buildSportCar({ color: look.color, stripe: look.stripe, rims: look.rims, roof: look.roof, number: look.number ?? '07' });
    if (!this.sport) return;
    // the classic cab stood in while the sports car streamed in
    this.clearRiders();
    this.classic?.dispose();
    this.classic = null;
    this.group.add(this.sport.root);
    this.seat(this.driver, this.sport.driver, this.group);
    this.driver.update(0, 0);
  }

  /** Passengers get in (one or two, on the back bench): they pop in over 0.25 s. Classic cab only. */
  boardPassengers(colors: CharacterColors[]): void {
    this.clearRiders();
    const cab = this.classic;
    if (!cab) return;
    colors.slice(0, cab.rear.length).forEach((c, i) => {
      const seat = cab.rear[i], k = seat.scale;
      const person = new Character(c, k, { detail: this.detail });
      // to hold on: the roll along the top of the bench in front
      const gx = seat.hips.x, gy = 1.12, gz = -0.4;
      person.setGrip([new Vector3(gx + 0.17, gy, gz).divideScalar(k), new Vector3(gx - 0.17, gy, gz).divideScalar(k)]);
      const pose = {
        hips: seat.hips.clone().divideScalar(k),
        hands: [seat.hands[0].clone().divideScalar(k), seat.hands[1].clone().divideScalar(k)] as [Vector3, Vector3],
        feet: [seat.feet[0].clone().divideScalar(k), seat.feet[1].clone().divideScalar(k)] as [Vector3, Vector3],
        recline: seat.recline,
      };
      this.seat(person, seat, cab.sprung, pose);
      // the outboard hand is the one that waves
      const out = seat.hips.x > 0 ? 0 : 1;
      const rider: Rider = { person, seat, pose, rest: pose.hands[out].clone(), t: 0, leaving: 0, wave: false };
      this.place(rider, 0);
      this.riders.push(rider);
    });
  }

  /**
   * The passengers get out as they are: taken off the bench and handed to the caller, who puts
   * them on the pavement (standing, still themselves) and disposes of them in the end.
   */
  takeRiders(): Character[] {
    const out: Character[] = [];
    for (const r of this.riders) {
      if (r.leaving) { r.person.group.removeFromParent(); r.person.dispose(); continue; }
      r.person.group.removeFromParent();
      r.person.setSeated(false);
      r.person.setSway(0, 0, 0);
      r.person.setGrip(null);
      out.push(r.person);
    }
    this.riders.length = 0;
    return out;
  }

  /* ---- the people in the cab, for reactions.ts ---- */

  get riderCount(): number { let n = 0; for (const r of this.riders) if (!r.leaving) n++; return n; }
  private each(who: Who, fn: (c: Character, i: number) => void): void {
    if (who === 'driver') fn(this.driver, 0); else this.riders.forEach((r, i) => fn(r.person, i));
  }
  setEmotion(who: Who, emotion: Emotion, intensity = 1, seconds = 2): void {
    // two on the bench never move as one
    this.each(who, (c, i) => c.setEmotion(emotion, intensity * (i ? 0.85 : 1), seconds + i * 0.25));
  }
  setTalking(who: Who, level: number): void { this.each(who, (c, i) => { if (!i) c.setTalking(level); }); }
  chat(who: Who, seconds: number): void { this.each(who, (c, i) => { if (!i) c.chat(seconds); }); }
  gesture(who: Who, g: Gesture): void { this.each(who, (c) => c.gesture(g)); }
  lookAt(who: Who, yaw: number, pitch = 0, seconds = 0.6): void { this.each(who, (c) => c.lookAt(yaw, pitch, seconds)); }

  /** Passengers get out: a wave (0.6 s) when they arrived, then they pop out. */
  alight(wave = true): void {
    for (const r of this.riders) if (!r.leaving) { r.leaving = 1e-6; r.wave = wave; }
  }

  /** A landing (from a ramp or a big bump): the nose kicks 4° and bounces back over 0.4 s. */
  land(strength = 1): void {
    this.landT = 0;
    this.landK = Math.max(0, Math.min(1.5, strength));
  }

  private clearRiders(): void {
    for (const r of this.riders) { r.person.group.removeFromParent(); r.person.dispose(); }
    this.riders.length = 0;
  }

  /** Scale a rider about their own hips (0 → 1). */
  private place(r: Rider, s: number): void {
    const k = r.seat.scale * Math.max(0.001, s);
    r.person.group.scale.setScalar(k);
    r.person.group.position.copy(r.seat.hips).multiplyScalar(1 - Math.max(0.001, s));
  }

  private updateRiders(dt: number): void {
    for (let i = this.riders.length - 1; i >= 0; i--) {
      const r = this.riders[i];
      const out = r.seat.hips.x > 0 ? 0 : 1;
      if (r.leaving > 0) {
        r.leaving += dt;
        const waving = r.wave ? WAVE : 0;
        if (r.leaving < waving) {
          // the outboard hand goes up and waves
          const u = r.leaving / WAVE, up = Math.min(1, u * 4);
          const k = r.seat.scale, side = r.seat.hips.x > 0 ? 1 : -1;
          r.pose.hands[out].set(
            r.rest.x + (side * 0.12 / k) * up + (Math.sin(u * Math.PI * 6) * 0.07 / k) * up,
            r.rest.y + (0.75 / k) * up,
            r.rest.z - (0.1 / k) * up,
          );
        } else {
          r.pose.hands[out].copy(r.rest);
          const s = 1 - (r.leaving - waving) / APPEAR;
          if (s <= 0) { r.person.group.removeFromParent(); r.person.dispose(); this.riders.splice(i, 1); continue; }
          this.place(r, s);
        }
      } else if (r.t < APPEAR && r.person.ready) {
        r.t = Math.min(APPEAR, r.t + dt);
        const s = r.t / APPEAR;
        this.place(r, 1 - (1 - s) * (1 - s));
      }
      r.person.setSway(this.sway.lat, this.sway.long, this.sway.lift);
      r.person.update(dt, 0);
    }
  }
  /** What the ride does to the people in it, in shares of full (sideways, front to back, up). */
  private readonly sway = { lat: 0, long: 0, lift: 0 };
  private lastY = NaN;
  private vy = 0;

  /**
   * Per frame: the body on its springs, wheels that roll and steer, brake lights, the
   * night glow. The group's own yaw (set by the game before this call) gives the turn rate.
   */
  animate(speed: number, steer: number, dt: number, braking: boolean, night: number, drifting = false): void {
    const d = Math.min(0.1, Math.max(0, dt));
    // turn rate and longitudinal acceleration, measured (and smoothed) from frame to frame
    const yaw = this.group.rotation.y;
    if (d > 0) {
      let dy = Number.isNaN(this.lastYaw) ? 0 : yaw - this.lastYaw;
      if (dy > Math.PI) dy -= Math.PI * 2; else if (dy < -Math.PI) dy += Math.PI * 2;
      const kk = 1 - Math.pow(1 - 0.25, d * 60);
      this.yawRate += (dy / d - this.yawRate) * kk;
      this.accel += ((speed - this.lastSpeed) / d - this.accel) * kk;
    }
    this.lastYaw = yaw;
    this.lastSpeed = speed;
    const moving = Math.min(1, Math.abs(speed) / 1.5);
    // targets (three.js axes: +roll lifts the left (+x) side, +pitch drops the nose)
    const lat = Math.max(-1, Math.min(1, (this.yawRate * speed) / LAT_FULL)) * moving;
    const rollT = lat * (drifting ? ROLL_DRIFT : ROLL);
    const a = this.accel * moving;
    const pitchT = a < 0 ? Math.min(1, -a / 22) * DIVE : -Math.min(1, a / 12) * SQUAT;
    let heaveT = -0.012 * Math.abs(lat) - 0.01 * Math.min(1, Math.abs(a) / 20);
    // a little road under the tyres, by distance driven (nothing when parked)
    this.dist += Math.abs(speed) * d;
    heaveT += 0.004 * Math.min(1, Math.abs(speed) / 12) * Math.sin(this.dist * 2.1) * Math.sin(this.dist * 0.73);
    const k = 1 - Math.pow(1 - 0.12, d * 60);
    this.roll += (rollT - this.roll) * k;
    this.pitch += (pitchT - this.pitch) * k;
    this.heave += (heaveT - this.heave) * k;
    // landing: a 4° nose kick and a damped bounce over 0.4 s, on top of the smoothed pose
    let kick = 0, sink = 0;
    if (this.landT < 0.4) {
      this.landT += d;
      const u = Math.min(1, this.landT / 0.4), f = Math.cos(u * Math.PI * 2.5) * (1 - u) * this.landK;
      kick = -LAND * f;
      sink = -0.05 * f;
    }
    // parked and settled: snap to rest so nothing shimmers
    if (moving === 0 && this.landT >= 0.4 && Math.abs(this.roll) + Math.abs(this.pitch) < 1e-4) { this.roll = 0; this.pitch = 0; this.heave = 0; }

    if (this.sport) {
      this.sport.root.rotation.set(this.pitch + kick, 0, this.roll);
      this.sport.root.position.y = (this.heave + sink) * 0.68;
      this.sport.animate(speed, steer, dt, braking, night);
    } else if (this.classic) {
      this.classic.animate(speed, steer, dt, braking, night, this.roll, this.pitch + kick, this.heave + sink);
    }
    // the people lean out of a corner, forward under braking, and float when the cab drops away
    if (d > 0) {
      const y = this.group.position.y, v = Number.isNaN(this.lastY) ? 0 : (y - this.lastY) / d;
      const g = Math.abs(v) > 40 ? 0 : (v - this.vy) / d; // (put somewhere else: not a fall)
      this.vy = Math.abs(v) > 40 ? 0 : v; this.lastY = y;
      this.sway.lift += (Math.max(-1, Math.min(1, -g / 22)) - this.sway.lift) * Math.min(1, d * 9);
    }
    this.sway.lat = lat * (drifting ? 1.2 : 1);
    this.sway.long = a < 0 ? Math.min(1, -a / 24) : -Math.min(0.7, a / 16);
    this.driver.setSway(this.sway.lat, this.sway.long, this.sway.lift);
    // the driver looks into the corner
    if (Math.abs(steer) > 0.25 && Math.abs(speed) > 3) this.driver.lookAt(-steer * 0.45, 0, 0.15);
    this.driver.update(dt, 0);
    this.updateRiders(d);
  }

  dispose(): void {
    this.unsubscribe?.();
    this.clearRiders();
    this.driver.dispose();
    this.classic?.dispose();
    this.sport?.dispose();
    this.group.removeFromParent();
  }
}

/* ------------------------------------------------------------------ *
 * Handling                                                            *
 * ------------------------------------------------------------------ */

export interface DriveInput {
  throttle: number; // 0..1
  brake: number; // 0..1 (brake, then reverse)
  steer: number; // -1..1, left negative
  handbrake: boolean;
  boost: boolean;
}

export interface Solid {
  drivable(x: number, z: number): boolean;
  /** Height of the road surface (hills and ramps); 0 on the flat. */
  groundAt?(x: number, z: number): number;
  /** Height of a jump ramp alone (the cab launches off its lip); 0 off the ramps. */
  rampAt?(x: number, z: number): number;
  /** Is the edge of the road here a curve (Ocean Drive's bend)? */
  curved?(x: number, z: number): boolean;
  /** World height of something solid standing at (x, z) (a parked tow truck); -Infinity where nothing is. */
  solidTop?(x: number, z: number): number;
}

/** What happened this frame (sounds, effects, combos read these). */
export interface DriveEvents {
  /** A Crazy Dash (brake tap → gas from a crawl) fired. */
  dash: boolean;
  /** A drift kick (brake tap → gas at speed while steering) fired. */
  kick: boolean;
  /** The push out of a slide that was held long enough: its strength, m/s (0 = none). */
  slingshot: number;
  /** Left the ground off a ramp. */
  launch: boolean;
  /** Touched down: 0 = nothing, else the landing strength (0..1.5). */
  land: number;
  /** Airtime of the jump that just landed, seconds, and how high above the street it got. */
  air: number;
  height: number;
  /** Speed into a wall this frame (m/s; 0 = none), and whether the cab only brushed along it. */
  impact: number;
  graze: boolean;
  /** Wedged, and being steered back onto the street (once, when it starts). */
  unstuck: boolean;
}

/** Top speeds (world units / s ≈ m/s); the HUD shows ×5.4 as km/h for an arcade feel. */
export const TOP_SPEED = 25, TOP_BOOST = 34;
/** Coming over a crest the cab flies a little floatier (arcade hang time). */
const CREST_GRAVITY = 17;
/** The street's climb rate must drop faster than this (m/s²) for the cab to leave it. */
const CREST_G = 15;
/** A tap of the brake counts towards a dash or a kick for this long after it is released. */
const TAP_WINDOW = 0.32;
const DASH_SPEED = 11, DASH_TIME = 0.55;
const KICK_TIME = 0.7;
const STEP = 0.45; // longest move per collision sub-step (no tunnelling through a kerb)
/** Directions looked at to find out which way a wall faces. */
const PROBES = 12, PROBE_X = Array.from({ length: PROBES }, (_, i) => Math.sin((i / PROBES) * Math.PI * 2)), PROBE_Z = Array.from({ length: PROBES }, (_, i) => Math.cos((i / PROBES) * Math.PI * 2));

/**
 * The cab as a body on the map. The numbers are in tuning.ts; the hands-off help is in assist.ts.
 * It runs in steps of at most a sixtieth of a second whatever the frame rate, and everything that
 * fades does so by the clock, so a slow phone and a fast screen drive the same car.
 */
export class CarBody {
  x = 0;
  z = 0;
  /** Height of the cab (the street under it is `ground`; above it while it jumps). */
  y = 0;
  /** Height of the street under the cab (hills, ramps). */
  ground = 0;
  vy = 0;
  yaw = 0;
  /** Velocity in world space. */
  vx = 0;
  vz = 0;
  /** Where the front wheels are (-1..1, left negative): it takes a moment to follow the keys. */
  steer = 0;
  boostFuel = 1;
  /** Seconds since the last bump, for the camera shake and the "crash" sound. */
  bump = 0;
  drifting = false;
  /** Seconds the present slide has lasted. */
  slideT = 0;
  /** The tyres are scrubbing speed off in a corner (marks on the road, brake lights). */
  scrubbing = false;
  airborne = false;
  /** >0 while a Crazy Dash (or the push out of a slide) is still going past the top speed. */
  dashT = 0;
  /** >0 while a drift kick holds the rear loose. */
  kickT = 0;
  readonly events: DriveEvents = { dash: false, kick: false, slingshot: 0, launch: false, land: 0, air: 0, height: 0, impact: 0, graze: false, unstuck: false };
  /** Easy or normal (tuning.ts). */
  set level(l: DriveLevel) { this.H = HANDLING[l]; }
  get level(): DriveLevel { return this.H === HANDLING.normal ? 'normal' : 'easy'; }
  private H: Handling = HANDLING.easy;
  readonly assist = new DriveAssist();
  /** On rails (the ?perf=1 route): nobody at the wheel, nothing to help. */
  onRails = false;
  /** >0 after a knock: the engine pulls harder until the speed is back. */
  comeback = 0;
  private t = 0;
  private brakeUpAt = -9;
  private brakeDownAt = -9;
  /** How fast the cab was going when the brake went down. */
  private brakeSpeed = 0;
  private wasBrake = false;
  private wasThrottle = false;
  /** Seconds at rest with the brake held (reverse waits for it). */
  private restT = 0;
  private stuckT = 0;
  private anchorX = 0;
  private anchorZ = 0;
  /** >0 while the rescue steers the cab back: where it was, and where it is being taken. */
  private glideT = 0;
  private readonly from = { x: 0, z: 0, yaw: 0 };
  private readonly to = { x: 0, z: 0, yaw: 0 };
  /** The last rescue. */
  private savedAt = -99;
  private savedX = 0;
  private savedZ = 0;
  /** How much of the slide was meant (handbrake or kick). */
  private looseT = 0;
  private airT = 0;
  private topY = 0;
  private lastGround = 0;
  private lastRamp = 0;
  /** How fast the street under the cab rose last frame (m/s): coming over a crest it drops away. */
  private lastRate = 0;
  /** In the air off a crest (not a ramp): floatier. */
  private crestFly = false;
  private rise = 0;
  private peak = 0;
  /** The way out of the last wall touched. */
  private nx = 0;
  private nz = 0;
  private readonly result = { hit: false };

  /** Height above the street under the cab. */
  get air(): number { return this.y - this.ground; }

  get speed(): number {
    return this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
  }

  /** In the air off the top of a hill (not a ramp). */
  get offHill(): boolean { return this.crestFly; }

  /** Which side of the cab the last wall touched is on: +1 left, -1 right. */
  get wallSide(): 1 | -1 { return this.nz * Math.sin(this.yaw) - this.nx * Math.cos(this.yaw) >= 0 ? 1 : -1; }

  /** Another car has been sent flying: the cab pays a fifth of its speed and gets it back quickly. */
  knocked(): void { this.vx *= 0.8; this.vz *= 0.8; this.comeback = this.H.comeback; this.dashT = 0; }

  /** Being steered back onto the street after getting wedged. */
  get rescued(): boolean { return this.glideT > 0; }

  /** Drop everything that belongs to a previous run (a new shift). */
  reset(x: number, z: number, yaw: number): void {
    this.x = x; this.z = z; this.yaw = yaw; this.y = 0; this.vy = 0;
    this.vx = 0; this.vz = 0; this.steer = 0; this.boostFuel = 1; this.bump = 9;
    this.drifting = false; this.slideT = 0; this.looseT = 0; this.scrubbing = false; this.airborne = false; this.dashT = 0; this.kickT = 0; this.comeback = 0;
    this.t = 0; this.brakeUpAt = -9; this.brakeDownAt = -9; this.wasBrake = false; this.wasThrottle = false; this.restT = 0; this.stuckT = 0; this.glideT = 0; this.savedAt = -99; this.anchorX = x; this.anchorZ = z;
    this.airT = 0; this.topY = 0; this.lastGround = 0; this.rise = 0; this.peak = 0;
    this.lastRamp = 0; this.lastRate = 0; this.ground = 0; this.settled = false; this.crestFly = false;
    this.assist.reset();
  }
  /** False until the first frame has read the street under the cab (after a reset). */
  private settled = false;

  /** One frame, cut into steps the simulation is stable at. */
  update(dt: number, inp: DriveInput, world: Solid): { hit: boolean } {
    const ev = this.events, r = this.result;
    ev.dash = false; ev.kick = false; ev.slingshot = 0; ev.launch = false; ev.land = 0; ev.air = 0; ev.height = 0; ev.impact = 0; ev.graze = false; ev.unstuck = false;
    r.hit = false;
    if (!(dt > 0)) return r;
    const n = Math.max(1, Math.ceil(dt / ENGINE.step - 0.01)), h = dt / n;
    for (let i = 0; i < n; i++) if (this.step(h, inp, world)) r.hit = true;
    if (r.hit) this.bump = 0;
    this.bump += dt;
    return r;
  }

  private step(dt: number, inp: DriveInput, world: Solid): boolean {
    const ev = this.events, H = this.H;
    this.t += dt;
    let fwd = this.speed;
    if (!Number.isFinite(fwd) || !Number.isFinite(this.vx) || !Number.isFinite(this.vz)) { this.vx = 0; this.vz = 0; fwd = 0; }
    if (this.glideT > 0) { this.glide(dt, world); return false; }
    const fwd0 = fwd;
    const grounded = !this.airborne;

    // the arcade gear shift: a quick brake tap, then the gas (a long brake for a corner is not a tap)
    const throttleDown = inp.throttle > 0 && !this.wasThrottle;
    if (inp.brake > 0 && !this.wasBrake) { this.brakeDownAt = this.t; this.brakeSpeed = fwd; }
    if (this.wasBrake && !(inp.brake > 0) && this.t - this.brakeDownAt <= H.dashTap) this.brakeUpAt = this.t;
    if (throttleDown && grounded && this.t - this.brakeUpAt < TAP_WINDOW) {
      if (fwd > -2 && fwd < 12 && this.brakeSpeed < H.dashBelow) {
        fwd = Math.max(fwd, 0) + DASH_SPEED; this.dashT = DASH_TIME; ev.dash = true;
      } else if (fwd >= 12 && Math.abs(inp.steer) > 0.3) {
        this.kickT = KICK_TIME; ev.kick = true;
      }
      this.brakeUpAt = -9;
    }
    this.wasBrake = inp.brake > 0;
    this.wasThrottle = inp.throttle > 0;
    if (this.dashT > 0) this.dashT -= dt;
    if (this.kickT > 0) this.kickT -= dt;
    if (this.comeback > 0) this.comeback -= dt;

    const boosting = inp.boost && this.boostFuel > 0.02 && inp.throttle > 0;
    const top = boosting ? TOP_BOOST : TOP_SPEED;
    if (boosting) this.boostFuel = Math.max(0, this.boostFuel - dt * 0.32);
    else this.boostFuel = Math.min(1, this.boostFuel + dt * (this.drifting ? 0.22 : 0.12));

    const loose = inp.handbrake || this.kickT > 0;
    // over the top of a hill the wheel and the brake still answer (easy): the hop never eats a corner
    const rolling = grounded || (this.crestFly && H.assist && (Math.abs(inp.steer) > 0.3 || inp.brake > 0));
    if (rolling) {
      if (inp.throttle > 0) {
        if (fwd < 0) fwd = Math.min(0.5, fwd + ENGINE.brake * inp.throttle * dt);
        else {
          // strong off the line, easing in near the top: snappy but not twitchy
          const a = (boosting ? ENGINE.accelBoost : ENGINE.accel) * (1 - 0.55 * Math.min(1, fwd / top)) * (this.comeback > 0 ? 1 + H.comebackPush : 1);
          fwd += a * inp.throttle * dt;
        }
      }
      if (H.assist && !this.onRails && inp.throttle > 0 && !boosting && this.dashT <= 0 && !loose) {
        const ease = this.assist.easeTo;
        if (fwd > ease) fwd = Math.max(ease, fwd - 30 * dt);
      }
      if (inp.brake > 0) {
        // the brake stops the cab; only held on at rest does it become the reverse
        if (fwd > 0) { fwd = Math.max(0, fwd - ENGINE.brake * inp.brake * dt); this.restT = 0; }
        else if (fwd < -0.3 || (this.restT += dt) > ENGINE.reverseWait) fwd -= ENGINE.reverse * inp.brake * dt;
      } else this.restT = ENGINE.reverseWait; // (a fresh press from rest reverses at once)
      if (!inp.throttle && !inp.brake) {
        const drag = (ENGINE.coast + ENGINE.coastShare * Math.abs(fwd)) * dt;
        fwd = Math.abs(fwd) <= drag ? 0 : fwd - Math.sign(fwd) * drag;
      }
      // hills: climbing costs speed, going down gives it (softened: an arcade cab, and a parked
      // cab does not roll away)
      if (world.groundAt && (Math.abs(fwd) > 1.5 || inp.throttle > 0)) {
        const hx = Math.sin(this.yaw) * 1.2, hz = Math.cos(this.yaw) * 1.2;
        const grade = (world.groundAt(this.x + hx, this.z + hz) - world.groundAt(this.x - hx, this.z - hz)) / 2.4;
        if (grade !== 0) fwd -= 9.8 * 0.55 * grade * dt;
      }
      // the wheel hard over at speed: the tyres scrub it off, so the corner fits in the street
      const over = this.assist.cornering ? H.scrubCorner : (Math.abs(this.steer) - 0.55) / 0.45;
      this.scrubbing = over > 0 && !loose && fwd > H.cornerSpeed;
      if (this.scrubbing) fwd = Math.max(H.cornerSpeed, fwd - H.scrub * over * dt);
      // past the top speed (a dash, the end of a boost, a ramp run-off): bleed it off, never a wall
      const cap = top + (this.dashT > 0 ? DASH_SPEED : 0);
      if (fwd > cap) fwd = Math.max(cap, fwd - 26 * dt);
      fwd = Math.max(-ENGINE.topReverse, fwd);
    }

    // the wheel: a key takes a moment to turn it all the way (longer at speed, so a tap is a small
    // correction), and it comes back faster than it goes
    {
      const going = Math.abs(inp.steer) > Math.abs(this.steer) && inp.steer * this.steer >= 0;
      const secs = going ? H.wheelSlow + (H.wheelFast - H.wheelSlow) * Math.min(1, Math.abs(fwd) / TOP_SPEED) : H.wheelBack, most = dt / secs, d = inp.steer - this.steer;
      this.steer = Math.abs(d) <= most ? inp.steer : this.steer + Math.sign(d) * most;
    }
    const oldX = Math.sin(this.yaw), oldZ = Math.cos(this.yaw);
    const slip = this.vx * oldZ - this.vz * oldX; // sideways, + to the left
    const grip = Math.min(1, Math.abs(fwd) / 4.5);
    const pace = 1 - Math.min(H.turnLoss, Math.max(0, Math.abs(fwd) - H.turnFrom) / H.turnFade);
    const most = (loose && grounded ? DRIFT.turn : H.turn) * pace * grip * (rolling ? 1 : 0.35);
    let w = -this.steer * most * Math.sign(fwd || 1);
    // a slide swings only so far round: it never becomes a spin
    if (loose && grounded) { const a = Math.atan2(Math.abs(slip), Math.max(1, fwd)); if (a > H.slideMax && w * slip < 0) w *= Math.max(0, 1 - (a - H.slideMax) * 3); }
    if (H.assist && !this.onRails && rolling) w = this.assist.turn(dt, w, most, inp.steer, fwd, this, world, loose || inp.brake > 0);
    else this.assist.cornering = false;
    if (w !== 0) this.turnTo(world, this.yaw + w * dt);

    // velocity bends towards the heading; a loose rear lets it slide (the drift)
    const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw);
    if (rolling) {
      // split the velocity along the new heading: the engine and brakes change the forward
      // part, the tyres eat the sideways part (slowly with the handbrake or a kick: the drift)
      const nrx = nfz, nrz = -nfx;
      let vf = this.vx * nfx + this.vz * nfz;
      let vl = this.vx * nrx + this.vz * nrz;
      vf += fwd - fwd0;
      const g = inp.handbrake ? DRIFT.grip : this.kickT > 0 ? DRIFT.kickGrip : H.grip;
      const lost = vl * (1 - Math.exp(-g * dt));
      vl -= lost;
      // a slide keeps most of its pace: part of the sideways speed turns into forward speed
      if (vf >= 0 && !(inp.brake > 0)) vf += Math.abs(lost) * 0.45;
      if (inp.handbrake) { const f = Math.pow(0.72, dt); vf *= f; vl *= f; }
      this.vx = nfx * vf + nrx * vl;
      this.vz = nfz * vf + nrz * vl;
    }
    const lateral = Math.abs(this.vx * nfz - this.vz * nfx);
    // (once sliding it is the pace that counts, however far round the nose is)
    const pacey = this.slideT > 0.2 ? len(this.vx, this.vz) : Math.abs(fwd);
    this.drifting = grounded && pacey > DRIFT.minSpeed && lateral > (loose || (this.drifting && this.slideT > 0.2) ? DRIFT.from : DRIFT.fromGrip);
    if (this.drifting) { this.slideT += dt; if (loose) this.looseT += dt; }
    else {
      // out of a slide worth the name: it pays back a push (when the handbrake is let go, not before)
      if (this.looseT > DRIFT.boostFrom && inp.throttle > 0 && grounded && !loose) {
        const push = Math.min(DRIFT.boostMax, this.looseT * DRIFT.boost);
        this.vx += nfx * push; this.vz += nfz * push; this.dashT = Math.max(this.dashT, DRIFT.boostTime); ev.slingshot = push;
      }
      this.slideT = 0; if (!loose) this.looseT = 0;
    }

    const ox = this.x, oz = this.z;
    const hit = this.move(dt, inp, world);
    this.fly(dt, world, ox, oz, Math.abs(inp.steer) > 0.3 || inp.brake > 0);
    this.watchStuck(dt, inp, world);
    return hit;
  }

  /** Turn the nose; if a corner of the cab would go into a wall, ease the cab off it. */
  private turnTo(world: Solid, yaw: number): boolean {
    if (this.fits(world, this.x, this.z, yaw)) { this.yaw = yaw; return true; }
    if (!this.clear(world, this.x, this.z, yaw)) return false;
    this.x = this.outX; this.z = this.outZ; this.yaw = yaw;
    return true;
  }

  /**
   * The shortest way out of a wall for a cab at this pose: the free spot goes to (outX, outZ) and
   * the direction to (nx, nz). Clipping the corner of a building by a finger's width is then a
   * finger's width to the side, not a head-on crash. False when there is none close by.
   */
  private clear(world: Solid, x: number, z: number, yaw: number): boolean {
    this.wallNormal(world, x, z, yaw);
    const px = this.nx, pz = this.nz, square = Math.abs(px) < 0.12 || Math.abs(pz) < 0.12, curved = world.curved?.(x, z) ?? false;
    for (let s = 0.05; s < 0.7; s *= 1.7) {
      let best = 1e9, bx = 0, bz = 0;
      for (let i = curved || square ? -1 : 0; i < 4; i++) {
        if (curved && i >= 0 && best < 1e9) break;
        const nx = i < 0 ? px : i === 0 ? 1 : i === 1 ? -1 : 0, nz = i < 0 ? pz : i === 2 ? 1 : i === 3 ? -1 : 0;
        if (!this.fits(world, x + nx * s, z + nz * s, yaw)) continue;
        const against = Math.max(0, -(this.vx * nx + this.vz * nz)); // what it would cost
        if (against < best) { best = against; bx = nx; bz = nz; }
      }
      if (best < 1e9) { this.nx = bx; this.nz = bz; this.outX = x + bx * s; this.outZ = z + bz * s; return true; }
    }
    this.nx = px; this.nz = pz;
    return false;
  }
  private outX = 0;
  private outZ = 0;

  /**
   * Move in short sub-steps. A wall takes the part of the speed that goes into it and leaves the
   * rest: the cab slides along, and its nose comes round to run with the wall. True when it was a
   * real knock.
   */
  private move(dt: number, inp: DriveInput, world: Solid): boolean {
    const H = this.H, ev = this.events, n = Math.max(1, Math.ceil((len(this.vx, this.vz) * dt) / STEP)), h = dt / n;
    let hit = false, touched = false;
    for (let i = 0; i < n; i++) {
      if (this.fits(world, this.x + this.vx * h, this.z + this.vz * h, this.yaw)) { this.x += this.vx * h; this.z += this.vz * h; continue; }
      const out = this.clear(world, this.x + this.vx * h, this.z + this.vz * h, this.yaw);
      const sp = len(this.vx, this.vz), vn = this.vx * this.nx + this.vz * this.nz;
      if (out) { this.x = this.outX; this.z = this.outZ; }
      if (vn < 0) {
        const into = -vn, first = this.t - this.wallAt > 0.25;
        // a knock gives a little back; a brush gives nothing
        const back = into > 6 ? 1.18 : 1;
        this.vx -= back * vn * this.nx; this.vz -= back * vn * this.nz;
        const keep = first ? 1 - Math.min(H.grazeMax, into * H.graze) : Math.exp(-0.5 * h);
        this.vx *= keep; this.vz *= keep;
        if (into > ev.impact) { ev.impact = into; ev.graze = into < sp * 0.5; }
        if (into > 4) { hit = true; this.dashT = 0; this.looseT = 0; this.comeback = H.comeback; }
      }
      this.wallAt = this.t; touched = true;
      if (!out) {
        // nose and tail both against something: the speed goes, and turning (or the rescue) gets it out
        const k = Math.exp(-14 * h); this.vx *= k; this.vz *= k;
      }
    }
    // the nose comes round to run along the wall (backing up, the tail does): the way it was
    // sliding, or the way it is being steered, or where there is more room
    if (touched || this.t - this.wallAt < 0.3) {
      const back = this.speed < -0.3 || (inp.brake > 0 && !(inp.throttle > 0)), q = back ? -1 : 1;
      const fx = Math.sin(this.yaw) * q, fz = Math.cos(this.yaw) * q, into = -(fx * this.nx + fz * this.nz);
      if (into > 0.02 && (inp.throttle > 0 || inp.brake > 0) && (!back || Math.abs(this.speed) < ENGINE.topReverse + 1)) {
        const tx = -this.nz, tz = this.nx; // along the wall, one way
        let side = fx * tx + fz * tz;
        if (Math.abs(side) < 0.5) side = Math.abs(inp.steer) > 0.2 ? -inp.steer * (tx * fz - tz * fx) : this.openSide(world, tx, tz);
        const s = side >= 0 ? q : -q, d = wrapAngle(Math.atan2(tx * s, tz * s) - this.yaw), most = (into > 0.8 ? 4.2 : 5.5) * dt;
        this.turnTo(world, this.yaw + Math.max(-most, Math.min(most, d)));
      }
    }
    return hit;
  }
  private wallAt = -9;

  /** Which way along a wall there is more room. */
  private openSide(world: Solid, tx: number, tz: number): number {
    const x = this.x + this.nx * 0.8, z = this.z + this.nz * 0.8;
    for (let a = 1.5; a < 24; a += 1.5) {
      const p = world.drivable(x + tx * a, z + tz * a), m = world.drivable(x - tx * a, z - tz * a);
      if (p !== m) return p ? 1 : -1;
    }
    return 1;
  }

  /** The way out of whatever stands at this pose, as a unit vector in (nx, nz). */
  private wallNormal(world: Solid, x: number, z: number, yaw: number): void {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let sx = 0, sz = 0;
    for (let i = 0; i < 6; i++) {
      const a = i < 2 ? 1.2 : i < 4 ? 0 : -1.2, b = i & 1 ? -0.55 : 0.55;
      const px = x + fx * a + fz * b, pz = z + fz * a - fx * b;
      if (this.open(world, px, pz)) continue;
      for (let k = 0; k < PROBES; k++) {
        const c = PROBE_X[k], d = PROBE_Z[k];
        if (this.open(world, px + c * 0.8, pz + d * 0.8)) { sx += c; sz += d; }
        if (this.open(world, px + c * 1.6, pz + d * 1.6)) { sx += c * 0.5; sz += d * 0.5; }
      }
    }
    const l = len(sx, sz);
    if (l > 0.3) {
      this.nx = sx / l; this.nz = sz / l;
      // the city's walls run north-south or east-west: do not let a doorway tilt them
      if (Math.abs(this.nx) > 0.94) { this.nx = Math.sign(this.nx); this.nz = 0; } else if (Math.abs(this.nz) > 0.94) { this.nz = Math.sign(this.nz); this.nx = 0; }
      return;
    }
    const v = len(this.vx, this.vz);
    if (v > 0.2) { this.nx = -this.vx / v; this.nz = -this.vz / v; } else { this.nx = -fx; this.nz = -fz; }
  }

  private open(world: Solid, x: number, z: number): boolean {
    return world.drivable(x, z) && !(world.solidTop && world.solidTop(x, z) > this.y + 0.6);
  }

  /** Ramps, hills and jumps. */
  private fly(dt: number, world: Solid, ox: number, oz: number, asked: boolean): void {
    const ev = this.events;
    const ground = world.groundAt ? world.groundAt(this.x, this.z) : 0;
    const ramp = world.rampAt ? world.rampAt(this.x, this.z) : ground;
    // how fast the street rises under the cab right now: the slope a moment ahead, times the speed
    const LOOK = 0.05;
    const rate = world.groundAt ? (world.groundAt(this.x + this.vx * LOOK, this.z + this.vz * LOOK) - ground) / LOOK : 0;
    const jumped = len(this.x - ox, this.z - oz) > Math.max(3, len(this.vx, this.vz) * dt * 2); // put somewhere (unstuck)
    if (!this.settled || jumped) { this.lastGround = ground; this.lastRamp = ramp; this.lastRate = rate; this.settled = true; }
    this.ground = ground;
    if (this.airborne) {
      this.vy -= (this.crestFly ? CREST_GRAVITY * (asked ? ENGINE.dive : 1) : ENGINE.gravity) * dt;
      this.y += this.vy * dt;
      this.airT += dt;
      this.topY = Math.max(this.topY, this.y - ground);
      if (this.y <= ground) {
        ev.land = Math.min(1.5, Math.max(0.2, (rate - this.vy) / 9));
        if (ev.land < 0.35 && this.airT < 0.3) ev.land = 0; // a little hop over a crest: no thump
        ev.air = this.airT; ev.height = this.topY;
        this.y = ground; this.vy = 0; this.airborne = false; this.airT = 0; this.crestFly = false;
        // the tyres bite straight: it lands going where it points, as near as makes no difference
        if (this.H.assist) {
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), f = this.vx * fx + this.vz * fz;
          if (f > 0) { this.vx += (fx * f - this.vx) * 0.6; this.vz += (fz * f - this.vz) * 0.6; }
        }
      }
    } else {
      // leaving a ramp's lip at speed (the surface drops away faster than it would fall)
      const rise = (ramp - this.lastRamp) / dt;
      if (rise > 0) this.rise = rise;
      const crest = this.lastRate - rate;
      if (ramp < this.lastRamp - 0.002 && this.lastRamp > 0.35 && this.lastRamp >= this.peak - 0.02 && Math.abs(this.speed) > 7) {
        // off the lip with the ramp's own climb rate, plus an arcade kick
        this.airborne = true; this.airT = 0; this.crestFly = false;
        this.vy = Math.min(11, Math.max(3.5, Math.max(this.rise, Math.abs(this.speed) * 0.26) * 1.2));
        this.y = this.lastGround; this.topY = Math.max(0, this.y - ground);
        ev.launch = true;
      } else if (crest > CREST_G * dt && Math.abs(this.speed) > this.H.crestSpeed && ramp === 0 && !(asked && this.H.assist)) {
        // over the top of a steep San Francisco street: the road falls away faster than the
        // cab would (its climb rate drops faster than CREST_G), so it flies, carrying the climb
        // it had plus an arcade kick that grows with the speed and with how sharp the crest is
        const sp = Math.abs(this.speed);
        const drop = this.lastRate - this.rateAhead(world, ground, 0.22);
        this.airborne = true; this.airT = 0; this.crestFly = true;
        this.vy = Math.min(12, Math.max(0, this.lastRate) * 1.1 + Math.max(0, drop) * 0.35 + Math.max(0, sp - 14) * 0.18);
        this.y = Math.max(ground, this.lastGround); this.topY = 0;
        ev.launch = this.vy > 4;
      } else this.y = ground;
      if (ramp <= 0.01) { this.rise = 0; this.peak = 0; } else this.peak = Math.max(this.peak, ramp);
    }
    this.lastGround = ground;
    this.lastRamp = ramp;
    this.lastRate = rate;
  }

  /** Average climb rate of the street over the next `t` seconds at the present speed (m/s). */
  private rateAhead(world: Solid, ground: number, t: number): number {
    if (!world.groundAt) return 0;
    return (world.groundAt(this.x + this.vx * t, this.z + this.vz * t) - ground) / t;
  }

  /**
   * Pushing on and going nowhere (whatever holds it: a wall, a corner, a tow truck): after a
   * moment the cab is steered back onto the street, facing along it.
   */
  private watchStuck(dt: number, inp: DriveInput, world: Solid): void {
    if (this.airborne) { this.anchorX = this.x; this.anchorZ = this.z; this.stuckT = 0; return; }
    const wedged = !this.fits(world, this.x, this.z, this.yaw);
    if (len(this.x - this.anchorX, this.z - this.anchorZ) > RESCUE.move) { this.anchorX = this.x; this.anchorZ = this.z; this.stuckT = 0; }
    // (at rest with the brake on is parked, not stuck, until the reverse has had its turn)
    else if (inp.throttle > 0 || (inp.brake > 0 && this.restT > ENGINE.reverseWait)) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);
    if (wedged && this.unstick(world)) { this.events.unstuck = true; this.stuckT = 0; return; }
    if (this.stuckT < RESCUE.after) return;
    this.stuckT = 0;
    const again = this.t - this.savedAt < RESCUE.again && len(this.x - this.savedX, this.z - this.savedZ) < RESCUE.near;
    if (!(again && this.rescuePose(world, true)) && !this.rescuePose(world, false)) return;
    this.savedAt = this.t; this.savedX = this.x; this.savedZ = this.z;
    this.events.unstuck = true;
    this.from.x = this.x; this.from.z = this.z; this.from.yaw = this.yaw;
    this.glideT = RESCUE.glide; this.vx = 0; this.vz = 0; this.dashT = 0; this.kickT = 0; this.steer = 0;
  }

  /** Where to put a stuck cab: a clear stretch of street near it, facing along it (the way it was facing, more or less). */
  private rescuePose(world: Solid, street: boolean): boolean {
    const st = newStreet(), best = this.to;
    let score = 1e9;
    for (let r = 2; r <= (street ? RESCUE.far : 10); r += 1) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
      streetAt(x, z, this.yaw, st);
      if (street && (!st.kind || Math.abs(st.off) > ROAD_W / 2)) continue;
      for (let q = 0; q < 4; q++) {
        const yaw = (st.kind ? st.yaw : this.yaw) + q * Math.PI / 2;
        if (!this.fits(world, x, z, yaw)) continue;
        // room to drive off, not too far, not on a truck, the nose turned as little as it takes
        const fx = Math.sin(yaw), fz = Math.cos(yaw);
        let room = 0; for (let m = 2; m <= 14; m += 2) { if (!this.open(world, x + fx * m, z + fz * m)) break; room = m; }
        const c = r * 0.5 + (14 - room) * 0.8 + (q === 0 ? 0 : q === 2 ? 4 : 1.5) + (world.rampAt && world.rampAt(x, z) > 0 ? 20 : 0) + (st.kind ? Math.abs(st.off) * 0.35 : 3);
        if (c < score) { score = c; best.x = x; best.z = z; best.yaw = yaw; }
      }
    }
    if (score < 1e8) return true;
    return false;
  }

  /** Taking a wedged cab back to the street: half a second, smooth, over whatever held it. */
  private glide(dt: number, world: Solid): void {
    this.glideT = Math.max(0, this.glideT - dt);
    const u = 1 - this.glideT / RESCUE.glide, k = u * u * (3 - 2 * u), a = this.from, b = this.to;
    this.x = a.x + (b.x - a.x) * k; this.z = a.z + (b.z - a.z) * k; this.yaw = a.yaw + wrapAngle(b.yaw - a.yaw) * k;
    this.ground = world.groundAt ? world.groundAt(this.x, this.z) : 0;
    this.y = this.ground; this.vy = 0; this.airborne = false; this.settled = false; this.drifting = false; this.slideT = 0;
    if (this.glideT <= 0) {
      const out = 4; this.vx = Math.sin(this.yaw) * out; this.vz = Math.cos(this.yaw) * out;
      this.anchorX = this.x; this.anchorZ = this.z; this.comeback = this.H.comeback; this.restT = 0;
    }
  }

  /** Front, middle and back of the car, both sides. */
  fits(world: Solid, x: number, z: number, yaw: number): boolean {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
    for (let i = 0; i < 6; i++) {
      const a = i < 2 ? 1.2 : i < 4 ? 0 : -1.2, b = i & 1 ? -0.55 : 0.55;
      const px = x + fx * a + rx * b, pz = z + fz * a + rz * b;
      if (!world.drivable(px, pz)) return false;
      // a truck standing in the way, well above the cab (driving up its bed is fine); only the
      // leading end and the middle count, so a cab that lands with its tail over a truck rolls on
      if (world.solidTop && (i < 4 ? this.speed >= 0 || i >= 2 : this.speed < 0) && world.solidTop(px, pz) > this.y + 0.6) return false;
    }
    return true;
  }

  /**
   * Find the closest pose that fits (same heading first, then turned towards the open
   * side) in growing rings around the cab, and put it there, slowed down.
   */
  unstick(world: Solid): boolean {
    for (let r = 0.5; r <= 9; r += 0.5) {
      const steps = Math.max(8, Math.round(r * 6));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r;
        for (const dy of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
          if (this.fits(world, x, z, this.yaw + dy)) {
            this.x = x; this.z = z; this.yaw += dy;
            this.vx *= 0.2; this.vz *= 0.2; this.dashT = 0;
            return true;
          }
        }
      }
    }
    return false;
  }

  /** Bounce off another car (a circle). Never into a wall: a push that would is cancelled. */
  push(ox: number, oz: number, r: number): boolean {
    if (this.y - this.ground > 1.4) return false; // flying over it
    const dx = this.x - ox, dz = this.z - oz, d = len(dx, dz);
    if (!(d <= r) || d < 0.001) return false;
    const nx = dx / d, nz = dz / d;
    const px = this.x, pz = this.z;
    this.x = ox + nx * r;
    this.z = oz + nz * r;
    if (this.solid && !this.fits(this.solid, this.x, this.z, this.yaw)) { this.x = px; this.z = pz; }
    const vn = this.vx * nx + this.vz * nz;
    if (vn < 0) { this.vx -= 1.6 * vn * nx; this.vz -= 1.6 * vn * nz; this.vx *= 0.6; this.vz *= 0.6; }
    this.bump = 0;
    return true;
  }

  /**
   * Bounce off something big and moving (the tram): out along (nx, nz) by `depth`, and the
   * part of the velocity going into it, measured against its own velocity (tvx, tvz), turned
   * round. Returns the closing speed of the hit (0 when the two were already parting).
   */
  shove(nx: number, nz: number, depth: number, tvx: number, tvz: number): number {
    const px = this.x, pz = this.z;
    this.x += nx * depth; this.z += nz * depth;
    if (this.solid && !this.fits(this.solid, this.x, this.z, this.yaw)) { this.x = px; this.z = pz; }
    const rel = (this.vx - tvx) * nx + (this.vz - tvz) * nz;
    if (rel >= 0) return 0;
    this.vx -= 1.35 * rel * nx; this.vz -= 1.35 * rel * nz;
    this.vx *= 0.75; this.vz *= 0.75;
    this.bump = 0;
    return -rel;
  }

  /** The map the cab drives on, for push() to respect walls. */
  solid: Solid | null = null;
}
