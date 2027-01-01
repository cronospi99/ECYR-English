/* Progress kept on the device. Every access survives private mode. */
import type { MapId } from '../maps';
import type { DifficultyId } from '../rules';

export const read = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback; } catch { return fallback; }
};
export const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
};
// the river came first: its keys carry no name, so that nobody loses progress
const of = (map: MapId) => (map === 'river' ? '' : `${map}:`);
const suffix = (d: DifficultyId, variant: number, map: MapId) => `${of(map)}${d}${d === 'hard' ? `:${variant}` : ''}`;
export const waysKey = (d: DifficultyId, variant: number, map: MapId = 'river') => `conditionals:ways:${suffix(d, variant, map)}`;
export const starsKey = (d: DifficultyId, variant: number, map: MapId = 'river') => `conditionals:stars:${suffix(d, variant, map)}`;
export const knownKey = (d: DifficultyId, map: MapId = 'river') => `conditionals:known:${of(map)}${d}`;
