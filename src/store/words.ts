import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeSaved } from './safe';
import type { CefrLevel } from '@/content/types';
import { CEFR_LEVELS } from '@/content/types';
import { dayKey } from '@/lib/date';
import { useSettings } from '@/store/settings';

/**
 * "My words" + spaced repetition. Every word the learner saves, or misses in
 * pronunciation, quick listening or the placement test, becomes a card. Cards
 * come back on a growing schedule (SM-2 style): 1 day, 3 days, a week… and
 * straight back tomorrow when the learner forgets them. Synced inside
 * `learner_state.state.words` (src/lib/sync.ts), so no new table is needed.
 */

export type WordSource = 'saved' | 'missed';
export type Grade = 'again' | 'hard' | 'good' | 'easy';

export interface WordCard {
  /** Normalised term (lower case, single spaces). */
  id: string;
  term: string;
  def?: string;
  example?: string;
  level?: CefrLevel;
  /** Where it came from, e.g. "Unit A1-3", "Pronunciation". */
  from?: string;
  source: WordSource;
  addedAt: string;
  /** Day (YYYY-MM-DD) it is next due. */
  due: string;
  /** Days until the next review after a correct answer. */
  interval: number;
  /** Ease factor (SM-2), 1.3–2.8. */
  ease: number;
  reps: number;
  lapses: number;
  lastAt?: string;
  updatedAt: string;
}

export interface WordsData {
  cards: Record<string, WordCard>;
  /** Reviews done per day, for the streak calendar and badges. */
  reviewsByDay: Record<string, number>;
  totalReviews: number;
  /** Removed word → when, so a sync with another device does not bring it back. */
  removed: Record<string, string>;
  updatedAt: string;
}

interface WordsActions {
  /** Adds a card (or refreshes its text). A missed word that already exists comes back due today. */
  add: (w: { term: string; def?: string; example?: string; level?: CefrLevel; from?: string; source?: WordSource }) => void;
  remove: (id: string) => void;
  /** Puts a removed card back exactly as it was (undo). */
  restore: (c: WordCard) => void;
  grade: (id: string, g: Grade) => void;
  replace: (d: WordsData) => void;
  reset: () => void;
}

export const normTerm = (t: string) => t.trim().replace(/\s+/g, ' ').toLowerCase();

export const initialWords = (): WordsData => ({ cards: {}, reviewsByDay: {}, totalReviews: 0, removed: {}, updatedAt: new Date(0).toISOString() });

const addDays = (n: number, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

/** Next schedule for a card after a grade (pure; exported for tests). */
export function schedule(c: Pick<WordCard, 'interval' | 'ease' | 'reps' | 'lapses'>, g: Grade, now = new Date()) {
  let { interval, ease, reps, lapses } = c;
  if (g === 'again') {
    lapses += 1;
    reps = 0;
    interval = 0;
    ease = Math.max(1.3, ease - 0.2);
    return { interval, ease, reps, lapses, due: dayKey(now) };
  }
  reps += 1;
  if (g === 'hard') ease = Math.max(1.3, ease - 0.15);
  if (g === 'easy') ease = Math.min(2.8, ease + 0.15);
  if (reps === 1) interval = g === 'hard' ? 1 : g === 'easy' ? 4 : 1;
  else if (reps === 2) interval = g === 'hard' ? 2 : g === 'easy' ? 7 : 3;
  else interval = Math.max(interval + 1, Math.round(interval * (g === 'hard' ? 1.2 : g === 'easy' ? ease * 1.3 : ease)));
  interval = Math.min(interval, 365);
  return { interval, ease, reps, lapses, due: addDays(interval, now) };
}

function cleanCard(x: unknown): WordCard | null {
  if (!x || typeof x !== 'object') return null;
  const c = x as Partial<WordCard>;
  if (typeof c.term !== 'string' || !c.term.trim()) return null;
  const now = new Date().toISOString();
  const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined);
  const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  return {
    id: normTerm(c.term),
    term: c.term.trim().slice(0, 80),
    def: str(c.def, 300),
    example: str(c.example, 300),
    level: CEFR_LEVELS.includes(c.level as CefrLevel) ? (c.level as CefrLevel) : undefined,
    from: str(c.from, 60),
    source: c.source === 'missed' ? 'missed' : 'saved',
    addedAt: typeof c.addedAt === 'string' ? c.addedAt : now,
    due: typeof c.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.due) ? c.due : dayKey(),
    interval: num(c.interval, 0, 0, 365),
    ease: num(c.ease, 2.5, 1.3, 2.8),
    reps: num(c.reps, 0, 0, 10_000),
    lapses: num(c.lapses, 0, 0, 10_000),
    lastAt: str(c.lastAt, 40),
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
  };
}

/** A words record that is safe to use, whatever came in (cloud, old version, hand-edited). */
export function cleanWords(d: unknown): WordsData | null {
  if (!d || typeof d !== 'object') return null;
  const w = d as Partial<WordsData>;
  const cards: Record<string, WordCard> = {};
  if (w.cards && typeof w.cards === 'object')
    for (const v of Object.values(w.cards).slice(0, 3000)) {
      const c = cleanCard(v);
      if (c) cards[c.id] = c;
    }
  const reviewsByDay: Record<string, number> = {};
  if (w.reviewsByDay && typeof w.reviewsByDay === 'object')
    for (const [k, v] of Object.entries(w.reviewsByDay)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && v > 0) reviewsByDay[k] = Math.round(v);
  const removed: Record<string, string> = {};
  if (w.removed && typeof w.removed === 'object')
    for (const [k, v] of Object.entries(w.removed).slice(0, 3000)) if (typeof v === 'string') removed[k] = v;
  return {
    cards,
    reviewsByDay,
    totalReviews: typeof w.totalReviews === 'number' && w.totalReviews > 0 ? Math.round(w.totalReviews) : 0,
    removed,
    updatedAt: typeof w.updatedAt === 'string' ? w.updatedAt : new Date(0).toISOString(),
  };
}

/** Merges two copies (this device vs the cloud): per card, the most recently touched wins. */
export function mergeWords(a: WordsData, b: WordsData): WordsData {
  const removed = { ...a.removed };
  for (const [k, v] of Object.entries(b.removed)) if (!removed[k] || v > removed[k]) removed[k] = v;
  const cards = { ...a.cards };
  for (const [k, v] of Object.entries(b.cards)) if (!cards[k] || v.updatedAt > cards[k].updatedAt) cards[k] = v;
  for (const [k, at] of Object.entries(removed)) {
    if (cards[k] && cards[k].updatedAt <= at) delete cards[k];
    else if (cards[k]) delete removed[k];
  }
  const reviewsByDay = { ...a.reviewsByDay };
  for (const [k, v] of Object.entries(b.reviewsByDay)) reviewsByDay[k] = Math.max(reviewsByDay[k] ?? 0, v);
  return {
    cards,
    reviewsByDay,
    totalReviews: Math.max(a.totalReviews, b.totalReviews),
    removed,
    updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

export const useWords = create<WordsData & WordsActions>()(
  persist(
    (set) => ({
      ...initialWords(),

      add: (w) => {
        if (useSettings.getState().practiceSandbox) return;
        const id = normTerm(w.term);
        if (!id) return;
        set((s) => {
          const now = new Date().toISOString();
          const prev = s.cards[id];
          const source: WordSource = w.source ?? 'saved';
          const card: WordCard = prev
            ? {
                ...prev,
                def: w.def ?? prev.def,
                example: w.example ?? prev.example,
                level: w.level ?? prev.level,
                from: prev.from ?? w.from,
                // Missing it again brings it back today; saving keeps the schedule.
                due: source === 'missed' && prev.due > dayKey() ? dayKey() : prev.due,
                source: prev.source === 'saved' ? 'saved' : source,
                updatedAt: now,
              }
            : { id, term: w.term.trim(), def: w.def, example: w.example, level: w.level, from: w.from, source, addedAt: now, due: dayKey(), interval: 0, ease: 2.5, reps: 0, lapses: 0, updatedAt: now };
          const removed = { ...s.removed };
          delete removed[id];
          return { cards: { ...s.cards, [id]: card }, removed, updatedAt: now };
        });
      },

      remove: (id) =>
        set((s) => {
          const now = new Date().toISOString();
          const cards = { ...s.cards };
          delete cards[id];
          return { cards, removed: { ...s.removed, [id]: now }, updatedAt: now };
        }),

      restore: (c) =>
        set((s) => {
          const now = new Date().toISOString();
          const removed = { ...s.removed };
          delete removed[c.id];
          return { cards: { ...s.cards, [c.id]: { ...c, updatedAt: now } }, removed, updatedAt: now };
        }),

      grade: (id, g) =>
        set((s) => {
          const c = s.cards[id];
          if (!c) return {};
          const now = new Date();
          const today = dayKey(now);
          const next = schedule(c, g, now);
          return {
            cards: { ...s.cards, [id]: { ...c, ...next, lastAt: now.toISOString(), updatedAt: now.toISOString() } },
            reviewsByDay: { ...s.reviewsByDay, [today]: (s.reviewsByDay[today] ?? 0) + 1 },
            totalReviews: s.totalReviews + 1,
            updatedAt: now.toISOString(),
          };
        }),

      replace: (d) => set(cleanWords(d) ?? initialWords()),
      reset: () => set(initialWords()),
    }),
    { name: 'ecyr:words', version: 1, merge: mergeSaved },
  ),
);

export function wordsSnapshot(): WordsData {
  const s = useWords.getState();
  return { cards: s.cards, reviewsByDay: s.reviewsByDay, totalReviews: s.totalReviews, removed: s.removed, updatedAt: s.updatedAt };
}

/** Cards due today or earlier, the most overdue first, then the newest. */
export function dueCards(cards: Record<string, WordCard>, today = dayKey()): WordCard[] {
  return Object.values(cards)
    .filter((c) => c.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due) || b.addedAt.localeCompare(a.addedAt));
}

/** A card is "learned" once it has survived three reviews in a row. */
export const isLearned = (c: WordCard) => c.reps >= 3;
