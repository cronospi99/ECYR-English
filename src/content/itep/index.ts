/**
 * iTEP Academic practice. Format from the official iTEP Academic brochure:
 * Grammar 10 min (13 fill-in-the-blank + 12 error identification), Listening
 * 20 min (4 short conversations, 1 conversation, 1 lecture), Reading 20 min
 * (≈250 and ≈450 word passages), Writing 25 min (≈100 words in 5 min, ≈250 word
 * opinion essay in 20 min), Speaking 5 min (45 s and 60 s answers). Every skill
 * and the overall score go from 0 (Beginner) to 6 (Mastery). All texts are
 * original to ECYR English.
 */
import type { ListeningLine, ToeflMcq } from '../toefl/types';

export type ItepMcq = ToeflMcq;
export type { ListeningLine };

export type ItepSection = 'grammar' | 'listening' | 'reading' | 'writing' | 'speaking';

export type ItepTaskId =
  | 'fill-blank'
  | 'error-id'
  | 'short-talks'
  | 'conversation'
  | 'lecture'
  | 'reading-1'
  | 'reading-2'
  | 'writing-1'
  | 'writing-2'
  | 'speaking-1'
  | 'speaking-2';

export interface FillBlankItem {
  id: string;
  /** Has exactly one "___". */
  sentence: string;
  options: string[];
  answer: number;
  explain_es: string;
  level: string;
}

export interface ErrorIdItem {
  id: string;
  /** Four [bracketed] parts are the underlined ones; one of them is wrong. */
  sentence: string;
  answer: number;
  fix: string;
  explain_es: string;
  level: string;
}

export interface ShortTalk {
  id: string;
  lines: ListeningLine[];
  q: ItepMcq;
}

export interface ItepListening {
  id: string;
  title: string;
  discipline?: string;
  context_es: string;
  lines: ListeningLine[];
  questions: ItepMcq[];
}

export interface ItepReading {
  id: string;
  title: string;
  topic: string;
  paragraphs: string[];
  questions: ItepMcq[];
}

export interface ItepWriting {
  id: string;
  title: string;
  prompt: string;
  tips_es: string[];
  plan_es?: string[];
  useful?: string[];
  model: string;
}

export interface ItepSpeaking {
  id: string;
  prompt: string;
  tips_es: string[];
  useful?: string[];
  model: string;
}

export interface ItepBank {
  'fill-blank': FillBlankItem[];
  'error-id': ErrorIdItem[];
  'short-talks': ShortTalk[];
  conversation: ItepListening[];
  lecture: ItepListening[];
  'reading-1': ItepReading[];
  'reading-2': ItepReading[];
  'writing-1': ItepWriting[];
  'writing-2': ItepWriting[];
  'speaking-1': ItepSpeaking[];
  'speaking-2': ItepSpeaking[];
}

export interface ItepTask {
  id: ItepTaskId;
  section: ItepSection;
  part: string;
  title: string;
  what_es: string;
  how_es: string;
  icon: string;
  skill: 'reading' | 'listening' | 'writing' | 'speaking';
  /** Minutes for one practice set, as in the real test. */
  minutes: number;
}

export const ITEP_SECTIONS: { id: ItepSection; title: string; es: string; color: string; icon: string; minutes: number; items: string }[] = [
  { id: 'grammar', title: 'Grammar', es: 'Gramática', color: 'var(--indigo)', icon: '🧠', minutes: 10, items: '25 preguntas' },
  { id: 'listening', title: 'Listening', es: 'Escucha', color: 'var(--purple)', icon: '🎧', minutes: 20, items: '14 preguntas' },
  { id: 'reading', title: 'Reading', es: 'Lectura', color: 'var(--blue)', icon: '📖', minutes: 20, items: '10 preguntas' },
  { id: 'writing', title: 'Writing', es: 'Escritura', color: 'var(--orange)', icon: '✍️', minutes: 25, items: '2 textos' },
  { id: 'speaking', title: 'Speaking', es: 'Habla', color: 'var(--green)', icon: '🎙️', minutes: 5, items: '2 respuestas' },
];

export const ITEP_TASKS: ItepTask[] = [
  { id: 'fill-blank', section: 'grammar', part: 'Part 1', skill: 'reading', icon: '🧩', minutes: 5, title: 'Fill in the Blank', what_es: '13 oraciones con un espacio: elige la palabra o frase que lo completa.', how_es: 'Lee la oración completa antes de mirar las opciones. Fíjate en el tiempo verbal, la concordancia y las palabras que acompañan al espacio.' },
  { id: 'error-id', section: 'grammar', part: 'Part 2', skill: 'reading', icon: '🔎', minutes: 5, title: 'Error Identification', what_es: '12 oraciones con cuatro partes subrayadas: toca la que está mal.', how_es: 'Solo una parte tiene error. Revisa sujeto y verbo, preposiciones, artículos, formas de palabra y estructuras paralelas.' },
  { id: 'short-talks', section: 'listening', part: 'Part 1', skill: 'listening', icon: '💬', minutes: 4, title: 'Short Conversations', what_es: 'Cuatro diálogos cortos de la vida diaria, una pregunta cada uno.', how_es: 'La pregunta aparece después del audio. Atiende al problema, al lugar y a lo que la persona quiere decir de verdad.' },
  { id: 'conversation', section: 'listening', part: 'Part 2', skill: 'listening', icon: '🗣️', minutes: 5, title: 'Conversation', what_es: 'Una conversación de 2 a 3 minutos en la universidad o el trabajo, con 4 preguntas.', how_es: 'Toma notas: quién habla, cuál es el problema, qué opciones mencionan y qué deciden al final.' },
  { id: 'lecture', section: 'listening', part: 'Part 3', skill: 'listening', icon: '👩‍🏫', minutes: 9, title: 'Lecture', what_es: 'Una clase universitaria de unos 4 minutos, con 6 preguntas.', how_es: 'Anota el tema, la estructura y por qué el profesor da cada ejemplo. Las preguntas piden detalle, inferencia y actitud.' },
  { id: 'reading-1', section: 'reading', part: 'Part 1', skill: 'reading', icon: '📄', minutes: 7, title: 'Reading Passage 1', what_es: 'Un texto intermedio de unas 250 palabras, con 4 preguntas.', how_es: 'Lee primero las preguntas y luego busca en el texto. La respuesta casi siempre dice lo mismo con otras palabras.' },
  { id: 'reading-2', section: 'reading', part: 'Part 2', skill: 'reading', icon: '🏛️', minutes: 13, title: 'Reading Passage 2', what_es: 'Un texto académico de unas 450 palabras, con 6 preguntas.', how_es: 'Hay preguntas de idea principal, detalle, vocabulario en contexto, referencia e inferencia. Ubica el párrafo antes de responder.' },
  { id: 'writing-1', section: 'writing', part: 'Task 1', skill: 'writing', icon: '📝', minutes: 5, title: 'Short Writing', what_es: 'Unas 100 palabras sobre un tema personal, en 5 minutos.', how_es: 'Responde la pregunta en la primera oración, da dos detalles concretos y cierra con una frase. Sin introducciones largas.' },
  { id: 'writing-2', section: 'writing', part: 'Task 2', skill: 'writing', icon: '🎓', minutes: 20, title: 'Opinion Essay', what_es: 'Un ensayo de opinión de unas 250 palabras, en 20 minutos.', how_es: 'Toma posición en la introducción, defiéndela con dos razones y ejemplos, reconoce la otra postura y concluye.' },
  { id: 'speaking-1', section: 'speaking', part: 'Part 1', skill: 'speaking', icon: '🎤', minutes: 1, title: 'Personal Question', what_es: 'Una pregunta personal: 15 segundos para preparar y 45 para hablar.', how_es: 'Responde directo, agrega una razón y un ejemplo concreto. Habla sin parar hasta que se acabe el tiempo.' },
  { id: 'speaking-2', section: 'speaking', part: 'Part 2', skill: 'speaking', icon: '⚖️', minutes: 2, title: 'Two Sides of an Issue', what_es: 'Un tema con dos posturas: 30 segundos para preparar y 60 para dar tu opinión.', how_es: 'Elige una postura, da dos razones con ejemplos y menciona por qué la otra te convence menos.' },
];

export const itepTask = (id: string | undefined) => ITEP_TASKS.find((t) => t.id === id);
export const itepSection = (id: ItepSection) => ITEP_SECTIONS.find((s) => s.id === id)!;

const LOADERS: { [K in ItepTaskId]: () => Promise<{ default: unknown }> } = {
  'fill-blank': () => import('./fill-blank.json'),
  'error-id': () => import('./error-id.json'),
  'short-talks': () => import('./short-talks.json'),
  conversation: () => import('./conversation.json'),
  lecture: () => import('./lecture.json'),
  'reading-1': () => import('./reading-1.json'),
  'reading-2': () => import('./reading-2.json'),
  'writing-1': () => import('./writing-1.json'),
  'writing-2': () => import('./writing-2.json'),
  'speaking-1': () => import('./speaking-1.json'),
  'speaking-2': () => import('./speaking-2.json'),
};

export async function loadItep<K extends ItepTaskId>(id: K): Promise<ItepBank[K]> {
  return (await LOADERS[id]()).default as ItepBank[K];
}

/** Items per practice set for the banks that are flat lists (the real test's part sizes). */
export const ITEP_SET_SIZE: Partial<Record<ItepTaskId, number>> = { 'fill-blank': 13, 'error-id': 12, 'short-talks': 4 };

export interface ItepSetRef {
  id: string;
  title: string;
  /** The items of this set, as indexes into the bank. */
  range: [number, number];
}

export function itepSets(id: ItepTaskId, bank: unknown[]): ItepSetRef[] {
  const size = ITEP_SET_SIZE[id] ?? 1;
  const out: ItepSetRef[] = [];
  for (let i = 0; i + size <= bank.length; i += size) {
    const n = i / size + 1;
    const one = bank[i] as { id: string; title?: string; prompt?: string };
    out.push({ id: size > 1 ? `set-${n}` : one.id, title: size > 1 ? `Set ${n}` : one.title ?? one.prompt ?? one.id, range: [i, i + size] });
  }
  return out;
}

/** Full practice tests: one set of every part. */
export const ITEP_MOCKS = 4;

/** Percentage correct → iTEP-style score from 0.0 to 6.0 (an estimate for practice). */
export const itepScore = (pct: number) => Math.round(Math.max(0, Math.min(100, pct)) * 0.6) / 10;

/** iTEP's published alignment of its 0–6 scale with the CEFR. */
export function itepCefr(score: number): string {
  if (score >= 5.5) return 'C2';
  if (score >= 4.5) return 'C1';
  if (score >= 3.5) return 'B2';
  if (score >= 2.5) return 'B1';
  if (score >= 2) return 'A2';
  return 'A1';
}

export const ITEP_LEVELS: { score: string; cefr: string; name: string }[] = [
  { score: '5.5–6.0', cefr: 'C2', name: 'Mastery' },
  { score: '4.5–5.4', cefr: 'C1', name: 'Advanced' },
  { score: '3.5–4.4', cefr: 'B2', name: 'Upper Intermediate' },
  { score: '2.5–3.4', cefr: 'B1', name: 'Intermediate' },
  { score: '2.0–2.4', cefr: 'A2', name: 'Elementary' },
  { score: '0–1.9', cefr: 'A1', name: 'Beginner' },
];

export const itepRef = (task: ItepTaskId | 'mock', set: string) => `itep:${task}:${set}`;

/** "The [has] cat …" → text pieces and the four underlined parts. */
export function splitErrorSentence(s: string): { text: string; part: number | null }[] {
  const out: { text: string; part: number | null }[] = [];
  let part = 0;
  for (const m of s.split(/(\[[^\]]+\])/)) {
    if (!m) continue;
    if (m.startsWith('[')) out.push({ text: m.slice(1, -1), part: part++ });
    else out.push({ text: m, part: null });
  }
  return out;
}
