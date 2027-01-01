/* What the console of the Pressure Lift has to show and the river does not. Pure: a play-through in,
   plain data out, so the gauges and the scene never work anything out by themselves. */
import { KINDS, total, type Kind, type TripKind } from '../rules';
import { LIFT_MISSING, type LiftMissing } from '../sentences-lift';
import type { Line } from '../sentences';
import { indexOf, kindOf, type PersonId } from '../roster';
import { aboardOf, bankOf, rules, type Session } from '../session';
import { balance, brakeLimit, weigh, type LiftVars, type LiftWorld } from './lift';

export type LiftSession = Session<LiftWorld>;
const loadOf = (s: LiftSession) => (s.phase.k === 'cross' ? s.phase.load : { X: 0, Y: 0, Z: 0 });

export interface Weighed { id: PersonId; kind: Kind; index: number; weight: number; floor: 'lobby' | 'deck'; aboard: boolean }
/** Everybody, with what they weigh and where they are. */
export function weightsOf(s: LiftSession): Weighed[] {
  const { weights } = rules(s).def, aboard = aboardOf(s);
  return ([0, 1] as const).flatMap((side) => KINDS.flatMap((k) => bankOf(s, k, side)).map((id) => ({
    id, kind: kindOf(id), index: indexOf(id), weight: weights[kindOf(id)], floor: side ? 'deck' as const : 'lobby' as const, aboard: aboard.includes(id),
  })));
}

export interface Scales {
  /** Where the cabin would go. */
  goes: 'up' | 'down';
  cabin: number;
  /** Going down, the tank is empty whatever it was filled to: it empties at the bottom. */
  tank: number;
  /** Difference in favour of the movement: 0 = level, negative = the wrong side is heavier. */
  pull: number;
  /** Largest difference the brake can hold. */
  limit: number;
  seats: number;
  aboard: number;
  /** Tides of this ride. */
  cost: number;
  /** What would happen now. Showing it solves the puzzle: for hints and tests, not for the gauge. */
  verdict: TripKind<LiftWorld>;
}
/** Cabin against tank, with whoever is in the cabin now. */
export function balanceOf(s: LiftSession): Scales {
  const r = rules(s), load = loadOf(s);
  return {
    goes: s.state.raftSide ? 'down' : 'up', ...balance(s.state, load, r.def), seats: r.seats(s.state), aboard: total(load), cost: r.tripCost(s.state),
    verdict: r.trip(s.state, load).kind,
  };
}

/** The brake: how it is, whether it has current and how much it holds. */
export const brakeOf = (s: LiftSession): { state: LiftVars['brake']; powered: boolean; limit: number } =>
  ({ state: s.state.vars.brake, powered: s.state.vars.power.includes('brake'), limit: brakeLimit(s.state, rules(s).def) });

/** The three circuits; at most two at a time. */
export const circuitsOf = ({ state: { vars: { power } } }: LiftSession) =>
  ({ on: power !== 'off', pump: power.includes('pump'), brake: power.includes('brake'), light: power.includes('light') });

/** The doors as they are seen: with the cabin upstairs the top ones are open and the bottom ones shut. */
export function doorsOf({ state: { vars, raftSide } }: LiftSession): { top: 'open' | 'closed'; bottom: 'open' | 'closed' } {
  return { top: raftSide || vars.doors === 'top' ? 'open' : 'closed', bottom: !raftSide && vars.doors === 'bottom' ? 'open' : 'closed' };
}

/** The tank as it is seen, and the mark it is filled to again once the cabin is back in the lobby. */
export function tankOf(s: LiftSession): { at: 'top' | 'bottom'; level: LiftVars['tank']; weight: number; mark: LiftVars['tank'] } {
  const { vars, raftSide } = s.state, level = raftSide ? 'empty' : vars.tank;
  return { at: raftSide ? 'bottom' : 'top', level, weight: rules(s).def.tank[level], mark: vars.tank };
}

/** Who has to stay at the lever (null = nobody in this level), and whether somebody would if the cabin left now. */
export function leverOf(s: LiftSession): { group: Kind; needed: boolean; staffed: boolean } | null {
  const r = rules(s), group = r.def.lever;
  if (!group) return null;
  // going down, whoever rides will be in the lobby
  const load = loadOf(s), people = r.def.people, after = (k: Kind) => people[k] - s.state.far[k] + (s.state.raftSide ? load[k] : -load[k]);
  return { group, needed: KINDS.some((k) => after(k) > 0), staffed: after(group) > 0 };
}

/** What is still missing before anybody can get in, in the order of the checklist. Empty = the cabin can be used. */
export function missingOf({ state: { vars: v } }: LiftSession): { id: LiftMissing; line: Line }[] {
  const ids: LiftMissing[] = [];
  if (v.cable === 'jammed') ids.push('cable');
  if (v.power === 'off') ids.push('power');
  if (v.tank === 'empty') ids.push('tank');
  if (v.doors !== 'bottom') ids.push('doors');
  if (v.cabin === 'wet') ids.push('wet');
  return ids.map((id) => ({ id, line: LIFT_MISSING[id] }));
}

/** Weight of everybody upstairs: if it is not more than the empty tank, nobody can bring the cabin down. */
export const upstairsOf = (s: LiftSession) => weigh(s.state.far, rules(s).def.weights);
