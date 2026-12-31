/* One play-through: which question is on the table and what has happened so far.
   Pure functions (old session in, new session out) on top of the rules engine. */
import type { Tx } from '@/lib/gameLang';
import { RIVER } from './maps/river';
import { createRules, total, zero, KINDS, type ActionId, type Counts, type DifficultyId, type Rules, type State, type Stumble, type TripResult } from './rules';
import {
  ACTIONS, AFTER, cause, epilogue, experiments, HANDS_FULL, lawLine, MISHAP, NOBODY_ROWS, PEOPLE, STUCK_HINT, tripPrompt, whatIf,
  type Gap, type LawId, type Line, type TripSituation, type WhatIfId,
} from './sentences';
import type { SceneEvent } from './view';

export type Random = () => number;
export type CardKind = 'yes' | 'no' | 'bad';
export interface Card { kind: CardKind; line: Line; why?: Tx; fix?: Line }

export interface Review { type: 'form' | 'prediction'; said: string; right: string }
export interface PathStep { text: Tx; tides: number }

export interface Feedback {
  /** The sentence as the world proved it. */
  sentence?: Line;
  /** The false prediction it replaces. */
  crossed?: string;
  note?: Tx;
  stumble?: { kind: Stumble; how: ActionId | 'trip' };
  back: 'plan' | 'cross';
}

export interface Epilogue { gaps: Gap[]; ask: number; cards: Card[]; why?: Tx; failed: boolean; solved: boolean }

export type Phase =
  | { k: 'plan'; last?: Line; note?: Tx }
  | { k: 'predict'; action: ActionId; cond: Line; cards: Card[]; why?: Tx; failed: boolean }
  | ({ k: 'feedback' } & Feedback)
  | { k: 'cause'; stumble: { kind: Stumble; how: ActionId | 'trip' }; cards: Card[]; why?: Tx; failed: boolean; back: 'plan' | 'cross' }
  | { k: 'experiment'; i: number; ran: boolean; cards: Card[]; why?: Tx; failed: boolean; solved: boolean }
  | { k: 'cross'; load: Counts; message?: Line; note?: Tx; prompt?: { situation: TripSituation; frame: Line; cards: Card[]; why?: Tx; failed: boolean } }
  | { k: 'whatif'; pick?: WhatIfId; cards?: Card[]; why?: Tx; shown: boolean }
  | { k: 'end'; epilogue?: Epilogue };

export interface Session {
  difficulty: DifficultyId;
  variant: number;
  state: State;
  /** Board before each executed move, newest last: rewinding restores it exactly. */
  history: State[];
  /** Board before the move that caused the pending stumble. */
  beforeStumble: State | null;
  offered: ActionId[];
  phase: Phase;
  laws: LawId[];
  review: Review[];
  sentences: number;
  firstTry: number;
  path: PathStep[];
  whatIfs: number;
  experimented: boolean;
  asked: TripSituation[];
  burnt: boolean;
  burntBefore: boolean;
  /** Replay: sentences already got right are not asked again. */
  quick: boolean;
  known: string[];
  /** The crossing under way: where it started, mishap tides, tries and clean trips in a row. */
  crossing: { from: State; mishaps: number; tries: number; clean: number } | null;
  event: SceneEvent | null;
  events: number;
  holo: WhatIfId | null;
}

const cache = new Map<string, Rules>();
export function rulesFor(d: DifficultyId, variant = 0): Rules {
  const key = `${d}:${variant}`;
  let r = cache.get(key);
  if (!r) cache.set(key, (r = createRules(RIVER, d, variant)));
  return r;
}
export const rules = (s: Session) => rulesFor(s.difficulty, s.variant);
export const caseCount = (d: DifficultyId) => RIVER.difficulties[d].cases?.length ?? 1;

export function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const one = <T,>(list: readonly T[], rnd: Random): T => list[Math.floor(rnd() * list.length)];

const offerNow = (s: Session, state: State, rnd: Random) => shuffle(rules(s).offer(state), rnd);

export interface Options { variant?: number; quick?: boolean; known?: string[] }

export function newSession(difficulty: DifficultyId, rnd: Random = Math.random, o: Options = {}): Session {
  const variant = o.variant ?? 0;
  const r = rulesFor(difficulty, variant);
  const state = r.initial();
  return {
    difficulty, variant, state, history: [], beforeStumble: null, offered: shuffle(r.offer(state), rnd), phase: { k: 'plan' },
    laws: [], review: [], sentences: 0, firstTry: 0, path: [], whatIfs: r.def.whatIfs,
    experimented: false, asked: [], burnt: false, burntBefore: false, quick: !!o.quick, known: o.known ?? [],
    crossing: null, event: null, events: 0, holo: null,
  };
}

type EventBody = SceneEvent extends infer E ? (E extends SceneEvent ? Omit<E, 'id'> : never) : never;
const emit = (s: Session, e: EventBody): Session => ({ ...s, events: s.events + 1, event: { ...e, id: s.events + 1 } as SceneEvent });
const learn = (s: Session, id: LawId): Session => (s.laws.includes(id) ? s : { ...s, laws: [...s.laws, id] });
/** Scores a sentence; `key` remembers it for the next replay (or forgets it). */
function count(s: Session, firstTry: boolean, key?: string): Session {
  const known = !key ? s.known : firstTry ? [...new Set([...s.known, key])] : s.known.filter((k) => k !== key);
  return { ...s, known, sentences: s.sentences + 1, firstTry: s.firstTry + (firstTry ? 1 : 0) };
}
function miss(s: Session, item: Review, key?: string): Session {
  const known = key ? s.known.filter((k) => k !== key) : s.known;
  return s.review.some((x) => x.said === item.said) ? { ...s, known } : { ...s, known, review: [...s.review, item] };
}
const full = (cond: Line, rest: Line): Line => ({ en: `${cond.en}, ${rest.en}.`, es: `${cond.es}, ${rest.es}.` });

/* ---------- preparation: condition, then result ---------- */

export function condOf(d: DifficultyId, id: ActionId): Line {
  const a = ACTIONS[id];
  return (d === 'medium' ? a.medium : d === 'hard' ? a.hard : undefined) ?? a.cond;
}

/** Which set of sentences applies to this action now. */
function textsOf(s: Session, id: ActionId) {
  const r = rules(s);
  const res = r.apply(s.state, id);
  const out = id === 'reinforce' && total(r.def.people) === 5 ? 'five' : res.outcome;
  return { res, trio: ACTIONS[id].out[out], key: `${s.difficulty}:${id}:${out}` };
}
export const isKnown = (s: Session, id: ActionId) => s.quick && s.known.includes(textsOf(s, id).key);

export const actionName = (id: ActionId): Tx => ACTIONS[id].name;

/** Carries an action out on the board (the sentence has been dealt with). */
function act(s: Session, id: ActionId): Session {
  const { res } = textsOf(s, id);
  let n = s;
  if (res.splash) n = learn(emit(n, { type: 'splash' }), 'bridge');
  if (res.stumble) n = learn(n, 'current');
  return {
    ...n,
    state: res.state,
    history: [...n.history, s.state],
    beforeStumble: res.stumble ? s.state : null,
    burntBefore: s.burnt,
    path: [...n.path, { text: ACTIONS[id].name, tides: res.state.tides - s.state.tides }],
  };
}

export function chooseCondition(s: Session, id: ActionId, rnd: Random = Math.random): Session {
  if (s.phase.k !== 'plan' || !s.offered.includes(id)) return s;
  const { res, trio } = textsOf(s, id);
  const cond = condOf(s.difficulty, id);
  // Replay: an action already understood runs with one tap.
  if (isKnown(s, id)) {
    const n = { ...act(s, id), holo: null };
    const sentence = full(cond, trio.yes);
    if (res.stumble) return { ...n, phase: { k: 'feedback', sentence, note: AFTER[id], stumble: { kind: res.stumble, how: id }, back: 'plan' } };
    return { ...n, offered: offerNow(n, n.state, rnd), phase: { k: 'plan', last: sentence, note: AFTER[id] } };
  }
  const bad = one(trio.bad, rnd);
  const cards = shuffle<Card>([{ kind: 'yes', line: trio.yes }, { kind: 'no', line: trio.no }, { kind: 'bad', line: bad, why: bad.why, fix: bad.fix }], rnd);
  return { ...s, holo: null, phase: { k: 'predict', action: id, cond, cards, failed: false } };
}

export function cancelCondition(s: Session): Session {
  return s.phase.k === 'predict' && !s.phase.failed ? { ...s, phase: { k: 'plan' } } : s;
}

export function predict(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'predict') return s;
  const card = p.cards[i];
  if (!card) return s;
  const { res, key } = textsOf(s, p.action);
  const truth = p.cards.find((c) => c.kind === 'yes')!.line;
  if (card.kind === 'bad') {
    // The notebook shows the same sentence, corrected.
    const item: Review = { type: 'form', said: full(p.cond, card.line).en, right: full(p.cond, card.fix!).en };
    return emit(miss({ ...s, phase: { ...p, why: card.why, failed: true } }, item, key), { type: 'jam' });
  }
  let n: Session = count(s, card.kind === 'yes' && !p.failed, key);
  const crossed = card.kind === 'no' ? full(p.cond, card.line).en : undefined;
  if (crossed) n = miss(n, { type: 'prediction', said: crossed, right: full(p.cond, truth).en });
  n = act(n, p.action);
  return {
    ...n,
    phase: {
      k: 'feedback', sentence: full(p.cond, truth), crossed, back: 'plan',
      note: AFTER[p.action],
      stumble: res.stumble ? { kind: res.stumble, how: p.action } : undefined,
    },
  };
}

/** Leaves the feedback screen. */
export function proceed(s: Session, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'feedback') return s;
  const r = rules(s);
  const n = { ...s, beforeStumble: null };
  if (r.isWon(n.state)) return finish(n, rnd);
  if (p.back === 'cross' && r.canBoard(n.state)) return { ...n, phase: { k: 'cross', load: zero() } };
  return toPlan(n, rnd);
}

function finish(s: Session, rnd: Random): Session {
  if (s.difficulty !== 'hard') return { ...s, phase: { k: 'end' } };
  const r = rules(s);
  const gaps = epilogue({ ...r.way(s.state), burnt: s.burnt, neededRaft: r.crossings('base') === null });
  const ask = Math.floor(rnd() * gaps.length);
  return { ...s, phase: { k: 'end', epilogue: { gaps, ask, cards: verbCards(gaps[ask], rnd), failed: false, solved: false } } };
}

/** Mixed conditionals: complete one of the sentences of the epilogue. */
export function answerEpilogue(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'end' || !p.epilogue || p.epilogue.solved) return s;
  const e = p.epilogue;
  const card = e.cards[i];
  if (!card) return s;
  const g = e.gaps[e.ask];
  if (card.kind === 'bad') {
    const item: Review = { type: 'form', said: g.frame.en.replace('___', card.line.en), right: g.frame.en.replace('___', g.yes) };
    return miss({ ...s, phase: { ...p, epilogue: { ...e, why: card.why, failed: true } } }, item);
  }
  return count({ ...s, phase: { ...p, epilogue: { ...e, solved: true, why: undefined } } }, !e.failed);
}

const toPlan = (s: Session, rnd: Random): Session => ({ ...s, holo: null, crossing: null, offered: offerNow(s, s.state, rnd), phase: { k: 'plan' } });

export function backToPlan(s: Session, rnd: Random = Math.random): Session {
  if (s.phase.k === 'cross' && !rules(s).inPreparation(s.state)) return s;
  return toPlan(s, rnd);
}

/* ---------- experiment (zero conditional), then the raft ---------- */

const verbCards = (g: Gap, rnd: Random) =>
  shuffle<Card>([
    { kind: 'yes', line: { en: g.yes, es: '' } },
    ...g.others.map((o): Card => ({ kind: 'bad', line: { en: o.text, es: '' }, why: o.why })),
  ], rnd);

const toRaft = (s: Session): Session => ({
  ...s, holo: null, experimented: true, crossing: { from: s.state, mishaps: 0, tries: 0, clean: 0 }, phase: { k: 'cross', load: zero() },
});

export function goToRaft(s: Session, rnd: Random = Math.random): Session {
  if (s.phase.k !== 'plan' || !rules(s).canBoard(s.state)) return s;
  if (s.experimented) return toRaft(s);
  const all = experiments(s.difficulty);
  if (s.quick && all.every((e) => s.known.includes(`${s.difficulty}:law:${e.id}`))) return toRaft(all.reduce((n, e) => learn(n, e.id), s));
  return { ...s, holo: null, phase: experimentStep(s.difficulty, 0, rnd) };
}

function experimentStep(d: DifficultyId, i: number, rnd: Random): Phase {
  return { k: 'experiment', i, ran: false, cards: verbCards(experiments(d)[i], rnd), failed: false, solved: false };
}

export function runExperiment(s: Session): Session {
  if (s.phase.k !== 'experiment' || s.phase.ran) return s;
  const id = experiments(s.difficulty)[s.phase.i].id;
  return emit({ ...s, phase: { ...s.phase, ran: true } }, id === 'rower' ? { type: 'nobody' } : { type: 'spark' });
}

export function answerExperiment(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'experiment' || !p.ran || p.solved) return s;
  const e = experiments(s.difficulty)[p.i];
  const card = p.cards[i];
  if (!card) return s;
  const key = `${s.difficulty}:law:${e.id}`;
  if (card.kind === 'bad') {
    const item: Review = { type: 'form', said: e.frame.en.replace('___', card.line.en), right: e.frame.en.replace('___', e.yes) };
    return emit(miss({ ...s, phase: { ...p, why: card.why, failed: true } }, item, key), { type: 'jam' });
  }
  return learn(count({ ...s, phase: { ...p, solved: true, why: undefined } }, !p.failed, key), e.id);
}

export function nextExperiment(s: Session, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'experiment' || !p.solved) return s;
  if (p.i + 1 < experiments(s.difficulty).length) return { ...s, phase: experimentStep(s.difficulty, p.i + 1, rnd) };
  return toRaft(s);
}

/* ---------- the crossing ---------- */

export function setLoad(s: Session, load: Counts): Session {
  if (s.phase.k !== 'cross' || s.phase.prompt) return s;
  return { ...s, phase: { ...s.phase, load } };
}

/** Puts one person of the raft's bank on the raft, or takes them off (chips and scene share this). */
export function toggleRider(s: Session, k: (typeof KINDS)[number], rank: number): Session {
  const p = s.phase;
  if (p.k !== 'cross' || p.prompt) return s;
  const r = rules(s);
  if (rank < 0 || rank >= r.here(s.state)[k]) return s;
  const on = rank < p.load[k];
  if (!on && total(p.load) >= r.seats(s.state)) return s;
  return setLoad(s, { ...p.load, [k]: p.load[k] + (on ? -1 : 1) });
}

export function loadText(load: Counts, es = false): string {
  const parts = KINDS.filter((k) => load[k] > 0).map((k) => {
    const p = PEOPLE[k];
    return es ? (load[k] === 1 ? p.es : p.esMany) : load[k] === 1 ? p.one : p.many;
  });
  const and = es ? ' y ' : ' and ';
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')}${and}${parts[parts.length - 1]}`;
}

/** The sentence the game writes for a completed crossing. */
export function tripLine(load: Counts, from: 0 | 1): Line {
  const single = total(load) === 1;
  const who = KINDS.find((k) => load[k] > 0)!;
  return {
    en: `If ${loadText(load)} ${single ? 'takes' : 'take'} the raft ${from === 0 ? 'across' : 'back'}, ${single ? PEOPLE[who].the : 'they'} will reach the ${from === 0 ? 'far' : 'near'} bank.`,
    es: `Si ${loadText(load, true)} ${single ? 'lleva' : 'llevan'} la balsa ${from === 0 ? 'al otro lado' : 'de vuelta'}, ${single ? 'llegará' : 'llegarán'} a la orilla ${from === 0 ? 'de enfrente' : 'de partida'}.`,
  };
}

function situationOf(s: Session, load: Counts): TripSituation | null {
  const x: TripSituation = s.state.raftSide === 0 ? 'out' : total(load) === 1 ? 'back-alone' : 'back-with';
  if (s.asked.includes(x) || (s.quick && s.known.includes(`${s.difficulty}:trip:${x}`))) return null;
  return x;
}

export function cross(s: Session, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'cross' || p.prompt) return s;
  const res = rules(s).trip(s.state, p.load);
  if (res.kind === 'nobody-rows') {
    return learn(emit({ ...s, phase: { ...p, message: NOBODY_ROWS, note: p.load.Z ? HANDS_FULL : undefined } }, { type: 'nobody' }), 'rower');
  }
  if (res.kind !== 'ok' && res.kind !== 'flare' && res.kind !== 'bankfire') return s;
  const situation = res.kind === 'ok' ? situationOf(s, p.load) : null;
  if (!situation) return sail(s, p.load, res);
  const q = tripPrompt(situation, s.difficulty);
  const fill = (l: Line): Line => ({ en: l.en.replace('{load}', loadText(p.load)), es: l.es.replace('{load}', loadText(p.load, true)) });
  return { ...s, phase: { ...p, message: undefined, note: undefined, prompt: { situation, frame: fill(q.frame), cards: verbCards(q, rnd), failed: false } } };
}

export function answerTrip(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'cross' || !p.prompt) return s;
  const card = p.prompt.cards[i];
  if (!card) return s;
  const q = p.prompt;
  const yes = q.cards.find((c) => c.kind === 'yes')!.line.en;
  const key = `${s.difficulty}:trip:${q.situation}`;
  if (card.kind === 'bad') {
    return emit(miss({ ...s, phase: { ...p, prompt: { ...q, why: card.why, failed: true } } },
      { type: 'form', said: q.frame.en.replace('___', card.line.en), right: q.frame.en.replace('___', yes) }, key), { type: 'jam' });
  }
  const n = count({ ...s, asked: [...s.asked, q.situation] }, !q.failed, key);
  const done = sail(n, p.load, rules(s).trip(s.state, p.load));
  const sentence = { en: q.frame.en.replace('___', yes), es: q.frame.es };
  return done.phase.k === 'cross' ? { ...done, phase: { ...done.phase, message: sentence } }
    : done.phase.k === 'feedback' ? { ...done, phase: { ...done.phase, sentence } }
    : done;
}

const arrived: Tx = ['Everybody got across!', '¡Todos cruzaron!'];

function sail(s: Session, load: Counts, res: TripResult): Session {
  const r = rules(s);
  const from = s.state.raftSide;
  const step = (text: Tx): PathStep => ({ text, tides: res.cost });
  const c = s.crossing ?? { from: s.state, mishaps: 0, tries: 0, clean: 0 };
  if (res.kind === 'flare' || res.kind === 'bankfire') {
    const n = emit(s, { type: 'mishap', kind: res.kind, load, from });
    return {
      ...learn(n, 'fire'),
      burnt: true,
      burntBefore: s.burnt,
      crossing: { ...c, mishaps: c.mishaps + res.cost, tries: c.tries + 1, clean: 0 },
      state: res.state,
      history: [...n.history, s.state],
      beforeStumble: s.state,
      path: [...n.path, step(res.kind === 'flare' ? ['A fire on the raft', 'Fuego en la balsa'] : ['A fire on the bank', 'Fuego en la orilla'])],
      phase: { k: 'feedback', note: MISHAP[res.kind], stumble: { kind: res.kind, how: 'trip' }, back: 'cross' },
    };
  }
  const n = emit(s, { type: 'trip', load, from });
  const next: Session = {
    ...n,
    crossing: { ...c, tries: c.tries + 1, clean: c.clean + 1 },
    state: res.state,
    history: [...n.history, s.state],
    beforeStumble: null,
    path: [...n.path, step([`${from === 0 ? 'Across' : 'Back'}: ${loadText(load)}`, `${from === 0 ? 'Ida' : 'Vuelta'}: ${loadText(load, true)}`])],
    phase: { k: 'cross', load: zero(), message: tripLine(load, from) },
  };
  return r.isWon(res.state) ? { ...next, phase: { k: 'feedback', sentence: tripLine(load, from), note: arrived, back: 'plan' } } : next;
}

/** After three clean crossings the others can be sent over on the best route. */
export function canRush(s: Session): boolean {
  return s.phase.k === 'cross' && !s.phase.prompt && !!s.crossing && s.crossing.clean >= 3 && !!rules(s).ferry(s.state);
}
export function rush(s: Session): Session {
  if (!canRush(s)) return s;
  const route = rules(s).ferry(s.state)!;
  let state = s.state;
  for (const load of route.loads) state = rules(s).trip(state, load).state;
  const n = emit(s, { type: 'rush', trips: route.loads.length, from: s.state.raftSide });
  return {
    ...n,
    state,
    history: [...n.history, s.state],
    beforeStumble: null,
    path: [...n.path, { text: [`They finished: ${route.loads.length} ${route.loads.length === 1 ? 'crossing' : 'crossings'}`, `Terminaron: ${route.loads.length} ${route.loads.length === 1 ? 'viaje' : 'viajes'}`], tides: route.cost }],
    phase: { k: 'feedback', note: arrived, back: 'plan' },
  };
}

/** Hint once the player has tried several times and this raft cannot finish the job. */
export function hint(s: Session): Line | null {
  return s.phase.k === 'cross' && !!s.crossing && s.crossing.tries >= 3 && !rules(s).ferry(s.state) ? STUCK_HINT : null;
}

/** Hard: everyone comes back to where the crossing began; only the mishaps stay paid. */
export const canRecall = (s: Session) =>
  s.difficulty === 'hard' && s.phase.k === 'cross' && !s.phase.prompt && !!s.crossing && !rules(s).inPreparation(s.state);
export function recall(s: Session): Session {
  if (!canRecall(s)) return s;
  const c = s.crossing!;
  const state = { ...c.from, tides: c.from.tides + c.mishaps };
  return {
    ...s, state, event: null, crossing: { ...c, clean: 0 }, history: [...s.history, s.state],
    path: [...s.path, { text: ['Called everyone back', 'Llamaron a todos de vuelta'], tides: state.tides - s.state.tides }],
    phase: { k: 'cross', load: zero() },
  };
}

/** Easy only: takes the last crossing back, tides included. */
export function canUndoTrip(s: Session): boolean {
  const last = s.history[s.history.length - 1];
  return rules(s).def.undoTrips && s.phase.k === 'cross' && !s.phase.prompt && !!last && last.raftSide !== s.state.raftSide;
}
export function undoTrip(s: Session): Session {
  if (!canUndoTrip(s)) return s;
  const crossing = s.crossing && { ...s.crossing, clean: Math.max(0, s.crossing.clean - 1) };
  return { ...s, crossing, state: s.history[s.history.length - 1], history: s.history.slice(0, -1), path: s.path.slice(0, -1), event: null, phase: { k: 'cross', load: zero() } };
}

/* ---------- second conditional: "What if…?" ---------- */

export function whatIfChoices(s: Session): WhatIfId[] {
  const v = s.state.vars;
  const out: WhatIfId[] = [];
  if (v.planks !== 'raft' && v.planks !== 'none') out.push('stronger');
  if (v.rope !== 'guide') out.push('rope');
  if (v.current === 'strong') out.push('gate');
  if (v.bridge === 'hanging' && v.planks === 'bridge') out.push('bridge');
  return out;
}

export const canAsk = (s: Session) => s.phase.k === 'plan' && s.whatIfs > 0 && whatIfChoices(s).length > 0;

export function openWhatIf(s: Session): Session {
  return canAsk(s) ? { ...s, phase: { k: 'whatif', shown: false } } : s;
}

export function pickWhatIf(s: Session, id: WhatIfId, rnd: Random = Math.random): Session {
  if (s.phase.k !== 'whatif' || s.phase.shown) return s;
  const w = whatIf(id, s.state.vars.current === 'slow');
  const [will, ...others] = w.bad;
  const wrong = one(others, rnd);
  const cards = shuffle<Card>([
    { kind: 'yes', line: w.yes },
    { kind: 'bad', line: will, why: will.why },
    { kind: 'bad', line: wrong, why: wrong.why },
  ], rnd);
  return { ...s, phase: { k: 'whatif', pick: id, cards, shown: false } };
}

export function answerWhatIf(s: Session, i: number): Session {
  const p = s.phase;
  if (p.k !== 'whatif' || !p.pick || !p.cards || p.shown) return s;
  const card = p.cards[i];
  if (!card) return s;
  const cond = whatIf(p.pick, s.state.vars.current === 'slow').cond;
  const right = full(cond, p.cards.find((c) => c.kind === 'yes')!.line).en;
  if (card.kind === 'bad') {
    return emit(miss({ ...s, phase: { ...p, why: card.why } }, { type: 'form', said: full(cond, card.line).en, right }), { type: 'jam' });
  }
  return count({ ...s, whatIfs: s.whatIfs - 1, holo: p.pick, phase: { ...p, shown: true, why: undefined } }, !p.why);
}

/** What the imagined change would really mean, without spending anything. */
export function whatIfFacts(s: Session, id: WhatIfId): Tx {
  const r = rules(s);
  const hard = s.difficulty === 'hard';
  const two = r.crossings('base');
  const three = r.crossings('reinforced');
  if (id === 'stronger') {
    const need: Tx = hard
      ? ['To make this real, you need the planks, the rope and 1 tide.', 'Para hacerlo realidad necesitas las tablas, la cuerda y 1 marea.']
      : ['To make this real, you need the planks and 1 tide.', 'Para hacerlo realidad necesitas las tablas y 1 marea.'];
    const then: Tx = two === null
      ? [`Then ${three} crossings are enough. With two seats you could never get everybody across.`, `Entonces bastan ${three} viajes. Con dos puestos nunca podrías pasar a todos.`]
      : [`Then ${three} crossings are enough instead of ${two}.`, `Entonces bastan ${three} viajes en vez de ${two}.`];
    return [`${need[0]} ${then[0]}`, `${need[1]} ${then[1]}`];
  }
  if (id === 'rope') {
    const n = s.state.vars.planks === 'raft' && !hard ? three : two;
    const also: Tx = hard
      ? ['The same rope can’t hold the planks too.', 'La misma cuerda no puede sujetar también las tablas.']
      : ['', ''];
    const then: Tx = n === null
      ? ['It would make each crossing cheaper, but it would not add a seat.', 'Haría más barato cada viaje, pero no añadiría ningún puesto.']
      : [`Then ${n} crossings cost ${n} tides instead of ${n * 2}.`, `Entonces ${n} viajes cuestan ${n} mareas en vez de ${n * 2}.`];
    return [`To make this real, you need the rope and 1 tide. ${then[0]} ${also[0]}`.trim(), `Para hacerlo realidad necesitas la cuerda y 1 marea. ${then[1]} ${also[1]}`.trim()];
  }
  if (id === 'gate')
    return ['To make this real, put the crank on and close the gate (1 tide each). Then the raft can cross and the planks won’t drift away.', 'Para hacerlo realidad, pon la manivela y cierra la compuerta (1 marea cada una). La balsa podrá cruzar y las tablas no se irán.'];
  return s.state.vars.current === 'slow'
    ? ['To make this real: 1 tide to bring the bridge down, and 1 more to pick up the planks.', 'Para hacerlo realidad: 1 marea para tumbar el puente y 1 más para recoger las tablas.']
    : ['To make this real: 1 tide to bring the bridge down, and 3 more to bring the planks back from the net.', 'Para hacerlo realidad: 1 marea para tumbar el puente y 3 más para traer las tablas de la red.'];
}

export function closeWhatIf(s: Session): Session {
  return s.phase.k === 'whatif' ? { ...s, holo: null, phase: { k: 'plan' } } : s;
}

/* ---------- third conditional: explain and rewind ---------- */

export const canExplain = (s: Session) => rules(s).def.rewind && s.phase.k === 'feedback' && !!s.phase.stumble && !!s.beforeStumble;

export function explain(s: Session, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (!canExplain(s) || p.k !== 'feedback' || !p.stumble) return s;
  const c = cause(p.stumble.kind, p.stumble.how);
  const bad = one(c.bad, rnd);
  const cards = shuffle<Card>([
    { kind: 'yes', line: c.yes },
    { kind: 'no', line: c.no, why: c.whyNot },
    { kind: 'bad', line: bad, why: bad.why, fix: bad.fix },
  ], rnd);
  return { ...s, phase: { k: 'cause', stumble: p.stumble, cards, failed: false, back: p.back } };
}

export function answerCause(s: Session, i: number, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'cause' || !s.beforeStumble) return s;
  const card = p.cards[i];
  if (!card) return s;
  const right = p.cards.find((c) => c.kind === 'yes')!.line;
  if (card.kind !== 'yes') {
    const item: Review = card.kind === 'bad'
      ? { type: 'form', said: card.line.en, right: card.fix!.en }
      : { type: 'prediction', said: card.line.en, right: right.en };
    const n = miss({ ...s, phase: { ...p, why: card.why, failed: true } }, item);
    return card.kind === 'bad' ? emit(n, { type: 'jam' }) : n;
  }
  const n = count(s, !p.failed);
  const restored = s.beforeStumble;
  const back: Session = {
    ...n,
    crossing: n.crossing && p.stumble.how === 'trip' ? { ...n.crossing, mishaps: Math.max(0, n.crossing.mishaps - (n.state.tides - restored.tides)) } : null,
    state: restored,
    burnt: s.burntBefore,
    history: n.history.slice(0, -1),
    beforeStumble: null,
    event: null,
    path: [...n.path, { text: ['Went back in time', 'Volvieron atrás en el tiempo'], tides: restored.tides - n.state.tides }],
  };
  return {
    ...back,
    offered: offerNow(back, restored, rnd),
    phase: { k: 'feedback', sentence: right, note: ['You are back before the mistake, and you got your tides back.', 'Volviste a antes del error y recuperaste las mareas.'], back: p.back },
  };
}

export function skipCause(s: Session, rnd: Random = Math.random): Session {
  const p = s.phase;
  if (p.k !== 'cause') return s;
  return proceed({ ...s, phase: { k: 'feedback', back: p.back } }, rnd);
}

export const notebook = (s: Session) => s.laws.map((id) => lawLine(id, s.difficulty));
