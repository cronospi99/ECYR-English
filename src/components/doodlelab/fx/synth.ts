/* A tiny synthesizer (Web Audio, no files) with the instruments of the Doodle Lab: vibraphone, relay
   clicks and air tubes. Each game brings its own rule for when it may sound. */
export interface Synth {
  /** Vibraphone bar: a sine, its 4th partial and a slow tremolo. */
  vibe: (at: number, f: number, vol?: number, dur?: number) => void;
  /** Filtered noise that sweeps from f0 to f1. */
  air: (at: number, f0: number, f1: number, dur: number, vol: number, q?: number) => void;
  blip: (at: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number) => void;
}

export function makeSynth(allowed: () => boolean, volume = 0.42) {
  let C: AudioContext | null = null, out: GainNode, noise: AudioBuffer;
  function ac() {
    if (!allowed() || document.hidden) return null;
    try {
      if (!C) {
        C = new AudioContext(); out = C.createGain(); out.gain.value = volume;
        const comp = C.createDynamicsCompressor(); out.connect(comp); comp.connect(C.destination);
        noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (C.state === 'suspended') void C.resume().catch(() => {});
      return C;
    } catch { return null; }
  }
  const of = (c: AudioContext): Synth => ({
    vibe(at, f, vol = 0.3, dur = 1.3) {
      const t = c.currentTime + at, g = c.createGain(), tr = c.createGain(), lfo = c.createOscillator(), ld = c.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      tr.gain.value = 0.8; lfo.frequency.value = 5.6; ld.gain.value = 0.2; lfo.connect(ld); ld.connect(tr.gain); g.connect(tr); tr.connect(out);
      for (const [m, v] of [[1, 1], [4, 0.18]] as const) { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = f * m; a.gain.value = v; o.connect(a); a.connect(g); o.start(t); o.stop(t + dur); }
      lfo.start(t); lfo.stop(t + dur);
    },
    air(at, f0, f1, dur, vol, q = 1.2) {
      const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.02);
    },
    blip(at, type, f0, f1, dur, vol) {
      const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.01);
    },
  });
  return {
    /** A sound that does nothing while it is not allowed. */
    play: (f: (s: Synth) => void) => () => { const c = ac(); if (c) f(of(c)); },
    /** Call from a tap: phones only allow sound after one. */
    unlock: () => { ac(); },
    close: () => { const c = C; C = null; void c?.close().catch(() => {}); },
  };
}
/** A short buzz on phones (when the browser allows it). */
export const buzz = (p: number | number[]) => { try { if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(p); } catch { /* ignore */ } };
