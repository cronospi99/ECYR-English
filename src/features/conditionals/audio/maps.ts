/* Every map that has a score. A new one: write arrange-<map>.ts and add its line here. */
import { RIVER } from './arrange';
import { BALLAST } from './arrange-ballast';
import { DOCK } from './arrange-dock';
import { LIFT } from './arrange-lift';
import { LOCK } from './arrange-lock';
import { RECORDS } from './arrange-records';
import type { MapScore } from './map';

export const MAPS = {
  river: RIVER,
  lift: LIFT,
  dock: DOCK,
  ballast: BALLAST,
  lock: LOCK,
  records: RECORDS,
} satisfies Record<string, MapScore>;
export type ScoreMap = keyof typeof MAPS;
