/**
 * "Find Them!" — difficulty slider (1–5). Pure data, no React: the menu, the team mode and the tests share it.
 *
 * One number drives everything that makes a search harder, so the slider means the same in every mode:
 * - crowd size (how many people there are),
 * - lookalikes ("near" decoys that match every part of the description but ONE),
 * - movement (how many people walk around the scene).
 * Unit 9 (classes 37–38) uses its own, smaller sizes: its rounds are short and its descriptions simpler.
 */
import type { Difficulty } from './describe';

export type Stars = 1 | 2 | 3 | 4 | 5;
export const STARS: readonly Stars[] = [1, 2, 3, 4, 5];
/** Medium-complex by default: big enough that the description has to be read carefully. */
export const DEFAULT_STARS: Stars = 3;

export interface DiffSpec {
  stars: Stars;
  en: string;
  es: string;
  /** Crowd of a normal round (any CEFR level). */
  size: number;
  /** Crowd of a Unit 9 round (classes 37–38) and of its Challenge mode. */
  size9: number;
  sizeChallenge: number;
  /** Share of the crowd that are lookalikes (fail exactly one part of the description). */
  near: number;
  /** Share of the crowd that walks around. */
  walk: number;
  /** Legacy bucket used by clause choice and the team-mode time limit. */
  bucket: Difficulty;
}

const T: Record<Stars, Omit<DiffSpec, 'stars'>> = {
  1: { en: 'Very easy', es: 'Muy fácil', size: 24, size9: 14, sizeChallenge: 22, near: 0.35, walk: 0.2, bucket: 'easy' },
  2: { en: 'Easy', es: 'Fácil', size: 40, size9: 22, sizeChallenge: 30, near: 0.5, walk: 0.28, bucket: 'easy' },
  3: { en: 'Medium', es: 'Media', size: 60, size9: 32, sizeChallenge: 42, near: 0.6, walk: 0.36, bucket: 'medium' },
  4: { en: 'Hard', es: 'Difícil', size: 84, size9: 44, sizeChallenge: 56, near: 0.68, walk: 0.44, bucket: 'hard' },
  5: { en: 'Expert', es: 'Experto', size: 110, size9: 60, sizeChallenge: 72, near: 0.76, walk: 0.52, bucket: 'hard' },
};

/** Phones build every sprite on the device: crowds stay a bit smaller there. */
export const MOBILE_MAX = 80;

export const clampStars = (n: unknown): Stars => {
  const v = Math.round(Number(n));
  return (Number.isFinite(v) ? Math.min(5, Math.max(1, v)) : DEFAULT_STARS) as Stars;
};

export function diffSpec(stars: unknown, mobile = false): DiffSpec {
  const s = clampStars(stars);
  const d = { stars: s, ...T[s] };
  if (!mobile) return d;
  const cap = (n: number) => Math.min(MOBILE_MAX, n);
  return { ...d, size: cap(d.size), size9: cap(d.size9), sizeChallenge: cap(d.sizeChallenge) };
}

/** Unit 9: the crowd grows a little during the game (80 % → 100 % of the slider's size by round 7). */
export const size9For = (d: DiffSpec, index: number): number => Math.round(d.size9 * (0.8 + 0.2 * Math.min(1, index / 6)));

const KEY = 'findthem:stars';
export function loadStars(): Stars {
  try { const v = localStorage.getItem(KEY); return v == null ? DEFAULT_STARS : clampStars(v); } catch { return DEFAULT_STARS; }
}
export function saveStars(s: Stars): void {
  try { localStorage.setItem(KEY, String(s)); } catch { /* sin almacenamiento */ }
}
