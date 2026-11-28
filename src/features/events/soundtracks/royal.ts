/* "british-royal": an original ceremonial piece (not a quotation of any anthem or march). D major, 104 bpm, 4/4 march,
   32 bars = 74 s. A fanfare (brass) / A' (brass + harpsichord + harmony) / B trio in G (harpsichord and strings,
   light-hearted) / A'' (full band, timpani on phrase ends, grand final cadence). */
import { brass, mtof, noise, pad, pluck, timpani, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const D: Ch = { r: 38, t: [62, 66, 69] }, G: Ch = { r: 43, t: [67, 71, 74] }, A: Ch = { r: 45, t: [69, 73, 76] }, Bm: Ch = { r: 35, t: [66, 69, 74] };
const A7: Ch = { r: 45, t: [67, 73, 76, 69] }, Gb: Ch = { r: 42, t: [66, 69, 74] }, Em: Ch = { r: 40, t: [64, 67, 71] }, C: Ch = { r: 36, t: [64, 67, 72] };
const D7: Ch = { r: 38, t: [66, 69, 72, 74] };
// 8-bar chord loops
const CA: Ch[] = [D, D, G, A, D, Bm, A7, D];
const CB: Ch[] = [G, Gb, Em, Em, C, G, D7, G];
// 2-bar melody phrases (steps 0-31)
const A1: N[] = [[0, 74, 3], [3, 74, 1], [4, 78, 4], [8, 81, 4], [12, 78, 2], [14, 74, 2], [16, 78, 3], [19, 78, 1], [20, 81, 4], [24, 86, 6], [30, 81, 2]];
const A2: N[] = [[0, 83, 3], [3, 83, 1], [4, 79, 4], [8, 74, 4], [12, 79, 4], [16, 81, 3], [19, 81, 1], [20, 76, 4], [24, 73, 4], [28, 76, 4]];
const A3: N[] = [[0, 74, 3], [3, 74, 1], [4, 78, 4], [8, 81, 4], [12, 86, 4], [16, 83, 3], [19, 81, 1], [20, 78, 4], [24, 74, 4], [28, 78, 4]];
const A4: N[] = [[0, 76, 3], [3, 79, 1], [4, 83, 4], [8, 81, 4], [12, 73, 4], [16, 74, 4], [20, 78, 2], [22, 81, 2], [24, 86, 8]];
const B1: N[] = [[0, 79, 4], [4, 83, 2], [6, 86, 2], [8, 83, 4], [12, 79, 4], [16, 78, 4], [20, 81, 2], [22, 78, 2], [24, 74, 4], [28, 78, 4]];
const B2: N[] = [[0, 76, 4], [4, 79, 2], [6, 83, 2], [8, 79, 4], [12, 76, 4], [16, 74, 4], [20, 78, 2], [22, 81, 2], [24, 78, 4], [28, 74, 4]];
const B3: N[] = [[0, 76, 4], [4, 79, 4], [8, 84, 4], [12, 79, 4], [16, 74, 4], [20, 79, 2], [22, 83, 2], [24, 86, 4], [28, 83, 4]];
const B4: N[] = [[0, 81, 4], [4, 84, 2], [6, 81, 2], [8, 78, 4], [12, 72, 4], [16, 79, 8], [24, 83, 4], [28, 86, 4]];
const PH: N[][] = [A1, A2, A3, A4, B1, B2, B3, B4];
/** Highest chord tone clearly below m (for the fanfare's harmony). */
const below = (m: number, ch: Ch) => { let best = m - 7; for (let o = -24; o <= 12; o += 12) for (const x of ch.t) { const v = x + o + 12; if (v < m - 2 && v > best) best = v; } return best; };

export const royal: ThemeDef = {
  id: 'british-royal', bpm: 104, level: 1.1, rev: [0.38, 2.4], loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16, sec = bar < 8 ? 0 : bar < 16 ? 1 : bar < 24 ? 2 : 3; // A, A', B, A''
    const trio = sec === 2, ch = trio ? CB[bar - 16]! : CA[bar % 8]!;
    const full = sec === 3, mid = sec === 1;
    // oom-pah: bass pluck on 1 and 3, fifth on 2 and 4; strings stab on the off-beats
    if (st % 4 === 0) {
      const beat = st / 4, m = beat % 2 === 0 ? ch.r : ch.r + 7;
      if (!trio || beat % 2 === 0) tone(k, t, 'triangle', mtof(m), 0, sd * 3, 0.26, undefined, 0.05, 0.006);
    }
    if (!trio && (st === 4 || st === 12)) ch.t.slice(0, 3).forEach((m) => pad(k, t, m, sd * 1.4, 0.034, 1500, 0.02, 0.2));
    // trio: harpsichord arpeggio in 8ths
    if (trio && st % 2 === 0) { const i = (st / 2) % 4, tn = [ch.t[0]!, ch.t[1]!, ch.t[2]!, ch.t[1]! + 12][i]!; pluck(k, t, tn, 0.07, 0.3); }
    if (trio && st === 0) ch.t.forEach((m) => pad(k, t, m - 12, sd * 15, 0.02, 900, 1.2, 0.3)); // soft strings under the trio
    // march snare (A' and A''), rim on every beat in A''
    if ((mid || full) && (st === 4 || st === 12)) { noise(k, t, 0.12, 'bandpass', 1900, 1.1, 0.16, 0.07); tone(k, t, 'sine', 190, 140, 0.08, 0.1); }
    if (full && (st === 14 || st === 15) && bar % 2 === 1) noise(k, t, 0.08, 'bandpass', 2100, 1.1, 0.1, 0.04);
    if (full && (st === 0 || st === 8)) noise(k, t, 0.06, 'highpass', 7000, 1, 0.05, 0.03);
    // melody: each 2-bar phrase lives in PH
    const ph = PH[trio ? 4 + ((bar - 16) >> 1) : (bar % 8) >> 1]!, ps = ((bar & 1) << 4) + st;
    for (const [at, m, len] of ph) {
      if (at !== ps) continue;
      const d = len * sd;
      if (!trio) {
        brass(k, t, m, d * 0.9, sec === 0 ? 0.075 : 0.085);
        if (mid || full) { brass(k, t, below(m, ch), d * 0.9, 0.04); pluck(k, t, m, 0.09, 0.3); }
        if (full) pluck(k, t, m + 12, 0.05, 0.4);
      } else {
        pluck(k, t, m, 0.2, 0.4);
        tone(k, t, 'triangle', mtof(m + 12), 0, d * 1.1, 0.045, undefined, 0.4, 0.04); // flute-like
      }
    }
    // timpani on phrase ends (last beat of every 2nd bar) and the downbeat of each 4 bars; roll + stinger at the end
    if (!trio && (bar & 1) === 1 && (st === 12 || st === 14)) timpani(k, t, st === 12 ? 50 : 45, mid || full ? 0.5 : 0.36);
    if (!trio && st === 0 && bar % 4 === 0) timpani(k, t, 38, 0.4);
    if (bar === 15 && st === 15) timpani(k, t, 50, 0.4);
    if (bar === 31) {
      if (st >= 8 && st % 2 === 0) timpani(k, t, 45 - (st === 14 ? 7 : 0), 0.3 + st * 0.012);
      if (st === 0) { [62, 66, 69, 74, 78].forEach((m, i) => brass(k, t, m, sd * 16, 0.07 - i * 0.004)); }
    }
    if (bar === 23 && st === 12) noise(k, t, 0.5, 'highpass', 6000, 0.5, 0.05, 0.4, undefined, 0.2); // cymbal-ish lift into the return
  },
};
