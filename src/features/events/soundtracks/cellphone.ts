/* "cellphone-case": modern gossip / romance pop-R&B. A minor, 90 bpm, soft trap + lo-fi swing, warm electric-piano
   chords, 808 sub and tiny phone-notification pings woven into the melody. 32 bars = 85 s:
   intro 4 / verse 8 / chorus 8 / bridge 4 (drums drop, tension) / final chorus 8. */
import { clap, epiano, hat, kick, mtof, noise, pad, sub, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; v: number[] }
const Am9: Ch = { r: 33, v: [57, 60, 64, 67, 71] }, Fm9: Ch = { r: 29, v: [53, 57, 60, 64, 67] }, Dm9: Ch = { r: 38, v: [50, 53, 57, 60, 64] };
const E7: Ch = { r: 40, v: [56, 59, 62, 64] }, G6: Ch = { r: 31, v: [55, 59, 62, 64] }, Em7: Ch = { r: 40, v: [52, 55, 59, 62] };
const Bm7b5: Ch = { r: 35, v: [59, 62, 65, 69] }, E7b9: Ch = { r: 40, v: [56, 59, 62, 65] };
const P1 = [Am9, Fm9, Dm9, E7], P2 = [Fm9, G6, Em7, Am9], BR = [Dm9, Bm7b5, E7b9, E7];
const VERSE: N[][] = [
  [[2, 76, 3], [6, 74, 2], [8, 72, 4], [14, 71, 2]], [[0, 69, 4], [6, 72, 2], [8, 76, 6]], [[2, 74, 3], [6, 72, 2], [8, 69, 4], [14, 72, 2]], [[0, 71, 4], [6, 68, 2], [8, 71, 3], [12, 76, 4]],
  [[2, 76, 3], [6, 79, 2], [8, 81, 4], [14, 79, 2]], [[0, 77, 4], [6, 76, 2], [8, 72, 6]], [[2, 74, 2], [4, 77, 2], [8, 81, 4], [14, 77, 2]], [[0, 76, 3], [4, 74, 2], [8, 71, 3], [12, 68, 4]],
];
const CHOR: N[][] = [
  [[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 81, 6]], [[0, 79, 4], [4, 77, 2], [6, 74, 2], [8, 79, 6]], [[0, 76, 4], [4, 79, 2], [6, 83, 2], [8, 81, 6]], [[0, 81, 3], [3, 84, 3], [8, 83, 4], [12, 81, 4]],
  [[0, 84, 4], [4, 81, 2], [6, 79, 2], [8, 77, 6]], [[0, 79, 3], [4, 83, 2], [6, 86, 2], [8, 84, 6]], [[0, 83, 4], [4, 81, 2], [6, 79, 2], [8, 76, 6]], [[0, 80, 4], [4, 83, 4], [8, 80, 8]],
];
const BRM: N[][] = [[[0, 81, 8]], [[0, 77, 8]], [[0, 76, 4], [8, 77, 4]], [[0, 80, 16]]];
const KICK_V = [[0, 10], [0, 7, 10], [0, 10], [0, 7, 10, 14]];
const KICK_C = [[0, 6, 10], [0, 3, 10, 14], [0, 6, 10], [0, 3, 7, 10, 14]];

/** Phone-notification ping: two quick glassy sines. */
function ping(k: Kit, t: number, m: number, v = 0.1) {
  tone(k, t, 'sine', mtof(m), 0, 0.22, v, undefined, 0.6, 0.002);
  tone(k, t + 0.085, 'sine', mtof(m + 7), 0, 0.3, v * 0.85, undefined, 0.6, 0.002);
  tone(k, t, 'triangle', mtof(m + 12), 0, 0.08, v * 0.3);
}
function vinyl(k: Kit, t: number) { if (Math.random() < 0.3) noise(k, t + Math.random() * 0.1, 0.012, 'highpass', 4000, 0.5, 0.012, 0.01); }

export const cellphone: ThemeDef = {
  id: 'cellphone-case', bpm: 90, level: 0.65, rev: [0.4, 2.6], loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16, sw = st % 2 ? sd * 0.16 : 0;
    const sec = bar < 4 ? 'I' : bar < 12 ? 'V' : bar < 20 ? 'C' : bar < 24 ? 'B' : 'F';
    const rel = sec === 'I' ? bar : sec === 'V' ? bar - 4 : sec === 'C' ? bar - 12 : sec === 'B' ? bar - 20 : bar - 24;
    const ch = (sec === 'B' ? BR : sec === 'C' || sec === 'F' ? P2 : P1)[rel % 4]!;
    const last = (sec === 'C' || sec === 'F') && rel === 7;
    const chord = last ? E7 : ch, drums = sec === 'V' || sec === 'C' || sec === 'F', hot = sec === 'C' || sec === 'F';
    vinyl(k, t);
    // electric-piano comping: long hit on the 1, then syncopated stabs
    const stabs = sec === 'B' ? [0] : hot ? [0, 3, 6, 10, 14] : [0, 6, 10];
    if (stabs.includes(st)) {
      const long = st === 0, vs = chord.v, v = long ? 0.07 : 0.05;
      vs.forEach((m, i) => epiano(k, t + sw + i * 0.012, m, long ? sd * (sec === 'B' ? 14 : 5) : sd * 2.2, v / (1 + i * 0.12)));
    }
    if (st === 0 && (sec === 'B' || sec === 'I' || hot)) { [chord.v[0]! - 12, chord.v[2]!].forEach((m) => pad(k, t, m, sd * 15, sec === 'B' ? 0.032 : 0.02, 700, sec === 'B' ? 3 : 1.2, 0.4)); }
    // 808 sub: root on the 1, answer on the "and of 3"
    if (sec !== 'I' || bar >= 2) {
      if (st === 0) sub(k, t, chord.r + (chord.r < 31 ? 12 : 0), sd * (drums ? 6 : 12), sec === 'B' ? 0.34 : 0.4);
      if (drums && (st === 10 || (hot && st === 14 && bar % 2 === 1))) sub(k, t, chord.r + (chord.r < 31 ? 12 : 0) + (st === 14 ? 7 : 0), sd * 3, 0.3);
    }
    // soft trap drums: half-time clap on 3, rolling hats, kick patterns that vary by bar
    if (drums) {
      const kp = (hot ? KICK_C : KICK_V)[rel % 4]!;
      if (kp.includes(st)) kick(k, t + sw, 0.62, 0.78, 130, 42, 0.28);
      if (st === 8) { clap(k, t, 0.2); noise(k, t, 0.15, 'bandpass', 220, 1, 0.2, 0.1); }
      if (st % 2 === 0) hat(k, t + sw, st % 8 === 6, st % 4 === 0 ? 0.075 : 0.05);
      else if (hot) hat(k, t + sw, false, 0.03);
      if (rel % 4 === 3 && st >= 12) hat(k, t, false, 0.05); // roll into the next bar
    }
    if (sec === 'I' && st % 4 === 2) hat(k, t + sw, false, 0.03 + bar * 0.01);
    if (sec === 'B' && st % 4 === 0) { tone(k, t, 'sine', 900, 0, 0.04, 0.05 + rel * 0.015); if (rel === 3 && st >= 8) noise(k, t, 0.2, 'highpass', 4000, 0.8, 0.04 + st * 0.004, 0.18); } // clock tick, builds
    // melody on a glassy e-piano, doubled by pings on the longer notes
    if (sec === 'V' || sec === 'C' || sec === 'F' || sec === 'B') {
      const mel = sec === 'V' ? VERSE[rel]! : sec === 'B' ? BRM[rel]! : CHOR[rel]!;
      for (const [at, m, len] of mel) {
        if (at !== st) continue;
        epiano(k, t + sw, m, sd * len * 0.9, sec === 'V' ? 0.075 : 0.085, 0.4);
        if (sec === 'F') epiano(k, t + sw, m - 12, sd * len * 0.9, 0.04, 0.4);
      }
    }
    // notifications: woven into the end of verse/chorus phrases, one tense ping in the bridge
    const lastBar = rel % 4 === 3;
    if ((sec === 'V' || sec === 'C' || sec === 'F') && lastBar && st === 13) ping(k, t + sw, sec === 'V' ? 88 : 91, 0.075);
    if (sec === 'V' && rel === 5 && st === 3) ping(k, t + sw, 84, 0.05);
    if (sec === 'B' && rel === 2 && st === 14) ping(k, t, 95, 0.07);
    if (sec === 'I' && bar === 3 && st === 12) ping(k, t, 88, 0.06);
    // riser into the final chorus
    if (bar === 23 && st === 8) noise(k, t, sd * 8, 'bandpass', 800, 1.2, 0.07, sd * 7);
    if (bar === 23 && st === 15) hat(k, t, true, 0.12);
    // end of loop breath
    if (bar === 31 && st === 12) noise(k, t, 0.3, 'highpass', 6000, 0.6, 0.03, 0.25);
  },
};
