/* Map 2, the Pressure Lift: variables, actions, difficulty settings and how the lift works.
   A cabin and a tank of water hang from the same cable: the heavier one goes down. Names kept
   from the engine: "far" = the dry deck upstairs, raftSide 0 = cabin in the lobby, 1 = upstairs. */
import { KINDS, total, type ActionDef, type Counts, type DifficultyDef, type MapDef, type State, type Rules, type Transport, type World } from '../rules';
import type { LiftLawId } from '../sentences-lift';

export type LiftVars = {
  cable: 'jammed' | 'free';
  /** The generator feeds two of its three circuits: pump, brake and light. */
  power: 'off' | 'pump-light' | 'pump-brake' | 'brake-light';
  lobby: 'high' | 'low';
  doors: 'top' | 'closed' | 'bottom';
  tank: 'empty' | 'half' | 'full';
  /** A rusted brake needs oil before it can be tightened. */
  brake: 'rusted' | 'worn' | 'tight';
  cabin: 'dry' | 'wet';
};
export type LiftAction =
  | 'free-cable' | 'start-generator' | 'feed-pump-light' | 'feed-pump-brake' | 'feed-brake-light' | 'feed-all'
  | 'drain-lobby' | 'close-top' | 'open-bottom' | 'fill-half' | 'fill-full' | 'oil-brake' | 'tighten-brake' | 'bail-cabin' | 'winch-down';
export type LiftStumble = 'brake' | 'cabin-flood' | 'both-doors' | 'fuse' | 'stranded';
/** What can be touched or lit, by the names of scene-lift (`objects`). */
export type LiftPiece = 'cabin' | 'tank' | 'cable' | 'brake' | 'lever' | 'generator' | 'panel' | 'pump' | 'winch' | 'light' | 'lobby' | 'door-top' | 'door-bottom';
export interface LiftLevel {
  weights: Counts;
  /** Weight of the tank at each mark; empty, on its way up again. */
  tank: { empty: number; half: number; full: number };
  /** Largest difference of weight the brake can hold: worn, and what each improvement adds. */
  brake: { worn: number; tight: number; powered: number };
  seats: number;
  /** Somebody of this group has to stay at the lever while anybody is still in the lobby. */
  lever: 'X' | 'Y' | 'Z' | null;
  /** Tides of a trip, and what it adds to go up without the pump or down without the light. */
  tripCost: { base: number; byHand: number; dark: number };
}
export interface LiftWorld extends World {
  vars: LiftVars;
  action: LiftAction;
  stumble: LiftStumble;
  trip: 'level' | 'too-heavy' | 'too-light' | 'runaway' | 'no-lever';
  level: LiftLevel;
  way: { brake: boolean; power: LiftVars['power'] };
  whatIf: LiftWhatIf;
  law: LiftLawId;
  piece: LiftPiece;
}
export type LiftState = State<LiftWorld>;
type Def = DifficultyDef<LiftWorld>;

export const weigh = (c: Counts, w: Counts) => KINDS.reduce((s, k) => s + c[k] * w[k], 0);
const has = (s: LiftState, circuit: 'pump' | 'brake' | 'light') => s.vars.power.includes(circuit);
export const brakeLimit = (s: LiftState, d: Def) => d.brake.worn + (s.vars.brake === 'tight' ? d.brake.tight : 0) + (has(s, 'brake') ? d.brake.powered : 0);
/** What hangs on each side with this load: the lift moves towards the heavier one. */
export function balance(s: LiftState, load: Counts, d: Def) {
  const cabin = weigh(load, d.weights);
  const tank = s.raftSide === 0 ? d.tank[s.vars.tank] : d.tank.empty;
  return { cabin, tank, pull: s.raftSide === 0 ? tank - cabin : cabin - tank, limit: brakeLimit(s, d) };
}

const lift: Transport<LiftWorld> = {
  canBoard: (s) => s.vars.cable === 'free' && s.vars.doors === 'bottom' && s.vars.tank !== 'empty' && s.vars.power !== 'off' && s.vars.cabin === 'dry',
  seats: (_, d) => d.seats,
  maxSeats: (d) => d.seats,
  tripCost: (s, d) => d.tripCost.base + (s.raftSide === 0 ? (has(s, 'pump') ? 0 : d.tripCost.byHand) : has(s, 'light') ? 0 : d.tripCost.dark),
  judge(s, load, { near }, d) {
    if (d.lever && KINDS.some((k) => near[k] > 0) && near[d.lever] === 0) return { end: 'refused', kind: 'no-lever' };
    const { pull, limit } = balance(s, load, d);
    if (pull === 0) return { end: 'refused', kind: 'level' };
    if (pull < 0) return { end: 'refused', kind: s.raftSide === 0 ? 'too-heavy' : 'too-light' };
    return pull > limit ? { end: 'mishap', kind: 'runaway' } : { end: 'ok' };
  },
  // The generator can be reached with the cabin anywhere; the rest is done in the lobby with the cabin there.
  canAct: (s, a) => a.id === 'feed-all' || a.id === 'start-generator' || (a.id === 'winch-down') === (s.raftSide === 1),
  inPreparation: (s, d) => total(s.far) < total(d.people),
  reads(s, a, d) {
    if (a.id === 'open-bottom' && s.vars.doors === 'top') return { stumble: 'both-doors' };
    if (a.id !== 'winch-down') return {};
    // Could anybody upstairs have brought it down by weight?
    return weigh(s.far, d.weights) <= d.tank.empty ? { outcome: 'stranded', stumble: 'stranded' } : {};
  },
  way: (s) => ({ brake: s.vars.brake === 'tight', power: s.vars.power }),
  wayKey: (s) => `${s.vars.brake === 'tight' ? 'T' : '-'}:${s.vars.power}`,
  // "How many trips would it take?" with everything ready and the tank half full or full.
  withSeats: (s, size, ready) => ({
    ...s,
    vars: {
      ...s.vars, tank: size === 'base' ? 'half' : 'full',
      ...(ready ? { cable: 'free', doors: 'bottom', power: 'pump-light', lobby: 'low', cabin: 'dry', brake: 'tight' } as const : {}),
    },
  }),
  temptation: (a) => LURES.indexOf(a.id),
};
/** The most tempting first: those that end in a stumble, then the slow ones. */
const LURES: readonly LiftAction[] = [
  'open-bottom', 'feed-all', 'winch-down', 'feed-brake-light', 'feed-pump-brake', 'fill-full', 'fill-half', 'feed-pump-light', 'oil-brake', 'tighten-brake', 'bail-cabin',
  'free-cable', 'start-generator', 'close-top', 'drain-lobby',
];

const PUMP = ['pump-light', 'pump-brake'] as const;
const actions: readonly ActionDef<LiftWorld>[] = [
  { id: 'free-cable', when: { cable: 'jammed' }, cost: 1, set: { cable: 'free' } },
  { id: 'start-generator', when: { power: 'off' }, cost: 1, set: { power: 'pump-light' } },
  { id: 'feed-pump-light', when: { power: ['pump-brake', 'brake-light'] }, cost: 1, set: { power: 'pump-light' } },
  { id: 'feed-pump-brake', when: { power: ['pump-light', 'brake-light'] }, cost: 1, set: { power: 'pump-brake' } },
  { id: 'feed-brake-light', when: { power: PUMP }, cost: 1, set: { power: 'brake-light' } },
  { id: 'feed-all', when: {}, cost: 2, set: { power: 'off' }, stumble: { when: {}, kind: 'fuse' } },
  { id: 'drain-lobby', when: { lobby: 'high', power: PUMP }, cost: 1, set: { lobby: 'low' } },
  { id: 'close-top', when: { doors: 'top' }, cost: 1, set: { doors: 'closed' } },
  {
    id: 'open-bottom', when: { doors: ['top', 'closed'] }, cost: 1, set: { doors: 'bottom' },
    also: [{ when: { doors: 'top' }, set: { doors: 'closed', lobby: 'high', cabin: 'wet' } }, { when: { doors: 'closed', lobby: 'high' }, set: { cabin: 'wet' } }],
    outcomes: [{ when: { doors: 'top' }, key: 'both' }, { when: { lobby: 'high', cabin: 'dry' }, key: 'flood' }],
    // A cabin that is already wet cannot be spoilt again: neither the sentence nor the stumble would be true.
    stumble: { when: { doors: 'closed', lobby: 'high', cabin: 'dry' }, kind: 'cabin-flood' },
  },
  { id: 'fill-half', when: { cable: 'free', tank: ['empty', 'full'], power: PUMP }, cost: 1, set: { tank: 'half' } },
  { id: 'fill-full', when: { cable: 'free', tank: ['empty', 'half'], power: PUMP }, cost: 1, set: { tank: 'full' } },
  { id: 'oil-brake', when: { brake: 'rusted' }, cost: 2, set: { brake: 'worn' } },
  { id: 'tighten-brake', when: { brake: 'worn' }, cost: 1, set: { brake: 'tight' } },
  { id: 'bail-cabin', when: { cabin: 'wet', lobby: 'low' }, cost: 2, set: { cabin: 'dry' } },
  { id: 'winch-down', when: {}, cost: 5, set: {}, takes: 0 },
];

const weights: Counts = { X: 1, Y: 2, Z: 3 };
export const LIFT: MapDef<LiftWorld> = {
  id: 'lift',
  start: { cable: 'jammed', power: 'off', lobby: 'high', doors: 'top', tank: 'empty', brake: 'worn', cabin: 'dry' },
  actions,
  transport: lift,
  difficulties: {
    easy: {
      people: { X: 2, Y: 1, Z: 1 }, start: { doors: 'closed' },
      without: ['feed-pump-light', 'feed-pump-brake', 'feed-brake-light', 'oil-brake'],
      weights, tank: { empty: 1, half: 3, full: 6 }, brake: { worn: 1, tight: 2, powered: 0 }, seats: 3, lever: null, tripCost: { base: 1, byHand: 1, dark: 1 },
      mishapCost: 1, stars: { three: 2, two: 4 }, whatIfs: 0, rewind: false, undoTrips: true,
    },
    medium: {
      people: { X: 2, Y: 2, Z: 2 },
      weights, tank: { empty: 1, half: 3, full: 6 }, brake: { worn: 1, tight: 1, powered: 1 }, seats: 3, lever: null, tripCost: { base: 1, byHand: 1, dark: 1 },
      mishapCost: 1, stars: { three: 1, two: 4 }, whatIfs: 3, rewind: false, undoTrips: false,
    },
    hard: {
      people: { X: 2, Y: 2, Z: 2 },
      weights, tank: { empty: 1, half: 3, full: 6 }, brake: { worn: 1, tight: 1, powered: 1 }, seats: 3, lever: 'Y', tripCost: { base: 1, byHand: 1, dark: 1 },
      mishapCost: 1, stars: { three: 0, two: 2 }, whatIfs: 3, rewind: true, undoTrips: false,
      cases: [
        // 1: the brake has to be tightened.
        { people: { X: 2, Y: 2, Z: 2 }, stars: { three: 0, two: 2 } },
        // 2: the tank leaks; tightening the brake would be a waste and the pairs must be chosen well.
        { people: { X: 2, Y: 2, Z: 2 }, tank: { empty: 1, half: 3, full: 5 }, stars: { three: 1, two: 3 } },
        // 3: rusted brake; the current has to move from the light to the brake halfway.
        { people: { X: 2, Y: 2, Z: 1 }, start: { brake: 'rusted' }, tank: { empty: 1, half: 3, full: 5 }, stars: { three: 1, two: 3 } },
      ],
    },
  },
};

/* ---------- hooks for "What if…?" ---------- */

export type LiftWhatIf = 'full-tank' | 'tight-brake' | 'brake-current' | 'dry-lobby';
const WHAT_IFS: readonly { id: LiftWhatIf; set: Partial<LiftVars>; off: (v: LiftVars) => boolean }[] = [
  { id: 'full-tank', set: { tank: 'full' }, off: (v) => v.tank === 'full' },
  { id: 'tight-brake', set: { brake: 'tight' }, off: (v) => v.brake === 'tight' },
  { id: 'brake-current', set: { power: 'pump-brake' }, off: (v) => v.power.includes('brake') },
  { id: 'dry-lobby', set: { lobby: 'low', cabin: 'dry' }, off: (v) => v.lobby === 'low' && v.cabin === 'dry' },
];
/** What can be imagined now, and how many tides it would save if it were true (0 = nothing: worth discovering too). */
export const liftWhatIfs = (r: Rules<LiftWorld>, s: LiftState) =>
  WHAT_IFS.filter((w) => !w.off(s.vars)).map((w) => ({ id: w.id, set: w.set, saves: Math.max(0, r.togo(s) - (r.imagine(s, w.set) ?? Infinity)) }));
