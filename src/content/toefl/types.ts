/**
 * TOEFL iBT practice (format used since January 2026): four sections,
 * twelve task types, scores 1–6. All texts are original to ECYR English.
 */
export type ToeflSection = 'reading' | 'listening' | 'writing' | 'speaking';

export type ToeflTaskId =
  | 'complete-words'
  | 'daily-life'
  | 'academic-passage'
  | 'choose-response'
  | 'conversation'
  | 'announcement'
  | 'academic-talk'
  | 'build-sentence'
  | 'email'
  | 'discussion'
  | 'listen-repeat'
  | 'interview';

export interface ToeflMcq {
  q: string;
  options: string[];
  answer: number;
  explain_es: string;
}

/** A paragraph; the first sentence stays whole, then words lose their second half (see completeWords.ts). */
export interface CompleteWordsSet {
  id: string;
  title: string;
  topic: string;
  text: string;
}

export interface DailyLifeSet {
  id: string;
  title: string;
  genre: 'email' | 'notice' | 'ad' | 'schedule' | 'menu' | 'message' | 'web' | 'form';
  /** Plain text; "\n" separates lines. */
  text: string;
  questions: ToeflMcq[];
}

export interface AcademicPassage {
  id: string;
  title: string;
  discipline: string;
  paragraphs: string[];
  questions: ToeflMcq[];
}

export interface ChooseResponseItem {
  id: string;
  prompt: string;
  voice: 'female' | 'male';
  options: string[];
  answer: number;
  explain_es: string;
}

export interface ListeningLine {
  /** Character name; empty for a single narrator. */
  speaker: string;
  voice: 'female' | 'male';
  text: string;
}

export interface ListeningSet {
  id: string;
  title: string;
  /** One line in Spanish that sets the scene ("Dos estudiantes hablan de…"). */
  context_es: string;
  lines: ListeningLine[];
  questions: ToeflMcq[];
}

export interface BuildSentenceItem {
  id: string;
  /** What the other person says. */
  prompt: string;
  /** Fixed words before the blanks, if any. */
  start?: string;
  /** The chunks in the correct order. */
  answer: string[];
  /** Punctuation that closes the sentence. */
  end: string;
  /** One word that does not belong, if any. */
  extra?: string;
  explain_es: string;
}

export interface EmailTask {
  id: string;
  title: string;
  situation: string;
  to: string;
  bullets: string[];
  model: string;
  tips_es: string[];
}

export interface DiscussionTask {
  id: string;
  course: string;
  professor: string;
  posts: { name: string; text: string }[];
  model: string;
  tips_es: string[];
}

export interface ListenRepeatSet {
  id: string;
  title: string;
  context: string;
  sentences: string[];
}

export interface InterviewSet {
  id: string;
  title: string;
  intro: string;
  questions: string[];
  ideas_es: string[];
}

export interface ToeflBank {
  'complete-words': CompleteWordsSet[];
  'daily-life': DailyLifeSet[];
  'academic-passage': AcademicPassage[];
  'choose-response': ChooseResponseItem[];
  conversation: ListeningSet[];
  announcement: ListeningSet[];
  'academic-talk': ListeningSet[];
  'build-sentence': BuildSentenceItem[];
  email: EmailTask[];
  discussion: DiscussionTask[];
  'listen-repeat': ListenRepeatSet[];
  interview: InterviewSet[];
}
