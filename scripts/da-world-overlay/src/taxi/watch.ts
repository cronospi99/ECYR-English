/**
 * Taxi Rush — the eyes on the ride (ECYR, Dec 2026).
 *
 * Looks at the cab once a frame and tells events.ts what is going on: slides, jumps, knocks, the
 * wrong side of the road, the corner taken or missed, the shortcut, nearly there, time running
 * short, a lull. The dearer looks (the route, the traffic) are taken eight times a second. It also
 * keeps the assist informed of the next corner. No DOM and nothing allocated while nothing happens.
 */
import type { CarBody } from './car';
import type { Side, TaxiEvents } from './events';
import type { OtherCar } from './assist';
import { len, newStreet, streetAt, wrapAngle } from './assist';
import { ROAD_W, VX, HZ, avenueOf, gridRoad, streetOf } from './grid';
import { BAND, coastS } from './coast';

export interface RouteView { left: number; side: -1 | 0 | 1; metres: number; x: number; z: number; behind: boolean }
export interface RouteMap { ahead(x: number, z: number, heading: number, tx: number, tz: number, out: RouteView): RouteView }

/** What the game knows about the ride this frame. One object, filled in place. */
export interface Ride {
  /** Where the arrow points: the passenger to fetch, or the door (null: nowhere). */
  target: { x: number; z: number } | null;
  /** Somebody is aboard and has said where; which fare it is, the place's name and the seconds left. */
  fare: number;
  place: string;
  fareLeft: number;
  /** Nobody aboard: who is being fetched (0: nobody). */
  fetching: number;
  turbo: boolean;
  brake: boolean;
  traffic: readonly OtherCar[] | null;
  /** Somebody on foot near the cab's path (metres ahead; 99: nobody). */
  personAhead: number;
  personSide: Side;
}
export const newRide = (): Ride => ({ target: null, fare: 0, place: '', fareLeft: 0, fetching: 0, turbo: false, brake: false, traffic: null, personAhead: 99, personSide: 1 });

/** A knock this hard (m/s into it) is a hard crash; a scrape stays one below the other. */
export const HARD = 14;
const SCRAPE = 7;
/** Seconds between looks at the route and the traffic, and how many are kept to spot a shortcut (3 s). */
const LOOK = 0.125, KEEP = 24;
/** Metres saved over those three seconds that make a shortcut. */
const SAVED = 12;
/** Fare seconds left when the passenger starts to worry, and to panic. */
export const LOW = 12, LAST = 5.5;

export class Watch {
  /** The route to the target, as of the last look. */
  readonly route: RouteView = { left: 0, side: 0, metres: 99, x: 0, z: 0, behind: false };
  private readonly street = newStreet();
  private lookT = 0;
  private slide = 0;
  private slideSide: Side = 1;
  private told = false;
  private airT = 0;
  private big = false;
  private wasTurbo = false;
  private wasBrake = false;
  private wrongSide = 0;
  private off = 0;
  /* the way */
  private tx = NaN;
  private tz = NaN;
  private best = Infinity;
  private atNode = false;
  private nodeX = 0;
  private nodeZ = 0;
  private yawIn = 0;
  private leftIn = 0;
  private asked: -1 | 0 | 1 = 0;
  private odo = 0;
  private readonly lefts = new Float32Array(KEEP);
  private readonly odos = new Float32Array(KEEP);
  private kept = 0;
  /* the fare */
  private fare = 0;
  private near = false;
  private gone = false;
  private low = 0;
  private hailed = 0;

  constructor(private readonly events: TaxiEvents) {}

  reset(): void {
    this.lookT = 0; this.slide = 0; this.told = false; this.airT = 0; this.big = false; this.wasTurbo = false; this.wasBrake = false; this.wrongSide = 0; this.off = 0;
    this.fare = 0; this.near = false; this.gone = false; this.low = 0; this.hailed = 0; this.odo = 0;
    this.retarget(NaN, NaN);
  }
  private retarget(x: number, z: number): void { this.tx = x; this.tz = z; this.best = Infinity; this.atNode = false; this.kept = 0; this.route.side = 0; this.route.metres = 99; this.route.left = 0; }

  /** Once a frame, after the car has moved. */
  update(dt: number, car: CarBody, ride: Ride, map: RouteMap): void {
    const E = this.events, ev = car.events, sp = len(car.vx, car.vz);
    this.odo += sp * dt;

    // knocks and scrapes against what does not move
    if (ev.impact > 0) {
      if (ev.impact > HARD) E.emit('crashHard', { what: 'wall', speed: ev.impact });
      else if (ev.impact > 4 && !(ev.graze && ev.impact < SCRAPE)) E.emit('crash', { what: 'wall', speed: ev.impact });
      else if (ev.impact > 1.2 && sp > 6 && E.ready('scrape')) E.emit('scrape', { side: car.wallSide, speed: sp });
    }
    if (ev.unstuck) E.emit('stuck', {});

    // slides: told once they are more than a twitch
    if (car.drifting) {
      this.slide += dt;
      if (this.slide > 0.18 && !this.told) { this.told = true; this.slideSide = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw) >= 0 ? 1 : -1; E.emit('drift', { side: this.slideSide, speed: sp }); }
    } else if (this.slide > 0) {
      if (this.told && this.slide > 0.45) E.emit('driftEnd', { seconds: this.slide, push: ev.slingshot });
      this.slide = 0; this.told = false;
    }

    // the air
    if (ev.launch) E.emit('jump', { speed: sp, vy: car.vy, ramp: !car.offHill });
    if (car.airborne) {
      this.airT += dt;
      if (this.airT > 0.75 && !this.big) { this.big = true; E.emit('bigAir', { seconds: this.airT, height: car.air }); }
    } else { this.airT = 0; this.big = false; }
    if (ev.land > 0) E.emit('land', { strength: ev.land, air: ev.air, height: ev.height });

    // the pedals
    if (ev.dash) E.emit('boost', { kind: 'dash', speed: sp });
    else if (ev.slingshot > 3) E.emit('boost', { kind: 'drift', speed: sp });
    else if (ride.turbo && !this.wasTurbo && sp > 4) E.emit('boost', { kind: 'turbo', speed: sp });
    this.wasTurbo = ride.turbo;
    if (ride.brake && !this.wasBrake && car.speed > 15) E.emit('brake', { speed: car.speed });
    this.wasBrake = ride.brake;

    if (ride.personAhead < 14 && sp > 6 && E.ready('personNear')) E.emit('personNear', { metres: ride.personAhead, side: ride.personSide });

    this.theFare(ride, sp, car);

    // the corner coming up: the distance is kept fresh between looks
    const t = ride.target;
    if (t && (Math.abs(t.x - this.tx) > 0.1 || Math.abs(t.z - this.tz) > 0.1 || Number.isNaN(this.tx))) { this.retarget(t.x, t.z); this.lookT = 0; }
    else if (!t && !Number.isNaN(this.tx)) this.retarget(NaN, NaN);
    this.lookT -= dt;
    if (this.lookT <= 0) { this.lookT = LOOK; this.look(car, ride, map, sp); }
    const r = this.route;
    car.assist.turnIn = t && r.side !== 0 && !r.behind ? len(r.x - car.x, r.z - car.z) : 99;
  }

  private look(car: CarBody, ride: Ride, map: RouteMap, sp: number): void {
    const E = this.events, st = streetAt(car.x, car.z, car.yaw, this.street), ground = !car.airborne;

    // the wrong side of the road, with somebody coming
    if (ground && st.kind !== 0 && sp > 7 && st.off < (st.kind === 1 ? -1.3 : -1) && Math.abs(wrapAngle(car.yaw - st.yaw)) < 0.5) this.wrongSide += LOOK; else this.wrongSide = 0;
    if (this.wrongSide > 1.2 && E.ready('oncoming') && ride.traffic && this.somebodyComing(car, ride.traffic)) E.emit('oncoming', { seconds: this.wrongSide });

    // off the road: the pavements (crossing one is nothing), the squares and the sand
    const s = coastS(car.x, car.z), sand = s > BAND.rail, paved = s > -BAND.side ? s > BAND.road : st.kind !== 3 && !gridRoad(Math.floor(car.x), Math.floor(car.z));
    if (ground && sp > 6 && (sand || paved)) this.off += LOOK; else if (ground) this.off = 0;
    if (this.off > 1 && E.ready('offRoad')) E.emit('offRoad', { seconds: this.off, where: sand ? 'beach' : 'pavement' });

    if (Number.isNaN(this.tx)) return;
    const r = map.ahead(car.x, car.z, car.yaw, this.tx, this.tz, this.route);
    this.junction(car, r);

    // farther and farther from it
    if (r.left < this.best) this.best = r.left;
    else if (r.left > this.best + 34 && sp > 6) { this.best = r.left; if (ride.fare) E.emit('wrongWay', { metres: r.left }); }

    // less road than there was: they cut across something
    const i = this.kept % KEEP;
    if (this.kept >= KEEP) {
      const saved = this.lefts[i] - r.left - (this.odo - this.odos[i]);
      if (saved > SAVED && ride.fare && E.emit('shortcut', { saved })) this.kept = 0;
    }
    this.lefts[this.kept % KEEP] = r.left; this.odos[this.kept % KEEP] = this.odo; this.kept++;
    if (car.rescued) this.kept = 0;

    if (ride.fare && !this.near && r.left < 45) { this.near = true; E.emit('almostThere', { metres: r.left, left: ride.fareLeft, place: ride.place }); }
  }

  /** Crossing by crossing: did they go where the arrow said? */
  private junction(car: CarBody, r: RouteView): void {
    const nx = VX(avenueOf(car.x)) + ROAD_W / 2, nz = HZ(streetOf(car.z)) + ROAD_W / 2, d = len(nx - car.x, nz - car.z);
    if (!this.atNode) {
      if (d > 6.5 || coastS(car.x, car.z) > -BAND.side - 4) return;
      this.atNode = true; this.nodeX = nx; this.nodeZ = nz; this.yawIn = Math.round(car.yaw / (Math.PI / 2)) * (Math.PI / 2); this.leftIn = r.left;
      this.asked = !r.behind && r.side !== 0 && Math.abs(r.x - nx) < 1 && Math.abs(r.z - nz) < 1 ? r.side : 0;
      return;
    }
    if (len(this.nodeX - car.x, this.nodeZ - car.z) < 9.5) return;
    this.atNode = false;
    const turned = wrapAngle(car.yaw - this.yawIn), took = turned > 0.9 ? -1 : turned < -0.9 ? 1 : 0, cost = r.left - this.leftIn;
    if (this.asked !== 0 && took === this.asked) { if (cost < 0) this.events.emit('rightTurn', { side: took < 0 ? 1 : -1 }); }
    else if (cost > 4 && took !== this.asked) this.events.emit('wrongTurn', { asked: this.asked < 0 ? 'left' : this.asked > 0 ? 'right' : 'straight', metres: r.left });
  }

  private somebodyComing(car: CarBody, traffic: readonly OtherCar[]): boolean {
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    for (const o of traffic) {
      if (o.flying) continue;
      const dx = o.x - car.x, dz = o.z - car.z, along = dx * fx + dz * fz;
      if (along > 3 && along < 40 && Math.abs(dx * fz - dz * fx) < 1.7 && Math.cos(o.yaw - car.yaw) < -0.5) return true;
    }
    return false;
  }

  /** Hailing, setting off, the clock, and a word when it is quiet. */
  private theFare(ride: Ride, sp: number, car: CarBody): void {
    const E = this.events;
    if (ride.fare !== this.fare) { this.fare = ride.fare; this.near = false; this.gone = false; this.low = 0; }
    if (ride.fare) {
      if (!this.gone && sp > 5) { this.gone = true; E.emit('setOff', { place: ride.place, seconds: ride.fareLeft }); }
      const n = ride.fareLeft <= LAST ? 2 : ride.fareLeft <= LOW ? 1 : 0;
      if (n > this.low) E.emit('timeLow', { left: ride.fareLeft, last: n === 2 });
      this.low = n; // (seconds won at a light may bring it back up)
      if (this.gone && sp > 3 && E.time - E.lastAt > 9) E.emit('idleChat', { quiet: E.time - E.lastAt });
    } else if (ride.fetching && ride.fetching !== this.hailed && ride.target) {
      const dx = ride.target.x - car.x, dz = ride.target.z - car.z, d = len(dx, dz);
      if (d < 24 && (dx * car.vx + dz * car.vz) > 0 && sp > 1) { if (E.emit('greeting', { metres: d })) this.hailed = ride.fetching; }
    }
  }
}
