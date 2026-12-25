/**
 * Preguntas de Find Them! realista. Cada pregunta describe a UNA sola persona de la multitud con cláusulas en inglés
 * ("the woman who is taking a photo near the fountain") y su traducción. La descripción se elige para que solo
 * encaje con esa persona entre todas las del mapa; las primeras preguntas de cada mapa son más fáciles (oficios,
 * niños) y las últimas exigen fijarse bien (persona común + acción + lugar).
 */
import type { CharacterInfo, CharacterRole } from '@/lib/characters';
import type { Action, Agent } from './crowd';
import type { MapSpec, Place } from './world/types';

type Noun = 'woman' | 'man' | 'girl' | 'boy' | CharacterRole;

const ROLE: Record<CharacterRole, { en: string; enA: string; f: string; m: string; fa: string; ma: string }> = {
  doctor: { en: 'doctor', enA: 'a doctor', f: 'la doctora', m: 'el doctor', fa: 'una doctora', ma: 'un doctor' },
  nurse: { en: 'nurse', enA: 'a nurse', f: 'la enfermera', m: 'el enfermero', fa: 'una enfermera', ma: 'un enfermero' },
  police: { en: 'police officer', enA: 'a police officer', f: 'la policía', m: 'el policía', fa: 'una policía', ma: 'un policía' },
  chef: { en: 'chef', enA: 'a chef', f: 'la chef', m: 'el chef', fa: 'una chef', ma: 'un chef' },
  construction: { en: 'construction worker', enA: 'a construction worker', f: 'la obrera', m: 'el obrero', fa: 'una obrera', ma: 'un obrero' },
  firefighter: { en: 'firefighter', enA: 'a firefighter', f: 'la bombera', m: 'el bombero', fa: 'una bombera', ma: 'un bombero' },
  gardener: { en: 'gardener', enA: 'a gardener', f: 'la jardinera', m: 'el jardinero', fa: 'una jardinera', ma: 'un jardinero' },
  business: { en: 'businessperson', enA: 'a businessperson', f: 'la mujer de negocios', m: 'el hombre de negocios', fa: 'una mujer de negocios', ma: 'un hombre de negocios' },
  athlete: { en: 'athlete', enA: 'an athlete', f: 'la deportista', m: 'el deportista', fa: 'una deportista', ma: 'un deportista' },
  pilot: { en: 'pilot', enA: 'a pilot', f: 'la piloto', m: 'el piloto', fa: 'una piloto', ma: 'un piloto' },
};
const BASIC: Record<'woman' | 'man' | 'girl' | 'boy', { en: string; enA: string; es: string; esA: string }> = {
  woman: { en: 'woman', enA: 'a woman', es: 'la mujer', esA: 'una mujer' },
  man: { en: 'man', enA: 'a man', es: 'el hombre', esA: 'un hombre' },
  girl: { en: 'girl', enA: 'a girl', es: 'la niña', esA: 'una niña' },
  boy: { en: 'boy', enA: 'a boy', es: 'el niño', esA: 'un niño' },
};

/** Frase de cada acción; `f` = forma femenina en español cuando cambia. */
const ACTION: Record<Action, { en: string; es: string; esF?: string }> = {
  walking: { en: 'is walking', es: 'está caminando' },
  running: { en: 'is running', es: 'está corriendo' },
  sitting: { en: 'is sitting on a bench', es: 'está sentado en una banca', esF: 'está sentada en una banca' },
  phone: { en: 'is looking at a phone', es: 'está mirando el celular' },
  photo: { en: 'is taking a photo', es: 'está tomando una foto' },
  talking: { en: 'is talking', es: 'está hablando' },
  listening: { en: 'is listening', es: 'está escuchando' },
  waving: { en: 'is waving', es: 'está saludando con la mano' },
  clapping: { en: 'is clapping', es: 'está aplaudiendo' },
  dancing: { en: 'is dancing', es: 'está bailando' },
  laughing: { en: 'is laughing', es: 'se está riendo' },
  stretching: { en: 'is stretching', es: 'se está estirando' },
  waiting: { en: 'is waiting', es: 'está esperando' },
  lookingAround: { en: 'is looking around', es: 'está mirando alrededor' },
  coffee: { en: 'is drinking coffee', es: 'está tomando café' },
  iceCream: { en: 'is eating an ice cream', es: 'está comiendo un helado' },
  umbrella: { en: 'is holding an umbrella', es: 'está sosteniendo un paraguas' },
  reading: { en: 'is reading a book', es: 'está leyendo un libro' },
  balloons: { en: 'is holding balloons', es: 'está sosteniendo globos' },
  pointing: { en: 'is pointing', es: 'está señalando' },
  cheering: { en: 'is cheering', es: 'está celebrando' },
};
/** Lugares donde "sentado" ya dice dónde: no se repite "en una banca". */
const SEAT_PLACES = new Set(['bench', 'picnic', 'sofa', 'armchair']);

export interface Description { noun: Noun; action: Action; place: string | null }
export interface Question {
  target: number;
  desc: Description;
  en: string;
  es: string;
  /** Solo la parte "the woman who…" / "la mujer que…", para el acierto. */
  enShort: string;
  esShort: string;
  difficulty: number;
}

const baseNoun = (i: CharacterInfo): 'woman' | 'man' | 'girl' | 'boy' => (i.child ? (i.gender === 'f' ? 'girl' : 'boy') : i.gender === 'f' ? 'woman' : 'man');

/** ¿Encaja la persona con el sustantivo? "woman" incluye a las mujeres con oficio (una doctora también es mujer). */
function nounFits(n: Noun, i: CharacterInfo): boolean {
  if (n === 'woman' || n === 'man' || n === 'girl' || n === 'boy') return baseNoun(i) === n;
  return i.role === n;
}

function fits(d: Description, a: Agent): boolean {
  return nounFits(d.noun, a.info) && a.action === d.action && (d.place === null || a.place === d.place);
}

/**
 * Acciones que de lejos se ven casi igual: quien espera de pie también mira alrededor o parece escuchar, y en una
 * pareja que conversa los dos "están hablando". Si dos personas solo se diferencian en esto, la pista no vale.
 */
const LOOKALIKE: Partial<Record<Action, readonly Action[]>> = {
  waiting: ['lookingAround', 'listening'],
  lookingAround: ['waiting', 'listening'],
  listening: ['waiting', 'lookingAround', 'talking'],
  talking: ['listening'],
};
/** A esta distancia (m) de un sitio con nombre, cualquiera diría que la persona está allí. */
const NEAR_PLACE = 2.1;

/** ¿Un estudiante podría decir, con razón, que la persona `b` es la de la pista? (más amplio que `fits`). */
function couldBe(d: Description, b: Agent, map: MapInfo): boolean {
  if (!nounFits(d.noun, b.info)) return false;
  if (b.action !== d.action && !LOOKALIKE[d.action]?.includes(b.action)) return false;
  if (d.place === null || b.place === d.place) return true;
  // sentados: el asiento manda (quien está en el sillón no está "en el sofá", aunque queden cerca)
  if (b.action === 'sitting' || b.moving) return false;
  return [...map.spots, ...map.pairs.flat()].some((s) => s.place === d.place && Math.hypot(s.x - b.x, s.z - b.z) < NEAR_PLACE);
}

/** Lo que las preguntas necesitan saber del escenario. */
export type MapInfo = Pick<MapSpec, 'places' | 'spots' | 'pairs'>;

function nounText(n: Noun, gender: 'f' | 'm', indefinite: boolean) {
  if (n in BASIC) { const b = BASIC[n as keyof typeof BASIC]; return { en: indefinite ? b.enA : `the ${b.en}`, es: indefinite ? b.esA : b.es }; }
  const r = ROLE[n as CharacterRole];
  return { en: indefinite ? r.enA : `the ${r.en}`, es: indefinite ? (gender === 'f' ? r.fa : r.ma) : gender === 'f' ? r.f : r.m };
}

function actionText(d: Description, gender: 'f' | 'm') {
  const a = ACTION[d.action];
  if (d.action === 'sitting' && d.place && SEAT_PLACES.has(d.place)) return { en: 'is sitting', es: gender === 'f' ? 'está sentada' : 'está sentado' };
  return { en: a.en, es: gender === 'f' && a.esF ? a.esF : a.es };
}

/** "the woman who is taking a photo near the fountain" / "la mujer que está tomando una foto cerca de la fuente". */
export function describe(d: Description, gender: 'f' | 'm', places: Place[], indefinite = false) {
  const n = nounText(d.noun, gender, indefinite);
  const a = actionText(d, gender);
  const p = d.place ? places.find((x) => x.id === d.place) : undefined;
  return { en: `${n.en} who ${a.en}${p ? ` ${p.en}` : ''}`, es: `${n.es} que ${a.es}${p ? ` ${p.es}` : ''}` };
}

/** "Encuentra a la mujer…" con la contracción "al" cuando toca. */
const encuentra = (s: string) => (s.startsWith('el ') ? `Encuentra al ${s.slice(3)}` : `Encuentra a ${s}`);

/** Texto para cuando tocan a otra persona: "No, that's a man who is dancing." */
export function feedback(a: Agent, places: Place[]) {
  const d: Description = { noun: a.info.role ?? baseNoun(a.info), action: a.action, place: a.place };
  const t = describe(d, a.info.gender, places, true);
  return { en: `No, that's ${t.en}.`, es: `No, ese es ${t.es}.`.replace('ese es una', 'esa es una') };
}

/** Todas las descripciones posibles de una persona, de la más corta a la más completa. */
function candidates(a: Agent): Description[] {
  const nouns: Noun[] = a.info.role ? [a.info.role, baseNoun(a.info)] : [baseNoun(a.info)];
  const out: Description[] = [];
  // sentado en un sofá o sillón: siempre se dice dónde (sin lugar, "sitting" se lee "on a bench")
  const placeNeeded = a.action === 'sitting' && !!a.place && SEAT_PLACES.has(a.place) && a.place !== 'bench' && a.place !== 'picnic';
  for (const noun of nouns) {
    if (!placeNeeded) out.push({ noun, action: a.action, place: null });
    if (a.place) out.push({ noun, action: a.action, place: a.place });
  }
  return out;
}

function difficultyOf(d: Description, a: Agent): number {
  let k = 0;
  if (d.noun === 'woman' || d.noun === 'man') k += 2;
  else if (d.noun === 'girl' || d.noun === 'boy') k += 1;
  if (a.moving) k += 1; // hay que seguirlo con la vista
  if (d.place) k += 0.5; // más que leer
  if (d.action === 'talking' || d.action === 'listening' || d.action === 'waiting' || d.action === 'lookingAround') k += 0.5; // acciones sutiles
  return k;
}

/**
 * Arma `count` preguntas para la multitud dada, de fácil a difícil, sin repetir persona.
 * `used` son índices que ya se preguntaron (no se repiten en el mismo mapa).
 */
export function makeQuestions(agents: Agent[], map: MapInfo, count: number, rand: () => number, used = new Set<number>()): Question[] {
  const pool: Question[] = [];
  for (const a of agents) {
    if (used.has(a.idx)) continue;
    for (const d of candidates(a)) {
      if (agents.some((b) => b !== a && couldBe(d, b, map))) continue;
      const t = describe(d, a.info.gender, map.places);
      pool.push({
        target: a.idx, desc: d, difficulty: difficultyOf(d, a) + rand() * 0.6,
        enShort: t.en,
        esShort: t.es,
        en: `Find ${t.en}.`,
        es: `${encuentra(t.es)}.`,
      });
      break; // la descripción más corta que funciona
    }
  }
  pool.sort((x, y) => x.difficulty - y.difficulty);
  const out: Question[] = [];
  const taken = new Set<number>();
  const actions = new Map<Action, number>();
  for (let i = 0; i < count && pool.length; i++) {
    // apunta a una dificultad creciente a lo largo de las preguntas
    const want = pool.length === 1 ? 0 : Math.round((i / Math.max(1, count - 1)) * (pool.length - 1));
    let best = -1, bestScore = Infinity;
    pool.forEach((q, j) => {
      if (taken.has(q.target)) return;
      const repeat = actions.get(q.desc.action) ?? 0; // variedad de verbos
      const s = Math.abs(j - want) + repeat * pool.length * 0.25;
      if (s < bestScore) { bestScore = s; best = j; }
    });
    if (best < 0) break;
    const q = pool[best];
    taken.add(q.target);
    actions.set(q.desc.action, (actions.get(q.desc.action) ?? 0) + 1);
    out.push(q);
  }
  return out;
}

/** Para las pruebas: ¿cuántas personas encajan con la descripción? */
export const countMatches = (d: Description, agents: Agent[]) => agents.filter((a) => fits(d, a)).length;
/** Para las pruebas: ¿cuántas personas podrían pasar por la de la pista a simple vista? */
export const countCouldBe = (d: Description, agents: Agent[], map: MapInfo) => agents.filter((a) => couldBe(d, a, map)).length;
