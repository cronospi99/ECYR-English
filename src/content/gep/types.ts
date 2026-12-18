/**
 * GEP English Exams practice (Global Language Training; accredited in Colombia by
 * the Ministry of Education). Level exams A1–C1 with Listening, Reading and
 * Language Use (auto-marked, 0–100 each; 100 questions in 100 minutes) and, in
 * the extended version, Writing and Speaking marked against CEFR rubrics.
 * Results: 90–100 pass with distinction, 80–89 merit, 70–79 pass, ≤ 69 not yet.
 * GEP does not publish how the 100 questions split by section: the split here
 * (25 + 25 + 50) is ECYR English's. Every text, script and question is original.
 */
import type { ListeningLine } from '../toefl/types';

export type { ListeningLine };

export type GepLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const GEP_LEVELS: GepLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

export interface GepQ {
  id: string;
  q: string;
  /** 3 or 4 options. */
  options: string[];
  answer: number;
  explain_es: string;
  /** What it tests: gist, detail, inference, attitude, vocabulary, reference, grammar, function… */
  focus?: string;
}

export interface GepListeningItem {
  id: string;
  /** Shown and read before the audio: "You will hear two friends planning a weekend." */
  context: string;
  lines: ListeningLine[];
  questions: GepQ[];
}

export interface GepListeningPart {
  id: string;
  title: string;
  instructions: string;
  items: GepListeningItem[];
}

export interface GepReadingText {
  id: string;
  title: string;
  genre: string;
  /** Paragraphs separated by a blank line ("\n\n"); short texts may use "\n" for lines. */
  text: string;
  questions: GepQ[];
}

export interface GepReadingPart {
  id: string;
  title: string;
  instructions: string;
  texts: GepReadingText[];
}

export interface GepCloze {
  id: string;
  title: string;
  /** Gaps marked {1}…{n}, numbered from 1 inside each text. */
  text: string;
  gaps: { id: string; options: string[]; answer: number; explain_es: string }[];
}

export interface GepLanguagePart {
  id: string;
  title: string;
  instructions: string;
  kind: 'sentences' | 'cloze';
  /** kind "sentences": each q has exactly one "___". */
  items?: GepQ[];
  /** kind "cloze". */
  texts?: GepCloze[];
}

export interface GepWriting {
  id: string;
  task: 1 | 2;
  title: string;
  /** email, message, story, article, review, essay, report… */
  genre: string;
  prompt: string;
  points: string[];
  minWords: number;
  maxWords: number;
  minutes: number;
  tips_es: string[];
  useful: string[];
  model: string;
}

export interface GepSpeakingPart {
  id: string;
  part: 1 | 2 | 3;
  title: string;
  kind: 'interview' | 'longTurn' | 'discussion';
  instructions_es: string;
  /** interview and discussion: the examiner's questions. */
  questions?: string[];
  /** longTurn: what to talk about. */
  topic?: string;
  bullets?: string[];
  /** Seconds to prepare (0 = none) and to answer each question (or the whole long turn). */
  prep: number;
  talk: number;
  tips_es: string[];
  useful: string[];
  model: string;
}

export interface GepTest {
  level: GepLevel;
  title: string;
  listening: GepListeningPart[];
  reading: GepReadingPart[];
  languageUse: GepLanguagePart[];
  writing: GepWriting[];
  speaking: GepSpeakingPart[];
}
