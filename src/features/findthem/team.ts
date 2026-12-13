/* "Find Them!" in team mode (pure): every round is just a seed. Host and phones rebuild the SAME crowd from it
   (makePuzzle + layoutCrowd are deterministic), the host reads the description and judges the tapped person. */
import { LEVELS, defaultDifficulty, makePuzzle, type Difficulty, type Level } from './describe';
import { SCENES, type SceneId } from './sceneList';
import { PRESET_ID, TEMPLATE_PLAN, makePuzzle9, type Template } from './unit9';
import type { TeamGame } from '../teamplay/live';
import { DEFAULT_STARS, diffSpec, size9For } from './difficulty';

export const FT_LEVELS = LEVELS;
export const FT_ROUNDS_DEFAULT = 5;
/** Seconds to find the person: bigger crowds get longer. */
export const FT_LIMIT_MS: Record<Difficulty, number> = { easy: 60000, medium: 90000, hard: 120000 };

/** `unit: 'a1-9'` = preset "A1 · Clases 37–38" (spec-find-them-unit9.md); implica nivel A1. */
/** `stars` = difficulty slider (1–5, difficulty.ts). Rounds without it keep the old crowd sizes. */
export interface FtSet { scene: SceneId | 'random'; level: Level; rounds: number; unit?: typeof PRESET_ID; stars?: number }
export const DEFAULT_FT: FtSet = { scene: 'random', level: 'A1', rounds: FT_ROUNDS_DEFAULT, stars: DEFAULT_STARS };
export interface FtQ { seed: number; level: Level; diff: Difficulty; scene: SceneId; text: string; unit?: typeof PRESET_ID; round?: number; template?: Template; stars?: number }

/** Team crowds are the same on the projector and every phone, so they always use the phone-sized crowds. */
export const ftSpec = (stars: number | undefined) => (stars == null ? null : diffSpec(stars, true));
export interface FtAns { id: number }

export const ftLimit = (q: Pick<FtQ, 'diff'>) => FT_LIMIT_MS[q.diff];

export function planFt(set: FtSet, baseSeed = (Math.random() * 1e9) | 0): FtQ[] {
  const n = Math.max(1, Math.min(15, Math.floor(set.rounds) || FT_ROUNDS_DEFAULT));
  const level = (LEVELS as readonly string[]).includes(set.level) ? set.level : 'A1';
  const spec = ftSpec(set.stars);
  if (set.unit === PRESET_ID) {
    return Array.from({ length: n }, (_, i) => {
      const seed = (baseSeed + i * 7919) >>> 0;
      const template = TEMPLATE_PLAN[i % TEMPLATE_PLAN.length] as Template;
      const scene: SceneId = template === 'TF' ? (seed & 8 ? 'park' : 'festival') : set.scene === 'random' ? (SCENES[(seed >> 3) % SCENES.length]!.id as SceneId) : set.scene;
      const round = i % TEMPLATE_PLAN.length;
      const p = makePuzzle9(seed, puzzle9Opts(scene, round, spec));
      return { seed, level: 'A1' as Level, diff: spec?.bucket ?? ('medium' as Difficulty), scene, text: p.text, unit: PRESET_ID, round, template, ...(spec ? { stars: spec.stars } : {}) };
    });
  }
  const diff = spec?.bucket ?? defaultDifficulty(level);
  return Array.from({ length: n }, (_, i) => {
    const seed = (baseSeed + i * 7919) >>> 0;
    const scene = set.scene === 'random' ? (SCENES[(seed >> 3) % SCENES.length]!.id as SceneId) : set.scene;
    return { seed, level, diff, scene, text: makePuzzle(seed, level, diff, puzzleOpts(spec)).text, ...(spec ? { stars: spec.stars } : {}) };
  });
}

/** Options shared by planFt and the crowd builder of host and phones (they must match exactly). */
export const puzzleOpts = (spec: ReturnType<typeof ftSpec>) => (spec ? { size: spec.size, near: spec.near } : {});
export const puzzle9Opts = (scene: SceneId, round: number, spec: ReturnType<typeof ftSpec>) =>
  spec ? { scene, round, size: size9For(spec, round), near: spec.near } : { scene, round };

export function parseFtAns(raw: unknown): FtAns | null {
  const id = (raw as Partial<FtAns> | null)?.id;
  return typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < 200 ? { id } : null;
}
/** The target of every puzzle is person 0 (describe.ts guarantees the description matches only them). */
export const judgeFt = (_q: FtQ, a: FtAns) => a.id === 0;

export const ftGame: TeamGame<FtSet, FtQ, FtAns> = {
  id: 'find-them',
  scoring: 'speed',
  limitMs: ftLimit,
  plan: (s) => planFt(s),
  parse: (raw) => parseFtAns(raw),
  judge: judgeFt,
  reveal: () => ({ id: 0 }),
};
