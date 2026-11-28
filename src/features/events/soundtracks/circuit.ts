/* "short-circuit": synthwave / electro. A minor, 112 bpm, 32 bars = 69 s. Arpeggiated saw, pulsing bass, crisp
   electronic drums with a light sidechain, sparks and zaps as ear candy. Tense, not aggressive.
   intro 4 (filter opens) / A 8 (drums + arp) / B 8 (lead melody + pad) / break 4 (no drums, riser) / final 8. */
import { clap, hat, kick, mtof, noise, pad, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const Am: Ch = { r: 33, t: [57, 60, 64] }, F: Ch = { r: 29, t: [53, 57, 60] }, C: Ch = { r: 36, t: [60, 64, 67] }, G: Ch = { r: 31, t: [55, 59, 62] };
const Dm: Ch = { r: 38, t: [50, 53, 57] }, E: Ch = { r: 40, t: [52, 56, 59] };
const PA = [Am, F, C, G], PB = [Am, F, C, E], PBRK = [Dm, F, E, E];
const LEAD1: N[][] = [
  [[0, 81, 3], [4, 79, 2], [6, 76, 2], [8, 79, 6]], [[0, 77, 3], [4, 81, 2], [6, 84, 2], [8, 81, 6]],
  [[0, 84, 3], [4, 83, 2], [6, 79, 2], [8, 76, 4], [12, 79, 4]], [[0, 74, 4], [4, 79, 4], [8, 83, 6], [14, 81, 2]],
];
const LEAD2: N[][] = [
  [[0, 84, 3], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 81, 4]], [[0, 81, 3], [4, 84, 2], [6, 88, 2], [8, 84, 6]],
  [[0, 88, 3], [4, 86, 2], [6, 84, 2], [8, 79, 6]], [[0, 83, 4], [4, 80, 4], [8, 83, 4], [12, 86, 4]],
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1];

function saw(k: Kit, t: number, m: number, dur: number, peak: number, cutA: number, cutB: number, type: OscillatorType = 'sawtooth', rev = 0.2) {
  const o = k.c.createOscillator(), f = k.c.createBiquadFilter(), g = k.c.createGain();
  o.type = type; o.frequency.value = mtof(m); f.type = 'lowpass'; f.Q.value = 5;
  f.frequency.setValueAtTime(cutA, t); f.frequency.exponentialRampToValueAtTime(cutB, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
  o.connect(f); f.connect(g); g.connect(k.bus);
  if (rev) { const sd = k.c.createGain(); sd.gain.value = rev; g.connect(sd); sd.connect(k.rev); }
  o.start(t); o.stop(t + dur + 0.05);
}
/** Electric spark / zap: a falling square sweep plus a few crackle ticks. */
function zap(k: Kit, t: number, f0: number, v = 0.07) {
  const o = k.c.createOscillator(), g = k.c.createGain(), f = k.c.createBiquadFilter();
  o.type = 'square'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 / 14, t + 0.16);
  f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 1.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(f); f.connect(g); g.connect(k.bus); const sd = k.c.createGain(); sd.gain.value = 0.5; g.connect(sd); sd.connect(k.rev); o.start(t); o.stop(t + 0.2);
  [0.03, 0.07, 0.12].forEach((d) => noise(k, t + d, 0.03, 'highpass', 6000, 0.8, v * 0.8, 0.02, undefined, 0.3));
}

export const circuit: ThemeDef = {
  id: 'short-circuit', bpm: 112, level: 0.9, rev: [0.3, 1.8], loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16;
    const sec = bar < 4 ? 'I' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 24 ? 'K' : 'F';
    const rel = sec === 'I' ? bar : sec === 'A' ? bar - 4 : sec === 'B' ? bar - 12 : sec === 'K' ? bar - 20 : bar - 24;
    const ch = (sec === 'K' ? PBRK : sec === 'B' || (sec === 'F' && rel >= 4) ? PB : PA)[rel % 4]!;
    const beat = sec === 'A' || sec === 'B' || sec === 'F', hi = sec === 'B' || sec === 'F';
    // arpeggio: filter opens through the intro, tighter in the break
    const ext = [...ch.t, ch.t[0]! + 12, ch.t[1]! + 12], am = ext[ARP[st]!]! + (hi && st % 8 >= 4 ? 12 : 0);
    const open = sec === 'I' ? 500 + bar * 450 + st * 20 : sec === 'K' ? 1200 + rel * 500 : 2400 + (st % 4 === 0 ? 900 : 0);
    if (!(sec === 'K' && rel === 3 && st >= 8)) saw(k, t, am, sd * 1.5, sec === 'I' && bar < 2 ? 0.05 : 0.065, open, open * 0.3);
    // pulsing bass in 8ths with octave pops
    if (st % 2 === 0 && !(sec === 'K' && rel < 3 && st % 4 !== 0)) saw(k, t, ch.r + (st % 8 === 6 || (hi && st === 14) ? 12 : 0), sd * 1.6, 0.17, 700, 140, 'sawtooth', 0);
    if (sec === 'I' && bar === 0 && st === 0) tone(k, t, 'sine', 55, 0, 1.2, 0.1);
    // drums
    if (beat) {
      if (st % 4 === 0) kick(k, t, 0.85, 0.55, 150, 48, 0.28);
      if (st === 4 || st === 12) { clap(k, t, 0.17); tone(k, t, 'triangle', 210, 150, 0.07, 0.07); }
      hat(k, t, st % 4 === 2, st % 4 === 2 ? 0.1 : 0.05);
      if (hi && rel % 4 === 3 && st >= 12) clap(k, t, 0.1);
      if (sec === 'F' && rel === 7 && st >= 8) clap(k, t, 0.1 + st * 0.012); // fill
    }
    if (sec === 'K') {
      if (st % 4 === 0 && rel >= 2) kick(k, t, 0.6, 0.6);
      if (rel === 3 && st >= 8) { clap(k, t, 0.06 + st * 0.012); noise(k, t, sd, 'bandpass', 600 + st * 280, 1.3, 0.06, sd * 0.9); } // snare roll + riser
      if (st === 0 && rel < 3) [0, 1, 2].forEach((i) => pad(k, t, ch.t[i]! + 12, sd * 15, 0.03, 1500 + rel * 700, 1.6, 0.35));
    }
    // pads + lead
    if (hi && st === 0) ch.t.forEach((m) => pad(k, t, m, sd * 15, 0.028, 1300, 1.0, 0.3));
    if (hi) {
      const lead = (sec === 'B' && rel < 4 ? LEAD1 : LEAD2)[rel % 4]!;
      for (const [at, m, len] of lead) if (at === st) { saw(k, t, m, len * sd * 0.9, 0.07, 3200, 1200, 'square', 0.35); saw(k, t, m, len * sd * 0.9, 0.04, 2600, 900, 'sawtooth', 0.35); }
    }
    // sparks and zaps: ear candy at phrase ends
    if (beat && rel % 4 === 3 && st === 13) zap(k, t, 5200 - (bar % 8) * 300, 0.06);
    if (beat && rel % 8 === 5 && st === 2) zap(k, t, 3600, 0.04);
    if (sec === 'I' && bar === 3 && st === 12) zap(k, t, 4200, 0.05);
    if (sec === 'K' && rel === 3 && st === 0) zap(k, t, 6000, 0.07);
    if (sec === 'K' && rel === 1 && st === 10) zap(k, t, 3000, 0.05);
    if (bar === 31 && st === 12) zap(k, t, 5000, 0.06);
  },
};
