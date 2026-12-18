/**
 * Turns Linguaskill bank items into the shared exam blocks, and builds the
 * testlets of the adaptive Reading and Listening tests.
 */
import type { Block } from '@/features/examkit/blocks';
import type { ListeningLine } from '@/content/toefl/types';
import { LS_LEVELS, type LsBank, type LsLevel } from '@/content/linguaskill';

const NUM = ['one', 'two', 'three', 'four', 'five', 'six'];

/** All speakers of a matching task in one recording, each one announced. */
function joinSpeakers(speakers: ListeningLine[][]): ListeningLine[] {
  return speakers.flatMap((lines, i) => [{ speaker: '', voice: 'female' as const, text: `Speaker ${NUM[i] ?? i + 1}.` }, ...lines]);
}

export type PracticeKey = 'notice' | 'gap' | 'cloze' | 'open-cloze' | 'short' | 'long' | 'gapped' | 'matching' | 'one' | 'two' | 'five' | 'sentence' | 'match-one' | 'match-two';

export const PRACTICE_KEYS: PracticeKey[] = ['notice', 'gap', 'cloze', 'open-cloze', 'short', 'long', 'gapped', 'matching', 'one', 'two', 'five', 'sentence', 'match-one', 'match-two'];

/** One item of a bank as a block. */
export function toBlock(key: PracticeKey, bank: Partial<LsBank>, i: number): Block | null {
  switch (key) {
    case 'notice': {
      const it = bank.notice?.[i];
      if (!it) return null;
      return { kind: 'mcq', id: it.id, level: it.level, notice: { kind: it.kind, text: it.text }, questions: [{ q: it.q, options: it.options, answer: it.answer, explain_es: it.explain_es }] };
    }
    case 'gap': {
      const it = bank.gap?.[i];
      if (!it) return null;
      return { kind: 'mcq', id: it.id, level: it.level, questions: [{ q: it.sentence, options: it.options, answer: it.answer, explain_es: it.explain_es }] };
    }
    case 'cloze': {
      const it = bank.cloze?.[i];
      if (!it) return null;
      return { kind: 'cloze', id: it.id, level: it.level, title: it.title, text: it.text, gaps: it.gaps };
    }
    case 'open-cloze': {
      const it = bank['open-cloze']?.[i];
      if (!it) return null;
      return { kind: 'cloze', id: it.id, level: it.level, title: it.title, text: it.text, gaps: it.gaps };
    }
    case 'short':
    case 'long': {
      const it = bank[key]?.[i];
      if (!it) return null;
      return { kind: 'mcq', id: it.id, level: it.level, passage: { title: it.title, paragraphs: it.paragraphs }, questions: it.questions };
    }
    case 'gapped': {
      const it = bank.gapped?.[i];
      if (!it) return null;
      return { kind: 'gapped', id: it.id, level: it.level, title: it.title, mode: it.kind, paragraphs: it.paragraphs, options: it.options, answers: it.answers, explain_es: it.explain_es };
    }
    case 'matching': {
      const it = bank.matching?.[i];
      if (!it) return null;
      const labels = it.texts.map((_, k) => `Text ${String.fromCharCode(65 + k)}`);
      return {
        kind: 'match',
        id: it.id,
        level: it.level,
        title: it.title,
        instructions: it.question,
        sources: it.texts.map((t, k) => ({ label: String.fromCharCode(65 + k), title: t.title, text: t.text })),
        rows: it.prompts.map((p) => ({ label: p.q, options: labels, answer: p.answer, explain_es: p.explain_es })),
      };
    }
    case 'one': {
      const it = bank.one?.[i];
      if (!it) return null;
      return { kind: 'mcq', id: it.id, level: it.level, audio: { context: it.context, lines: it.lines }, questions: [it.q] };
    }
    case 'two':
    case 'five': {
      const it = bank[key]?.[i];
      if (!it) return null;
      return { kind: 'mcq', id: it.id, level: it.level, title: it.title, audio: { context: it.context, lines: it.lines }, questions: it.questions };
    }
    case 'sentence': {
      const it = bank.sentence?.[i];
      if (!it) return null;
      const text = it.sentences.map((s, k) => s.text.replace('___', `{${k + 1}}`)).join('\n');
      return { kind: 'cloze', id: it.id, level: it.level, title: it.title, text, audio: { context: it.context, lines: it.lines }, gaps: it.sentences.map((s) => ({ answers: s.answers, explain_es: s.explain_es })) };
    }
    case 'match-one': {
      const it = bank['match-one']?.[i];
      if (!it) return null;
      return {
        kind: 'match',
        id: it.id,
        level: it.level,
        title: it.title,
        instructions: it.question,
        audio: { context: it.context, lines: joinSpeakers(it.speakers) },
        rows: it.speakers.map((sp, k) => ({ label: `Speaker ${k + 1}${sp[0]?.speaker ? ` · ${sp[0].speaker}` : ''}`, options: it.options, answer: it.answers[k] ?? 0, explain_es: it.explain_es[k] ?? '' })),
      };
    }
    case 'match-two': {
      const it = bank['match-two']?.[i];
      if (!it) return null;
      const n = it.speakers.length;
      return {
        kind: 'match',
        id: it.id,
        level: it.level,
        title: it.title,
        instructions: 'Answer both tasks while you listen. Choose one option for each speaker in each task.',
        audio: { context: it.context, lines: joinSpeakers(it.speakers) },
        rows: it.tasks.flatMap((t, ti) =>
          it.speakers.map((sp, k) => ({
            label: `Speaker ${k + 1}${sp[0]?.speaker ? ` · ${sp[0].speaker}` : ''}`,
            group: `Task ${ti + 1} · ${t.question}`,
            options: t.options,
            answer: t.answers[k] ?? 0,
            explain_es: it.explain_es[ti * n + k] ?? '',
          })),
        ),
      };
    }
  }
}

export function bankSize(key: PracticeKey, bank: Partial<LsBank>): number {
  return (bank[key] as unknown[] | undefined)?.length ?? 0;
}

export function levelOf(key: PracticeKey, bank: Partial<LsBank>, i: number): LsLevel {
  return ((bank[key] as { level?: LsLevel }[] | undefined)?.[i]?.level ?? 'B1') as LsLevel;
}

/**
 * Practice sets: items of one level grouped so each set is about one sitting
 * (short single-question items come in fives, longer ones one by one).
 */
export function practiceSets(key: PracticeKey, bank: Partial<LsBank>): { id: string; level: LsLevel; items: number[] }[] {
  const per = key === 'notice' || key === 'gap' || key === 'one' ? 5 : key === 'short' || key === 'two' ? 2 : 1;
  const sets: { id: string; level: LsLevel; items: number[] }[] = [];
  for (const lv of LS_LEVELS) {
    const idx = Array.from({ length: bankSize(key, bank) }, (_, i) => i).filter((i) => levelOf(key, bank, i) === lv);
    for (let k = 0; k < idx.length; k += per) {
      const items = idx.slice(k, k + per);
      sets.push({ id: `${lv.toLowerCase()}-${Math.floor(k / per) + 1}`, level: lv, items });
    }
  }
  return sets;
}

// ----------------------------------------------------------- adaptive test --

export const READING_PLAN: PracticeKey[] = ['notice', 'gap', 'notice', 'cloze', 'gap', 'open-cloze', 'short', 'gapped', 'matching', 'long'];
export const LISTENING_PLAN: PracticeKey[] = ['one', 'one', 'two', 'one', 'sentence', 'five', 'match-one', 'match-two'];

/** Single-question types come as small testlets so each step has enough evidence. */
const TESTLET_SIZE: Partial<Record<PracticeKey, number>> = { notice: 3, gap: 4, one: 3 };

/**
 * Picks the items for one testlet: the requested level or the nearest one
 * the bank has, avoiding items already used.
 */
export function pickTestlet(key: PracticeKey, bank: Partial<LsBank>, level: LsLevel, used: Set<string>): { blocks: Block[]; level: LsLevel } | null {
  const size = TESTLET_SIZE[key] ?? 1;
  const li = LS_LEVELS.indexOf(level);
  const order = [...LS_LEVELS].sort((a, b) => Math.abs(LS_LEVELS.indexOf(a) - li) - Math.abs(LS_LEVELS.indexOf(b) - li) || LS_LEVELS.indexOf(a) - LS_LEVELS.indexOf(b));
  const total = bankSize(key, bank);
  for (const lv of order) {
    const free = Array.from({ length: total }, (_, i) => i).filter((i) => levelOf(key, bank, i) === lv && !used.has(`${key}:${i}`));
    if (!free.length) continue;
    const chosen = shuffle(free).slice(0, size);
    chosen.forEach((i) => used.add(`${key}:${i}`));
    const blocks = chosen.map((i) => toBlock(key, bank, i)).filter((b): b is Block => !!b);
    return { blocks, level: lv };
  }
  return null;
}

/** Next level after a testlet: ≥ 70 % goes up, ≤ 40 % goes down. */
export function nextLevel(level: LsLevel, pct: number): LsLevel {
  const i = LS_LEVELS.indexOf(level);
  if (pct >= 0.7) return LS_LEVELS[Math.min(LS_LEVELS.length - 1, i + 1)]!;
  if (pct <= 0.4) return LS_LEVELS[Math.max(0, i - 1)]!;
  return level;
}

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}
