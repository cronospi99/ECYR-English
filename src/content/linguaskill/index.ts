/**
 * Linguaskill practice bank: the task catalogue, lazy loaders (one chunk per
 * file) and the Cambridge English Scale.
 */
import type {
  LsArgument,
  LsCloze,
  LsGapOne,
  LsGappedText,
  LsLevel,
  LsListenOne,
  LsListenSet,
  LsMatchOne,
  LsMatchTwo,
  LsMatching,
  LsNotice,
  LsOpenCloze,
  LsPresentation,
  LsReadText,
  LsRecommendation,
  LsSentenceCompletion,
  LsSummary,
  LsWarmup,
  LsWriting,
} from './types';

export * from './types';

export type LsModule = 'reading' | 'listening' | 'writing' | 'speaking';

export interface LsTask {
  id: string;
  module: LsModule;
  title: string;
  icon: string;
  what_es: string;
  how_es: string;
}

export const LS_MODULES: { id: LsModule; title: string; icon: string; color: string; minutes: string; what_es: string }[] = [
  { id: 'reading', title: 'Reading', icon: '📖', color: 'var(--blue)', minutes: '≈ 40', what_es: 'Adaptativo: las preguntas suben o bajan de nivel según tus respuestas.' },
  { id: 'listening', title: 'Listening', icon: '🎧', color: 'var(--purple)', minutes: '≈ 40', what_es: 'Adaptativo. Cada grabación se escucha dos veces.' },
  { id: 'writing', title: 'Writing', icon: '✍️', color: 'var(--orange)', minutes: '55', what_es: 'Un email (mín. 50 palabras) y un ensayo (mín. 250).' },
  { id: 'speaking', title: 'Speaking', icon: '🎙️', color: 'var(--pink)', minutes: '≈ 16', what_es: 'Presentación, resumen, recomendación y argumentación, grabadas.' },
];

export const LS_TASKS: LsTask[] = [
  { id: 'notice', module: 'reading', title: 'Read and select', icon: '📌', what_es: 'Un aviso, etiqueta, nota o mensaje corto y una pregunta.', how_es: 'Lee el texto corto y elige la opción que dice lo mismo. Fíjate en el propósito del mensaje y en palabras como only, until, must o don’t need to.' },
  { id: 'gap', module: 'reading', title: 'Gapped sentences', icon: '🔤', what_es: 'Una oración con un hueco y opciones de vocabulario.', how_es: 'Lee toda la oración antes de elegir. La palabra correcta debe encajar en significado, colocación y gramática.' },
  { id: 'cloze', module: 'reading', title: 'Multiple-choice gap-fill', icon: '🧩', what_es: 'Un texto con cinco huecos de vocabulario.', how_es: 'Lee el texto completo primero. Las opciones se parecen: la clave suele estar en la palabra que va antes o después del hueco (colocaciones y preposiciones).' },
  { id: 'open-cloze', module: 'reading', title: 'Open gap-fill', icon: '✏️', what_es: 'Un texto con cinco huecos: escribe una palabra en cada uno.', how_es: 'Escribe UNA palabra por hueco. Casi siempre son palabras gramaticales: artículos, preposiciones, auxiliares, pronombres o conectores. Revisa la ortografía.' },
  { id: 'short', module: 'reading', title: 'Short texts', icon: '📰', what_es: 'Un texto breve con dos preguntas.', how_es: 'Ubica en el texto la parte de cada pregunta. Las opciones incorrectas usan palabras del texto con otro sentido.' },
  { id: 'long', module: 'reading', title: 'Extended reading', icon: '📚', what_es: 'Un texto largo con cinco preguntas en orden.', how_es: 'Lee las preguntas y luego el texto por párrafos. Las preguntas siguen el orden del texto; la última suele ser sobre la idea global o la actitud del autor.' },
  { id: 'gapped', module: 'reading', title: 'Missing sentences and paragraphs', icon: '🧱', what_es: 'Vuelve a poner oraciones o párrafos en su lugar.', how_es: 'Busca pistas de cohesión: pronombres (this, they), conectores (however, as a result) y repeticiones de ideas antes y después del hueco. Siempre sobran opciones.' },
  { id: 'matching', module: 'reading', title: 'Multiple-text matching', icon: '🗂️', what_es: 'Cuatro textos cortos y frases que hay que asignar.', how_es: 'Lee primero las frases, luego busca en los cuatro textos. La respuesta dice lo mismo con otras palabras (paráfrasis).' },
  { id: 'one', module: 'listening', title: 'Listen and select', icon: '🔊', what_es: 'Una grabación corta y una pregunta de tres opciones.', how_es: 'Lee la situación y la pregunta antes de escuchar. Se escucha dos veces: en la primera elige, en la segunda confirma.' },
  { id: 'two', module: 'listening', title: 'Short recordings, 2 questions', icon: '🎙️', what_es: 'Una grabación con dos preguntas.', how_es: 'Las preguntas siguen el orden de la grabación. Escucha la intención (por qué, qué opina) y no solo palabras sueltas.' },
  { id: 'five', module: 'listening', title: 'Extended listening', icon: '📻', what_es: 'Una grabación larga con cinco preguntas.', how_es: 'Usa el tiempo antes del audio para leer las cinco preguntas. Si pierdes una, pasa a la siguiente: la segunda escucha sirve para recuperarla.' },
  { id: 'sentence', module: 'listening', title: 'Sentence completion', icon: '📝', what_es: 'Completa cinco oraciones con hasta tres palabras que escuchas.', how_es: 'Escribe las palabras exactas que oyes (máximo tres). Antes de escuchar, piensa qué tipo de palabra falta: número, nombre, lugar…' },
  { id: 'match-one', module: 'listening', title: 'Matching: five speakers', icon: '👥', what_es: 'Cinco personas hablan; elige qué dice cada una.', how_es: 'Hay ocho opciones para cinco personas. Varias personas mencionan ideas de otras opciones: escucha qué dice realmente cada una.' },
  { id: 'match-two', module: 'listening', title: 'Matching: two tasks', icon: '🔀', what_es: 'Tres personas, dos preguntas para cada una.', how_es: 'Responde las dos tareas con la misma escucha: por ejemplo, por qué hicieron algo y qué opinan ahora.' },
  { id: 'email', module: 'writing', title: 'Part 1 · Email', icon: '✉️', what_es: 'Responde un email cubriendo tres puntos (mín. 50 palabras).', how_es: 'Cubre los tres puntos con detalle, usa el registro adecuado (formal o informal según quién escribe) y cierra el email de forma natural.' },
  { id: 'essay', module: 'writing', title: 'Part 2 · Essay', icon: '📄', what_es: 'Un ensayo argumentativo de al menos 250 palabras.', how_es: 'Planea 3 minutos: introducción con tu postura, dos o tres párrafos con razones y ejemplos, una idea contraria con respuesta y una conclusión.' },
  { id: 'speaking-test', module: 'speaking', title: 'Full speaking test', icon: '🎬', what_es: 'Las cinco partes seguidas, como en el examen (≈ 16 min).', how_es: 'Calentamiento sin nota, presentación, resumen de una reunión, preguntas del colega, recomendación y argumentación. Todo se graba.' },
  { id: 'presentation', module: 'speaking', title: 'Part 1 · Presentation', icon: '🗣️', what_es: 'Habla un minuto sobre un tema con tres puntos.', how_es: 'Usa los 30 segundos de preparación para ordenar los tres puntos. Da razones y un ejemplo personal en cada uno.' },
  { id: 'summary', module: 'speaking', title: 'Part 2 · Summary and discussion', icon: '📋', what_es: 'Resume una reunión para un colega y responde sus preguntas.', how_es: 'Toma nota mental de los cuatro puntos clave. Resume con tus palabras (no repitas frases completas) y responde las preguntas con opinión y razones.' },
  { id: 'recommendation', module: 'speaking', title: 'Part 3 · Recommendation', icon: '🤝', what_es: 'Recomienda una de tres opciones según lo que necesita alguien.', how_es: 'Relaciona cada necesidad de la persona con un detalle de las opciones. Recomienda una y explica por qué las otras encajan menos.' },
  { id: 'argument', module: 'speaking', title: 'Part 4 · Argument', icon: '⚖️', what_es: 'Presenta argumentos a favor y en contra y concluye.', how_es: 'Organiza: introducción, dos o tres argumentos a favor, dos o tres en contra y una conclusión con tu postura. Usa conectores de contraste.' },
];

export const lsTask = (id: string) => LS_TASKS.find((t) => t.id === id);
export const lsModule = (id: LsModule) => LS_MODULES.find((m) => m.id === id)!;

export interface LsBank {
  notice: LsNotice[];
  gap: LsGapOne[];
  cloze: LsCloze[];
  'open-cloze': LsOpenCloze[];
  short: LsReadText[];
  long: LsReadText[];
  gapped: LsGappedText[];
  matching: LsMatching[];
  one: LsListenOne[];
  two: LsListenSet[];
  five: LsListenSet[];
  sentence: LsSentenceCompletion[];
  'match-one': LsMatchOne[];
  'match-two': LsMatchTwo[];
  email: LsWriting[];
  essay: LsWriting[];
  warmup: LsWarmup[];
  presentation: LsPresentation[];
  summary: LsSummary[];
  recommendation: LsRecommendation[];
  argument: LsArgument[];
}

const def = <T,>(p: Promise<{ default: unknown }>) => p.then((m) => m.default as T);

const LOADERS: { [K in keyof LsBank]: () => Promise<LsBank[K]> } = {
  notice: () => def(import('./reading-notice.json')),
  gap: () => def(import('./reading-gap.json')),
  cloze: () => def(import('./reading-cloze.json')),
  'open-cloze': () => def(import('./reading-open-cloze.json')),
  short: () => def(import('./reading-short.json')),
  long: () => def(import('./reading-long.json')),
  gapped: () => def(import('./reading-gapped.json')),
  matching: () => def(import('./reading-matching.json')),
  one: () => def(import('./listening-one.json')),
  two: () => def(import('./listening-two.json')),
  five: () => def(import('./listening-five.json')),
  sentence: () => def(import('./listening-sentence.json')),
  'match-one': () => def(import('./listening-match-one.json')),
  'match-two': () => def(import('./listening-match-two.json')),
  email: () => def(import('./writing-email.json')),
  essay: () => def(import('./writing-essay.json')),
  warmup: () => def(import('./speaking-warmup.json')),
  presentation: () => def(import('./speaking-presentation.json')),
  summary: () => def(import('./speaking-summary.json')),
  recommendation: () => def(import('./speaking-recommendation.json')),
  argument: () => def(import('./speaking-argument.json')),
};

export function loadLs<K extends keyof LsBank>(k: K): Promise<LsBank[K]> {
  return LOADERS[k]();
}

export async function loadLsMany<K extends keyof LsBank>(keys: K[]): Promise<Pick<LsBank, K>> {
  const vals = await Promise.all(keys.map((k) => LOADERS[k]()));
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]])) as unknown as Pick<LsBank, K>;
}

// ------------------------------------------------------------ scale --

/** Cambridge English Scale → CEFR, as Linguaskill reports it. */
export const LS_SCALE: { min: number; max: number; cefr: string; label: string }[] = [
  { min: 180, max: 200, cefr: 'C1+', label: 'C1 o superior' },
  { min: 160, max: 179, cefr: 'B2', label: 'B2' },
  { min: 140, max: 159, cefr: 'B1', label: 'B1' },
  { min: 120, max: 139, cefr: 'A2', label: 'A2' },
  { min: 100, max: 119, cefr: 'A1', label: 'A1' },
  { min: 82, max: 99, cefr: '<A1', label: 'Por debajo de A1' },
];

export const lsCefr = (score: number) => (LS_SCALE.find((s) => score >= s.min) ?? LS_SCALE[LS_SCALE.length - 1]!).cefr;
export const lsShow = (score: number) => (score >= 180 ? '180+' : String(Math.round(score)));
/** 82–180 → 0–100, to compare attempts. */
export const lsPct = (score: number) => Math.max(0, Math.min(100, Math.round(((score - 82) / (180 - 82)) * 100)));

/** Centre of each level on the scale; an item's difficulty. */
export const LEVEL_SCORE: Record<LsLevel, number> = { A1: 110, A2: 130, B1: 150, B2: 170, C1: 190 };

/**
 * Score of a performance on one testlet: the level's centre moved by how well
 * it went (60 % right = the centre; all right = +20; none = −30).
 */
export const testletScore = (level: LsLevel, pct: number) => LEVEL_SCORE[level] + (pct >= 0.6 ? ((pct - 0.6) / 0.4) * 20 : ((pct - 0.6) / 0.6) * 30);

/** Final adaptive estimate: later testlets weigh more (the test has homed in). */
export function adaptiveScore(points: { level: LsLevel; pct: number }[]): number {
  if (!points.length) return 82;
  let w = 0;
  let s = 0;
  points.forEach((p, i) => {
    const k = i + 1;
    w += k;
    s += k * testletScore(p.level, p.pct);
  });
  return Math.max(82, Math.min(200, Math.round(s / w)));
}

export const lsRef = (task: string, id: string) => `linguaskill:${task}:${id}`;
