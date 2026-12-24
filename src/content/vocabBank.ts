/**
 * Vocabulary Bank (docs/plan-vocabulary-bank.md): lessons per level that point (`refs`) at the app's
 * existing vocabulary sources, plus their own new words.
 *
 *  - lessons: `generated/vocab-bank-<lvl>.json` (lvl = prea1, a1 ... c2), one lazy chunk per level;
 *    `generated/vocab-bank-levels.json` labels verbs with a level (only informative).
 *  - words: `resolveBankLesson()` reads the real sources lazily (only those a lesson refs).
 *  - Fast Match and Taxi are not JSON in the app: `scripts/build-bank-snapshots.mjs` writes
 *    `fastmatch-words.json` and `taxi-places.json` (committed).
 */
// Original files only: the extra vocabulary must not change what existing lessons teach.
import { loadBaseAdjectives, loadBaseAdverbs, loadBaseLinking } from './library';
import { loadAcademicVerbs, loadPhrasalExamples, loadPhrasalVerbs } from './levels';
import { loadVisualTopics } from './vocabVisual';
import {
  BANK_LEVELS, cefrFromSlug, levelSlug, rawNeeds, resolveLevel, sourceItems,
  type BankFile, type BankLesson, type Cefr, type Ref, type RawSources, type WordItem,
} from './vocabBankCore';
import { forgetOnFail } from './forgetOnFail';

export * from './vocabBankCore';

type Mod<T> = { default: T };
const files = import.meta.glob<Mod<BankFile>>(['./generated/vocab-bank-*.json', '!./generated/vocab-bank-levels.json']);
const levelsFile = import.meta.glob<Mod<Record<string, Cefr>>>('./generated/vocab-bank-levels.json');
const fastmatch = import.meta.glob<Mod<NonNullable<RawSources['fastmatch']>>>('./generated/fastmatch-words.json');
const taxi = import.meta.glob<Mod<NonNullable<RawSources['places']>>>('./generated/taxi-places.json');
const verbLab = import.meta.glob<Mod<NonNullable<RawSources['verbLab']>>>('./generated/verb-lab.json');
const verbExtra = import.meta.glob<Mod<NonNullable<RawSources['verbExtra']>>>('./generated/verb-lab-extra.json');
const verbExamples = import.meta.glob<Mod<NonNullable<RawSources['verbExamples']>>>('./generated/verb-examples.json');

const fileOf = (c: Cefr) => `./generated/vocab-bank-${levelSlug(c)}.json`;

/** Levels that already have a bank file (known at build time: no waiting to hide an entry). */
export const bankLevels = (): Cefr[] => BANK_LEVELS.filter((c) => fileOf(c) in files);
export const hasBank = (c: Cefr) => fileOf(c) in files;

const cache = new Map<string, Promise<unknown>>();
const once = <T>(k: string, f: () => Promise<T>) => (cache.has(k) ? (cache.get(k) as Promise<T>) : (cache.set(k, forgetOnFail(cache, k, f())), cache.get(k) as Promise<T>));

export const loadBank = (c: Cefr): Promise<BankFile | null> =>
  once(`bank:${c}`, async () => {
    const load = files[fileOf(c)];
    return load ? (await load()).default : null;
  });

/** Lessons of a level, ordered. Empty when the level has no file. */
export async function loadBankLessons(c: Cefr): Promise<BankLesson[]> {
  const f = await loadBank(c);
  return f ? [...f.lessons].sort((a, b) => a.order - b.order) : [];
}

/** The lessons that "study with" one unit. */
export async function bankLessonsForUnit(level: Cefr, n: number): Promise<BankLesson[]> {
  const out: BankLesson[] = [];
  for (const c of BANK_LEVELS) {
    if (!hasBank(c)) continue;
    out.push(...(await loadBankLessons(c)).filter((l) => l.unit.level === level && l.unit.n === n));
  }
  return out;
}

/** Finds a lesson by id (`a1-vb-03`): the level comes from the id. */
export async function findBankLesson(id: string): Promise<BankLesson | null> {
  const c = cefrFromSlug(id.split('-vb-')[0] ?? '');
  return c ? ((await loadBankLessons(c)).find((l) => l.id === id) ?? null) : null;
}

export const loadVerbLevels = (): Promise<Record<string, Cefr>> =>
  once('bank:verb-levels', async () => {
    const load = levelsFile['./generated/vocab-bank-levels.json'];
    return load ? (await load()).default : {};
  });

// ----------------------------------------------------------------- sources --

/** The raw data of one source (loaded once). */
async function loadRaw(name: keyof RawSources): Promise<Partial<RawSources>> {
  switch (name) {
    case 'adjectives': return { adjectives: { categories: await loadBaseAdjectives() } };
    case 'adverbs': return { adverbs: { types: await loadBaseAdverbs() } };
    case 'linking': return { linking: { categories: await loadBaseLinking() } };
    case 'phrasal': return { phrasal: await loadPhrasalVerbs() };
    case 'phrasalExamples': return { phrasalExamples: await loadPhrasalExamples() };
    case 'verbLab': return { verbLab: (await verbLab['./generated/verb-lab.json']!()).default };
    case 'verbExtra': return { verbExtra: (await verbExtra['./generated/verb-lab-extra.json']!()).default };
    case 'verbExamples': return { verbExamples: (await verbExamples['./generated/verb-examples.json']!()).default };
    case 'academic': return { academic: await loadAcademicVerbs() };
    case 'fastmatch': return { fastmatch: (await fastmatch['./generated/fastmatch-words.json']!()).default };
    case 'places': return { places: (await taxi['./generated/taxi-places.json']!()).default };
    case 'visual': {
      const topics = (await Promise.all((['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map((l) => loadVisualTopics(l)))).flat();
      return { visual: topics.map((t) => ({ id: t.id, level: t.level, items: t.items })) };
    }
  }
}

/** Items of one source (cached). */
export function loadSource(source: Ref['source']): Promise<WordItem[]> {
  return once(`bank-src:${source}`, async () => {
    const raw: RawSources = Object.assign({}, ...(await Promise.all(rawNeeds(source).map(loadRaw))));
    return sourceItems(source, raw);
  });
}

/**
 * The concrete words of every lesson of a level (sources loaded lazily, only those the level's refs use).
 * Words an earlier lesson of the level already teaches are dropped from later ones: `words.length` is the effective size.
 */
export function resolveBankLevel(c: Cefr): Promise<Map<string, { words: WordItem[]; dropped: WordItem[]; unknown: string[] }>> {
  return once(`bank-level:${c}`, async () => {
    const lessons = await loadBankLessons(c);
    const sources = [...new Set(lessons.flatMap((l) => l.refs.map((r) => r.source)))];
    const loaded = new Map(await Promise.all(sources.map(async (s) => [s, await loadSource(s)] as const)));
    return resolveLevel(lessons, (s) => loaded.get(s) ?? []);
  });
}

/** The concrete words of one lesson (after dropping what earlier lessons of the level teach). */
export async function resolveBankLesson(lesson: BankLesson): Promise<{ words: WordItem[]; unknown: string[] }> {
  const r = (await resolveBankLevel(lesson.cefr)).get(lesson.id);
  return { words: r?.words ?? [], unknown: r?.unknown ?? [] };
}
