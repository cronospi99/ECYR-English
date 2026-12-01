/**
 * Level exams. A1–B1: a Checkpoint exam every two units (one file each in
 * generated/checkpoints/) plus the level's final; Pre-A1 and B2–C2: a "parcial"
 * every four units plus the final (generated/exams-<level>.json). Every exam
 * tests the four skills plus grammar and vocabulary; the content comes from the
 * units it covers. Files are fetched only when an exam is opened.
 */
import type { LibQuestion, LibTrack } from './library';
import type { CefrLevel } from './types';

export type ExamLevel = 'PreA1' | CefrLevel;

/** Legacy (flat) shapes: Pre-A1, B2–C2 and the A1–B1 finals as they are stored today. */
export interface ExamWriting {
  prompt: string;
  prompt_es: string;
  genre_es: string;
  minWords: number;
  maxWords: number;
  criteria: string[];
  model: string;
}

export type ExamKind = 'midterm' | 'checkpoint' | 'final';

/** A Cambridge-style part: instructions header plus its questions. */
export interface ExamPart {
  id: string;
  type: string;
  /** "Part 1 · Listen and choose"; empty for a normalised legacy exam. */
  title: string;
  /** English, what the student sees. */
  instructions: string;
  instructions_es?: string;
  questions: LibQuestion[];
}

export interface ListeningClip {
  title?: string;
  speakers: LibTrack['speakers'];
  lines: { s: number; text: string }[];
}
export interface ListeningPart extends ExamPart {
  /** Plays allowed per clip (default 2). */
  plays?: number;
  /** A question points to its clip with `question.clip` (default 0). */
  clips: ListeningClip[];
}
export interface ReadingText {
  title: string;
  genre: string;
  paragraphs: string[];
  glossary: [string, string][];
}
export interface ReadingPart extends ExamPart {
  text?: ReadingText;
  /** Shared options (matching, phase 2). */
  bank?: string[];
}

export type SpeakingType = 'interview' | 'readAloud' | 'picture' | 'longTurn' | 'roleplay';
export interface SpeakingTurn {
  /** What the examiner says (TTS). */
  say?: string;
  /** answer: the student answers `say`; ask: the student must ask a question from `cue`, the examiner then says `reply`. */
  kind: 'answer' | 'ask';
  cue?: string;
  expect?: string;
  reply?: string;
  seconds: number;
}
export interface SpeakingPart {
  id: string;
  type: SpeakingType;
  title: string;
  instructions: string;
  instructions_es?: string;
  /** Silent preparation countdown; 0 = none. */
  prepSeconds: number;
  /** Recording cap of a one-shot part (interview / roleplay run on the per-question seconds). */
  seconds: number;
  /** Weight inside the speaking section (sums to 100). */
  weight: number;
  questions?: { text: string; seconds: number }[];
  text?: string;
  /** vocabArt keys ("scope:key" allowed to disambiguate). */
  images?: string[];
  scope?: string;
  prompts?: string[];
  topic?: string;
  bullets?: string[];
  situation?: string;
  turns?: SpeakingTurn[];
  /** longTurn: the student picks one topic. */
  choices?: { topic: string; bullets: string[]; images?: string[] }[];
  tips?: string[];
  model_es?: string;
}

export interface WritingTask {
  id: string;
  prompt: string;
  prompt_es: string;
  genre_es: string;
  /** The 3–4 mandatory content points (Cambridge); empty for legacy tasks. */
  contentPoints: string[];
  minWords: number;
  maxWords: number;
  criteria: string[];
  model: string;
  /** vocabArt keys shown with the task (3-picture story). */
  images?: string[];
}

/**
 * The one shape the UI handles. Checkpoints are stored in this shape
 * (generated/checkpoints/<level>-cp<N>.json); older exams are converted by
 * `normalizeExam` when loaded.
 */
export interface ExamV2 {
  id: string;
  version?: 2;
  level: ExamLevel;
  kind: ExamKind;
  /** Checkpoint 1…8 or midterm 1…4; 0 for the final. */
  n: number;
  units: number[];
  covers?: [number, number];
  /** Shown after this unit (2 = after unit 2). */
  after?: number;
  /** Class numbers of the session, informative ("5–6"). */
  classes?: string;
  title: string;
  intro_es: string;
  minutes: number;
  /** Section weights (any scale, normalised); absent = equal. */
  weights?: Partial<Record<ExamSection, number>>;
  listening: { parts: ListeningPart[] };
  reading: { parts: ReadingPart[] };
  grammar: { parts: ExamPart[] };
  vocabulary: { parts: ExamPart[] };
  writing: { tasks: WritingTask[] };
  speaking: { parts: SpeakingPart[] };
  /** Writing / speaking came in the old flat format: marked 0–100 by the AI as before. */
  legacyWriting?: boolean;
  legacySpeaking?: boolean;
}
export type Exam = ExamV2;

export type ExamSection = 'listening' | 'reading' | 'grammar' | 'vocabulary' | 'writing' | 'speaking';

/** In the order the exam is taken: receptive skills first, production last. */
export const EXAM_SECTIONS: { id: ExamSection; label: string; emoji: string; color: string }[] = [
  { id: 'listening', label: 'Listening', emoji: '🎧', color: 'var(--purple)' },
  { id: 'reading', label: 'Reading', emoji: '📖', color: 'var(--blue)' },
  { id: 'grammar', label: 'Grammar', emoji: '🧩', color: 'var(--teal)' },
  { id: 'vocabulary', label: 'Vocabulary', emoji: '🔤', color: 'var(--green)' },
  { id: 'writing', label: 'Writing', emoji: '✍️', color: 'var(--orange)' },
  { id: 'speaking', label: 'Speaking', emoji: '🎙️', color: 'var(--pink)' },
];

export const EXAM_SECTION_WEIGHTS: Record<ExamSection, number> = { speaking: 30, writing: 15, listening: 15, reading: 15, grammar: 15, vocabulary: 10 };

/** Levels whose partial exams are Checkpoints (every 2 units); the rest keep midterms every 4. */
export const CHECKPOINT_LEVELS: ExamLevel[] = ['A1', 'A2', 'B1'];
export const usesCheckpoints = (l: ExamLevel) => CHECKPOINT_LEVELS.includes(l);

export const examLabel = (e: Pick<Exam, 'kind' | 'n'>) => (e.kind === 'final' ? 'Final exam' : e.kind === 'checkpoint' ? `Checkpoint exam ${e.n}` : `Parcial ${e.n}`);

export const questionsOfParts = (parts: ExamPart[]) => parts.flatMap((p) => p.questions);

/** Share (0–1) of each section in the grade; equal when the exam gives no weights. */
export function sectionShares(e: Pick<Exam, 'weights'>): Record<ExamSection, number> {
  const w = EXAM_SECTIONS.map((s) => [s.id, e.weights ? Math.max(0, e.weights[s.id] ?? 0) : 1] as const);
  const total = w.reduce((n, [, v]) => n + v, 0) || 1;
  return Object.fromEntries(w.map(([k, v]) => [k, v / total])) as Record<ExamSection, number>;
}

export const levelKey = (l: ExamLevel) => l.toLowerCase();

/** Where a level's lessons live, for links back from an exam. */
export const levelPath = (l: ExamLevel) => (l === 'PreA1' ? '/learn/foundations' : `/learn/${l.toLowerCase()}`);
export const levelName = (l: ExamLevel) => (l === 'PreA1' ? 'Pre-A1' : l);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = Record<string, any>;

/**
 * Any stored exam → ExamV2. Old flat sections become one part each; a final may
 * already carry the optional new fields (`parts`, `weights`, `writing.tasks`,
 * `speaking.parts`) next to its old items.
 */
export function normalizeExam(r: Raw): ExamV2 {
  const L: Raw = r.listening ?? {};
  const R: Raw = r.reading ?? {};
  const W: Raw = r.writing ?? {};
  const S: Raw = r.speaking ?? {};
  const section = <P extends ExamPart>(x: unknown, id: string, make: () => P): P[] => {
    if (Array.isArray(x)) return [{ id, type: id, title: '', instructions: '', questions: x as LibQuestion[] } as P];
    const parts = (x as Raw | undefined)?.parts;
    return Array.isArray(parts) ? (parts as P[]) : make().questions.length ? [make()] : [];
  };
  const listening = Array.isArray(L.parts)
    ? (L.parts as ListeningPart[])
    : L.questions
      ? [{ id: 'l1', type: 'listening', title: '', instructions: '', plays: 2, clips: [{ title: L.title, speakers: L.speakers ?? [], lines: L.lines ?? [] }], questions: L.questions } as ListeningPart]
      : [];
  const reading = Array.isArray(R.parts)
    ? (R.parts as ReadingPart[])
    : R.questions
      ? [{ id: 'r1', type: 'reading', title: '', instructions: '', text: { title: R.title, genre: R.genre, paragraphs: R.paragraphs ?? [], glossary: R.glossary ?? [] }, questions: R.questions } as ReadingPart]
      : [];

  const single: WritingTask | null = W.prompt
    ? { id: 'w1', prompt: W.prompt, prompt_es: W.prompt_es ?? '', genre_es: W.genre_es ?? '', contentPoints: W.contentPoints ?? [], minWords: W.minWords ?? 0, maxWords: W.maxWords ?? 0, criteria: W.criteria ?? [], model: W.model ?? '' }
    : null;
  const extra = Array.isArray(W.tasks) ? (W.tasks as WritingTask[]) : [];
  // A final may keep the old single-task fields next to `tasks`: `tasks` wins.
  const tasks = extra.length ? extra : single ? [single] : [];

  const prompts: Raw[] = Array.isArray(S.prompts) ? S.prompts : [];
  const speakingParts: SpeakingPart[] = Array.isArray(S.parts)
    ? (S.parts as SpeakingPart[])
    : prompts.map((p, i) => ({
        id: `s${i + 1}`,
        type: 'longTurn' as const,
        title: `Question ${i + 1}`,
        instructions: p.text,
        instructions_es: p.text_es,
        prepSeconds: 0,
        seconds: p.seconds ?? 60,
        weight: 100 / prompts.length,
        tips: p.tips,
      }));

  return {
    id: r.id,
    version: 2,
    level: r.level,
    kind: r.kind,
    n: r.n ?? 0,
    units: r.units ?? [],
    covers: r.covers,
    after: r.after,
    classes: r.classes,
    title: r.title,
    intro_es: r.intro_es ?? '',
    minutes: r.minutes ?? 60,
    weights: r.weights,
    listening: { parts: listening },
    reading: { parts: reading },
    grammar: { parts: section(r.grammar, 'g1', () => ({ id: 'g1', type: 'grammar', title: '', instructions: '', questions: [] })) },
    vocabulary: { parts: section(r.vocabulary, 'v1', () => ({ id: 'v1', type: 'vocabulary', title: '', instructions: '', questions: [] })) },
    writing: { tasks },
    speaking: { parts: speakingParts },
    legacyWriting: !Array.isArray(W.tasks),
    legacySpeaking: !Array.isArray(S.parts),
  };
}

const files = import.meta.glob<{ default: Raw[] }>('./generated/exams-*.json');
/** One file per checkpoint (generated/checkpoints/a1-cp1.json …), so several people can write them at once. */
const cpFiles = import.meta.glob<{ default: Raw }>('./generated/checkpoints/*.json');
const cache = new Map<string, Promise<Exam[]>>();

const loadCheckpoint = (path: string) =>
  cpFiles[path]!()
    .then((m) => normalizeExam(m.default))
    .catch((e) => {
      console.warn(`Checkpoint ${path} could not be loaded`, e);
      return null;
    });

export function loadExams(level: ExamLevel): Promise<Exam[]> {
  const key = levelKey(level);
  if (!cache.has(key)) {
    const load = files[`./generated/exams-${key}.json`];
    const p = (async () => {
      const base = load ? (await load()).default.map(normalizeExam) : [];
      if (!usesCheckpoints(level)) return base;
      const re = new RegExp(`/checkpoints/${key}-cp\\d+\\.json$`);
      const cps = (await Promise.all(Object.keys(cpFiles).filter((k) => re.test(k)).map(loadCheckpoint))).filter((e): e is Exam => !!e);
      cps.sort((a, b) => a.n - b.n);
      // The old midterms (a1-m1 …) are not listed any more; only the final stays.
      return [...cps, ...base.filter((e) => e.kind === 'final')];
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key)!;
}

/** "a1-m2" → its level (the file to open). */
export function levelOfExam(id: string): ExamLevel | null {
  const k = id.split('-')[0] ?? '';
  if (k === 'prea1') return 'PreA1';
  const up = k.toUpperCase();
  return (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).find((l) => l === up) ?? null;
}

export const loadExam = (id: string) => {
  const cp = `./generated/checkpoints/${id}.json`;
  if (cpFiles[cp]) return loadCheckpoint(cp);
  const level = levelOfExam(id);
  return level ? loadExams(level).then((all) => all.find((e) => e.id === id) ?? null) : Promise.resolve(null);
};

/** Colombian scale: 0.0–5.0, passing at 3.0 (60%). */
export const toGrade = (pct: number) => Math.round(pct * 5) / 100;
export const PASS_PCT = 60;
export const wordCount = (s: string) => (s.trim().match(/[A-Za-zÀ-ÿ0-9'’-]+/g) ?? []).length;

// ------------------------------------------------------------------ rubrics --
// The AI only returns bands 0–5 per criterion; these functions turn them into %.

export const BAND_LABEL: Record<string, string> = {
  gv: 'Grammar & Vocabulary',
  pron: 'Pronunciation',
  ic: 'Interactive Communication',
  ga: 'Global Achievement',
  content: 'Content',
  communicative: 'Communicative Achievement',
  organisation: 'Organisation',
  language: 'Language',
};

/** Criterion weights (sum 100) inside each speaking part. */
export const SPEAKING_CRITERIA: Record<SpeakingType, Record<string, number>> = {
  interview: { gv: 35, pron: 25, ic: 40 },
  readAloud: { pron: 50, ga: 50 },
  picture: { gv: 35, pron: 25, ga: 40 },
  longTurn: { gv: 35, pron: 25, ga: 40 },
  roleplay: { gv: 25, pron: 20, ic: 40, ga: 15 },
};
export const WRITING_CRITERIA = ['content', 'communicative', 'organisation', 'language'] as const;

export const clampBand = (n: unknown) => Math.max(0, Math.min(5, Math.round(Number(n) || 0)));

/** 0–100 for one speaking part. Without audio the pronunciation criterion is left out and the rest renormalised. */
export function speakingPartScore(type: SpeakingType, bands: Record<string, number>, hasAudio = true): number {
  const crit = Object.entries(SPEAKING_CRITERIA[type]).filter(([k]) => hasAudio || k !== 'pron');
  const total = crit.reduce((n, [, w]) => n + w, 0) || 1;
  return Math.round(crit.reduce((n, [k, w]) => n + (w * clampBand(bands[k])) / 5, 0) * (100 / total));
}

/** Writing: sum of four bands / 20. A text under 70% of the minimum caps `content` at 2. */
export function writingScore(bands: Record<string, number>, words: number, minWords: number): { score: number; bands: Record<string, number> } {
  const b = Object.fromEntries(WRITING_CRITERIA.map((k) => [k, clampBand(bands[k])]));
  if (minWords && words < minWords * 0.7) b.content = Math.min(b.content!, 2);
  return { score: Math.round((WRITING_CRITERIA.reduce((n, k) => n + b[k]!, 0) / 20) * 100), bands: b };
}
