/* Diwali: a faithful port of the Indian-techno engine of public/modules/diwali/diwali-bingo.html (D phrygian dominant,
   124 bpm, 32 bars = 62 s: A/B/C/D/E sections, tabla, sitar riff, lead melody, drone). Pattern data untouched. */
import { clap, env, hat, kick, mtof, noise, sitar, tone, type Kit, type ThemeDef } from './engine';

const tabla = {
  ge: (k: Kit, t: number) => tone(k, t, 'sine', 80, 135, 0.45, 0.55),
  na: (k: Kit, t: number) => { tone(k, t, 'sine', 540, 500, 0.13, 0.28); tone(k, t, 'triangle', 1090, 0, 0.06, 0.08); },
  tin: (k: Kit, t: number) => tone(k, t, 'sine', 760, 720, 0.08, 0.16),
  ka: (k: Kit, t: number) => noise(k, t, 0.05, 'bandpass', 900, 2, 0.15, 0.04),
};
function bass(k: Kit, t: number, m: number, dur: number) {
  const o = k.c.createOscillator(), f = k.c.createBiquadFilter(), g = k.c.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(m);
  f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
  env(g, t, 0.005, 0.34, dur); o.connect(f); f.connect(g); g.connect(k.bus); o.start(t); o.stop(t + dur + 0.05);
}
function lead(k: Kit, t: number, m: number, dur: number, from: number | null) {
  const c = k.c, g = c.createGain(), f = c.createBiquadFilter(), lfo = c.createOscillator(), lg = c.createGain();
  f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9; lfo.frequency.value = 5.6;
  lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(22, t + Math.min(0.25, dur * 0.6)); lfo.connect(lg);
  (['sawtooth', 'square'] as OscillatorType[]).forEach((ty, i) => {
    const o = c.createOscillator(); o.type = ty; o.detune.value = i ? 7 : -7;
    o.frequency.setValueAtTime(mtof(from ?? m), t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + (from != null ? 0.09 : 0.01));
    lg.connect(o.detune); o.connect(f); o.start(t); o.stop(t + dur + 0.1);
  });
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.04); g.gain.setValueAtTime(0.11, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  f.connect(g); g.connect(k.bus); const sd = c.createGain(); sd.gain.value = 0.5; g.connect(sd); sd.connect(k.rev); lfo.start(t); lfo.stop(t + dur + 0.1);
}
const RIFF = [62, 0, 62, 66, 67, 0, 66, 63, 62, 0, 57, 0, 60, 58, 57, 0, 62, 0, 62, 66, 67, 0, 69, 70, 69, 0, 67, 66, 67, 66, 63, 62];
const MEL: [number, number, number][] = [[0, 74, 3], [3, 75, 1], [4, 74, 2], [6, 72, 2], [8, 70, 2], [10, 69, 6], [16, 69, 2], [18, 70, 2], [20, 69, 2], [22, 67, 2], [24, 66, 4], [28, 67, 2], [30, 66, 2],
  [32, 63, 4], [36, 66, 2], [38, 67, 2], [40, 69, 4], [44, 70, 2], [46, 72, 2], [48, 74, 6], [54, 72, 2], [56, 70, 2], [58, 69, 6]];
const ROOTS = [38, 38, 39, 38, 36, 34, 36, 38];
const TAB: (keyof typeof tabla | 0)[] = ['ge', 0, 'na', 'na', 0, 'tin', 'na', 'ka', 'ge', 'ge', 'na', 0, 'tin', 'ka', 'na', 'tin'];

export const diwali: ThemeDef = {
  id: 'diwali', bpm: 124, level: 0.8, dry: 1, rev: [0.35, 2.2], loop: 512,
  start(k, t0) {
    const parts = [50, 57, 62].map((m, i) => {
      const o = k.c.createOscillator(), f = k.c.createBiquadFilter(), g = k.c.createGain(), l = k.c.createOscillator(), lg = k.c.createGain();
      o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = i * 3; f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 4;
      l.frequency.value = 0.09 + i * 0.05; lg.gain.value = 350; l.connect(lg); lg.connect(f.frequency); g.gain.value = 0.045;
      o.connect(f); f.connect(g); g.connect(k.bus); o.start(t0); l.start(t0); return [o, l] as const;
    });
    return () => parts.forEach(([o, l]) => { try { o.stop(); l.stop(); } catch { /* already stopped */ } });
  },
  step(k, s, t, sd) {
    const st = s % 16, bar = (s >> 4) % 32, loop = s >> 9;
    const sec = bar < 8 ? 'A' : bar < 16 ? 'B' : bar < 24 ? 'C' : bar < 30 ? 'D' : 'E';
    if (sec !== 'D' && st % 4 === 0) kick(k, t, 1);
    if (sec === 'E') { if (bar === 31 ? true : st % 2 === 0) clap(k, t, 0.18 + 0.3 * (st / 16)); if (bar === 31 && st === 0) noise(k, t, sd * 16, 'bandpass', 800, 1, 0.25, sd * 15); }
    if ((sec === 'B' || sec === 'C') && (st === 4 || st === 12)) clap(k, t);
    if (sec !== 'D' && st % 4 === 2) hat(k, t, true, 0.16);
    if (sec === 'C' && st % 2 === 1) hat(k, t, false, 0.09);
    const tb = TAB[st]; if (tb && (sec !== 'E' || st < 8)) tabla[tb](k, t);
    if (sec !== 'D' && sec !== 'E' && (st % 4 === 2 || st % 4 === 3)) bass(k, t, ROOTS[bar % 8]! + (st % 4 === 3 ? 12 : 0), sd * 0.9);
    if (sec !== 'A' || loop > 0) { const m = RIFF[s % 32]!; if (m && (sec !== 'E' || st < 12)) sitar(k, t, m, sec === 'D' ? 0.26 : 0.3); }
    if (sec === 'C') { const ms = s % 64, i = MEL.findIndex((x) => x[0] === ms); if (i >= 0) { const [, m, len] = MEL[i]!; lead(k, t, m, len * sd, i ? MEL[i - 1]![1] : null); } }
  },
};
