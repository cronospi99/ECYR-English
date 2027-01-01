/* Background soundtrack for both bingo layouts (phones host + Classic). One hook, so switching layouts never double-starts.
   Each theme has its own new track by default; a button switches back to the theme's original soundtrack (kept as is). */
import { useCallback, useEffect, useState } from 'react';
import type { BTheme } from '@/lib/eventBingo/types';
import { duckSoundtrack, isPlaying, openBand, soundtrackScene, isSoundtrackMuted, setSoundtrackMuted, startSoundtrack, stopSoundtrack, type SoundtrackTheme } from '../soundtracks';
import { AppIcon } from '@/components/icons';

/** "new": the theme's own new track; "original": the soundtrack the theme had before. */
export type BingoTrack = 'new' | 'original';
const TRACK_KEY = 'bingo:music';
const readTrack = (): BingoTrack => { try { return localStorage.getItem(TRACK_KEY) === 'original' ? 'original' : 'new'; } catch { return 'new'; } };
/** Original soundtracks (the medical theme had none of its own: it borrowed the light one). */
const ORIGINAL: Record<BTheme, SoundtrackTheme> = { 'british-royal': 'british-royal', diwali: 'diwali', medical: 'cellphone-case', food: 'cellphone-case', travel: 'cellphone-case', jobs: 'cellphone-case', animals: 'cellphone-case' };
const NEW: Record<BTheme, SoundtrackTheme> = { 'british-royal': 'garden-party', diwali: 'festival-bhangra', medical: 'check-up', food: 'check-up', travel: 'check-up', jobs: 'check-up', animals: 'check-up' };
const trackOf = (t: BTheme, tr: BingoTrack): SoundtrackTheme => (tr === 'new' ? NEW[t] : ORIGINAL[t]);
/** The students' phones answer with the effects of the same band (without music). */
export function useBingoPhone(bt: BTheme | undefined) { useEffect(() => (bt ? openBand(NEW[bt], true) : undefined), [bt]); }
/** Lobby, calling and winners have their own version of the tune. */
export function useBingoScene(ph: 'lobby' | 'live' | 'ended', winner: boolean) {
  useEffect(() => { soundtrackScene(ph === 'lobby' ? 'theme' : ph === 'ended' || winner ? 'party' : 'calm'); }, [ph, winner]);
}
/** Short names for the track button. */
const NEW_NAME: Record<BTheme, string> = { 'british-royal': 'Garden Party', diwali: 'Bhangra', medical: 'Check-up', food: 'Check-up', travel: 'Check-up', jobs: 'Check-up', animals: 'Check-up' };
const ORIGINAL_NAME: Record<BTheme, string> = { 'british-royal': 'Royal March', diwali: 'Diwali Techno', medical: 'Pop', food: 'Pop', travel: 'Pop', jobs: 'Pop', animals: 'Pop' };

/** Starts the chosen soundtrack (the API waits for the first gesture by itself) and stops it on unmount. */
export function useBingoMusic(bt: BTheme) {
  const [track, setTrack] = useState<BingoTrack>(readTrack);
  const theme = trackOf(bt, track);
  const [, force] = useState(0);
  const refresh = useCallback(() => force((n) => n + 1), []);
  useEffect(() => openBand(theme), [theme]);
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
  /** Switch between the theme's new track and its original soundtrack (remembered on this device). */
  const cycle = useCallback(() => {
    setTrack((tr) => { const n: BingoTrack = tr === 'new' ? 'original' : 'new'; try { localStorage.setItem(TRACK_KEY, n); } catch { /* ignore */ } return n; });
    if (isSoundtrackMuted()) setSoundtrackMuted(false);
  }, []);
  const trackName = track === 'new' ? NEW_NAME[bt] : ORIGINAL_NAME[bt];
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

/** Cycles the soundtrack: the theme's new track <-> its original one. */
export function TrackButton({ name, cycle, hotkey, label }: { name: string; cycle: () => void; hotkey?: string; label: string }) {
  return <button type="button" className={hotkey ? 'ico' : 'bg-btn alt'} data-testid="track-btn" aria-label={`${label}: ${name}. Change track`} onClick={cycle}><AppIcon name="shuffle" /> {name}{hotkey ? <span> {hotkey}</span> : null}</button>;
}
