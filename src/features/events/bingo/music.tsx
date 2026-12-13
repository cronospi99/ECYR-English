/* Background soundtrack for both bingo layouts (phones host + Classic). One hook, so switching layouts never double-starts.
   Default: the bingo's own glitch-hop track; a button switches to the pack's themed soundtrack. */
import { useCallback, useEffect, useState } from 'react';
import type { BTheme } from '@/lib/eventBingo/types';
import { duckSoundtrack, isPlaying, isSoundtrackMuted, setSoundtrackMuted, startSoundtrack, stopSoundtrack, type SoundtrackTheme } from '../soundtracks';
import { AppIcon } from '@/components/icons';

/** The bingo's own glitch-hop track plays by default; "theme" plays the pack's original soundtrack instead. */
export type BingoTrack = 'glitch' | 'theme';
const TRACK_KEY = 'bingo:track';
const readTrack = (): BingoTrack => { try { return localStorage.getItem(TRACK_KEY) === 'theme' ? 'theme' : 'glitch'; } catch { return 'glitch'; } };
/** The medical theme has no soundtrack of its own yet: it borrows the light one. */
const themeTrack = (t: BTheme): SoundtrackTheme => (t === 'medical' ? 'cellphone-case' : t);
const trackOf = (t: BTheme, tr: BingoTrack): SoundtrackTheme => (tr === 'glitch' ? 'glitch-hop' : themeTrack(t));
/** Short name of the pack's own soundtrack, for the track button. */
const THEME_NAME: Record<BTheme, string> = { 'british-royal': 'Royal', diwali: 'Diwali', medical: 'Pop' };

/** Starts the chosen soundtrack (the API waits for the first gesture by itself) and stops it on unmount. */
export function useBingoMusic(bt: BTheme) {
  const [track, setTrack] = useState<BingoTrack>(readTrack);
  const theme = trackOf(bt, track);
  const [, force] = useState(0);
  const refresh = useCallback(() => force((n) => n + 1), []);
  useEffect(() => {
    if (!isSoundtrackMuted()) startSoundtrack(theme); // a new theme crossfades from the playing one
  }, [theme]);
  useEffect(() => {
    const i = setInterval(refresh, 600);
    return () => { clearInterval(i); duckSoundtrack(false); stopSoundtrack(); };
  }, [refresh]);
  /** Same as the original's Music button: start if idle, otherwise mute / unmute. */
  const toggle = useCallback(() => {
    if (!isPlaying() && !isSoundtrackMuted()) startSoundtrack(theme);
    else if (isSoundtrackMuted()) { setSoundtrackMuted(false); startSoundtrack(theme); }
    else setSoundtrackMuted(true);
    refresh(); setTimeout(refresh, 100);
  }, [theme, refresh]);
  /** Switch between the glitch-hop track and the pack's own soundtrack (remembered on this device). */
  const cycle = useCallback(() => {
    setTrack((tr) => { const n: BingoTrack = tr === 'glitch' ? 'theme' : 'glitch'; try { localStorage.setItem(TRACK_KEY, n); } catch { /* ignore */ } return n; });
    if (isSoundtrackMuted()) setSoundtrackMuted(false);
  }, []);
  const trackName = track === 'glitch' ? 'Glitch hop' : THEME_NAME[bt];
  return { playing: isPlaying() && !isSoundtrackMuted(), toggle, track, trackName, cycle };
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

/** Cycles the soundtrack: glitch hop <-> the pack's own theme. */
export function TrackButton({ name, cycle, hotkey, label }: { name: string; cycle: () => void; hotkey?: string; label: string }) {
  return <button type="button" className={hotkey ? 'ico' : 'bg-btn alt'} data-testid="track-btn" aria-label={`${label}: ${name}. Change track`} onClick={cycle}><AppIcon name="shuffle" /> {name}{hotkey ? <span> {hotkey}</span> : null}</button>;
}
