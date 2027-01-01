/* When each thing happens while the vault opens. Pure numbers: a plan and a moment in,
   positions out. The plan comes from the music, so what is seen lands on the beat. */
import { ARC, END, START, sectorOf, wheelOf } from './gears';
import { BULBS } from './places';

/** Delays in ms from the moment of asking; `spin` is how long the wheel turns. Same shape as the plan of the score. */
export interface Plan {
  wheel: number; spin: number; bolts: readonly number[];
  leak: number; unseal: number; flood: number; submerged: number; black: number; reveal?: number;
}
export const LONG: Plan = { wheel: 0, spin: 3273, bolts: [1442, 2019, 2596, 3173], leak: 3462, unseal: 4038, flood: 4904, submerged: 6058, black: 6923, reveal: 7500 };
export const SHORT: Plan = { wheel: 0, spin: 1542, bolts: [577, 865, 1154, 1442], leak: 1442, unseal: 1731, flood: 2019, submerged: 2308, black: 2596, reveal: 2885 };
export const CALM_MS = 1100;
export const BOLTS = 4;
export type Cue = 'wheel' | 'bolt' | 'leak' | 'unseal' | 'flood' | 'submerged' | 'black';
/** Every cue with its moment in seconds, in order. 'bolt' comes once per bolt. */
export const cues = (p: Plan): [number, Cue][] => ([[p.wheel, 'wheel'], ...p.bolts.map((b) => [b, 'bolt']), [p.leak, 'leak'], [p.unseal, 'unseal'], [p.flood, 'flood'], [p.submerged, 'submerged'], [p.black, 'black']] as [number, Cue][])
  .map(([t, c]): [number, Cue] => [t / 1000, c]).sort((a, b) => a[0] - b[0]);

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (a: number, b: number, t: number) => { const x = clamp((t - a) / Math.max(1e-3, b - a)); return x * x * (3 - 2 * x); };
/** Something heavy that arrives and quivers: 0 before, then a dying wave. */
const ring = (t: number, hz: number, fade: number) => (t <= 0 ? 0 : Math.exp(-t * fade) * Math.sin(t * hz));

export interface Pose {
  /** Radians. The bolts follow from the wheel, see gears.ts. */ wheel: number; leaf: number;
  /** Seconds since each bolt struck its stop, or a large number. */ struck: number[];
  /** Seconds since the last blow that shakes the room. */ shock: number;
  /** Pressure on the dials, 0..1; steam from the valves; seconds the liquid in the tubes runs ahead. */ dials: number; steam: number; boil: number;
  /** Swing of the hanging lamps, radians: along X and along Z. */ sway: [number, number];
  leak: number; lights: number;
  /** Lamps of the passage, and every bulb of the sill: 1 lit, 0 drowned. */ tunnel: number; bulbs: number[];
  /** What pours from the round mouth, twice: first the sheet over the sill, then the whole mass. Nose (m from the
   *  wall, negative inside), how full the mouth is, speed (m/s), strength. */ nose: [number, number]; fill: [number, number]; speed: [number, number]; body: [number, number];
  /** On the floor: how far it got (m), depth (m), violence 0..1. */ front: number; level: number; power: number;
  /** How much of the picture is under water, 0..1.2, and how dark it is. */ line: number; black: number;
  /** Camera: metres back (negative: closer), shake 0..1. */ back: number; shake: number;
}
export const rest = (): Pose => ({ wheel: 0, leaf: 0, struck: [99, 99, 99, 99], shock: 99, dials: 0.12, steam: 0, boil: 0, sway: [0, 0], leak: 0, lights: 1, tunnel: 1, bulbs: Array.from({ length: BULBS.n }, () => 1), nose: [-20, -20], fill: [0, 0], speed: [2, 8], body: [0, 0], front: -1, level: 0, power: 0, line: 0, black: 0, back: 0, shake: 0 });

/** Sector angle while the wheel is worked: it strains, gives, gathers speed, takes the bolts one by one and hits its stop. */
function sectorAt(t: number, from: number, hits: readonly number[]) {
  const quarter = Math.PI / 2, last = hits[hits.length - 1] + 0.1;
  if (t <= from) return START;
  if (t >= last) return END - 0.05 * ring(t - last, 30, 11);
  // knots: start, every strike, the stop; cubic between them so the speed never jumps
  const k = [from, ...hits, last], v = [START, ...hits.map((_, i) => i * quarter + ARC), END], speed = (i: number) => (i === 0 ? 0 : i === k.length - 1 ? (v[i] - v[i - 1]) / (k[i] - k[i - 1]) : (v[i + 1] - v[i - 1]) / (k[i + 1] - k[i - 1]));
  let i = 0; while (t > k[i + 1]) i++;
  const h = k[i + 1] - k[i], x = (t - k[i]) / h, a = speed(i) * h, b = Math.min(speed(i + 1) * h, 2.9 * (v[i + 1] - v[i])), y = v[i] + (v[i + 1] - v[i]) * (3 * x * x - 2 * x * x * x) + a * (x - 2 * x * x + x * x * x) + b * (x * x * x - x * x);
  // the first pull: it moves a hair, stays, and comes back before it gives
  return i ? y : y + 0.035 * Math.sin(Math.PI * clamp(x / 0.3)) * (1 - x);
}
/** The whole film at second t. */
export function poseAt(t: number, plan: Plan, p: Pose): Pose {
  const S = (ms: number) => ms / 1000, w = S(plan.wheel), un = S(plan.unseal), fl = S(plan.flood), sub = S(plan.submerged), end = S(plan.black), lk = Math.min(S(plan.leak), un - 0.02);
  const hits = Array.from({ length: BOLTS }, (_, i) => S(plan.bolts[i] ?? plan.leak)), F = Math.max(0.24, sub - fl), stop = fl + 0.22 * F;
  p.wheel = wheelOf(sectorAt(t, w, hits));
  for (let k = 0; k < BOLTS; k++) p.struck[k] = t >= hits[k] ? t - hits[k] : 99;
  const turn = clamp((sectorOf(p.wheel) - START) / (END - START));
  // the seal breaks: the leaf jumps out a hand's breadth and hangs there; then it swings, slowly at first, and the water throws it on its stop
  const g = clamp((t - un) / (stop - un)), gone = ease(un, un + 0.5 * (stop - un), t);
  p.leaf = 0.03 * ease(lk, lk + 0.07, t) + 0.006 * ring(t - lk - 0.06, 42, 9) + 1.82 * Math.pow(g, 1.9) * (1.75 - 0.75 * g) - 0.05 * Math.abs(ring(t - stop, 17, 5));
  p.shock = 99; for (const h of [...hits, lk, stop]) if (t >= h) p.shock = Math.min(p.shock, t - h);
  // pressure climbs with the wheel, peaks at the leak and falls as the door gives
  p.dials = (0.12 + 0.66 * turn + 0.2 * ease(lk, lk + 0.15, t)) * (1 - 0.95 * gone) + 0.03 * ring(t - un, 20, 3);
  p.steam = ease(0.45, 0.95, turn) * (1 - ease(fl, fl + 0.6 * F, t)); p.boil = 2.6 * turn * turn + 3.2 * Math.max(0, t - lk);
  p.sway = [0, 0]; for (const [h, a] of [...hits.map((x) => [x, 0.016]), [lk, 0.045], [stop, 0.13]] as [number, number][]) { p.sway[0] += a * ring(t - h, 4.6, 0.9); p.sway[1] += a * 0.7 * ring(t - h, 5.1, 0.9); }
  p.leak = ease(lk, lk + 0.14, t) * (1 - ease(un + 0.25 * (fl - un), un + 0.8 * (fl - un), t));
  // two slow dips of the light, never a flash
  p.lights = 1 - 0.3 * dip(t, lk + 0.07) - 0.34 * dip(t, stop + 0.1) - 0.4 * ease(stop, sub, t);
  const f = (t - fl) / F, q = Math.max(0, f);
  p.tunnel = 1 - ease(-0.08, 0.14, f);
  const thin = ease(un - 0.05, un + 0.35 * (fl - un), t);
  p.nose = [-1.4 + 2.5 * thin, f < 0.14 ? -13 * (1 - clamp((f + 0.28) / 0.42)) : 11.4 * (f - 0.14)];
  p.fill = [0.17 * thin + 0.05 * gone, 0.35 + 0.65 * ease(-0.25, 0.1, f) - 0.24 * ease(0.3, 0.7, f)]; p.speed = [1.9 + 1.2 * gone, 9.2]; p.body = [thin * ease(lk, un, t), ease(-0.3, -0.26, f)];
  p.front = t < un ? -1 : 0.5 + 1.5 * ease(un, fl, t) + 6.5 * q + 7 * q * q; p.power = 0.28 * thin + 0.72 * ease(-0.1, 0.25, f);
  p.level = 0.09 * ease(un, fl, t) + 0.35 * ease(0.1, 0.6, f) + 1.3 * ease(0.62, 1.15, f);
  // from the free side to the hinge, one after another
  for (let k = 0; k < BULBS.n; k++) { const off = un + (fl - un) * 0.55 + (F * 0.55 + (fl - un) * 0.4) * (1 - k / (BULBS.n - 1)); p.bulbs[k] = 1 - ease(off, off + 0.07, t); }
  p.line = 1.25 * ease(0.55, 1.18, f); p.black = ease(sub + (end - sub) * 0.35, end - 0.03, t);
  // the eye leans towards the works while they turn and gives ground when the door does
  p.back = -3.1 * ease(w, hits[1], t) * (1 - ease(lk, un + 0.35 * (fl - un), t)) + 0.8 * ease(un, stop, t);
  let hit = 0; for (const s of p.struck) hit += 0.12 * Math.exp(-s * 9);
  p.shake = hit + (t > lk ? 0.25 * Math.exp(-(t - lk) * 6) : 0) + (t > stop ? 0.55 * Math.exp(-(t - stop) * 3) : 0) + 0.3 * ease(fl, sub, t) * (1 - ease(sub, end, t));
  return p;
}
const dip = (t: number, at: number) => Math.exp(-(((t - at) / 0.11) ** 2));
/** With less motion: a short turn of the wheel and a plain fade. */
export function calmAt(t: number, p: Pose): Pose { p.wheel = 1.1 * ease(0, 0.6, t); p.dials = 0.12 + 0.3 * ease(0, 0.6, t); p.black = ease(0.42, CALM_MS / 1000 - 0.05, t); return p; }
