import type { CefrLevel } from '@/content/types';
import { shuffled, type StudySentence, type StudyWord } from './studyContent';

export type ListenQuestion =
  | { type: 'choice'; audio: string; answer: string; options: string[]; term: string; def?: string; level: CefrLevel }
  | { type: 'dictation'; audio: string; answer: string; term: string; def?: string; level: CefrLevel };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function lev(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!;
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j]!;
      d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length]!;
}

/** Lenient: case, accents and punctuation don't count; one typo allowed from 6 letters. */
export function dictationMatches(typed: string, answer: string): boolean {
  const a = norm(typed), b = norm(answer);
  if (!a) return false;
  if (a === b) return true;
  return b.length >= 6 && lev(a, b) <= 1;
}

/** Does the sentence actually say this word (allowing simple endings like -s, -ed, -ing)? */
export function sentenceHas(sentence: string, term: string): boolean {
  const s = ` ${norm(sentence)} `;
  const t = norm(term);
  if (!t) return false;
  if (s.includes(` ${t} `)) return true;
  if (t.includes(' ')) return false;
  const stem = t.length > 4 && /[ey]$/.test(t) ? t.slice(0, -1) : t;
  return new RegExp(` ${stem.replace(/[^a-z0-9']/g, '')}(s|es|d|ed|ing|ies|ied)? `).test(s);
}

/**
 * 8 short questions: 6 "which word did you hear in this sentence?" and
 * 2 single-word dictations, all taken from the level's own units.
 */
/** "to notice" → "notice", so verbs listed with "to" can be heard and typed as one word. */
const bare = (term: string) => term.trim().replace(/^to\s+/i, '');

export function buildListeningSprint(words: StudyWord[], sentences: StudySentence[], level: CefrLevel, rand: () => number = Math.random, size = 8): ListenQuestion[] {
  const singles = words.map((w) => ({ ...w, term: bare(w.term) })).filter((w) => !w.term.includes(' ') && /^[A-Za-z'-]{3,}$/.test(w.term));
  const usable = shuffled(sentences, rand)
    .map((s) => ({ ...s, term: bare(s.term) }))
    .filter((s) => !s.term.includes(' ') && /^[A-Za-z'-]{3,}$/.test(s.term) && sentenceHas(s.text, s.term));
  const out: ListenQuestion[] = [];
  const used = new Set<string>();
  const want = Math.max(0, size - 2);
  for (const s of usable) {
    if (out.length >= want) break;
    const key = norm(s.term);
    if (used.has(key)) continue;
    // Distractors: same kind of word, not in the sentence, prefer the same unit.
    const pool = shuffled(singles, rand).filter((w) => norm(w.term) !== key && !sentenceHas(s.text, w.term));
    pool.sort((a, b) => Number(b.unit === s.unit) - Number(a.unit === s.unit));
    const distract = [...new Set(pool.map((w) => w.term.toLowerCase()))].slice(0, 3);
    if (distract.length < 3) continue;
    used.add(key);
    out.push({ type: 'choice', audio: s.text, answer: s.term.toLowerCase(), options: shuffled([s.term.toLowerCase(), ...distract], rand), term: s.term, def: s.def, level });
  }
  for (const w of shuffled(singles, rand)) {
    if (out.length >= size) break;
    const key = norm(w.term);
    if (used.has(key)) continue;
    used.add(key);
    out.push({ type: 'dictation', audio: w.term, answer: w.term, term: w.term, def: w.def, level });
  }
  return out;
}
