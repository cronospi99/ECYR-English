import type { CefrLevel, VocabItem } from '@/content/types';
import { loadLevel } from '@/content/levels';

/** Words and example sentences of a level, read from the existing units (never changed). */
export interface StudyWord {
  term: string;
  def?: string;
  example?: string;
  unit: number;
  unitTitle: string;
  level: CefrLevel;
}
export interface StudySentence {
  text: string;
  /** A vocabulary term the sentence uses (for My words). */
  term: string;
  def?: string;
  unit: number;
  level: CefrLevel;
}

const wordCount = (s: string) => s.trim().split(/\s+/).length;
const okSentence = (s: string) => /^[A-Z"“'‘(]/.test(s.trim()) && /[.!?]["”’)]?$/.test(s.trim()) && wordCount(s) >= 3 && wordCount(s) <= 16 && !/[_…\[\]{}<>|]|\.\.\./.test(s);
const okTerm = (v: VocabItem) => !!v.term && v.term.length <= 40 && !/[\/()\[\]_…]/.test(v.term) && wordCount(v.term) <= 4;

export async function levelStudyContent(level: CefrLevel): Promise<{ words: StudyWord[]; sentences: StudySentence[] }> {
  const book = await loadLevel(level);
  const words: StudyWord[] = [];
  const sentences: StudySentence[] = [];
  const seenW = new Set<string>(), seenS = new Set<string>();
  for (const u of book.units) {
    for (const v of u.vocab ?? []) {
      const ex = (v.examples ?? []).map((e) => e.trim()).filter(okSentence);
      if (okTerm(v) && !seenW.has(v.term.toLowerCase())) {
        seenW.add(v.term.toLowerCase());
        words.push({ term: v.term.trim(), def: v.def, example: ex[0], unit: u.n, unitTitle: u.title, level });
      }
      for (const e of ex)
        if (!seenS.has(e)) {
          seenS.add(e);
          sentences.push({ text: e, term: v.term.trim(), def: v.def, unit: u.n, level });
        }
    }
  }
  return { words, sentences };
}

export function shuffled<T>(a: T[], rand: () => number = Math.random): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
