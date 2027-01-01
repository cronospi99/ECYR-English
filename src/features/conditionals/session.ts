/* One play-through: which question is on the table and what has happened so far.
   Pure functions (old session in, new session out) on top of the rules engine.
   The map (maps/index.ts) brings the rules, the sentences and the names; a Session
   without a World is one of the river, AnySession is one of any map. */
import type { Tx } from '@/lib/gameLang';
import { mapOf, packOf, type MapId, type Sign, type Worlds } from './maps';
import { loadText } from './maps/words';
import { boardingOf, crossed, firstOrder, idOf, waiting, type Order, type PersonId, type Roster } from './roster';
import { createRules, total, zero, type Counts, type DifficultyId, type Kind, type RiverWorld, type Rules, type State, type TripResult, type World } from './rules';
import type { Gap, Line, TripSituation } from './sentences';
import type { SceneEvent } from './view';

export { loadText } from './maps/words';
export { idOf, type PersonId } from './roster';
export type { MapId } from './maps';

export type Random = () => number;
export type CardKind = 'yes' | 'no' | 'bad';
export interface Card { kind: CardKind; line: Line; why?: Tx; fix?: Line }

export interface Review { type: 'form' | 'prediction'; said: string; right: string }
export interface PathStep { text: Tx; tides: number }

export interface Stumbled<W extends World = RiverWorld> { kind: W['stumble']; how: W['action'] | 'trip' }
export interface Feedback<W extends World = RiverWorld> {
  /** The sentence as the world proved it. */
  sentence?: Line;
  /** The false prediction it replaces. */
  crossed?: string;
  note?: Tx;
  stumble?: Stumbled<W>;
  back: 'plan' | 'cross';
}

export interface Epilogue { gaps: Gap[]; ask: number; cards: Card[]; why?: Tx; failed: boolean; solved: boolean }

export type Phase<W extends World = RiverWorld> =
  | { k: 'plan'; last?: Line; note?: Tx }
  | { k: 'predict'; action: W['action']; cond: Line; cards: Card[]; why?: Tx; failed: boolean }
  | ({ k: 'feedback' } & Feedback<W>)
  | { k: 'cause'; stumble: Stumbled<W>; cards: Card[]; why?: Tx; failed: boolean; back: 'plan' | 'cross' }
  | { k: 'experiment'; i: number; ran: boolean; cards: Card[]; why?: Tx; failed: boolean; solved: boolean }
  /** `aboard`: who the people of the load are (see aboardOf). */
  | { k: 'cross'; load: Counts; aboard?: readonly PersonId[]; message?: Line; note?: Tx; prompt?: { situation: TripSituation; frame: Line; cards: Card[]; why?: Tx; failed: boolean } }
  | { k: 'whatif'; pick?: W['whatIf']; cards?: Card[]; why?: Tx; shown: boolean }
  | { k: 'end'; epilogue?: Epilogue };

export interface Session<W extends World = RiverWorld> {
  mapId: MapId;
  difficulty: DifficultyId;
  variant: number;
  state: State<W>;
  /** Board before each executed move, newest last: rewinding restores it exactly. */
  history: State<W>[];
  /** Which people of each group are on each side (roster.ts), now and at every board of the history. The rules only count them. */
  order: Order;
  orders: Order[];
  /** Places in the history of what went wrong and was not undone. */
  stumbles: number[];
  /** Board before the move that caused the pending stumble. */
  beforeStumble: State<W> | null;
  offered: W['action'][];
  phase: Phase<W>;
  laws: W['law'][];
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
  crossing: { from: State<W>; order?: Order; mishaps: number; tries: number; clean: number } | null;
  event: SceneEvent<W['stumble']> | null;
  events: number;
  holo: W['whatIf'] | null;
}
/** A play-through of whichever map. */
export type AnySession = Session<World>;
/** Tells the maps apart, for what only one of them has. */
export const onMap = <M extends MapId>(s: { mapId: MapId }, id: M): s is Session<Worlds[M]> => s.mapId === id;

const cache = new Map<string, unknown>();
export function rulesFor<M extends MapId = 'river'>(d: DifficultyId, variant = 0, mapId: M = 'river' as M): Rules<Worlds[M]> {
  const key = `${mapId}:${d}:${variant}`;
  if (!cache.has(key)) cache.set(key, createRules<Worlds[M]>(mapOf(mapId).def, d, variant));
  return cache.get(key) as Rules<Worlds[M]>;
}
type Played = Pick<AnySession, 'mapId' | 'difficulty' | 'variant'>;
export const rules = <W extends World>(s: Played & { state: State<W> }) => rulesFor(s.difficulty, s.variant, s.mapId) as unknown as Rules<W>;
/** The texts and names of the map being played. */
export const packFor = <W extends World>(s: Played & { state: State<W> }) => packOf<W>(s);
const sceneOf = <W extends World>(s: Session<W>, state = s.state) => ({ state, rules: rules(s), difficulty: s.difficulty });
export const caseCount = (d: DifficultyId, mapId: MapId = 'river') => mapOf(mapId).def.difficulties[d].cases?.length ?? 1;
/** What is remembered of a sentence; the two maps share ids such as "trip:out". */
const keyOf = (s: Played, rest: string) => `${s.mapId === 'river' ? '' : `${s.mapId}:`}${s.difficulty}:${rest}`;

export function shuffle<T>(list: readonly T[], rnd: Random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const one = <T,>(list: readonly T[], rnd: Random): T => list[Math.floor(rnd() * list.length)];

const offerNow = <W extends World>(s: Session<W>, state: State<W>, rnd: Random) => shuffle(rules(s).offer(state), rnd);

export interface Options<M extends MapId = 'river'> { mapId?: M; variant?: number; quick?: boolean; known?: string[] }

export function newSession<M extends MapId = 'river'>(difficulty: DifficultyId, rnd: Random = Math.random, o: Options<M> = {}): Session<Worlds[M]> {
  const variant = o.variant ?? 0, mapId = o.mapId ?? ('river' as M);
  const r = rulesFor(difficulty, variant, mapId);
  const state = r.initial();
  return {
    mapId, difficulty, variant, state, history: [], order: firstOrder(r.def.people), orders: [], stumbles: [], beforeStumble: null,
    offered: shuffle(r.offer(state), rnd), phase: { k: 'plan' },
    laws: [], review: [], sentences: 0, firstTry: 0, path: [], whatIfs: r.def.whatIfs,
    experimented: false, asked: [], burnt: false, burntBefore: false, quick: !!o.quick, known: o.known ?? [],
    crossing: null, event: null, events: 0, holo: null,
  };
}

/* ---------- who is who ---------- */

const whereabouts = <W extends World>(s: Session<W>) => ({ people: rules(s).def.people, far: s.state.far, raftSide: s.state.raftSide });
/** The people on the raft (or in the cabin) now, seat by seat. */
export const aboardOf = <W extends World>(s: Session<W>): PersonId[] =>
  (s.phase.k === 'cross' ? boardingOf(whereabouts(s), s.phase.load, { order: s.order, aboard: s.phase.aboard }) : []);
/** Who of a group is on a side (0 near or lobby, 1 far or upstairs), riders included. */
export const bankOf = <W extends World>(s: Session<W>, kind: Kind, side: 0 | 1): PersonId[] => waiting(whereabouts(s), kind, side, s.order).map((i) => idOf(kind, i));
/** For the scene: toScene(state, people, seats, load, rosterOf(s)). */
export const rosterOf = <W extends World>(s: Session<W>): Roster => ({ order: s.order, aboard: aboardOf(s) });

type Body<E> = E extends { id: number } ? Omit<E, 'id'> : never;
const emit = <W extends World>(s: Session<W>, e: Body<SceneEvent<W['stumble']>>): Session<W> =>
  ({ ...s, events: s.events + 1, event: { ...e, id: s.events + 1 } as unknown as SceneEvent<W['stumble']> });
const learn = <W extends World>(s: Session<W>, id: W['law']): Session<W> => (s.laws.includes(id) ? s : { ...s, laws: [...s.laws, id] });
/** Shows a sign of the map in the scene. */
function show<W extends World>(s: Session<W>, sign: Sign | undefined, load: Counts = zero()): Session<W> {
  if (!sign) return s;
  return emit(s, (sign.type === 'refused' ? { ...sign, load, from: s.state.raftSide } : sign) as Body<SceneEvent<W['stumble']>>);
}
/** Leaves the board as it is now in the history, before changing it. */
const note = <W extends World>(s: Session<W>, stumbled = false) =>
  ({ history: [...s.history, s.state], orders: [...s.orders, s.order], stumbles: stumbled ? [...s.stumbles, s.history.length] : s.stumbles });
/** Takes the history back to one of its boards. */
const backTo = <W extends World>(s: Session<W>, i: number) =>
  ({ state: s.history[i], history: s.history.slice(0, i), order: s.orders[i] ?? s.order, orders: s.orders.slice(0, i), stumbles: s.stumbles.filter((x) => x < i) });
/** Scores a sentence; `key` remembers it for the next replay (or forgets it). */
function count<W extends World>(s: Session<W>, firstTry: boolean, key?: string): Session<W> {
  const known = !key ? s.known : firstTry ? [...new Set([...s.known, key])] : s.known.filter((k) => k !== key);
  return { ...s, known, sentences: s.sentences + 1, firstTry: s.firstTry + (firstTry ? 1 : 0) };
}
function miss<W extends World>(s: Session<W>, item: Review, key?: string): Session<W> {
  const known = key ? s.known.filter((k) => k !== key) : s.known;
  return s.review.some((x) => x.said === item.said) ? { ...s, known } : { ...s, known, review: [...s.review, item] };
}
const full = (cond: Line, rest: Line): Line => ({ en: `${cond.en}, ${rest.en}.`, es: `${cond.es}, ${rest.es}.` });

/* ---------- preparation: condition, then result ---------- */

export function condOf<M extends MapId = 'river'>(d: DifficultyId, id: Worlds[M]['action'], mapId: M = 'river' as M): Line {
  const a = packOf<World>({ mapId }).actions[id];
  return (d === 'medium' ? a.medium : d === 'hard' ? a.hard : undefined) ?? a.cond;
}
/** The condition of an action in the map being played. */
export const condFor = <W extends World>(s: Session<W>, id: W['action']): Line => condOf(s.difficulty, id as never, s.mapId);

/** Which set of sentences applies to this action now. */
function textsOf<W extends World>(s: Session<W>, id: W['action']) {
  const m = packFor(s);
  const res = rules(s).apply(s.state, id);
  const out = m.outcome(sceneOf(s), id, res.outcome);
  return { res, trio: m.actions[id].out[out], key: keyOf(s, `${id}:${out}`) };
}
export const isKnown = <W extends World>(s: Session<W>, id: W['action']) => s.quick && s.known.includes(textsOf(s, id).key);

export const actionName = <M extends MapId = 'river'>(id: Worlds[M]['action'], mapId: M = 'river' as M): Tx => packOf<World>({ mapId }).actions[id].name;

/** Carries an action out on the board (the sentence has been dealt with). */
function act<W extends World>(s: Session<W>, id: W['action']): Session<W> {
  const { res } = textsOf(s, id);
  const { sign, laws } = packFor(s).effect(id, res);
  const n = laws.reduce((x, law) => learn(x, law), show(s, sign));
  return {
    ...n,
    state: res.state,
    ...note(s, !!res.stumble),
    beforeStumble: res.stumble ? s.state : null,
    burntBefore: s.burnt,
    path: [...n.path, { text: packFor(s).actions[id].name, tides: res.state.tides - s.state.tides }],
  };
}

export function chooseCondition<W extends World>(s: Session<W>, id: W['action'], rnd?: Random): Session<W>;
// the last signature is the one Parameters<> reads (tutorial/story.ts)
export function chooseCondition(s: Session, id: RiverWorld['action'], rnd?: Random): Session;
export function chooseCondition<W extends World>(s: Session<W>, id: W['action'], rnd: Random = Math.random): Session<W> {
  if (s.phase.k !== 'plan' || !s.offered.includes(id)) return s;
  const { res, trio } = textsOf(s, id);
  const cond = condFor(s, id);
  // Replay: an action already understood runs with one tap.
  if (isKnown(s, id)) {
    const n = { ...act(s, id), holo: null };
    const sentence = full(cond, trio.yes), after = packFor(s).after(id, res.stumble);
    if (res.stumble) return { ...n, phase: { k: 'feedback', sentence, note: after, stumble: { kind: res.stumble, how: id }, back: 'plan' } };
    return { ...n, offered: offerNow(n, n.state, rnd), phase: { k: 'plan', last: sentence, note: after } };
  }
  const bad = one(trio.bad, rnd);
  const cards = shuffle<Card>([{ kind: 'yes', line: trio.yes }, { kind: 'no', line: trio.no }, { kind: 'bad', line: bad, why: bad.why, fix: bad.fix }], rnd);
  return { ...s, holo: null, phase: { k: 'predict', action: id, cond, cards, failed: false } };
}

export function cancelCondition<W extends World>(s: Session<W>): Session<W> {
  return s.phase.k === 'predict' && !s.phase.failed ? { ...s, phase: { k: 'plan' } } : s;
}

export function predict<W extends World>(s: Session<W>, i: number): Session<W> {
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
  let n = count(s, card.kind === 'yes' && !p.failed, key);
  const crossed = card.kind === 'no' ? full(p.cond, card.line).en : undefined;
  if (crossed) n = miss(n, { type: 'prediction', said: crossed, right: full(p.cond, truth).en });
  n = act(n, p.action);
  return {
    ...n,
    phase: {
      k: 'feedback', sentence: full(p.cond, truth), crossed, back: 'plan',
      note: packFor(s).after(p.action, res.stumble),
      stumble: res.stumble ? { kind: res.stumble, how: p.action } : undefined,
    },
  };
}

/** Leaves the feedback screen. */
export function proceed<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  const p = s.phase;
  if (p.k !== 'feedback') return s;
  const r = rules(s);
  const n = { ...s, beforeStumble: null };
  if (r.isWon(n.state)) return finish(n, rnd);
  if (p.back === 'cross' && r.canBoard(n.state)) return { ...n, phase: { k: 'cross', load: zero() } };
  return toPlan(n, rnd);
}

function finish<W extends World>(s: Session<W>, rnd: Random): Session<W> {
  if (s.difficulty !== 'hard') return { ...s, phase: { k: 'end' } };
  const gaps = packFor(s).epilogue(sceneOf(s), { burnt: s.burnt, stumbled: s.stumbles.length > 0 });
  const ask = Math.floor(rnd() * gaps.length);
  return { ...s, phase: { k: 'end', epilogue: { gaps, ask, cards: verbCards(gaps[ask], rnd), failed: false, solved: false } } };
}

/** Mixed conditionals: complete one of the sentences of the epilogue. */
export function answerEpilogue<W extends World>(s: Session<W>, i: number): Session<W> {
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

const toPlan = <W extends World>(s: Session<W>, rnd: Random): Session<W> => ({ ...s, holo: null, crossing: null, offered: offerNow(s, s.state, rnd), phase: { k: 'plan' } });

export function backToPlan<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  if (s.phase.k === 'cross' && !rules(s).inPreparation(s.state)) return s;
  return toPlan(s, rnd);
}

/* ---------- experiment (zero conditional), then the raft ---------- */

const verbCards = (g: Gap, rnd: Random) =>
  shuffle<Card>([
    { kind: 'yes', line: { en: g.yes, es: '' } },
    ...g.others.map((o): Card => ({ kind: 'bad', line: { en: o.text, es: '' }, why: o.why })),
  ], rnd);

const toRaft = <W extends World>(s: Session<W>): Session<W> => ({
  ...s, holo: null, experimented: true, crossing: { from: s.state, order: s.order, mishaps: 0, tries: 0, clean: 0 }, phase: { k: 'cross', load: zero() },
});

export function goToRaft<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  if (s.phase.k !== 'plan' || !rules(s).canBoard(s.state)) return s;
  if (s.experimented) return toRaft(s);
  const all = packFor(s).experiments(s.difficulty);
  if (s.quick && all.every((e) => s.known.includes(keyOf(s, `law:${e.id}`)))) return toRaft(all.reduce<Session<W>>((n, e) => learn(n, e.id), s));
  return { ...s, holo: null, phase: experimentStep(s, 0, rnd) };
}

function experimentStep<W extends World>(s: Session<W>, i: number, rnd: Random): Phase<W> {
  return { k: 'experiment', i, ran: false, cards: verbCards(packFor(s).experiments(s.difficulty)[i], rnd), failed: false, solved: false };
}

export function runExperiment<W extends World>(s: Session<W>): Session<W> {
  if (s.phase.k !== 'experiment' || s.phase.ran) return s;
  const m = packFor(s), id = m.experiments(s.difficulty)[s.phase.i].id;
  return show({ ...s, phase: { ...s.phase, ran: true } }, m.sign(id));
}

export function answerExperiment<W extends World>(s: Session<W>, i: number): Session<W> {
  const p = s.phase;
  if (p.k !== 'experiment' || !p.ran || p.solved) return s;
  const e = packFor(s).experiments(s.difficulty)[p.i];
  const card = p.cards[i];
  if (!card) return s;
  const key = keyOf(s, `law:${e.id}`);
  if (card.kind === 'bad') {
    const item: Review = { type: 'form', said: e.frame.en.replace('___', card.line.en), right: e.frame.en.replace('___', e.yes) };
    return emit(miss({ ...s, phase: { ...p, why: card.why, failed: true } }, item, key), { type: 'jam' });
  }
  return learn(count({ ...s, phase: { ...p, solved: true, why: undefined } }, !p.failed, key), e.id);
}

export function nextExperiment<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  const p = s.phase;
  if (p.k !== 'experiment' || !p.solved) return s;
  if (p.i + 1 < packFor(s).experiments(s.difficulty).length) return { ...s, phase: experimentStep(s, p.i + 1, rnd) };
  return toRaft(s);
}

/* ---------- the crossing ---------- */

export function setLoad<W extends World>(s: Session<W>, load: Counts): Session<W> {
  return loaded(s, load, aboardOf(s));
}
/** So many people of each group; `prefer` says which of them, and the next in order fill the rest. */
function loaded<W extends World>(s: Session<W>, load: Counts, prefer: readonly PersonId[]): Session<W> {
  if (s.phase.k !== 'cross' || s.phase.prompt) return s;
  return { ...s, phase: { ...s.phase, load, aboard: boardingOf(whereabouts(s), load, { order: s.order, aboard: prefer }) } };
}

/** Puts one person of the raft's bank on the raft, or takes them off (chips and scene share this).
    `who`: that person ("X1"), or a place in the queue of the group: one already taken removes the last to get on. */
export function toggleRider<W extends World>(s: Session<W>, k: Kind, who: number | PersonId): Session<W> {
  const p = s.phase;
  if (p.k !== 'cross' || p.prompt) return s;
  const bank = bankOf(s, k, s.state.raftSide), aboard = aboardOf(s);
  const mine = bank.filter((id) => aboard.includes(id)), free = bank.filter((id) => !aboard.includes(id));
  const id = typeof who === 'string' ? who : who < 0 || who >= bank.length ? undefined : who < p.load[k] ? mine[mine.length - 1] : free[0];
  if (!id || !bank.includes(id)) return s;
  const on = aboard.includes(id);
  if (!on && total(p.load) >= rules(s).seats(s.state)) return s;
  return loaded(s, { ...p.load, [k]: p.load[k] + (on ? -1 : 1) }, on ? aboard.filter((x) => x !== id) : [...aboard, id]);
}

/** The sentence the game writes for a completed crossing of the river. */
export const tripLine = (load: Counts, from: 0 | 1): Line => mapOf('river').tripLine(load, from);

function situationOf<W extends World>(s: Session<W>, load: Counts): TripSituation | null {
  const x: TripSituation = s.state.raftSide === 0 ? 'out' : total(load) === 1 ? 'back-alone' : 'back-with';
  if (s.asked.includes(x) || (s.quick && s.known.includes(keyOf(s, `trip:${x}`)))) return null;
  return x;
}

export function cross<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  const p = s.phase;
  if (p.k !== 'cross' || p.prompt) return s;
  const m = packFor(s), res = rules(s).trip(s.state, p.load);
  const no = m.refused(sceneOf(s), res.kind, p.load);
  if (no) {
    const n = show({ ...s, phase: { ...p, message: no.message, note: no.note } }, no.sign, p.load);
    return no.law ? learn(n, no.law) : n;
  }
  if (res.kind !== 'ok' && !m.mishap(res.kind)) return s;
  const situation = res.kind === 'ok' ? situationOf(s, p.load) : null;
  if (!situation) return sail(s, p.load, res);
  const q = m.tripPrompt(situation, s.difficulty);
  const fill = (l: Line): Line => ({ en: l.en.replace('{load}', loadText(p.load)), es: l.es.replace('{load}', loadText(p.load, true)) });
  return { ...s, phase: { ...p, message: undefined, note: undefined, prompt: { situation, frame: fill(q.frame), cards: verbCards(q, rnd), failed: false } } };
}

/** The button of the crossing: with nobody on board it is "not yet", and nothing moves or costs. */
export function depart<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  return s.phase.k === 'cross' && total(s.phase.load) > 0 ? cross(s, rnd) : s;
}

export function answerTrip<W extends World>(s: Session<W>, i: number): Session<W> {
  const p = s.phase;
  if (p.k !== 'cross' || !p.prompt) return s;
  const card = p.prompt.cards[i];
  if (!card) return s;
  const q = p.prompt;
  const yes = q.cards.find((c) => c.kind === 'yes')!.line.en;
  const key = keyOf(s, `trip:${q.situation}`);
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

function sail<W extends World>(s: Session<W>, load: Counts, res: TripResult<W>): Session<W> {
  const r = rules(s), m = packFor(s);
  const from = s.state.raftSide, who = aboardOf(s);
  const step = (text: Tx): PathStep => ({ text, tides: res.cost });
  const c = s.crossing ?? { from: s.state, order: s.order, mishaps: 0, tries: 0, clean: 0 };
  const bad = m.mishap(res.kind);
  if (bad) {
    const n = emit(s, { type: 'mishap', kind: bad.stumble, load, from, who } as Body<SceneEvent<W['stumble']>>);
    return {
      ...learn(n, bad.law),
      burnt: true,
      burntBefore: s.burnt,
      crossing: { ...c, mishaps: c.mishaps + res.cost, tries: c.tries + 1, clean: 0 },
      state: res.state,
      ...note(s, true),
      beforeStumble: s.state,
      path: [...n.path, step(bad.path)],
      phase: { k: 'feedback', sentence: bad.sentence, note: m.mishapText[bad.stumble], stumble: { kind: bad.stumble, how: 'trip' }, back: 'cross' },
    };
  }
  const n = m.tripLaws(sceneOf(s)).reduce((x, law) => learn(x, law), emit(s, { type: 'trip', load, from, who } as Body<SceneEvent<W['stumble']>>));
  const leg = m.path.leg(from), sentence = m.tripLine(load, from);
  const next: Session<W> = {
    ...n,
    crossing: { ...c, tries: c.tries + 1, clean: c.clean + 1 },
    state: res.state,
    ...note(s),
    order: crossed(whereabouts(s), who, s.order),
    beforeStumble: null,
    path: [...n.path, step([`${leg[0]}: ${loadText(load)}`, `${leg[1]}: ${loadText(load, true)}`])],
    phase: { k: 'cross', load: zero(), message: sentence },
  };
  return r.isWon(res.state) ? { ...next, phase: { k: 'feedback', sentence, note: m.arrived, back: 'plan' } } : next;
}

/** After three clean crossings the others can be sent over on the best route. */
export function canRush<W extends World>(s: Session<W>): boolean {
  return s.phase.k === 'cross' && !s.phase.prompt && !!s.crossing && s.crossing.clean >= 3 && !!rules(s).ferry(s.state);
}
export function rush<W extends World>(s: Session<W>): Session<W> {
  if (!canRush(s)) return s;
  const r = rules(s), m = packFor(s), route = r.ferry(s.state)!;
  let state = s.state, order = s.order;
  for (const load of route.loads) {
    const at = { people: r.def.people, far: state.far, raftSide: state.raftSide };
    order = crossed(at, boardingOf(at, load, { order }), order);
    state = r.trip(state, load).state;
  }
  const n = emit(s, { type: 'rush', trips: route.loads.length, from: s.state.raftSide } as Body<SceneEvent<W['stumble']>>);
  return {
    ...n,
    state,
    ...note(s),
    order,
    beforeStumble: null,
    path: [...n.path, { text: m.path.finished(route.loads.length), tides: route.cost }],
    phase: { k: 'feedback', note: m.arrived, back: 'plan' },
  };
}

/** Hint once the player has tried several times and this raft cannot finish the job. */
export function hint<W extends World>(s: Session<W>): Line | null {
  return s.phase.k === 'cross' && !!s.crossing && s.crossing.tries >= 3 && !rules(s).ferry(s.state) ? packFor(s).stuck : null;
}

/** Hard: everyone comes back to where the crossing began; only the mishaps stay paid. */
export const canRecall = <W extends World>(s: Session<W>) =>
  s.difficulty === 'hard' && s.phase.k === 'cross' && !s.phase.prompt && !!s.crossing && !rules(s).inPreparation(s.state);
export function recall<W extends World>(s: Session<W>): Session<W> {
  if (!canRecall(s)) return s;
  const c = s.crossing!;
  const state = { ...c.from, tides: c.from.tides + c.mishaps };
  return {
    ...s, state, event: null, crossing: { ...c, clean: 0 }, ...note(s), order: c.order ?? s.order,
    path: [...s.path, { text: packFor(s).path.recalled, tides: state.tides - s.state.tides }],
    phase: { k: 'cross', load: zero() },
  };
}

/** Easy only: takes the last crossing back, tides included. */
export function canUndoTrip<W extends World>(s: Session<W>): boolean {
  const last = s.history[s.history.length - 1];
  return rules(s).def.undoTrips && s.phase.k === 'cross' && !s.phase.prompt && !!last && total(last.far) !== total(s.state.far); // the cabin can also move without people
}
export function undoTrip<W extends World>(s: Session<W>): Session<W> {
  if (!canUndoTrip(s)) return s;
  const crossing = s.crossing && { ...s.crossing, clean: Math.max(0, s.crossing.clean - 1) };
  return { ...s, crossing, ...backTo(s, s.history.length - 1), path: s.path.slice(0, -1), event: null, phase: { k: 'cross', load: zero() } };
}

/* ---------- second conditional: "What if…?" ---------- */

export const whatIfChoices = <W extends World>(s: Session<W>): W['whatIf'][] => packFor(s).whatIfs(sceneOf(s));
/** The sentences of an imagined change. */
export const whatIfOf = <W extends World>(s: Session<W>, id: W['whatIf']) => packFor(s).whatIf(id, s.state);

export const canAsk = <W extends World>(s: Session<W>) => s.phase.k === 'plan' && s.whatIfs > 0 && whatIfChoices(s).length > 0;

export function openWhatIf<W extends World>(s: Session<W>): Session<W> {
  return canAsk(s) ? { ...s, phase: { k: 'whatif', shown: false } } : s;
}

export function pickWhatIf<W extends World>(s: Session<W>, id: W['whatIf'], rnd: Random = Math.random): Session<W> {
  if (s.phase.k !== 'whatif' || s.phase.shown) return s;
  const w = whatIfOf(s, id);
  const [will, ...others] = w.bad;
  const wrong = one(others, rnd);
  const cards = shuffle<Card>([
    { kind: 'yes', line: w.yes },
    { kind: 'bad', line: will, why: will.why },
    { kind: 'bad', line: wrong, why: wrong.why },
  ], rnd);
  return { ...s, phase: { k: 'whatif', pick: id, cards, shown: false } };
}

export function answerWhatIf<W extends World>(s: Session<W>, i: number): Session<W> {
  const p = s.phase;
  if (p.k !== 'whatif' || !p.pick || !p.cards || p.shown) return s;
  const card = p.cards[i];
  if (!card) return s;
  const cond = whatIfOf(s, p.pick).cond;
  const right = full(cond, p.cards.find((c) => c.kind === 'yes')!.line).en;
  if (card.kind === 'bad') {
    return emit(miss({ ...s, phase: { ...p, why: card.why } }, { type: 'form', said: full(cond, card.line).en, right }), { type: 'jam' });
  }
  return count({ ...s, whatIfs: s.whatIfs - 1, holo: p.pick, phase: { ...p, shown: true, why: undefined } }, !p.why);
}

/** What the imagined change would really mean, without spending anything. */
export const whatIfFacts = <W extends World>(s: Session<W>, id: W['whatIf']): Tx => packFor(s).whatIfFacts(sceneOf(s), id);

export function closeWhatIf<W extends World>(s: Session<W>): Session<W> {
  return s.phase.k === 'whatif' ? { ...s, holo: null, phase: { k: 'plan' } } : s;
}

/* ---------- third conditional: explain and rewind ---------- */

export const canExplain = <W extends World>(s: Session<W>) => rules(s).def.rewind && s.phase.k === 'feedback' && !!s.phase.stumble && !!s.beforeStumble;

export function explain<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  const p = s.phase;
  if (!canExplain(s) || p.k !== 'feedback' || !p.stumble) return s;
  const c = packFor(s).cause(p.stumble.kind, p.stumble.how);
  const bad = one(c.bad, rnd);
  const cards = shuffle<Card>([
    { kind: 'yes', line: c.yes },
    { kind: 'no', line: c.no, why: c.whyNot },
    { kind: 'bad', line: bad, why: bad.why, fix: bad.fix },
  ], rnd);
  return { ...s, phase: { k: 'cause', stumble: p.stumble, cards, failed: false, back: p.back } };
}

export function answerCause<W extends World>(s: Session<W>, i: number, rnd: Random = Math.random): Session<W> {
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
  // usually the board before the last move; the map may know that the mistake came earlier
  const at = s.history.length ? packFor(s).rewindTo?.(s.history, p.stumble.kind) ?? s.history.length - 1 : 0;
  const then = backTo(s, at), restored = then.state ?? s.beforeStumble;
  const back: Session<W> = {
    ...n,
    ...then,
    crossing: n.crossing && p.stumble.how === 'trip' ? { ...n.crossing, mishaps: Math.max(0, n.crossing.mishaps - (n.state.tides - restored.tides)) } : null,
    state: restored,
    burnt: s.burntBefore,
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

export function skipCause<W extends World>(s: Session<W>, rnd: Random = Math.random): Session<W> {
  const p = s.phase;
  if (p.k !== 'cause') return s;
  return proceed({ ...s, phase: { k: 'feedback', back: p.back } }, rnd);
}

export const notebook = <W extends World>(s: Session<W>) => s.laws.map((id) => packFor(s).law(id, s.difficulty));
