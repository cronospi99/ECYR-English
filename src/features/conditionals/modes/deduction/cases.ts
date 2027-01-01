/* The six cases of Deduction, as data. No sentences here: every id is a key for the writer.
   Nobody is hurt and nobody is to blame: things break, people forget and help each other.
   How a case works:
   - `known`: what the player is told at the start. Without `holds` it is only needed to read a clue.
   - `clues`: what can be seen on the dock. `holds` = what it says about the night. `says` = what can be talked
     about after touching it. A clue with `lead` is out of sight until the player has a reason to look there:
     saying correctly that the lead MIGHT be true. That is what "might" is for.
   - `props`: what can be stated. The answer itself is never one of them: it is the conclusion.
   - `decoys`: two other endings for the conclusion, each one against some clue. */
import type { Target } from '../../view';
import { about, different, not, when, type Domains, type Prop, type World } from '../worlds';

export type DeductionLevel = 'easy' | 'medium' | 'hard';
/** Decides the form of the sentence and the mistakes that are offered with it. */
export type Grammar = 'present' | 'past' | 'continuous' | 'passive';
/** Where the scene puts a clue. */
export type Spot = Target | 'dock' | 'lamp' | 'oar' | 'can' | 'bell' | 'blanket' | 'boots' | 'hands';

export interface CaseClue { id: string; spot: Spot; holds: Prop; says: readonly string[]; lead?: string }
export interface CaseProp { id: string; grammar: Grammar; holds: Prop }
export interface Case {
  id: string;
  level: DeductionLevel;
  vars: Domains;
  known: readonly { id: string; holds?: Prop }[];
  clues: readonly CaseClue[];
  props: readonly CaseProp[];
  solution: World;
  decoys: readonly [World, World];
  /** Grammar of the conclusion. */
  grammar: Grammar;
}

const WHO = ['X', 'Y', 'Z'] as const;

/* ---------- Easy: must be / might be / can't be ---------- */

/** Where is the crank, and who has it? */
function crank(): Case {
  const vars = { who: WHO, place: ['raft', 'bridge', 'gate'] } as const, is = about(vars);
  return {
    id: 'crank', level: 'easy', vars, grammar: 'present',
    known: [{ id: 'guard-off-raft', holds: not(is({ who: 'Y', place: 'raft' })) }, { id: 'lamp-always-lit' }],
    clues: [
      { id: 'full-hands', spot: 'hands', holds: not(is({ who: 'Z' })), says: ['z-has-it', 'x-has-it'] },
      { id: 'dusty-bridge', spot: 'bridge', holds: not(is({ place: 'bridge' })), says: ['on-bridge', 'at-gate'] },
      { id: 'dark-gate', spot: 'gate', holds: not(is({ who: 'X', place: 'gate' })), says: ['x-has-it', 'at-gate'] },
      { id: 'empty-raft', spot: 'raft', holds: not(is({ place: 'raft' })), says: ['on-raft', 'at-gate', 'x-has-it'], lead: 'on-raft' },
    ],
    props: [
      { id: 'z-has-it', grammar: 'present', holds: is({ who: 'Z' }) },
      { id: 'x-has-it', grammar: 'present', holds: is({ who: 'X' }) },
      { id: 'on-bridge', grammar: 'present', holds: is({ place: 'bridge' }) },
      { id: 'on-raft', grammar: 'present', holds: is({ place: 'raft' }) },
      { id: 'at-gate', grammar: 'present', holds: is({ place: 'gate' }) },
    ],
    solution: { who: 'Y', place: 'gate' },
    decoys: [{ who: 'X', place: 'raft' }, { who: 'Z', place: 'gate' }],
  };
}

/** Why is the dock lamp out, and where is the fuel can? */
function lamp(): Case {
  const vars = { fault: ['wet', 'open', 'empty'], can: ['raft', 'bridge', 'gate'] } as const, is = about(vars);
  return {
    id: 'lamp', level: 'easy', vars, grammar: 'present',
    // The can only stays on the bridge after filling the lamp.
    known: [{ id: 'bridge-means-filled', holds: not(is({ fault: 'empty', can: 'bridge' })) }, { id: 'full-can-is-heavy' }],
    clues: [
      { id: 'dry-glass', spot: 'lamp', holds: not(is({ fault: 'wet' })), says: ['lamp-wet', 'lamp-empty'] },
      { id: 'shut-door', spot: 'dock', holds: not(is({ fault: 'open' })), says: ['lamp-open', 'lamp-empty', 'can-on-bridge'] },
      { id: 'level-raft', spot: 'raft', holds: not(is({ can: 'raft' })), says: ['can-on-raft', 'can-on-bridge'], lead: 'can-on-raft' },
    ],
    props: [
      { id: 'lamp-wet', grammar: 'present', holds: is({ fault: 'wet' }) },
      { id: 'lamp-open', grammar: 'present', holds: is({ fault: 'open' }) },
      { id: 'lamp-empty', grammar: 'present', holds: is({ fault: 'empty' }) },
      { id: 'can-on-raft', grammar: 'present', holds: is({ can: 'raft' }) },
      { id: 'can-on-bridge', grammar: 'present', holds: is({ can: 'bridge' }) },
    ],
    solution: { fault: 'empty', can: 'gate' },
    decoys: [{ fault: 'empty', can: 'raft' }, { fault: 'wet', can: 'gate' }],
  };
}

/* ---------- Medium: must have / might have / can't have + participle ---------- */

/** The raft is in the net. Who used it last, when, and how was it left? */
function raft(): Case {
  const vars = { who: WHO, when: ['dusk', 'midnight', 'dawn'], how: ['forgot', 'loose'] } as const, is = about(vars);
  return {
    id: 'raft', level: 'medium', vars, grammar: 'past',
    known: [{ id: 'rain-at-midnight' }, { id: 'light-at-dawn' }],
    clues: [
      { id: 'no-wet-prints', spot: 'dock', holds: not(is({ when: 'midnight' })), says: ['at-midnight', 'at-dusk'] },
      { id: 'lamp-on-raft', spot: 'lamp', holds: not(is({ when: 'dawn' })), says: ['at-dawn', 'at-dusk'] },
      { id: 'gate-book', spot: 'gate', holds: not(is({ who: 'Z', when: ['dusk', 'midnight'] })), says: ['z-used-it', 'y-used-it'] },
      { id: 'knot-in-rope', spot: 'rope', holds: not(is({ how: 'forgot' })), says: ['forgot-to-tie', 'at-dusk'] },
      { id: 'mended-plank', spot: 'bridge', holds: not(is({ who: 'Y', when: 'dusk' })), says: ['y-used-it', 'z-used-it'], lead: 'y-used-it' },
    ],
    props: [
      { id: 'at-midnight', grammar: 'past', holds: is({ when: 'midnight' }) },
      { id: 'at-dawn', grammar: 'past', holds: is({ when: 'dawn' }) },
      { id: 'at-dusk', grammar: 'past', holds: is({ when: 'dusk' }) },
      { id: 'z-used-it', grammar: 'past', holds: is({ who: 'Z' }) },
      { id: 'y-used-it', grammar: 'past', holds: is({ who: 'Y' }) },
      { id: 'forgot-to-tie', grammar: 'past', holds: is({ how: 'forgot' }) },
    ],
    solution: { who: 'X', when: 'dusk', how: 'loose' },
    decoys: [{ who: 'Y', when: 'dusk', how: 'loose' }, { who: 'X', when: 'midnight', how: 'loose' }],
  };
}

/** The oar is not on its hook. Who took it, where to, and was the dock lamp still on? */
function oar(): Case {
  const vars = { who: WHO, place: ['bridge', 'gate', 'net'], light: ['before', 'after'] } as const, is = about(vars);
  return {
    id: 'oar', level: 'medium', vars, grammar: 'past',
    known: [
      { id: 'no-bridge-in-the-dark', holds: not(is({ place: 'bridge', light: 'after' })) },
      { id: 'only-x-has-a-hand-lamp' }, { id: 'x-stays-by-the-lamp' }, { id: 'z-stays-by-the-can' }, { id: 'rain-before-dark' },
    ],
    clues: [
      { id: 'still-net', spot: 'net', holds: not(is({ place: 'net' })), says: ['to-the-net', 'to-the-gate'] },
      // Without a light nobody finds the hook.
      { id: 'hidden-hook', spot: 'oar', holds: when(is({ light: 'after' }), is({ who: 'X' })), says: ['before-dark', 'x-took-it'] },
      { id: 'lamp-ring-on-bridge', spot: 'lamp', holds: when(is({ who: 'X' }), is({ place: 'bridge' })), says: ['x-took-it', 'before-dark', 'to-the-bridge'] },
      { id: 'dry-ring-of-can', spot: 'can', holds: not(is({ who: 'Z', light: 'before' })), says: ['z-took-it', 'before-dark'] },
      { id: 'dusty-planks', spot: 'planks', holds: not(is({ place: 'bridge' })), says: ['to-the-bridge', 'to-the-gate', 'x-took-it'], lead: 'to-the-bridge' },
    ],
    props: [
      { id: 'to-the-net', grammar: 'past', holds: is({ place: 'net' }) },
      { id: 'to-the-bridge', grammar: 'past', holds: is({ place: 'bridge' }) },
      { id: 'to-the-gate', grammar: 'past', holds: is({ place: 'gate' }) },
      { id: 'before-dark', grammar: 'past', holds: is({ light: 'before' }) },
      { id: 'x-took-it', grammar: 'past', holds: is({ who: 'X' }) },
      { id: 'z-took-it', grammar: 'past', holds: is({ who: 'Z' }) },
    ],
    solution: { who: 'Y', place: 'gate', light: 'before' },
    decoys: [{ who: 'X', place: 'bridge', light: 'before' }, { who: 'Z', place: 'gate', light: 'after' }],
  };
}

/* ---------- Hard: must have been + -ing / participle ---------- */

/** A rope of the bridge gave way while each of the three was working somewhere. */
function rope(): Case {
  const JOB = ['bridge', 'gate', 'raft'] as const;
  const vars = { X: JOB, Y: JOB, Z: JOB, rope: ['cut', 'untied', 'rubbed'], sky: ['rain', 'wind'] } as const, is = about(vars);
  return {
    id: 'rope', level: 'hard', vars, grammar: 'passive',
    known: [
      { id: 'one-each', holds: different('X', 'Y', 'Z') },
      { id: 'only-wind-rubs', holds: when(is({ rope: 'rubbed' }), is({ sky: 'wind' })) },
      { id: 'lamp-leaves-soot' }, { id: 'can-leaves-a-ring' }, { id: 'wind-kills-a-flame' },
    ],
    clues: [
      { id: 'frayed-end', spot: 'rope', holds: not(is({ rope: 'cut' })), says: ['rope-cut', 'rope-untied'] },
      { id: 'knot-in-ring', spot: 'bridge', holds: not(is({ rope: 'untied' })), says: ['rope-untied', 'rope-cut'] },
      // The lamp never went out: on the open bridge the wind would have killed it.
      { id: 'lamp-burnt-all-night', spot: 'lamp', holds: not(is({ X: 'bridge', sky: 'wind' })), says: ['x-on-bridge', 'x-on-raft'] },
      { id: 'clean-ceiling', spot: 'gate', holds: not(is({ X: 'gate' })), says: ['x-at-gate', 'x-on-raft', 'y-at-gate'] },
      { id: 'no-ring-at-gate', spot: 'crank', holds: not(is({ Z: 'gate' })), says: ['z-at-gate', 'y-at-gate'], lead: 'z-at-gate' },
    ],
    props: [
      { id: 'rope-cut', grammar: 'passive', holds: is({ rope: 'cut' }) },
      { id: 'rope-untied', grammar: 'passive', holds: is({ rope: 'untied' }) },
      { id: 'x-on-bridge', grammar: 'continuous', holds: is({ X: 'bridge' }) },
      { id: 'x-at-gate', grammar: 'continuous', holds: is({ X: 'gate' }) },
      { id: 'x-on-raft', grammar: 'continuous', holds: is({ X: 'raft' }) },
      { id: 'y-at-gate', grammar: 'continuous', holds: is({ Y: 'gate' }) },
      { id: 'z-at-gate', grammar: 'continuous', holds: is({ Z: 'gate' }) },
    ],
    solution: { X: 'raft', Y: 'gate', Z: 'bridge', rope: 'rubbed', sky: 'wind' },
    decoys: [{ X: 'raft', Y: 'bridge', Z: 'gate', rope: 'rubbed', sky: 'wind' }, { X: 'raft', Y: 'gate', Z: 'bridge', rope: 'untied', sky: 'wind' }],
  };
}

/** The fuel can woke up on the other bank. One moved it, one held the light and one was asleep. */
function can(): Case {
  const vars = { moved: WHO, light: WHO, asleep: WHO, route: ['bridge', 'raft'], sky: ['rain', 'fog', 'clear'] } as const, is = about(vars);
  return {
    id: 'can', level: 'hard', vars, grammar: 'passive',
    known: [
      { id: 'one-job-each', holds: different('moved', 'light', 'asleep') },
      { id: 'no-bridge-in-rain', holds: not(is({ route: 'bridge', sky: 'rain' })) },
      { id: 'z-never-rows', holds: not(is({ route: 'raft', moved: 'Z' })) },
      { id: 'bell-in-fog' },
    ],
    clues: [
      // The bench is wet all over: nobody was sitting there in the rain.
      { id: 'wet-bench', spot: 'raft', holds: not(is({ route: 'raft', sky: 'rain' })), says: ['in-the-rain', 'over-the-bridge'] },
      { id: 'wrapped-bell', spot: 'bell', holds: not(is({ route: 'raft', sky: 'fog' })), says: ['in-the-fog', 'in-the-rain'] },
      { id: 'folded-blanket', spot: 'blanket', holds: not(is({ asleep: 'Y' })), says: ['y-asleep', 'x-asleep'] },
      { id: 'muddy-boots', spot: 'boots', holds: not(is({ asleep: 'Z' })), says: ['z-asleep', 'x-asleep'] },
      { id: 'cobwebs', spot: 'bridge', holds: not(is({ route: 'bridge' })), says: ['over-the-bridge', 'z-moved-it', 'in-the-fog'], lead: 'over-the-bridge' },
    ],
    props: [
      { id: 'in-the-rain', grammar: 'continuous', holds: is({ sky: 'rain' }) },
      { id: 'in-the-fog', grammar: 'passive', holds: is({ sky: 'fog' }) },
      { id: 'over-the-bridge', grammar: 'passive', holds: is({ route: 'bridge' }) },
      { id: 'z-moved-it', grammar: 'passive', holds: is({ moved: 'Z' }) },
      { id: 'x-asleep', grammar: 'continuous', holds: is({ asleep: 'X' }) },
      { id: 'y-asleep', grammar: 'continuous', holds: is({ asleep: 'Y' }) },
      { id: 'z-asleep', grammar: 'continuous', holds: is({ asleep: 'Z' }) },
    ],
    solution: { moved: 'Y', light: 'Z', asleep: 'X', route: 'raft', sky: 'clear' },
    decoys: [{ moved: 'Z', light: 'Y', asleep: 'X', route: 'bridge', sky: 'clear' }, { moved: 'Y', light: 'X', asleep: 'Z', route: 'raft', sky: 'clear' }],
  };
}

export const CASES: readonly Case[] = [crank(), lamp(), raft(), oar(), rope(), can()];
