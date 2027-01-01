/* What each accident looks like, second by second, as plain numbers: how the water moves, how hard things shake, what
   smokes. Pure, with no three.js: the same instant is always the same picture, and it can be checked without a screen.
   Every accident ends in a quiet pose that can stay on screen as long as the player needs to read. Nobody is hurt. */
import type { Fault, StepId } from '../modes/sequence/machine';

export interface Before { water: number; inner: number; outer: number; held: number; vent: number; /** The last hand that moved. */ step: StepId | null }
export interface Act {
  /** Water of the tower, in units, and how much the sea has gone down (0..1). */
  water: number; ebb: number;
  /** 0..1: stirred, turning round. */
  stir: number; whirl: number;
  /** 0..1: what comes in through the sea gate, goes out through the city gate, falls over the rim. */
  pour: number; run: number; brim: number;
  /** Metres of wet floor, and from where: the city gate or the front of the tower. */
  spill: number; from: 'gate' | 'front';
  /** Shake of the lens and swing of the load, both fading. */
  shake: number; swing: number;
  /** 0..1: bubbles in the tower, steam out of the air pipe, smoke of the pump, smoke in the cabin. */
  bubbles: number; geyser: number; burnt: number; smoke: number;
  /** How well the pump turns (1 = as always) and how much the needle trembles. */
  pump: number; tremble: number;
  /** The walls give (0..1). */
  creak: number;
  /** The alarm of the lamps: 0 none .. 1. */
  alarm: number;
}
export const CALM: Act = { water: 0, ebb: 0, stir: 0, whirl: 0, pour: 0, run: 0, brim: 0, spill: 0, from: 'gate', shake: 0, swing: 0, bubbles: 0, geyser: 0, burnt: 0, smoke: 0, pump: 1, tremble: 0, creak: 0, alarm: 0 };
/** Smooth step of `t` from a to b. */
export const ramp = (t: number, a: number, b: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const fade = (t: number, rate: number) => Math.exp(-t * rate);
const thump = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 7));

export function actOf(fault: Fault, t: number, was: Before): Act {
  const a: Act = { ...CALM, water: was.water, alarm: ramp(t, 0, 0.12) * (0.35 + 0.65 * fade(t, 0.8)) };
  switch (fault) {
    case 'surge': { // the sea comes in; if the city gate is open too, it goes right through
      const open = was.inner > 0.5;
      a.pour = ramp(t, 0, 0.12) * (open ? 1 - 0.5 * ramp(t, 2.5, 5) : 1 - ramp(t, 2.1, 3.2));
      a.water = open ? mix(was.water, 1.5, ramp(t, 0.1, 2.2)) : mix(was.water, 4, 1 - Math.pow(1 - Math.min(1, t / 2.9), 2));
      a.run = open ? ramp(t, 0.5, 1.2) * 0.85 : 0; a.spill = open ? 9.5 * ramp(t, 0.6, 5) : 0;
      a.stir = Math.max(0.2, a.pour); a.bubbles = 0.9 * a.pour * ramp(t, 0.4, 1); a.shake = 0.9 * fade(t, 2.4); a.swing = fade(t, 0.5) * ramp(t, 0, 0.25); a.tremble = fade(t, 1);
      break;
    }
    case 'spill': { // the tower runs out into the city; with the sea gate open it never ends
      const sea = was.outer > 0.5, dry = was.water < 0.5;
      a.run = ramp(t, 0, 0.15) * (sea ? 1 : dry ? 0.5 : 1 - 0.95 * ramp(t, 1.7, 3.4));
      a.pour = sea ? ramp(t, 0.4, 1.2) * 0.9 : 0;
      a.water = sea ? mix(was.water, 1.6, ramp(t, 0, 2.2)) : dry ? 0.3 * ramp(t, 0, 0.8) : mix(was.water, 0.05, ramp(t, 0, 3.2));
      a.spill = (dry ? 6.5 : 5 + was.water * 1.4) * ramp(t, 0.15, 4); a.stir = 0.75 * Math.max(a.run, a.pour); a.shake = (dry ? 0.15 : 0.6) * fade(t, 2.6); a.swing = 0.6 * fade(t, 0.6) * ramp(t, 0, 0.3); a.tremble = fade(t, 1.2);
      break;
    }
    case 'drop': a.shake = 0.55 * thump(t, 0.42); a.stir = was.water > 0.2 ? 0.7 * thump(t, 0.4) + 0.25 * fade(t, 1) : 0; if (was.step !== 'release') a.water = Math.max(0, was.water - ramp(t, 0, 1)); break;
    case 'snap': a.stir = 0.9 * fade(t, 0.9); a.shake = 0.5 * fade(t, 4); a.bubbles = 0.5 * fade(t, 0.8); a.swing = fade(t, 0.7); break;
    case 'hose': a.stir = 0.6 * fade(t, 0.35); a.bubbles = 0.95 * (1 - ramp(t, 4.2, 5.4)); a.swing = 0.6 * fade(t, 0.5); a.shake = 0.2 * fade(t, 5); a.tremble = 0.4 * fade(t, 0.5); break;
    case 'adrift': break;
    case 'sinks': a.shake = 0.3 * thump(t, 3.3); break;
    case 'bubbles': a.water = was.outer > 0.5 ? 4 : was.water; a.bubbles = ramp(t, 0, 0.35) * mix(1, 0.45, ramp(t, 4, 6)); a.geyser = ramp(t, 0.15, 0.5) * mix(1, 0.3, ramp(t, 3.5, 5.5)); a.stir = 0.95 * a.bubbles; a.swing = 0.7 * a.bubbles; a.tremble = a.bubbles; a.shake = 0.35 * fade(t, 1.2); break;
    case 'vacuum': a.creak = Math.max(thump(t, 0.05), thump(t, 0.95), 0.8 * thump(t, 1.75)) + 0.25 * ramp(t, 0, 0.5) * (1 - ramp(t, 3, 4.5)); a.pump = 1 - ramp(t, 0.1, 1.5); a.shake = 0.85 * Math.max(thump(t, 0.05), thump(t, 0.95), 0.8 * thump(t, 1.75)); a.burnt = 0.25 * ramp(t, 0.8, 1.6) * (1 - ramp(t, 4, 6)); a.tremble = 1 - ramp(t, 1.5, 3.5); a.swing = 0.25 * fade(t, 0.7); break;
    case 'overflow': a.water = 4 + 1.06 * ramp(t, 0, 1.4); a.brim = ramp(t, 1.0, 1.7) * mix(1, 0.6, ramp(t, 4, 6)); a.spill = 7.5 * ramp(t, 1.3, 5); a.from = 'front'; a.stir = 0.7 * ramp(t, 0, 0.5); a.tremble = 0.4; a.swing = 0.25; break;
    case 'whirl': a.water = 4; a.whirl = ramp(t, 0, 1.3) * mix(1, 0.35, ramp(t, 4.5, 7)); a.stir = 0.75 * a.whirl; a.bubbles = 0.35 * a.whirl; a.tremble = 0.5 * a.whirl; break;
    case 'strain': case 'dry-pump': a.pump = Math.max(0, 1 - ramp(t, 0.6, 2.4)); a.burnt = ramp(t, 0.15, 1.2) * mix(1, 0.55, ramp(t, 4, 7)); a.tremble = 0.8 * (1 - ramp(t, 2, 3)); a.shake = 0.3 * Math.max(thump(t, 0.25), thump(t, 0.9), thump(t, 1.7)); break;
    case 'smoke': a.smoke = ramp(t, 0, 1.3) * mix(1, 0.42, ramp(t, 3, 4.6)); break;
    case 'late': a.ebb = ramp(t, 0.1, 2.8); if (was.outer > 0.5) a.water = was.water - 0.68 * a.ebb; a.alarm *= 0.7; break;
    case 'cold': case 'unfinished': a.alarm *= 0.5; break;
  }
  return a;
}
