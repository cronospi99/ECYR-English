/* WebAudio for the events: shared context, SFX and the victory stinger. No audio files. */
let C: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
export const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function ctx(): AudioContext | null {
  if (!C) {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return null;
    C = new A();
    master = C.createGain(); master.gain.value = 0.9;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(C.destination);
    noise = C.createBuffer(1, C.sampleRate, C.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (C.state === 'suspended') void C.resume().catch(() => {});
  return C;
}
export const out = () => (ctx() ? master : null);
export const noiseBuf = () => noise;
export const unlockAudio = () => { ctx(); };

let sfxOn = (() => { try { return localStorage.getItem('events:sfx') !== '0'; } catch { return true; } })();
export const sfxEnabled = () => sfxOn;
export function setSfx(v: boolean) { sfxOn = v; try { localStorage.setItem('events:sfx', v ? '1' : '0'); } catch { /* ignore */ } }

function env(g: GainNode, t: number, a: number, peak: number, dec: number) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
export function tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, a = 0.005, dest?: AudioNode) {
  const c = C!, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
  env(g, t, a, peak, dur); o.connect(g); g.connect(dest ?? master); o.start(t); o.stop(t + a + dur + 0.05);
}
export function burst(t: number, dur: number, peak: number, hz: number, q = 0.7, type: BiquadFilterType = 'bandpass', dest?: AudioNode) {
  const c = C!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = hz; f.Q.value = q;
  env(g, t, 0.003, peak, dur); s.connect(f); f.connect(g); g.connect(dest ?? master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

type Sfx = 'ball' | 'mark' | 'reject' | 'bingo' | 'win' | 'tick' | 'pop' | 'whoosh';
export function sfx(kind: Sfx) {
  if (!sfxOn || !ctx()) return;
  const t = C!.currentTime + 0.01;
  switch (kind) {
    case 'ball': { // tumbling rattle, then a pop and a bright "ding"
      for (let i = 0; i < 9; i++) burst(t + i * 0.055 + Math.random() * 0.02, 0.05, 0.16, 1800 + Math.random() * 2400, 3);
      tone(t + 0.5, 'sine', 420, 880, 0.18, 0.3); tone(t + 0.52, 'triangle', 1318, 1318, 0.5, 0.14); tone(t + 0.52, 'triangle', 1760, 1760, 0.4, 0.08);
      break;
    }
    case 'mark': tone(t, 'sine', 180, 70, 0.14, 0.5); burst(t, 0.05, 0.12, 900, 1); tone(t + 0.06, 'triangle', 988, 988, 0.22, 0.1); break;
    case 'reject': tone(t, 'sawtooth', 150, 90, 0.26, 0.16); tone(t + 0.13, 'sawtooth', 120, 70, 0.3, 0.16); break;
    case 'tick': tone(t, 'square', 1200, 1200, 0.03, 0.05); break;
    case 'pop': tone(t, 'sine', 500, 180, 0.12, 0.3); break;
    case 'whoosh': burst(t, 0.35, 0.18, 1200, 0.6); break;
    case 'bingo': [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(t + i * 0.08, 'triangle', f, f, 0.5, 0.18); tone(t + i * 0.08, 'sine', f * 2, f * 2, 0.3, 0.06); }); break;
    case 'win': { // trumpet fanfare + piano glissando (~2.2 s)
      const notes: [number, number, number][] = [[67, 0, 0.18], [67, 0.2, 0.18], [67, 0.4, 0.18], [72, 0.6, 0.5], [76, 1.15, 0.3], [79, 1.5, 0.7]];
      for (const [m, at, dur] of notes) {
        const f = mtof(m), g = C!.createGain(), fl = C!.createBiquadFilter();
        fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t + at); fl.frequency.exponentialRampToValueAtTime(3600, t + at + 0.1); fl.connect(g); g.connect(master);
        for (const dt of [-6, 6]) { const o = C!.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(fl); o.start(t + at); o.stop(t + at + dur + 0.1); }
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(0.13, t + at + 0.03); g.gain.setValueAtTime(0.11, t + at + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur + 0.08);
      }
      for (let i = 0; i < 18; i++) tone(t + 0.1 + i * 0.045, 'triangle', mtof(60 + i * 1.7), mtof(60 + i * 1.7), 0.3, 0.07, 0.003);
      [60, 64, 67, 72].forEach((m) => tone(t + 1.5, 'triangle', mtof(m), mtof(m), 0.7, 0.07));
      break;
    }
  }
}
