/* Music from the moment Pass the Doodle or You Draw opens: the theme starts on the cover and goes on, without a cut,
   through "Create room" and into the lobby, where the room takes the baton (useDoodleScore, useShowScore).
   - From the games page the tap on the card already allows the sound. With a direct link or after a reload some browsers
     wait for a first tap: then the theme begins at its first note with that tap, wherever it lands.
   - Students join and play in silence: nothing sounds on /join and /play, and the tap on "Join with a code" (marked
     `data-quiet`) never starts it. A phone that opened the link by hand downloads nothing until it is going to sound. */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { musicOn, onMusic } from '@/features/games/music';
import { isPhone } from '../hooks';
import { band } from './band';

/** Taps that take somebody away from the cover instead of into the show. */
export const quiet = (e: { target: EventTarget | null }) => e.target instanceof Element && !!e.target.closest('[data-quiet]');

export function useCoverMusic(cue: 'doodle_theme' | 'youdraw_theme') {
  const path = useLocation().pathname, on = !/\/(join|play)\b/.test(path), cover = on && !/^\/\w+\/\w/.test(path);
  useEffect(() => {
    if (!on) return;
    band.setMusic(musicOn());
    const off = onMusic((v) => band.setMusic(v)), close = band.open(false, quiet);
    return () => { off(); close(); };
  }, [on]);
  useEffect(() => {
    if (!on) return;
    const go = () => { if (band.due !== cue) { band.hush(); band.play(cue, { from: cue === 'doodle_theme' ? -1 : -0.5, fresh: true }); } };
    if (!isPhone() || (navigator.userActivation?.hasBeenActive ?? true)) { go(); return; }
    const evs = ['pointerdown', 'keydown'] as const;
    const first = (e: Event) => { if (!quiet(e)) { go(); drop(); } }, drop = () => evs.forEach((n) => removeEventListener(n, first, true));
    evs.forEach((n) => addEventListener(n, first, true));
    return drop;
  }, [on, path, cue]);
  // the cover rests while the page is out of sight (the room does not: the class may be looking at another window)
  useEffect(() => {
    if (!cover) return;
    const vis = () => band.setMusic(!document.hidden && musicOn());
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [cover]);
}
