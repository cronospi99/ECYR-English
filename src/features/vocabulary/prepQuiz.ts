/** Preposition exercises: the gap is built so that only one option is right. */
import type { LibQuestion, PrepositionType } from '@/content/library';
import { clash } from './confusable';
import { blank, extraPrep, gapSpan, prepOf, type Span } from './phrase';
import { fold, recase, shuffle } from './shared';

export type PrepItem = PrepositionType['items'][number];

/** Words that can be equally right in the same gap (or that one drawing shows): never offered together. */
const SIMILAR = [
  ['under', 'underneath', 'beneath', 'below'],
  ['above', 'over'],
  ['on', 'upon', 'on top of', 'onto'],
  ['in', 'inside', 'within', 'into'],
  ['next to', 'by', 'beside', 'near', 'close to'],
  ['among', 'amongst', 'amid', 'in the middle of'],
  ['out of', 'outside', 'off', 'from', 'away from'],
  ['to', 'towards', 'toward'],
  ['around', 'round', 'past'],
  ['through', 'across', 'via'],
  ['until', 'till', 'up to', 'by'],
  ['before', 'prior to', 'ahead of'],
  ['during', 'over', 'throughout', 'in'],
  ['after', 'past', 'behind'],
  ['since', 'from'],
  ['on', 'about'],
  ['made of', 'made from', 'made out of'],
  ['because of', 'due to', 'owing to', 'on account of', 'as a result of', 'through', 'thanks to'],
  ['despite', 'in spite of', 'notwithstanding', 'regardless of', 'irrespective of'],
  ['besides', 'in addition to', 'as well as', 'apart from', 'aside from', 'except', 'except for', 'with the exception of', 'other than', 'but'],
  ['in view of', 'in the light of', 'given', 'considering'],
  ['with regard to', 'in relation to', 'regarding', 'concerning', 'respecting', 'as for', 'about', 'with respect to', 'in terms of'],
  ['like', 'as', 'such as', 'similar to'],
  ['unlike', 'in contrast to', 'as opposed to', 'contrary to', 'instead of', 'rather than'],
  ['with', 'by', 'using', 'by means of', 'via', 'through'],
  ['according to', 'in line with', 'in accordance with'],
  ['for', 'on behalf of', 'in favour of'],
  ['by accident', 'by mistake', 'by chance'],
  ['at times', 'from time to time'],
  ['at the moment', 'at present'],
  ['at risk', 'in danger'],
  ['in general', 'on the whole', 'by and large'],
  ['to whom', 'with whom', 'of whom'],
];
export const similar = (a: string, b: string) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x === y || SIMILAR.some((g) => g.includes(x) && g.includes(y));
};

/** The Spanish meanings of an item ("en, dentro de (espacio)" → en | dentro de). */
const meanings = (es: string) => fold(es.replace(/\([^)]*\)/g, '')).split(/[,/;]| o /).map((x) => x.trim()).filter(Boolean);
export const sameMeaning = (a: PrepItem, b: PrepItem) => meanings(a.es).some((m) => meanings(b.es).includes(m));

const SIMPLE = ['in', 'on', 'at', 'of', 'for', 'to', 'with', 'about', 'from', 'by', 'into'];
/** Head words that take more than one preposition: none of these may be offered as wrong. */
const ALSO: Record<string, string[]> = {
  angry: ['with', 'at', 'about'], annoyed: ['with', 'at', 'about', 'by'], upset: ['with', 'at', 'about', 'by'], agree: ['with', 'on', 'to', 'about'], disagree: ['with', 'on', 'about'],
  think: ['of', 'about'], dream: ['of', 'about'], hear: ['of', 'about', 'from'], know: ['of', 'about'], talk: ['to', 'with', 'about', 'of'], speak: ['to', 'with', 'about', 'of'],
  worried: ['about', 'by'], surprised: ['at', 'by'], shocked: ['at', 'by'], pleased: ['with', 'about', 'by', 'for'], happy: ['with', 'about', 'for'], sorry: ['for', 'about'],
  tired: ['of', 'from'], good: ['at', 'for', 'with', 'to'], bad: ['at', 'for', 'with', 'to'], excited: ['about', 'by', 'at'], disappointed: ['with', 'in', 'by', 'at', 'about'],
  essential: ['to', 'for'], concerned: ['about', 'with', 'by', 'for'], die: ['of', 'from', 'for'], suffer: ['from', 'with'], result: ['in', 'from'], look: ['at', 'for', 'after', 'into'],
  succeed: ['in', 'at'], learn: ['about', 'from', 'of'], write: ['to', 'about', 'for'], apply: ['for', 'to'], complain: ['about', 'of', 'to'], apologise: ['for', 'to'],
  arrive: ['at', 'in', 'from'], compare: ['with', 'to'], congratulate: ['on', 'for'], consist: ['of', 'in'], laugh: ['at', 'about'], shout: ['at', 'to'], throw: ['at', 'to'],
  argue: ['with', 'about', 'for'], care: ['about', 'for'], pay: ['for', 'by', 'in', 'with'], work: ['for', 'at', 'with', 'on', 'in'], wait: ['for', 'at', 'in'], belong: ['to', 'in'],
  familiar: ['with', 'to'], responsible: ['for', 'to'], connected: ['to', 'with'], different: ['from', 'to'], impressed: ['by', 'with'], grateful: ['to', 'for'],
  increase: ['in', 'of', 'on'], decrease: ['in', 'of'], rise: ['in', 'of'], fall: ['in', 'of'], knowledge: ['of', 'about'], experience: ['in', 'of', 'with'], interest: ['in', 'to'],
  relationship: ['with', 'between', 'to'], difference: ['between', 'in', 'to'], demand: ['for', 'from', 'on'], request: ['for', 'from'], invitation: ['to', 'from', 'for'], ticket: ['for', 'to'],
};
/** Fixed phrases where another preposition also works. */
const ALSO_FIXED: Record<string, string[]> = { 'at school': ['in'], 'on the bus': ['in'], 'in a queue': ['on'], 'on the phone': ['by'], 'in love': ['with'] };

const explain = (x: PrepItem) => `${x.w} = ${x.es}${x.note_es ? `. ${x.note_es}` : ''}`;

/** Four different options, none of them interchangeable; null when there are not enough. */
function choices(right: string, pool: string[], valid: string[], atStart: boolean) {
  const picked: string[] = [];
  for (const p of shuffle([...new Set(pool.map((x) => x.toLowerCase()))])) {
    // `clash`: the connector synonyms apply to the longer prepositions too (in view of / on the basis of).
    if (picked.length < 3 && !similar(p, right) && !valid.includes(p) && [right, ...picked].every((o) => !similar(o, p) && !clash(o, p))) picked.push(p);
  }
  if (picked.length < 3) return null;
  const answer = recase(right, atStart);
  const options = shuffle([answer, ...picked.map((p) => recase(p, atStart))]);
  return { options, answer: options.indexOf(answer) };
}

export function prepGapQuiz(all: PrepositionType[], type: PrepositionType, items: PrepItem[], n: number): LibQuestion[] {
  const out: LibQuestion[] = [];
  const dependents = all.flatMap((t) => t.items.filter((x) => x.head));
  for (const x of shuffle(items)) {
    if (out.length >= n) break;
    if (extraPrep(x)) continue; // enter, discuss…: nothing goes there (see needsQuiz).
    const head = x.head?.toLowerCase();
    let prep = prepOf(x);
    let spans: Span[] | null = gapSpan(x);
    let valid: string[] = [];
    let pool: string[];
    let hint = x.es;
    const first = x.w.split(' ')[0]!.toLowerCase();
    if (head) {
      // Every preposition this head word takes, anywhere in the data.
      valid = [...(ALSO[head] ?? []), ...dependents.filter((y) => y.head!.toLowerCase() === head).map((y) => prepOf(y).toLowerCase())];
      pool = SIMPLE;
      hint = `${x.head}: ${x.es}`;
    } else if (/fixed/.test(type.id) && x.w.includes(' ') && SIMPLE.concat('under', 'out').includes(first) && spans) {
      // "at home": only the first preposition is blanked.
      prep = first;
      spans = [[spans[0]![0], spans[0]![0] + first.length]];
      valid = ALSO_FIXED[x.w.toLowerCase()] ?? [];
      pool = [...SIMPLE, 'under'];
    } else pool = type.items.filter((y) => !extraPrep(y) && !sameMeaning(x, y)).map((y) => y.w);
    const c = spans && choices(prep, pool, valid, spans[0]![0] === 0);
    if (!spans || !c) continue;
    out.push({ type: 'mc', q: `${blank(x.ex, spans)} (${hint})`, ...c, explain_es: explain(x) });
  }
  return out;
}

export const NOTHING = '— (nothing)';

/** "Does it need a preposition?": verbs that take none (enter, discuss…), mixed with some that do. */
export function needsQuiz(all: PrepositionType[], items: PrepItem[], n: number): LibQuestion[] {
  const bare = shuffle(items.filter((x) => extraPrep(x))).slice(0, Math.ceil((n * 2) / 3));
  if (bare.length < 3) return [];
  const withPrep = shuffle(all.flatMap((t) => (t.id === 'verb' ? t.items : [])).filter((x) => x.head && !/somebody|something/.test(x.w))).slice(0, n - bare.length);
  const out: LibQuestion[] = [];
  for (const x of shuffle([...bare, ...withPrep])) {
    const extra = extraPrep(x);
    let q: string;
    if (extra) {
      const spans = gapSpan({ w: x.w, ex: x.ex });
      if (!spans) continue;
      const end = spans[0]![1];
      q = `${x.ex.slice(0, end)} ____${x.ex.slice(end)}`;
    } else {
      const spans = gapSpan(x);
      if (!spans) continue;
      q = blank(x.ex, spans);
    }
    const right = extra ? NOTHING : prepOf(x);
    const must = extra ?? NOTHING;
    const valid = extra ? [] : [...(ALSO[x.head!.toLowerCase()] ?? [])];
    const others = shuffle(SIMPLE.filter((p) => p !== right && p !== must && !valid.includes(p) && !similar(p, right))).slice(0, 2);
    const options = shuffle([right, must, ...others]);
    out.push({ type: 'mc', q, options, answer: options.indexOf(right), explain_es: extra ? `${x.right} (${x.w} = ${x.es}; sin preposición)` : explain(x) });
  }
  return out;
}
