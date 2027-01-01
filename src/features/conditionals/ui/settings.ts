/* Player settings of this game, saved on the device. The language is the one
   choice shared by every game (@/lib/gameLang), so it is not stored here. */
import { useSyncExternalStore } from 'react';

export type Quality = 'auto' | 'high' | 'medium' | 'low';
export type Level = Exclude<Quality, 'auto'>;
export interface Settings {
  music: number; // 0..100
  musicOn: boolean;
  sfx: number; // 0..100
  sfxOn: boolean;
  vibration: boolean;
  quality: Quality;
  lessMotion: boolean;
  textSize: 'normal' | 'large';
  fps: boolean;
}

const KEY = 'conditionals:settings';
const DEFAULTS: Settings = { music: 60, musicOn: true, sfx: 80, sfxOn: true, vibration: true, quality: 'auto', lessMotion: false, textSize: 'normal', fps: false };

function load(): Settings {
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) }; } catch { return DEFAULTS; }
}
let current = load();
const subs = new Set<() => void>();

export const getSettings = () => current;
export function setSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useSettings = () => useSyncExternalStore(subscribe, getSettings, getSettings);

/** What "Auto" means on this device. */
export function resolveQuality(q: Quality): Level {
  if (q !== 'auto') return q;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  if ((navigator.hardwareConcurrency || 4) <= 2 || memory <= 2) return 'low';
  return matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
}
