/**
 * "Find Them!" — preset "A1 · Clases 37–38 (Unit 9: What do they look like?)". Fuente: docs/spec-find-them-unit9.md.
 * Pura (sin React ni three.js): cláusulas cerradas, generador con solver de unicidad, plantillas T1–T6 + bonus
 * familiar, feedback ES, calentamiento y motor del modo "Guess who".
 * Los niveles normales NO pasan por aquí (describe.ts / traits.ts siguen igual).
 */
import { mulberry32, normalizeTraits, randomTraitsUnit9, mapUnit9, type Eyes, type Posture, type Rng, type Traits } from './traits';
import { ES, pronOf, type Pron } from './describe';
import type { SceneId } from './sceneList';
import { anchorTypeOf, anchorsOf, posturePairs, posturePhrase, posturePhraseEs, ANCHOR_KINDS, type AnchorType } from './anchors';

export const PRESET_ID = 'a1-9' as const;
export type Template = 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'TF';
export const ROUNDS9 = 10;
/** Plantillas por ronda (T1, T3, T4 x2; T2, T5, T6 x1; TF en la ronda 10). */
export const TEMPLATE_PLAN: Template[] = ['T1', 'T3', 'T4', 'T2', 'T1', 'T5', 'T4', 'T3', 'T6', 'TF'];
export const clauseCount = (round: number, template?: Template): number => (template === 'TF' ? 4 : round < 3 ? 2 : 3);
export const crowdSizeFor = (round: number): number => (round < 3 ? 12 : round < 7 ? 16 : 20);
export const GUESS_QUESTIONS = 6;

type Role =
  | 'height' | 'build' | 'age' | 'hairLen' | 'hairShape' | 'hairColor' | 'bald' | 'facial' | 'glasses'
  | 'topType' | 'topColor' | 'bottoms' | 'hat' | 'backpack' | 'posture' | 'eyes';

export interface C9 {
  id: string;
  slot: string;
  role: Role;
  /** Fragmento inglés ("tall", "a beard", "red"...). */
  en: string;
  unit?: typeof PRESET_ID;
  /** Verdad: ¿la persona cumple la cláusula? */
  test: (t: Traits) => boolean;
  /** ¿Puede cumplirla? (false = se la descarta con seguridad; los rasgos graduables solo descartan a >= 2 escalones). */
  poss: (t: Traits) => boolean;
  /** Rasgos que se copian del objetivo para generar señuelos "casi iguales". */
  fields: (keyof Traits)[];
  /** Claves del glosario. */
  words: string[];
  /** Negación para el mensaje de toque erróneo. */
  neg: { v: 'be' | 'have' | 'wear' | 'posture'; en: string; es: string | [string, string] };
}

const ALL9: C9[] = [];
const hatOn = (t: Traits) => t.hat !== 'none';
const isKid = (t: Traits) => t.age === 'child';
const colorEs: Record<string, string> = { red: 'rojo', orange: 'naranja', yellow: 'amarillo', green: 'verde', blue: 'azul', purple: 'morado', pink: 'rosa', white: 'blanco', black: 'negro' };

function add(c: Omit<C9, 'slot'> & { slot?: string }): void {
  ALL9.push({ slot: c.role, ...c });
}

for (const h of ['tall', 'short'] as const) {
  add({
    id: `height:${h}`, role: 'height', en: h, test: (t) => t.height === h && !isKid(t), poss: (t) => (h === 'tall' ? t.height !== 'short' : t.height !== 'tall'),
    fields: ['height'], words: [h], neg: { v: 'be', en: h, es: h === 'tall' ? ['alta', 'alto'] : ['baja', 'bajo'] },
  });
}
add({ id: 'age:young', role: 'age', en: 'young', test: (t) => t.age === 'adult', poss: (t) => t.age === 'adult' || t.age === 'middle', fields: ['age'], words: ['young'], neg: { v: 'be', en: 'young', es: ['joven', 'joven'] } });
add({ id: 'age:middle', role: 'age', en: 'middle-aged', test: (t) => t.age === 'middle', poss: (t) => !isKid(t), fields: ['age'], words: ['middle-aged'], neg: { v: 'be', en: 'middle-aged', es: ['de mediana edad', 'de mediana edad'] } });
add({ id: 'age:old', role: 'age', en: 'old', test: (t) => t.age === 'senior', poss: (t) => t.age === 'middle' || t.age === 'senior', fields: ['age'], words: ['old'], neg: { v: 'be', en: 'old', es: ['mayor', 'mayor'] } });
add({ id: 'age:child', role: 'age', en: 'child', unit: PRESET_ID, test: isKid, poss: isKid, fields: ['age'], words: ['boy', 'girl'], neg: { v: 'be', en: 'a child', es: ['una niña', 'un niño'] } });
add({ id: 'build:slim', role: 'build', en: 'slim', test: (t) => t.build === 'slim' && !isKid(t), poss: (t) => t.build !== 'muscular', fields: ['build'], words: ['slim'], neg: { v: 'be', en: 'slim', es: ['delgada', 'delgado'] } });
add({ id: 'build:wellbuilt', role: 'build', en: 'well-built', test: (t) => t.build === 'muscular' && !isKid(t), poss: (t) => t.build !== 'slim', fields: ['build'], words: ['well-built'], neg: { v: 'be', en: 'well-built', es: ['fornida', 'fornido'] } });
// pelo (con gorra/sombrero el estilo no se ve: nunca descarta)
const longish = (t: Traits) => hatOn(t) || t.hairStyle !== 'bald';
add({ id: 'hairStyle:long', role: 'hairLen', en: 'long', test: (t) => t.hairStyle === 'long', poss: (t) => hatOn(t) || ['long', 'straight', 'curly'].includes(t.hairStyle), fields: ['hairStyle'], words: ['long', 'hair'], neg: { v: 'have', en: 'long hair', es: 'el pelo largo' } });
add({ id: 'hairStyle:short', role: 'hairLen', en: 'short', test: (t) => t.hairStyle === 'short', poss: (t) => hatOn(t) || ['short', 'straight', 'curly'].includes(t.hairStyle), fields: ['hairStyle'], words: ['short', 'hair'], neg: { v: 'have', en: 'short hair', es: 'el pelo corto' } });
add({ id: 'hairStyle:straight', role: 'hairShape', en: 'straight', test: (t) => t.hairStyle === 'straight', poss: (t) => hatOn(t) || ['straight', 'long', 'short'].includes(t.hairStyle), fields: ['hairStyle'], words: ['straight', 'hair'], neg: { v: 'have', en: 'straight hair', es: 'el pelo liso' } });
add({ id: 'hairStyle:curly', role: 'hairShape', en: 'curly', test: (t) => t.hairStyle === 'curly', poss: (t) => hatOn(t) || ['curly', 'long', 'short'].includes(t.hairStyle), fields: ['hairStyle'], words: ['curly', 'hair'], neg: { v: 'have', en: 'curly hair', es: 'el pelo rizado' } });
add({ id: 'hairStyle:bald', role: 'bald', en: 'bald', test: (t) => t.hairStyle === 'bald', poss: (t) => t.hairStyle === 'bald' || hatOn(t), fields: ['hairStyle', 'hairColor', 'hat', 'hatColor'], words: ['bald'], neg: { v: 'be', en: 'bald', es: ['calva', 'calvo'] } });
void longish;
const dark = (t: Traits) => t.hairStyle !== 'bald' && (t.hairColor === 'black' || t.hairColor === 'brown');
add({ id: 'hairColor:dark', role: 'hairColor', en: 'dark', unit: PRESET_ID, test: dark, poss: dark, fields: ['hairColor'], words: ['dark', 'hair'], neg: { v: 'have', en: 'dark hair', es: 'el pelo oscuro' } });
for (const c of ['black', 'brown'] as const) {
  add({ id: `hairColor:${c}`, role: 'hairColor', en: c, test: (t) => t.hairColor === c && t.hairStyle !== 'bald', poss: dark, fields: ['hairColor'], words: [c, 'hair'], neg: { v: 'have', en: `${c} hair`, es: c === 'black' ? 'el pelo negro' : 'el pelo castaño' } });
}
for (const c of ['blond', 'red', 'grey'] as const) {
  add({ id: `hairColor:${c}`, role: 'hairColor', en: c, test: (t) => t.hairColor === c && t.hairStyle !== 'bald', poss: (t) => t.hairColor === c && t.hairStyle !== 'bald', fields: ['hairColor'], words: [c, 'hair'], neg: { v: 'have', en: `${c} hair`, es: c === 'blond' ? 'el pelo rubio' : c === 'red' ? 'el pelo rojo' : 'el pelo canoso' } });
}
add({ id: 'facial:beard', role: 'facial', en: 'a beard', test: (t) => t.facialHair === 'beard', poss: (t) => t.facialHair === 'beard', fields: ['facialHair', 'beardColor'], words: ['beard'], neg: { v: 'have', en: 'a beard', es: 'barba' } });
add({ id: 'facial:moustache', role: 'facial', en: 'a moustache', test: (t) => t.facialHair === 'moustache', poss: (t) => t.facialHair === 'moustache', fields: ['facialHair', 'beardColor'], words: ['moustache'], neg: { v: 'have', en: 'a moustache', es: 'bigote' } });
add({ id: 'glasses:any', role: 'glasses', en: 'glasses', test: (t) => t.glasses !== 'none', poss: (t) => t.glasses !== 'none', fields: ['glasses'], words: ['glasses'], neg: { v: 'wear', en: 'glasses', es: 'lentes' } });
const TOP_EN: Record<string, string> = { tshirt: 'T-shirt', shirt: 'shirt', jacket: 'jacket', dress: 'dress', sweater: 'sweater' };
for (const k of ['tshirt', 'shirt', 'jacket', 'dress', 'sweater'] as const) {
  add({ id: `topType:${k}`, role: 'topType', en: TOP_EN[k] as string, test: (t) => t.top === k, poss: (t) => t.top === k, fields: ['top', 'bottoms'], words: [TOP_EN[k] as string], neg: { v: 'wear', en: `a ${TOP_EN[k]}`, es: `${k === 'tshirt' ? 'una camiseta' : k === 'shirt' ? 'una camisa' : k === 'jacket' ? 'una chaqueta' : k === 'dress' ? 'un vestido' : 'un suéter'}` } });
}
for (const c of ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'white', 'black'] as const) {
  add({ id: `topColor:${c}`, role: 'topColor', en: c, test: (t) => t.topColor === c, poss: (t) => t.topColor === c, fields: ['topColor'], words: [c], neg: { v: 'wear', en: `a ${c} top`, es: `algo de color ${colorEs[c]}` } });
}
const BOT_ES: Record<string, string> = { jeans: 'jeans', trousers: 'pantalón', shorts: 'shorts', skirt: 'una falda' };
for (const b of ['jeans', 'trousers', 'shorts', 'skirt'] as const) {
  add({ id: `bottoms:${b}`, role: 'bottoms', en: b === 'skirt' ? 'a skirt' : b, test: (t) => t.bottoms === b, poss: (t) => t.bottoms === b, fields: ['bottoms', 'top'], words: [b], neg: { v: 'wear', en: b === 'skirt' ? 'a skirt' : b, es: BOT_ES[b] as string } });
}
add({ id: 'hat:any', role: 'hat', en: 'a hat', test: hatOn, poss: hatOn, fields: ['hat', 'hatColor'], words: ['hat'], neg: { v: 'wear', en: 'a hat', es: 'sombrero' } });
add({ id: 'hat:cap', role: 'hat', en: 'a cap', test: (t) => t.hat === 'cap', poss: (t) => t.hat === 'cap', fields: ['hat', 'hatColor'], words: ['cap'], neg: { v: 'wear', en: 'a cap', es: 'gorra' } });
add({ id: 'acc:backpack', role: 'backpack', en: 'a backpack', test: (t) => t.accessories.includes('backpack'), poss: (t) => t.accessories.includes('backpack'), fields: ['accessories'], words: ['backpack'], neg: { v: 'have', en: 'a backpack', es: 'mochila' } });
for (const c of ['brown', 'blue', 'green'] as const) {
  add({ id: `eyes:${c}`, role: 'eyes', en: `${c} eyes`, unit: PRESET_ID, test: (t) => t.eyes === c, poss: (t) => t.eyes === c, fields: ['eyes'], words: ['eyes', c], neg: { v: 'have', en: `${c} eyes`, es: `ojos ${c === 'brown' ? 'cafés' : c === 'blue' ? 'azules' : 'verdes'}` } });
}
// posturas (una cláusula por par tipo+postura posible en alguna escena)
const POSTURE_TYPES = new Map<string, { posture: Posture; type: AnchorType }>();
for (const sc of ['park', 'station', 'festival', 'beach'] as SceneId[]) for (const pr of posturePairs(sc)) POSTURE_TYPES.set(`${pr.posture}:${pr.type}`, pr);
for (const [key, { posture, type }] of POSTURE_TYPES) {
  add({
    id: `posture:${key}`, role: 'posture', en: posturePhrase(posture, type), unit: PRESET_ID,
    test: (t) => t.posture === posture && !!t.anchorId && anchorTypeOf(t.anchorId) === type,
    poss: (t) => t.posture === posture && !!t.anchorId && anchorTypeOf(t.anchorId) === type,
    fields: ['posture', 'anchorId'], words: [posture === 'sitting_on' ? 'sitting' : posture === 'waiting_at' ? 'waiting' : 'standing', ANCHOR_KINDS[type].en],
    neg: { v: 'posture', en: posturePhrase(posture, type), es: `${posture}:${type}` },
  });
}

export const ALL_CLAUSES9: readonly C9[] = ALL9;
/** Lista cerrada de ids de cláusula permitidos en el preset (spec §2). */
export const ALLOWED_UNIT9: ReadonlySet<string> = new Set(ALL9.map((c) => c.id));
const BY_ID = new Map(ALL9.map((c) => [c.id, c]));
export const clause9 = (id: string): C9 | undefined => BY_ID.get(id);
/** En el preset todas las cláusulas valen rank 0 (A1). */
export const unit9Rank = (_id?: string): number => 0;

// ───────────────────────── solver ─────────────────────────

/** Mismo género y misma clase (niño/adulto): el sustantivo man/woman/boy/girl ya los distingue. */
export const genderOk9 = (target: Traits, t: Traits): boolean => target.gender === t.gender && isKid(target) === isKid(t);
export const survives9 = (cs: readonly C9[], target: Traits, t: Traits): boolean => genderOk9(target, t) && cs.every((c) => c.poss(t));
const failing = (cs: readonly C9[], target: Traits, t: Traits): number => (genderOk9(target, t) ? cs.filter((c) => !c.poss(t)).length : 99);

export type SceneKey = SceneId;
export interface Puzzle9 {
  preset: typeof PRESET_ID;
  seed: number;
  round: number;
  template: Template;
  scene: SceneId;
  /** El primero es el objetivo. */
  crowd: Traits[];
  target: Traits;
  clauses: C9[];
  text: string;
  /** Nombre del objetivo (T3) o apellido de la familia (TF). */
  name?: string;
  /** Índice en `crowd` del progenitor resaltado (solo TF). */
  parentIdx?: number;
  variant?: 'takes' | 'looks';
}

export const countMatches9 = (p: Pick<Puzzle9, 'crowd' | 'target' | 'clauses'>): number => p.crowd.filter((t) => survives9(p.clauses, p.target, t)).length;

// ───────────────────────── generación ─────────────────────────

const FEM = ['Anna', 'Maria', 'Sofia', 'Lucy', 'Emma', 'Julia', 'Kate', 'Nora'];
const MAS = ['Tom', 'Carlos', 'Ben', 'Jack', 'Leo', 'Sam', 'Paul', 'Max'];
const SURN = ['Lee', 'Brown', 'Garcia', 'Smith', 'Silva', 'Clark'];
const pick = <T,>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng() * a.length)] as T;
const shuffle = <T,>(rng: Rng, a: readonly T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j] as T, r[i] as T]; }
  return r;
};
const an = (w: string): string => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

function person(rng: Rng, o: { gender?: 'female' | 'male'; kid?: boolean; kids?: boolean }): Traits {
  const r = rng();
  const age = o.kid ? 'child' : o.kids && r < 0.08 ? 'child' : r < 0.5 ? 'adult' : r < 0.78 ? 'middle' : 'senior';
  return randomTraitsUnit9(rng, { age, ...(o.gender ? { gender: o.gender } : {}) });
}
/** Reaplica normalización + mapeo cerrado tras editar rasgos a mano. */
const fix = (t: Traits): Traits => mapUnit9(normalizeTraits(t), 0);

function applyFields(d: Traits, src: Traits, c: C9): void {
  const o = d as unknown as Record<string, unknown>;
  const s = src as unknown as Record<string, unknown>;
  for (const f of c.fields) o[f] = Array.isArray(s[f]) ? [...(s[f] as unknown[])] : s[f];
  if (c.role === 'hairColor' && d.hairStyle === 'bald') d.hairStyle = 'short';
}

type Group = Role[];
const ADJ: Group = ['height', 'age', 'build', 'bald'];
const ATTR: Group = ['height', 'age'];
const HAIRP: Group = ['hairLen', 'hairShape'];
const HAIRC: Group = ['hairColor'];
const WITHANY: Group = ['hairLen', 'hairShape', 'hairColor', 'facial', 'glasses'];
const WEARX: Group = ['bottoms', 'glasses', 'hat', 'backpack'];
const POST: Group = ['posture'];

function recipes(tpl: Template, n: number): Group[][] {
  switch (tpl) {
    case 'T1': return n <= 2 ? [[ADJ, WITHANY]] : n === 3 ? [[ADJ, ADJ, WITHANY], [ADJ, HAIRP, HAIRC]] : [[ADJ, ADJ, HAIRP, HAIRC]];
    case 'T2': return n <= 2 ? [[ATTR, WITHANY]] : n === 3 ? [[['height'], ['age'], WITHANY]] : [[['height'], ['age'], HAIRP, HAIRC]];
    case 'T3': return n <= 2 ? [[['topColor'], ['topType']]] : n === 3 ? [[['topColor'], ['topType'], WEARX]] : [[['topColor'], ['topType'], WEARX, WEARX]];
    case 'T4': return n <= 2 ? [[POST, ['height', 'age', 'glasses', 'facial']]] : n === 3 ? [[POST, ['height'], ['age']], [POST, ['height'], ['glasses', 'facial', 'hairColor']], [POST, ['age'], WITHANY]] : [[POST, ['height'], ['age'], WITHANY]];
    case 'T5': return n <= 2 ? [[['height'], ['glasses', 'hat', 'backpack']]] : n === 3 ? [[['height'], ['topColor'], ['topType']], [['height'], ['glasses', 'hat'], ['backpack', 'hat', 'glasses']]] : [[['height'], ['topColor'], ['topType'], WEARX]];
    case 'T6': return n <= 2 ? [[ATTR, ['facial', 'glasses', 'hairColor']]] : [[ATTR, ['facial', 'hairLen', 'hairShape', 'hairColor'], ['glasses', 'facial', 'hairColor']]];
    default: return [];
  }
}

function truths(t: Traits): C9[] {
  return ALL9.filter((c) => c.role !== 'eyes' && c.test(t) && !(hatOn(t) && (c.role === 'hairLen' || c.role === 'hairShape' || c.role === 'bald')));
}

function pickClauses(rng: Rng, target: Traits, tpl: Template, n: number): C9[] | null {
  const tr = truths(target);
  for (const rec of shuffle(rng, recipes(tpl, n))) {
    const chosen: C9[] = [];
    let ok = true;
    for (const g of rec) {
      const pool = tr.filter((c) => g.includes(c.role) && !chosen.some((x) => x.slot === c.slot) && !chosen.includes(c));
      // hairColor: no se mezclan "dark" y un color suelto
      if (!pool.length) { ok = false; break; }
      chosen.push(pick(rng, pool));
    }
    if (ok) return chosen;
  }
  return null;
}

// ───────────────────────── texto por plantilla ─────────────────────────

const roleOf = (cs: C9[], r: Role): C9 | undefined => cs.find((c) => c.role === r);
function withList(cs: C9[]): string[] {
  const out: string[] = [];
  const hp = [roleOf(cs, 'hairLen'), roleOf(cs, 'hairShape'), roleOf(cs, 'hairColor')].filter(Boolean) as C9[];
  if (hp.length) out.push(`${hp.map((c) => c.en).join(' ')} hair`);
  const f = roleOf(cs, 'facial'); if (f) out.push(f.en);
  if (roleOf(cs, 'glasses')) out.push('glasses');
  return out;
}
function wearList(cs: C9[], the: boolean): string[] {
  const out: string[] = [];
  const tc = roleOf(cs, 'topColor'); const tt = roleOf(cs, 'topType');
  if (tt) { const nm = [tc?.en, tt.en].filter(Boolean).join(' '); out.push(the ? `the ${nm}` : an(nm)); }
  for (const r of ['bottoms', 'glasses', 'hat', 'backpack'] as Role[]) { const c = roleOf(cs, r); if (c) out.push(c.en); }
  return out;
}
const joinAnd = (xs: string[]): string => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const nounOf = (t: Traits): string => (isKid(t) ? (t.gender === 'female' ? 'girl' : 'boy') : t.gender === 'female' ? 'woman' : 'man');

function textFor(tpl: Template, cs: C9[], t: Traits, name: string | undefined): string {
  const p = pronOf(t);
  const withs = withList(cs);
  const attrs = ['height', 'age'].map((r) => roleOf(cs, r as Role)?.en).filter(Boolean) as string[];
  const withTxt = withs.length ? ` with ${joinAnd(withs)}` : '';
  switch (tpl) {
    case 'T1': {
      const adjs = ['height', 'age', 'build', 'bald'].map((r) => roleOf(cs, r as Role)?.en).filter(Boolean) as string[];
      return `What does ${p.subj} look like? — ${p.Subj} is ${adjs.join(' and ')}${withTxt}.`;
    }
    case 'T2': return `Find the ${attrs.join(' ')} ${nounOf(t)}${withTxt}.`;
    case 'T3': return `Which one is ${name}? — The one wearing ${joinAnd(wearList(cs, true))}.`;
    case 'T4': {
      const po = roleOf(cs, 'posture') as C9;
      return `Find the ${attrs.length ? attrs.join(' ') + ' ' : ''}${nounOf(t)}${withTxt} ${po.en}.`;
    }
    case 'T5': return `Find the ${roleOf(cs, 'height')?.en} one wearing ${joinAnd(wearList(cs, false))}.`;
    case 'T6': return `Find the ${attrs.join(' ')} ${nounOf(t)}${withTxt}.`;
    default: return '';
  }
}

function familyText(cs: C9[], child: Traits, parent: Traits, surname: string, variant: 'takes' | 'looks'): string {
  const pp = pronOf(parent); const cp = pronOf(child);
  const title = parent.gender === 'female' ? 'Mrs' : 'Mr';
  const rel = child.gender === 'female' ? 'daughter' : 'son';
  const hair = `${[roleOf(cs, 'hairLen'), roleOf(cs, 'hairShape')].filter(Boolean).map((c) => (c as C9).en).join(' ')}`.trim();
  const col = roleOf(cs, 'hairColor')?.en ?? '';
  const hairTxt = `${[hair, col].filter(Boolean).join(' ')} hair`;
  const first = variant === 'takes'
    ? `${cp.Subj} takes after ${pp.poss === 'her' ? 'her' : 'him'}: ${cp.subj} has ${hairTxt} too.`
    : `${cp.Subj} looks like ${cp.poss === 'her' ? 'her' : 'his'} ${parent.gender === 'female' ? 'mother' : 'father'}: ${cp.subj} has ${hairTxt} too.`;
  const extra = roleOf(cs, 'topColor') ? ` ${cp.Subj}'s wearing a ${roleOf(cs, 'topColor')?.en} top.`
    : roleOf(cs, 'glasses') ? ` ${cp.Subj}'s wearing glasses.` : roleOf(cs, 'backpack') ? ` ${cp.Subj} has a backpack.` : roleOf(cs, 'bottoms') ? ` ${cp.Subj}'s wearing ${roleOf(cs, 'bottoms')?.en}.` : '';
  return `This is ${title} ${surname}. Find ${pp.poss} ${rel}. ${first}${extra}`;
}

// ───────────────────────── anclas ─────────────────────────

/** Convierte el tipo de ancla en una instancia con hueco libre; quita la postura si no cabe. */
function assignAnchors(rng: Rng, scene: SceneId, crowd: Traits[]): void {
  const used = new Map<string, number>();
  const anchors = anchorsOf(scene);
  crowd.forEach((t, i) => {
    if (!t.posture || t.posture === 'standing' || !t.anchorId) { delete t.posture; delete t.anchorId; return; }
    const type = anchorTypeOf(t.anchorId);
    const inst = shuffle(rng, anchors.filter((a) => a.type === type && a.postures.includes(t.posture as Posture)));
    const free = inst.find((a) => (used.get(a.id) ?? 0) < a.slots.length);
    if (!free) { delete t.posture; delete t.anchorId; return; }
    used.set(free.id, (used.get(free.id) ?? 0) + 1);
    t.anchorId = free.id;
    void i;
  });
}

// ───────────────────────── puzzle ─────────────────────────

export interface Gen9Opts {
  scene: SceneId; round?: number; template?: Template; size?: number; n?: number;
  /** Deslizador de dificultad: parte de la multitud que falla UNA sola cláusula (por defecto 0,6). */
  near?: number;
}

export function makePuzzle9(seed: number, o: Gen9Opts): Puzzle9 {
  const round = o.round ?? 0;
  const template = o.template ?? (TEMPLATE_PLAN[round % TEMPLATE_PLAN.length] as Template);
  const n = o.n ?? clauseCount(round, template);
  const size = o.size ?? crowdSizeFor(round);
  for (let attempt = 0; attempt < 60; attempt++) {
    const rng = mulberry32((seed + attempt * 104729) >>> 0);
    const near = Math.min(0.85, Math.max(0.2, o.near ?? 0.6));
    const p = template === 'TF' ? buildFamily(rng, seed, o.scene, round, size, near) : buildPuzzle(rng, seed, o.scene, round, template, n, size, near);
    if (p) return p;
  }
  throw new Error(`unit9: no puzzle for seed ${seed} ${template}`);
}

function decoys(rng: Rng, target: Traits, cs: C9[], scene: SceneId, size: number, family = false, near = 0.6): Traits[] | null {
  const hasPost = cs.find((c) => c.role === 'posture');
  const nNear = Math.ceil((size - 1) * near);
  const cap = Math.floor(size * 0.25);
  const pairs = posturePairs(scene);
  let postCount = 0;
  const kidsOk = scene === 'park' || scene === 'beach';
  const out: Traits[] = [];
  for (let i = 0; i < size - 1; i++) {
    let d: Traits | null = null;
    if (i < nNear) {
      for (let att = 0; att < 160 && !d; att++) {
        let j = Math.floor(rng() * cs.length);
        if (hasPost && (postCount >= cap)) j = cs.indexOf(hasPost);
        else if (hasPost && rng() < 0.45) j = cs.indexOf(hasPost);
        const cand = person(rng, { gender: target.gender, kid: isKid(target) });
        cs.forEach((c, k) => { if (k !== j) applyFields(cand, target, c); });
        const f = fix(cand);
        if (failing(cs, target, f) === 1 && !cs[j]?.poss(f)) { d = f; if (f.posture) postCount++; }
      }
    }
    if (!d) {
      for (let att = 0; att < 200 && !d; att++) {
        const kid = family ? rng() < 0.55 : false;
        const cand = person(rng, { kid, kids: kidsOk });
        if (!survives9(cs, target, cand)) d = cand;
      }
      if (!d) return null;
      if (!d.posture && postCount < cap && !isKid(d) && rng() < 0.22) {
        const pr = pick(rng, pairs);
        d.posture = pr.posture; d.anchorId = pr.type;
        postCount++;
      }
    }
    out.push(d);
  }
  return out;
}

function buildPuzzle(rng: Rng, seed: number, scene: SceneId, round: number, template: Template, n: number, size: number, near = 0.6): Puzzle9 | null {
  const target = person(rng, {});
  if (template === 'T4') {
    const pr = pick(rng, posturePairs(scene));
    target.posture = pr.posture; target.anchorId = pr.type;
  }
  const clauses = pickClauses(rng, target, template, n);
  if (!clauses) return null;
  const ds = decoys(rng, target, clauses, scene, size, false, near);
  if (!ds) return null;
  const crowd = [target, ...ds];
  assignAnchors(rng, scene, crowd);
  if (ds.filter((d) => d.gender === target.gender && failing(clauses, target, d) === 1).length < Math.ceil(ds.length * (near >= 0.6 ? 0.5 : near * 0.8))) return null;
  const ordered = clauses.slice().sort((a, b) => ALL9.indexOf(a) - ALL9.indexOf(b));
  if (!ordered.every((c) => c.test(target))) return null;
  const p: Puzzle9 = { preset: PRESET_ID, seed, round, template, scene, crowd, target, clauses: ordered, text: '' };
  if (countMatches9(p) !== 1) return null;
  if (template === 'T3') p.name = pick(rng, target.gender === 'female' ? FEM : MAS);
  p.text = textFor(template, ordered, target, p.name);
  return p;
}

function buildFamily(rng: Rng, seed: number, scene: SceneId, round: number, size: number, near = 0.6): Puzzle9 | null {
  const style = pick(rng, ['short', 'long', 'curly', 'straight'] as const);
  const color = pick(rng, ['black', 'brown', 'blond', 'red'] as const);
  const mk = (kid: boolean, gender: 'female' | 'male'): Traits => {
    const t = person(rng, { kid, gender });
    if (!kid) t.age = 'middle';
    t.hairStyle = style; t.hairColor = color; t.hat = 'none'; t.hatColor = null;
    if (t.age === 'child') t.facialHair = 'none';
    return fix(t);
  };
  const child = mk(true, rng() < 0.5 ? 'female' : 'male');
  const parent = mk(false, rng() < 0.5 ? 'female' : 'male');
  parent.hairStyle = style; parent.hairColor = color;
  const tr = truths(child);
  const four = pick(rng, tr.filter((c) => ['topColor', 'glasses', 'backpack', 'bottoms'].includes(c.role)));
  const hs = tr.find((c) => c.role === 'hairLen' || c.role === 'hairShape');
  const hcPool = tr.filter((c) => c.role === 'hairColor');
  const kidC = ALL9.find((c) => c.id === 'age:child') as C9;
  if (!hs || !hcPool.length || !four) return null;
  const clauses = [kidC, hs, pick(rng, hcPool), four];
  const ds = decoys(rng, child, clauses, scene, size - 1, true, near);
  if (!ds) return null;
  // otros pares familiares: un adulto señuelo comparte pelo con un niño señuelo (que NO coincide con el objetivo)
  const adult = ds.find((d) => !isKid(d));
  const other = ds.find((d) => isKid(d) && !survives9(clauses, child, d));
  if (adult && other && adult.age !== 'senior') { adult.hairStyle = other.hairStyle; adult.hairColor = other.hairColor; adult.hat = 'none'; adult.hatColor = null; }
  const crowd = [child, parent, ...ds];
  assignAnchors(rng, scene, crowd);
  if (ds.filter((d) => failing(clauses, child, d) === 1).length < Math.ceil(ds.length * (near >= 0.6 ? 0.5 : near * 0.8))) return null;
  const ordered = clauses.slice().sort((a, b) => ALL9.indexOf(a) - ALL9.indexOf(b));
  const variant: 'takes' | 'looks' = (seed & 1) === 0 ? 'takes' : 'looks';
  const name = pick(rng, SURN);
  const p: Puzzle9 = { preset: PRESET_ID, seed, round, template: 'TF', scene, crowd, target: child, clauses: ordered, text: familyText(ordered, child, parent, name, variant), name, parentIdx: 1, variant };
  return countMatches9(p) === 1 ? p : null;
}

// ───────────────────────── feedback ─────────────────────────

const esGender = (f: boolean, v: string | [string, string]): string => (typeof v === 'string' ? v : v[f ? 0 : 1]);

/** Mensaje EN + ES con la primera cláusula que falla ("Not this one: she isn't wearing glasses."). */
export function mismatch9(p: Pick<Puzzle9, 'clauses' | 'target'>, t: Traits): { en: string; es: string; clauseId: string | null } {
  const f = t.gender === 'female';
  const pr: Pron = pronOf(t);
  if (isKid(t) !== isKid(p.target)) {
    return { en: `Not this one: that's ${an(nounOf(t))}.`, es: `Esa persona es ${isKid(t) ? (f ? 'una niña' : 'un niño') : f ? 'una mujer' : 'un hombre'}.`, clauseId: 'noun' };
  }
  if (t.gender !== p.target.gender) return { en: `Not this one: that's ${an(nounOf(t))}.`, es: f ? 'Es una mujer.' : 'Es un hombre.', clauseId: 'gender' };
  const c = p.clauses.find((x) => !x.poss(t));
  if (!c) return { en: 'Not this one.', es: 'Esa no es.', clauseId: null };
  const { v, en, es } = c.neg;
  const sub = f ? 'Ella' : 'Él';
  if (v === 'be') return { en: `Not this one: ${pr.subj} isn't ${en}.`, es: `${sub} no es ${esGender(f, es)}.`, clauseId: c.id };
  if (v === 'have') return { en: `Not this one: ${pr.subj} hasn't got ${en}.`, es: `${sub} no tiene ${esGender(f, es)}.`, clauseId: c.id };
  if (v === 'wear') return { en: `Not this one: ${pr.subj} isn't wearing ${en}.`, es: `${sub} no lleva ${esGender(f, es)}.`, clauseId: c.id };
  const [po, ty] = (es as string).split(':') as [Posture, AnchorType];
  return { en: `Not this one: ${pr.subj} isn't ${en}.`, es: `${sub} no está ${posturePhraseEs(po, ty, f)}.`, clauseId: c.id };
}

/** Palabras del glosario de una ronda. */
export function wordsOf9(p: Pick<Puzzle9, 'clauses' | 'target' | 'template'>): string[] {
  const set = new Set<string>(['wearing', p.target.gender === 'female' ? 'woman' : 'man']);
  for (const c of p.clauses) for (const w of c.words) set.add(w);
  if (p.template === 'T1') { set.add('look like'); set.add('be like'); }
  if (p.template === 'T3' || p.template === 'T5') set.add('the one wearing');
  if (p.template === 'T4') set.add('noun + -ing');
  if (p.template === 'TF') { set.add('take after'); set.add('look like'); set.add('son'); set.add('daughter'); }
  return [...set];
}

/** Glosas ES del preset (spec §2 y §4). Se suman al `ES` global sin tocarlo. */
export const ES9: Record<string, string> = {
  ...ES,
  tall: 'alto(a)', short: 'bajo(a) / corto', slim: 'delgado(a)', 'well-built': 'fornido(a), de complexión fuerte',
  young: 'joven', 'middle-aged': 'de mediana edad', old: 'mayor', child: 'niño(a)', boy: 'niño', girl: 'niña', son: 'hijo', daughter: 'hija',
  long: 'largo', straight: 'liso', curly: 'rizado (chino)', dark: 'oscuro (pelo oscuro)', blond: 'rubio', red: 'rojo (pelirrojo/a)', grey: 'canoso (gris)',
  black: 'negro', brown: 'castaño / café', bald: 'calvo', hair: 'pelo', beard: 'barba', moustache: 'bigote', glasses: 'lentes / anteojos / gafas',
  eyes: 'ojos', hat: 'sombrero', cap: 'gorra', backpack: 'mochila', jeans: 'jeans', trousers: 'pantalón', shorts: 'shorts', skirt: 'falda',
  jacket: 'chaqueta', shirt: 'camisa', 'T-shirt': 'camiseta', dress: 'vestido', sweater: 'suéter', wearing: 'llevando puesto (wear = llevar puesto)',
  sitting: 'sentado(a)', standing: 'de pie', waiting: 'esperando', 'talking to': 'hablando con', reading: 'leyendo', holding: 'sosteniendo', eating: 'comiendo',
  bench: 'banca', tree: 'árbol', lamppost: 'poste de luz', bin: 'bote de basura (caneca)', fountain: 'fuente', 'bus stop': 'parada de autobús',
  'ticket machine': 'máquina de boletos', kiosk: 'quiosco', stage: 'escenario', flag: 'bandera', table: 'mesa', 'sun lounger': 'silla de playa (tumbona)',
  'beach umbrella': 'sombrilla de playa', 'palm tree': 'palmera',
  'look like': 'parecerse / tener aspecto de (What does she look like? = ¿cómo es físicamente?)',
  'be like': 'ser como (What is she like? = ¿cómo es de carácter o aspecto?)',
  'take after': 'parecerse a un familiar mayor (take after ≠ look after = cuidar)',
  'good-looking': 'atractivo(a), lindo(a): opinión, no descripción objetiva',
  'the one wearing': 'el/la que lleva puesto...', 'noun + -ing': 'sustantivo + verbo en -ing: the man sitting on the bench',
};
export const glossEs = (w: string): string | undefined => ES9[w];

/** Términos de la unidad (criterio de aceptación §8.1): deben salir en alguna ronda o en el glosario de la partida. */
export const UNIT9_TERMS: string[] = [
  'tall', 'short', 'slim', 'well-built', 'young', 'middle-aged', 'old', 'long', 'straight', 'curly', 'dark', 'beard', 'moustache',
  'glasses', 'eyes', 'wearing', 'look like', 'be like', 'take after', 'good-looking', 'the one wearing', 'noun + -ing',
];
/** Glosario fijo de la partida (siempre visible en el menú del preset). */
export const GLOSSARY9: string[] = [...UNIT9_TERMS, 'hair', 'bald', 'blond', 'red', 'grey', 'bench', 'lamppost', 'bin', 'fountain', 'bus stop', 'ticket machine', 'kiosk', 'stage', 'flag', 'sun lounger', 'beach umbrella', 'sitting', 'standing', 'waiting', 'talking to', 'reading', 'holding', 'eating'];

// ───────────────────────── errores típicos (describe / guess) ─────────────────────────

export const ERRORS9: Record<string, string> = {
  looks_like_adj: 'Después de "look like" va un sustantivo: "She looks like her mother". Para un adjetivo: "She is tall".',
  what_is_look_like: '"What does she look like?": does + verbo base; la palabra para aspecto es what.',
  how_is_like: '"How is she?" pregunta por el estado ahora. Aspecto: "What does she look like?"',
  what_does_like: 'Eso pregunta por gustos. Aspecto: "What does she look like?"; personalidad: "What is she like?"',
  standing_there_is: 'La frase con -ing no lleva "is": "the man standing there".',
  one_who_wearing: 'Forma -ing sin "who": "the one wearing a hat". Se acepta "the one who is wearing".',
  one_with_red: 'El color necesita su sustantivo: "the one in the red jacket". Se aceptan "the one in the red jacket / with glasses".',
  a_dark_long_hair: '"Hair" no lleva "a". Orden: largo -> forma -> color: "long dark hair".',
  hair_adj_after: '"She has long hair" (adjetivo antes del sustantivo). "He has a beard" (con "a").',
  young_tall: 'Sugerencia suave: el orden natural es tamaño + edad: "a tall young woman".',
  blue_eye: '"Eyes" va en plural: "blue eyes".',
  a_glasses: '"Glasses" es plural: "wearing glasses".',
  in_the_bench: 'Sobre una banca: "sitting on the bench".',
  wrong_tap: 'Mensaje EN + ES con la primera cláusula que falla (ver mismatch9).',
};
const ADJS = 'tall|short|slim|young|old|thin|middle-aged|well-built|bald|good-looking';
const COLORS = 'red|blue|green|yellow|orange|pink|purple|white|black';
const ERR_TESTS: [string, RegExp][] = [
  ['looks_like_adj', new RegExp(`\\blooks? like (${ADJS})\\b`, 'i')],
  ['what_is_look_like', /\b(what|how) (is|are) (she|he|they|it) look like\b/i],
  ['how_is_like', /\bhow (is|are) (she|he|they)( like)?\s*[?.]?\s*$/i],
  ['what_does_like', /\bwhat does (she|he) like\s*[?.]?\s*$/i],
  ['standing_there_is', /\bthe (man|woman|boy|girl) is (standing|sitting|waiting)\b.*\bis my\b/i],
  ['one_who_wearing', /\bthe one (who (wearing|wears)|wears)\b/i],
  ['one_with_red', new RegExp(`\\bthe one (with|in) the (${COLORS})\\s+(is\\b|\\.|$)`, 'i')],
  ['a_dark_long_hair', /\b(a|the) (dark|black|brown|blond|red|grey|long|short|curly|straight)( \w+)? hair\b|\b(dark|black|brown|blond|red|grey) (long|short|curly|straight) hair\b/i],
  ['hair_adj_after', /\bthe hair (long|short|curly|straight)\b|\bhe has (beard|moustache)\b/i],
  ['young_tall', /\ba young tall\b/i],
  ['blue_eye', /\b(blue|brown|green) eye\b/i],
  ['a_glasses', /\ba glasses\b/i],
  ['in_the_bench', /\bin the bench\b/i],
];
export function checkSentence9(text: string): { id: string; es: string }[] {
  const t = text.trim();
  return ERR_TESTS.filter(([, re]) => re.test(t)).map(([id]) => ({ id, es: ERRORS9[id] as string }));
}

// ───────────────────────── calentamiento ─────────────────────────

export interface Micro { id: string; prompt: string; options: string[]; answer: number; ok: string; bad: Record<string, string> }
export interface Warmup { id: string; round: number; titleEn: string; titleEs: string; tipEn: string; tipEs: string; items: Micro[] }
export const WARMUPS: Warmup[] = [
  {
    id: 'look-like', round: 0,
    titleEn: 'look like vs be like', titleEs: 'look like vs be like',
    tipEn: 'What does she look like? = her appearance (tall, slim, long hair). What is she like? = her personality (friendly, shy).',
    tipEs: '"What does she look like?" pregunta por el aspecto. "What is she like?" pregunta por el carácter (y a veces también por el aspecto).',
    items: [
      { id: 'wh', prompt: '___ does he look like? — He is tall with a beard.', options: ['What', 'Where', 'Who'], answer: 0, ok: 'Correct: What does he look like?', bad: { Who: 'Who pregunta por la identidad (¿quién es?), no por el aspecto.', Where: 'Where pregunta por el lugar. Para el aspecto: "What does he look like?"' } },
      { id: 'like', prompt: 'What is she like? — Very friendly. This answer is about her...', options: ['appearance', 'personality'], answer: 1, ok: 'Right: "friendly" is personality.', bad: { appearance: '"Friendly" describe el carácter. "What is she like?" admite aspecto o personalidad; aquí es personalidad.' } },
    ],
  },
  {
    id: 'take-after', round: 5,
    titleEn: 'take after vs look after', titleEs: 'take after vs look after',
    tipEn: 'take after = to look or behave like an older relative. look after = to take care of.',
    tipEs: '"take after" = parecerse a un familiar mayor; "look after" = cuidar.',
    items: [
      { id: 'ta', prompt: 'He ___ his father — same eyes, same voice.', options: ['takes after', 'looks after', 'takes like'], answer: 0, ok: 'Correct: He takes after his father.', bad: { 'looks after': 'take after = parecerse a un familiar mayor; look after = cuidar.', 'takes like': '"takes like" no existe. Di "takes after".' } },
    ],
  },
];
export const warmupFor = (round: number): Warmup | undefined => WARMUPS.find((w) => w.round === round);

// ───────────────────────── Guess who ─────────────────────────

export interface Chip9 { id: string; group: 'Body' | 'Hair' | 'Face' | 'Clothes'; kind: 'has' | 'is' | 'wearing'; text: string; words: string[]; test: (t: Traits) => boolean; eyes?: Eyes }
export const GOOD_LOOKING_REPLY = "I can't say! Ask about something you can see.";

export function chips9(): Chip9[] {
  const out: Chip9[] = [];
  for (const c of ALL9) {
    if (c.role === 'posture' || c.id === 'age:child' || c.id === 'hairColor:black' || c.id === 'hairColor:brown') continue;
    const base = { id: c.id, words: c.words, test: c.test };
    switch (c.role) {
      case 'height': case 'build': case 'age': out.push({ ...base, group: 'Body', kind: 'is', text: c.en }); break;
      case 'bald': out.push({ ...base, group: 'Hair', kind: 'is', text: 'bald' }); break;
      case 'hairLen': case 'hairShape': case 'hairColor': out.push({ ...base, group: 'Hair', kind: 'has', text: `${c.en} hair` }); break;
      case 'facial': case 'glasses': out.push({ ...base, group: 'Face', kind: 'has', text: c.en }); break;
      case 'eyes': out.push({ ...base, group: 'Face', kind: 'has', text: c.en, eyes: c.id.slice(5) as Eyes }); break;
      case 'topType': out.push({ ...base, group: 'Clothes', kind: 'wearing', text: an(c.en) }); break;
      case 'topColor': out.push({ ...base, group: 'Clothes', kind: 'wearing', text: `${an(`${c.en} top`)}` }); break;
      case 'bottoms': case 'hat': out.push({ ...base, group: 'Clothes', kind: 'wearing', text: c.en }); break;
      case 'backpack': out.push({ ...base, group: 'Clothes', kind: 'has', text: c.en }); break;
      default: break;
    }
  }
  return out;
}

export type Known = 'female' | 'male' | null;
export function questionText9(c: Chip9, known: Known): string {
  const s = known === 'female' ? 'she' : known === 'male' ? 'he' : 'this person';
  if (c.kind === 'has') return `Does ${s} have ${c.text}?`;
  if (c.kind === 'wearing') return `Is ${s} wearing ${c.text}?`;
  return `Is ${s} ${c.text}?`;
}
export function answerText9(c: Chip9, yes: boolean, known: Known): string {
  const s = known === 'female' ? 'she' : known === 'male' ? 'he' : 'they';
  const pl = known === null;
  if (c.kind === 'has') return yes ? `Yes, ${s} ${pl ? 'do' : 'does'}.` : `No, ${s} ${pl ? "don't" : "doesn't"}.`;
  return yes ? `Yes, ${s} ${pl ? 'are' : 'is'}.` : `No, ${s} ${pl ? "aren't" : "isn't"}.`;
}

/** Preguntas máximas que necesita la mejor estrategia (Infinity si hay dos cartas indistinguibles). */
export function guessDepth(cards: Traits[], cs: Chip9[]): number {
  const rec = (idx: number[], depth: number): number => {
    if (idx.length <= 1) return depth;
    let best: { yes: number[]; no: number[] } | null = null;
    let bestMin = 0;
    for (const c of cs) {
      const yes = idx.filter((i) => c.test(cards[i] as Traits));
      const no = idx.filter((i) => !yes.includes(i));
      const m = Math.min(yes.length, no.length);
      if (m > bestMin) { bestMin = m; best = { yes, no }; }
    }
    if (!best) return Infinity;
    return Math.max(rec(best.yes, depth + 1), rec(best.no, depth + 1));
  };
  return rec(cards.map((_, i) => i), 0);
}

/** Reparto de Guess who: 8–12 personas, todas distinguibles con <= 6 preguntas. */
export function dealGuess9(seed: number): { cards: Traits[]; secret: number } {
  const rng = mulberry32(seed >>> 0);
  const size = 8 + (seed % 5 + 5) % 5;
  const cs = chips9();
  let best: Traits[] = [];
  for (let att = 0; att < 400; att++) {
    const cards = Array.from({ length: size }, () => person(rng, {}));
    best = cards;
    if (guessDepth(cards, cs) <= GUESS_QUESTIONS) break;
  }
  return { cards: best, secret: Math.floor(rng() * size) };
}
