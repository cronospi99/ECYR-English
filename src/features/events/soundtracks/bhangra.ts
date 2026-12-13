/* "festival-bhangra": the Diwali bingo's own festive track, an original bhangra-pop groove (not a quotation of any song).
   D mixolydian, 100 bpm, dhol chaal rhythm, tumbi riff, shehnai-style reed lead and a harmonium drone.
   32 bars = 77 s: intro 4 (dhol + tumbi) / A 8 (reed verse) / B 8 (chorus, claps) / break 4 (dhol solo) / B' 8 (full). */
import { clap, hat, kick, mtof, noise, pad, pluck, sub, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const D: Ch = { r: 38, t: [62, 66, 69] }, C: Ch = { r: 36, t: [60, 64, 67] }, G: Ch = { r: 43, t: [62, 67, 71] }, A: Ch = { r: 45, t: [64, 69, 73] };
const PA = [D, D, C, D, D, G, C, A], PB = [G, D, C, D, G, D, A, D];
const MA: N[][] = [
  [[0, 74, 3], [3, 76, 1], [4, 78, 4], [8, 76, 2], [10, 74, 2], [12, 72, 4]], [[0, 74, 8], [10, 72, 2], [12, 74, 4]],
  [[0, 76, 3], [3, 74, 1], [4, 72, 4], [8, 71, 2], [10, 72, 2], [12, 74, 4]], [[0, 69, 8], [12, 72, 4]],
  [[0, 74, 3], [3, 76, 1], [4, 78, 4], [8, 81, 4], [12, 79, 4]], [[0, 78, 4], [4, 76, 4], [8, 74, 4], [12, 79, 4]],
  [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 72, 4], [12, 76, 4]], [[0, 73, 8], [8, 76, 4], [12, 79, 4]],
];
const MB: N[][] = [
  [[0, 83, 2], [2, 81, 2], [4, 83, 4], [8, 86, 4], [12, 83, 4]], [[0, 81, 6], [6, 78, 2], [8, 81, 8]],
  [[0, 79, 2], [2, 78, 2], [4, 79, 4], [8, 84, 4], [12, 79, 4]], [[0, 78, 6], [6, 76, 2], [8, 74, 8]],
  [[0, 83, 2], [2, 81, 2], [4, 83, 4], [8, 86, 4], [12, 88, 4]], [[0, 86, 4], [4, 84, 2], [6, 83, 2], [8, 81, 8]],
  [[0, 81, 2], [2, 79, 2], [4, 78, 4], [8, 76, 4], [12, 73, 4]], [[0, 74, 12]],
];
/** Tumbi riff (one bar of sixteenths; 0 = rest), transposed to the chord root. */
const TUMBI = [0, 0, 7, 0, 12, 0, 7, 12, 0, 7, 0, 10, 12, 0, 10, 7];

/** Dhol: deep "dagga" (left) and slappy "tilli" (right). */
function dagga(k: Kit, t: number, v: number) { kick(k, t, v, 0.82, 120, 52, 0.36); noise(k, t, 0.08, 'lowpass', 500, 1, v * 0.35, 0.05, k.dry); }
function tilli(k: Kit, t: number, v: number) { tone(k, t, 'triangle', 420, 330, 0.07, v * 0.6, undefined, 0.1); noise(k, t, 0.06, 'bandpass', 2600, 1.4, v, 0.04); }
/** Shehnai-ish reed: square + saw through a nasal bandpass, with a little vibrato. */
function reed(k: Kit, t: number, m: number, dur: number, peak: number) {
  const c = k.c, f = mtof(m), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  bp.type = 'bandpass'; bp.frequency.value = Math.min(4000, f * 2.2); bp.Q.value = 1.1;
  lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.25, dur)); lfo.connect(lg);
  for (const type of ['square', 'sawtooth'] as OscillatorType[]) {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    lg.connect(o.frequency); o.connect(bp); o.start(t); o.stop(t + dur + 0.12);
  }
  lfo.start(t); lfo.stop(t + dur + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.03); g.gain.setValueAtTime(peak, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
  bp.connect(g); g.connect(k.bus);
  const s = c.createGain(); s.gain.value = 0.35; g.connect(s); s.connect(k.rev);
}

export const bhangra: ThemeDef = {
  id: 'festival-bhangra', bpm: 100, level: 0.96, rev: [0.3, 1.8], dry: 0.9, loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16, sw = st % 2 ? sd * 0.1 : 0;
    const sec = bar < 4 ? 'I' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 24 ? 'K' : 'F';
    const rel = sec === 'I' ? bar : sec === 'A' ? bar - 4 : sec === 'B' ? bar - 12 : sec === 'K' ? bar - 20 : bar - 24;
    const ch = (sec === 'B' || sec === 'F' ? PB : PA)[rel % 8]!;
    const full = sec === 'A' || sec === 'B' || sec === 'F', hot = sec === 'B' || sec === 'F';
    // dhol chaal: dagga on the quarters, tilli on the "a" and "and"
    if (sec !== 'I' || bar >= 1) {
      if (st % 4 === 0) dagga(k, t, sec === 'K' ? 0.78 : st === 0 ? 0.74 : 0.6);
      if (st === 3 || st === 6 || st === 11 || st === 14) tilli(k, t + sw, 0.22);
      if (sec === 'K' && (st === 9 || st === 13 || (rel === 3 && st >= 8))) tilli(k, t + sw, 0.16 + (rel === 3 ? (st - 8) * 0.015 : 0));
    }
    // harmonium drone + chord, and the bass
    if (st === 0 && (full || sec === 'I')) {
      ch.t.forEach((m) => pad(k, t, m, sd * 15, hot ? 0.022 : 0.018, 1600, 0.15, 0.25));
      pad(k, t, 50, sd * 15, 0.016, 900, 0.3, 0.2); // D drone
    }
    if (full || sec === 'K') {
      if (st === 0 || st === 8) sub(k, t, ch.r, sd * 5, 0.36);
      if (hot && (st === 6 || st === 14)) sub(k, t, ch.r + 7, sd * 1.6, 0.26);
    }
    // tumbi riff (from the intro on; lighter under the verse)
    const tv = TUMBI[st]!;
    if (tv && (sec !== 'A' || st % 4 === 0 || st === 7)) pluck(k, t + sw, ch.r + 36 + tv, sec === 'A' ? 0.08 : 0.11, 0.15);
    // claps + shaker in the chorus, "hoy!" reed shouts at the end of phrases
    if (hot) {
      if (st === 4 || st === 12) clap(k, t, 0.24);
      if (st % 2 === 0) hat(k, t + sw, false, 0.05);
      if (rel % 4 === 3 && st === 12) reed(k, t, 86, sd * 2, 0.06);
    }
    if (sec === 'A' && st % 4 === 2) hat(k, t + sw, false, 0.035);
    // reed melody
    if (sec === 'A' || hot) {
      for (const [at, m, len] of (sec === 'A' ? MA : MB)[rel % 8]!) {
        if (at !== st) continue;
        reed(k, t + sw, m, sd * len * 0.9, sec === 'A' ? 0.1 : 0.115);
        if (sec === 'F') pluck(k, t + sw, m + 12, 0.06, 0.3);
      }
    }
    if (sec === 'K' && rel === 3 && st >= 8 && st % 2 === 0) noise(k, t, 0.2, 'highpass', 3000, 0.8, 0.02 + (st - 8) * 0.008, 0.18);
  },
};
