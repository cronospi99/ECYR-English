/* Background soundtrack for both bingo layouts (phones host + Classic). One hook, so switching layouts never double-starts. */
import { useCallback, useEffect, useState } from 'react';
import type { BTheme } from '@/lib/eventBingo/types';
import { duckSoundtrack, isPlaying, isSoundtrackMuted, setSoundtrackMuted, startSoundtrack, stopSoundtrack } from '../soundtracks';
import { AppIcon } from '@/components/icons';

/** Starts the pack's soundtrack (the API waits for the first gesture by itself) and stops it on unmount. */
/** The medical theme has no soundtrack of its own yet: it borrows the light one. */
const trackOf = (t: BTheme) => (t === 'medical' ? 'cellphone-case' : t);
export function useBingoMusic(bt: BTheme) {
  const theme = trackOf(bt);
  const [, force] = useState(0);
  const refresh = useCallback(() => force((n) => n + 1), []);
  useEffect(() => {
    if (!isSoundtrackMuted()) startSoundtrack(theme);
    const i = setInterval(refresh, 600);
    return () => { clearInterval(i); duckSoundtrack(false); stopSoundtrack(); };
  }, [theme, refresh]);
  /** Same as the original's Music button: start if idle, otherwise mute / unmute. */
  const toggle = useCallback(() => {
    if (!isPlaying() && !isSoundtrackMuted()) startSoundtrack(theme);
    else if (isSoundtrackMuted()) { setSoundtrackMuted(false); startSoundtrack(theme); }
    else setSoundtrackMuted(true);
    refresh(); setTimeout(refresh, 100);
  }, [theme, refresh]);
  return { playing: isPlaying() && !isSoundtrackMuted(), toggle };
}

/** Duck while `on` (big reveal, winners, podium). */
export function useDuck(on: boolean) {
  useEffect(() => {
    duckSoundtrack(on);
    if (import.meta.env.DEV) { const w = window as unknown as { __duck?: boolean[]; __st?: { isPlaying: () => boolean } }; (w.__duck ??= []).push(on); w.__st = { isPlaying }; }
    return () => duckSoundtrack(false); }, [on]);
}

export function MusicButton({ playing, toggle, hotkey, label }: { playing: boolean; toggle: () => void; hotkey?: string; label: string }) {
  return <button type="button" className={hotkey ? 'ico' : 'bg-btn alt'} aria-pressed={playing} data-testid="music-btn" onClick={toggle}><AppIcon name={playing ? 'music' : 'mute'} /> {label}: {playing ? 'on' : 'off'}{hotkey ? <span> {hotkey}</span> : null}</button>;
}
