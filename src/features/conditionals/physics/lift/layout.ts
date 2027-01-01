/* THE measures of the Pressure Lift, for its movement, the scene and the interface.
   Metres, Y up, the front of the hotel looks towards +Z (the camera). No engine is loaded here. */
import type { LiftState } from '../../maps/lift';
import type { Kind } from '../../rules';

/* ---------- the building ---------- */

export const FLOOR = { lobby: 0, deck: 6 } as const;
export const DECK_THICKNESS = 0.35;
/** Inner space of the glass shaft: cabin on the left, counterweight on the right. */
export const SHAFT = { x0: -1.45, x1: 3.25, z0: -1.4, z1: 1.4, bottom: -0.6, top: 11.2 } as const;
/** Outer size; the origin of its row is the middle of its floor. */
export const CABIN = { width: 2.4, depth: 2.4, height: 2.7, x: 0, z: 0, hook: 2.95 } as const;
/** Glass tank; the origin of its row is the middle of its base. `water` = inner height of a full tank. */
export const TANK = { width: 1.2, depth: 1.5, height: 1.9, water: 1.6, x: 2.3, z: 0, hook: 2.2, base: 0.25 } as const;
/** The cable goes straight up from the cabin, over the wheel and straight down to the tank. */
export const WHEEL = { x: 1.15, y: 10.2, z: 0, radius: 1.15, width: 0.3 } as const;
export const GEAR = { x: -0.62, y: 10.2, z: 0.35, radius: 0.6 } as const;
/** The brake grips the cable of the cabin here: sparks come out of it. */
export const BRAKE = { x: 0, y: 9.35, z: 0.25 } as const;
/** Each door has two leaves that slide to the sides, in front of the cabin. */
export const DOOR = { width: 1.7, height: 2.3, z: 1.48, leaf: 0.85, slide: 0.8 } as const;
export const LEVER = { x: -2.25, y: 1.0, z: 1.9 } as const;
/** Generator panel with its three switches, pump, hand winch and bulkhead where the sea comes in. */
export const PLANT = { generator: [-7.4, 0, -0.6], panel: [-5.9, 1.45, -1.2], pump: [5.1, 0, -0.5], winch: [3.9, 0.9, 1.7], sea: [6.9, 2.2, -1.3] } as const;
export const ROOM = { x0: -8.6, x1: 8.6, z0: -3.2, z1: 6.2 } as const;

/* ---------- people ---------- */

type Spot = readonly [x: number, y: number, z: number, facing: number];
/** Two places per group on each floor; facing 0 = towards +Z. The first guard of the lobby stands at the lever. */
export const PEOPLE: Record<'lobby' | 'deck', Record<Kind, readonly [Spot, Spot]>> = {
  lobby: {
    X: [[-4.75, 0, 2.5, 0.6], [-4.05, 0, 3.5, 0.45]],
    Y: [[-2.75, 0, 2.3, 0.5], [-3.35, 0, 3.0, 0.5]],
    Z: [[3.55, 0, 3.2, -0.45], [4.4, 0, 2.5, -0.6]],
  },
  deck: {
    X: [[-5.6, 6, 2.7, 0.6], [-4.5, 6, 3.3, 0.4]],
    Y: [[-3.3, 6, 2.5, 0.4], [-2.3, 6, 3.2, 0.2]],
    Z: [[3.4, 6, 2.9, -0.4], [4.6, 6, 2.5, -0.6]],
  },
};
/** Places in the cabin (its own x, z) for 0, 1, 2 and 3 people: SEATS[how many]. */
export const SEATS: readonly (readonly (readonly [x: number, z: number])[])[] = [
  [], [[0, 0.1]], [[-0.55, 0.1], [0.55, 0.1]], [[-0.65, 0.35], [0.65, 0.35], [0, -0.55]],
];

/* ---------- what moves ---------- */

/** x y z, qx qy qz qw, visible: the same row as in the river. */
export const STRIDE = 8;
export const BODY = {
  cabin: 0, tank: 1, wheel: 2, gear: 3, lowerLeft: 4, lowerRight: 5, upperLeft: 6, upperRight: 7, lever: 8,
  /** Ends of the cable: draw hook -> wheel on each side. */
  cabinHook: 9, tankHook: 10,
} as const;
export const BODIES = 11;
/** Numbers that are not poses (see LiftPhysics.levels). */
export const LEVEL = {
  /** Height of the water in the lobby and depth inside the cabin (m). */
  lobby: 0, cabin: 1,
  /** 0..1: how full the tank is. */
  tank: 2,
  /** 0..1: light of each circuit. */
  pump: 3, brake: 4, light: 5,
  /** 0..1: how hard the brake grips, its sparks, the water falling from the tank and the one pumped into it. */
  grip: 6, sparks: 7, spill: 8, fill: 9,
  /** Speed of the cabin (m/s), for the sound and the camera. */
  speed: 10,
} as const;
export const LEVELS = 11;

/* ---------- the state at rest ---------- */

/** What changes from one state to another; everything drawn comes from these numbers. */
export const CHANNEL = { lift: 0, jam: 1, lower: 2, upper: 3, lobby: 4, cabin: 5, tank: 6, pump: 7, brake: 8, light: 9, grip: 10 } as const;
export const CHANNELS = 11;
export const WATER = { high: 0.47, low: 0.05, perTide: 0.006, cabin: 0.42 } as const;
const MARK = { empty: 0.04, half: 0.5, full: 1 } as const;
const GRIP = { rusted: 0, worn: 0.25, tight: 0.7 } as const;
export type Shown = Pick<LiftState, 'vars' | 'raftSide' | 'tides'>;

export function channelsOf(s: Shown, out = new Float64Array(CHANNELS)) {
  const v = s.vars, C = CHANNEL, up = s.raftSide === 1;
  out[C.lift] = up ? 1 : 0;
  out[C.jam] = v.cable === 'jammed' ? 1 : 0;
  out[C.lower] = !up && v.doors === 'bottom' ? 1 : 0;
  out[C.upper] = up || v.doors === 'top' ? 1 : 0;
  // Every tide leaves a little more water down there; it never goes over the thighs (0.62 m).
  out[C.lobby] = (v.lobby === 'high' ? WATER.high : WATER.low) + Math.min(25, s.tides) * WATER.perTide;
  out[C.cabin] = v.cabin === 'wet' ? WATER.cabin : 0;
  out[C.tank] = up ? MARK.empty : MARK[v.tank];
  for (const k of ['pump', 'brake', 'light'] as const) out[C[k]] = v.power.includes(k) ? 1 : 0;
  out[C.grip] = GRIP[v.brake] + (v.power.includes('brake') ? 0.3 : 0);
  return out;
}

/** What an event adds on top of the channels; all zero at rest. */
export interface Extra { bounce: number; sway: number; lever: number; sparks: number; spill: number; fill: number; speed: number }
export const still = (): Extra => ({ bounce: 0, sway: 0, lever: 0, sparks: 0, spill: 0, fill: 0, speed: 0 });
const TRAVEL = FLOOR.deck - FLOOR.lobby;

function row(out: Float32Array, i: number, x: number, y: number, z: number, roll = 0) {
  const o = i * STRIDE;
  out[o] = x; out[o + 1] = y; out[o + 2] = z;
  out[o + 3] = 0; out[o + 4] = 0; out[o + 5] = Math.sin(roll / 2); out[o + 6] = Math.cos(roll / 2); out[o + 7] = 1;
}
/** Poses and levels for these channels. Cabin and tank always share the same length of cable. */
export function pose(c: Float64Array, e: Extra, sag: number, out: Float32Array, levels: Float32Array) {
  const C = CHANNEL, travel = c[C.lift] * TRAVEL + e.bounce, roll = c[C.jam] * 0.035 + e.sway;
  const y = FLOOR.lobby + travel + c[C.jam] * 0.12 - sag, ty = TANK.base + TRAVEL - travel;
  row(out, BODY.cabin, CABIN.x, y, CABIN.z, roll);
  row(out, BODY.tank, TANK.x, ty, TANK.z, -e.sway * 0.6);
  const angle = -travel / WHEEL.radius;
  row(out, BODY.wheel, WHEEL.x, WHEEL.y, WHEEL.z, angle);
  row(out, BODY.gear, GEAR.x, GEAR.y, GEAR.z, (-angle * WHEEL.radius) / GEAR.radius);
  const lo = DOOR.leaf / 2 + c[C.lower] * DOOR.slide, up = DOOR.leaf / 2 + c[C.upper] * DOOR.slide;
  row(out, BODY.lowerLeft, -lo, FLOOR.lobby, DOOR.z); row(out, BODY.lowerRight, lo, FLOOR.lobby, DOOR.z);
  row(out, BODY.upperLeft, -up, FLOOR.deck, DOOR.z); row(out, BODY.upperRight, up, FLOOR.deck, DOOR.z);
  row(out, BODY.lever, LEVER.x, LEVER.y, LEVER.z, 0.45 - 0.9 * e.lever);
  // The hooks turn with what hangs from them.
  row(out, BODY.cabinHook, CABIN.x - Math.sin(roll) * CABIN.hook, y + Math.cos(roll) * CABIN.hook, CABIN.z);
  row(out, BODY.tankHook, TANK.x + Math.sin(e.sway * 0.6) * TANK.hook, ty + Math.cos(e.sway * 0.6) * TANK.hook, TANK.z);
  levels[LEVEL.lobby] = c[C.lobby]; levels[LEVEL.cabin] = c[C.cabin]; levels[LEVEL.tank] = c[C.tank];
  levels[LEVEL.pump] = c[C.pump]; levels[LEVEL.brake] = c[C.brake]; levels[LEVEL.light] = c[C.light];
  levels[LEVEL.grip] = Math.min(1, c[C.grip] + e.sparks * 0.5);
  levels[LEVEL.sparks] = e.sparks; levels[LEVEL.spill] = e.spill; levels[LEVEL.fill] = e.fill; levels[LEVEL.speed] = e.speed;
}
/** The whole scene of a state at rest: for loading, thumbnails or a still picture. */
export function canonicalPose(s: Shown, out = new Float32Array(BODIES * STRIDE), levels = new Float32Array(LEVELS)) {
  pose(channelsOf(s), still(), 0, out, levels);
  return { transforms: out, levels };
}
