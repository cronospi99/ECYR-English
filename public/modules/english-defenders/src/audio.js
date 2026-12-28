/* Copy of src/features/defenders/legacy/audio.ts, written by scripts/build-pulse.mjs: edit that file, not this one. */
// Sound effects synthesised with Web Audio (no files). They share the player, the clock and the chord of the
// music (legacy/music.ts, lib/soundtrack): what the player does sounds at once and the notes that follow fall on
// the beat; the defenders shoot on the sixteenths, so a full board plays along with the song.
import { band } from './music.js';

let muted = false;
const slots = {};

const ac = () => band.ctx();
/** Seconds from now to the next `grid` sixteenths of the song; one sound of each kind per slot (null: taken). */
function onBeat(kind, grid = 1) {
  const a = ac(); if (!a) return null;
  if (!band.pulse.on) return 0;
  const t = band.pulse.snap(a.currentTime, grid), k = Math.round(t * 200);
  if (slots[kind] === k) return null;
  slots[kind] = k;
  return t - a.currentTime;
}
/** Offsets of the notes of an answer: the first at once, the rest on the beat. `wait`: all of them wait for it. */
function times(count, grid = 1, wait = 0) {
  const a = ac(); if (!a) return [];
  return band.pulse.run(wait ? band.pulse.snap(a.currentTime, wait) : a.currentTime, count, grid).map((t) => t - a.currentTime);
}

// The player is reused: suspend it when the game screen closes.
export function suspendAudio() { band.sleep(); }
// The sound choice of the player.
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, when = 0, slideTo = null) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + when;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g).connect(band.fx);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noiseBurst(dur = 0.15, vol = 0.15, when = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + when;
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const f = a.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 1200;
  src.connect(f).connect(g).connect(band.fx);
  src.start(t0);
}

// Gemido de zombie: dos sierras graves desafinadas con vibrato + filtro + "aliento"
function groanSynth() {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime;
  const dur = 0.9 + Math.random() * 0.7;
  const base = band.tune(62 + Math.random() * 40); // the crowd groans in the chord of the song
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(320, t0);
  f.frequency.linearRampToValueAtTime(180, t0 + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.16, t0 + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  f.connect(g).connect(band.fx);
  const lfo = a.createOscillator();
  const lfoG = a.createGain();
  lfo.frequency.value = 4.2 + Math.random() * 2;
  lfoG.gain.value = base * 0.09;
  lfo.connect(lfoG);
  for (const det of [0, 4 + Math.random() * 3]) {
    const o = a.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base + det, t0);
    o.frequency.linearRampToValueAtTime(base * 0.82 + det, t0 + dur);
    lfoG.connect(o.frequency);
    o.connect(f);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  lfo.start(t0); lfo.stop(t0 + dur + 0.05);
  noiseBurst(dur * 0.5, 0.03, dur * 0.3);
}

/** A note moved to the closest one of the chord that is sounding. */
const note = (f, d, type, v, when = 0, slide = null) => tone(band.tune(f), d, type, v, when, slide && band.tune(slide));
/** The chord upwards from a MIDI note. */
const run = (from, count, d, type, v, { grid = 1, wait = 0, home = false } = {}) => times(count, grid, wait).forEach((w, i) => tone(band.rung(i, from, home), d, type, v, w));

export const SFX = {
  groan: groanSynth,
  plant() { note(240, 0.09, 'triangle', 0.25); note(330, 0.1, 'triangle', 0.2, 0.05); },
  shoot() { const w = onBeat('shoot'); if (w !== null) note(520, 0.07, 'square', 0.06, w, 320); },
  hit() { const w = onBeat('hit', 0.5); if (w !== null) { noiseBurst(0.06, 0.1, w); note(180, 0.05, 'square', 0.08, w); } },
  chomp() { note(120, 0.12, 'sawtooth', 0.12, 0, 70); },
  sun() { note(880, 0.08, 'sine', 0.18); note(1320, 0.12, 'sine', 0.15, 0.06); },
  correct() { run(72, 4, 0.16, 'triangle', 0.18); },
  wrong() { const [a, b] = times(2, 2); note(220, 0.25, 'sawtooth', 0.14, a, 160); note(160, 0.3, 'sawtooth', 0.1, b, 110); },
  // a wave comes: two horns on the next beat
  wave() { const w = times(1, 1, 4)[0] || 0; band.duck(0.5, 0.8); tone(band.rung(0, 55, true), 0.4, 'sawtooth', 0.14, w); tone(band.rung(0, 43, true), 0.7, 'sawtooth', 0.12, w); tone(band.rung(2, 43, true), 0.5, 'sawtooth', 0.12, w + band.pulse.d * 2); },
  zombieDie() { noiseBurst(0.25, 0.14); note(140, 0.3, 'sawtooth', 0.1, 0, 60); },
  mower() { note(600, 0.5, 'square', 0.1, 0, 1200); noiseBurst(0.4, 0.12); },
  boom() { noiseBurst(0.5, 0.3); tone(80, 0.5, 'sine', 0.3, 0, 40); band.duck(0.6, 0.25); },
  // a wave cleared or the match won: an arpeggio of the song's own key, on the beat
  victory() { band.duck(0.4, 1.3); [0, 1, 2, 3, 2, 3, 4].forEach((k, i) => { const w = times(7, 1, 4)[i]; tone(band.rung(k, 72, true), i === 6 ? 0.6 : 0.22, 'triangle', 0.2, w); }); },
  defeat() { band.duck(0.3, 1.8); [4, 3, 2, 1, 0].forEach((k, i) => { const w = times(5, 2, 4)[i]; tone(band.rung(k, 57, true), i === 4 ? 0.7 : 0.3, 'sawtooth', 0.14, w); }); },
  streak() { run(76, 4, 0.1, 'square', 0.1); },
  click() { note(660, 0.05, 'triangle', 0.12); },
  shovel() { noiseBurst(0.12, 0.15); note(300, 0.1, 'triangle', 0.12, 0, 150); },
};
