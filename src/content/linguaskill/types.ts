/**
 * Linguaskill (Cambridge) practice bank. Format from Cambridge's "Linguaskill:
 * test formats and task types" page: Reading and Listening are adaptive (about
 * 40 minutes each), Writing has 2 parts in 55 minutes (an email of at least 50
 * words, 25 %, and an essay of at least 250 words, 75 %), Speaking has 5 marked
 * parts in about 16 minutes. Results use the Cambridge English Scale (82–180+).
 * Every text, recording script and question here is original to ECYR English.
 */
import type { ListeningLine } from '../toefl/types';

export type { ListeningLine };

/** CEFR level an item targets; the adaptive test moves between them. */
export type LsLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const LS_LEVELS: LsLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export interface LsMcq {
  q: string;
  /** 3 options (A–C) or 4 (A–D), as the task type says. */
  options: string[];
  answer: number;
  explain_es: string;
}

// ------------------------------------------------------------------ reading --

/** Read and select: a notice, label, message or email and one question (3 options). */
export interface LsNotice {
  id: string;
  level: LsLevel;
  kind: 'notice' | 'label' | 'message' | 'email' | 'sign' | 'note';
  /** "\n" separates lines. */
  text: string;
  /** Usually "What does the text say?" or "Why has Ana written this message?". */
  q: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** Gapped sentence: one "___" and 3–4 options. */
export interface LsGapOne {
  id: string;
  level: LsLevel;
  sentence: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** Multiple-choice gap-fill: a short text with gaps {1}…{5}, 4 options each. */
export interface LsCloze {
  id: string;
  level: LsLevel;
  title: string;
  text: string;
  gaps: { options: string[]; answer: number; explain_es: string }[];
}

/** Open gap-fill: a short text with gaps {1}…{5}; one word each. */
export interface LsOpenCloze {
  id: string;
  level: LsLevel;
  title: string;
  text: string;
  /** Accepted answers (lower case); the first is the key. */
  gaps: { answers: string[]; explain_es: string }[];
}

/** Extended reading (5 questions, 4 options) or a short text with 2 questions (3 options). */
export interface LsReadText {
  id: string;
  level: LsLevel;
  title: string;
  /** Paragraphs. */
  paragraphs: string[];
  questions: LsMcq[];
}

/** Missing sentences (8 options) or missing paragraphs (6 options) put back in a text. */
export interface LsGappedText {
  id: string;
  level: LsLevel;
  kind: 'sentence' | 'paragraph';
  title: string;
  /** Paragraphs; a gap is the marker {1}…{5} (for kind "paragraph" a paragraph is just the marker). */
  paragraphs: string[];
  /** 8 sentences or 6 paragraphs; the extra ones fit nowhere. */
  options: string[];
  /** Option index for gaps 1–5. */
  answers: number[];
  explain_es: string[];
}

/** Multiple-text matching: four short texts A–D and statements to match. */
export interface LsMatching {
  id: string;
  level: LsLevel;
  title: string;
  /** Instruction, e.g. "Which person …?" */
  question: string;
  texts: { title: string; text: string }[];
  prompts: { q: string; answer: number; explain_es: string }[];
}

// ------------------------------------------------------------------ listening --

/** One short recording, one question with 3 options. */
export interface LsListenOne {
  id: string;
  level: LsLevel;
  /** Shown and read before the audio: "You hear a man calling a hotel." */
  context: string;
  lines: ListeningLine[];
  q: LsMcq;
}

/** A recording with 2 (3 options) or 5 questions (3 options) in the order heard. */
export interface LsListenSet {
  id: string;
  level: LsLevel;
  title: string;
  context: string;
  lines: ListeningLine[];
  questions: LsMcq[];
}

/** One speaker; complete 5 sentences with up to three words each. */
export interface LsSentenceCompletion {
  id: string;
  level: LsLevel;
  title: string;
  context: string;
  lines: ListeningLine[];
  /** text has one "___"; answers are accepted forms (lower case), the first is the key. */
  sentences: { text: string; answers: string[]; explain_es: string }[];
}

/** Five speakers, one question: choose from 8 options (A–H) what each one says. */
export interface LsMatchOne {
  id: string;
  level: LsLevel;
  title: string;
  context: string;
  question: string;
  speakers: ListeningLine[][];
  options: string[];
  answers: number[];
  explain_es: string[];
}

/** Three speakers, two questions each with 5 options. */
export interface LsMatchTwo {
  id: string;
  level: LsLevel;
  title: string;
  context: string;
  speakers: ListeningLine[][];
  tasks: { question: string; options: string[]; answers: number[] }[];
  explain_es: string[];
}

// ------------------------------------------------------------------ writing --

export interface LsWriting {
  id: string;
  part: 1 | 2;
  title: string;
  /** Part 1: the email the candidate received (with its "From" line). */
  input?: { from: string; subject: string; text: string };
  /** What to do, in English, as on screen. */
  prompt: string;
  /** Three points to cover. */
  points: string[];
  minWords: number;
  /** What a good answer does, in Spanish. */
  tips_es: string[];
  useful: string[];
  model: string;
}

// ------------------------------------------------------------------ speaking --

export interface LsWarmup {
  id: string;
  questions: string[];
}

/** Part 1 — Presentation: talk for one minute on a topic with three points. */
export interface LsPresentation {
  id: string;
  topic: string;
  bullets: string[];
  tips_es: string[];
  useful: string[];
  model: string;
}

/** Part 2 — Summary (of a meeting or tutorial with four key points) and Discussion (3 follow-up questions). */
export interface LsSummary {
  id: string;
  title: string;
  /** "You missed a team meeting. Listen to …" */
  context: string;
  lines: ListeningLine[];
  keyPoints: string[];
  /** The absent colleague's three follow-up questions. */
  questions: string[];
  tips_es: string[];
  useful: string[];
  model: string;
}

/** Part 3 — Recommendation: a friend's needs (text message) and options to recommend from. */
export interface LsRecommendation {
  id: string;
  message: { from: string; text: string };
  /** Three options with their details. */
  options: { name: string; details: string[] }[];
  task: string;
  tips_es: string[];
  useful: string[];
  model: string;
}

/** Part 4 — Argument presentation and evaluation. */
export interface LsArgument {
  id: string;
  statement: string;
  for: string[];
  against: string[];
  tips_es: string[];
  useful: string[];
  model: string;
}
