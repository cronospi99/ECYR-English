/**
 * Turns the iTEP parts of a full practice test into the shared exam blocks, so
 * Grammar, Listening and Reading run in the computer-based exam runner (one
 * question or recording per screen, navigator, flags, review before handing
 * in). Items are used as they are; only their presentation changes.
 */
import type { Block } from '@/features/examkit/blocks';
import type { RunnerSection } from '@/features/examkit/ExamRunner';
import { ITEP_TASKS, type ErrorIdItem, type FillBlankItem, type ItepListening, type ItepReading, type ItepSection, type ItepTaskId, type ShortTalk } from '@/content/itep';

const LETTERS = ['A', 'B', 'C', 'D'];

/** "My sister [works] at…" → the sentence with each underlined part lettered, and the four parts. */
function errorParts(sentence: string) {
  const parts: string[] = [];
  const text = sentence.replace(/\[([^\]]+)\]/g, (_, p: string) => {
    parts.push(p);
    return `${p} (${LETTERS[parts.length - 1]})`;
  });
  return { text, parts };
}

export function itepBlocks(task: ItepTaskId, items: unknown[]): Block[] {
  switch (task) {
    case 'fill-blank':
      return (items as FillBlankItem[]).map((it) => ({
        kind: 'mcq',
        id: it.id,
        level: it.level,
        title: 'Choose the word or phrase that best completes the sentence.',
        questions: [{ q: it.sentence.replace(/___/g, '______'), options: it.options, answer: it.answer, explain_es: it.explain_es }],
      }));
    case 'error-id':
      return (items as ErrorIdItem[]).map((it) => {
        const { text, parts } = errorParts(it.sentence);
        return {
          kind: 'mcq',
          id: it.id,
          level: it.level,
          title: 'Choose the underlined part that is incorrect.',
          questions: [{ q: text, options: parts, answer: it.answer, explain_es: `La parte ${LETTERS[it.answer]} debe ser “${it.fix}”. ${it.explain_es}` }],
        };
      });
    case 'short-talks':
      return (items as ShortTalk[]).map((it) => ({ kind: 'mcq', id: it.id, title: 'Listen to the short conversation and answer the question.', audio: { lines: it.lines }, questions: [it.q] }));
    case 'conversation':
    case 'lecture':
      return (items as ItepListening[]).map((it) => ({ kind: 'mcq', id: it.id, title: it.title, audio: { context: it.context_es, lines: it.lines }, questions: it.questions }));
    case 'reading-1':
    case 'reading-2':
      return (items as ItepReading[]).map((it) => ({ kind: 'mcq', id: it.id, passage: { title: it.title, genre: it.topic, paragraphs: it.paragraphs }, questions: it.questions }));
    default:
      return [];
  }
}

/** The runner sections of one objective iTEP section, one per part, plus which part each block belongs to. */
export function itepRunner(section: ItepSection, steps: { task: ItepTaskId; items: unknown[] }[]) {
  const owner = new Map<string, ItepTaskId>();
  const sections: RunnerSection[] = steps.map((s) => {
    const t = ITEP_TASKS.find((x) => x.id === s.task)!;
    const blocks = itepBlocks(s.task, s.items);
    for (const b of blocks) owner.set(b.id, s.task);
    return { label: `${t.part} · ${t.title}`, blocks };
  });
  return { section, sections, owner };
}
