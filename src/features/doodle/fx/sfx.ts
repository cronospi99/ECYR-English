/* Sounds of Pass the Doodle, played by the house band (components/doodlelab/music). They sound only on the
   host's screen and follow its music button: muted music means no sounds. Phones stay silent and use a
   light vibration instead. */
import { useEffect, useRef } from 'react';
import { band, HURRY } from '@/components/doodlelab/music/band';
import { musicOn, onMusic } from '@/features/games/music';
import { perfOf } from '@/lib/soundtrack/conductor';
import { SPEEDS, kindOf, type DoodleHost } from '../game';

let live = false;
const on = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => { if (live) f(...a); };
let joins = 0;
export const sfx = {
  join: on(() => { band.hit(`join${(joins++ % 4) + 1}`, { grid: 0.5 }); }),
  tube: on(() => { band.hit('tube', { grid: 0.25 }); }),
  /** Typewriter: 32nd notes. */
  key: on(() => { band.hit(`key${1 + Math.floor(Math.random() * 4)}`, { grid: 0.125 }); }),
  page: on(() => { band.hit('page'); }),
  /** 3 · 2 · 1 · go in one piece (COUNT says when). `skip` jumps to the launch. */
  countdown: on((at: number, skip?: boolean) => { band.hush(); band.hit('countdown', skip ? { at, skip: COUNT.go / 1000, duck: 0.9 } : { at, duck: 0 }); }),
  stage: on(() => { band.hush(); band.hit('stage', { duck: 0.6 }); }),
  print: on(() => { band.hit('draw', { grid: 0.25 }); }),
  finale: on(() => { band.hit('finale', { duck: 0 }); }),
  hush: on(() => { band.hush(); }),
};
/** The count follows the music: long, long, short and go (3 + 3 + 2 eighths), one bar in all. */
export const COUNT = { two: 750, one: 1500, go: 2000 };

/** The host's screen conducts: each phase has its piece, tied to the clock of the game. */
export function useDoodleScore(host: DoodleHost, counting: boolean) {
  useEffect(() => {
    live = true;
    const sync = (v: boolean) => { band.setMusic(v); band.setFx(v); };
    sync(musicOn());
    const off = onMusic(sync), close = band.open(true);
    void (musicOn() ? band.load('doodle_theme').then(() => band.load('d_write', 'd_draw', 'd_describe', 'd_hurry')).then(() => band.load('d_reveal', 'd_album')) : band.load());
    return () => { live = false; off(); close(); };
  }, []);
  const { phase, step } = host, was = useRef('');
  useEffect(() => {
    const again = was.current !== ''; was.current = phase;
    if (counting) { band.stop(); return; } // the countdown is a piece of its own
    if (phase === 'lobby') { if (band.due !== 'doodle_theme') band.play('doodle_theme', { from: -1, at: performance.now() + (again ? 3 * band.beat : 0) }); return; } // already playing since the cover
    if (phase === 'play') {
      const kind = kindOf(step), end = perfOf(host.endsAt), start = end - SPEEDS[host.speed][kind] * 1000;
      band.play(kind === 'write' ? 'd_write' : kind === 'draw' ? 'd_draw' : 'd_describe', { at: start, barAt: end - HURRY });
      band.play('d_hurry', { at: end - HURRY });
      return;
    }
    if (phase === 'reveal') band.play('d_reveal');
    if (phase === 'end') band.play('d_album', { at: performance.now() + 3 * band.beat, from: -1 }); // after the flourish of the new stage
  }, [host, phase, step, counting]);
}
export { buzz } from '@/components/doodlelab/fx/synth';
