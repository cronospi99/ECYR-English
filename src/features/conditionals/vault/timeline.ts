/* When each thing happens while the vault opens. Pure numbers: a plan and a moment in,
   positions out. The plan comes from the music, so what is seen lands on the beat. */

/** Delays in ms from the moment of asking; `spin` is how long the wheel turns. Same shape as the plan of the score. */
export interface Plan {
  wheel: number; spin: number; bolts: readonly number[];
  leak: number; unseal: number; flood: number; submerged: number; black: number; reveal?: number;
}
export const LONG: Plan = { wheel: 0, spin: 1300, bolts: [1442, 1731, 2019, 2308], leak: 2596, unseal: 2885, flood: 3462, submerged: 4327, black: 4904, reveal: 5769 };
export const SHORT: Plan = { wheel: 0, spin: 550, bolts: [577, 865, 1154, 1442], leak: 1442, unseal: 1731, flood: 1731, submerged: 2019, black: 2308, reveal: 2596 };
export const CALM_MS = 1100;
export const BOLTS = 4;
export type Cue = 'wheel' | 'bolt' | 'leak' | 'unseal' | 'flood' | 'submerged' | 'black';
/** Every cue with its moment in seconds, in order. 'bolt' comes once per bolt. */
export const cues = (p: Plan): [number, Cue][] => ([[p.wheel, 'wheel'], ...p.bolts.map((b) => [b, 'bolt']), [p.leak, 'leak'], [p.unseal, 'unseal'], [p.flood, 'flood'], [p.submerged, 'submerged'], [p.black, 'black']] as [number, Cue][])
  .map(([t, c]): [number, Cue] => [t / 1000, c]).sort((a, b) => a[0] - b[0]);

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (a: number, b: number, t: number) => { const x = clamp((t - a) / Math.max(1e-3, b - a)); return x * x * (3 - 2 * x); };
export interface Pose {
  /** Radians. */ wheel: number; leaf: number;
  /** Pressure on the dials, 0..1. */ dials: number;
  /** 0 in place, 1 drawn back: left, right, top, bottom. */ bolts: number[];
  /** Seconds since each bolt struck, or a large number. */ struck: number[];
  leak: number; lights: number;
  /** Flood: how far it got (m), depth on the floor (m), height of what pours out (m), its reach (m), violence 0..1. */
  front: number; level: number; head: number; reach: number; power: number;
  /** How much of the picture is under water, 0..1.2, and how dark it is. */ line: number; black: number;
  /** Camera: steps back (m), shake 0..1. */ back: number; shake: number;
}
export const rest = (): Pose => ({ wheel: 0, leaf: 0, dials: 0, bolts: [0, 0, 0, 0], struck: [99, 99, 99, 99], leak: 0, lights: 1, front: -1, level: 0, head: 0, reach: 0.3, power: 0, line: 0, black: 0, back: 0, shake: 0 });

/** The whole film at second t. */
export function poseAt(t: number, plan: Plan, p: Pose): Pose {
  const S = (ms: number) => ms / 1000, w = S(plan.wheel), spin = S(plan.spin), un = S(plan.unseal), fl = S(plan.flood), sub = S(plan.submerged), end = S(plan.black), lk = S(plan.leak);
  // the wheel resists, gives a little, then spins up and hits its stop with a small rebound
  const x = clamp((t - w) / spin), push = 0.14 * ease(0, 0.2, x) + 0.03 * Math.sin(clamp((x - 0.16) / 0.16) * Math.PI);
  const r = clamp((x - 0.27) / 0.73), run = r < 0.74 ? (r * r) / 0.74 : 1 - ((1 - r) * (1 - r)) / 0.26, late = Math.max(0, t - w - spin);
  p.wheel = push + run * Math.min(9.6, 7.4 * spin) - (late > 0 ? 0.08 * Math.exp(-late * 10) * Math.sin(late * 27) : 0);
  p.dials = ease(w + spin * 0.25, w + spin * 1.15, t) * 0.86 + 0.14 * ease(lk, un, t);
  for (let k = 0; k < BOLTS; k++) { const at = S(plan.bolts[k] ?? plan.leak); p.bolts[k] = ease(at - 0.07, at + 0.13, t); p.struck[k] = t >= at ? t - at : 99; }
  p.leak = ease(lk, lk + 0.18, t) * (1 - ease(un + 0.1, Math.max(un + 0.4, fl), t));
  // slow dips of the light after the last bolt, at the leak and as the door gives: never a flash
  p.lights = 1 - 0.34 * dip(t, S(plan.bolts[1] ?? 0) + 0.1) - 0.4 * dip(t, Math.max(lk, S(plan.bolts[3] ?? 0)) + 0.06) - 0.42 * ease(fl + 0.1, sub, t);
  // a tonne of bronze: slow to start, then the water throws it
  const g = clamp((t - un) / Math.max(0.5, sub - un + 0.1));
  p.leaf = 1.62 * g * g * (2.3 - 1.3 * g) + 0.03 * ease(un - 0.05, un + 0.06, t);
  const F = Math.max(0.24, sub - fl), f = (t - fl) / F, q = Math.max(0, f);
  p.front = f <= 0 ? -1 : 0.3 + 4.4 * q + 7.2 * q * q;
  p.head = 4.7 * ease(un, un + 0.35 * F + 0.1, t) * (1 - 0.3 * ease(fl + F * 0.7, sub, t));
  p.reach = 0.35 + 7.6 * ease(-0.12, 0.95, f);
  p.level = 0.5 * ease(0.05, 0.6, f) + 2.5 * ease(0.62, 1.15, f);
  p.power = ease(-0.15, 0.3, f);
  p.line = 1.25 * ease(0.74, 1.12, f);
  p.black = ease(sub + (end - sub) * 0.3, end - 0.03, t);
  p.back = 0.3 * ease(w + spin * 0.3, un, t) + 0.9 * ease(un, sub, t);
  let hit = 0; for (const s of p.struck) hit += 0.16 * Math.exp(-s * 9);
  p.shake = hit + 0.12 * p.leak + 0.7 * ease(un, sub, t) * (1 - 0.6 * ease(sub, end, t));
  return p;
}
const dip = (t: number, at: number) => Math.exp(-(((t - at) / 0.1) ** 2));
/** With less motion: a short turn of the wheel and a plain fade. */
export function calmAt(t: number, p: Pose): Pose { p.wheel = 1.3 * ease(0, 0.6, t); p.dials = 0.6 * ease(0, 0.6, t); p.black = ease(0.42, CALM_MS / 1000 - 0.05, t); return p; }
