/* Small synthesized sounds (Web Audio, no files): vibraphone, relay clicks, air tubes. They play only
   on the host's screen and follow its music button: muted music means no sounds. Phones stay silent and
   use a light vibration instead. */
import { musicOn } from '@/features/games/music';

let C: AudioContext | null = null, out: GainNode, noise: AudioBuffer, live = false;
export function enableSfx() {
  live = true;
  return () => { live = false; const c = C; C = null; void c?.close().catch(() => {}); };
}
function ac() {
  if (!live || !musicOn() || document.hidden) return null;
  try {
    if (!C) {
      C = new AudioContext(); out = C.createGain(); out.gain.value = 0.42;
      const comp = C.createDynamicsCompressor(); out.connect(comp); comp.connect(C.destination);
      noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (C.state === 'suspended') void C.resume().catch(() => {});
    return C;
  } catch { return null; }
}
/** Vibraphone bar: a sine, its 4th partial and a slow tremolo. */
function vibe(c: AudioContext, at: number, f: number, vol = 0.3, dur = 1.3) {
  const t = c.currentTime + at, g = c.createGain(), tr = c.createGain(), lfo = c.createOscillator(), ld = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  tr.gain.value = 0.8; lfo.frequency.value = 5.6; ld.gain.value = 0.2; lfo.connect(ld); ld.connect(tr.gain); g.connect(tr); tr.connect(out);
  for (const [m, v] of [[1, 1], [4, 0.18]] as const) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * m; a.gain.value = v; o.connect(a); a.connect(g); o.start(t); o.stop(t + dur); }
  lfo.start(t); lfo.stop(t + dur);
}
function air(c: AudioContext, at: number, f0: number, f1: number, dur: number, vol: number, q = 1.2) {
  const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
}
function blip(c: AudioContext, at: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number) {
  const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.01);
}
const play = (f: (c: AudioContext) => void) => () => { const c = ac(); if (c) f(c); };
export const sfx = {
  join: play((c) => { air(c, 0, 1800, 500, 0.28, 0.25); vibe(c, 0.2, 523.25, 0.22, 0.8); vibe(c, 0.29, 783.99, 0.22, 0.9); }),
  tube: play((c) => { blip(c, 0, 'square', 190, 70, 0.05, 0.14); air(c, 0.04, 300, 2600, 0.42, 0.4); blip(c, 0.44, 'triangle', 330, 880, 0.12, 0.2); }),
  key: play((c) => blip(c, 0, 'square', 1250 + Math.random() * 300, 500, 0.018, 0.05)),
  tick: play((c) => blip(c, 0, 'triangle', 1500, 1100, 0.05, 0.22)),
  count: play((c) => { vibe(c, 0, 440, 0.34, 0.5); blip(c, 0, 'triangle', 220, 215, 0.18, 0.2); }),
  launch: play((c) => { vibe(c, 0, 880, 0.35, 1.2); air(c, 0, 120, 1500, 1.1, 0.7, 0.7); }),
  stage: play((c) => { air(c, 0, 500, 3200, 0.4, 0.22); [293.66, 440, 554.37, 739.99].forEach((f, i) => vibe(c, 0.05 * i, f, 0.17)); }),
  print: play((c) => { for (let i = 0; i < 9; i++) blip(c, i * 0.075, 'square', 320 + i * 60, 240, 0.03, 0.04); air(c, 0, 900, 3000, 0.7, 0.1); }),
  finale: play((c) => { [392, 493.88, 587.33, 739.99, 880, 1174.66].forEach((f, i) => vibe(c, i * 0.09, f, 0.24, 1.7)); air(c, 0.1, 400, 5000, 0.8, 0.2); }),
};
/** A short buzz on phones (when the browser allows it). */
export const buzz = (p: number | number[]) => { try { if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(p); } catch { /* ignore */ } };
