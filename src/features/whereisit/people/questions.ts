/**
 * "Where Is It?" · Buscar personas — la ronda: quién sale, dónde está y las 10 preguntas (FIND: tocar a la persona;
 * WHERE: elegir la frase). Todo se comprueba con relations3d.ts sobre la colocación real: la respuesta correcta es
 * verdadera sin discusión, las demás son falsas sin discusión, y en FIND solo UNA persona cumple todas las pistas.
 * Sin three.js.
 */
import { childOf, femaleOf, rngOf, shuffleWith, type Person, type Planner } from './plan';
import { Judge, type Clause, type Rel, type Truth } from './relations3d';
import type { StandClip } from './bodies';
import type { PeopleScene } from './scenes';

export type Level = 'A1' | 'A2' | 'B1' | 'B2';
export const PEOPLE_ROUND = 10;

/** Roles, with their article-free noun. */
const ROLE: Record<string, { en: string; es: string }> = {
  'medical-female-01': { en: 'doctor', es: 'la doctora' }, 'medical-male-01': { en: 'nurse', es: 'el enfermero' },
  'police-male-01': { en: 'police officer', es: 'el policía' }, 'chef-female-01': { en: 'chef', es: 'la chef' },
  'construction-male-01': { en: 'builder', es: 'el obrero' }, 'fire-male-01': { en: 'firefighter', es: 'el bombero' },
  'gardener-male-01': { en: 'gardener', es: 'el jardinero' }, 'business-female-01': { en: 'businesswoman', es: 'la mujer de negocios' },
  'business-male-02': { en: 'businessman', es: 'el hombre de negocios' }, 'pilot-male-01': { en: 'pilot', es: 'el piloto' },
};
/** What the plain grown-ups wear, as it is seen (their textures and their cut), for "the woman in the pink jacket". */
const WEAR: Record<string, { col: string; en: string; es: string }> = {
  'female-adult-01': { col: 'pink', en: 'pink shirt', es: 'de la camisa rosa' }, 'female-adult-03': { col: 'purple', en: 'purple top', es: 'de la blusa morada' },
  'female-adult-05': { col: 'pink', en: 'pink jacket', es: 'de la chaqueta rosa' }, 'female-adult-08': { col: 'grey', en: 'grey shirt', es: 'de la camiseta gris' },
  'female-adult-11': { col: 'brown', en: 'brown dress', es: 'del vestido café' },
  'male-adult-01': { col: 'striped', en: 'striped shirt', es: 'de la camisa de rayas' }, 'male-adult-03': { col: 'brown', en: 'brown jacket', es: 'de la chaqueta café' },
  'male-adult-06': { col: 'red', en: 'red shirt', es: 'de la camiseta roja' }, 'male-adult-09': { col: 'black', en: 'black shirt', es: 'de la camiseta negra' },
  'male-adult-12': { col: 'blue', en: 'blue jacket', es: 'de la chaqueta azul' }, 'male-adult-15': { col: 'white', en: 'white shirt', es: 'de la camisa blanca' },
  'male-adult-18': { col: 'grey', en: 'grey hoodie', es: 'de la sudadera gris' },
};
/** Models drawn with one material (the others need two draw calls: body + hair). */
const SINGLE = new Set(['construction-male-01', 'police-male-01', 'chef-female-01', 'fire-male-01', 'pilot-male-01', 'female-child-01', 'male-child-01', 'male-adult-12', 'male-adult-15', 'male-adult-18']);
export const drawsOf = (id: string) => (SINGLE.has(id) ? 1 : 2);

export interface Label { /** "the chef", "the man in the brown jacket", "the man who is looking at his phone" */ en: string; es: string; /** he / she */ he: 'He' | 'She' }
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const isMan = (id: string) => !childOf(id) && !femaleOf(id), isWoman = (id: string) => !childOf(id) && femaleOf(id);

/** How each person is called; null when somebody can't be named without doubt. */
export function labelsOf(ids: string[], clips: (StandClip | undefined)[], level: Level): Label[] | null {
  const out: Label[] = [];
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]!, he = femaleOf(id) ? 'She' : 'He' as const;
    if (childOf(id)) { out.push(femaleOf(id) ? { en: 'the girl', es: 'la niña', he } : { en: 'the boy', es: 'el niño', he }); continue; }
    if (ROLE[id]) { out.push({ ...ROLE[id], en: `the ${ROLE[id].en}`, he }); continue; }
    const same = ids.filter((x, j) => j !== i && (isMan(id) ? isMan(x) : isWoman(x)));
    const noun = isMan(id) ? { en: 'the man', es: 'el hombre' } : { en: 'the woman', es: 'la mujer' };
    if (clips[i] === 'phone' && (level === 'B1' || level === 'B2')) {
      out.push({ en: `${noun.en} ${level === 'B2' ? '' : 'who is '}looking at ${he === 'He' ? 'his' : 'her'} phone`, es: `${noun.es} que mira el celular`, he });
      continue;
    }
    if (!same.length) { out.push({ ...noun, he }); continue; }
    const wear = WEAR[id];
    if (!wear || same.some((x) => (ROLE[x] ? ROLE_COLOURS[x]?.includes(wear.col) : WEAR[x]?.col === wear.col))) return null;
    out.push({ en: `${noun.en} in the ${wear.en}`, es: `${noun.es} ${wear.es}`, he });
  }
  return new Set(out.map((l) => l.en)).size === out.length ? out : null;
}
/** Colours a role's clothes could be taken for: nobody else is called by them next to that role. */
const ROLE_COLOURS: Record<string, string[]> = {
  'medical-female-01': ['white', 'grey'], 'medical-male-01': ['white', 'grey', 'blue'], 'police-male-01': ['blue', 'black'], 'chef-female-01': ['white'],
  'construction-male-01': ['orange', 'yellow', 'grey', 'red', 'blue'], 'fire-male-01': ['black', 'yellow', 'brown', 'red'], 'gardener-male-01': ['green', 'blue', 'brown', 'grey', 'white'],
  'business-female-01': ['black', 'grey'], 'business-male-02': ['black', 'grey', 'blue'], 'pilot-male-01': ['black', 'white', 'blue'],
};

export interface Cast { ids: string[]; clips: (StandClip | undefined)[]; pair: [number, number] | null; labels: Label[] }
/** Who comes to this round: different people, each with a name of their own, within the drawing budget. */
export function pickCast(s: PeopleScene, level: Level, rnd: () => number): Cast {
  const n = s.crowd[['A1', 'A2', 'B1', 'B2'].indexOf(level)]!;
  const hard = level === 'B1' || level === 'B2';
  for (let tries = 0; tries < 400; tries++) {
    // a doctor and a nurse look alike in their coats: never both
    const coat = rnd() < 0.5 ? 'medical-female-01' : 'medical-male-01', both = s.cast.includes('medical-female-01') && s.cast.includes('medical-male-01');
    const roles = shuffleWith(rnd, s.cast.filter((x) => ROLE[x] && !(both && x === coat))), kids = shuffleWith(rnd, s.cast.filter(childOf)), plain = shuffleWith(rnd, s.cast.filter((x) => !ROLE[x] && !childOf(x)));
    const want = tries < 300 ? n : Math.max(3, n - 1);
    const nr = Math.min(roles.length, Math.max(1, Math.round(want * (hard ? 0.4 : 0.5)))), nk = Math.min(kids.length, rnd() < 0.7 ? 1 : hard ? 2 : 1);
    const ids = shuffleWith(rnd, [...roles.slice(0, nr), ...kids.slice(0, nk), ...plain].slice(0, want));
    if (ids.length < want) continue;
    // variety: at least one woman or girl and one man or boy; 3-4 clothes styles come by themselves
    if (!ids.some(femaleOf) || ids.every(femaleOf)) continue;
    if (ids.reduce((a, x) => a + drawsOf(x), 0) + ids.length + (hard ? 3 : 2) > 16) continue;
    const clips: Cast['clips'] = ids.map(() => undefined);
    let pair: Cast['pair'] = null;
    if (hard) {
      const p = ids.findIndex((x) => !ROLE[x] && !childOf(x));
      if (p >= 0) clips[p] = 'phone';
      if (rnd() < 0.55) {
        const free = ids.map((_, i) => i).filter((i) => clips[i] === undefined && !childOf(ids[i]!));
        if (free.length >= 2) pair = [free[0]!, free[1]!];
      }
    }
    const labels = labelsOf(ids, clips, level);
    if (labels) return { ids, clips, pair, labels };
  }
  throw new Error(`sin reparto para ${s.id} ${level}`);
}

// ------------------------------------------------------------------------------------------------ language
const RELS: Record<Level, Rel[]> = {
  A1: ['next to', 'in front of', 'behind', 'on', 'between', 'near', 'under'],
  A2: ['next to', 'beside', 'in front of', 'behind', 'on', 'between', 'near', 'at', 'opposite', 'corner', 'under'],
  B1: ['beside', 'by', 'left', 'right', 'behind', 'in front of', 'on', 'between', 'near', 'at', 'opposite', 'corner', 'under'],
  B2: ['beside', 'alongside', 'left', 'right', 'back', 'behind', 'in front of', 'on', 'between', 'near', 'at', 'opposite', 'corner', 'under', 'talking'],
};
const typeOf = (s: PeopleScene, id: string) => s.world.frames.find((f) => f.id === id)?.type;
const isSeat = (s: PeopleScene, id: string) => !!s.info[id]?.seats;
/** Somebody can sit there and be "at" it: the bus stop, a desk with its chair, the table with chairs at its sides. */
const sitAt = (s: PeopleScene, id: string) => isSeat(s, id) || Object.values(s.info).some((q) => q.seatOf === id || q.sideOf === id);
const opening = (s: PeopleScene, id: string) => ['door', 'window'].includes(typeOf(s, id) ?? '');
/** Flat water has no clear "behind". */
const flatWater = (s: PeopleScene, id: string) => ['pond', 'pool'].includes(typeOf(s, id) ?? '');
/** "the desk on the left": no "to the left of" with it, or next to it. */
const sided = (s: PeopleScene, id: string) => / on the (left|right)$/.test(s.info[id]?.word ?? '');
/** The relation in words, without the verb: "next to the fridge". `second`: said after another place. */
export function phrase(s: PeopleScene, labels: Label[], c: Clause, level: Level, second = false): string {
  const w = (id: string) => (id[0] === '@' ? labels[+id.slice(1)]!.en : `the ${s.info[id]!.word}`);
  const place = { 'living-room': 'living room', office: 'office', kitchen: 'kitchen', classroom: 'classroom' }[s.id] ?? 'room';
  const a = c.a[0] ?? '';
  switch (c.rel) {
    case 'corner': return 'in the corner';
    case 'back': return `at the back of the ${place}`;
    case 'left': return `to the left of ${w(a)}`;
    case 'right': return `to the right of ${w(a)}`;
    case 'between': {
      // never "his phone and the boy" nor "the counter and the chair on the right": the long name goes where it can't be misread
      const l = c.a.map(w), swap = (sided(s, c.a[1]!) && !sided(s, a)) || (/ phone$/.test(l[0]!) && !/ phone$/.test(l[1]!));
      return `between ${l[swap ? 1 : 0]} and ${l[swap ? 0 : 1]}`;
    }
    case 'on': return `${s.info[a]!.seatPrep ?? 'on'} ${w(a)}`;
    // "in the corner, by the door"
    case 'at': return `${second && opening(s, a) ? 'by' : 'at'} ${w(a)}`;
    case 'behind': return `${flatWater(s, a) ? 'on the far side of' : 'behind'} ${w(a)}`;
    case 'near': return `${level === 'B2' ? 'close to' : 'near'} ${w(a)}`;
    case 'talking': return `talking to ${w(a)}`;
    case 'sitting': return 'sitting down';
    default: return `${c.rel} ${w(a)}`;
  }
}
/** The natural order of two places: the seat first ("on the bench, opposite the bank"), the general one last. */
function ordered(s: PeopleScene, cs: Clause[]): Clause[] {
  const rank = (c: Clause) => (c.rel === 'talking' ? 0 : c.rel === 'on' ? 1 : c.rel === 'at' ? (opening(s, c.a[0]!) ? 5 : 2) : c.rel === 'corner' ? 4 : c.rel === 'back' ? 6 : 3);
  return cs.length < 2 ? cs : [...cs].sort((a, b) => rank(a) - rank(b));
}
/** Two places that can be said together. */
function joins(s: PeopleScene, a: Clause, b: Clause): boolean {
  if (a.rel === b.rel || a.a.some((x) => b.a.includes(x))) return false;
  const side = (c: Clause) => c.rel === 'left' || c.rel === 'right', deep = (c: Clause) => c.rel === 'corner' || c.rel === 'back';
  // to the left of one thing and to the right of another is "between" them
  if (side(a) && side(b)) return false;
  if (deep(a) && deep(b)) return false;
  if ((side(a) && b.a.some((x) => sided(s, x))) || (side(b) && a.a.some((x) => sided(s, x)))) return false;
  // nobody is on the sofa and at the desk
  const here = (c: Clause) => (c.rel === 'on' && isSeat(s, c.a[0]!)) || (c.rel === 'at' && !opening(s, c.a[0]!));
  return !(here(a) && here(b));
}
type Verb = 'sitting' | 'standing' | '';
/** "is standing next to the lamp": the places in words after "is", with the verb if there is one. */
const predicate = (s: PeopleScene, labels: Label[], cs: Clause[], verb: Verb, level: Level) => `is ${verb ? `${verb} ` : ''}${ordered(s, cs).map((x, k) => phrase(s, labels, x, level, k > 0)).join(', ')}`;

// ------------------------------------------------------------------------------------------------ questions
export interface PQ {
  id: string; kind: 'find' | 'where';
  /** which arrangement of the round it is asked on */
  arr: number; target: number;
  clues: Clause[]; not: Clause[];
  /** the task as it is read and spoken */
  text: string;
  /** WHERE: the four sentences, their truth conditions and the right one */
  options: { text: string; clauses: Clause[] }[]; answer: number;
  /** full sentence with the answer ("The chef is standing next to the fridge.") */
  full: string;
}
export interface PeopleRound {
  scene: PeopleScene; level: Level; seed: number; cast: Cast; arrangements: Person[][]; labels: Label[][]; items: PQ[];
}

/** Every clause that makes sense to say in this scene at this level (true or not). */
function clausesFor(s: PeopleScene, level: Level, people: Person[]): Clause[] {
  const out: Clause[] = [], fr = s.world.frames.filter((f) => !s.info[f.id]!.mute), I = s.info;
  const wall = (id: string) => fr.find((f) => f.id === id)!.mount === 'wall';
  for (const rel of RELS[level]) {
    if (rel === 'corner') { if (s.corners) out.push({ rel, a: [] }); continue; }
    if (rel === 'back') { if (s.corners && s.id !== 'classroom') out.push({ rel, a: [] }); continue; }
    if (rel === 'alongside') { people.forEach((_, i) => out.push({ rel, a: [`@${i}`] })); continue; }
    if (rel === 'talking') { people.forEach((p, i) => { if (p.partner !== undefined) out.push({ rel, a: [`@${i}`] }); }); continue; }
    if (rel === 'between') {
      for (const a of fr) for (const b of fr) {
        if (a.x1 > b.x0 || (a.mount === 'wall') !== (b.mount === 'wall') || a.type === 'building' || b.type === 'building' || a.type === 'fence' || b.type === 'fence' || I[a.id]!.standOn || I[b.id]!.standOn) continue;
        if (a.y0 > 1.3 || b.y0 > 1.3 || b.x0 - a.x1 > 2.6) continue;
        out.push({ rel, a: [a.id, b.id] });
      }
      if (level === 'B1' || level === 'B2') people.forEach((p, i) => people.forEach((q, j) => { if (i !== j && p.x < q.x) out.push({ rel, a: [`@${i}`, `@${j}`] }); }));
      continue;
    }
    for (const f of fr) {
      // everybody by the bus stop is "at" it, sitting or not
      if (rel === 'on' && I[f.id]!.seatPrep === 'at') { out.push({ rel: 'at', a: [f.id] }); continue; }
      const i = I[f.id]!, big = f.type === 'building', flat = !!i.standOn, long = f.type === 'fence', high = f.y0 > 1.3;
      const ok =
        rel === 'on' ? !!i.seats || flat
        : rel === 'under' ? !!i.under
        : rel === 'behind' ? !!i.behind && (level === 'B2' || !flatWater(s, f.id))
        : rel === 'at' ? !!i.at && !i.seats
        : rel === 'opposite' ? !!i.opposite
        : rel === 'in front of' ? !flat && f.type !== 'tree' && f.type !== 'clock'
        : flat || big || long || high ? false
        : rel === 'left' || rel === 'right' ? !wall(f.id) && !sided(s, f.id) : true;
      if (ok) out.push({ rel, a: [f.id] });
    }
    // "by" somebody also means on their side: only things; at B2 people are "alongside" one another
    if (rel === 'next to' || (rel === 'beside' && level !== 'B2')) people.forEach((_, i) => out.push({ rel, a: [`@${i}`] }));
  }
  return out;
}
/** Tighter relations first: they are what the question is about. */
const WEIGHT: Partial<Record<Rel, number>> = { near: 0.3, by: 0.7, corner: 0.9, back: 0.4, at: 1.1, between: 1.5, on: 1.2, behind: 1.3, opposite: 1.4, under: 1.1, talking: 0.8 };
/** Words that could be mistaken for one another: the best wrong options. */
const CONFUSES: Partial<Record<Rel, Rel[]>> = {
  'next to': ['in front of', 'behind', 'between', 'on', 'at'], beside: ['in front of', 'behind', 'between', 'on', 'at'], by: ['behind', 'in front of', 'between', 'corner'], alongside: ['behind', 'in front of', 'between', 'opposite'],
  'in front of': ['behind', 'next to', 'opposite', 'beside', 'on', 'between', 'at', 'near'], behind: ['in front of', 'next to', 'beside', 'on', 'between'], between: ['next to', 'beside', 'behind', 'in front of', 'near', 'corner'],
  on: ['behind', 'next to', 'in front of', 'beside', 'near'], near: ['behind', 'on', 'between', 'at', 'corner'], left: ['right', 'behind', 'in front of'], right: ['left', 'behind', 'in front of'],
  at: ['behind', 'opposite', 'in front of', 'corner'], opposite: ['in front of', 'behind', 'next to', 'at'], corner: ['between', 'in front of', 'behind'], under: ['in front of', 'between', 'behind', 'next to'], back: ['corner', 'behind'], talking: ['next to', 'behind'],
};
/** Words above A1: they come up less often there. */
const HARD_A1 = /filing cabinet|chest of drawers|paddling pool/;
/** Words that would hardly ever be a wrong option by themselves: the pupil would learn that "near" is always right. */
const QUIET: Partial<Record<Rel, number>> = { near: 4, at: 4, by: 4, corner: 0.6, 'next to': 2, beside: 2 };
const keyOf = (c: Clause) => `${c.rel}|${c.a.join()}`;
const SIT: Clause = { rel: 'sitting', a: [] };

function pickWeighted<T>(rnd: () => number, list: T[], w: (x: T) => number): T | undefined {
  const sum = list.reduce((a, x) => a + w(x), 0);
  let q = rnd() * sum;
  for (const x of list) { q -= w(x); if (q <= 0) return x; }
  return list[list.length - 1];
}

/** A B2 riddle: its places and what to rule out; `tight` when neither place would be enough alone. */
interface Riddle { cs: Clause[]; no?: Clause; tight?: boolean }
/** What the round has said: each place (relation and things) once, and how many times each preposition. */
type Said = Map<string, number>;
export class Asker {
  readonly j: Judge;
  readonly all: Clause[];
  private table: Map<Clause, Truth>[];
  private riddles: Riddle[][] = [];
  constructor(readonly s: PeopleScene, readonly people: Person[], readonly labels: Label[], readonly level: Level) {
    this.j = new Judge(s, people);
    this.all = clausesFor(s, level, people);
    this.table = people.map((_, i) => new Map(this.all.map((c) => [c, c.a.includes(`@${i}`) ? 'm' as Truth : this.j.truth(i, c)])));
  }
  t(i: number, c: Clause): Truth { return this.table[i]!.get(c) ?? this.j.truth(i, c); }
  trueOf(i: number) { return this.all.filter((c) => this.t(i, c) === 'y'); }
  /** What somebody does there: sitting on a seat, standing behind it; whoever is talking just talks. A1 only says where. */
  private verb(i: number, cs: Clause[]): Verb {
    const c = ordered(this.s, cs)[0]!, id = c.a[0] ?? '';
    if (this.level === 'A1' || c.rel === 'talking') return '';
    if (c.rel === 'on') return isSeat(this.s, id) ? 'sitting' : 'standing';
    if (!this.people[i]!.seat) return 'standing';
    if (this.t(i, c) !== 'n' || (c.rel === 'at' && sitAt(this.s, id))) return 'sitting';
    // a false place for somebody who is sitting: nobody sits on the floor behind the sofa
    return ['left', 'right', 'near', 'corner', 'back', 'opposite'].includes(c.rel) ? 'sitting' : 'standing';
  }
  private sentence(i: number, cs: Clause[]) { return `${cap(this.labels[i]!.en)} ${predicate(this.s, this.labels, cs, this.verb(i, cs), this.level)}.`; }
  /** An option: "She is on the sofa." (A1, A2), "She's sitting on the sofa." (B1, B2). */
  private option(i: number, cs: Clause[], verb: Verb) {
    const p = predicate(this.s, this.labels, cs, verb, this.level), he = this.labels[i]!.he;
    return this.level === 'A1' || this.level === 'A2' ? `${he} ${p}.` : `${he}'s ${p.slice(3)}.`;
  }
  /** Mentions somebody by a name the pupil must already know: never in the easiest level, never the target itself. */
  private fair(i: number, c: Clause) { return !c.a.includes(`@${i}`) && (this.level !== 'A1' || !c.a.some((x) => x[0] === '@')); }
  /** Words a little hard for A1. */
  private hard(c: Clause) { return this.level === 'A1' && c.a.some((x) => HARD_A1.test(this.s.info[x]?.word ?? '')); }
  /** Those places (and what is ruled out) leave nobody but them. */
  private alone(i: number, cs: Clause[], no?: Clause) { return this.people.every((_, k) => k === i || cs.some((c) => this.t(k, c) === 'n') || (!!no && this.t(k, no) === 'y')); }
  /** True places of somebody not said yet in the round, and how much each one is wanted. */
  private mine(i: number, used: Said) { return this.trueOf(i).filter((c) => this.fair(i, c) && !used.has(keyOf(c))); }
  private want(used: Said) { return (c: Clause) => 0.45 ** (used.get(c.rel) ?? 0) * (this.hard(c) ? 0.25 : 1) * (WEIGHT[c.rel] ?? 1); }

  find(rnd: () => number, i: number, used: Said, named: boolean): Omit<PQ, 'id' | 'arr'> | null {
    const mine = this.mine(i, used), fresh = this.want(used), lv = this.level;
    const made = (text: string, cs: Clause[], no: Clause[] = []) => ({ kind: 'find' as const, target: i, clues: ordered(this.s, cs), not: no, text, options: [], answer: -1, full: this.sentence(i, cs) });
    if (lv === 'B2') {
      const pick = this.riddle(rnd, i, used);
      if (!pick) return null;
      const { cs, no } = pick, verb = this.verb(i, cs), said = (v: Verb) => predicate(this.s, this.labels, cs, v, lv).slice(3);
      if (!no) return made(`Someone is ${said(verb)}. Who is it?`, cs);
      // "isn't sitting down" already says that they are standing
      const down = no.rel === 'sitting';
      return made(`This person isn't ${phrase(this.s, this.labels, no, lv)}. They're ${said(down ? '' : verb)}. Who is it?`, cs, [no]);
    }
    const c = pickWeighted(rnd, mine.filter((q) => this.alone(i, [q])), fresh);
    if (!c) return null;
    // the very first question of A1 is a warm-up: it says who
    if (named) return made(`${this.sentence(i, [c])} Find ${this.labels[i]!.en}.`, [c]);
    const p = predicate(this.s, this.labels, [c], this.verb(i, [c]), lv);
    return made(lv === 'A1' ? `Who ${p}?` : lv === 'A2' ? (rnd() < 0.5 ? `Find the person who ${p}.` : `Who ${p}?`) : `Someone ${p}. Who is it?`, [c]);
  }
  /** B2: two places, or one or two and something to rule out. The denial is only there when the places don't settle it. */
  private riddle(rnd: () => number, i: number, used: Said): Riddle | null {
    const fresh = this.want(used), list = (this.riddles[i] ??= this.riddlesOf(i)).filter((q) => !q.cs.some((c) => used.has(keyOf(c))) && !(q.no && used.has(keyOf(q.no))));
    const denied = list.filter((q) => q.no), tight = list.filter((q) => q.tight), pool = denied.length && rnd() < 0.5 ? denied : tight.length ? tight : list;
    return pickWeighted(rnd, pool, (q) => q.cs.reduce((a, c) => a * fresh(c), q.cs.length > 1 ? 1 : 0.8)) ?? null;
  }
  private riddlesOf(i: number): Riddle[] {
    const mine = this.trueOf(i).filter((c) => this.fair(i, c)), single = mine.map((c) => this.alone(i, [c]));
    const out: Riddle[] = [], loose = mine.filter((_, k) => !single[k]).map((c) => [c]);
    mine.forEach((a, k) => mine.slice(k + 1).forEach((b, m) => {
      if (!joins(this.s, a, b)) return;
      if (this.alone(i, [a, b])) out.push({ cs: [a, b], tight: !single[k] && !single[k + 1 + m] }); else loose.push([a, b]);
    }));
    // "isn't sitting down" / "isn't beside the plant": false for the target, true for somebody else
    const nos = [SIT, ...this.all.filter((q) => ['behind', 'beside', 'at'].includes(q.rel) && q.a[0]![0] !== '@')].filter((q) => this.t(i, q) === 'n' && this.people.some((_, k) => k !== i && this.t(k, q) === 'y'));
    for (const cs of loose) for (const no of nos) if (!cs.some((c) => c.a.some((x) => no.a.includes(x))) && this.alone(i, cs, no)) out.push({ cs, no });
    return out;
  }

  where(rnd: () => number, i: number, used: Said): Omit<PQ, 'id' | 'arr'> | null {
    const lv = this.level, s = this.s, want = this.want(used), mine = this.mine(i, used);
    const wrong = this.all.filter((c) => this.fair(i, c) && this.t(i, c) === 'n' && c.rel !== 'talking');
    for (let n = 0; n < 24; n++) {
      const right = pickWeighted(rnd, mine, want);
      if (!right) return null;
      // B2 sometimes joins two facts (always when they are talking: that alone is not a place); the wrong options can then be half true
      const more = right.rel === 'talking' || (lv === 'B2' && rnd() < 0.5) ? pickWeighted(rnd, mine.filter((c) => c.rel !== 'talking' && joins(s, right, c)), want) : undefined;
      if (right.rel === 'talking' && !more) continue;
      const good = more ? [right, more] : [right];
      const seated = this.verb(i, good) === 'sitting';
      const conf = CONFUSES[right.rel] ?? [];
      const score = new Map(wrong.map((c) => [c, (c.a.some((x) => right.a.includes(x)) ? 3 : 0) + (conf.includes(c.rel) ? 2 : 0) + (c.rel === right.rel ? QUIET[c.rel] ?? 0.6 : 0) + rnd() * 1.6 + (QUIET[c.rel] ? 1.3 : WEIGHT[c.rel] ?? 1)
        // A1 has a single "at" (the bus stop): it has to be wrong sometimes too
        + (lv === 'A1' && c.rel === 'at' ? 1.6 : 0)
        // somebody who sits gets another place to sit among the options
        + (seated && c.rel === 'on' && isSeat(s, c.a[0]!) ? 2.4 : 0) - (this.hard(c) ? 2 : 0)]));
      const list = [...wrong].sort((a, b) => score.get(b)! - score.get(a)!);
      const opts: Clause[][] = [];
      const rels = new Map<Rel, number>(), refs = new Map<string, number>();
      for (const c of list) {
        if (opts.length === 3) break;
        if ((rels.get(c.rel) ?? 0) >= (c.rel === 'between' && right.rel !== 'between' ? 1 : 2) || c.a.some((x) => (refs.get(x) ?? 0) >= 2)) continue;
        // half true: the first part is right, the second is not
        const o = !more ? [c] : opts.length < 2 && joins(s, right, c) ? [right, c] : joins(s, c, more) ? [c, more] : null;
        if (!o || this.j.all(i, o) !== 'n') continue;
        opts.push(o);
        rels.set(c.rel, (rels.get(c.rel) ?? 0) + 1);
        c.a.forEach((x) => refs.set(x, (refs.get(x) ?? 0) + 1));
      }
      if (opts.length < 3) continue;
      const mix = shuffleWith(rnd, [good, ...opts]), verbs = mix.map((cs) => this.verb(i, cs));
      // the posture must not give the answer away: if only the right one sits, nobody says what they are doing
      const hide = seated && verbs.filter((v) => v === 'sitting').length < 2;
      const options = mix.map((cs, k) => ({ clauses: ordered(s, cs), text: this.option(i, cs, hide ? '' : verbs[k]!) }));
      if (new Set(options.map((o) => o.text)).size < 4) continue;
      return { kind: 'where', target: i, clues: ordered(s, good), not: [], text: `Where is ${this.labels[i]!.en}?`, options, answer: mix.indexOf(good), full: this.sentence(i, good) };
    }
    return null;
  }
}

/** A whole round for a place and a level. `planner` belongs to that place. */
export function buildPeopleRound(planner: Planner, level: Level, seed: number): PeopleRound {
  const s = planner.s;
  let last: PeopleRound | null = null;
  for (let k = 0; k < 12; k++) {
    const rnd = rngOf(seed * 7919 + k * 104729 + level.charCodeAt(1) * 31 + level.charCodeAt(0));
    let cast = pickCast(s, level, rnd);
    const arrangements: Person[][] = [], labels: Label[][] = [];
    for (let a = 0; a < 3; a++) {
      const people = planner.arrange(rnd, cast.ids, { clips: cast.clips, pair: cast.pair, min: cast.ids.length });
      if (!people) break;
      arrangements.push(people); labels.push(cast.labels);
    }
    if (arrangements.length < 3) {
      // no room for everybody: one person fewer (never a bad place)
      if (cast.ids.length <= 3) continue;
      const drop = cast.ids.findIndex((_, i) => !cast.pair?.includes(i) && !cast.clips[i]);
      const keep = cast.ids.map((_, i) => i).filter((i) => i !== (drop < 0 ? cast.ids.length - 1 : drop));
      const at = (i: number) => keep.indexOf(i);
      const pair = cast.pair && keep.includes(cast.pair[0]) && keep.includes(cast.pair[1]) ? [at(cast.pair[0]), at(cast.pair[1])] as [number, number] : null;
      const ids = keep.map((i) => cast.ids[i]!), clips = keep.map((i) => cast.clips[i]);
      const lb = labelsOf(ids, clips, level);
      if (!lb) continue;
      cast = { ids, clips, pair, labels: lb };
      arrangements.length = 0; labels.length = 0;
      for (let a = 0; a < 3; a++) { const p = planner.arrange(rnd, ids, { clips, pair, min: ids.length }); if (p) { arrangements.push(p); labels.push(lb); } }
      if (arrangements.length < 3) continue;
    }
    const per = [4, 3, 3], ask = arrangements.map((p) => new Asker(s, p, cast.labels, level)), stuck = [0, 0, 0];
    // nothing is said twice in a round: if that leaves nothing to ask, the ten are chosen again (it is quick); and if it
    // keeps happening, the people of that part take other places
    for (let n = 0; n < 240; n++) {
      if (n % 40 === 39) {
        const a = stuck.indexOf(Math.max(...stuck)), people = planner.arrange(rnd, cast.ids, { clips: cast.clips, pair: cast.pair, min: cast.ids.length });
        if (people) { arrangements[a] = people; ask[a] = new Asker(s, people, cast.labels, level); }
        stuck.fill(0);
      }
      const items: PQ[] = [], used: Said = new Map(), asked = new Map<number, number>();
      let kind: 'find' | 'where' = 'find';
      for (let a = 0; a < 3 && items.length === [0, 4, 7][a]; a++) {
        let prev = -1;
        for (let q = 0; q < per[a]!; q++) {
          const order = shuffleWith(rnd, arrangements[a]!.map((_, i) => i)).sort((x, y) => (asked.get(x) ?? 0) + (x === prev ? 5 : 0) - (asked.get(y) ?? 0) - (y === prev ? 5 : 0));
          let made: Omit<PQ, 'id' | 'arr'> | null = null;
          for (const i of order) {
            made = kind === 'find' ? ask[a]!.find(rnd, i, used, level === 'A1' && !items.length) : ask[a]!.where(rnd, i, used);
            if (made) break;
          }
          if (!made) { stuck[a]!++; break; }
          prev = made.target;
          asked.set(made.target, (asked.get(made.target) ?? 0) + 1);
          for (const c of [...made.clues, ...made.not]) { used.set(keyOf(c), 1); used.set(c.rel, (used.get(c.rel) ?? 0) + 1); }
          items.push({ ...made, id: `${s.id}-${level}-${seed}-${items.length}`, arr: a });
          kind = kind === 'find' ? 'where' : 'find';
        }
      }
      if (!last || items.length > last.items.length || items.length === PEOPLE_ROUND) last = { scene: s, level, seed, cast, arrangements: [...arrangements], labels, items };
      if (items.length === PEOPLE_ROUND) return last;
    }
  }
  if (last && last.items.length) return last;
  throw new Error(`sin ronda para ${s.id} ${level}`);
}
