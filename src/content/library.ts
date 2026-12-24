/**
 * Practice library: original graded readings and listening tracks, grammar
 * workshops and vocabulary banks, all written for ECYR English. Each bank may
 * be split over several generated files (library-readings-1.json, -2…), so
 * they are gathered with a glob: adding a file needs no code change.
 */
import type { CefrLevel } from './types';
import { forgetOnFail } from './forgetOnFail';

// --------------------------------------------------------------- questions --

/** Optional extras used by the exams (Checkpoints); every existing question stays valid. */
export interface LibQuestionExtra {
  /** Read & select: the sign / message / label the question is about. */
  notice?: { text: string; style?: 'sign' | 'message' | 'label' };
  /** vocabArt key shown above the question ("scope:key" disambiguates). */
  image?: string;
  /** mc: vocabArt keys, one per option (`options` stays the text answer). */
  optionImages?: string[];
  /** Listening: index of the clip this question belongs to (default 0). */
  clip?: number;
}

export type LibQuestion = (
  | { type: 'mc' | 'vocab' | 'heading'; q: string; options: string[]; answer: number; explain_es?: string }
  | { type: 'tf'; q: string; answer: 'T' | 'F' | 'NG'; explain_es?: string }
  | { type: 'gap' | 'transform' | 'error' | 'order'; q: string; answer: string; accept?: string[]; explain_es?: string }
) &
  LibQuestionExtra;

// ----------------------------------------------------------------- reading --

export interface LibReading {
  id: string;
  title: string;
  level: CefrLevel;
  genre: string;
  topic: string;
  emoji: string;
  words: number;
  /** Grammar the text practises, e.g. "Past continuous vs past simple". */
  focus?: string;
  /** A picture the text is about (public path), shown above it. */
  image?: string;
  /** Content note shown before reading (mature themes). */
  advisory?: string;
  /**
   * Highlight layers the reader can switch on. Paragraphs then mark text as
   * `[[key|text]]` or `[[key|text|note]]` (note = the structure's name);
   * a paragraph starting with "## " is a section heading.
   */
  marks?: Record<string, { label: string; color: string }>;
  paragraphs: string[];
  glossary: [string, string][];
  questions: LibQuestion[];
}

/** Paragraph text without highlight markup (for audio, search and PDFs). */
export const plainText = (p: string) => p.replace(/^## /, '').replace(/\[\[[a-z0-9]+\|([^|\]]*)(?:\|[^\]]*)?\]\]/g, '$1');

// --------------------------------------------------------------- listening --

export interface LibTrack {
  id: string;
  title: string;
  level: CefrLevel;
  kind: string;
  topic: string;
  /** Grammar the track practises. */
  focus?: string;
  emoji: string;
  speakers: { name: string; voice: 'male' | 'female'; accent: 'us' | 'uk' | 'au' }[];
  lines: { s: number; text: string }[];
  questions: LibQuestion[];
  dictation?: string[];
}

// --------------------------------------------------------------- workshops --

export interface Workshop {
  id: string;
  level: CefrLevel;
  title: string;
  titleEs: string;
  emoji: string;
  summary_es: string;
  rules: { h: string; body_es: string; table?: string[][]; examples?: string[] }[];
  mistakes: { wrong: string; right: string; why_es: string }[];
  sets: { type: 'mc' | 'gap' | 'order' | 'error' | 'transform'; title: string; items: LibQuestion[] }[];
}

// -------------------------------------------------------------- vocabulary --

export interface LinkingCategory {
  id: string;
  en: string;
  es: string;
  emoji: string;
  color: string;
  use_es: string;
  tip_es: string;
  items: { w: string; es: string; ex: string; pos: 'start' | 'mid' | 'both'; register: 'formal' | 'neutral' | 'informal'; level: CefrLevel; note_es?: string }[];
}

export interface AdverbType {
  id: string;
  en: string;
  es: string;
  emoji: string;
  color: string;
  q: string;
  q_es: string;
  rule_es: string;
  formation_es?: string;
  items: { w: string; es: string; ex: string; level: CefrLevel; from?: string; expr?: boolean }[];
}

export interface AdjectiveCategory {
  id: string;
  en: string;
  es: string;
  emoji: string;
  color: string;
  tip_es?: string;
  items: { w: string; es: string; emoji: string; opp?: string; ex: string; level: CefrLevel; comp?: string }[];
}

export interface IdiomCategory {
  id: string;
  en: string;
  es: string;
  emoji: string;
  color: string;
  tip_es: string;
  items: {
    w: string;
    def: string;
    es: string;
    lit_es: string;
    ex: string;
    emoji: string;
    level: CefrLevel;
    register: 'informal' | 'neutral' | 'formal';
    variety?: 'UK' | 'US';
    note_es?: string;
    /** Future illustration: a vocabArt key or a public path ("/visuals/…"). */
    art?: string;
  }[];
}

export interface PrepositionType {
  id: string;
  en: string;
  es: string;
  emoji: string;
  color: string;
  rule_es: string;
  tip_es?: string;
  items: {
    w: string;
    es: string;
    ex: string;
    level: CefrLevel;
    /** Drawing id of PrepositionScene. */
    scene?: string;
    emoji?: string;
    head?: string;
    note_es?: string;
    wrong?: string;
    right?: string;
    art?: string;
  }[];
  contrasts?: { title: string; rows: { p: string; use_es: string; ex: string }[] }[];
}

// ----------------------------------------------------------------- loaders --

type Mod<T> = { default: T };
const readings = import.meta.glob<Mod<LibReading[]>>('./generated/library-readings-*.json');
const tracks = import.meta.glob<Mod<LibTrack[]>>('./generated/library-listening-*.json');
const workshops = import.meta.glob<Mod<Workshop[]>>('./generated/workshops-*.json');
const vocab = import.meta.glob<Mod<unknown>>('./generated/vocab-*.json');

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, forgetOnFail(cache, key, load()));
  return cache.get(key) as Promise<T>;
}
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const byLevel = <T extends { level: CefrLevel }>(a: T, b: T) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level);
async function all<T extends { level: CefrLevel }>(files: Record<string, () => Promise<Mod<T[]>>>): Promise<T[]> {
  const parts = await Promise.all(Object.keys(files).sort().map((k) => files[k]!()));
  return parts.flatMap((m) => m.default).sort(byLevel);
}

export const loadLibReadings = () => once('lib-readings', () => all(readings));
export const loadLibTracks = () => once('lib-tracks', () => all(tracks));
export const loadWorkshops = () => once('workshops', () => all(workshops));

async function vocabFile<T>(name: string, pick: (d: never) => T, empty: T): Promise<T> {
  const load = vocab[`./generated/vocab-${name}.json`];
  return load ? pick((await load()).default as never) : empty;
}

type VocabGroup = { id: string; items: { level: CefrLevel }[]; contrasts?: unknown[] };

/**
 * `base` plus every numbered `vocab-<name>-<n>.json`: a group that already exists gets the new
 * items (sorted by level), a new one goes at the end.
 */
async function vocabGroups<G extends VocabGroup>(name: string, prop: 'categories' | 'types', base: G[] = []): Promise<G[]> {
  const re = new RegExp(`^\\./generated/vocab-${name}-\\d+\\.json$`);
  const keys = Object.keys(vocab)
    .filter((k) => re.test(k))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const files = await Promise.all(keys.map(async (k) => (await vocab[k]!()).default as Record<string, G[]>));
  const out = new Map<string, G>(base.map((g) => [g.id, { ...g }]));
  const grown = new Set<string>();
  for (const g of files.flatMap((f) => f[prop] ?? [])) {
    const prev = out.get(g.id);
    if (!prev) {
      out.set(g.id, { ...g, items: [...(g.items ?? [])] });
      grown.add(g.id);
      continue;
    }
    const contrasts = [...(prev.contrasts ?? []), ...(g.contrasts ?? [])];
    out.set(g.id, { ...g, ...prev, items: [...prev.items, ...(g.items ?? [])], ...(contrasts.length ? { contrasts } : {}) });
    grown.add(g.id);
  }
  return [...out.values()].map((g) => (grown.has(g.id) ? { ...g, items: [...g.items].sort(byLevel) } : g));
}

// The *Base* loaders are the original files only: the Vocabulary Bank lessons point into them by
// category/level/offset, so they must not grow (see vocabBank.ts).
export const loadBaseLinking = () => once('vocab-linking', () => vocabFile<LinkingCategory[]>('linking', (d: { categories: LinkingCategory[] }) => d.categories, []));
export const loadBaseAdverbs = () => once('vocab-adverbs', () => vocabFile<AdverbType[]>('adverbs', (d: { types: AdverbType[] }) => d.types, []));
export const loadBaseAdjectives = () => once('vocab-adjectives', () => vocabFile<AdjectiveCategory[]>('adjectives', (d: { categories: AdjectiveCategory[] }) => d.categories, []));
export const loadLinking = () => once('vocab-linking-all', async () => vocabGroups('linking-more', 'categories', await loadBaseLinking()));
export const loadAdverbs = () => once('vocab-adverbs-all', async () => vocabGroups('adverbs-more', 'types', await loadBaseAdverbs()));
export const loadAdjectives = () => once('vocab-adjectives-all', async () => vocabGroups('adjectives-more', 'categories', await loadBaseAdjectives()));
export const loadIdioms = () => once('vocab-idioms', () => vocabGroups<IdiomCategory>('idioms', 'categories'));
export const loadPrepositions = () => once('vocab-prepositions', () => vocabGroups<PrepositionType>('prepositions', 'types'));

// --------------------------------------------------------------- checking --

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’`´]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[.,!?;:"]+$/g, '')
    .replace(/^[¿¡"]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

function lev(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

/** Checks a typed answer: case, punctuation and accepted alternatives; one-letter slips on long words count as "almost". */
export function checkTyped(given: string, answer: string, accept: string[] = []): 'right' | 'almost' | 'wrong' {
  const g = norm(given);
  if (!g) return 'wrong';
  const ok = [answer, ...accept].map(norm);
  if (ok.includes(g)) return 'right';
  if (ok.some((a) => a.length >= 5 && lev(a, g) === 1)) return 'almost';
  return 'wrong';
}
