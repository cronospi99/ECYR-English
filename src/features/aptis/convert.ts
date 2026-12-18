/**
 * Turns APTIS bank items into the shared exam blocks, part by part, and the
 * mock tests into the blocks of each timed component.
 */
import type { Block } from '@/features/examkit/blocks';
import type { ListeningLine } from '@/content/toefl/types';
import type { AptisBank, AptisMock, AptisPartId, AptisReadOrder } from '@/content/aptis';

const NUM = ['one', 'two', 'three', 'four', 'five', 'six'];

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** A fixed jumble where no sentence stays in its place, so the shown order is never a free point. */
export function derange(n: number, seed: string): number[] {
  const base = Array.from({ length: n }, (_, i) => i);
  if (n < 2) return base;
  let h = hash(seed) || 1;
  for (let tries = 0; tries < 50; tries++) {
    const a = [...base];
    for (let i = n - 1; i > 0; i--) {
      h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
      const j = h % (i + 1);
      [a[i], a[j]] = [a[j]!, a[i]!];
    }
    if (a.every((v, i) => v !== i)) return a;
  }
  return base.map((i) => (i + 1) % n);
}

export function orderBlock(it: AptisReadOrder): Block {
  const rest = it.sentences.slice(1);
  const shown = derange(rest.length, it.id);
  // shown[k] = original index (in rest) of the sentence shown at k; answers[p] = shown index of rest[p].
  const answers = rest.map((_, p) => shown.indexOf(p));
  return { kind: 'order', id: it.id, level: it.level, title: it.title, first: it.sentences[0] ?? '', options: shown.map((i) => rest[i]!), answers, explain_es: it.explain_es };
}

export function grammarBlocks(items: AptisBank['grammar'], per = 5): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < items.length; i += per) {
    const chunk = items.slice(i, i + per);
    out.push({
      kind: 'mcq',
      id: `grammar-${chunk[0]!.id}`,
      title: 'Choose the word or phrase that best completes the sentence.',
      questions: chunk.map((g) => ({ q: g.sentence.replace(/___/g, '______'), options: g.options, answer: g.answer, explain_es: g.explain_es })),
    });
  }
  return out;
}

export function vocabBlock(v: AptisBank['vocab'][number]): Block {
  return {
    kind: 'match',
    id: v.id,
    level: v.level,
    title: { synonym: 'Word meaning', definition: 'Definitions', usage: 'Sentence completion', collocation: 'Word combinations' }[v.type],
    instructions: v.instruction,
    rows: v.prompts.map((p, i) => ({ label: p.replace(/___/g, '______'), options: v.options, answer: v.answers[i] ?? 0, explain_es: v.explain_es[i] ?? '' })),
  };
}

export function sentencesBlock(it: AptisBank['reading-sentences'][number]): Block {
  const body = it.sentences.map((s, i) => s.text.replace('___', `{${i + 1}}`)).join(' ');
  return {
    kind: 'cloze',
    id: it.id,
    level: it.level,
    title: it.title,
    text: `${it.greeting}\n${body}\n${it.signoff}`,
    gaps: it.sentences.map((s) => ({ options: s.options, answer: s.answer, explain_es: s.explain_es })),
  };
}

export function opinionsBlock(it: AptisBank['reading-opinions'][number]): Block {
  const names = it.people.map((p) => p.name);
  return {
    kind: 'match',
    id: it.id,
    level: it.level,
    title: it.topic,
    instructions: `${it.question} Read the four opinions. Who…?`,
    sources: it.people.map((p, i) => ({ label: String.fromCharCode(65 + i), title: p.name, text: p.text })),
    rows: it.statements.map((s) => ({ label: s.text, options: names, answer: s.answer, explain_es: s.explain_es })),
  };
}

export function longBlock(it: AptisBank['reading-long'][number]): Block {
  return {
    kind: 'match',
    id: it.id,
    level: it.level,
    title: it.title,
    instructions: 'Read the text and choose the best heading for each paragraph. There is one heading you do not need.',
    sources: it.paragraphs.map((p, i) => ({ label: String(i + 1), title: `Paragraph ${i + 1}`, text: p })),
    rows: it.paragraphs.map((_, i) => ({ label: `Paragraph ${i + 1}`, options: it.headings, answer: it.answers[i] ?? 0, explain_es: it.explain_es[i] ?? '' })),
  };
}

export function infoBlock(it: AptisBank['listening-info'][number]): Block {
  return { kind: 'mcq', id: it.id, level: it.level, audio: { context: it.context, lines: it.lines }, questions: [{ q: it.q, options: it.options, answer: it.answer, explain_es: it.explain_es }] };
}

export function speakersBlock(it: AptisBank['listening-speakers'][number]): Block {
  const lines: ListeningLine[] = it.speakers.flatMap((s, i) => [
    { speaker: '', voice: 'female' as const, text: `Speaker ${NUM[i] ?? i + 1}.` },
    { speaker: s.name, voice: s.voice, text: s.text },
  ]);
  return {
    kind: 'match',
    id: it.id,
    level: it.level,
    title: it.topic,
    instructions: `${it.question} Match each speaker with an option. Two options are not used.`,
    audio: { context: `Four people talk about ${it.topic.charAt(0).toLowerCase()}${it.topic.slice(1)}.`, lines },
    rows: it.speakers.map((_, i) => ({ label: `Speaker ${i + 1}`, options: it.options, answer: it.answers[i] ?? 0, explain_es: it.explain_es[i] ?? '' })),
  };
}

export function opinionsListenBlock(it: AptisBank['listening-opinions'][number]): Block {
  return {
    kind: 'match',
    id: it.id,
    level: it.level,
    title: it.topic,
    instructions: 'Who expresses which opinion? The man, the woman, or both?',
    audio: { context: it.context, lines: it.lines },
    rows: it.statements.map((s) => ({ label: s.text, options: ['The man', 'The woman', 'Both'], answer: s.answer, explain_es: s.explain_es })),
  };
}

export function monologueBlock(it: AptisBank['listening-monologues'][number]): Block {
  return { kind: 'mcq', id: it.id, level: it.level, audio: { context: it.context, lines: it.lines }, questions: it.questions };
}

/** Blocks of an objective part from a slice of its bank. */
export function partBlocks(part: AptisPartId, bank: Partial<AptisBank>, from: number, count: number): Block[] {
  const take = <T,>(xs: T[] | undefined) => (xs ?? []).slice(from, from + count);
  switch (part) {
    case 'core-grammar':
      return grammarBlocks(take(bank.grammar), count);
    case 'core-vocab':
      return take(bank.vocab).map(vocabBlock);
    case 'reading-1':
      return take(bank['reading-sentences']).map(sentencesBlock);
    case 'reading-2':
      return take(bank['reading-order']).map(orderBlock);
    case 'reading-3':
      return take(bank['reading-opinions']).map(opinionsBlock);
    case 'reading-4':
      return take(bank['reading-long']).map(longBlock);
    case 'listening-1':
      return take(bank['listening-info']).map(infoBlock);
    case 'listening-2':
      return take(bank['listening-speakers']).map(speakersBlock);
    case 'listening-3':
      return take(bank['listening-opinions']).map(opinionsListenBlock);
    case 'listening-4':
      return take(bank['listening-monologues']).map(monologueBlock);
    default:
      return [];
  }
}

/** Items in the bank for an objective part. */
export function bankSize(part: AptisPartId, bank: Partial<AptisBank>): number {
  const m: Partial<Record<AptisPartId, unknown[] | undefined>> = {
    'core-grammar': bank.grammar,
    'core-vocab': bank.vocab,
    'reading-1': bank['reading-sentences'],
    'reading-2': bank['reading-order'],
    'reading-3': bank['reading-opinions'],
    'reading-4': bank['reading-long'],
    'listening-1': bank['listening-info'],
    'listening-2': bank['listening-speakers'],
    'listening-3': bank['listening-opinions'],
    'listening-4': bank['listening-monologues'],
  };
  return m[part]?.length ?? 0;
}

export interface Section {
  /** Part label shown in the runner ("Part 2 · Text cohesion"). */
  label: string;
  blocks: Block[];
}

/** The objective sections of a mock, part by part. */
export function mockSections(m: AptisMock) {
  return {
    core: [
      { label: 'Grammar', blocks: grammarBlocks(m.grammar, 5) },
      { label: 'Vocabulary', blocks: m.vocab.map(vocabBlock) },
    ] as Section[],
    reading: [
      { label: 'Part 1 · Sentence comprehension', blocks: m.r1.map(sentencesBlock) },
      { label: 'Part 2 · Text cohesion', blocks: m.r2.map(orderBlock) },
      { label: 'Part 3 · Opinion matching', blocks: m.r3.map(opinionsBlock) },
      { label: 'Part 4 · Long text comprehension', blocks: m.r4.map(longBlock) },
    ] as Section[],
    listening: [
      { label: 'Part 1 · Information recognition', blocks: m.l1.map(infoBlock) },
      { label: 'Part 2 · Information matching', blocks: m.l2.map(speakersBlock) },
      { label: 'Part 3 · Opinion matching', blocks: m.l3.map(opinionsListenBlock) },
      { label: 'Part 4 · Monologue comprehension', blocks: m.l4.map(monologueBlock) },
    ] as Section[],
  };
}
