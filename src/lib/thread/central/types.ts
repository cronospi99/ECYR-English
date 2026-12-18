/**
 * Clase mezclada con tema central (Hilo de la clase v3).
 * Varios estudiantes, cada uno con SU tema (y su nivel), en la misma clase: una historia central
 * y una cadena de preguntas los conectan a todos. Módulo puro (sin React ni red).
 */
import type { CefrLevel } from '../../../content/types';
import type { Dom } from '../types';

export type Pron = 'he' | 'she';
export interface Person {
  name: string;
  pron: Pron;
  /** Con artículo o posesivo: "Rosa's granddaughter". */
  role: string;
  role_es: string;
  age: number;
  /** Adjetivo de estado de hoy: "nervous". */
  feel: string;
  /** Adjetivo de carácter: "friendly". */
  trait: string;
  /** Frase verbal en 3.ª persona: "has curly black hair", "wears red glasses". */
  looks: string;
}
export interface Spot {
  prep: string;
  place: string;
}
/** Un verbo (o frase verbal completa) con todas sus formas. */
export interface Verb {
  base: string;
  s: string;
  ing: string;
  past: string;
  pp: string;
}
export interface Action {
  who: 0 | 1 | 2;
  v: Verb;
  /** Objeto con artículo ("the cake"). */
  obj: string;
  plural?: boolean;
}

export interface ThemeDef {
  id: string;
  title_es: string;
  title_en: string;
  emoji: string;
  doms: Dom[];
  /** Palabras (es/en) del "contexto sugerido por ti" que favorecen este tema. */
  keywords: RegExp;
  premise_en: string;
  premise_es: string;
  /** Frase central de la pizarra. */
  phrase: string;
  /** Pregunta central que todos responden desde su tema. */
  question: string;
  question_es: string;
  cast: [Person, Person, Person];
  /** "at Rosa's house" */
  at: string;
  event: { name: string; day: string; time: string; month: string };
  missing: { name: string; short: string; pron: 'it' | 'he' | 'she'; adj: string; desc: string; last: Spot; found: Spot; decoys: Spot[]; lastBy: 0 | 1 | 2 };
  /** Cosas contables (plural) con su lugar. */
  things: { name: string; spot: Spot; n: string }[];
  /** Incontable: much = 'a lot of' | 'a little' | 'not much'. */
  mass: { name: string; much: 'a lot of' | 'a little' | 'not much'; where: string };
  offers: { thing: string; drink: string; act: string; act2: string };
  routine: { who: 0 | 1 | 2; items: Verb[] };
  actions: Action[];
  before: { when: string; subj: string; v: Verb; then: string };
  can: { who: 0 | 1 | 2; yes: string; no: string };
  compare: { a: string; b: string; er: string; est: string; group: string }[];
  rules: { must: string; mustnt: string; dontHave: string; can: string };
  advice: { who: 0 | 1 | 2; problem: string; should: string; shouldnt: string };
  /** Cláusulas completas: "If {if1}, {will1}." */
  cond: { if1: string; will1: string; zeroIf: string; zeroThen: string; if2: string; would2: string; if3: string; would3: string };
  usedTo: { who: 0 | 1 | 2; base: string };
  likes: { who: 0 | 1 | 2; ing: string; hates: string };
  /** Apertura, problema, búsqueda, ayuda, final (presente simple, nivel A1-A2). */
  beats: [string, string, string, string, string];
  mission: { title: string; task_es: string };
}

/** Tema de un estudiante: un punto gramatical real del libro o texto libre. */
export type SeatTopic =
  | { kind: 'grammar'; level: CefrLevel; unit: number; point: number; name: string; examples: string[] }
  | { kind: 'free'; text: string };

export interface Seat {
  id: string;
  who: string;
  level: CefrLevel;
  topic: SeatTopic;
}

export interface Ladder {
  step: 'Reconoce' | 'Responde' | 'Produce' | 'Pregunta';
  q: string;
  a: string;
}

export interface Route {
  seatId: string;
  family: string;
  label: string;
  role_es: string;
  connect_es: string;
  model: string[];
  ladder: Ladder[];
  mission_en: string;
  success_es: string;
  board: string[];
  /** Conexión genérica (familia desconocida): la UI sugiere la IA. */
  generic?: boolean;
  /** Conexión escrita por la IA. */
  ai?: boolean;
}

export interface Scene {
  id: string;
  /** null = escena para todos (apertura o final). */
  seatId: string | null;
  title: string;
  text: string;
  easy: string;
  everyone?: { q: string; a: string };
}

export interface ChainLink {
  /** Estudiante que habla (id del puesto). */
  fromId?: string;
  from: string;
  to: string | null;
  line: string;
  answer?: string;
  kind: 'relay' | 'ask';
}

export interface FlowStep {
  id: string;
  title: string;
  minutes: number;
  grouping: 'whole' | 'pairs' | 'solo';
  how_es: string;
}

export interface CentralLesson {
  version: 3;
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  duration: number;
  seats: Seat[];
  themeId: string;
  title: string;
  premise_en: string;
  premise_es: string;
  phrase: string;
  question: string;
  question_es: string;
  /** Respuesta modelo de cada estudiante a la pregunta central, con su tema. */
  hookAnswers: Record<string, string>;
  scenes: Scene[];
  routes: Route[];
  chain: ChainLink[];
  mission: { title: string; task_es: string };
  flow: FlowStep[];
  closing: { es: string; lines: Record<string, string> };
  source: 'local' | 'ia';
  variant: number;
  userContext?: string;
}
