/* You Draw — sounds made with the studio's synthesizer (Web Audio, no files). The projector and the
   phones both sound (phones only after a tap); each device has its own mute switch. */
import { makeSynth } from '@/components/doodlelab/fx/synth';

let muted = (() => { try { return localStorage.getItem('yd:muted') === '1'; } catch { return false; } })();
const { play, unlock } = makeSynth(() => !muted, 0.5);

export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; try { localStorage.setItem('yd:muted', m ? '1' : '0'); } catch { /* ignore */ } }
/** Call from a tap so phones allow sound later. */
export const unlockAudio = unlock;

export const sfx = {
  ok: play((s) => { [659.25, 880, 1318.51].forEach((f, i) => s.vibe(i * 0.07, f, 0.26, 0.9)); s.air(0, 700, 4200, 0.3, 0.12); }),
  close: play((s) => { s.vibe(0, 493.88, 0.22, 0.4); s.vibe(0.11, 587.33, 0.24, 0.5); }),
  tick: play((s) => s.blip(0, 'triangle', 1500, 1100, 0.05, 0.22)),
  hop: play((s) => s.blip(0, 'square', 1050 + Math.random() * 220, 420, 0.022, 0.06)),
  land: play((s) => { s.blip(0, 'triangle', 180, 90, 0.14, 0.3); [392, 523.25, 783.99].forEach((f, i) => s.vibe(0.04 + i * 0.08, f, 0.26, 1)); }),
  turn: play((s) => { s.vibe(0, 587.33, 0.28, 0.6); s.vibe(0.13, 880, 0.3, 1); }),
  end: play((s) => { [523.25, 392, 261.63].forEach((f, i) => s.vibe(i * 0.15, f, 0.26, 0.9)); }),
  start: play((s) => { s.air(0, 400, 3200, 0.5, 0.2); [392, 523.25, 659.25, 783.99].forEach((f, i) => s.vibe(i * 0.09, f, 0.22, 0.8)); }),
  /** Drum roll behind the closed curtain. */
  roll: (secs: number) => play((s) => { for (let t = 0; t < secs; t += 0.05) s.air(t, 1700, 1100, 0.05, 0.1 + 0.22 * (t / secs), 0.7); })(),
  fanfare: play((s) => { s.air(0, 300, 5000, 0.7, 0.3); [[392, 0], [523.25, 0.12], [659.25, 0.24], [783.99, 0.36], [1046.5, 0.52], [1318.51, 0.52], [1567.98, 0.9]].forEach(([f, t]) => s.vibe(t!, f!, 0.26, 1.8)); }),
};
