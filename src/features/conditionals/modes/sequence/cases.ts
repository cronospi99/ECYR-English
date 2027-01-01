/* The six cases of The Tidal Lock: how each lock is set up and what can be said about it. No answers here:
   which orders are safe comes out of machine.ts. */
import type { Plant, SignalId, StepId } from './machine';
import { isTold } from './machine';
import { sentence, type Connector, type Sentence } from './plan';

export type SequenceLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly SequenceLevel[] = ['easy', 'medium', 'hard'];

export interface Case {
  id: string;
  level: SequenceLevel;
  plant: Plant;
  /** The manoeuvres, in the order they stand on the board (not the order to do them in). */
  steps: readonly StepId[];
  /** Instruments that can be named, also one that does not work. */
  signals: readonly SignalId[];
  says: readonly Connector[];
  /** What the player is told at the start: keys for the writer, each one a fact of the plant. */
  known: readonly string[];
}

export const CASES: readonly Case[] = [
  // The maiden trip: the bathyscaphe hangs in the dry chamber and has to get out to sea.
  {
    id: 'maiden', level: 'easy', says: ['before', 'after', 'when'],
    plant: { way: 'out', load: 'bathyscaphe', start: { inner: 1 }, selfStop: ['fill'] },
    steps: ['open-outer', 'release', 'fill', 'close-inner'], signals: ['bell'], known: ['hangs', 'inner-open', 'fill-stops', 'bell-level'],
  },
  // Towed home with a hole in the hull: it cannot float by itself and the chamber is full of sea.
  {
    id: 'homecoming', level: 'easy', says: ['before', 'after', 'when'],
    plant: { way: 'in', load: 'bathyscaphe', start: { outer: 1, water: 4, held: 0 }, selfStop: ['drain'], light: 0 },
    steps: ['drain', 'open-inner', 'hook', 'close-outer'], signals: ['light'], known: ['hole', 'outer-open', 'pump-stops', 'light-dry'],
  },
  // Crates that float: tied too long they snap the ropes, loose too soon they fall, and outside the current takes them.
  {
    id: 'crates', level: 'medium', says: ['before', 'after', 'until', 'as-soon-as'],
    plant: { way: 'out', load: 'cargo', start: { inner: 1 }, selfStop: [], needle: 2 },
    steps: ['release', 'open-outer', 'close-inner', 'fill', 'set-net'], signals: ['needle', 'bell'], known: ['floats', 'ropes', 'current', 'needle-float', 'bell-level'],
  },
  // A night departure with a bell that does not ring and a seal that leaks.
  {
    id: 'silent', level: 'medium', says: ['before', 'after', 'until', 'as-soon-as'],
    plant: { way: 'out', load: 'bathyscaphe', start: { inner: 1, vent: 1 }, selfStop: [], light: 4, mute: true, leak: true },
    steps: ['close-vent', 'fill', 'release', 'open-outer', 'close-inner'], signals: ['bell', 'light'], known: ['bell-mute', 'leak', 'vent-fill', 'vent-shut', 'light-level'],
  },
  // High water does not wait: the chamber and the air tanks have to fill at the same time.
  {
    id: 'high-water', level: 'hard', says: ['before', 'after', 'until', 'by-the-time'],
    plant: { way: 'out', load: 'bathyscaphe', start: { inner: 1, vent: 1, charge: 0 }, selfStop: [], tide: 6 },
    steps: ['charge', 'open-outer', 'close-inner', 'release', 'fill', 'close-vent'], signals: ['bell', 'tide'], known: ['tide', 'tanks', 'hose', 'vent-fill', 'vent-shut', 'bell-level'],
  },
  // Two divers come home. The air valve works once and its spring holds for five beats: the pump and the stove must share it.
  {
    id: 'one-breath', level: 'hard', says: ['before', 'after', 'by-the-time'],
    plant: { way: 'in', load: 'divers', start: { outer: 1, water: 4, held: 0, vent: 0 }, selfStop: ['drain'], valve: 5 },
    steps: ['heat', 'close-outer', 'open-inner', 'hook', 'drain', 'open-vent'], signals: ['valve'], known: ['valve-once', 'valve-five', 'stove-air', 'pump-air', 'pump-stops', 'bell-hangs'],
  },
];

/** Everything that can be said in a case, with its grammar right. */
export function sentencesOf(c: Case): Sentence[] {
  const out: Sentence[] = [], can = (x: Connector) => c.says.includes(x);
  for (const step of c.steps) {
    for (const of of c.steps) if (of !== step) {
      const ends = !isTold(of, c.plant);
      if (can('before') && !isTold(step, c.plant)) out.push(sentence('before', step, of));
      if (can('after') && ends) out.push(sentence('after', step, of));
      if (can('as-soon-as') && ends) out.push(sentence('as-soon-as', step, of));
    }
    for (const of of c.signals) {
      if (of === 'valve' && step === 'open-vent') continue; // it closes because we opened it: nothing to say
      if (can('when')) out.push(sentence('when', step, of));
      else if (can('after') && of !== 'tide') out.push(sentence('after', step, of));
      if (can('as-soon-as')) out.push(sentence('as-soon-as', step, of));
      if (can('until') && isTold(step, c.plant) && of !== 'tide') out.push(sentence('until', step, of));
      if (can('by-the-time') && !isTold(step, c.plant)) out.push(sentence('by-the-time', step, of));
    }
  }
  return out;
}
