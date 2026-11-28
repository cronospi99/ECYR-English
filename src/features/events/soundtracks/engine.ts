/* Shared synth kit for the procedural soundtracks (WebAudio only, no audio files). Every function takes a Kit so the
   same code runs on the live AudioContext and on an OfflineAudioContext (tests / previews). */
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

export interface Kit {
  c: BaseAudioContext;
  /** Music in; goes through the sidechain `pump`. */
  bus: GainNode;
  /** Bypasses the pump (kicks). */
  dry: GainNode;
  /** Reverb send. */
  rev: ConvolverNode;
  /** Per-theme fade (crossfade / stop). */
  fade: GainNode;
  pump: GainNode;
  noise: AudioBuffer;
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
const irCache = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();
const ksCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

export function makeMaster(c: BaseAudioContext, dest: AudioNode): GainNode {
  const g = c.createGain(); g.gain.value = 0.85;
  const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
  g.connect(comp); comp.connect(dest);
  return g;
}

export function makeKit(c: BaseAudioContext, dest: AudioNode, level: number, revGain: number, revSecs: number, fadeStart = 1, dryLevel = level): Kit {
  let noise = noiseCache.get(c);
  if (!noise) { noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noiseCache.set(c, noise); }
  let irs = irCache.get(c); if (!irs) { irs = new Map(); irCache.set(c, irs); }
  let ir = irs.get(revSecs);
  if (!ir) { const L = (c.sampleRate * revSecs) | 0; ir = c.createBuffer(2, L, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3; } irs.set(revSecs, ir); }
  const fade = c.createGain(); fade.gain.value = fadeStart; fade.connect(dest);
  const bus = c.createGain(); bus.gain.value = level;
  const pump = c.createGain(); bus.connect(pump); pump.connect(fade);
  const dry = c.createGain(); dry.gain.value = dryLevel; dry.connect(fade);
  const rev = c.createConvolver(); rev.buffer = ir; const vg = c.createGain(); vg.gain.value = revGain; rev.connect(vg); vg.connect(fade);
  return { c, bus, dry, rev, fade, pump, noise };
}

export const env = (g: GainNode, t: number, a: number, peak: number, dec: number) => {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
};
const send = (k: Kit, from: AudioNode, amt: number) => { if (amt <= 0) return; const s = k.c.createGain(); s.gain.value = amt; from.connect(s); s.connect(k.rev); };

export function tone(k: Kit, t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, dest?: AudioNode, rev = 0, a = 0.003) {
  const o = k.c.createOscillator(), g = k.c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
  env(g, t, a, peak, dur); o.connect(g); g.connect(dest ?? k.bus); send(k, g, rev); o.start(t); o.stop(t + a + dur + 0.05);
}
export function noise(k: Kit, t: number, dur: number, type: BiquadFilterType, f: number, q: number, peak: number, dec: number, dest?: AudioNode, rev = 0) {
  const s = k.c.createBufferSource(); s.buffer = k.noise;
  const fl = k.c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const g = k.c.createGain(); env(g, t, 0.002, peak, dec);
  s.connect(fl); fl.connect(g); g.connect(dest ?? k.bus); send(k, g, rev); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  return fl;
}
export function kick(k: Kit, t: number, vel = 1, depth = 0.45, f0 = 155, f1 = 46, dec = 0.33) {
  const o = k.c.createOscillator(), g = k.c.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.13);
  env(g, t, 0.003, vel, dec); o.connect(g); g.connect(k.dry); o.start(t); o.stop(t + 0.4);
  k.pump.gain.cancelScheduledValues(t); k.pump.gain.setValueAtTime(depth, t); k.pump.gain.linearRampToValueAtTime(1, t + 0.2);
}
export const clap = (k: Kit, t: number, v = 0.5) => { for (let i = 0; i < 3; i++) noise(k, t + i * 0.011, 0.2, 'bandpass', 1400, 1.2, v, 0.09 + i * 0.03); };
export const hat = (k: Kit, t: number, open: boolean, v = 0.2) => { noise(k, t, 0.3, 'highpass', open ? 6500 : 8000, 0.7, v, open ? 0.16 : 0.035); };

function ksBuf(k: Kit, m: number, damp: number, secs: number, drive: number): AudioBuffer {
  let cache = ksCache.get(k.c); if (!cache) { cache = new Map(); ksCache.set(k.c, cache); }
  const key = `${m}|${damp}|${secs}|${drive}`, hit = cache.get(key); if (hit) return hit;
  const sr = k.c.sampleRate, N = Math.round(sr / mtof(m)), len = (sr * secs) | 0, b = k.c.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N);
  for (let i = 0; i < N; i++) r[i] = Math.random() * 2 - 1;
  let p = 0;
  for (let i = 0; i < len; i++) { const nx = (p + 1) % N, v = r[p]!; d[i] = v + drive * Math.tanh(4 * v) * (i < sr * 0.6 ? 1 : 0); r[p] = damp * (v + r[nx]!); p = nx; }
  cache.set(key, b); return b;
}
/** Karplus-Strong sitar pluck (the Diwali bingo's). */
export function sitar(k: Kit, t: number, m: number, v = 0.32, dest?: AudioNode) {
  const s = k.c.createBufferSource(); s.buffer = ksBuf(k, m, 0.4985, 1.6, 0.35);
  const f = k.c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 2400; f.gain.value = 8; f.Q.value = 2;
  const g = k.c.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(dest ?? k.bus); send(k, g, 0.4); s.start(t); s.stop(t + 1.6);
}
/** Plucked string / harpsichord: Karplus-Strong, bright and short. */
export function pluck(k: Kit, t: number, m: number, v = 0.2, rev = 0.3) {
  const s = k.c.createBufferSource(); s.buffer = ksBuf(k, m, 0.4965, 1.1, 0.5);
  const f = k.c.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 3200; f.gain.value = 6; f.Q.value = 1.2;
  const g = k.c.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(k.bus); send(k, g, rev); s.start(t); s.stop(t + 1.1);
}
/** Detuned saw through a lowpass: brass fanfare note. */
export function brass(k: Kit, t: number, m: number, dur: number, peak: number, rev = 0.35) {
  const f = k.c.createBiquadFilter(), g = k.c.createGain(); f.type = 'lowpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(650, t); f.frequency.exponentialRampToValueAtTime(3000, t + 0.09);
  [-7, 7].forEach((dt) => { const o = k.c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + dur + 0.12); });
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.035); g.gain.setValueAtTime(peak * 0.85, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
  f.connect(g); g.connect(k.bus); send(k, g, rev);
}
export function timpani(k: Kit, t: number, m: number, peak: number) {
  const f = mtof(m);
  tone(k, t, 'sine', f * 1.3, f, 1.1, peak, k.dry, 0.25, 0.004); tone(k, t, 'sine', f * 2.02, f * 1.98, 0.35, peak * 0.3, k.dry);
  noise(k, t, 0.12, 'lowpass', 380, 0.7, peak * 0.7, 0.08, k.dry);
}
/** Electric piano (FM, Rhodes-ish). */
export function epiano(k: Kit, t: number, m: number, dur: number, peak: number, rev = 0.3) {
  const f = mtof(m), c = k.c, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(), lp = c.createBiquadFilter();
  car.type = 'sine'; mod.type = 'sine'; car.frequency.value = f; mod.frequency.value = f; car.detune.value = (m % 3 - 1) * 3;
  mg.gain.setValueAtTime(f * 1.4, t); mg.gain.exponentialRampToValueAtTime(f * 0.12, t + Math.min(dur, 1.2) * 0.7);
  mod.connect(mg); mg.connect(car.frequency);
  lp.type = 'lowpass'; lp.frequency.value = 3200;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.006); g.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  car.connect(lp); lp.connect(g); g.connect(k.bus); send(k, g, rev);
  car.start(t); mod.start(t); car.stop(t + dur + 0.3); mod.stop(t + dur + 0.3);
  tone(k, t, 'sine', f * 7, 0, 0.05, peak * 0.25, k.bus); // tine
}
export function sub(k: Kit, t: number, m: number, dur: number, peak: number) {
  const o = k.c.createOscillator(), g = k.c.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(mtof(m) * 1.6, t); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.01); g.gain.setValueAtTime(peak, t + dur * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(k.bus); o.start(t); o.stop(t + dur + 0.05);
}
/** Slow detuned saw pad (sustained chord note). */
export function pad(k: Kit, t: number, m: number, dur: number, peak: number, cut: number, att = 0.5, rev = 0.3) {
  const f = k.c.createBiquadFilter(), g = k.c.createGain(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5;
  [-9, 9].forEach((dt) => { const o = k.c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(f); o.start(t); o.stop(t + dur + 0.6); });
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + att); g.gain.setValueAtTime(peak, t + Math.max(att, dur - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5);
  f.connect(g); g.connect(k.bus); send(k, g, rev);
}

export interface ThemeDef {
  id: string;
  bpm: number;
  /** Music-bus level inside the soundtrack master. */
  level: number;
  rev: [gain: number, secs: number];
  /** Level of the kick/timpani path that bypasses the sidechain (defaults to `level`). */
  dry?: number;
  /** Steps (16ths) of the full loop. */
  loop: number;
  /** Optional sustained layer; returns its stopper. */
  start?: (k: Kit, t: number) => () => void;
  step: (k: Kit, s: number, t: number, sd: number) => void;
}
