import type { BankLesson, Cefr } from '@/content/vocabBank';
import { levelSlug } from '@/content/vocabBank';

export const bankPath = (c: Cefr) => `/learn/${levelSlug(c)}/bank`;
export const lessonPath = (l: BankLesson) => `${bankPath(l.cefr)}/${l.id}`;
export const unitTitleCase = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();
/** A lesson counts as done with a quiz of at least 70%. */
export const BANK_PASS = 70;

export function shuffle<T>(a: readonly T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
