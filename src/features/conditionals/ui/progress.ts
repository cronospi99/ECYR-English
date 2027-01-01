/* Where Play goes, and what comes after the last level of a map. */
import * as S from '../session';
import type { DifficultyId } from '../rules';
import type { Target } from './flow';
import { read, waysKey, write } from './storage';

const LAST = 'conditionals:last';
export const remember = (target: Target) => write(LAST, target);

/** The first level (or hard case) never finished; when all are, the last one played. */
export function startTarget(): Target {
  for (const difficulty of ['easy', 'medium', 'hard'] as DifficultyId[])
    for (let variant = 0; variant < S.caseCount(difficulty); variant++)
      if (!read<string[]>(waysKey(difficulty, variant), []).length) return { difficulty, variant, quick: false };
  return { ...read<Target>(LAST, { difficulty: 'easy', variant: 0, quick: false }), quick: false };
}

interface MapEntry { id: string; enabled?: boolean }
// the registry of maps, when it exists; until then the river is the only one
const registry = Object.values(import.meta.glob<{ MAPS?: readonly MapEntry[] | Record<string, MapEntry> }>('../maps/index.ts', { eager: true }))[0];

/** The open map after this one, or null: back to the menu. */
export function nextMap(current: string): string | null {
  const maps = Object.values(registry?.MAPS ?? {}) as MapEntry[];
  const at = maps.findIndex((m) => m.id === current);
  return (at >= 0 && maps.slice(at + 1).find((m) => m.enabled)?.id) || null;
}
