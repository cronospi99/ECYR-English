/* "check-up": the medical bingo's own track, an original bright clinic-pop (not a quotation of any song). F major,
   116 bpm, marimba hook, heartbeat kick ("lub-dub"), monitor-beep motif and warm e-piano. 32 bars = 66 s:
   intro 4 (monitor beeps + heartbeat) / A 8 (marimba tune) / B 8 (chorus) / break 4 (just the pulse) / B' 8 (full). */
import { clap, epiano, hat, kick, mtof, noise, pluck, sub, tone, type Kit, type ThemeDef } from './engine';

type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const F: Ch = { r: 41, t: [65, 69, 72, 76] }, Dm: Ch = { r: 38, t: [62, 65, 69, 72] }, Bb: Ch = { r: 34, t: [62, 65, 70, 74] }, C: Ch = { r: 36, t: [64, 67, 70, 72] };
const Am: Ch = { r: 33, t: [60, 64, 67, 72] }, Gm: Ch = { r: 43, t: [62, 65, 70, 74] };
const PA = [F, Dm, Bb, C, F, Dm, Bb, C], PB = [Bb, C, Am, Dm, Gm, C, F, F];
const MA: N[][] = [
  [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 81, 2], [8, 79, 4], [12, 77, 4]], [[0, 74, 2], [2, 77, 2], [4, 81, 4], [10, 79, 2], [12, 77, 4]],
  [[0, 77, 2], [2, 79, 2], [4, 82, 4], [8, 81, 2], [10, 79, 2], [12, 77, 4]], [[0, 79, 6], [8, 76, 2], [10, 77, 2], [12, 79, 4]],
  [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 81, 2], [8, 86, 4], [12, 84, 4]], [[0, 81, 2], [2, 84, 2], [4, 86, 4], [10, 84, 2], [12, 81, 4]],
  [[0, 82, 2], [2, 81, 2], [4, 79, 4], [8, 77, 2], [10, 79, 2], [12, 82, 4]], [[0, 79, 8], [12, 72, 4]],
];
const MB: N[][] = [
  [[0, 86, 4], [4, 84, 2], [6, 82, 2], [8, 81, 4], [12, 82, 4]], [[0, 84, 6], [6, 81, 2], [8, 79, 8]],
  [[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 76, 4], [12, 77, 4]], [[0, 74, 8], [8, 77, 4], [12, 81, 4]],
  [[0, 82, 4], [4, 86, 2], [6, 89, 2], [8, 86, 4], [12, 82, 4]], [[0, 84, 4], [4, 81, 2], [6, 79, 2], [8, 76, 4], [12, 79, 4]],
  [[0, 77, 4], [4, 81, 4], [8, 84, 8]], [[0, 89, 8], [12, 84, 4]],
];

/** Marimba: sine with its 4th partial, quick decay. */
function marimba(k: Kit, t: number, m: number, v: number) {
  const f = mtof(m);
  tone(k, t, 'sine', f, 0, 0.42, v, undefined, 0.3, 0.002);
  tone(k, t, 'sine', f * 3.93, 0, 0.06, v * 0.45, undefined, 0.2, 0.001);
  noise(k, t, 0.02, 'bandpass', Math.min(6000, f * 4), 2, v * 0.15, 0.012);
}
/** Patient-monitor beep. */
const beep = (k: Kit, t: number, m: number, v: number) => { tone(k, t, 'sine', mtof(m), 0, 0.09, v, undefined, 0.35, 0.002); tone(k, t, 'square', mtof(m), 0, 0.03, v * 0.08); };
/** Heartbeat: "lub" then softer "dub". */
function lub(k: Kit, t: number, v: number) { kick(k, t, v, 0.75, 120, 44, 0.3); }

export const checkup: ThemeDef = {
  id: 'check-up', bpm: 116, level: 0.82, rev: [0.34, 2.0], dry: 0.77, loop: 512,
  step(k: Kit, s, t, sd) {
    const bar = (s >> 4) % 32, st = s % 16, sw = st % 2 ? sd * 0.08 : 0;
    const sec = bar < 4 ? 'I' : bar < 12 ? 'A' : bar < 20 ? 'B' : bar < 24 ? 'K' : 'F';
    const rel = sec === 'I' ? bar : sec === 'A' ? bar - 4 : sec === 'B' ? bar - 12 : sec === 'K' ? bar - 20 : bar - 24;
    const ch = (sec === 'B' || sec === 'F' ? PB : PA)[rel % 8]!;
    const full = sec === 'A' || sec === 'B' || sec === 'F', hot = sec === 'B' || sec === 'F';
    // heartbeat kick: lub-dub on 1 and 3 (just the pulse in the intro and the break)
    if (st === 0 || st === 8) lub(k, t, full ? 0.72 : 0.6);
    if (st === 3 || st === 11) lub(k, t, full ? 0.42 : 0.36);
    if (hot && st === 14 && rel % 2 === 1) lub(k, t, 0.4);
    // monitor beeps: on every beat in the intro, a two-note "all good" motif at phrase ends
    if (sec === 'I' && st % 4 === 0) beep(k, t, 93, 0.07);
    if (sec === 'K' && st === 0) beep(k, t, 93, 0.08);
    if (full && rel % 4 === 3 && (st === 12 || st === 14)) beep(k, t, st === 12 ? 93 : 98, 0.055);
    if (sec === 'K' && rel === 3 && st >= 8 && st % 2 === 0) beep(k, t, 93 + (st - 8), 0.04 + (st - 8) * 0.004);
    // drums
    if (full) {
      if (st === 4 || st === 12) { clap(k, t, 0.22); noise(k, t, 0.12, 'bandpass', 2400, 0.8, 0.12, 0.08); }
      if (st % 2 === 0) hat(k, t + sw, st % 8 === 6, st % 4 === 2 ? 0.07 : 0.045);
      else if (hot) hat(k, t + sw, false, 0.028);
    }
    // bass: plucky, root + octave bounce
    if (full || (sec === 'I' && bar >= 2) || sec === 'K') {
      if (st === 0 || st === 8) sub(k, t, ch.r, sd * 3, 0.32);
      if (full && (st === 6 || st === 10 || st === 14)) pluck(k, t + sw, ch.r + 12, 0.16, 0.05);
    }
    // e-piano: held chord on the 1, light stab on the "and of 3"
    if ((full || sec === 'K') && (st === 0 || (hot && st === 10))) ch.t.forEach((m, i) => epiano(k, t + i * 0.01, m, st === 0 ? sd * 8 : sd * 2, (st === 0 ? 0.05 : 0.04) / (1 + i * 0.15), 0.35));
    // marimba melody (doubled an octave up with glassy sines in the final chorus); marimba arpeggio in the intro
    if (sec === 'A' || hot) {
      for (const [at, m] of (sec === 'A' ? MA : MB)[rel % 8]!) {
        if (at !== st) continue;
        marimba(k, t + sw, m, sec === 'A' ? 0.2 : 0.22);
        if (sec === 'F') tone(k, t + sw, 'triangle', mtof(m + 12), 0, 0.25, 0.04, undefined, 0.4);
      }
    }
    if (sec === 'I' && bar >= 1 && st % 2 === 0) marimba(k, t + sw, ch.t[(st / 2) % 4]! + 12, 0.09 + bar * 0.015);
    if (sec === 'K' && st % 4 === 2) marimba(k, t, ch.t[(st >> 2) % 4]!, 0.08);
  },
};
