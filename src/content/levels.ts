import type { CefrLevel, LevelBook, CourseUnit, PhrasalVerb, JeopardyTopic, TravelGuide, VerbLabData, AcademicVerb, WritingTask } from './types';

export interface LevelMeta {
  id: CefrLevel;
  name: string;
  nameEs: string;
  book: string;
  /** Interactive book module (public/modules/books/<module>.html) */
  module: string;
  units: number;
  color: string; // css var name
  tint: string; // tailwind gradient classes
  description: string;
  canDo: string[];
}

export const LEVELS: LevelMeta[] = [
  {
    id: 'A1',
    name: 'Beginner',
    nameEs: 'Beginner',
    book: 'Grammar Islands',
    module: 'interchange-a1',
    units: 16,
    color: 'var(--green)',
    tint: 'from-[#1f8a3d] to-[#1a7f92]',
    description: 'Introduce yourself and talk about your routine, your family and your city with simple sentences.',
    canDo: ['Presentarte y presentar a otros', 'Talking about your daily routine', 'Pedir y ofrecer cosas'],
  },
  {
    id: 'A2',
    name: 'Elementary',
    nameEs: 'Elementary',
    book: 'Grammar Network',
    module: 'interchange-a2',
    units: 16,
    color: 'var(--teal)',
    tint: 'from-[#1a7f92] to-[#0060d6]',
    description: 'Talk about past experiences, compare options and plan the future.',
    canDo: ['Telling what you did', 'Comparar lugares y cosas', 'Hacer planes y predicciones'],
  },
  {
    id: 'B1',
    name: 'Intermediate',
    nameEs: 'Intermediate',
    book: 'Grammar Starmap',
    module: 'interchange-b1',
    units: 16,
    color: 'var(--blue)',
    tint: 'from-[#0060d6] to-[#4a48c8]',
    description: 'Defend opinions, describe processes and handle travel and work situations.',
    canDo: ['Dar y justificar opiniones', 'Describir procesos y cambios', 'Resolver problemas cotidianos'],
  },
  {
    id: 'B2',
    name: 'Upper-Intermediate',
    nameEs: 'Upper intermediate',
    book: 'Grammar Craft',
    module: 'passages-1-b2',
    units: 12,
    color: 'var(--indigo)',
    tint: 'from-[#4a48c8] to-[#8e3fbf]',
    description: 'Speculate, argue and speak with nuance about abstract topics.',
    canDo: ['Speculating about the past', 'Contrastar ideas con fluidez', 'Complaining and negotiating tactfully'],
  },
  {
    id: 'C1',
    name: 'Advanced',
    nameEs: 'Advanced',
    book: 'Grammar Adventure',
    module: 'passages-2-c1',
    units: 12,
    color: 'var(--purple)',
    tint: 'from-[#8e3fbf] to-[#d0234a]',
    description: 'Use English with precision, register and style in academic and professional contexts.',
    canDo: ['Matizar y suavizar opiniones', 'Dominar registro formal e informal', 'Debatir temas complejos'],
  },
  {
    id: 'C2',
    name: 'Proficiency',
    nameEs: 'Mastery',
    book: 'Grammar Summit',
    module: '',
    units: 10,
    color: 'var(--red)',
    tint: 'from-[#d0234a] to-[#1c1c1e]',
    description: 'Understand practically everything and express yourself with precision, nuance and style, like an expert user of the language.',
    canDo: ['Resumir y evaluar textos complejos', 'Using emphasis, inversion and register naturally', 'Arguing with fine nuance and ease'],
  },
];

export const TOTAL_UNITS = LEVELS.reduce((n, l) => n + l.units, 0);

export const levelMeta = (id: string) => LEVELS.find((l) => l.id.toLowerCase() === id.toLowerCase());

// Content is code-split per level: each JSON becomes its own cached chunk.
const loaders: Record<CefrLevel, () => Promise<{ default: unknown }>> = {
  A1: () => import('./generated/level-a1.json'),
  A2: () => import('./generated/level-a2.json'),
  B1: () => import('./generated/level-b1.json'),
  B2: () => import('./generated/level-b2.json'),
  // The C1 book has no writing tasks; ours (c1-writing.json) are added to its units.
  C1: () =>
    Promise.all([import('./generated/level-c1.json'), import('./c1-writing.json')]).then(([book, extra]) => {
      const tasks = extra.default as Record<string, WritingTask>;
      const b = book.default as unknown as LevelBook;
      return { default: { ...b, units: b.units.map((u) => (u.writing ? u : { ...u, writing: tasks[String(u.n)] })) } };
    }),
  C2: () => import('./generated/level-c2.json'),
};

const cache = new Map<string, Promise<unknown>>();
function memo<T>(key: string, fn: () => Promise<{ default: unknown }>): Promise<T> {
  if (!cache.has(key)) {
    const p = fn().then((m) => m.default);
    // A failed load (network) must not stick: the next try loads it again.
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key) as Promise<T>;
}

export const loadLevel = (id: CefrLevel) => memo<LevelBook>(`level-${id}`, loaders[id]);
/** The full bank of former English Foundations topics (A1): Reading stories, the planner and the A1/A2 grammar lessons draw on it. */
export const loadFoundations = () =>
  memo<CourseUnit[]>('foundations', () => import('./generated/a1-foundations.json'));
/** The Pre-A1 · Foundations course (/learn/foundations): 10 topics in 5 units. */
export const loadPreA1 = () =>
  memo<CourseUnit[]>('prea1', () => import('./generated/foundations-prea1.json') as Promise<{ default: CourseUnit[] }>);
/** Picture dictionary of clothes (typed by its user, src/features/foundations/clothing.ts); tiles in public/visuals/clothing/<id>.webp. */
export const loadClothing = <T,>() => memo<T>('clothing', () => import('./generated/foundations-clothing.json'));
export const loadPhrasalVerbs = () =>
  memo<PhrasalVerb[]>('phrasal', () => import('./generated/phrasal-verbs.json'));
export const loadJeopardy = () =>
  memo<JeopardyTopic[]>('jeopardy', () => import('./generated/jeopardy-topics.json'));
export const loadTravelGuides = () =>
  memo<TravelGuide[]>('travel', () => import('./generated/travel-guides.json'));
type VerbExamples = Record<string, { base?: string; past?: string; part?: string }>;
type VerbFileData = { verbs: VerbLabData['verbs']; examples: VerbExamples };
const moreVerbs = import.meta.glob<{ default: unknown }>('./generated/verb-lab-more-*.json');
/** verb-lab-extra first, then the numbered files. */
const loadExtraVerbFiles = () =>
  Promise.all([
    import('./generated/verb-lab-extra.json'),
    ...Object.keys(moreVerbs)
      .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
      .map((k) => moreVerbs[k]!()),
  ]).then((mods) => mods.map((m) => m.default as VerbFileData));
/** The Verb Lab bank plus the verbs added later (verb-lab-extra.json and verb-lab-more-<n>.json). */
export const loadVerbLab = () =>
  memo<VerbLabData>('verblab', () =>
    Promise.all([import('./generated/verb-lab.json'), loadExtraVerbFiles()]).then(([bank, extra]) => {
      const b = bank.default as unknown as VerbLabData;
      const seen = new Set(b.verbs.map((v) => v.en));
      const added = extra.flatMap((f) => f.verbs).filter((v) => !seen.has(v.en) && !!seen.add(v.en));
      return { default: { ...b, verbs: [...b.verbs, ...added].sort((p, q) => p.en.localeCompare(q.en)) } };
    }),
  );
/** The C1 academic verb bank (also flagged `c1` in the Verb Lab list). */
export const loadAcademicVerbs = () =>
  memo<AcademicVerb[]>('academic-verbs', () => import('./generated/academic-verbs.json') as Promise<{ default: AcademicVerb[] }>);
/** Extra examples: phrasal verbs keyed by `${pv}|${def}`, verbs keyed by base form. */
export const loadPhrasalExamples = () =>
  memo<Record<string, string[]>>('pv-examples', () => import('./generated/phrasal-examples.json') as Promise<{ default: Record<string, string[]> }>);
export const loadVerbExamples = () =>
  memo<VerbExamples>('verb-examples', () =>
    Promise.all([import('./generated/verb-examples.json'), loadExtraVerbFiles()]).then(([ex, extra]) => ({
      default: Object.assign({}, ex.default as VerbExamples, ...extra.map((f) => f.examples)) as VerbExamples,
    })),
  );
