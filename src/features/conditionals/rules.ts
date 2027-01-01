/* Pure rules engine of the conditionals puzzle: no React, no three.js, no text.
   A map is data (maps/*.ts); the engine only reads it. Deterministic: the same
   state and the same move always give the same result, so it can be explored
   completely (scripts/test-conditionals.mjs) and rewound exactly.

   Every map has its own variables, actions, stumbles and way of moving people:
   its World (types) and its Transport (behaviour). The types without a World
   (State, ActionDef, Rules...) are those of map 1, the river. */

import type { LawId, WhatIfId } from './sentences';
import type { Target } from './view';

export type Kind = 'X' | 'Y' | 'Z';
export const KINDS: readonly Kind[] = ['X', 'Y', 'Z'];
export type Counts = Record<Kind, number>;

export type Vars = {
  bridge: 'hanging' | 'fallen';
  crank: 'stored' | 'fitted';
  current: 'strong' | 'slow';
  rope: 'bridge' | 'water' | 'hand' | 'guide' | 'raft';
  planks: 'bridge' | 'floating' | 'net' | 'hand' | 'raft' | 'none';
  raft: 'shore' | 'net';
};
export type CondOf<V> = { [K in keyof V]?: V[K] | readonly V[K][] };
export type Cond = CondOf<Vars>;

export type ActionId =
  | 'cross-bridge' | 'untie-rope' | 'recover-rope' | 'place-crank' | 'close-gate' | 'collect-planks'
  | 'fetch-planks' | 'reinforce' | 'tie-guide' | 'untie-raft' | 'untie-guide' | 'fetch-raft' | 'launch';
/** Something that went wrong and can be explained with a third conditional. */
export type Stumble = 'planks' | 'raft' | 'flare' | 'bankfire';
export type DifficultyId = 'easy' | 'medium' | 'hard';

/* ---------- what a map brings of its own ---------- */

/** Reasons that every map shares: nothing moves and nothing is paid, except "ok". */
export type CommonTrip = 'ok' | 'empty' | 'too-many' | 'not-there' | 'no-raft';
export interface World {
  vars: Record<string, string>;
  action: string;
  stumble: string;
  /** Results of a trip that only exist in this map. */
  trip: string;
  /** Settings of a level that only this map has. */
  level: object;
  /** What a finished board tells about how it was won. */
  way: object;
  /** What can be imagined, and the laws of the notebook. */
  whatIf: string;
  law: string;
  /** Names of the pieces in the scene, as the texts light them up. */
  piece: string;
}
export interface RiverLevel {
  rowers: readonly Kind[];
  neverTogether: readonly [Kind, Kind];
  /** The two "never together" groups cannot stay on a bank without one of these (null = no rule). */
  bankGuard: Kind | null;
  seats: { base: number; reinforced: number };
  tripCost: { guide: number; free: number };
}
export interface RiverWorld {
  vars: Vars;
  action: ActionId;
  stumble: Stumble;
  trip: 'nobody-rows' | 'flare' | 'bankfire';
  level: RiverLevel;
  way: { reinforced: boolean; guide: boolean };
  whatIf: WhatIfId;
  law: LawId;
  piece: Target;
}

export interface ActionDef<W extends World = RiverWorld> {
  id: W['action'];
  when: CondOf<W['vars']>;
  cost: number;
  set: Partial<W['vars']>;
  /** Extra effects that depend on the state before the action (all matching ones apply). */
  also?: readonly { when: CondOf<W['vars']>; set: Partial<W['vars']> }[];
  /** Which set of sentences describes what happens (first match). Default: "main". */
  outcomes?: readonly { when: CondOf<W['vars']>; key: string }[];
  stumble?: { when: CondOf<W['vars']>; kind: W['stumble'] };
  splash?: boolean;
  /** Takes the empty raft (or cabin) to this side. */
  takes?: 0 | 1;
}

interface LevelBase<W extends World> {
  people: Counts;
  start?: Partial<W['vars']>;
  /** Actions that replace (same id) or add to the map's ones at this level. */
  patch?: readonly ActionDef<W>[];
  /** Actions of the map that do not exist at this level. */
  without?: readonly W['action'][];
  /** Variations of the level; the first one is the default. */
  cases?: readonly ({ people: Counts; start?: Partial<W['vars']>; stars: { three: number; two: number } } & Partial<W['level']>)[];
  mishapCost: number;
  /** Extra tides over the best result that still give 3 and 2 stars. */
  stars: { three: number; two: number };
  whatIfs: number;
  rewind: boolean;
  undoTrips: boolean;
}
export type DifficultyDef<W extends World = RiverWorld> = LevelBase<W> & W['level'];

/** How people move in a map. Pure: everything it needs comes in the arguments. */
export interface Transport<W extends World> {
  canBoard(s: State<W>, def: DifficultyDef<W>): boolean;
  /** Most people that fit now, and ever. */
  seats(s: State<W>, def: DifficultyDef<W>): number;
  maxSeats(def: DifficultyDef<W>): number;
  tripCost(s: State<W>, def: DifficultyDef<W>): number;
  /** The load fits and is there: does the trip work? `near` and `far` = the banks afterwards. */
  judge(s: State<W>, load: Counts, banks: { near: Counts; far: Counts }, def: DifficultyDef<W>):
    { end: 'ok' } | { end: 'refused' | 'mishap'; kind: W['trip'] };
  /** Is this action within reach now (people and raft in the right place)? */
  canAct(s: State<W>, a: ActionDef<W>, def: DifficultyDef<W>): boolean;
  /** Can anything be prepared at all in this state? */
  inPreparation(s: State<W>, def: DifficultyDef<W>): boolean;
  /** What only the people on each floor can tell about an action: its outcome and its stumble. */
  reads?(s: State<W>, a: ActionDef<W>, def: DifficultyDef<W>): { outcome?: string; stumble?: W['stumble'] };
  way(s: State<W>): W['way'];
  wayKey(s: State<W>): string;
  /** The same board with the small or the large vehicle, for "how many crossings would it take?". */
  withSeats(s: State<W>, size: 'base' | 'reinforced', ready: boolean): State<W>;
  /** Order in which the actions that are not the best are offered (first = most tempting). Default: as listed. */
  temptation?(a: ActionDef<W>, s: State<W>): number;
}

export interface MapDef<W extends World = RiverWorld> {
  id: string;
  start: W['vars'];
  actions: readonly ActionDef<W>[];
  difficulties: Record<DifficultyId, DifficultyDef<W>>;
  transport: Transport<W>;
}

export interface State<W extends World = RiverWorld> {
  vars: W['vars'];
  /** People already on the far bank (map 2: on the upper floor). */
  far: Counts;
  raftSide: 0 | 1;
  tides: number;
}

export interface ActionResult<W extends World = RiverWorld> {
  state: State<W>;
  outcome: string;
  stumble?: W['stumble'];
  splash: boolean;
}
export type TripKind<W extends World = RiverWorld> = CommonTrip | W['trip'];
export interface TripResult<W extends World = RiverWorld> {
  kind: TripKind<W>;
  state: State<W>;
  cost: number;
}
export interface Move<W extends World = RiverWorld> { to: State<W>; cost: number; action?: W['action']; load?: Counts }
export type Option<W extends World = RiverWorld> = W['action'] | 'board';

export const zero = (): Counts => ({ X: 0, Y: 0, Z: 0 });
export const total = (c: Counts) => c.X + c.Y + c.Z;

export function matches<V extends Record<string, string>>(vars: V, cond: CondOf<V>): boolean {
  return (Object.keys(cond) as (keyof V)[]).every((k) => {
    const want = cond[k];
    return Array.isArray(want) ? (want as readonly string[]).includes(vars[k]) : vars[k] === want;
  });
}

export const stateKey = (s: Pick<State<World>, 'vars' | 'far' | 'raftSide'>) =>
  `${Object.values(s.vars).join(',')}|${s.far.X}${s.far.Y}${s.far.Z}|${s.raftSide}`;

/** Which of the winning ways a finished board of the river is: strong raft, guide rope. */
export const wayKey = (s: State) => `${s.vars.planks === 'raft' ? 'R' : '-'}${s.vars.rope === 'guide' ? 'G' : '-'}`;

export function createRules<W extends World = RiverWorld>(map: MapDef<W>, difficulty: DifficultyId, variant = 0) {
  type S = State<W>;
  type Action = ActionDef<W>;
  const go = map.transport;
  const level = map.difficulties[difficulty];
  const def: DifficultyDef<W> = { ...level, ...level.cases?.[variant] };
  const table: Action[] = [
    ...map.actions.map((a) => def.patch?.find((p) => p.id === a.id) ?? a),
    ...(def.patch ?? []).filter((p) => !map.actions.some((a) => a.id === p.id)),
  ].filter((a) => !def.without?.includes(a.id));

  const initial = (): S => ({ vars: { ...map.start, ...def.start }, far: zero(), raftSide: 0, tides: 0 });

  const here = (s: S): Counts =>
    s.raftSide === 1 ? { ...s.far } : { X: def.people.X - s.far.X, Y: def.people.Y - s.far.Y, Z: def.people.Z - s.far.Z };

  const isWon = (s: S) => KINDS.every((k) => s.far[k] === def.people[k]);
  /** River: only while everybody and the raft are on the near bank. */
  const inPreparation = (s: S) => go.inPreparation(s, def);

  const actions = (s: S): Action[] =>
    inPreparation(s) ? table.filter((a) => go.canAct(s, a, def) && matches<W['vars']>(s.vars, a.when)) : [];

  function apply(s: S, id: W['action']): ActionResult<W> {
    const a = actions(s).find((x) => x.id === id);
    if (!a) throw new Error(`Action "${id}" is not possible here`);
    const vars = { ...s.vars, ...a.set };
    const seen = go.reads?.(s, a, def);
    for (const extra of a.also ?? []) if (matches<W['vars']>(s.vars, extra.when)) Object.assign(vars, extra.set);
    return {
      state: { ...s, vars, raftSide: a.takes ?? s.raftSide, tides: s.tides + a.cost },
      outcome: seen?.outcome ?? a.outcomes?.find((o) => matches<W['vars']>(s.vars, o.when))?.key ?? 'main',
      stumble: seen?.stumble ?? (a.stumble && matches<W['vars']>(s.vars, a.stumble.when) ? a.stumble.kind : undefined),
      splash: !!a.splash,
    };
  }

  const canBoard = (s: S) => !isWon(s) && go.canBoard(s, def);
  const seats = (s: S) => go.seats(s, def);
  const tripCost = (s: S) => go.tripCost(s, def);

  function trip(s: S, load: Counts): TripResult<W> {
    const refuse = (kind: TripKind<W>): TripResult<W> => ({ kind, state: s, cost: 0 });
    if (!canBoard(s)) return refuse('no-raft');
    const bank = here(s);
    if (KINDS.some((k) => load[k] < 0 || load[k] > bank[k])) return refuse('not-there');
    if (total(load) === 0) return refuse('empty');
    if (total(load) > seats(s)) return refuse('too-many');
    const dir = s.raftSide === 0 ? 1 : -1;
    const far = { X: s.far.X + dir * load.X, Y: s.far.Y + dir * load.Y, Z: s.far.Z + dir * load.Z };
    const near = { X: def.people.X - far.X, Y: def.people.Y - far.Y, Z: def.people.Z - far.Z };
    const verdict = go.judge(s, load, { near, far }, def);
    if (verdict.end === 'refused') return refuse(verdict.kind);
    if (verdict.end === 'mishap') return { kind: verdict.kind, state: { ...s, tides: s.tides + def.mishapCost }, cost: def.mishapCost };
    const cost = tripCost(s);
    return { kind: 'ok', state: { ...s, far, raftSide: s.raftSide === 0 ? 1 : 0, tides: s.tides + cost }, cost };
  }

  /** Every load that fits on the raft (legal or not). */
  const loads: Counts[] = [];
  const max = go.maxSeats(def);
  for (let X = 0; X <= max; X++)
    for (let Y = 0; Y <= max; Y++)
      for (let Z = 0; Z <= max; Z++) if (X + Y + Z > 0 && X + Y + Z <= max) loads.push({ X, Y, Z });

  /** Moves that change something. Mishaps and refusals leave the board as it was. */
  function moves(s: S): Move<W>[] {
    if (isWon(s)) return [];
    const out: Move<W>[] = [];
    for (const a of actions(s)) {
      const to = apply(s, a.id).state;
      out.push({ to, cost: a.cost, action: a.id });
    }
    for (const load of loads) {
      const r = trip(s, load);
      if (r.kind === 'ok') out.push({ to: r.state, cost: r.cost, load });
    }
    return out;
  }

  // The whole board is small: explore it once, then walk back from the goal.
  const states = new Map<string, S>();
  const back = new Map<string, { from: string; cost: number }[]>();
  const queue: S[] = [{ ...initial() }];
  states.set(stateKey(queue[0]), queue[0]);
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i];
    for (const m of moves(s)) {
      const k = stateKey(m.to);
      if (!back.has(k)) back.set(k, []);
      back.get(k)!.push({ from: stateKey(s), cost: m.cost });
      if (!states.has(k)) {
        const clean = { ...m.to, tides: 0 };
        states.set(k, clean);
        queue.push(clean);
      }
    }
  }
  // Costs are small whole numbers: one bucket per distance.
  const dist = new Map<string, number>();
  const open: string[][] = [[]];
  for (const [k, s] of states) if (isWon(s)) { dist.set(k, 0); open[0].push(k); }
  for (let d = 0; d < open.length; d++) for (const k of open[d] ?? []) {
    if (d > dist.get(k)!) continue;
    for (const e of back.get(k) ?? []) {
      const nd = d + e.cost;
      if (nd < (dist.get(e.from) ?? Infinity)) { dist.set(e.from, nd); (open[nd] ??= []).push(e.from); }
    }
  }

  /** Fewest tides still needed to get everybody across (Infinity = stuck). */
  const togo = (s: S) => dist.get(stateKey(s)) ?? Infinity;
  const optimum = togo(initial());

  /** The options that stay on a best route. "board" = go to the raft and ferry. */
  function useful(s: S): Option<W>[] {
    const best = togo(s);
    const out: Option<W>[] = [];
    for (const m of moves(s)) {
      if (m.cost + togo(m.to) !== best) continue;
      const o: Option<W> = m.action ?? 'board';
      if (!out.includes(o)) out.push(o);
    }
    return out;
  }

  /** At most `limit` actions to put on the table; a useful one is never left out. */
  function offer(s: S, limit = 4): W['action'][] {
    const good = useful(s), lure = go.temptation;
    const all = actions(s);
    if (lure) all.sort((a, b) => lure(a, s) - lure(b, s));
    const best = all.filter((a) => good.includes(a.id)).map((a) => a.id), rest = all.filter((a) => !good.includes(a.id)).map((a) => a.id);
    if (!lure) return [...best, ...rest].slice(0, limit);
    // With more actions than places: "board" takes one of them and the best temptation another.
    const places = canBoard(s) ? limit - 1 : limit;
    const few = best.slice(0, rest.length && !(canBoard(s) && !good.includes('board')) ? places - 1 : places);
    return [...few, ...rest].slice(0, places);
  }

  const stars = (tides: number) => (tides <= optimum + def.stars.three ? 3 : tides <= optimum + def.stars.two ? 2 : 1);
  const way = (s: S): W['way'] => go.way(s);
  const wayOf = (s: S) => go.wayKey(s);

  /** Cheapest way to finish by crossing only (no more preparation); null if there is none. */
  function ferry(from: S, seatsNow = seats(from)): { cost: number; loads: Counts[] } | null {
    const start = seatsNow === seats(from) ? from : go.withSeats(from, 'reinforced', false);
    const best = new Map<string, number>([[stateKey(start), 0]]);
    const todo: { s: S; cost: number; loads: Counts[] }[] = [{ s: start, cost: 0, loads: [] }];
    while (todo.length) {
      todo.sort((a, b) => b.cost - a.cost || b.loads.length - a.loads.length);
      const node = todo.pop()!;
      if (isWon(node.s)) return { cost: node.cost, loads: node.loads };
      for (const load of loads) {
        const r = trip(node.s, load);
        if (r.kind !== 'ok') continue;
        const cost = node.cost + r.cost;
        const k = stateKey(r.state);
        if (cost >= (best.get(k) ?? Infinity)) continue;
        best.set(k, cost);
        todo.push({ s: r.state, cost, loads: [...node.loads, load] });
      }
    }
    return null;
  }
  /** Fewest one-way crossings for this group with a raft of so many seats (null = impossible). */
  function crossings(seatsWanted: 'base' | 'reinforced'): number | null {
    return ferry(go.withSeats(initial(), seatsWanted, true))?.loads.length ?? null;
  }
  /** One of the best ways to finish from here, step by step (actions included). */
  function route(from: S): Move<W>[] {
    const out: Move<W>[] = [];
    for (let s = from; !isWon(s);) {
      const next = moves(s).find((m) => m.cost + togo(m.to) === togo(s));
      if (!next) break;
      out.push(next);
      s = next.to;
    }
    return out;
  }
  /** "What if…?": tides still needed if this were different, without paying for it (null = it could not be finished). */
  function imagine(s: S, set: Partial<W['vars']>): number | null {
    const start: S = { ...s, vars: { ...s.vars, ...set } };
    const known = dist.get(stateKey(start));
    if (known !== undefined) return known;
    // A board nobody can reach: walk from it to boards that are known.
    const seen = new Map([[stateKey(start), 0]]), ahead: S[][] = [[start]];
    let best = Infinity;
    for (let d = 0; d < ahead.length && d < best; d++) for (const at of ahead[d] ?? []) {
      if (d > seen.get(stateKey(at))!) continue;
      best = Math.min(best, d + togo(at), isWon(at) ? d : Infinity);
      for (const m of moves(at)) {
        const k = stateKey(m.to), nd = d + m.cost;
        if (dist.has(k)) best = Math.min(best, nd + dist.get(k)!);
        else if (nd < (seen.get(k) ?? Infinity)) { seen.set(k, nd); (ahead[nd] ??= []).push(m.to); }
      }
    }
    return best === Infinity ? null : best;
  }
  /** Every way this level can be won. */
  const ways = () => [...new Set([...states.values()].filter(isWon).map(wayOf))].sort();

  return {
    ferry, crossings, ways, variant, difficulty, def, initial, here, isWon, inPreparation, actions, apply, canBoard, seats, tripCost,
    trip, moves, togo, optimum, useful, offer, stars, way, wayOf, route, imagine,
    states: () => [...states.values()],
  };
}
export type Rules<W extends World = RiverWorld> = ReturnType<typeof createRules<W>>;
