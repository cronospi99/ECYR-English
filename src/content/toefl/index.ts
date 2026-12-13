import type { ToeflBank, ToeflSection, ToeflTaskId } from './types';
export * from './types';

export interface ToeflTask {
  id: ToeflTaskId;
  section: ToeflSection;
  title: string;
  what_es: string;
  how_es: string;
  icon: string;
  /** Activity kind and skill for progress. */
  skill: 'reading' | 'listening' | 'writing' | 'speaking';
  /** Approximate minutes for one practice set. */
  minutes: number;
}

export const TOEFL_SECTIONS: { id: ToeflSection; title: string; es: string; color: string; icon: string; time: string; items: string }[] = [
  { id: 'reading', title: 'Reading', es: 'Lectura', color: 'var(--blue)', icon: '📖', time: '≈ 30 min', items: '≈ 50 preguntas' },
  { id: 'listening', title: 'Listening', es: 'Escucha', color: 'var(--purple)', icon: '🎧', time: '≈ 29 min', items: '≈ 47 preguntas' },
  { id: 'writing', title: 'Writing', es: 'Escritura', color: 'var(--orange)', icon: '✍️', time: '≈ 23 min', items: '12 tareas' },
  { id: 'speaking', title: 'Speaking', es: 'Habla', color: 'var(--green)', icon: '🎙️', time: '≈ 8 min', items: '11 tareas' },
];

export const TOEFL_TASKS: ToeflTask[] = [
  { id: 'complete-words', section: 'reading', skill: 'reading', icon: '🔤', minutes: 3, title: 'Complete the Words', what_es: 'Completa las letras que faltan en las palabras de un párrafo académico.', how_es: 'La primera oración está completa. Después, una de cada dos palabras pierde su segunda mitad: escribe las letras que faltan.' },
  { id: 'daily-life', section: 'reading', skill: 'reading', icon: '📰', minutes: 3, title: 'Read in Daily Life', what_es: 'Lee textos cotidianos (avisos, correos, horarios, menús) y responde.', how_es: 'Busca la información concreta: horarios, condiciones, quién escribe y para qué.' },
  { id: 'academic-passage', section: 'reading', skill: 'reading', icon: '🏛️', minutes: 8, title: 'Read an Academic Passage', what_es: 'Lee un texto universitario corto y responde cinco preguntas.', how_es: 'Hay preguntas de vocabulario, detalle, EXCEPT, inferencia y propósito del autor.' },
  { id: 'choose-response', section: 'listening', skill: 'listening', icon: '💬', minutes: 4, title: 'Listen and Choose a Response', what_es: 'Escucha una frase corta y elige la respuesta más natural.', how_es: 'La mejor respuesta casi nunca repite las palabras que oíste. Ojo con las trampas de sonido.' },
  { id: 'conversation', section: 'listening', skill: 'listening', icon: '🗣️', minutes: 4, title: 'Listen to a Conversation', what_es: 'Escucha una conversación en el campus y responde.', how_es: 'Atiende al problema, a la solución y a lo que cada persona va a hacer después.' },
  { id: 'announcement', section: 'listening', skill: 'listening', icon: '📢', minutes: 3, title: 'Listen to an Announcement', what_es: 'Escucha un anuncio y responde.', how_es: 'Identifica el propósito, el cambio que se anuncia y lo que se pide a los oyentes.' },
  { id: 'academic-talk', section: 'listening', skill: 'listening', icon: '👩‍🏫', minutes: 5, title: 'Listen to an Academic Talk', what_es: 'Escucha una clase corta y responde.', how_es: 'Anota el tema, los ejemplos y por qué el profesor menciona cada uno.' },
  { id: 'build-sentence', section: 'writing', skill: 'writing', icon: '🧩', minutes: 4, title: 'Build a Sentence', what_es: 'Ordena los bloques para formar una respuesta correcta.', how_es: 'Piensa en el orden sujeto-verbo, las preguntas indirectas y la posición de los adverbios. A veces sobra una palabra.' },
  { id: 'email', section: 'writing', skill: 'writing', icon: '📧', minutes: 7, title: 'Write an Email', what_es: 'Escribe un correo para una situación práctica en 7 minutos.', how_es: 'Cubre los tres puntos en orden, con un tono adecuado. Unas 100–140 palabras.' },
  { id: 'discussion', section: 'writing', skill: 'writing', icon: '🎓', minutes: 10, title: 'Write for an Academic Discussion', what_es: 'Aporta tu opinión a una discusión de clase en 10 minutos.', how_es: 'Toma posición, da una razón nueva con un ejemplo y menciona a un compañero. Unas 100–150 palabras.' },
  { id: 'listen-repeat', section: 'speaking', skill: 'speaking', icon: '🔁', minutes: 3, title: 'Listen and Repeat', what_es: 'Escucha siete frases cada vez más largas y repítelas.', how_es: 'Repite exactamente lo que oíste, con el mismo ritmo. Se califica palabra por palabra.' },
  { id: 'interview', section: 'speaking', skill: 'speaking', icon: '🎤', minutes: 4, title: 'Take an Interview', what_es: 'Responde cuatro preguntas de una entrevista, 45 segundos cada una.', how_es: 'Responde directo, da una razón y un ejemplo, y cierra con una frase.' },
];

export const toeflTask = (id: string | undefined) => TOEFL_TASKS.find((t) => t.id === id);
export const toeflSection = (id: ToeflSection) => TOEFL_SECTIONS.find((s) => s.id === id)!;

const LOADERS: { [K in ToeflTaskId]: () => Promise<{ default: ToeflBank[K] }> } = {
  'complete-words': () => import('./complete-words.json') as Promise<{ default: ToeflBank['complete-words'] }>,
  'daily-life': () => import('./daily-life.json') as Promise<{ default: ToeflBank['daily-life'] }>,
  'academic-passage': () => import('./academic-passage.json') as Promise<{ default: ToeflBank['academic-passage'] }>,
  'choose-response': () => import('./choose-response.json') as Promise<{ default: ToeflBank['choose-response'] }>,
  conversation: () => import('./conversation.json') as Promise<{ default: ToeflBank['conversation'] }>,
  announcement: () => import('./announcement.json') as Promise<{ default: ToeflBank['announcement'] }>,
  'academic-talk': () => import('./academic-talk.json') as Promise<{ default: ToeflBank['academic-talk'] }>,
  'build-sentence': () => import('./build-sentence.json') as Promise<{ default: ToeflBank['build-sentence'] }>,
  email: () => import('./email.json') as Promise<{ default: ToeflBank['email'] }>,
  discussion: () => import('./discussion.json') as Promise<{ default: ToeflBank['discussion'] }>,
  'listen-repeat': () => import('./listen-repeat.json') as Promise<{ default: ToeflBank['listen-repeat'] }>,
  interview: () => import('./interview.json') as Promise<{ default: ToeflBank['interview'] }>,
};

export async function loadToefl<K extends ToeflTaskId>(id: K): Promise<ToeflBank[K]> {
  return (await LOADERS[id]()).default;
}

/** Items per practice set for the tasks whose bank is a flat list of items. */
export const FLAT_SET_SIZE: Partial<Record<ToeflTaskId, number>> = { 'choose-response': 10, 'build-sentence': 10 };

/** A practice set: an id and a title, whatever the task. */
export interface ToeflSetRef {
  id: string;
  title: string;
  /** Item indexes for flat tasks. */
  range?: [number, number];
}

export function setsOf(id: ToeflTaskId, bank: unknown[]): ToeflSetRef[] {
  const size = FLAT_SET_SIZE[id];
  if (size) {
    const out: ToeflSetRef[] = [];
    for (let i = 0; i < bank.length; i += size) out.push({ id: `set-${i / size + 1}`, title: `Set ${i / size + 1}`, range: [i, Math.min(bank.length, i + size)] });
    return out;
  }
  return (bank as { id: string; title?: string; course?: string }[]).map((b) => ({ id: b.id, title: b.title ?? b.course ?? b.id }));
}

/**
 * Practice score → estimated TOEFL band (1–6, half steps). Only an estimate:
 * the real test adapts and weighs tasks differently.
 */
export function bandOf(pct: number): number {
  const steps: [number, number][] = [
    [95, 6],
    [87, 5.5],
    [78, 5],
    [68, 4.5],
    [58, 4],
    [47, 3.5],
    [36, 3],
    [25, 2.5],
    [15, 2],
    [6, 1.5],
  ];
  return steps.find(([min]) => pct >= min)?.[1] ?? 1;
}

/** ETS aligns the 1–6 scale with the CEFR. */
export function cefrOfBand(b: number): string {
  if (b >= 6) return 'C2';
  if (b >= 5) return 'C1';
  if (b >= 4) return 'B2';
  if (b >= 3) return 'B1';
  if (b >= 2) return 'A2';
  return 'A1';
}

export const toeflRef = (task: ToeflTaskId, set: string) => `toefl:${task}:${set}`;
export const wordsIn = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);
