/* Where Play goes, and what comes after the last level of a map. */
import { MAPS } from '../maps';
import * as S from '../session';
import type { DifficultyId } from '../rules';
import type { Target } from './flow';
import { read, waysKey, write } from './storage';

const LAST = 'conditionals:last';
export const remember = (target: Target) => write(LAST, target);

/** The first level (or hard case) never finished, map after map; when all are, the last one played. */
export function startTarget(): Target {
  for (const { id: mapId } of MAPS.filter((m) => m.enabled))
    for (const difficulty of ['easy', 'medium', 'hard'] as DifficultyId[])
      for (let variant = 0; variant < S.caseCount(difficulty, mapId); variant++)
        if (!read<string[]>(waysKey(difficulty, variant, mapId), []).length) return { mapId, difficulty, variant, quick: false };
  return { ...lastTarget(), quick: false };
}
export const lastTarget = (): Target => read<Target>(LAST, { difficulty: 'easy', variant: 0, quick: false });
