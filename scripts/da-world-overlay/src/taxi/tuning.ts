/**
 * Taxi Rush — every number that decides how the cab drives (ECYR, Dec 2026).
 *
 * One place to tune it. Units: metres of the game's map, seconds, radians; the speedometer shows
 * the speed × 5.4. After touching anything here run `node scripts/test-taxi-driving.mjs`
 * (add `--before a385edf` to see it next to the old handling).
 *
 * Two ways to drive. `easy` is the default, and the only one in a class round, so that everybody
 * plays the same: the players are learners of English of every age, reading or listening while
 * they drive. It never takes the wheel from a hand that is steering; it finishes what the hand
 * began (straightens up, stays in the lane, stops a corner at the street). `normal` is the bare
 * car, for whoever wants it.
 */
export type DriveLevel = 'easy' | 'normal';

export interface Handling {
  /** Fastest the nose turns with the wheel hard over (rad/s)... */
  turn: number;
  /** ...falling above `turnFrom` m/s by 1/`turnFade` per m/s, never by more than `turnLoss`. */
  turnFrom: number; turnFade: number; turnLoss: number;
  /** Seconds a key takes to turn the wheel all the way: at a crawl and at full speed; and to let go of it. */
  wheelSlow: number; wheelFast: number; wheelBack: number;
  /** How fast the tyres eat a sideways slide (1/s): the higher, the closer the cab follows its nose. */
  grip: number;
  /** Slowest speed (m/s) at which the cab flies over the top of a hill. */
  crestSpeed: number;
  /** Wheel hard over above this speed: the tyres scrub speed off (m/s²) down to it. A corner taken flat out still fits in the street. */
  cornerSpeed: number; scrub: number;
  /** ...and this much harder (×) in a corner the assist has recognised. */
  scrubCorner: number;
  /** Share of the speed along a wall that a graze takes, per m/s of impact, and its limit. */
  graze: number; grazeMax: number;
  /** Seconds of extra push after a knock, and how much of it (× the engine). */
  comeback: number; comebackPush: number;
  /** A brake held no longer than this counts as the tap of a Crazy Dash (s). */
  dashTap: number;
  /** ...and only below this speed (m/s): braking for a corner is not asking for a dash. */
  dashBelow: number;
  /** The most the cab swings round in a slide, from where it is going (rad): past it, it stops turning. */
  slideMax: number;
  /** The hands-off help: straightening, lanes, corners that stop at the street. */
  assist: boolean;
}

export const HANDLING: Record<DriveLevel, Handling> = {
  easy: {
    turn: 3.05, turnFrom: 12, turnFade: 42, turnLoss: 0.42,
    wheelSlow: 0.12, wheelFast: 0.2, wheelBack: 0.09,
    grip: 14, crestSpeed: 17.5, cornerSpeed: 11.5, scrub: 24, scrubCorner: 2.1,
    graze: 0.012, grazeMax: 0.18,
    comeback: 0.9, comebackPush: 0.7, dashTap: 0.26, dashBelow: 8, slideMax: 0.95, assist: true,
  },
  normal: {
    turn: 2.3, turnFrom: 8, turnFade: 50, turnLoss: 0.38,
    wheelSlow: 0.13, wheelFast: 0.26, wheelBack: 0.1,
    grip: 9.5, crestSpeed: 13, cornerSpeed: 14, scrub: 12, scrubCorner: 1,
    graze: 0.018, grazeMax: 0.3,
    comeback: 0.5, comebackPush: 0.4, dashTap: 0.4, dashBelow: 13, slideMax: 1.35, assist: false,
  },
};

/** The engine, the brakes and the air: the same for everybody. */
export const ENGINE = {
  accel: 17, accelBoost: 24, brake: 34, reverse: 10, topReverse: 9,
  /** Off the gas the cab slows by itself: a share of the speed per second plus a constant (m/s²). */
  coastShare: 0.45, coast: 4,
  /** Stopped with the brake held: this long at rest before reverse goes in (s). */
  reverseWait: 0.32,
  gravity: 24,
  /** Steering or braking in the air off a hill: the cab comes down this many times faster, to do as it is told. */
  dive: 2.6,
  /** Longest step of the simulation (s): a slow frame is cut into steps of this. */
  step: 1 / 60,
} as const;

/** Slides. A handbrake turn is quick to start; the longer it holds, the bigger the push when it ends. */
export const DRIFT = {
  turn: 3.7, grip: 1.5, kickGrip: 2.2,
  /** Sideways speed (m/s) above which the cab is sliding, with the handbrake (or a kick) and without. */
  from: 3, fromGrip: 5.5, minSpeed: 8,
  /** The push out of a slide held at least `boostFrom` seconds: m/s per second of it, up to `boostMax`. */
  boostFrom: 0.45, boost: 5, boostMax: 7, boostTime: 0.6,
} as const;

/** Hands off the wheel (easy only). */
export const ASSIST = {
  /** It waits this long after the wheel is let go, then comes in over `fade` (s). */
  wait: 0.05, fade: 0.18,
  /** Straightens to the street when the nose is within this of it (rad): the way it was being turned, or any way. */
  reach: 0.95, reachBack: 0.5,
  /** How hard (rad/s per rad) and at most (rad/s). */
  gain: 6, max: 2.6,
  /** Towards the lane: radians of nose per metre off it, and at most. */
  lane: 0.11, laneMax: 0.2,
  /** A side street counts as the corner being taken from this many metres before its middle (plus 0.12 s of speed). */
  cornerFrom: 9,
  /** ...with the wheel at least this far over (an analog stick or the touch strip; a key is always 1). */
  cornerHand: 0.5,
  /** The arrow's next corner is this near (m) and the turbo is off: the cab eases down towards `easeSpeed`, reached `easeNear` m before it. */
  easeFrom: 24, easeNear: 11, easeSpeed: 16, easeSlope: 0.7,
  /** Pressed late, a corner may be taken this much tighter than the wheel alone would (×), and the nose comes round this soon (s). */
  cornerTurn: 1.35, cornerIn: 0.08,
  /** The turn stops at the street for this long with the wheel still held (s), easing in over the last `holdFrom` (rad); then it goes on turning. */
  hold: 0.5, holdFrom: 0.42,
  /** Between corners the nose only leans as far as there is room, unless the wheel is held this long (s): a U-turn. */
  insist: 0.7,
  /** Slower car ahead in the lane, closer than this many seconds: the middle of the street instead. */
  overtake: 1.9,
} as const;

/** Held against something with the gas (or the reverse) on and going nowhere. */
export const RESCUE = {
  /** Not `move` metres away after this many seconds... */
  after: 1.05, move: 1.6,
  /** ...it is steered back onto the street in this many (s). */
  glide: 0.45,
  /** Stuck again this soon (s) and this near (m): whatever is there, it is not a way out. To the nearest street, this far at most (m). */
  again: 8, near: 16, far: 44,
} as const;

/** Picking up and dropping off: how near and how slow (Nov 2026: 4.2 m under 5 m/s, and 5.5 m under 6). */
export const FARE = { pickRadius: 6.5, pickSpeed: 8, dropRadius: 7.5, dropSpeed: 9 } as const;

/**
 * What each trick of a combo pays, by how many are in a row: $3, 4, 5, 6, 6… (Up to Dec 2026 it was
 * $1, 2, 3, 4, 5, 5…: the old cab, twitchy and always off its lane, brushed past twice as many cars,
 * flew off every hill and dashed by accident, and all that paid. Measured over 20 drives: $101 a
 * delivery then, $85 with the new handling, $102 with this.)
 */
export const comboPay = (n: number): number => Math.min(6, n + 2);

/** The thumb and the stick: how far (px) from the middle of the touch strip, and how far (0..1) on a stick, is nothing at all and is all the way. */
export const HANDS = { stripDead: 7, stripFull: 46, stickDead: 0.16, stickFull: 0.92, stickCurve: 1.35 } as const;

/** The chase camera. */
export const CAMERA = {
  /** How quickly it follows the cab and turns to look (1/s). */
  follow: 5, look: 7,
  /** It looks into the bend: radians per rad/s of turn, at most; and this much towards the arrow's corner when it is this near (m). */
  lead: 0.17, leadMax: 0.34, corner: 0.1, cornerFrom: 26,
  /**
   * A house or the crown of a tree between the camera and the cab (sight.ts): the camera comes in
   * along its line until it is `clear` metres in front of it, and rises as it comes so that it is
   * never nearer than `nearest` metres (`upright` times that on a phone held upright), turning down towards the cab (`tilt` of the way when it is
   * right above). `clear` leaves room for the awnings over the shops. In quickly, back out slowly (1/s).
   */
  clear: 1.9, nearest: 7, upright: 1.7, tilt: 0.85, comeIn: 7, goOut: 3.4,
  /** A post, a sign or a trunk in the way: below this speed (m/s) it steps aside, at most this far (m), this quickly (1/s). */
  stepBelow: 9, stepMax: 2.2, stepRate: 4.5,
  /** Shake of a knock or a landing (m) and roll in a slide (rad). */
  shake: 0.8, roll: 0.026, rollDrift: 0.06,
} as const;

const KEY = 'taxi.drive';
export function loadLevel(): DriveLevel {
  try { return localStorage.getItem(KEY) === 'normal' ? 'normal' : 'easy'; } catch { return 'easy'; }
}
export function saveLevel(l: DriveLevel): void {
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
}
