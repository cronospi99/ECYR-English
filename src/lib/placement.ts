import type { CefrLevel, QuizQuestion } from '@/content/types';
import { CEFR_LEVELS } from '@/content/types';
import { loadLevel } from '@/content/levels';

/**
 * Adaptive placement test: a block of questions per level, starting at A2.
 * 4–5 right → go up a level; 3 → this is your level; 0–2 → the level below.
 * Questions come from the existing unit tests of each level (read only).
 */

export const BLOCK = 5;
export const START: CefrLevel = 'A2';

export interface PlacementQuestion extends QuestionLike {
  level: CefrLevel;
  unit: number;
}
interface QuestionLike {
  q: string;
  options: string[];
  answer: number;
  explain?: string;
}

/** What to do after a block: move up, or stop with a level. */
export function placementNext(level: CefrLevel, correct: number, total: number): { move: 'up' | 'stop'; level: CefrLevel } {
  const i = CEFR_LEVELS.indexOf(level);
  const ratio = total ? correct / total : 0;
  if (ratio >= 0.8) return i < CEFR_LEVELS.length - 1 ? { move: 'up', level: CEFR_LEVELS[i + 1]! } : { move: 'stop', level };
  if (ratio >= 0.6) return { move: 'stop', level };
  return { move: 'stop', level: CEFR_LEVELS[Math.max(0, i - 1)]! };
}

const usable = (q: QuizQuestion | undefined): q is QuizQuestion =>
  !!q && typeof q.q === 'string' && q.q.trim().length > 3 && Array.isArray(q.options) && q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length;

/** A block of questions from one level, spread over its units (different units each time). */
export async function placementBlock(level: CefrLevel, n = BLOCK, rand: () => number = Math.random): Promise<PlacementQuestion[]> {
  const book = await loadLevel(level);
  const pool: PlacementQuestion[] = [];
  for (const u of book.units) {
    const qs = [...(u.test ?? []), ...(u.quiz ? [u.quiz] : [])].filter(usable);
    for (const q of qs) pool.push({ q: q.q, options: q.options, answer: q.answer, explain: q.explain, level, unit: u.n });
  }
  // One question per unit first (wide coverage), then fill.
  const byUnit = new Map<number, PlacementQuestion[]>();
  for (const q of pool) byUnit.set(q.unit, [...(byUnit.get(q.unit) ?? []), q]);
  const units = [...byUnit.keys()].sort(() => rand() - 0.5);
  const out: PlacementQuestion[] = [];
  for (const u of units) {
    if (out.length >= n) break;
    const list = byUnit.get(u)!;
    out.push(list[Math.floor(rand() * list.length)]!);
  }
  const seen = new Set(out.map((q) => q.q));
  for (const q of pool.sort(() => rand() - 0.5)) {
    if (out.length >= n) break;
    if (!seen.has(q.q)) {
      seen.add(q.q);
      out.push(q);
    }
  }
  // Many unit tests list the right answer first: shuffle so position gives nothing away.
  return out.map((q) => {
    const order = q.options.map((_, i) => i).sort(() => rand() - 0.5);
    return { ...q, options: order.map((i) => q.options[i]!), answer: order.indexOf(q.answer) };
  });
}
