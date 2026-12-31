/* Pure rules engine of the conditionals puzzle: no React, no three.js, no text.
   A map is data (maps/*.ts); the engine only reads it. Deterministic: the same
   state and the same move always give the same result, so it can be explored
   completely (scripts/test-conditionals.mjs) and rewound exactly. */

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
export type Cond = { [K in keyof Vars]?: Vars[K] | readonly Vars[K][] };

export type ActionId =
  | 'cross-bridge' | 'untie-rope' | 'recover-rope' | 'place-crank' | 'close-gate' | 'collect-planks'
  | 'fetch-planks' | 'reinforce' | 'tie-guide' | 'untie-raft' | 'untie-guide' | 'fetch-raft' | 'launch';
/** Something that went wrong and can be explained with a third conditional. */
export type Stumble = 'planks' | 'raft' | 'flare' | 'bankfire';
export type DifficultyId = 'easy' | 'medium' | 'hard';

export interface ActionDef {
  id: ActionId;
  when: Cond;
  cost: number;
  set: Partial<Vars>;
  /** Extra effects that depend on the state before the action (all matching ones apply). */
  also?: readonly { when: Cond; set: Partial<Vars> }[];
  /** Which set of sentences describes what happens (first match). Default: "main". */
  outcomes?: readonly { when: Cond; key: string }[];
  stumble?: { when: Cond; kind: Stumble };
  splash?: boolean;
}

export interface DifficultyDef {
  people: Counts;
  start?: Partial<Vars>;
  rowers: readonly Kind[];
  neverTogether: readonly [Kind, Kind];
  /** The two "never together" groups cannot stay on a bank without one of these (null = no rule). */
  bankGuard: Kind | null;
  /** Actions that replace (same id) or add to the map's ones at this level. */
  patch?: readonly ActionDef[];
  /** Variations of the level; the first one is the default. */
  cases?: readonly { people: Counts; start?: Partial<Vars>; stars: { three: number; two: number } }[];
  seats: { base: number; reinforced: number };
  tripCost: { guide: number; free: number };
  mishapCost: number;
  /** Extra tides over the best result that still give 3 and 2 stars. */
  stars: { three: number; two: number };
  whatIfs: number;
  rewind: boolean;
  undoTrips: boolean;
}

export interface MapDef {
  id: string;
  start: Vars;
  actions: readonly ActionDef[];
  difficulties: Record<DifficultyId, DifficultyDef>;
}

export interface State {
  vars: Vars;
  /** People already on the far bank. */
  far: Counts;
  raftSide: 0 | 1;
  tides: number;
}

export interface ActionResult {
  state: State;
  outcome: string;
  stumble?: Stumble;
  splash: boolean;
}
export type TripKind = 'ok' | 'empty' | 'nobody-rows' | 'too-many' | 'not-there' | 'no-raft' | 'flare' | 'bankfire';
export interface TripResult {
  kind: TripKind;
  state: State;
  cost: number;
}
export type Option = ActionId | 'board';

export const zero = (): Counts => ({ X: 0, Y: 0, Z: 0 });
export const total = (c: Counts) => c.X + c.Y + c.Z;

export function matches(vars: Vars, cond: Cond): boolean {
  return (Object.keys(cond) as (keyof Vars)[]).every((k) => {
    const want = cond[k];
    return Array.isArray(want) ? (want as readonly string[]).includes(vars[k]) : vars[k] === want;
  });
}

export const stateKey = (s: State) =>
  `${Object.values(s.vars).join(',')}|${s.far.X}${s.far.Y}${s.far.Z}|${s.raftSide}`;

/** Which of the winning ways a finished board is: strong raft, guide rope. */
export const wayKey = (s: State) => `${s.vars.planks === 'raft' ? 'R' : '-'}${s.vars.rope === 'guide' ? 'G' : '-'}`;

export function createRules(map: MapDef, difficulty: DifficultyId, variant = 0) {
  const level = map.difficulties[difficulty];
  const def: DifficultyDef = { ...level, ...level.cases?.[variant] };
  const table = [
    ...map.actions.map((a) => def.patch?.find((p) => p.id === a.id) ?? a),
    ...(def.patch ?? []).filter((p) => !map.actions.some((a) => a.id === p.id)),
  ];

  const initial = (): State => ({ vars: { ...map.start, ...def.start }, far: zero(), raftSide: 0, tides: 0 });

  const here = (s: State): Counts =>
    s.raftSide === 1 ? { ...s.far } : { X: def.people.X - s.far.X, Y: def.people.Y - s.far.Y, Z: def.people.Z - s.far.Z };

  const isWon = (s: State) => KINDS.every((k) => s.far[k] === def.people[k]);
  /** Preparation is only possible while everybody and the raft are on the near bank. */
  const inPreparation = (s: State) => s.raftSide === 0 && total(s.far) === 0;

  const actions = (s: State): ActionDef[] =>
    inPreparation(s) ? table.filter((a) => matches(s.vars, a.when)) : [];

  function apply(s: State, id: ActionId): ActionResult {
    const a = actions(s).find((x) => x.id === id);
    if (!a) throw new Error(`Action "${id}" is not possible here`);
    const vars = { ...s.vars, ...a.set };
    for (const extra of a.also ?? []) if (matches(s.vars, extra.when)) Object.assign(vars, extra.set);
    return {
      state: { ...s, vars, tides: s.tides + a.cost },
      outcome: a.outcomes?.find((o) => matches(s.vars, o.when))?.key ?? 'main',
      stumble: a.stumble && matches(s.vars, a.stumble.when) ? a.stumble.kind : undefined,
      splash: !!a.splash,
    };
  }

  const canBoard = (s: State) => !isWon(s) && s.vars.raft === 'shore' && s.vars.current === 'slow';
  const seats = (s: State) => (s.vars.planks === 'raft' ? def.seats.reinforced : def.seats.base);
  const tripCost = (s: State) => (s.vars.rope === 'guide' ? def.tripCost.guide : def.tripCost.free);

  const unsafeBank = (c: Counts) => {
    const [a, b] = def.neverTogether;
    return !!def.bankGuard && c[a] > 0 && c[b] > 0 && c[def.bankGuard] === 0;
  };

  function trip(s: State, load: Counts): TripResult {
    const refuse = (kind: TripKind): TripResult => ({ kind, state: s, cost: 0 });
    if (!canBoard(s)) return refuse('no-raft');
    const bank = here(s);
    if (KINDS.some((k) => load[k] < 0 || load[k] > bank[k])) return refuse('not-there');
    if (total(load) === 0) return refuse('empty');
    if (total(load) > seats(s)) return refuse('too-many');
    if (def.rowers.every((r) => load[r] === 0)) return refuse('nobody-rows');
    const mishap = (kind: TripKind): TripResult => ({ kind, state: { ...s, tides: s.tides + def.mishapCost }, cost: def.mishapCost });
    const [a, b] = def.neverTogether;
    if (load[a] > 0 && load[b] > 0) return mishap('flare');
    const dir = s.raftSide === 0 ? 1 : -1;
    const far = { X: s.far.X + dir * load.X, Y: s.far.Y + dir * load.Y, Z: s.far.Z + dir * load.Z };
    const near = { X: def.people.X - far.X, Y: def.people.Y - far.Y, Z: def.people.Z - far.Z };
    if (unsafeBank(far) || unsafeBank(near)) return mishap('bankfire');
    const cost = tripCost(s);
    return { kind: 'ok', state: { ...s, far, raftSide: s.raftSide === 0 ? 1 : 0, tides: s.tides + cost }, cost };
  }

  /** Every load that fits on the raft (legal or not). */
  const loads: Counts[] = [];
  const max = def.seats.reinforced;
  for (let X = 0; X <= max; X++)
    for (let Y = 0; Y <= max; Y++)
      for (let Z = 0; Z <= max; Z++) if (X + Y + Z > 0 && X + Y + Z <= max) loads.push({ X, Y, Z });

  /** Moves that change something. Mishaps and refusals leave the board as it was. */
  function moves(s: State): { to: State; cost: number; action?: ActionId; load?: Counts }[] {
    if (isWon(s)) return [];
    const out: { to: State; cost: number; action?: ActionId; load?: Counts }[] = [];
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
  const states = new Map<string, State>();
  const back = new Map<string, { from: string; cost: number }[]>();
  const queue: State[] = [{ ...initial() }];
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
  const dist = new Map<string, number>();
  const open: [number, string][] = [];
  for (const [k, s] of states) if (isWon(s)) { dist.set(k, 0); open.push([0, k]); }
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [d, k] = open.pop()!;
    if (d > dist.get(k)!) continue;
    for (const e of back.get(k) ?? []) {
      const nd = d + e.cost;
      if (nd < (dist.get(e.from) ?? Infinity)) { dist.set(e.from, nd); open.push([nd, e.from]); }
    }
  }

  /** Fewest tides still needed to get everybody across (Infinity = stuck). */
  const togo = (s: State) => dist.get(stateKey(s)) ?? Infinity;
  const optimum = togo(initial());

  /** The options that stay on a best route. "board" = go to the raft and ferry. */
  function useful(s: State): Option[] {
    const best = togo(s);
    const out: Option[] = [];
    for (const m of moves(s)) {
      if (m.cost + togo(m.to) !== best) continue;
      const o: Option = m.action ?? 'board';
      if (!out.includes(o)) out.push(o);
    }
    return out;
  }

  /** At most `limit` actions to put on the table; a useful one is never left out. */
  function offer(s: State, limit = 4): ActionId[] {
    const good = useful(s);
    const all = actions(s).map((a) => a.id);
    const sorted = [...all.filter((id) => good.includes(id)), ...all.filter((id) => !good.includes(id))];
    return sorted.slice(0, limit);
  }

  const stars = (tides: number) => (tides <= optimum + def.stars.three ? 3 : tides <= optimum + def.stars.two ? 2 : 1);
  const way = (s: State) => ({ reinforced: s.vars.planks === 'raft', guide: s.vars.rope === 'guide' });


  /** Cheapest way to finish by crossing only (no more preparation); null if there is none. */
  function ferry(from: State, seatsNow = seats(from)): { cost: number; loads: Counts[] } | null {
    const start: State = seatsNow === seats(from) ? from : { ...from, vars: { ...from.vars, planks: 'raft' } };
    const best = new Map<string, number>([[stateKey(start), 0]]);
    const todo: { s: State; cost: number; loads: Counts[] }[] = [{ s: start, cost: 0, loads: [] }];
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
    const v = initial();
    const ready: State = { ...v, vars: { ...v.vars, current: 'slow', rope: 'hand', planks: seatsWanted === 'reinforced' ? 'raft' : 'none' } };
    return ferry(ready)?.loads.length ?? null;
  }
  /** Every way this level can be won. */
  const ways = () => [...new Set([...states.values()].filter(isWon).map(wayKey))].sort();

  return {
    ferry, crossings, ways, variant, difficulty, def, initial, here, isWon, inPreparation, actions, apply, canBoard, seats, tripCost,
    trip, moves, togo, optimum, useful, offer, stars, way,
    states: () => [...states.values()],
  };
}
export type Rules = ReturnType<typeof createRules>;
