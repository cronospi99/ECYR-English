/**
 * Taxi Rush — the cab against the other cars (ECYR, Dec 2026; it used to be inside mode.ts).
 *
 * The chaos of an arcade taxi: hit a car at speed and it goes flying while the cab ploughs on; slip
 * past one without touching it and that is a near miss; bump one slowly and the two just part. And
 * nobody gets boxed in: a car leaned on for a moment is shoved out of the way.
 * No DOM and nothing allocated, so the tests drive through the same traffic in Node.
 */
import type { CarBody } from './car';
import { len } from './assist';

export interface Bumper {
  x: number; z: number; yaw: number; len: number; wid: number; flying: boolean;
  /** When a near miss was last scored on it. */
  grazed: number;
  /** How long the cab has been leaning on it (s). */
  leaned?: number;
}

export const NONE = 0, TOUCH = 1, NEAR = 2, CRASH = 3;
export type Contact = typeof NONE | typeof TOUCH | typeof NEAR | typeof CRASH;

/** Slower than this (m/s) it is a bump, not a crash; a near miss needs this much. */
const CRASH_SPEED = 7, NEAR_SPEED = 13;
/** Leaning on a car with the gas down this long (s) sends it out of the way. */
const LEAN = 0.7;

/**
 * What happens between the cab and one car this frame. CRASH: the caller sends the car flying
 * (`knockX/knockZ`) and tells everybody; the cab has already paid for it.
 */
export function contact(car: CarBody, o: Bumper, time: number, dt: number, gas: boolean): Contact {
  if (o.flying || car.rescued) return NONE;
  const dx = car.x - o.x, dz = car.z - o.z;
  if (dx > 7 || dx < -7 || dz > 7 || dz < -7) return NONE;
  const sp = len(car.vx, car.vz), sn = Math.sin(o.yaw), co = Math.cos(o.yaw);
  const lx = Math.abs(dx * co - dz * sn), lz = Math.abs(dx * sn + dz * co), hx = o.wid / 2 + 0.62, hz = o.len / 2 + 1.0;
  if (car.air > 1.4) return NONE; // flying over it
  if (lx < hx && lz < hz) {
    if (sp > CRASH_SPEED) { crash(car, car.vx * 1.1, car.vz * 1.1); return CRASH; }
    car.push(o.x, o.z, Math.min(hx, hz) + 0.4);
    o.leaned = (o.leaned ?? 0) + dt;
    if (gas && o.leaned > LEAN) { o.leaned = 0; crash(car, Math.sin(car.yaw) * 6, Math.cos(car.yaw) * 6); return CRASH; }
    return TOUCH;
  }
  if (o.leaned) { if (lx < hx + 0.5 && lz < hz + 0.5 && gas) { o.leaned += dt; if (o.leaned > LEAN) { o.leaned = 0; crash(car, Math.sin(car.yaw) * 6, Math.cos(car.yaw) * 6); return CRASH; } } else o.leaned = 0; }
  if (sp > NEAR_SPEED && lx < hx + 1.5 && lz < hz + 0.6 && time - o.grazed > 2) { o.grazed = time; return NEAR; }
  return NONE;
}

/** Where the last CRASH sends the other car. */
export const knock = { x: 0, z: 0 };
function crash(car: CarBody, x: number, z: number): void { knock.x = x; knock.z = z; car.knocked(); }
