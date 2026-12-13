/* "garden-party": the British bingo's own upbeat track, an original 60s British beat-pop / music-hall bounce (not a
   quotation of any song). G major, 132 bpm, straight eighths, 32 bars = 58 s:
   intro 4 (bells + harpsichord) / A 8 (harpsichord tune) / B 8 (brass chorus) / break 4 (tea-cup bells) / B' 8 (full band). */
import { brass, clap, hat, kick, mtof, noise, pluck, timpani, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const G: Ch = { r: 31, t: [67, 71, 74] }, D: Ch = { r: 38, t: [66, 69, 74] }, Em: Ch = { r: 40, t: [64, 67, 71] }, C: Ch = { r: 36, t: [64, 67, 72] };
const Bm: Ch = { r: 35, t: [66, 71, 74] }, D7: Ch = { r: 38, t: [66, 69, 72] };
const PA = [G, D, Em, C, G, D, C, D7], PB = [C, D, Bm, Em, C, D, G, G];
const MA: N[][] = [
  [[0, 74, 2], [2, 71, 2], [4, 74, 2], [6, 79, 4], [12, 78, 2], [14, 76, 2]], [[0, 74, 4], [4, 78, 2], [6, 81, 4], [12, 78, 4]],
  [[0, 79, 2], [2, 76, 2], [4, 79, 2], [6, 83, 4], [12, 81, 2], [14, 79, 2]], [[0, 76, 6], [8, 72, 2], [10, 74, 2], [12, 76, 4]],
  [[0, 74, 2], [2, 71, 2], [4, 74, 2], [6, 79, 4], [12, 78, 2], [14, 76, 2]], [[0, 78, 2], [2, 81, 2], [4, 78, 2], [6, 74, 4], [12, 76, 2], [14, 78, 2]],
  [[0, 79, 4], [4, 76, 2], [6, 72, 4], [12, 74, 2], [14, 76, 2]], [[0, 74, 8], [8, 78, 4], [12, 81, 4]],
];
const MB: N[][] = [
  [[0, 84, 4], [4, 83, 2], [6, 81, 2], [8, 79, 4], [12, 76, 4]], [[0, 81, 4], [4, 79, 2], [6, 78, 2], [8, 74, 8]],
  [[0, 78, 2], [2, 79, 2], [4, 81, 2], [6, 83, 2], [8, 86, 4], [12, 83, 4]], [[0, 83, 6], [6, 81, 2], [8, 79, 8]],
  [[0, 84, 4], [4, 86, 2], [6, 84, 2], [8, 83, 4], [12, 81, 4]], [[0, 81, 2], [2, 83, 2], [4, 81, 2], [6, 78, 2], [8, 74, 4], [12, 78, 4]],
  [[0, 79, 4], [4, 83, 4], [8, 86, 8]], [[0, 79, 8], [12, 74, 4]],
];

/** Tea-cup / church bell: inharmonic sines, long ring. */
function bell(k: Kit, t: number, m: number, v: number) {
  const f = mtof(m);
  tone(k, t, 'sine', f, 0, 1.4, v, undefined, 0.5, 0.002);
  tone(k, t, 'sine', f * 2.76, 0, 0.5, v * 0.35, undefined, 0.5, 0.002);
  tone(k, t, 'sine', f * 5.4, 0, 0.2, v * 0.15, undefined, 0.4, 0.002);
}
/** Bouncy upright bass (oom-pah). */
const bass = (k: Kit, t: number, m: number, sd: number) => { tone(k, t, 'triangle', mtof(m), 0, sd * 1.6, 0.34, undefined, 0, 0.004); tone(k, t, 'sine', mtof(m), 0, sd * 1.8, 0.22); };
const tamb = (k: Kit, t: number, v: number) => noise(k, t, 0.12, 'bandpass', 7500, 1.8, v, 0.06);

export const gardenparty: ThemeDef = {
  id: 'garden-party', bpm: 132, level: 0.9, rev: [0.32, 2.2], dry: 0.88, loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16;
    const sec = bar < 4 ? 'I' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 24 ? 'K' : 'F';
    const rel = sec === 'I' ? bar : sec === 'A' ? bar - 4 : sec === 'B' ? bar - 12 : sec === 'K' ? bar - 20 : bar - 24;
    const ch = (sec === 'B' || sec === 'F' ? PB : PA)[rel % 8]!;
    const band = sec === 'A' || sec === 'B' || sec === 'F';
    // bass: root on 1 and 3, fifth on 2 and 4 (with a walk-up on the last beat of each 2-bar phrase)
    if (band || (sec === 'I' && bar >= 2)) {
      if (st % 4 === 0) { const b = st / 4, m = b % 2 === 0 ? ch.r : ch.r + 7; bass(k, t, rel % 2 === 1 && b === 3 ? ch.r + 11 : m, sd); }
      if (sec === 'F' && st % 4 === 2) bass(k, t, ch.r + 12, sd * 0.6);
    }
    // harpsichord chords: off-beat chops (the bounce)
    if ((band || sec === 'K') && st % 4 === 2) ch.t.forEach((m, i) => pluck(k, t + i * 0.008, m, sec === 'K' ? 0.07 : 0.09, 0.25));
    if (sec === 'I' && st % 8 === 0) ch.t.forEach((m, i) => pluck(k, t + i * 0.03, m + 12, 0.1, 0.35));
    // drums: kick 1 + 3, snare-clap 2 + 4, tambourine eighths (sixteenths in the final chorus)
    if (band) {
      if (st === 0 || st === 8 || (sec === 'F' && st === 10)) kick(k, t, 0.7, 0.8, 140, 48, 0.25);
      if (st === 4 || st === 12) { clap(k, t, 0.22); noise(k, t, 0.14, 'bandpass', 1900, 0.8, 0.16, 0.09); }
      if (st % 2 === 0) tamb(k, t, st % 4 === 2 ? 0.09 : 0.05);
      else if (sec === 'F') tamb(k, t, 0.035);
      if (rel % 8 === 7 && st >= 12) { noise(k, t, 0.1, 'bandpass', 1900, 0.8, 0.1 + (st - 12) * 0.03, 0.07); }
      if (st % 4 === 0) hat(k, t, false, 0.03);
    }
    // melody: harpsichord in A, brass in B and the final chorus (with a harpsichord sparkle an octave up)
    if (band) {
      for (const [at, m, len] of (sec === 'A' ? MA : MB)[rel % 8]!) {
        if (at !== st) continue;
        if (sec === 'A') { pluck(k, t, m, 0.2, 0.3); pluck(k, t + 0.004, m - 12, 0.08, 0.2); }
        else { brass(k, t, m - 12, sd * len * 0.85, sec === 'F' ? 0.085 : 0.075, 0.3); if (sec === 'F') pluck(k, t, m, 0.12, 0.35); }
      }
    }
    // bells: on phrase starts, and the break's tea-cup bell tune
    if (sec === 'I' && st === 0) bell(k, t, [79, 74, 76, 71][bar]!, 0.09);
    if (sec === 'K') {
      const tune: N[] = [[0, 79, 4], [4, 83, 4], [8, 81, 4], [12, 74, 4]];
      for (const [at, m] of tune) if (at === st) bell(k, t, m + (rel % 2) * 2, 0.08);
      if (st === 0) timpani(k, t, ch.r + 12, 0.32);
      if (rel === 3 && st >= 8) noise(k, t, 0.12, 'bandpass', 1900, 0.8, 0.05 + (st - 8) * 0.02, 0.08); // snare roll back in
    }
    if ((sec === 'B' || sec === 'F') && rel === 0 && st === 0) bell(k, t, 91, 0.05);
    if (sec === 'F' && rel === 7 && st === 8) timpani(k, t, 43, 0.4);
  },
};
