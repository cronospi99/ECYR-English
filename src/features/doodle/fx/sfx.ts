/* Sounds of Pass the Doodle. They play only on the host's screen and follow its music button: muted
   music means no sounds. Phones stay silent and use a light vibration instead. */
import { makeSynth } from '@/components/doodlelab/fx/synth';
import { musicOn } from '@/features/games/music';

let live = false;
const { play, close } = makeSynth(() => live && musicOn());
export function enableSfx() {
  live = true;
  return () => { live = false; close(); };
}
export const sfx = {
  join: play((s) => { s.air(0, 1800, 500, 0.28, 0.25); s.vibe(0.2, 523.25, 0.22, 0.8); s.vibe(0.29, 783.99, 0.22, 0.9); }),
  tube: play((s) => { s.blip(0, 'square', 190, 70, 0.05, 0.14); s.air(0.04, 300, 2600, 0.42, 0.4); s.blip(0.44, 'triangle', 330, 880, 0.12, 0.2); }),
  key: play((s) => s.blip(0, 'square', 1250 + Math.random() * 300, 500, 0.018, 0.05)),
  tick: play((s) => s.blip(0, 'triangle', 1500, 1100, 0.05, 0.22)),
  count: play((s) => { s.vibe(0, 440, 0.34, 0.5); s.blip(0, 'triangle', 220, 215, 0.18, 0.2); }),
  launch: play((s) => { s.vibe(0, 880, 0.35, 1.2); s.air(0, 120, 1500, 1.1, 0.7, 0.7); }),
  stage: play((s) => { s.air(0, 500, 3200, 0.4, 0.22); [293.66, 440, 554.37, 739.99].forEach((f, i) => s.vibe(0.05 * i, f, 0.17)); }),
  print: play((s) => { for (let i = 0; i < 9; i++) s.blip(i * 0.075, 'square', 320 + i * 60, 240, 0.03, 0.04); s.air(0, 900, 3000, 0.7, 0.1); }),
  finale: play((s) => { [392, 493.88, 587.33, 739.99, 880, 1174.66].forEach((f, i) => s.vibe(i * 0.09, f, 0.24, 1.7)); s.air(0.1, 400, 5000, 0.8, 0.2); }),
};
export { buzz } from '@/components/doodlelab/fx/synth';
