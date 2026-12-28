/* The tune of a toy game (Find Them!, Wear Them!, Where Is It?) in React: which tune plays, what is on screen, its
   effects and the ♪ button of the top bar. The music itself: lib/soundtrack/tunes. */
import { useEffect, useSyncExternalStore } from 'react';
import { Music, VolumeX } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { getSpeechState, subscribeSpeech } from '@/lib/speech';
import { TuneBox, type Fx, type Scene, type TuneId } from '@/lib/soundtrack/tunes';

const KEY = 'ecyr.tunes';
const box = new TuneBox();
const subs = new Set<() => void>();
let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
box.music = box.effects = on;
let users = 0;

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function setTunes(v: boolean) {
  on = v; box.effects = v; box.setMusic(v);
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
/** An effect of the game: at once, in the key of the tune. `level`: the streak, or the stars. */
export const toyFx = (kind: Fx, level?: number) => box.fx(kind, level);

/** Plays the tune while the page is on screen (from the first tap, if the browser asks for one). */
export function useTune(id: TuneId) {
  useEffect(() => { box.play(id); }, [id]);
  useEffect(() => {
    users++;
    const wake = () => { if (on && !document.hidden) box.context(); };
    const vis = () => box.sleep(document.hidden);
    const talk = () => box.setTalking(getSpeechState().phase !== 'idle');
    const off = subscribeSpeech(talk); talk();
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake); document.addEventListener('visibilitychange', vis);
    return () => {
      off(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); document.removeEventListener('visibilitychange', vis);
      if (--users <= 0) box.play(null);
    };
  }, []);
}
/** What is on screen while the calling component is: the menu, a question, the results. */
export function useTuneScene(scene: Scene) {
  useEffect(() => { box.setScene(scene); }, [scene]);
  useEffect(() => () => box.setScene('menu'), []);
}

/** ♪ in the top bar. */
export function TuneButton({ className }: { className?: string }) {
  const v = useSyncExternalStore(subscribe, () => on, () => true);
  const name = v ? t('Music and sounds: on', 'Música y sonidos: sí') : t('Music and sounds: off', 'Música y sonidos: no');
  return (
    <button type="button" className={`ty-round ty-tune${className ? ` ${className}` : ''}`} aria-pressed={v} aria-label={name} title={name} data-testid="ty-tune" onClick={() => setTunes(!v)}>
      {v ? <Music aria-hidden /> : <VolumeX aria-hidden />}
    </button>
  );
}
