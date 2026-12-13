/* Live class quiz (team mode over QR): every team answers the same multiple-choice question on its phone,
   the projector shows the countdown and the ranking. Questions come, unchanged, from the end-of-unit tests
   of the level books; only the order of questions and options is shuffled. The right answer never travels
   in the round: the host looks it up in the book when judging. Pure (no React, no network). */
import type { CefrLevel, LevelBook, QuizQuestion } from '@/content/types';
import type { TeamGame } from '../teamplay/live';

export const QUIZ_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export interface QuizSet { level: CefrLevel; /** 0 = every unit of the level */ unit: number; rounds: number; secs: number }
export const DEFAULT_QUIZ: QuizSet = { level: 'A1', unit: 0, rounds: 10, secs: 20 };
export interface QuizQ { id: string; level: CefrLevel; unit: number; unitTitle: string; q: string; options: string[]; /** answer time */ ms: number }
export interface QuizAns { i: number }

/** Settings from a link such as /teacher/live-quiz?level=B1&unit=3&rounds=5 (from the lesson plans). */
export function setFromParams(p: URLSearchParams): QuizSet {
  const level = (QUIZ_LEVELS as string[]).includes(p.get('level') ?? '') ? (p.get('level') as CefrLevel) : DEFAULT_QUIZ.level;
  const unit = Math.max(0, Math.min(40, Math.floor(Number(p.get('unit'))) || 0));
  const r = Math.floor(Number(p.get('rounds')));
  return { ...DEFAULT_QUIZ, level, unit, rounds: r >= 1 && r <= 30 ? r : DEFAULT_QUIZ.rounds };
}

/** Books the host has loaded (filled by the page before starting). */
const books = new Map<CefrLevel, LevelBook>();
export const putBook = (b: LevelBook) => books.set(b.level, b);
export const hasBook = (l: CefrLevel) => books.has(l);
export const bookOf = (l: CefrLevel) => books.get(l);

const shuffle = <T,>(a: readonly T[]): T[] => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
};

const valid = (x: QuizQuestion | undefined): x is QuizQuestion =>
  !!x && typeof x.q === 'string' && Array.isArray(x.options) && x.options.length >= 2 && x.options.length <= 6 && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length && new Set(x.options).size === x.options.length;

/** Every usable question of a level (test questions first, then the unit quiz), with a stable id. */
export function pool(book: LevelBook, unit = 0): { id: string; unit: number; unitTitle: string; src: QuizQuestion }[] {
  const out: { id: string; unit: number; unitTitle: string; src: QuizQuestion }[] = [];
  for (const u of book.units) {
    if (unit && u.n !== unit) continue;
    (u.test ?? []).forEach((x, i) => valid(x) && out.push({ id: `${book.level}-${u.n}-t${i}`, unit: u.n, unitTitle: u.title, src: x }));
    if (valid(u.quiz)) out.push({ id: `${book.level}-${u.n}-q`, unit: u.n, unitTitle: u.title, src: u.quiz });
  }
  return out;
}

/** The original question behind a round id. */
export function sourceOf(id: string): QuizQuestion | undefined {
  const m = /^([A-C][12])-(\d+)-(t(\d+)|q)$/.exec(id);
  if (!m) return undefined;
  const u = bookOf(m[1] as CefrLevel)?.units.find((x) => x.n === Number(m[2]));
  if (!u) return undefined;
  return m[4] != null ? u.test?.[Number(m[4])] : u.quiz;
}

export function planQuiz(set: QuizSet, rng: <T>(a: readonly T[]) => T[] = shuffle): QuizQ[] {
  const book = bookOf(set.level);
  if (!book) return [];
  const n = Math.max(1, Math.min(30, Math.floor(set.rounds) || 10));
  return rng(pool(book, set.unit))
    .slice(0, n)
    .map((p) => ({ id: p.id, level: book.level, unit: p.unit, unitTitle: p.unitTitle, q: p.src.q, options: rng(p.src.options), ms: limitFor(set.secs) }));
}

/** Index of the right option in the round's (shuffled) options; -1 when the book is not loaded. */
export function answerOf(q: QuizQ): number {
  const s = sourceOf(q.id);
  return s ? q.options.indexOf(s.options[s.answer]!) : -1;
}

export function parseQuizAns(raw: unknown, q: QuizQ): QuizAns | null {
  const i = (raw as Partial<QuizAns> | null)?.i;
  return Number.isInteger(i) && (i as number) >= 0 && (i as number) < q.options.length ? { i: i as number } : null;
}

export const limitFor = (secs: number) => Math.max(10, Math.min(60, Math.round(secs) || 20)) * 1000;

export const liveQuizGame: TeamGame<QuizSet, QuizQ, QuizAns> = {
  id: 'live-quiz',
  scoring: 'speed',
  limitMs: (q) => q.ms,
  plan: (s) => planQuiz(s),
  parse: parseQuizAns,
  judge: (q, a) => a.i === answerOf(q),
  reveal: (q) => ({ answer: answerOf(q), explain: sourceOf(q.id)?.explain ?? null }),
};
