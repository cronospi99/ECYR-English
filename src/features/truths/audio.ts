/* Two Truths & a Lie — sound. The soundtrack is the game's existing loop ("sunny", from
   public/modules/_arcade/loopmusic.js: same notes, tempo, waves and mix), now played inside the app,
   followed by three new parts written for it (same key, tempo and instruments) so the music flows
   from one into the next: sunny ×2 → lift ×2 → drift → charge → back to sunny.
   The effects are new, all synthesized with Web Audio (no audio files).
   The band (band.ts) now plays that same music with real instruments, by moments; what is here takes over when its
   files cannot be loaded. */
import { bandPrefs, banded, hit, openBand, unlockBand } from './band';
import { ctx as sharedCtx } from '@/features/events/audio';

let C: AudioContext | null = null;
let master: GainNode, music: GainNode, sfx: GainNode, verb: ConvolverNode, noise: AudioBuffer;
const load = (k: string) => { try { return localStorage.getItem(k) !== '0'; } catch { return true; } };
let musicOn = load('arcade:music'); // the same switch the old game used
let sfxOn = load('truths:sfx');
export const prefs = () => ({ music: musicOn, sfx: sfxOn });
export function setMusic(v: boolean) { musicOn = v; try { localStorage.setItem('arcade:music', v ? '1' : '0'); } catch { /* ignore */ } bandPrefs(prefs()); if (v) startMusic(); else stopMusic(); }
export function setSfx(v: boolean) { sfxOn = v; try { localStorage.setItem('truths:sfx', v ? '1' : '0'); } catch { /* ignore */ } bandPrefs(prefs()); }
/** The projector or a phone is ready to sound. Returns what undoes it. */
export const openSound = (phone = false) => openBand(phone, prefs(), () => { if (!phone && wantMusic) startMusic(); });

function ac(): AudioContext | null {
  if (!C) {
    C = sharedCtx();
    if (!C) return null;
    master = C.createGain(); master.gain.value = 0.9;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 3.5;
    master.connect(comp); comp.connect(C.destination);
    music = C.createGain(); music.gain.value = 0.16; music.connect(master); // loopmusic.js master gain
    sfx = C.createGain(); sfx.gain.value = 0.75; sfx.connect(master);
    verb = C.createConvolver();
    const L = Math.floor(C.sampleRate * 2.2), ir = C.createBuffer(2, L, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const dd = ir.getChannelData(ch); for (let i = 0; i < L; i++) dd[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 2.6; }
    verb.buffer = ir;
    const vg = C.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(master);
    noise = C.createBuffer(1, C.sampleRate, C.sampleRate);
    const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  if (C.state === 'suspended') void C.resume().catch(() => {});
  return C;
}
/** Call from a tap: browsers only start audio after a gesture. */
export function unlock() { if (banded()) { unlockBand(); return; } ac(); if (musicOn && wantMusic) startMusic(); }

/* ------------------------------------------------------------------ soundtrack (loopmusic.js "sunny") */
const BASE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = (n: string) => { const m = /^([A-G]#?)(\d)$/.exec(n); return m ? 12 * (Number(m[2]) + 1) + BASE[m[1]!]! : null; };
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
const seq = (s: string) => s.trim().split(/\s+/);
const TUNE = {
  bpm: 124,
  lead: seq('E5 - G5 - C6 - G5 - A5 . G5 - E5 - D5 - C5 - D5 - E5 - G5 - E5 - D5 - C5 . . - ' +
    'E5 - G5 - C6 - G5 - A5 . C6 - D6 - C6 - A5 - G5 . E5 - G5 . A5 - G5 . . - - -'),
  bass: seq('C3 - - - C3 - G2 - A2 - - - A2 - E2 - F2 - - - F2 - C3 - G2 - - - G2 - B2 - ' +
    'C3 - - - C3 - G2 - A2 - - - A2 - E2 - F2 - - - G2 - - - C3 - - - C3 - - -'),
  drums: seq('k - h - s - h - k - h k s - h - k - h - s - h - k - h k s - h h ' +
    'k - h - s - h - k - h k s - h - k - h - s - h - k h k h s - s s'),
  leadWave: 'square' as OscillatorType, bassWave: 'triangle' as OscillatorType,
};
type Part = { lead: string[]; bass: string[]; drums: string[] };
/* New parts (4 bars each, 64 sixteenths, C major at the same 124 bpm). */
const LIFT: Part = { // F G Em Am F G C C: the melody climbs, the drums fill at the end
  lead: seq('A5 - C6 - A5 - F5 - G5 - B5 - D6 . B5 - G5 - E5 - G5 - B5 - C6 . . - A5 - E5 - ' +
    'F5 - A5 - C6 - A5 - D6 - C6 - B5 - G5 - E5 - G5 - C6 . . . E6 . D6 - C6 - - -'),
  bass: seq('F2 - - - F2 - C3 - G2 - - - G2 - D3 - E2 - - - E2 - B2 - A2 - - - A2 - E2 - ' +
    'F2 - - - F2 - A2 - G2 - - - G2 - B2 - C3 - - - C3 - G2 - C3 - - - E3 - G2 -'),
  drums: seq('k - h - s - h - k - h k s - h - k - h - s - h - k - h k s - h - ' +
    'k - h - s - h - k - h k s - h - k - h - s - h - k - s - s s s s'),
};
const DRIFT: Part = { // Am F C G: a lighter half-time breather with long notes
  lead: seq('E5 . . . C5 . . . A4 . . . C5 . E5 . F5 . . . A5 . . . C6 . . . A5 . F5 . ' +
    'E5 . . . G5 . . . C6 . . . E6 . . . D6 . . . B5 . . . G5 . . . D5 - - -'),
  bass: seq('A2 . . . - - A2 - A2 . . . - - E2 - F2 . . . - - F2 - F2 . . . - - C3 - ' +
    'C3 . . . - - C3 - C3 . . . - - G2 - G2 . . . - - G2 - G2 . . . B2 - D3 -'),
  drums: seq('k - - - h - - - s - - - h - - - k - - - h - - - s - - - h - - - ' +
    'k - - - h - - - s - - - h - - - k - - - h - - - s - h - s s s s'),
};
const CHARGE: Part = { // Dm G C Am F G G G: builds up with a snare roll back into the main theme
  lead: seq('D5 - F5 - A5 - F5 - G5 - B5 - D6 - B5 - C6 - G5 - E5 - G5 - A5 - C6 - E6 . . - ' +
    'F5 - A5 - C6 - F6 - G5 - B5 - D6 - G5 - D6 . B5 . G5 . B5 . D6 . . . . . - -'),
  bass: seq('D3 - - - D3 - A2 - G2 - - - G2 - D3 - C3 - - - C3 - G2 - A2 - - - A2 - E2 - ' +
    'F2 - - - F2 - C3 - G2 - - - G2 - D3 - G2 - G2 - G2 - G2 - G2 G2 G2 G2 G2 G2 G2 G2'),
  drums: seq('k - h - s - h - k - h k s - h - k - h - s - h - k - h k s - h - ' +
    'k - h - s - h - k - h k s - h - s - s - s - s - s s s s s s s s'),
};
const SONG: Part[] = [TUNE, TUNE, LIFT, LIFT, DRIFT, CHARGE];
if (import.meta.env?.DEV) for (const p of SONG) if (p.lead.length !== 64 || p.bass.length !== 64 || p.drums.length !== 64) console.warn('[truths] a music part is not 64 steps', p);
let timer: ReturnType<typeof setInterval> | null = null, step = 0, nextAt = 0, wantMusic = false;
function mNote(m: number, t: number, dur: number, wave: OscillatorType, vol: number) {
  const o = C!.createOscillator(), g = C!.createGain();
  o.type = wave; o.frequency.value = hz(m);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(music); o.start(t); o.stop(t + dur + 0.02);
}
function mNoise(t: number, dur: number, vol: number, hp: number, dest: AudioNode = music) {
  const s = C!.createBufferSource(), f = C!.createBiquadFilter(), g = C!.createGain();
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}
function mKick(t: number) {
  const o = C!.createOscillator(), g = C!.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
  o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.2);
}
const len = (arr: string[], i: number) => { let n = 1; while (arr[(i + n) % arr.length] === '.') n++; return n; };
function schedule() {
  if (!C) return;
  const six = 60 / TUNE.bpm / 4;
  while (nextAt < C.currentTime + 0.12) {
    const i = step % 64, t = nextAt, part = SONG[Math.floor(step / 64) % SONG.length]!;
    const l = part.lead[i], b = part.bass[i], dr = part.drums[i];
    const lm = l && midi(l); if (lm) mNote(lm, t, six * len(part.lead, i) * 0.95, TUNE.leadWave, 0.09);
    const bm = b && midi(b); if (bm) mNote(bm, t, six * len(part.bass, i) * 0.9, TUNE.bassWave, 0.22);
    if (dr === 'k') mKick(t); else if (dr === 's') mNoise(t, 0.14, 0.35, 1200); else if (dr === 'h') mNoise(t, 0.04, 0.12, 7000);
    nextAt += six; step++;
  }
}
/** The projector plays the loop; it starts on the first tap if music is on. */
export function startMusic() {
  wantMusic = true;
  if (banded()) return;
  if (!musicOn || !ac() || timer) return;
  nextAt = C!.currentTime + 0.05;
  timer = setInterval(schedule, 40);
}
export function stopMusic(keepWish = true) { if (timer) { clearInterval(timer); timer = null; } if (!keepWish) wantMusic = false; }
/** Lower the music under a big moment (the sphere, the reveal) and bring it back. */
export function duck(level: number, secs = 0.4) {
  if (!C) return;
  const t = C.currentTime;
  music.gain.cancelScheduledValues(t); music.gain.setValueAtTime(music.gain.value, t); music.gain.linearRampToValueAtTime(0.16 * level, t + secs);
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!C) return; if (document.hidden) void C.suspend(); else if (timer) void C.resume(); });

/* ------------------------------------------------------------------ effects */
function tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, peak: number, opts: { a?: number; wet?: boolean; pan?: number } = {}) {
  const o = C!.createOscillator(), g = C!.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + (opts.a ?? 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let node: AudioNode = g;
  if (opts.pan) { const p = C!.createStereoPanner(); p.pan.value = opts.pan; g.connect(p); node = p; }
  o.connect(g); node.connect(sfx); if (opts.wet) node.connect(verb);
  o.start(t); o.stop(t + dur + 0.05);
}
function swoosh(t: number, dur: number, f0: number, f1: number, peak: number, q = 1.2) {
  const s = C!.createBufferSource(), f = C!.createBiquadFilter(), g = C!.createGain();
  s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfx); g.connect(verb); s.start(t); s.stop(t + dur + 0.05);
}
const PENT = [0, 2, 4, 7, 9];
let popN = 0;

export type Sfx = 'piece' | 'join' | 'ignite' | 'burst' | 'cards' | 'vote' | 'tick' | 'reveal' | 'win' | 'lose' | 'podium' | 'tap' | 'sent' | 'discuss';
export function play(kind: Sfx) {
  if (banded()) { hit(kind); return; }
  if (!sfxOn || !ac()) return;
  const t = C!.currentTime + 0.01;
  switch (kind) {
    case 'piece': { // a sentence lands on the sphere: a bright bubbly pluck climbing a pentatonic scale
      const n = popN++, m = 72 + PENT[n % 5]! + 12 * (Math.floor(n / 5) % 2);
      tone(t, 'sine', hz(m) * 0.5, hz(m), 0.09, 0.22, { pan: Math.sin(n) * 0.5 });
      tone(t + 0.05, 'triangle', hz(m + 12), hz(m + 12), 0.35, 0.12, { wet: true, pan: Math.sin(n) * 0.5 });
      break;
    }
    case 'discuss': [67, 74, 79].forEach((m, i) => tone(t + i * 0.16, 'sine', hz(m), hz(m), 1.4, 0.1, { wet: true })); break; // a soft "on air" chime
    case 'join': tone(t, 'sine', 660, 990, 0.12, 0.14, { wet: true }); tone(t + 0.08, 'sine', 990, 1320, 0.16, 0.1, { wet: true }); break;
    case 'ignite': { // shimmering riser for the 6 s spin
      swoosh(t, 5.6, 200, 5200, 0.35, 0.9);
      const o = C!.createOscillator(), o2 = C!.createOscillator(), g = C!.createGain(), f = C!.createBiquadFilter();
      o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.setValueAtTime(55, t); o.frequency.exponentialRampToValueAtTime(220, t + 5.8);
      o2.frequency.setValueAtTime(55.6, t); o2.frequency.exponentialRampToValueAtTime(221.5, t + 5.8);
      f.type = 'lowpass'; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4200, t + 5.8);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 4.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(sfx); g.connect(verb); o.start(t); o2.start(t); o.stop(t + 6.1); o2.stop(t + 6.1);
      [0, 4, 7, 11, 12, 16, 19, 24].forEach((s, i) => tone(t + 1.2 + i * 0.55, 'triangle', hz(60 + s), hz(60 + s), 1.6, 0.06, { wet: true, pan: i % 2 ? 0.4 : -0.4 }));
      break;
    }
    case 'burst': { // the sphere breaks apart
      mNoise(t, 1.1, 0.5, 200, sfx);
      tone(t, 'sine', 160, 38, 0.7, 0.6);
      [84, 88, 91, 96].forEach((m, i) => tone(t + 0.04 * i, 'sine', hz(m), hz(m), 1.4, 0.07, { wet: true }));
      break;
    }
    case 'cards': [0, 1, 2].forEach((i) => { tone(t + 0.22 * i, 'triangle', hz(67 + i * 5), hz(67 + i * 5), 0.25, 0.16, { wet: true }); swoosh(t + 0.22 * i, 0.22, 800, 3000, 0.08); }); break;
    case 'vote': tone(t, 'sine', 880, 1180, 0.08, 0.09); break;
    case 'tick': tone(t, 'square', 1500, 1500, 0.03, 0.05); break;
    case 'reveal': { // drum hit + bell
      tone(t, 'sine', 120, 40, 0.5, 0.7); mNoise(t, 0.25, 0.4, 900, sfx);
      [79, 86, 91].forEach((m) => tone(t + 0.05, 'sine', hz(m), hz(m), 2.2, 0.08, { wet: true }));
      break;
    }
    case 'win': [72, 76, 79, 84].forEach((m, i) => tone(t + i * 0.08, 'triangle', hz(m), hz(m), 0.45, 0.16, { wet: true })); break;
    case 'lose': tone(t, 'sawtooth', 220, 110, 0.45, 0.1); tone(t + 0.12, 'sawtooth', 165, 82, 0.5, 0.08); break;
    case 'podium': [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { tone(t + i * 0.11, 'triangle', hz(m), hz(m), 0.9, 0.12, { wet: true }); tone(t + i * 0.11, 'square', hz(m - 12), hz(m - 12), 0.3, 0.03); }); break;
    case 'tap': tone(t, 'sine', 600, 900, 0.05, 0.08); break;
    case 'sent': [76, 83, 88].forEach((m, i) => tone(t + i * 0.07, 'sine', hz(m), hz(m), 0.5, 0.12, { wet: true })); swoosh(t, 0.5, 600, 4000, 0.1); break;
  }
}
export const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };
