/**
 * APTIS General practice bank: the five components, the part catalogue, lazy
 * loaders (one chunk per file), the six full mock tests sliced from the bank
 * and the 0–50 skill scale with an estimated CEFR.
 */
import type { AptisBank, AptisFile, AptisLevel } from './types';

export * from './types';

export type AptisComponent = 'core' | 'reading' | 'listening' | 'writing' | 'speaking';

export interface AptisComponentInfo {
  id: AptisComponent;
  title: string;
  es: string;
  icon: string;
  color: string;
  minutes: number;
  items: string;
  what_es: string;
}

export const APTIS_COMPONENTS: AptisComponentInfo[] = [
  { id: 'core', title: 'Core', es: 'Gramática y vocabulario', icon: '🧩', color: 'var(--indigo)', minutes: 25, items: '25 de gramática + 25 de vocabulario', what_es: 'Obligatorio. Da un puntaje de 0 a 50 que decide los casos dudosos entre dos niveles.' },
  { id: 'reading', title: 'Reading', es: 'Lectura', icon: '📖', color: 'var(--blue)', minutes: 35, items: '4 partes · 29 puntos', what_es: 'De oraciones sueltas a un texto largo de unas 750 palabras: comprensión, cohesión, opiniones y títulos.' },
  { id: 'listening', title: 'Listening', es: 'Escucha', icon: '🎧', color: 'var(--purple)', minutes: 40, items: '4 partes · 25 preguntas', what_es: 'Mensajes cortos, cuatro hablantes, un diálogo de opiniones y dos monólogos. Cada audio se escucha máximo dos veces.' },
  { id: 'writing', title: 'Writing', es: 'Escritura', icon: '✍️', color: 'var(--orange)', minutes: 50, items: '4 partes', what_es: 'Respuestas de 1 a 5 palabras, un texto de 20 a 30, tres respuestas en una red social y dos emails (informal y formal).' },
  { id: 'speaking', title: 'Speaking', es: 'Habla', icon: '🎙️', color: 'var(--pink)', minutes: 12, items: '4 partes grabadas', what_es: 'Preguntas personales, describir una imagen, comparar dos y una charla de dos minutos con un minuto para preparar.' },
];

export const aptisComponent = (id: AptisComponent) => APTIS_COMPONENTS.find((c) => c.id === id)!;

export type AptisPartId =
  | 'core-grammar'
  | 'core-vocab'
  | 'reading-1'
  | 'reading-2'
  | 'reading-3'
  | 'reading-4'
  | 'listening-1'
  | 'listening-2'
  | 'listening-3'
  | 'listening-4'
  | 'writing-1'
  | 'writing-2'
  | 'writing-3'
  | 'writing-4'
  | 'speaking-1'
  | 'speaking-2'
  | 'speaking-3'
  | 'speaking-4';

export interface AptisPart {
  id: AptisPartId;
  component: AptisComponent;
  /** "Part 1", "Grammar"… */
  label: string;
  title: string;
  icon: string;
  file: AptisFile;
  what_es: string;
  how_es: string;
  /** Items shown per practice set (objective parts). */
  perSet?: number;
}

export const APTIS_PARTS: AptisPart[] = [
  { id: 'core-grammar', component: 'core', label: 'Grammar', title: 'Grammar', icon: '🔤', file: 'grammar', perSet: 10, what_es: 'Oraciones y diálogos cortos con un hueco y tres opciones.', how_es: 'Lee la oración completa antes de mirar las opciones. Busca la pista gramatical: el tiempo (yesterday, since, by next year), la palabra que sigue al hueco o el sujeto. En los diálogos, la primera línea da el contexto.' },
  { id: 'core-vocab', component: 'core', label: 'Vocabulary', title: 'Vocabulary', icon: '📚', file: 'vocab', perSet: 2, what_es: 'Grupos de cinco palabras con diez opciones: sinónimos, definiciones, uso en contexto y colocaciones.', how_es: 'Empieza por las que sabes seguro y descarta esas opciones. Sobran cinco palabras: no todas se usan. En colocaciones piensa en qué palabras van juntas de forma natural (heavy traffic, make a decision).' },
  { id: 'reading-1', component: 'reading', label: 'Part 1', title: 'Sentence comprehension', icon: '💬', file: 'reading-sentences', perSet: 1, what_es: 'Un mensaje corto de cinco oraciones; elige la palabra que falta en cada una.', how_es: 'Es la parte más fácil: no te demores. Lee cada oración completa y elige la palabra que tiene sentido y encaja en la gramática.' },
  { id: 'reading-2', component: 'reading', label: 'Part 2', title: 'Text cohesion', icon: '🧱', file: 'reading-order', perSet: 2, what_es: 'Seis oraciones de una historia: la primera está fija, ordena las otras cinco.', how_es: 'Busca pistas de cohesión: pronombres (he, it, this), artículos (a → the), conectores de tiempo (then, after that, finally) y la lógica de los hechos. Arrastra o usa las flechas.' },
  { id: 'reading-3', component: 'reading', label: 'Part 3', title: 'Opinion matching', icon: '🗣️', file: 'reading-opinions', perSet: 1, what_es: 'Cuatro personas opinan sobre un tema; decide quién dice cada una de siete afirmaciones.', how_es: 'Lee primero las siete afirmaciones. Las respuestas son paráfrasis: no busques palabras idénticas sino la misma idea. Una persona puede corresponder a dos afirmaciones.' },
  { id: 'reading-4', component: 'reading', label: 'Part 4', title: 'Long text comprehension', icon: '📰', file: 'reading-long', perSet: 1, what_es: 'Un texto de unas 750 palabras en siete párrafos; elige el título de cada uno entre ocho.', how_es: 'Lee la primera y la última oración de cada párrafo para captar la idea principal. Cuidado con el título que repite palabras del texto sin resumir el párrafo: es la trampa. Sobra uno.' },
  { id: 'listening-1', component: 'listening', label: 'Part 1', title: 'Information recognition', icon: '📞', file: 'listening-info', perSet: 6, what_es: 'Mensajes, avisos y diálogos cortos: identifica un dato concreto (hora, precio, lugar…).', how_es: 'Lee la pregunta antes de escuchar. El audio suele mencionar las tres opciones: la correcta es la información final (un cambio de hora, un precio con descuento). Usa la segunda escucha para confirmar.' },
  { id: 'listening-2', component: 'listening', label: 'Part 2', title: 'Information matching', icon: '👥', file: 'listening-speakers', perSet: 1, what_es: 'Cuatro personas hablan del mismo tema; une a cada una con una de seis frases.', how_es: 'Lee las seis opciones antes de escuchar. Sobran dos, y suelen mencionarse de pasada: escucha la idea principal de cada persona.' },
  { id: 'listening-3', component: 'listening', label: 'Part 3', title: 'Opinion matching', icon: '⚖️', file: 'listening-opinions', perSet: 1, what_es: 'Un hombre y una mujer conversan; decide quién expresa cada opinión: él, ella o ambos.', how_es: 'Atento a cómo reaccionan: “I’m not so sure”, “Exactly”, “That’s true, but…”. Si los dos están de acuerdo, la respuesta es Both.' },
  { id: 'listening-4', component: 'listening', label: 'Part 4', title: 'Monologue comprehension', icon: '📻', file: 'listening-monologues', perSet: 2, what_es: 'Un monólogo largo con dos preguntas sobre la actitud, la opinión o la intención de quien habla.', how_es: 'No buscas datos sueltos sino lo que piensa el hablante. Fíjate en adjetivos de opinión y en contrastes (however, the real problem is…).' },
  { id: 'writing-1', component: 'writing', label: 'Part 1', title: 'Word-level writing', icon: '📝', file: 'writing', what_es: 'Te uniste a un club: responde cinco preguntas con 1 a 5 palabras.', how_es: 'Respuestas cortas y correctas. No hace falta oración completa, pero sí ortografía correcta. Aquí se gana tiempo para la Parte 4.' },
  { id: 'writing-2', component: 'writing', label: 'Part 2', title: 'Short text writing', icon: '🪪', file: 'writing', what_es: 'Escribe de 20 a 30 palabras sobre ti en oraciones completas.', how_es: 'Oraciones completas, conectores simples (and, because, so) y responde exactamente lo que piden. Cuenta las palabras.' },
  { id: 'writing-3', component: 'writing', label: 'Part 3', title: 'Social network answers', icon: '💭', file: 'writing', what_es: 'Responde tres preguntas de otros miembros del club, de 30 a 40 palabras cada una.', how_es: 'Contesta cada pregunta con una idea, una razón y un ejemplo. Tono amable e informal, como en un chat de grupo.' },
  { id: 'writing-4', component: 'writing', label: 'Part 4', title: 'Informal and formal emails', icon: '✉️', file: 'writing', what_es: 'Un email informal a un amigo (40–50 palabras) y uno formal al club (120–150) sobre un cambio.', how_es: 'Cambia el registro: en el informal usa contracciones y expresa cómo te sientes; en el formal, saludo y cierre formales, párrafos, razones y una sugerencia concreta. Es la parte que más pesa.' },
  { id: 'speaking-1', component: 'speaking', label: 'Part 1', title: 'Personal information', icon: '🙋', file: 'speaking', what_es: 'Tres preguntas sobre ti; 30 segundos para cada respuesta.', how_es: 'Responde con dos o tres oraciones: la respuesta, una razón y un detalle. Usa bien los 30 segundos.' },
  { id: 'speaking-2', component: 'speaking', label: 'Part 2', title: 'Describe, express opinion', icon: '🖼️', file: 'speaking', what_es: 'Describe una imagen y responde dos preguntas relacionadas; 45 segundos cada una.', how_es: 'Describe de lo general a lo particular (In this picture I can see…, In the background…). En las preguntas siguientes da tu opinión con razones.' },
  { id: 'speaking-3', component: 'speaking', label: 'Part 3', title: 'Compare two pictures', icon: '🪞', file: 'speaking', what_es: 'Compara dos imágenes y responde dos preguntas; 45 segundos cada una.', how_es: 'Compara, no describas por separado: both pictures show…, whereas…, the main difference is… Luego elige y justifica.' },
  { id: 'speaking-4', component: 'speaking', label: 'Part 4', title: 'Discuss an abstract topic', icon: '🧠', file: 'speaking', what_es: 'Tres preguntas sobre un tema; un minuto para preparar y dos minutos para hablar.', how_es: 'No describas la imagen: responde las tres preguntas en orden con una experiencia, cómo te sentiste y una opinión general. Toma notas en la preparación.' },
];

export const aptisPart = (id: string) => APTIS_PARTS.find((p) => p.id === id);

// ------------------------------------------------------------ loaders --

const def = <T,>(p: Promise<{ default: unknown }>) => p.then((m) => m.default as T);

const LOADERS: { [K in AptisFile]: () => Promise<AptisBank[K]> } = {
  grammar: () => def(import('./grammar.json')),
  vocab: () => def(import('./vocab.json')),
  'reading-sentences': () => def(import('./reading-sentences.json')),
  'reading-order': () => def(import('./reading-order.json')),
  'reading-opinions': () => def(import('./reading-opinions.json')),
  'reading-long': () => def(import('./reading-long.json')),
  'listening-info': () => def(import('./listening-info.json')),
  'listening-speakers': () => def(import('./listening-speakers.json')),
  'listening-opinions': () => def(import('./listening-opinions.json')),
  'listening-monologues': () => def(import('./listening-monologues.json')),
  writing: () => def(import('./writing.json')),
  speaking: () => def(import('./speaking.json')),
};

export function loadAptis<K extends AptisFile>(k: K): Promise<AptisBank[K]> {
  return LOADERS[k]();
}

export async function loadAptisMany<K extends AptisFile>(keys: K[]): Promise<Pick<AptisBank, K>> {
  const vals = await Promise.all(keys.map((k) => LOADERS[k]()));
  return Object.fromEntries(keys.map((k, i) => [k, vals[i]])) as unknown as Pick<AptisBank, K>;
}

export const COMPONENT_FILES: Record<AptisComponent, AptisFile[]> = {
  core: ['grammar', 'vocab'],
  reading: ['reading-sentences', 'reading-order', 'reading-opinions', 'reading-long'],
  listening: ['listening-info', 'listening-speakers', 'listening-opinions', 'listening-monologues'],
  writing: ['writing'],
  speaking: ['speaking'],
};

// ------------------------------------------------------------ mocks --

export const APTIS_MOCKS = 6;

const LEVEL_ORDER: Record<AptisLevel, number> = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };
const byLevel = <T extends { level: AptisLevel }>(xs: T[]) => [...xs].sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
const pick = <T,>(xs: T[], i: number) => (xs[i] ? [xs[i]!] : []);

export interface AptisMock {
  n: number;
  grammar: AptisBank['grammar'];
  vocab: AptisBank['vocab'];
  r1: AptisBank['reading-sentences'];
  r2: AptisBank['reading-order'];
  r3: AptisBank['reading-opinions'];
  r4: AptisBank['reading-long'];
  l1: AptisBank['listening-info'];
  l2: AptisBank['listening-speakers'];
  l3: AptisBank['listening-opinions'];
  l4: AptisBank['listening-monologues'];
  writing?: AptisBank['writing'][number];
  speaking?: AptisBank['speaking'][number];
}

/** Mock n (0-based) as slices of the bank; each part rises in difficulty, as in the real test. */
export function aptisMock(bank: Partial<AptisBank>, n: number): AptisMock {
  return {
    n,
    grammar: byLevel((bank.grammar ?? []).slice(25 * n, 25 * n + 25)),
    vocab: byLevel((bank.vocab ?? []).slice(5 * n, 5 * n + 5)),
    r1: pick(bank['reading-sentences'] ?? [], n),
    r2: byLevel([...pick(bank['reading-order'] ?? [], 2 * n), ...pick(bank['reading-order'] ?? [], 2 * n + 1)]),
    r3: pick(bank['reading-opinions'] ?? [], n),
    r4: pick(bank['reading-long'] ?? [], n),
    l1: byLevel((bank['listening-info'] ?? []).slice(13 * n, 13 * n + 13)),
    l2: pick(bank['listening-speakers'] ?? [], n),
    l3: pick(bank['listening-opinions'] ?? [], n),
    l4: byLevel([...pick(bank['listening-monologues'] ?? [], 2 * n), ...pick(bank['listening-monologues'] ?? [], 2 * n + 1)]),
    writing: bank.writing?.[n],
    speaking: bank.speaking?.[n],
  };
}

/** How many complete mocks the bank holds (a mock needs every objective part). */
export function mocksAvailable(bank: Partial<AptisBank>): number {
  let n = 0;
  while (n < APTIS_MOCKS) {
    const m = aptisMock(bank, n);
    if (m.grammar.length < 25 || m.vocab.length < 5 || !m.r1.length || m.r2.length < 2 || !m.r3.length || !m.r4.length || m.l1.length < 13 || !m.l2.length || !m.l3.length || m.l4.length < 2) break;
    n++;
  }
  return n;
}

// ------------------------------------------------------------ scale --

/** Skill score 0–50 → CEFR. APTIS does not publish fixed cut scores: these are practice estimates. */
export const APTIS_SCALE: { min: number; cefr: string; label: string; color: string }[] = [
  { min: 46, cefr: 'C', label: 'C (C1 o C2)', color: 'var(--green)' },
  { min: 38, cefr: 'B2', label: 'B2', color: 'var(--teal)' },
  { min: 26, cefr: 'B1', label: 'B1', color: 'var(--blue)' },
  { min: 16, cefr: 'A2', label: 'A2', color: 'var(--orange)' },
  { min: 8, cefr: 'A1', label: 'A1', color: 'var(--pink)' },
  { min: 0, cefr: 'A0', label: 'A0 (por debajo de A1)', color: 'var(--red)' },
];

export const aptisBand = (score: number) => APTIS_SCALE.find((s) => score >= s.min) ?? APTIS_SCALE[APTIS_SCALE.length - 1]!;
export const aptisCefr = (score: number) => aptisBand(score).cefr;
/** Correct / total → 0–50. */
export const to50 = (pct: number) => Math.max(0, Math.min(50, Math.round(pct * 50)));

const CEFR_RANK = ['A0', 'A1', 'A2', 'B1', 'B2', 'C'];

/**
 * Overall CEFR: only with the four skills. The average of the four skill
 * scores sets the level; when it is within 2 points of a cut-off, a strong
 * Core (≥ 36) pushes it up and a weak one (< 20) keeps it down.
 */
export function aptisOverall(skills: Partial<Record<'reading' | 'listening' | 'writing' | 'speaking', number>>, core?: number): { score: number; cefr: string } | null {
  const vals = (['reading', 'listening', 'writing', 'speaking'] as const).map((k) => skills[k]);
  if (vals.some((v) => v === undefined)) return null;
  const avg = (vals as number[]).reduce((a, b) => a + b, 0) / 4;
  const score = Math.round(avg);
  let cefr = aptisCefr(score);
  if (core !== undefined) {
    const next = APTIS_SCALE.slice().reverse().find((s) => s.min > avg);
    const cur = aptisBand(score);
    if (next && next.min - avg <= 2 && core >= 36) cefr = next.cefr;
    else if (avg - cur.min <= 1 && core < 20 && cur.min > 0) cefr = CEFR_RANK[Math.max(0, CEFR_RANK.indexOf(cur.cefr) - 1)]!;
  }
  return { score, cefr };
}

export const aptisRef = (part: string, id: string) => `aptis:${part}:${id}`;
export const aptisMockRef = (n: number, what = 'full') => `aptis:mock:${n + 1}:${what}`;
