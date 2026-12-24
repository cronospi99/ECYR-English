/** The gap-fill and meaning quizzes. Pure (no UI), so the test can generate thousands of them. */
import type { IdiomCategory, LibQuestion, LinkingCategory } from '@/content/library';
import { clash, distinct } from './confusable';
import { blank, findPhrase } from './phrase';

export interface QuizWord {
  w: string;
  es: string;
  ex: string;
  note?: string;
}

export function shuffle<T>(a: T[]) {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Gives an option the casing of the blank it fills, so the capital letter doesn't give the answer away. */
export const recase = (option: string, atStart: boolean) => (atStart ? cap(option) : /^I\b/.test(option) ? option : option.charAt(0).toLowerCase() + option.slice(1));

const chunks = (w: string) => w.split(/…|\.\.\./).filter((x) => x.trim()).length;

/**
 * Gap-fill questions from example sentences: the word is blanked; options come from `others`
 * (and from the group itself unless the group's words would also be right).
 */
export function gapQuiz(group: QuizWord[], others: QuizWord[], n = 10, { fromGroup = true, anyCase = false } = {}): LibQuestion[] {
  const pool = shuffle(group)
    .map((x) => ({ x, spans: findPhrase(x.ex, x.w) }))
    .filter((p) => p.spans)
    .slice(0, n);
  return pool.map(({ x, spans }) => {
    const candidates = [...new Set(shuffle(fromGroup ? [...group, ...others] : others).map((y) => y.w))];
    // "not only… but also…" is only confused with other two-part connectors.
    candidates.sort((a, b) => Number(chunks(b) === chunks(x.w)) - Number(chunks(a) === chunks(x.w)));
    const fit = (w: string) => (anyCase ? recase(w, spans![0]![0] === 0) : w);
    const right = fit(x.w);
    const options = shuffle([right, ...distinct(x.w, candidates).map(fit)]);
    return { type: 'mc' as const, q: blank(x.ex, spans!), options, answer: options.indexOf(right), explain_es: `${x.w} = ${x.es}${x.note ? `. ${x.note}` : ''}` };
  });
}

/** Functions whose connectors can often replace each other: never offered as wrong answers. */
const FAMILIES = [
  ['contrast', 'concession', 'compare'],
  ['result', 'conclusion', 'reason', 'purpose', 'wrapup'],
  ['sequence', 'time', 'storytelling'],
  ['example', 'emphasis', 'clarification', 'restatement', 'generalising'],
  ['addition', 'correlative'],
  ['condition', 'exception'],
  ['opinion', 'hedging', 'agreement', 'sources'],
  ['topic', 'markers', 'letters'],
];
const family = (id: string) => FAMILIES.find((f) => f.includes(id)) ?? [id];

/** "Which connector fits?" for words of category `id`: wrong answers come from unrelated functions. */
export function linkingQuiz(data: LinkingCategory[], id: string, words: QuizWord[], n: number): LibQuestion[] {
  const related = family(id);
  const mine = data.filter((c) => related.includes(c.id)).flatMap((c) => c.items);
  const distractors = data
    .filter((c) => !related.includes(c.id))
    .flatMap((c) => c.items)
    .filter((x) => !mine.some((m) => m.w.toLowerCase() === x.w.toLowerCase()));
  return gapQuiz(words, distractors, n, { fromGroup: false, anyCase: true });
}

type Idiom = IdiomCategory['items'][number];

/** Wrong answers for an idiom question: other meanings, none close to the answer or to each other. */
function otherIdioms(x: Idiom, all: Idiom[]) {
  const pool = shuffle(all).filter((y) => y.es !== x.es && y.def !== x.def);
  return distinct(x.w, pool.map((y) => y.w)).map((w) => pool.find((y) => y.w === w)!);
}

/** "What does it mean?" and "Which idiom means…?", half each. */
export function meaningQuiz(items: Idiom[], all: Idiom[], n = 8): LibQuestion[] {
  return shuffle(items)
    .slice(0, n)
    .map((x, i) => {
      const toDef = i % 2 === 0;
      const value = (y: Idiom) => (toDef ? y.def : y.w);
      const options = shuffle([x, ...otherIdioms(x, all)].map(value));
      return {
        type: 'mc' as const,
        q: toDef ? `What does “${x.w}” mean?` : `Which idiom means “${x.def}”?`,
        options,
        answer: options.indexOf(value(x)),
        explain_es: `${x.w} = ${x.es}`,
      };
    });
}

export function exampleQuiz(items: Idiom[], all: Idiom[], n = 8): LibQuestion[] {
  return shuffle(items)
    .map((x) => ({ x, spans: findPhrase(x.ex, x.w, true) }))
    .filter((p) => p.spans)
    .slice(0, n)
    .map(({ x, spans }) => {
      const options = shuffle([x, ...otherIdioms(x, all)].map((y) => y.w));
      return { type: 'mc' as const, q: `${blank(x.ex, spans!)} (${x.es})`, options, answer: options.indexOf(x.w), explain_es: x.ex };
    });
}

export { clash };
