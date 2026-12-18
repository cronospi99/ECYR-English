import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeSaved } from './safe';

/**
 * Attempts of the international exam simulators (Linguaskill, GEP, TOEFL,
 * iTEP): full tests, section tests, practices and AI-marked writing and
 * speaking. It feeds each exam's progress chart and history, and syncs with the
 * learner's cloud state (src/lib/sync.ts).
 */
export type HistoryExam = 'linguaskill' | 'gep' | 'toefl' | 'itep' | 'aptis';

export interface HistoryEntry {
  id: string;
  exam: HistoryExam;
  /** mock = full test; section = one timed section; practice = one task set. */
  kind: 'mock' | 'section' | 'practice' | 'writing' | 'speaking';
  /** Module / skill: reading, listening, writing, speaking, language, overall. */
  skill: string;
  title: string;
  at: string;
  /** 0–100, comparable across attempts of the same exam. */
  pct: number;
  /** The score as the exam reports it ("164", "82/100", "4.5"). */
  score: string;
  cefr?: string;
  /** Section → score as the exam reports it. */
  sections?: Record<string, number>;
}

interface HistoryStore {
  entries: HistoryEntry[];
  add: (e: Omit<HistoryEntry, 'id' | 'at'>) => void;
  replace: (entries: HistoryEntry[]) => void;
}

const MAX = 240;

export const useExamHistory = create<HistoryStore>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) =>
        set((s) => ({
          entries: [{ ...e, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString() }, ...s.entries].slice(0, MAX),
        })),
      replace: (entries) => set({ entries }),
    }),
    { name: 'ecyr:exam-history', version: 1, merge: mergeSaved },
  ),
);

const EXAMS: HistoryExam[] = ['linguaskill', 'gep', 'toefl', 'itep', 'aptis'];

export function cleanHistory(v: unknown): HistoryEntry[] | null {
  if (!Array.isArray(v)) return null;
  return v
    .filter((e): e is HistoryEntry => !!e && typeof e === 'object' && typeof (e as HistoryEntry).id === 'string' && EXAMS.includes((e as HistoryEntry).exam) && typeof (e as HistoryEntry).pct === 'number' && typeof (e as HistoryEntry).at === 'string')
    .map((e) => ({ ...e, title: String(e.title ?? ''), score: String(e.score ?? ''), skill: String(e.skill ?? '') }));
}

/** Union of both copies by id, newest first. */
export function mergeHistory(a: HistoryEntry[], b: HistoryEntry[]): HistoryEntry[] {
  const m = new Map<string, HistoryEntry>();
  for (const e of [...a, ...b]) if (!m.has(e.id)) m.set(e.id, e);
  return [...m.values()].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, MAX);
}
