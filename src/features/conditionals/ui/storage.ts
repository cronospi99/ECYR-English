/* Progress kept on the device. Every access survives private mode. */
import type { DifficultyId } from '../rules';

export const read = <T,>(key: string, fallback: T): T => {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback; } catch { return fallback; }
};
export const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
};
const suffix = (d: DifficultyId, variant: number) => `${d}${d === 'hard' ? `:${variant}` : ''}`;
export const waysKey = (d: DifficultyId, variant: number) => `conditionals:ways:${suffix(d, variant)}`;
export const starsKey = (d: DifficultyId, variant: number) => `conditionals:stars:${suffix(d, variant)}`;
export const knownKey = (d: DifficultyId) => `conditionals:known:${d}`;
