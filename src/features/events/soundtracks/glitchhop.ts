/* "glitch-hop": Border Hop's own track (it used the events menu ragtime before). D minor, 110 bpm, swung 16ths, 32 bars = 70 s.
   Funky glitch hop: punchy kick + fat snare on 2 and 4, wobble bass (LFO on the filter, synced to the beat),
   a catchy square-wave hook with a dotted-eighth echo, "hey!" vocal chops (formant synth), bit-crushed blips,
   stutter edits at phrase ends and a tape-stop before the loop. Nothing like the ragtime of the events menu.
   intro 4 (filtered hook, build) / A 8 (groove + hook) / B 8 (answer hook, stabs, vox) / break 4 (vox melody,
   snare roll, riser) / drop 8 (everything, hook an octave up). */
import { clap, hat, kick, mtof, noise, pad, type Kit, type ThemeDef } from './engine';

const BPM = 110;
const SD = 60 / BPM / 4;
type N = [step: number, midi: number, len: number];
interface Ch { r: number; t: number[] }
const Dm: Ch = { r: 38, t: [62, 65, 69] }, Bb: Ch = { r: 34, t: [62, 65, 70] }, F: Ch = { r: 41, t: [60, 65, 69] }, C: Ch = { r: 36, t: [60, 64, 67] };
const Gm: Ch = { r: 43, t: [62, 67, 70] }, A: Ch = { r: 33, t: [61, 64, 69] };
const PA = [Dm, Bb, F, C], PB = [Gm, Bb, C, A], PK = [Bb, F, C, A];

/** The hook (call): "da-da-dat da da daaa". */
const HOOK_A: N[][] = [
  [[0, 81, 2], [3, 81, 1], [4, 79, 2], [6, 77, 2], [8, 74, 3], [11, 77, 1], [12, 79, 4]],
  [[0, 77, 2], [3, 77, 1], [4, 74, 2], [6, 72, 2], [8, 74, 6]],
  [[0, 81, 2], [3, 81, 1], [4, 79, 2], [6, 77, 2], [8, 81, 3], [11, 84, 1], [12, 86, 4]],
  [[0, 84, 2], [2, 81, 2], [4, 79, 2], [6, 76, 2], [8, 79, 4], [12, 77, 2], [14, 76, 2]],
];
/** The answer. */
const HOOK_B: N[][] = [
  [[0, 86, 2], [2, 82, 2], [4, 81, 2], [6, 79, 2], [8, 82, 3], [11, 81, 1], [12, 79, 4]],
  [[0, 77, 2], [3, 77, 1], [4, 79, 2], [6, 81, 2], [8, 82, 2], [10, 84, 2], [12, 86, 4]],
  [[0, 84, 2], [2, 82, 2], [4, 81, 2], [6, 79, 2], [8, 76, 3], [11, 79, 1], [12, 84, 4]],
  [[0, 85, 3], [3, 88, 1], [4, 85, 2], [6, 81, 2], [8, 76, 2], [10, 79, 2], [12, 81, 4]],
];
type BassKind = 'p' | 'w8' | 'w16' | 'w3';
const BASS_A: [step: number, iv: number, len: number, kind: BassKind][] = [[0, 0, 3, 'p'], [3, 12, 1, 'p'], [6, 0, 2, 'w8'], [10, 0, 4, 'w16'], [14, 7, 2, 'p']];
const BASS_B: [step: number, iv: number, len: number, kind: BassKind][] = [[0, 0, 2, 'p'], [2, 0, 1, 'p'], [4, 12, 2, 'w3'], [8, 0, 4, 'w8'], [12, 5, 2, 'w16'], [14, 7, 2, 'p']];
const RATE: Record<Exclude<BassKind, 'p'>, number> = { w8: (BPM / 60) * 2, w16: (BPM / 60) * 4, w3: (BPM / 60) * 3 };

/* ---------------------------------------------------------------- per-kit effects (built once per run) */
interface Fx { echo: GainNode; crush: GainNode; drive: GainNode }
const fxOf = new WeakMap<Kit, Fx>();
function fx(k: Kit): Fx {
  const hit = fxOf.get(k); if (hit) return hit;
  const c = k.c;
  // dotted-eighth echo, darker on every repeat
  const echo = c.createGain(), dl = c.createDelay(1), lp = c.createBiquadFilter(), fb = c.createGain(), wet = c.createGain();
  dl.delayTime.value = SD * 3; lp.type = 'lowpass'; lp.frequency.value = 2600; fb.gain.value = 0.34; wet.gain.value = 0.5;
  echo.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(k.bus);
  // 4-bit crusher (staircase curve)
  const crush = c.createGain(), sh = c.createWaveShaper(), hp = c.createBiquadFilter(), cv = new Float32Array(2048);
  for (let i = 0; i < cv.length; i++) { const x = (i / (cv.length - 1)) * 2 - 1; cv[i] = Math.round(x * 7) / 7; }
  sh.curve = cv; hp.type = 'highpass'; hp.frequency.value = 180;
  crush.connect(sh); sh.connect(hp); hp.connect(k.bus);
  // warm drive for the bass growl
  const drive = c.createGain(), ds = c.createWaveShaper(), dcv = new Float32Array(1024), dg = c.createGain();
  for (let i = 0; i < dcv.length; i++) { const x = (i / (dcv.length - 1)) * 2 - 1; dcv[i] = Math.tanh(2.6 * x) / Math.tanh(2.6); }
  ds.curve = dcv; ds.oversample = '2x'; dg.gain.value = 0.8;
  drive.connect(ds); ds.connect(dg); dg.connect(k.bus);
  const f = { echo, crush, drive }; fxOf.set(k, f); return f;
}
const toRev = (k: Kit, g: AudioNode, amt: number) => { const s = k.c.createGain(); s.gain.value = amt; g.connect(s); s.connect(k.rev); };

/* ---------------------------------------------------------------- instruments */
/** The hook: square + saw pluck with a tiny pitch chirp, filter envelope, echo. `cut` opens the intro. */
function lead(k: Kit, t: number, m: number, dur: number, peak: number, cut = 5200, crushed = false) {
  const c = k.c, f0 = mtof(m), g = c.createGain(), lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(cut, t); lp.frequency.exponentialRampToValueAtTime(Math.max(500, cut * 0.28), t + Math.min(dur, 0.35));
  for (const [type, dt, lv] of [['square', 0, 1], ['sawtooth', 9, 0.6]] as const) {
    const o = c.createOscillator(), og = c.createGain(); o.type = type; o.detune.value = dt; og.gain.value = lv;
    o.frequency.setValueAtTime(f0 * 2, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.012);
    o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.08);
  }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(peak * 0.55, t + 0.1);
  g.gain.setValueAtTime(peak * 0.55, t + Math.max(0.1, dur - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
  lp.connect(g); const e = fx(k); g.connect(crushed ? e.crush : k.bus); const es = c.createGain(); es.gain.value = 0.45; g.connect(es); es.connect(e.echo); toRev(k, g, 0.15);
  // body: soft sine an octave down
  const o2 = c.createOscillator(), g2 = c.createGain(); o2.type = 'sine'; o2.frequency.value = f0 / 2;
  g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(peak * 0.45, t + 0.005); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
  o2.connect(g2); g2.connect(k.bus); o2.start(t); o2.stop(t + dur + 0.08);
}
/** Wobble bass: detuned saw + square through a resonant lowpass whose cutoff an LFO swings in time. */
function wob(k: Kit, t: number, m: number, dur: number, rate: number, peak: number) {
  const c = k.c, f = mtof(m), lp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  lp.type = 'lowpass'; lp.Q.value = 9; lp.frequency.value = 520;
  lfo.type = 'sine'; lfo.frequency.value = rate; lg.gain.value = 430; lfo.connect(lg); lg.connect(lp.frequency);
  for (const [type, dt] of [['sawtooth', -8], ['square', 8]] as const) { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + dur + 0.06); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.setValueAtTime(peak, t + Math.max(0.01, dur - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.03);
  lp.connect(g); g.connect(fx(k).drive); lfo.start(t); lfo.stop(t + dur + 0.06);
}
/** Plucky bass note (no wobble) with a short filter blip. */
function pbass(k: Kit, t: number, m: number, dur: number, peak: number) {
  const c = k.c, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.value = mtof(m); lp.type = 'lowpass'; lp.Q.value = 6;
  lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(180, t + 0.18);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(fx(k).drive); o.start(t); o.stop(t + dur + 0.05);
}
/** Clean sub under everything (the drive and the small speakers keep the growl audible above it). */
function subb(k: Kit, t: number, m: number, dur: number, peak: number) {
  const o = k.c.createOscillator(), g = k.c.createGain(); o.type = 'sine'; o.frequency.value = mtof(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.setValueAtTime(peak, t + Math.max(0.02, dur - 0.05)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
  o.connect(g); g.connect(k.bus); o.start(t); o.stop(t + dur + 0.05);
}
/** Fat glitch-hop snare: body tone + noise crack + a clap layer. */
function snare(k: Kit, t: number, v = 1) {
  const c = k.c, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
  o.connect(g); g.connect(k.bus); o.start(t); o.stop(t + 0.16);
  noise(k, t, 0.25, 'bandpass', 1900, 0.8, 0.34 * v, 0.17, undefined, 0.22);
  noise(k, t, 0.12, 'highpass', 5200, 0.7, 0.12 * v, 0.07);
  clap(k, t, 0.14 * v);
}
const VOWEL = { ah: [800, 1150, 2900], eh: [560, 1750, 2600], oh: [450, 800, 2830] } as const;
/** Chopped vocal ("hey!", "yeah"): a scooped saw through three formant filters. */
function vox(k: Kit, t: number, m: number, dur: number, peak: number, vowel: keyof typeof VOWEL = 'eh') {
  const c = k.c, f = mtof(m), o = c.createOscillator(), g = c.createGain(), mix = c.createGain(); mix.gain.value = 1;
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.88, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.045);
  VOWEL[vowel].forEach((hz, i) => { const bp = c.createBiquadFilter(), bg = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = hz; bp.Q.value = 9; bg.gain.value = [1.6, 1, 0.45][i]!; o.connect(bp); bp.connect(bg); bg.connect(mix); });
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.012); g.gain.setValueAtTime(peak * 0.8, t + Math.max(0.03, dur - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  mix.connect(g); g.connect(k.bus); toRev(k, g, 0.3); const es = c.createGain(); es.gain.value = 0.3; g.connect(es); es.connect(fx(k).echo);
  o.start(t); o.stop(t + dur + 0.1);
}
/** Bit-crushed computer blip. */
function blip(k: Kit, t: number, m: number, v = 0.06) {
  const o = k.c.createOscillator(), g = k.c.createGain(); o.type = 'square'; o.frequency.value = mtof(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  o.connect(g); g.connect(fx(k).crush); o.start(t); o.stop(t + 0.1);
}
/** Funk chord stab (offbeats). */
function stab(k: Kit, t: number, ch: Ch, v = 0.05) {
  const c = k.c, lp = c.createBiquadFilter(), g = c.createGain(); lp.type = 'lowpass'; lp.Q.value = 2;
  lp.frequency.setValueAtTime(3400, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.14);
  ch.t.forEach((m) => [-6, 6].forEach((dt) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(lp); o.start(t); o.stop(t + 0.22); }));
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  lp.connect(g); g.connect(k.bus); toRev(k, g, 0.25);
}
/** Stutter: the same note retriggered in 32nds, climbing, through the crusher. */
function stutter(k: Kit, t: number, m: number, n: number, v = 0.06) {
  for (let i = 0; i < n; i++) lead(k, t + i * SD * 0.5, m + Math.floor(i / 2), SD * 0.42, v * (0.7 + i / (n * 2)), 4200, true);
}
/** Tape stop: the pitch and the filter fall to nothing. */
function tapeStop(k: Kit, t: number, m: number, dur: number) {
  const c = k.c, o = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m), t); o.frequency.exponentialRampToValueAtTime(mtof(m) * 0.12, t + dur);
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(120, t + dur);
  g.gain.setValueAtTime(0.18, t); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  o.connect(lp); lp.connect(g); g.connect(fx(k).drive); o.start(t); o.stop(t + dur + 0.05);
}
/** White-noise riser over `dur`. */
function riser(k: Kit, t: number, dur: number, v = 0.07) {
  const s = k.c.createBufferSource(), bp = k.c.createBiquadFilter(), g = k.c.createGain();
  s.buffer = k.noise; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  s.connect(bp); bp.connect(g); g.connect(k.bus); toRev(k, g, 0.4); s.start(t); s.stop(t + dur + 0.1);
}

/* ---------------------------------------------------------------- arrangement */
type Sec = 'I' | 'A' | 'B' | 'K' | 'D';
function where(bar: number): [Sec, number] {
  if (bar < 4) return ['I', bar];
  if (bar < 12) return ['A', bar - 4];
  if (bar < 20) return ['B', bar - 12];
  if (bar < 24) return ['K', bar - 20];
  return ['D', bar - 24];
}

export const glitchhop: ThemeDef = {
  id: 'glitch-hop', bpm: BPM, level: 0.5, rev: [0.2, 1.6], dry: 0.52, loop: 512,
  step(k: Kit, s, t0, sd) {
    const bar = (s >> 4) % 32, st = s % 16, [sec, rel] = where(bar);
    const t = t0 + (st % 2 ? sd * 0.16 : 0); // swing
    const secondHalf = (sec === 'D' && rel >= 4);
    const ch = (sec === 'K' ? PK : sec === 'B' || secondHalf ? PB : PA)[rel % 4]!;
    const groove = sec === 'A' || sec === 'B' || sec === 'D';

    // ---- drums
    const stut = (bar === 11 || bar === 19 || bar === 27) && st >= 12, tail = bar === 31 && st >= 12;
    if (groove && !tail) {
      if (st === 0 || st === 7 || st === 10 || (sec === 'D' && rel % 2 === 1 && st === 13)) kick(k, t, st === 0 ? 1 : 0.85, 0.4, 170, 44, 0.3);
      if (st === 4 || st === 12) snare(k, t, 1);
      if ((sec === 'B' || sec === 'D') && st === 9) snare(k, t, 0.22);
      if (rel % 2 === 1 && st === 15) snare(k, t, 0.28);
      const sixteenths = sec !== 'A' || rel >= 4;
      if (st === 14) hat(k, t, true, 0.09);
      else if (sixteenths || st % 2 === 0) hat(k, t, false, st % 4 === 2 ? 0.11 : 0.055);
    }
    if (sec === 'I') {
      if (rel >= 1 && st % 2 === 0) hat(k, t, false, st % 4 === 2 ? 0.08 : 0.04);
      if (rel >= 2 && (st === 0 || st === 10)) kick(k, t, 0.8, 0.5, 165, 44, 0.28);
      if (rel === 3 && st >= 8) snare(k, t, 0.15 + (st - 8) * 0.06);
      if (rel === 0 && st === 0) riser(k, t, sd * 16 * 2, 0.04);
    }
    if (sec === 'K') {
      if (rel >= 2 && (st === 4 || st === 12)) clap(k, t, 0.16);
      if (rel === 2 && st % 2 === 0) hat(k, t, false, 0.05);
      if (rel === 3) {
        if (st < 8 && st % 2 === 0) snare(k, t, 0.3 + st * 0.03);
        if (st >= 8) { snare(k, t, 0.45 + (st - 8) * 0.05); if (st >= 12) snare(k, t + sd * 0.5, 0.5 + (st - 12) * 0.07); }
      }
      if (rel === 2 && st === 0) riser(k, t, sd * 32, 0.08);
    }

    // ---- bass
    if (groove) {
      const pat = sec === 'A' ? BASS_A : BASS_B, outro = sec === 'D' && rel === 7 && st >= 8;
      for (const [at, iv, len, kind] of pat) if (at === st && !outro) {
        const m = ch.r + iv, dur = len * sd * 0.95;
        if (kind === 'p') pbass(k, t, m + 12, dur, 0.22); else wob(k, t, m + 12, dur, RATE[kind], 0.2);
        subb(k, t, m, dur, iv === 12 ? 0.12 : 0.26);
      }
      if (sec === 'D' && rel === 7 && st === 8) tapeStop(k, t, ch.r + 24, sd * 8);
    } else if (sec === 'I' && rel >= 2 && st === 0) subb(k, t, ch.r, sd * 15, 0.2);
    else if (sec === 'K' && st === 0 && rel < 3) subb(k, t, ch.r, sd * 15, 0.16);
    else if (sec === 'K' && rel === 3 && st === 12) tapeStop(k, t, 45, sd * 4);

    // ---- harmony
    if ((sec === 'B' || sec === 'D') && (st === 6 || st === 14)) stab(k, t, ch, sec === 'D' ? 0.05 : 0.042);
    if (sec === 'A' && rel >= 4 && st === 14) stab(k, t, ch, 0.035);
    if (sec === 'K' && st === 0 && rel < 3) ch.t.forEach((m) => pad(k, t, m, sd * 15, 0.03, 1600 + rel * 600, 0.4, 0.4));
    if (sec === 'I' && rel >= 2 && st === 0) ch.t.forEach((m) => pad(k, t, m, sd * 15, 0.022, 900 + rel * 300, 0.6, 0.35));

    // ---- hook
    if (sec === 'I' && rel >= 2) {
      for (const [at, m, len] of HOOK_A[rel]!) if (at === st) lead(k, t, m, len * sd * 0.9, 0.06, 900 + rel * 500 + st * 60);
    }
    if (sec === 'A' || sec === 'D') {
      const hook = (secondHalf ? HOOK_B : HOOK_A)[rel % 4]!;
      for (const [at, m, len] of hook) if (at === st && !stut) {
        lead(k, t, m, len * sd * 0.9, 0.075);
        if (sec === 'D') lead(k, t, m + 12, len * sd * 0.85, 0.03, 6500, true);
      }
    }
    if (sec === 'B') for (const [at, m, len] of HOOK_B[rel % 4]!) if (at === st && !stut) lead(k, t, m, len * sd * 0.9, rel < 4 ? 0.065 : 0.075);
    if (sec === 'K' && rel < 3) for (const [at, m, len] of HOOK_A[rel]!) if (at === st && (st % 4 === 0 || len >= 2)) vox(k, t, m - 12, len * sd * 0.9, 0.09, st % 8 === 0 ? 'ah' : 'oh');

    // ---- ear candy: "hey!", blips, stutters
    if ((sec === 'B' && rel === 3 && st === 12) || (sec === 'D' && rel === 0 && st === 0) || (sec === 'I' && rel === 3 && st === 14)) vox(k, t, 74, sd * 2.4, 0.13, 'eh');
    if ((sec === 'B' || sec === 'D') && (st === 3 || st === 11) && bar % 2 === 1) blip(k, t, ch.t[(st >> 2) % 3]! + 24, sec === 'D' ? 0.07 : 0.05);
    if (sec === 'D' && st === 15 && rel % 2 === 0) blip(k, t, ch.t[2]! + 24, 0.05);
    if ((bar === 11 || bar === 19 || bar === 27) && st === 12) stutter(k, t, (bar === 19 ? 81 : 77), 8, 0.06);
  },
};
