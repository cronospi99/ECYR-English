/* Timing of the opening of the menu hatch, in eighths of the menu's tune so the four bolts fall in rhythm. */
import { DEFAULT_STYLE, STYLES, type StyleId } from './score';
import type { Rig } from './synth';

/** Delays in ms from the moment of asking. Emit each cue at its delay; `spin` is how long the wheel turns. */
export interface DoorPlan {
  wheel: number; spin: number; bolts: [number, number, number, number];
  leak: number; unseal: number; flood: number; submerged: number; black: number; reveal: number;
}
export function doorTimes(fast: boolean, lead = 0, style: StyleId = DEFAULT_STYLE): DoorPlan {
  const { bpm, grid } = STYLES[style], beat = 60000 / bpm;
  // eighth `n` from a start on the beat (off-beats come late in swing)
  const at = (n: number) => Math.round(lead + (Math.floor(n / 2) + (n % 2) * grid[2]) * beat);
  const n = fast
    ? { bolts: [2, 3, 4, 5], leak: 5, unseal: 6, flood: 7, submerged: 8, black: 9, reveal: 10 }
    : { bolts: [5, 7, 9, 11], leak: 12, unseal: 14, flood: 17, submerged: 21, black: 24, reveal: 26 };
  return {
    // the wheel turns until the last bolt is out: it is the wheel that pulls them
    wheel: at(0), spin: at(n.bolts[3]!) - at(0) + 100, bolts: n.bolts.map(at) as DoorPlan['bolts'],
    leak: at(n.leak), unseal: at(n.unseal), flood: at(n.flood), submerged: at(n.submerged), black: at(n.black), reveal: at(n.reveal),
  };
}

/* ------------------------------------------------------------- the sound of the works
   Noises without pitch, tied to what the door does on screen; the score adds its notes on top. */
type Noise = Pick<Rig, 'hit' | 'thud' | 'rand'>;
/** Seconds from each cue to the end of what it starts. */
function spans(fast: boolean) {
  const p = doorTimes(fast), s = (a: number, b: number) => (b - a) / 1000;
  return { spin: s(0, p.spin), toFlood: s(p.unseal, p.flood), toStop: s(p.unseal, p.flood) + 0.22 * s(p.flood, p.submerged), pour: s(p.flood, p.black) };
}
/** The wheel resists, gives, and its teeth pass faster and faster until the last bolt is out. */
export function soundWheel(r: Noise, now: number, fast: boolean) {
  const { spin } = spans(fast), give = fast ? 0.14 : 0.42;
  r.hit(now, 'bandpass', 2300, 5, 0.24, 0.035); r.thud(now, 130, 62, 0.22, 0.12); // hands on the rim
  r.hit(now + 0.03, 'bandpass', 240, 14, 0.42, give, 'sfx', 185, 0.05); // the metal complains
  r.hit(now + give, 'bandpass', 620, 7, 0.34, 0.09); r.thud(now + give, 110, 48, 0.34, 0.2);
  r.hit(now + give, 'lowpass', 130, 1.2, 0.34, spin - give, 'sfx', 260, 0.25); // weight on the shafts
  for (let x = give + 0.06, gap = fast ? 0.1 : 0.17; x < spin; x += gap, gap = Math.max(0.062, gap * 0.9)) {
    const k = x / spin, big = Math.round(x / 0.062) % 3 === 0;
    r.hit(now + x, 'bandpass', (big ? 760 : 1700) + k * 420, big ? 8 : 10, (big ? 0.2 : 0.13) * (0.7 + 0.5 * k), big ? 0.04 : 0.022);
  }
  r.thud(now + spin, 150, 58, 0.4, 0.16); r.hit(now + spin, 'bandpass', 980, 9, 0.3, 0.12); // its stop
}
/** A bolt leaves its keep: it slides, lands on the bracket, knocks once more. Each is a little lower than the one before. */
export function soundBolt(r: Noise, now: number, i: number) {
  const low = 1 - 0.07 * i;
  r.thud(now, 190 * low, 46, 0.62, 0.22); r.hit(now, 'bandpass', 840 * low, 7, 0.55, 0.09); r.hit(now, 'bandpass', 3100 * low, 14, 0.2, 0.26); // rod ringing
  r.hit(now + 0.092, 'bandpass', 1150 * low, 8, 0.2, 0.04); r.thud(now + 0.092, 150 * low, 70, 0.16, 0.08);
  r.hit(now + 0.03, 'highpass', 4200, 0.7, 0.05, 0.3); // dust
}
/** The seal lets go and the sea whistles through the joint. */
export function soundLeak(r: Noise, now: number) {
  r.thud(now, 105, 40, 0.5, 0.3); r.hit(now, 'bandpass', 520, 3, 0.3, 0.08);
  [[0.02, 2600, 1700, 0.22], [0.08, 3900, 2700, 0.12], [0.17, 1500, 1000, 0.16]].forEach(([d, a, b, v]) => r.hit(now + d!, 'bandpass', a!, 2.2, v!, 0.75, 'sfx', b!, 0.03));
}
/** The leaf swings on its pins and ends on its stop, which shakes the room. */
export function soundUnseal(r: Noise, now: number, fast: boolean) {
  const { toFlood, toStop } = spans(fast);
  r.thud(now, 92, 34, 0.55, 0.6);
  r.hit(now, 'bandpass', 150, 13, 0.55, toStop, 'sfx', 88, 0.1); r.hit(now + 0.06, 'bandpass', 420, 17, 0.28, toStop * 0.8, 'sfx', 275, 0.1); // hinges
  r.hit(now + 0.1, 'lowpass', 190, 0.8, 0.3, toFlood, 'sfx', 900, toFlood * 0.9); // it comes down the passage
  r.thud(now + toStop, 84, 28, 0.85, 0.9); r.hit(now + toStop, 'bandpass', 330, 6, 0.5, 0.3); r.hit(now + toStop, 'bandpass', 1240, 16, 0.2, 0.7);
  r.thud(now + toStop + 0.19, 78, 32, 0.3, 0.4);
}
/** The mass leaves the mouth, strikes the floor and fills the room. */
export function soundFlood(r: Noise, now: number, fast: boolean) {
  const { pour } = spans(fast), up = pour * 0.3;
  r.hit(now, 'lowpass', 320, 0.7, 0.5, pour, 'sfx', 2600, up); r.hit(now + 0.05, 'bandpass', 620, 0.8, 0.3, pour * 0.9, 'sfx', 1500, up); r.hit(now + up * 0.6, 'highpass', 3000, 0.6, 0.07, pour * 0.55, 'sfx', 0, up);
  r.thud(now, 110, 36, 0.4, 0.7); r.thud(now + up, 74, 30, 0.5, 0.8); // it lands
  const n = fast ? 4 : 12; for (let i = 0; i < n; i++) r.hit(now + up * 0.5 + (i / n) * pour * 0.7 + r.rand() * 0.05, 'bandpass', 420 + r.rand() * 1300, 2.4, 0.13, 0.13);
}
