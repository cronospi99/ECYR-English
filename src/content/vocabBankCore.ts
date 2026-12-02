/**
 * Vocabulary Bank core: types, stable keys and the ref resolver.
 *
 * Pure (no `@/` aliases, no Vite): the app (`vocabBank.ts`) and `scripts/audit-vocab-bank.mjs`
 * (Node >= 22.18 imports this .ts directly) share it, so the audit counts exactly what the player shows.
 * Plan: docs/plan-vocabulary-bank.md (sections 5 and 7).
 */

export type Cefr = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type Activity = 'cards' | 'listen' | 'match' | 'gap' | 'speak' | 'quiz' | 'sort' | 'forms';
export type Pos = 'n' | 'v' | 'adj' | 'adv' | 'prep' | 'phr';

export const BANK_LEVELS: Cefr[] = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const ACTIVITIES: Activity[] = ['cards', 'listen', 'match', 'gap', 'speak', 'quiz', 'sort', 'forms'];
export const VERB_FILES = ['verb-lab', 'verb-lab-extra', 'academic-verbs'] as const;
export type VerbFile = (typeof VERB_FILES)[number];

/** 'Pre-A1' <-> 'prea1' (route segment and file name), 'B1' <-> 'b1'. */
export const levelSlug = (c: Cefr) => c.toLowerCase().replace('-', '');
export const cefrFromSlug = (s: string): Cefr | undefined => BANK_LEVELS.find((c) => levelSlug(c) === s.toLowerCase());

/** A string or a list of strings: refs may name several categories at once. */
type OneOrMany = string | string[];

export type Ref =
  | { source: 'adjectives'; category: OneOrMany; level: Cefr; limit?: number; offset?: number }
  | { source: 'adverbs'; type: OneOrMany; level: Cefr; limit?: number; offset?: number }
  | { source: 'linking'; category: OneOrMany; level: Cefr; limit?: number; offset?: number }
  | { source: 'phrasal'; level: Cefr; particle?: string; family?: OneOrMany; limit?: number; offset?: number }
  | { source: 'verbs'; file: VerbFile; keys: string[] }
  | { source: 'fastmatch'; pack: string; keys: string[] }
  | { source: 'places'; types: string[] }
  | { source: 'visual'; level: Cefr; topic: string; keys?: string[] };

export interface BankWord {
  /** 'a1-vb-25:football' */
  id: string;
  w: string;
  es: string;
  pos: Pos;
  emoji?: string;
  /** Key of the drawing in vocabArt (defaults to `w`). */
  art?: string;
  ex: string;
  exEs?: string;
  level: Cefr;
  tags?: string[];
}

export interface BankExample {
  key: string;
  /** Optional when only `es` is given. */
  ex?: string;
  exEs?: string;
  /** Spanish for the word itself: required for Taxi places (the source has none), overrides otherwise. */
  es?: string;
}

export interface BankLesson {
  id: string;
  order: number;
  cefr: Cefr;
  title: { en: string; es: string };
  theme: string;
  unit: { level: Cefr; n: number; section?: 'vocab' };
  refs: Ref[];
  words?: BankWord[];
  examples?: BankExample[];
  activities: Activity[];
  size: number;
  roundSize?: number;
  tip_es?: string;
}

export interface BankFile {
  level: Cefr;
  version: 1;
  lessons: BankLesson[];
}

/** A word as the player and the audit see it, whatever its source. */
export interface WordItem {
  key: string;
  source: string;
  w: string;
  es: string;
  pos: Pos;
  ex?: string;
  exEs?: string;
  emoji?: string;
  /** Word handed to vocabArt() / VocabPic. */
  art?: string;
  /** vocabArt scope (pack/topic: verbs, jobs, feelings...). */
  scope?: string;
  /** Ready-made image path (visual topics). */
  img?: string;
  level?: Cefr;
  group?: string;
  groupLabel?: string;
  forms?: { past: string; part: string };
  /** Irregular past/participle of the head verb of a phrasal verb (only used to find it in sentences). */
  headForms?: string[];
  /** Other words in the lesson with the same spelling but another meaning (never in the same match round or as distractors). */
  twin?: boolean;
  /** Taxi: what a passenger says to ask for this place. */
  clues?: string[];
  /** True for words written in the lesson (`words`). */
  isNew?: boolean;
}

// ------------------------------------------------------------------ raw data --

export interface RawSources {
  adjectives?: { categories: { id: string; en: string; items: { w: string; es: string; emoji?: string; ex?: string; level: string }[] }[] };
  adverbs?: { types: { id: string; en: string; items: { w: string; es: string; ex?: string; level: string }[] }[] };
  linking?: { categories: { id: string; en: string; items: { w: string; es: string; ex?: string; level: string }[] }[] };
  phrasal?: { pv: string; def: string; ex?: string; emoji?: string; family: string; level: string; es: string }[];
  phrasalExamples?: Record<string, string[]>;
  verbLab?: { verbs: VerbRow[] };
  verbExamples?: Record<string, { base?: string; past?: string; part?: string }>;
  verbExtra?: { verbs: VerbRow[]; examples?: Record<string, { base?: string; past?: string; part?: string }> };
  academic?: (VerbRow & { ex?: { base?: string; past?: string; part?: string } })[];
  fastmatch?: { id: string; name: string; items: { w: string; emoji: string; es: string }[] }[];
  places?: { types: { type: string; lemma: string; emoji: string; clues: string[]; places: string[] }[] };
  /** Visual topics of every level, keyed by topic id (the level is read from the topic). */
  visual?: { id: string; level: string; items: { id: string; en: string; es: string; ex?: string; img?: string; emoji?: string }[] }[];
}
interface VerbRow {
  en: string;
  past: string;
  part: string;
  es: string;
  emoji?: string;
}

/** Which raw inputs a ref needs. */
export function rawNeeds(source: Ref['source']): (keyof RawSources)[] {
  switch (source) {
    case 'adjectives': return ['adjectives'];
    case 'adverbs': return ['adverbs'];
    case 'linking': return ['linking'];
    case 'phrasal': return ['phrasal', 'phrasalExamples', 'verbLab', 'verbExtra'];
    case 'verbs': return ['verbLab', 'verbExamples', 'verbExtra', 'academic'];
    case 'fastmatch': return ['fastmatch'];
    case 'places': return ['places'];
    case 'visual': return ['visual'];
  }
}

// -------------------------------------------------------------------- keys --

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const sameLevel = (a: string | undefined, b: Cefr) => !!a && norm(a).replace('-', '') === norm(b).replace('-', '');
const many = (v: OneOrMany | undefined): string[] | undefined => (v === undefined ? undefined : Array.isArray(v) ? v : [v]);

/** Adds `#2`, `#3`... to repeated keys so every item has a unique, stable key (file order). */
function unique(items: WordItem[]): WordItem[] {
  const seen = new Map<string, number>();
  for (const it of items) {
    const n = (seen.get(it.key) ?? 0) + 1;
    seen.set(it.key, n);
    if (n > 1) it.key = `${it.key}#${n}`;
  }
  return items;
}

const FM_POS: Record<string, Pos> = { verbs: 'v', adjectives: 'adj', feelings: 'adj' };

/** Every item of one source, in file order, with its stable key (`<source>:<group>:<lemma>`). */
export function sourceItems(source: Ref['source'], raw: RawSources): WordItem[] {
  switch (source) {
    case 'adjectives':
      return unique(
        (raw.adjectives?.categories ?? []).flatMap((c) =>
          c.items.map((i): WordItem => ({
            key: `adjectives:${c.id}:${norm(i.w)}`, source, w: i.w, es: i.es, pos: 'adj', ex: i.ex, emoji: i.emoji,
            art: i.w, scope: 'adjectives', level: i.level as Cefr, group: c.id, groupLabel: c.en,
          })),
        ),
      );
    case 'adverbs':
      return unique(
        (raw.adverbs?.types ?? []).flatMap((t) =>
          t.items.map((i): WordItem => ({
            key: `adverbs:${t.id}:${norm(i.w)}`, source, w: i.w, es: i.es, pos: 'adv', ex: i.ex,
            level: i.level as Cefr, group: t.id, groupLabel: t.en,
          })),
        ),
      );
    case 'linking':
      return unique(
        (raw.linking?.categories ?? []).flatMap((c) =>
          c.items.map((i): WordItem => ({
            key: `linking:${c.id}:${norm(i.w)}`, source, w: i.w, es: i.es, pos: 'phr', ex: i.ex,
            level: i.level as Cefr, group: c.id, groupLabel: c.en,
          })),
        ),
      );
    case 'phrasal': {
      const heads = new Map<string, string[]>();
      for (const v of [...(raw.verbLab?.verbs ?? []), ...(raw.verbExtra?.verbs ?? [])]) heads.set(norm(v.en), [v.past, v.part]);
      return unique(
        (raw.phrasal ?? []).map((p): WordItem => ({
          headForms: heads.get(norm(p.pv).split(' ')[0]!),
          key: `phrasal:${norm(p.family)}:${norm(p.pv)}`, source, w: p.pv, es: p.es, pos: 'v', emoji: p.emoji,
          ex: p.ex ?? raw.phrasalExamples?.[`${p.pv}|${p.def}`]?.[0], level: p.level as Cefr, group: norm(p.family), groupLabel: p.family,
        })),
      );
    }
    case 'verbs': {
      const row = (file: VerbFile, v: VerbRow, ex?: { base?: string; past?: string; part?: string }): WordItem => ({
        key: `verbs:${file}:${norm(v.en)}`, source, w: v.en, es: v.es, pos: 'v', emoji: v.emoji, art: v.en, scope: 'verbs',
        ex: ex?.base, forms: { past: v.past, part: v.part }, group: file,
      });
      return unique([
        ...(raw.verbLab?.verbs ?? []).map((v) => row('verb-lab', v, raw.verbExamples?.[v.en])),
        ...(raw.verbExtra?.verbs ?? []).map((v) => row('verb-lab-extra', v, raw.verbExtra?.examples?.[v.en] ?? raw.verbExamples?.[v.en])),
        ...(raw.academic ?? []).map((v) => row('academic-verbs', v, v.ex)),
      ]);
    }
    case 'fastmatch':
      return unique(
        (raw.fastmatch ?? []).flatMap((p) =>
          p.items.map((i): WordItem => ({
            key: `fastmatch:${p.id}:${norm(i.w)}`, source, w: i.w, es: i.es, pos: FM_POS[p.id] ?? 'n', emoji: i.emoji,
            art: i.w, scope: p.id, group: p.id, groupLabel: p.name,
          })),
        ),
      );
    case 'places':
      return unique(
        (raw.places?.types ?? []).map((t): WordItem => ({
          key: `places:taxi:${norm(t.lemma)}`, source, w: t.type, es: '', pos: 'n', emoji: t.emoji, art: t.lemma, scope: 'places',
          ex: t.clues[0], clues: t.clues, group: 'taxi', groupLabel: 'Taxi Rush',
        })),
      );
    case 'visual':
      return unique(
        (raw.visual ?? []).flatMap((t) =>
          t.items.map((i): WordItem => ({
            key: `visual:${t.id}:${norm(i.en)}`, source, w: i.en, es: i.es, pos: 'n', ex: i.ex, emoji: i.emoji, img: i.img,
            level: t.level as Cefr, group: t.id, groupLabel: t.id,
          })),
        ),
      );
  }
}

// ---------------------------------------------------------------- resolving --

function slice<T>(list: T[], limit?: number, offset?: number) {
  return list.slice(offset ?? 0, limit === undefined ? undefined : (offset ?? 0) + limit);
}

/** The items a ref names. `items` is `sourceItems(ref.source, raw)`. Unknown keys come back in `unknown`. */
export function resolveRef(ref: Ref, items: WordItem[]): { items: WordItem[]; unknown: string[] } {
  const unknown: string[] = [];
  const byTail = (list: WordItem[], keys: string[], prefix: string) =>
    keys.flatMap((k) => {
      const hit = list.find((i) => i.key === k) ?? list.find((i) => i.key === `${prefix}${norm(k)}`);
      if (!hit) unknown.push(k);
      return hit ? [hit] : [];
    });
  switch (ref.source) {
    case 'adjectives':
    case 'adverbs':
    case 'linking': {
      const groups = many('category' in ref ? ref.category : ref.type)!;
      const out = items.filter((i) => groups.includes(i.group!) && sameLevel(i.level, ref.level));
      if (!out.length) unknown.push(`${groups.join('+')}@${ref.level}`);
      return { items: slice(out, ref.limit, ref.offset), unknown };
    }
    case 'phrasal': {
      const fam = many(ref.family)?.map(norm);
      const particle = ref.particle ? norm(ref.particle) : undefined;
      const out = items.filter(
        (i) => sameLevel(i.level, ref.level) && (!fam || fam.includes(i.group!)) && (!particle || i.w.toLowerCase().split(' ').includes(particle)),
      );
      if (!out.length) unknown.push(`phrasal@${ref.level}`);
      return { items: slice(out, ref.limit, ref.offset), unknown };
    }
    case 'verbs':
      return { items: byTail(items.filter((i) => i.group === ref.file), ref.keys, `verbs:${ref.file}:`), unknown };
    case 'fastmatch':
      return { items: byTail(items.filter((i) => i.group === ref.pack), ref.keys, `fastmatch:${ref.pack}:`), unknown };
    case 'places':
      return {
        items: ref.types.flatMap((t) => {
          const lemma = norm(t.replace(/^(an?|the)\s+/i, ''));
          const hit = items.find((i) => i.key === `places:taxi:${lemma}`);
          if (!hit) unknown.push(t);
          return hit ? [hit] : [];
        }),
        unknown,
      };
    case 'visual': {
      const list = items.filter((i) => i.group === ref.topic && sameLevel(i.level, ref.level));
      if (!list.length) unknown.push(`visual:${ref.topic}@${ref.level}`);
      return { items: ref.keys ? byTail(list, ref.keys, `visual:${ref.topic}:`) : list, unknown };
    }
  }
}

/** Same lemma and same meaning (phrasal verbs with another sense, e.g. make up / make up#2, are different). */
export function sameMeaning(a: WordItem, b: WordItem): boolean {
  if (a.key === b.key) return true;
  if (norm(a.w) === norm(b.w) && norm(a.es) === norm(b.es)) return true;
  return a.source !== 'phrasal' && b.source !== 'phrasal' && norm(a.w) === norm(b.w) && a.pos === b.pos;
}

/** A lesson's own words as items (key = the word id). */
export function newWordItem(w: BankWord): WordItem {
  return { key: w.id, source: 'new', w: w.w, es: w.es, pos: w.pos, ex: w.ex, exEs: w.exEs, emoji: w.emoji, art: w.art ?? w.w, level: w.level, isNew: true };
}

/**
 * A lesson's words: its refs (in order) then its own words, without repeats.
 * `itemsOf(source)` gives the source's items (cached by the caller). Examples from `lesson.examples` fill gaps
 * and override nothing that the source already has.
 */
export function resolveLesson(lesson: BankLesson, itemsOf: (s: Ref['source']) => WordItem[]): { words: WordItem[]; unknown: string[] } {
  const seen = new Set<string>();
  const words: WordItem[] = [];
  const unknown: string[] = [];
  const push = (it: WordItem) => {
    if (seen.has(it.key)) return;
    // Same word with the same meaning from two sources: teach it once.
    if (words.some((x) => sameMeaning(x, it))) return;
    seen.add(it.key);
    words.push(it);
  };
  for (const ref of lesson.refs) {
    const r = resolveRef(ref, itemsOf(ref.source));
    unknown.push(...r.unknown);
    r.items.forEach((i) => push({ ...i }));
  }
  (lesson.words ?? []).forEach((w) => push(newWordItem(w)));
  // Same spelling, different meaning (make up / make up#2): flag both so the player keeps them apart.
  for (const a of words) if (words.some((b) => b !== a && norm(b.w) === norm(a.w))) a.twin = true;
  const extra = new Map((lesson.examples ?? []).map((e) => [e.key, e]));
  for (const w of words) {
    const e = extra.get(w.key);
    if (!e) continue;
    if (e.es && (!w.es || w.source === 'places')) w.es = e.es;
    if (e.ex && (!w.ex || w.source === 'places')) {
      w.ex = e.ex;
      w.exEs = e.exEs;
    } else if (e.exEs && !w.exEs) w.exEs = e.exEs;
  }
  return { words, unknown };
}

/** Irregular past / participle forms to accept for the head verb of a word (phrasal verbs, verbs). */
export const formsOf = (it: WordItem): string[] => it.headForms ?? (it.forms ? [it.forms.past, it.forms.part] : []);
/** `findInSentence` for an item: uses its irregular forms. */
export const findWordIn = (ex: string, it: WordItem) => findInSentence(ex, it.w, formsOf(it));

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cleanPart = (w: string) => w.replace(/\s*\(.*?\)\s*/g, ' ').replace(/^(an?|the|to)\s+/i, '').trim();

/** One token as a regex source: inflected endings, y -> ies, and the irregular forms for the head verb. */
function tokenRe(t: string, head: boolean, forms: string[]): string {
  const alt: string[] = [];
  if (t.length >= 5 && /y$/i.test(t)) alt.push(`${escRe(t.slice(0, -1))}(?:y|ie|i)\\p{L}*`);
  else if (t.length >= 5) alt.push(`${escRe(t.slice(0, t.length - (/[ed]$/i.test(t) ? 2 : 1)))}\\p{L}*`);
  else if (t.length === 4) alt.push(`${escRe(/y$/i.test(t) ? t.slice(0, 3) : t.slice(0, 3))}\\p{L}*`);
  else if (/y$/i.test(t) && t.length === 3) alt.push(`${escRe(t.slice(0, 2))}(?:y|ie|i)\\p{L}*`);
  else alt.push(`${escRe(t)}\\p{L}*`);
  if (/ie$/i.test(t)) alt.push(`${escRe(t.slice(0, -2))}y\\p{L}*`);
  if (head) for (const f of forms) for (const x of f.split('/')) if (x.trim()) alt.push(escRe(x.trim()));
  return `(?:${alt.join('|')})`;
}

function matchPart(ex: string, part: string, forms: string[]): string | undefined {
  const direct = new RegExp(`(?<![\\p{L}'])${escRe(part)}(?![\\p{L}])`, 'iu').exec(ex);
  if (direct) return direct[0];
  const tokens = part.split(/\s+/).filter(Boolean);
  const re = tokens.map((t, k) => (k === 0 ? tokenRe(t, true, forms) : `\\p{L}*${escRe(t)}`)).join('(?:\\s+\\p{L}+){0,2}?\\s+');
  return new RegExp(`(?<![\\p{L}'])${re}(?![\\p{L}])`, 'iu').exec(ex)?.[0];
}

/**
 * Does `ex` contain the word, an inflected form or an irregular form of its head verb (`forms`)?
 * Handles "a / b" variants and discontinuous words written with "…" (all parts must appear).
 * Returns the matched text of the first part, or undefined.
 */
export function findInSentence(ex: string, w: string, forms: string[] = []): string | undefined {
  for (const alt of w.split('/')) {
    const parts = alt.split(/…|\.\.\./).map(cleanPart).filter(Boolean);
    if (!parts.length) continue;
    let first: string | undefined;
    let ok = true;
    for (const [k, p] of parts.entries()) {
      const m = matchPart(ex, p, k === 0 ? forms : []);
      if (!m) { ok = false; break; }
      if (k === 0) first = m;
    }
    if (ok) return first;
  }
  return undefined;
}

/** Lemma used to spot the same word taught from two sources (clean/adjective vs fast match...). */
// UK/US verb spellings (emphasise/emphasize, analyse/analyze) count as one lemma, so they never repeat in a lesson or level.
const spellingKey = (w: string) => w.replace(/is(e|es|ed|ing)$/, 'iz$1').replace(/ys(e|es|ed|ing)$/, 'yz$1');
export const lemmaOf = (it: WordItem) => {
  const w = norm(it.w).replace(/^to /, '');
  return `${it.pos === 'v' ? 'v' : it.pos === 'adj' ? 'a' : 'o'}:${it.pos === 'v' ? spellingKey(w) : w}`;
};

/**
 * All lessons of one level file, in `order`: a word (same lemma, same meaning) that an earlier lesson of the
 * level already teaches is dropped from the later one. `words.length` is the effective size.
 */
export function resolveLevel(lessons: BankLesson[], itemsOf: (s: Ref['source']) => WordItem[]): Map<string, { words: WordItem[]; dropped: WordItem[]; unknown: string[] }> {
  const out = new Map<string, { words: WordItem[]; dropped: WordItem[]; unknown: string[] }>();
  const seen: WordItem[] = [];
  for (const l of [...lessons].sort((a, b) => a.order - b.order)) {
    const r = resolveLesson(l, itemsOf);
    const words: WordItem[] = [];
    const dropped: WordItem[] = [];
    for (const w of r.words) (seen.some((x) => sameMeaning(x, w)) ? dropped : words).push(w);
    seen.push(...words);
    out.set(l.id, { words, dropped, unknown: r.unknown });
  }
  return out;
}
