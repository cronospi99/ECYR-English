/**
 * Taxi Rush — the hand on the shoulder (ECYR, Dec 2026).
 *
 * The easy way of driving helps in the two moments where a beginner loses the cab, and nowhere else:
 *
 *  - a corner. They let go of the key a third of a second late and the cab ends up facing the
 *    shops. Here the turn stops by itself when the nose points down the new street, waits there
 *    half a second with the key still down, and goes on turning if they really meant a U-turn;
 *  - a straight. Hands off the wheel, the nose settles along the street and drifts towards the
 *    nearest free lane, round a slower car if there is room.
 *
 * With a hand on the wheel and no street to stop at it does nothing at all, and it never presses
 * the gas or the brake. No DOM, no three.js, nothing allocated: car.ts calls it every step and the
 * tests run it in Node.
 */
import { ASSIST as A } from './tuning';
import { HZ, J_MAX, J_MIN, K_MAX, K_MIN, MAX_X, MIN_X, MIN_Z, ROAD_W, TRAM_J, TRAM_K, VX, HWY_Z0, avenueOf, streetOf } from './grid';
import { BAND, COAST, coastPoint, coastS, coastU, type CoastPt } from './coast';

/** What the assist needs from the map (TaxiWorld has it all). */
export interface Roads {
  drivable(x: number, z: number): boolean;
  rampAt?(x: number, z: number): number;
}
/** What it needs to know of the traffic. */
export interface OtherCar { x: number; z: number; yaw: number; speed: number; flying: boolean }

/** The street under the cab, the way the cab is facing. */
export interface Street {
  /** 0 none (beach, pier, squares), 1 the grid, 2 Ocean Drive, 3 the highway. */
  kind: 0 | 1 | 2 | 3;
  /** Its direction, of the two (or four, at a crossing) the closest to the cab's heading. */
  yaw: number;
  /** Metres from its centre line, positive to the right of that direction. */
  off: number;
  /** How fast the direction turns per metre driven (the bend of Ocean Drive). */
  bend: number;
  /** The tram runs down the middle. */
  tram: boolean;
}
export const newStreet = (): Street => ({ kind: 0, yaw: 0, off: 0, bend: 0, tram: false });

const HALF_PI = Math.PI / 2, HALF_ROAD = ROAD_W / 2;
/** Road plus the pavements a cab may use. */
const REACH = HALF_ROAD + 2.1;
/** Length of (a, b). (Math.hypot hands back a boxed number each time: this runs every step.) */
export const len = (a: number, b: number): number => Math.sqrt(a * a + b * b);
export const wrapAngle = (a: number): number => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const CP: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
/** The highway's six lanes, as in world.ts (which cannot be imported from here: it builds the city). */
const HWY_MID = HWY_Z0 + 12.1;
const HWY_LANES = [2.6, 5.8, 9.0];

/** Fill `out` with the street at (x, z) that runs closest to `yaw`. */
export function streetAt(x: number, z: number, yaw: number, out: Street): Street {
  out.kind = 0; out.bend = 0; out.tram = false;
  const s = coastS(x, z);
  if (s > -BAND.side) {
    if (s > BAND.side + 1) return out;
    const u = coastU(x, z), p = coastPoint(u, 0, CP), y = Math.atan2(p.tx, p.tz), fwd = Math.abs(wrapAngle(y - yaw)) <= HALF_PI;
    out.kind = 2; out.yaw = fwd ? y : wrapAngle(y + Math.PI); out.off = fwd ? -s : s;
    // round the bend the direction turns to the right going east, back to the left going west
    if (x > COAST.CX && z < COAST.CZ) out.bend = (fwd ? -1 : 1) / (COAST.R + s);
    return out;
  }
  if (z > HWY_Z0 - 0.5) {
    const east = Math.sin(yaw) >= 0;
    if (Math.abs(Math.cos(yaw)) < 0.8) { out.kind = 3; out.yaw = east ? HALF_PI : -HALF_PI; out.off = east ? z - HWY_MID : HWY_MID - z; }
    return out;
  }
  if (x < MIN_X || x > MAX_X || z < MIN_Z) return out;
  const k = Math.max(K_MIN, Math.min(K_MAX, avenueOf(x))), j = Math.max(J_MIN, Math.min(J_MAX, streetOf(z)));
  const dx = x - (VX(k) + HALF_ROAD), dz = z - (HZ(j) + HALF_ROAD), onAv = Math.abs(dx) <= REACH, onSt = Math.abs(dz) <= REACH;
  if (!onAv && !onSt) return out;
  // at a crossing, whichever the nose is nearer to
  const av = onAv && (!onSt || Math.abs(Math.cos(yaw)) >= Math.abs(Math.sin(yaw)));
  out.kind = 1;
  if (av) { const n = Math.cos(yaw) >= 0; out.yaw = n ? 0 : Math.PI; out.off = n ? -dx : dx; out.tram = k === TRAM_K[0] || k === TRAM_K[1]; }
  else { const e = Math.sin(yaw) >= 0; out.yaw = e ? HALF_PI : -HALF_PI; out.off = e ? dz : -dz; out.tram = j === TRAM_J[0] || j === TRAM_J[1]; }
  return out;
}

/** Is there really a street that way? (Not the edge of the city, nor a park.) */
function leadsOn(roads: Roads, x: number, z: number, st: Street): boolean {
  const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), cx = x + fz * st.off, cz = z - fx * st.off; // (on its centre line)
  return st.kind !== 1 || (roads.drivable(cx + fx * 9, cz + fz * 9) && roads.drivable(cx + fx * 15, cz + fz * 15));
}

const GRID_TRACKS = [ROAD_W / 4, 0, -ROAD_W / 4], TRAM_TRACKS = [ROAD_W / 4, -ROAD_W / 4];
const COAST_TRACKS = [...BAND.lanes, ...BAND.lanes.map((v) => -v)];

export class DriveAssist {
  /** The street the cab is on, refreshed every step (the events read it too). */
  readonly street = newStreet();
  /** The cars around, to keep out of a lane that is taken (null: nobody). */
  cars: readonly OtherCar[] | null = null;
  /** Doing something right now (0..1), for whoever wants to show it. */
  active = 0;
  /** Metres to the next corner of the route on the arrow (99: none near): the game keeps it up to date. */
  turnIn = 99;
  /** Taking a corner into a street that is there: the tyres may scrub harder. */
  cornering = false;
  private hands = 0;
  private pressed = 0;
  private free = 9;
  private lastDir = 0;
  private held = 0;
  /** A corner was taken with this same press of the key: the next one needs another press (or insisting). */
  private rounded = false;
  private track = 0;
  private lookT = 0;
  /** Changing lanes because of a car, not to tidy up. */
  private urgent = false;
  /** The street being turned into: its direction and the line of its middle (9 = none). */
  private goal = 9;
  private goalX = 0;
  private goalZ = 0;

  reset(): void { this.hands = 0; this.pressed = 0; this.free = 9; this.lastDir = 0; this.held = 0; this.track = 0; this.lookT = 0; this.urgent = false; this.active = 0; this.goal = 9; this.rounded = false; this.cornering = false; this.turnIn = 99; }

  /** Coming up to the corner the arrow points at with the foot down: the cab eases to this speed by itself (m/s). */
  get easeTo(): number { return this.turnIn > A.easeFrom ? 99 : A.easeSpeed + Math.max(0, this.turnIn - A.easeNear) * A.easeSlope; }

  /**
   * The turn rate for this step (rad/s, + to the left), given the one the wheel asks for
   * (`most`: the one it could ask for, hard over).
   * `steer` is what the player is pressing (-1..1), `speed` the forward speed; `loose`: sliding on
   * purpose, or braking (they know what they are doing: only the corner's end is helped).
   */
  turn(h: number, wheel: number, most: number, steer: number, speed: number, car: { x: number; z: number; y: number; yaw: number }, roads: Roads, loose: boolean): number {
    const st = streetAt(car.x, car.z, car.yaw, this.street), d = st.kind ? wrapAngle(st.yaw - car.yaw) : 9;
    this.active = 0; this.cornering = false;
    if (Math.abs(steer) > 0.12) {
      const dir = steer < 0 ? 1 : -1; // (+ to the left, like the yaw)
      if (dir !== this.hands) { this.hands = dir; this.lastDir = dir; this.pressed = 0; this.held = 0; this.goal = 9; this.rounded = false; }
      this.free = 0; this.pressed += h;
      if (speed < 1.5 || st.kind !== 1) return wheel;
      // (a thumb leaning on the stick is changing lanes: a corner takes a hand that means it)
      const firm = Math.abs(steer) > A.cornerHand;
      if (!firm && Math.abs(steer) < A.cornerHand * 0.6) this.goal = 9;
      if (firm && this.goal === 9 && (!this.rounded || this.pressed > A.insist)) this.findCorner(st, d, dir, speed, car, roads);
      if (this.goal !== 9) return this.corner(h, wheel, most, dir, speed, car, loose);
      return loose ? wheel : this.rail(wheel, dir, d, speed, st);
    }
    this.hands = 0;
    this.free += h;
    if (!st.kind || speed < 2 || loose) return wheel;
    // hands off: along the street, the rest of the way round if it was nearly there
    const reach = d * this.lastDir > 0 ? A.reach : A.reachBack;
    if (Math.abs(d) > reach || !leadsOn(roads, car.x, car.z, st)) return wheel;
    const k = Math.min(1, Math.max(0, (this.free - A.wait) / A.fade));
    if (k <= 0) return wheel;
    this.lookT -= h;
    if (this.lookT <= 0) { this.lookT = 0.12; this.track = this.pickTrack(st, speed, car, roads); }
    // too far right of the lane: a little to the left (+)
    const far = this.urgent ? A.laneMax * 1.7 : A.laneMax, lean = Math.max(-far, Math.min(far, (st.off - this.track) * A.lane * (this.urgent ? 1.6 : 1)));
    const w = Math.max(-A.max, Math.min(A.max, (d + lean) * A.gain)) + st.bend * speed;
    this.active = k;
    return wheel + (w - wheel) * k;
  }

  /** Is there a street on the side being pressed, here or just ahead? Then that is the corner to take. */
  private findCorner(st: Street, d: number, dir: number, speed: number, car: { x: number; z: number; yaw: number }, roads: Roads): void {
    // half way round already: the street ahead of the nose; else the one a quarter turn to that side
    const g = wrapAngle(d * dir > 0.2 ? st.yaw : st.yaw + dir * HALF_PI), gx = Math.round(Math.sin(g)), gz = Math.round(Math.cos(g));
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw), look = 3;
    let cx: number, cz: number, ahead: number;
    if (gz) { cx = VX(Math.max(K_MIN, Math.min(K_MAX, avenueOf(car.x + fx * look)))) + HALF_ROAD; cz = car.z; ahead = (cx - car.x) * Math.sign(fx || 1); }
    else { cz = HZ(Math.max(J_MIN, Math.min(J_MAX, streetOf(car.z + fz * look)))) + HALF_ROAD; cx = car.x; ahead = (cz - car.z) * Math.sign(fz || 1); }
    if (ahead > A.cornerFrom + speed * 0.12 || ahead < -REACH) return;
    if (!roads.drivable(cx + gx * 9, cz + gz * 9) || !roads.drivable(cx + gx * 15, cz + gz * 15)) return;
    this.goal = g; this.goalX = cx; this.goalZ = cz; this.held = 0;
  }

  /** Round a corner: an arc that ends along the new street, wherever the key went down; there it stops a moment. */
  private corner(h: number, wheel: number, most: number, dir: number, speed: number, car: { x: number; z: number; yaw: number }, loose: boolean): number {
    const left = wrapAngle(this.goal - car.yaw) * dir; // still to turn (rad)
    if (left > 2.2) { this.goal = 9; return wheel; }
    this.active = 1;
    if (left < 0.1) {
      // there: wait for the hand to let go; then it is a turn right round, or just a lean
      this.held += h;
      if (this.held > A.hold || left < -0.6) { this.goal = 9; this.pressed = 0; this.rounded = true; }
      return dir > 0 ? Math.min(wheel, left * 9) : Math.max(wheel, -left * 9);
    }
    this.cornering = !loose;
    // how far ahead the new street's middle is; the arc that ends in its right-hand lane if that is
    // not too tight, or in the middle, or as tight as the cab can (the key went down late)
    const across = (this.goalX - car.x) * -Math.cos(this.goal) * dir + (this.goalZ - car.z) * Math.sin(this.goal) * dir;
    const full = most * A.cornerTurn, c = Math.max(0.05, 1 - Math.cos(left)), tight = speed / full, near = (across + (dir * ROAD_W) / 4) / c, mid = across / c;
    const r = near > tight ? near : mid > tight ? mid : tight;
    const w = Math.max(0.25 * most, speed / r) * Math.min(1, this.pressed / A.cornerIn);
    // over the last degrees it eases into the street's direction
    return dir * (left < A.holdFrom ? Math.min(w, left * 9) : w);
  }

  /** Between corners there is nothing to turn into: the nose leans to that side only as far as there is room, unless they insist. */
  private rail(wheel: number, dir: number, d: number, speed: number, st: Street): number {
    if (this.pressed > A.insist || speed < 6) return wheel;
    const room = Math.max(0, REACH - 1 + (dir > 0 ? st.off : -st.off)), most = Math.min(0.62, room / (speed * 0.5));
    const lean = -d * dir; // how far the nose already leans that way
    if (lean > 1.1) return wheel;
    const want = (most - lean) * 9;
    this.active = 1;
    return dir > 0 ? Math.min(wheel, want) : Math.max(wheel, -want);
  }

  /** The nearest lane with nobody in the way: metres right of the centre line. */
  private pickTrack(st: Street, speed: number, car: { x: number; z: number; y: number; yaw: number }, roads: Roads): number {
    const fx = Math.sin(st.yaw), fz = Math.cos(st.yaw), rx = -fz, rz = fx;
    let ramp = 0; // 1: the foot of a tow truck's bed ahead, 2: the truck's nose
    if (st.kind === 1 && !st.tram && roads.rampAt) {
      const cx = car.x - rx * st.off, cz = car.z - rz * st.off;
      if (roads.rampAt(car.x, car.z) > 0) return st.off; // on it: straight on
      for (let a = 1; a <= 17 && !ramp; a++) { const r = roads.rampAt(cx + fx * a, cz + fz * a); if (r > 0) ramp = r < 0.6 ? 1 : 2; }
      if (ramp === 1 && Math.abs(st.off) < 0.95) return 0; // lined up for the jump: help them hit it square
    }
    const list = st.kind === 1 ? (st.tram ? TRAM_TRACKS : GRID_TRACKS) : st.kind === 2 ? COAST_TRACKS : HWY_LANES;
    let best = st.off, bc = 1e9;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (ramp && t === 0) continue;
      let c = Math.abs(st.off - t) + (t < 0 ? (st.kind === 1 ? 2.8 : 5) : t === 0 ? 0.35 : 0) - (Math.abs(t - this.track) < 0.1 ? 0.5 : 0);
      if (c < bc && this.cars) c += this.taken(t, st, speed, car, fx, fz, rx, rz);
      if (c < bc) { bc = c; best = t; }
    }
    // somebody in the way right where the cab is going: a brisker move than a drift back to the lane
    this.urgent = Math.abs(st.off - best) > 0.9 && (st.off < -1 || (this.cars !== null && this.taken(st.off, st, speed, car, fx, fz, rx, rz) > 0));
    return best;
  }

  /** How bad a lane is for the cars in it: 0 clear, more the sooner the cab would reach one. */
  private taken(t: number, st: Street, speed: number, car: { x: number; z: number }, fx: number, fz: number, rx: number, rz: number): number {
    let worst = 0;
    for (const o of this.cars!) {
      const dx = o.x - car.x, dz = o.z - car.z;
      if (o.flying || dx > 45 || dx < -45 || dz > 45 || dz < -45) continue;
      const along = dx * fx + dz * fz;
      if (along < -2.5 || Math.abs(st.off + dx * rx + dz * rz - t) > 1.5) continue;
      const closing = speed - o.speed * Math.cos(o.yaw - st.yaw);
      if (along < 3.4) { worst = Math.max(worst, 4); continue; }
      if (closing <= 0) continue;
      const secs = (along - 3) / closing;
      if (secs < A.overtake) worst = Math.max(worst, 4 * (1 - secs / A.overtake) + 1);
    }
    return worst;
  }
}
