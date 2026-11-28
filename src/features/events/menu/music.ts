/* Procedural ragtime / swing for the menu (WebAudio only): stride piano, walking bass, brush drums, 78 rpm
   filter and crackle. 128 BPM, swing 1.9:1, 8 bars looping C - A7 - D7 - G7 (x2). Off by default. */
import { ctx, out, noiseBuf, mtof } from '../audio';

const KEY = 'events:music';
export const musicPref = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setMusicPref = (v: boolean) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } };

const BPM = 128, EIGHTH = 60 / BPM / 2, PAIR = EIGHTH * 2;
const LONG = (PAIR * 1.9) / 2.9; // first eighth of a pair (swing 1.9:1)
const CH = [
  { root: 36, tones: [48, 52, 55], mel: [72, 76, 79, 74, 71, 67] },
  { root: 33, tones: [45, 49, 52, 55], mel: [73, 76, 69, 79, 72, 81] },
  { root: 38, tones: [50, 54, 57, 60], mel: [74, 78, 69, 72, 81, 76] },
  { root: 31, tones: [43, 47, 50, 53], mel: [71, 74, 77, 79, 67, 72] },
];
const TEMPL = [[0, 2, 3, 5, 7], [0, 1, 3, 4, 6, 7], [1, 3, 4, 6], [0, 2, 4, 5, 7], [0, 3, 4, 6, 7]];

let bus: GainNode | null = null, wave: PeriodicWave | null = null, timer: ReturnType<typeof setInterval> | null = null;
let next = 0, step = 0, on = false;

function chain(c: AudioContext) {
  if (bus) return bus;
  bus = c.createGain(); bus.gain.value = 0.35;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  bus.connect(lp); lp.connect(comp); comp.connect(out()!);
  const re = new Float32Array(17), im = new Float32Array(17);
  for (let n = 1; n < 17; n += 2) im[n] = 1 / n;
  wave = c.createPeriodicWave(re, im);
  return bus;
}
function note(c: AudioContext, t: number, m: number, dur: number, type: 'tri' | 'wave' | 'sine', peak: number, cut: number, att = 0.005) {
  const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
  if (type === 'wave' && wave) o.setPeriodicWave(wave); else o.type = type === 'sine' ? 'sine' : 'triangle';
  o.frequency.value = mtof(m); o.detune.value = (Math.random() - 0.5) * 24; // honky-tonk
  f.type = 'lowpass'; f.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dur);
  o.connect(f); f.connect(g); g.connect(bus!); o.start(t); o.stop(t + att + dur + 0.05);
}
function noise(c: AudioContext, t: number, dur: number, peak: number, hz: number, q: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bus!); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.05);
}

function schedule(c: AudioContext, s: number, t: number) {
  const bar = Math.floor(s / 8) % 8, e = s % 8, beat = Math.floor(e / 2), chord = CH[bar % 4]!;
  if (e % 2 === 0) { // on the beat
    if (beat === 0 || beat === 2) { note(c, t, chord.root + (beat === 2 ? 7 : 0) + 12, 0.28, 'wave', 0.07, 1800); }
    else chord.tones.forEach((m) => note(c, t, m + 12, 0.28, 'tri', 0.05, 1800));
    // walking bass on the quarters (approach the next root)
    const walk = [chord.root, chord.root + 4, chord.root + 7, (CH[(bar + 1) % 4]!.root) - 1][beat]!;
    note(c, t, walk, 0.22, 'tri', 0.2, 400, 0.008);
    noise(c, t, 0.09, 0.05, 5000, 0.7); // brush swish
    if (beat === 0 || beat === 2) note(c, t, 35, 0.18, 'sine', 0.15, 200);
    else { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 8000; g.gain.setValueAtTime(0.012, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(bus!); o.start(t); o.stop(t + 0.06); }
  }
  // right-hand syncopated melody (deterministic per bar)
  const tpl = TEMPL[(bar * 3 + (bar > 3 ? 1 : 0)) % TEMPL.length]!;
  if (tpl.includes(e)) { const k = (bar * 7 + e * 3) % chord.mel.length; note(c, t, chord.mel[k]!, 0.2, 'wave', 0.08, 2600); }
}

function pump() {
  const c = ctx();
  if (!c || !on) return;
  while (next < c.currentTime + 0.25) {
    schedule(c, step, next);
    next += step % 2 === 0 ? LONG : PAIR - LONG;
    step = (step + 1) % 64;
  }
  if (Math.random() < 0.25) noise(c, c.currentTime + Math.random() * 0.05, 0.012, 0.02, 3000, 0.5); // crackle
}
const onVis = () => { if (document.hidden) { if (timer) { clearInterval(timer); timer = null; } void ctx()?.suspend(); } else if (on) { const c = ctx(); if (c) { next = c.currentTime + 0.05; if (!timer) timer = setInterval(pump, 50); } } };

export function startMusic() {
  const c = ctx(); if (!c || on) return;
  chain(c); on = true; step = 0; next = c.currentTime + 0.08;
  timer = setInterval(pump, 50);
  document.addEventListener('visibilitychange', onVis);
}
export function stopMusic() {
  on = false; if (timer) { clearInterval(timer); timer = null; }
  document.removeEventListener('visibilitychange', onVis);
}
export const musicPlaying = () => on;
