/**
 * APTIS General (British Council) practice bank. Formats follow the official
 * test overview: Core (grammar + vocabulary), Reading, Listening, Writing and
 * Speaking. Every text, recording and question is original to ECYR English.
 */
import type { ListeningLine } from '@/content/toefl/types';

export type AptisLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export interface AptisChoice {
  q: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** Core · Grammar: a sentence or a two-line exchange with one gap (___) and three options. */
export interface AptisGrammar {
  id: string;
  level: AptisLevel;
  /** One gap written as ___ ; "\n" separates the lines of a short dialogue. */
  sentence: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** Core · Vocabulary: five prompts share ten options. */
export interface AptisVocab {
  id: string;
  level: AptisLevel;
  type: 'synonym' | 'definition' | 'usage' | 'collocation';
  instruction: string;
  prompts: string[];
  options: string[];
  /** Index in options for each prompt. */
  answers: number[];
  explain_es: string[];
}

/** Reading Part 1 · Sentence comprehension: a short message with five gaps. */
export interface AptisReadSentences {
  id: string;
  level: AptisLevel;
  title: string;
  greeting: string;
  sentences: { text: string; options: string[]; answer: number; explain_es: string }[];
  signoff: string;
}

/** Reading Part 2 · Text cohesion: six sentences in the right order; the first is given. */
export interface AptisReadOrder {
  id: string;
  level: AptisLevel;
  title: string;
  sentences: string[];
  explain_es: string;
}

/** Reading Part 3 · Opinion matching: four people, seven statements. */
export interface AptisReadOpinions {
  id: string;
  level: AptisLevel;
  topic: string;
  question: string;
  people: { name: string; text: string }[];
  statements: { text: string; answer: number; explain_es: string }[];
}

/** Reading Part 4 · Long text comprehension: seven paragraphs, eight headings. */
export interface AptisReadLong {
  id: string;
  level: AptisLevel;
  title: string;
  paragraphs: string[];
  headings: string[];
  /** Heading index for each paragraph. */
  answers: number[];
  explain_es: string[];
}

/** Listening Part 1 · Information recognition: one short recording, one question. */
export interface AptisListenInfo {
  id: string;
  level: AptisLevel;
  context: string;
  lines: ListeningLine[];
  q: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** Listening Part 2 · Information matching: four speakers, six options. */
export interface AptisListenSpeakers {
  id: string;
  level: AptisLevel;
  topic: string;
  question: string;
  speakers: { name: string; voice: 'female' | 'male'; text: string }[];
  options: string[];
  /** Option index for each speaker. */
  answers: number[];
  explain_es: string[];
}

/** Listening Part 3 · Opinion matching: a man and a woman discuss a topic. */
export interface AptisListenOpinions {
  id: string;
  level: AptisLevel;
  topic: string;
  context: string;
  lines: ListeningLine[];
  /** 0 = the man, 1 = the woman, 2 = both. */
  statements: { text: string; answer: 0 | 1 | 2; explain_es: string }[];
}

/** Listening Part 4 · Monologue comprehension: one speaker, two questions. */
export interface AptisListenMonologue {
  id: string;
  level: AptisLevel;
  context: string;
  lines: ListeningLine[];
  questions: AptisChoice[];
}

/** Writing: the four parts share one club or community theme. */
export interface AptisWritingSet {
  id: string;
  club: string;
  part1: { questions: string[]; models: string[] };
  part2: { prompt: string; model: string };
  part3: { questions: { from: string; text: string }[]; models: string[] };
  part4: { situation: string; informal: { prompt: string; model: string }; formal: { prompt: string; model: string } };
  useful: string[];
}

export interface AptisPicture {
  image: string;
  alt: string;
}

/** Speaking: four parts around one theme. */
export interface AptisSpeakingSet {
  id: string;
  theme: string;
  part1: { questions: string[]; models: string[] };
  part2: AptisPicture & { questions: string[]; model: string };
  part3: { pictures: AptisPicture[]; questions: string[]; model: string };
  part4: AptisPicture & { questions: string[]; model: string };
  useful: string[];
}

export interface AptisBank {
  grammar: AptisGrammar[];
  vocab: AptisVocab[];
  'reading-sentences': AptisReadSentences[];
  'reading-order': AptisReadOrder[];
  'reading-opinions': AptisReadOpinions[];
  'reading-long': AptisReadLong[];
  'listening-info': AptisListenInfo[];
  'listening-speakers': AptisListenSpeakers[];
  'listening-opinions': AptisListenOpinions[];
  'listening-monologues': AptisListenMonologue[];
  writing: AptisWritingSet[];
  speaking: AptisSpeakingSet[];
}

export type AptisFile = keyof AptisBank;
