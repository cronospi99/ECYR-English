/* Map 1, the river: variables, actions, difficulty settings and how the raft works.
   The sentences are in ../sentences.ts and the engine in ../rules.ts. */
import { total, wayKey, type Counts, type MapDef, type RiverWorld, type Transport } from '../rules';

const isReady = (s: { raftSide: 0 | 1; far: Counts }) => s.raftSide === 0 && total(s.far) === 0;

/** The raft: somebody must row, fire and fuel never travel together, and both banks have to be safe. */
const raft: Transport<RiverWorld> = {
  canBoard: (s) => s.vars.raft === 'shore' && s.vars.current === 'slow',
  seats: (s, def) => (s.vars.planks === 'raft' ? def.seats.reinforced : def.seats.base),
  maxSeats: (def) => def.seats.reinforced,
  tripCost: (s, def) => (s.vars.rope === 'guide' ? def.tripCost.guide : def.tripCost.free),
  judge(_, load, { near, far }, def) {
    if (def.rowers.every((r) => load[r] === 0)) return { end: 'refused', kind: 'nobody-rows' };
    const [a, b] = def.neverTogether;
    if (load[a] > 0 && load[b] > 0) return { end: 'mishap', kind: 'flare' };
    const unsafe = (c: Counts) => !!def.bankGuard && c[a] > 0 && c[b] > 0 && c[def.bankGuard] === 0;
    return unsafe(far) || unsafe(near) ? { end: 'mishap', kind: 'bankfire' } : { end: 'ok' };
  },
  canAct: isReady,
  inPreparation: isReady,
  way: (s) => ({ reinforced: s.vars.planks === 'raft', guide: s.vars.rope === 'guide' }),
  wayKey,
  withSeats: (s, size, ready) => ({
    ...s,
    vars: ready
      ? { ...s.vars, current: 'slow', rope: 'hand', planks: size === 'reinforced' ? 'raft' : 'none' }
      : { ...s.vars, planks: size === 'reinforced' ? 'raft' : s.vars.planks },
  }),
};

export const RIVER: MapDef = {
  id: 'river',
  transport: raft,
  start: { bridge: 'hanging', crank: 'stored', current: 'strong', rope: 'bridge', planks: 'bridge', raft: 'shore' },
  actions: [
    {
      id: 'cross-bridge', when: { bridge: 'hanging' }, cost: 1, splash: true,
      set: { bridge: 'fallen', rope: 'water' },
      also: [
        { when: { planks: 'bridge', current: 'strong' }, set: { planks: 'net' } },
        { when: { planks: 'bridge', current: 'slow' }, set: { planks: 'floating' } },
      ],
      outcomes: [{ when: { planks: ['none', 'hand', 'raft', 'floating', 'net'] }, key: 'none' }, { when: { current: 'strong' }, key: 'strong' }, { when: { current: 'slow' }, key: 'slow' }],
      stumble: { when: { planks: 'bridge', current: 'strong' }, kind: 'planks' },
    },
    {
      id: 'untie-rope', when: { bridge: 'hanging' }, cost: 1, splash: true,
      set: { bridge: 'fallen', rope: 'hand' },
      also: [
        { when: { planks: 'bridge', current: 'strong' }, set: { planks: 'net' } },
        { when: { planks: 'bridge', current: 'slow' }, set: { planks: 'floating' } },
      ],
      outcomes: [{ when: { planks: ['none', 'hand', 'raft', 'floating', 'net'] }, key: 'none' }, { when: { current: 'strong' }, key: 'strong' }, { when: { current: 'slow' }, key: 'slow' }],
      stumble: { when: { planks: 'bridge', current: 'strong' }, kind: 'planks' },
    },
    { id: 'recover-rope', when: { rope: 'water' }, cost: 1, set: { rope: 'hand' } },
    { id: 'place-crank', when: { crank: 'stored' }, cost: 1, set: { crank: 'fitted' } },
    { id: 'close-gate', when: { crank: 'fitted', current: 'strong' }, cost: 1, set: { current: 'slow' } },
    { id: 'collect-planks', when: { planks: 'floating' }, cost: 1, set: { planks: 'hand' } },
    { id: 'fetch-planks', when: { planks: 'net' }, cost: 3, set: { planks: 'hand' } },
    { id: 'reinforce', when: { planks: 'hand', raft: 'shore' }, cost: 1, set: { planks: 'raft' } },
    { id: 'tie-guide', when: { rope: 'hand', raft: 'shore' }, cost: 1, set: { rope: 'guide' } },
    { id: 'fetch-raft', when: { raft: 'net' }, cost: 2, set: { raft: 'shore' } },
    {
      id: 'launch', when: { raft: 'shore', current: 'strong' }, cost: 1,
      set: { raft: 'net' },
      also: [{ when: { rope: 'guide' }, set: { rope: 'hand' } }],
      outcomes: [{ when: { rope: 'guide' }, key: 'guide' }],
      stumble: { when: {}, kind: 'raft' },
    },
  ],
  difficulties: {
    // Lamp carriers (X) and guards (Y) row; fuel carriers (Z) hold the can with both hands.
    easy: {
      people: { X: 2, Y: 1, Z: 1 }, start: { planks: 'none' }, rowers: ['X', 'Y'], neverTogether: ['X', 'Z'], bankGuard: null,
      seats: { base: 2, reinforced: 2 }, tripCost: { guide: 1, free: 2 }, mishapCost: 1,
      stars: { three: 2, two: 6 }, whatIfs: 0, rewind: false, undoTrips: true,
    },
    medium: {
      people: { X: 2, Y: 2, Z: 2 }, rowers: ['X', 'Y'], neverTogether: ['X', 'Z'], bankGuard: null,
      seats: { base: 2, reinforced: 3 }, tripCost: { guide: 1, free: 2 }, mishapCost: 1,
      stars: { three: 1, two: 4 }, whatIfs: 3, rewind: false, undoTrips: false,
    },
    // One rope only: it holds the planks on the raft OR guides the raft, never both.
    hard: {
      people: { X: 2, Y: 2, Z: 2 }, rowers: ['X', 'Y'], neverTogether: ['X', 'Z'], bankGuard: 'Y',
      seats: { base: 2, reinforced: 3 }, tripCost: { guide: 1, free: 2 }, mishapCost: 1,
      stars: { three: 0, two: 2 }, whatIfs: 3, rewind: true, undoTrips: false,
      patch: [
        { id: 'reinforce', when: { planks: 'hand', rope: 'hand', raft: 'shore' }, cost: 1, set: { planks: 'raft', rope: 'raft' } },
        { id: 'untie-raft', when: { rope: 'raft', raft: 'shore' }, cost: 1, set: { rope: 'hand', planks: 'hand' } },
        { id: 'untie-guide', when: { rope: 'guide' }, cost: 1, set: { rope: 'hand' } },
      ],
      cases: [
        { people: { X: 2, Y: 2, Z: 2 }, stars: { three: 0, two: 2 } },
        { people: { X: 2, Y: 1, Z: 2 }, stars: { three: 0, two: 4 } },
        { people: { X: 2, Y: 2, Z: 1 }, start: { planks: 'hand' }, stars: { three: 0, two: 3 } },
      ],
    },
  },
};
