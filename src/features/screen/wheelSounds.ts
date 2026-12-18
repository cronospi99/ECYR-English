import { audio, fanfare, tick, tone } from './util';
import type { WheelSkin } from './widgets/wheelSkins';

/**
 * Sounds for the Class Screen wheel skins, synthesized with Web Audio (no audio
 * files). Each skin has its own "tick" (played while the wheel slows down) and
 * its own "win" (played when the wheel stops). The classic wheel keeps the
 * original tick and fanfare.
 */

let noise: AudioBuffer | null = null;
/** Short white-noise burst, filtered: the "clack" of a ball, a peg or a reel. */
function clack(freq: number, dur = 0.03, vol = 0.12, when = 0, q = 6) {
  const c = audio();
  if (!c) return;
  try {
    if (!noise || noise.sampleRate !== c.sampleRate) {
      const len = Math.floor(c.sampleRate * 0.25);
      noise = c.createBuffer(1, len, c.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource();
    src.buffer = noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = c.createGain();
    const t = c.currentTime + when;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  } catch {
    /* no audio */
  }
}

/** A bell-like strike: a fundamental plus two inharmonic partials. */
function bell(freq: number, when = 0, vol = 0.14, dur = 1.4) {
  tone(freq, dur, when, vol, 'sine');
  tone(freq * 2.76, dur * 0.5, when, vol * 0.35, 'sine');
  tone(freq * 5.4, dur * 0.25, when, vol * 0.15, 'sine');
}

const SOUNDS: Record<WheelSkin, { tick: () => void; win: () => void }> = {
  classic: { tick, win: fanfare },
  casino: {
    // The ivory ball rattling over the frets.
    tick: () => {
      clack(3200, 0.025, 0.1);
      clack(2100, 0.03, 0.06, 0.035);
    },
    // It bounces a few times, settles in the pocket, then a soft "ding".
    win: () => {
      [0, 0.09, 0.16, 0.21, 0.25].forEach((w, i) => clack(2600 - i * 180, 0.03, 0.12 - i * 0.015, w));
      bell(1318.5, 0.42, 0.12);
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, 0.55 + i * 0.09, 0.09, 'triangle'));
    },
  },
  gameshow: {
    // The rubber flapper hitting a peg.
    tick: () => {
      clack(1400, 0.035, 0.14, 0, 3);
      tone(700, 0.03, 0, 0.05, 'square');
    },
    // Three quick dings and a bright brass chord.
    win: () => {
      [0, 0.16, 0.32].forEach((w) => bell(1568, w, 0.12, 0.6));
      [523, 659, 784, 1046].forEach((f) => tone(f, 0.9, 0.55, 0.07, 'sawtooth'));
      [523, 659, 784].forEach((f) => tone(f * 2, 0.6, 0.55, 0.05, 'triangle'));
    },
  },
  neon: {
    // Short synth blips.
    tick: () => tone(1500, 0.05, 0, 0.06, 'square'),
    // A rising arcade arpeggio.
    win: () => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.22, i * 0.07, 0.08, 'square')),
  },
  pizza: {
    // A soft wooden "tock".
    tick: () => tone(620, 0.06, 0, 0.12, 'triangle'),
    // A cheerful "ta-da".
    win: () => {
      tone(659, 0.18, 0, 0.12, 'triangle');
      [523, 659, 784, 1046].forEach((f) => tone(f, 0.9, 0.2, 0.08, 'triangle'));
    },
  },
  pirate: {
    // The wooden wheel creaking past each spoke.
    tick: () => {
      tone(220, 0.08, 0, 0.12, 'triangle');
      clack(900, 0.05, 0.07, 0, 2);
    },
    // Two double strikes of a ship's bell.
    win: () => [0, 0.35, 1, 1.35].forEach((w) => bell(880, w, 0.13, 1.6)),
  },
  slot: {
    // The reel clicking past each name.
    tick: () => clack(2400, 0.02, 0.1, 0, 4),
    // Jackpot: a quick run of coins.
    win: () => {
      for (let i = 0; i < 10; i++) bell([1568, 1976, 2349][i % 3]!, i * 0.08, 0.07, 0.35);
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 0.85 + i * 0.1, 0.09, 'triangle'));
    },
  },
};

export const wheelTick = (s: WheelSkin) => SOUNDS[s].tick();
export const wheelWin = (s: WheelSkin) => SOUNDS[s].win();
