/**
 * TOEFL iBT full practice tests, assembled deterministically from the TOEFL
 * bank (the same items the practice uses, unchanged) in the January 2026
 * order: Reading, Listening, Writing, Speaking. Mock n takes its own slice of
 * each task type, so the tests share no items with each other. New items are
 * only ever appended to the bank, so earlier tests keep exactly the same items.
 */
import type { Block } from '@/features/examkit/blocks';
import type { RunnerSection } from '@/features/examkit/ExamRunner';
import type { SpeakingSpec } from '@/features/examkit/SpeakingTask';
import { SPEAKING_TOEFL } from '@/lib/examiner';
import { bandOf, loadToefl, TOEFL_TASKS } from '@/content/toefl';
import { buildCompleteWords } from '@/content/toefl/completeWords';
import type { BuildSentenceItem, DiscussionTask, EmailTask, InterviewSet, ListenRepeatSet, ListeningSet, ToeflBank, ToeflTaskId } from '@/content/toefl/types';

export const TOEFL_MOCKS = 5;

/** How many items of each task one test takes (and so how far apart the tests start). */
const PER: Record<ToeflTaskId, number> = {
  'complete-words': 2,
  'daily-life': 3,
  'academic-passage': 2,
  'choose-response': 8,
  conversation: 2,
  announcement: 2,
  'academic-talk': 2,
  'build-sentence': 10,
  email: 1,
  discussion: 1,
  'listen-repeat': 1,
  interview: 1,
};

/** Official-style clocks for this app's tests (minutes). */
export const MOCK_MINUTES = { reading: 31, listening: 29, build: 6, email: 7, discussion: 10, speaking: 8 } as const;

export async function loadToeflBank(): Promise<ToeflBank> {
  const ids = TOEFL_TASKS.map((t) => t.id);
  const all = await Promise.all(ids.map((id) => loadToefl(id)));
  return Object.fromEntries(ids.map((id, i) => [id, all[i]])) as unknown as ToeflBank;
}

const take = <K extends ToeflTaskId>(bank: ToeflBank, id: K, n: number): ToeflBank[K] => {
  const per = PER[id];
  return (bank[id] as unknown[]).slice(n * per, n * per + per) as ToeflBank[K];
};

/** A test is ready when every task type has its full slice. */
export function mockReady(bank: ToeflBank, n: number) {
  return (Object.keys(PER) as ToeflTaskId[]).every((id) => (bank[id]?.length ?? 0) >= (n + 1) * PER[id]);
}

function shuffled<T>(arr: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) | 0;
    const j = Math.abs(h) % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  if (a.every((x, k) => x === arr[k]) && a.length > 1) [a[0], a[1]] = [a[1]!, a[0]!];
  return a;
}

const listenBlock = (s: ListeningSet): Block => ({ kind: 'mcq', id: s.id, title: s.title, audio: { context: s.context_es, lines: s.lines }, questions: s.questions });

export function buildBlock(it: BuildSentenceItem): Block {
  return { kind: 'build', id: it.id, title: 'Make an appropriate sentence.', prompt: it.prompt, start: it.start, bank: shuffled([...it.answer, ...(it.extra ? [it.extra] : [])], it.id), answer: it.answer, end: it.end, explain_es: it.explain_es };
}

export interface ToeflMock {
  n: number;
  reading: RunnerSection[];
  listening: RunnerSection[];
  build: RunnerSection[];
  email: EmailTask;
  discussion: DiscussionTask;
  repeat: ListenRepeatSet;
  interview: InterviewSet;
}

export function toeflMock(bank: ToeflBank, n: number): ToeflMock {
  return {
    n,
    reading: [
      {
        label: 'Complete the Words',
        blocks: take(bank, 'complete-words', n).map((s) => {
          const tokens = buildCompleteWords(s.text);
          let text = '';
          const gaps: Extract<Block, { kind: 'cloze' }>['gaps'] = [];
          for (const t of tokens) {
            if (t.kind === 'text') text += t.text;
            else {
              gaps.push({ prefix: t.shown, answers: [t.missing], explain_es: `La palabra completa es «${t.shown}${t.missing}».` });
              text += `{${gaps.length}}`;
            }
          }
          return { kind: 'cloze', id: s.id, title: 'Fill in the missing letters in the paragraph.', text, gaps } satisfies Block;
        }),
      },
      {
        label: 'Read in Daily Life',
        blocks: take(bank, 'daily-life', n).map((s) => ({ kind: 'mcq', id: s.id, title: s.title, notice: { kind: s.genre, text: s.text }, questions: s.questions }) satisfies Block),
      },
      {
        label: 'Read an Academic Passage',
        blocks: take(bank, 'academic-passage', n).map((s) => ({ kind: 'mcq', id: s.id, passage: { title: s.title, genre: s.discipline, paragraphs: s.paragraphs }, questions: s.questions }) satisfies Block),
      },
    ],
    listening: [
      {
        label: 'Listen and Choose a Response',
        blocks: take(bank, 'choose-response', n).map(
          (it) =>
            ({
              kind: 'mcq',
              id: it.id,
              title: 'Listen and choose the best response.',
              audio: { lines: [{ speaker: '', voice: it.voice, text: it.prompt }] },
              questions: [{ q: 'Choose the best response.', options: it.options, answer: it.answer, explain_es: it.explain_es }],
            }) satisfies Block,
        ),
      },
      { label: 'Listen to a Conversation', blocks: take(bank, 'conversation', n).map(listenBlock) },
      { label: 'Listen to an Announcement', blocks: take(bank, 'announcement', n).map(listenBlock) },
      { label: 'Listen to an Academic Talk', blocks: take(bank, 'academic-talk', n).map(listenBlock) },
    ],
    build: [{ label: 'Build a Sentence', blocks: take(bank, 'build-sentence', n).map(buildBlock) }],
    email: take(bank, 'email', n)[0]!,
    discussion: take(bank, 'discussion', n)[0]!,
    repeat: take(bank, 'listen-repeat', n)[0]!,
    interview: take(bank, 'interview', n)[0]!,
  };
}

/** Listen and Repeat plus Take an Interview, as one recorded speaking section. */
export function speakingSpec(m: ToeflMock): SpeakingSpec {
  const r = m.repeat;
  const iv = m.interview;
  return {
    exam: 'TOEFL iBT Speaking (January 2026 format): Listen and Repeat, Take an Interview',
    title: 'Speaking',
    stepsLabel: `${r.sentences.length + iv.questions.length} tareas`,
    steps: [
      ...r.sentences.map((s, i) => {
        const words = s.trim().split(/\s+/).length;
        return {
          id: `repeat-${i}`,
          label: `Listen and Repeat · ${i + 1} de ${r.sentences.length}`,
          show: <>Repite la frase exactamente como la oíste.</>,
          showText: `Repeat exactly: "${s}"`,
          listen: { context: i === 0 ? r.context : undefined, lines: [{ speaker: '', voice: 'female' as const, text: s }] },
          prep: 0,
          talk: Math.min(15, Math.max(8, Math.ceil(words * 0.55) + 4)),
        };
      }),
      ...iv.questions.map((q, i) => ({
        id: `interview-${i}`,
        label: `Take an Interview · pregunta ${i + 1} de ${iv.questions.length}`,
        show: <>{i === 0 && <span className="text-label-2 mb-1 block text-[15px]">{iv.intro}</span>}Responde la pregunta del entrevistador. Tienes 45 segundos.</>,
        showText: q,
        say: q,
        prep: 0,
        talk: 45,
      })),
    ],
    tips: [],
    useful: [],
    model: iv.ideas_es.join('\n'),
    criteria: SPEAKING_TOEFL,
    scale: 'cefr',
    workTask: `toefl:mock:${m.n + 1}:speaking`,
  };
}

/** Section and total bands: each section 1–6 in half steps; the total is their average rounded to the nearest half. */
export function overallBand(bands: number[]) {
  if (!bands.length) return null;
  return Math.round((bands.reduce((a, b) => a + b, 0) / bands.length) * 2) / 2;
}

export const sectionBand = (pct: number | null | undefined) => (pct === null || pct === undefined ? null : bandOf(pct));

export const toeflMockRef = (n: number) => `toefl-mock:${n + 1}`;
