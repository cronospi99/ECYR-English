/* You Draw — sounds of the show, played by the house band (components/doodlelab/music). The projector
   carries the music and the show (wheel, brass, podium); each phone only plays what is for its student
   (your turn, you got it, close), so thirty phones never repeat the wheel out of step. Each device has its
   own mute switch, and the projector also has one for the music. */
import { useEffect } from 'react';
import { band, HURRY } from '@/components/doodlelab/music/band';
import { musicOn, onMusic } from '@/features/games/music';
import { perfOf } from '@/lib/soundtrack/conductor';
import { SPIN_LAND, SPIN_MS, type YdHost } from './game';

let muted = (() => { try { return localStorage.getItem('yd:muted') === '1'; } catch { return false; } })();
let projector = false;
export const isMuted = () => muted;
export function setMuted(m: boolean) { muted = m; band.setFx(!m); try { localStorage.setItem('yd:muted', m ? '1' : '0'); } catch { /* ignore */ } }

const show = <A extends unknown[]>(f: (...a: A) => void) => (...a: A) => { if (projector) f(...a); };
let joins = 0;
export const sfx = {
  /** Each right answer of a turn goes one step up. */
  ok: (n = 1) => { band.hit(`ok${Math.max(1, Math.min(6, n))}`, { grid: 0.25 }); },
  close: () => { band.hit('close'); },
  turn: () => { band.hit('turn'); },
  join: show(() => { band.hit(`join${(joins++ % 4) + 1}`, { grid: 0.5 }); }),
  /** Five seconds left, only for a projector without music (the music counts them all). */
  tick: show(() => { if (!musicOn()) for (let i = 0; i < 5; i++) band.hit(i % 2 ? 'tock' : 'tick', { at: performance.now() + i * 1000 }); }),
  letter: show(() => { band.hit(`ping${1 + Math.floor(Math.random() * 3)}`, { grid: 0.5 }); }),
};

/** A student's phone: ready to play its own three sounds after the first tap. */
export function usePhoneSounds() {
  useEffect(() => { band.setMusic(false); band.setFx(!muted); void band.load(); return band.open(); }, []);
}

/** The projector conducts: each phase has its piece, tied to the clock of the game. */
export function useShowScore(host: YdHost, calm: boolean) {
  useEffect(() => {
    projector = true;
    band.setMusic(musicOn()); band.setFx(!muted);
    const off = onMusic((v) => band.setMusic(v)), close = band.open(true);
    void (musicOn() ? band.load('youdraw_theme').then(() => band.load('y_choose', 'y_draw', 'y_hurry')).then(() => band.load('y_result', 'y_podium')) : band.load());
    return () => { projector = false; off(); close(); };
  }, []);
  const { phase, drawer } = host, spin = phase === 'spin' ? host.endsAt : 0;
  useEffect(() => {
    if (phase === 'lobby') { if (band.due !== 'youdraw_theme') { band.hush(); band.play('youdraw_theme', { from: -0.5 }); } } // already playing since the cover
    else if (phase === 'spin') {
      // the wheel turns for a bar and a half; the piece for choosing starts on the very beat it stops
      const start = perfOf(spin) - SPIN_MS, land = start + (calm ? 0 : SPIN_LAND);
      band.stop(); band.hit(calm ? 'land' : 'spin', { at: start, duck: 1 });
      band.play('y_choose', { at: land });
    } else if (phase === 'draw') {
      const end = perfOf(host.endsAt), start = end - host.total * 1000;
      band.hush(); band.hit('go', { at: start, duck: 0.6 });
      band.play('y_draw', { at: start, barAt: end - HURRY });
      band.play('y_hurry', { at: end - HURRY });
    } else if (phase === 'result') {
      const nobody = !host.list.some((p) => p.guessed);
      band.play('y_result');
      if (nobody) band.hit('womp', { duck: 0 });
    }
    // the podium has its own clock (Podium.tsx)
  }, [host, phase, drawer, spin, calm]);
}
/** Drum roll, curtain and winners, from the moment the podium appears. */
export const podium = show((at: number) => { band.hush(); band.play('y_podium', { at }); });
