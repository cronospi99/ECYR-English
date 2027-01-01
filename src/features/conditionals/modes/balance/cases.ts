/* The six cases of The Ballast Room: what there is to load, what is known about it and what can be said. No answers here:
   which loadings are right comes out of room.ts, and how many measures are needed out of solver.ts. */
import type { World } from '../worlds';
import { LONG_ARM, weightOf, type PieceId, type Place, type Room } from './room';
import type { Say } from './say';

export type BalanceLevel = 'easy' | 'medium' | 'hard';
export const LEVELS: readonly BalanceLevel[] = ['easy', 'medium', 'hard'];

export interface Case {
  id: string;
  level: BalanceLevel;
  room: Room;
  /** What can be said, with its grammar. */
  says: readonly Say[];
  /** The one place the player fills; the other pieces go where they have to by themselves. */
  only?: string;
  /** Pieces that follow one law, from the smallest to the biggest. */
  law?: readonly PieceId[];
  /** What the player is told at the start: keys for the writer. */
  known: readonly string[];
}

const place = (id: string, part: Place['part'], n: number, o: Partial<Place> = {}): Place => ({ id, part, slots: [n, n], ...o });
const LEFT = (n: number) => place('left', 'left', n), RIGHT = (n: number) => place('right', 'right', n), KEEL = (n: number, o?: Partial<Place>) => place('keel', 'keel', n, o), QUAY = (n: number) => place('quay', 'quay', n);
/** These weights, nobody knows which is which. */
const bag = (pieces: readonly PieceId[], weights: readonly number[]) => {
  const all = [...weights].sort((a, b) => a - b).join();
  return { pieces, vars: Object.fromEntries(pieces.map((p) => [p, [...new Set(weights)]])), base: [(w: World) => pieces.map((p) => w[p] as number).sort((a, b) => a - b).join() === all] };
};
export const NUMBERED = ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9'] as const;
const BRONZE = ['anchor', 'bell', 'wheel', 'lantern', 'horn'] as const, LUGGAGE = ['trunk', 'sack', 'drum', 'basket', 'suitcase'] as const, BARRELS = ['small', 'medium', 'big'] as const;
const plain = { dial: 'plain', pan: 2, trial: 0 } as const;

export const CASES: readonly Case[] = [
  // Nine barrels that look the same. One is full of lead and the sub needs it under the keel.
  {
    id: 'lead', level: 'easy', says: ['heavier', 'lighter', 'more', 'less', 'same', 'differ', 'heaviest'], only: 'keel',
    room: { ...plain, ...bag(NUMBERED, [2, 2, 2, 2, 2, 2, 2, 2, 3]), places: [KEEL(1, { least: 3 }), QUAY(8)], pan: 4 }, known: ['one-lead', 'rest-same', 'pan-four', 'keel-lead'],
  },
  // Four bronze pieces, two for each side: the sides must weigh the same.
  {
    id: 'straight', level: 'easy', says: ['heavier', 'lighter', 'more', 'less', 'same', 'differ', 'heaviest', 'lightest'],
    room: { ...plain, ...bag(BRONZE.slice(0, 4), [1, 2, 3, 4]), places: [LEFT(2), RIGHT(2)] }, known: ['weights-four', 'hollow', 'pan-two', 'sides-same'],
  },
  // Nine crates: one is not like the others, and nobody knows if it weighs more or less.
  {
    id: 'odd', level: 'medium', says: ['as', 'not-as', 'heavier', 'differ', 'heaviest', 'lightest'], only: 'quay',
    room: { ...plain, pieces: NUMBERED, vars: Object.fromEntries(NUMBERED.map((p) => [p, [1, 2, 3]])), base: [(w) => NUMBERED.filter((p) => w[p] !== 2).length === 1], places: [LEFT(4), RIGHT(4), QUAY(1)], pan: 3 }, known: ['one-odd', 'rest-same', 'pan-three', 'leave-odd'],
  },
  // Five pieces of luggage, two shelves that can break and a keel that needs weight.
  {
    id: 'shelves', level: 'medium', says: ['too-heavy', 'light-enough', 'heavy-enough', 'not-heavy-enough', 'heavier', 'not-as', 'same', 'differ', 'heaviest', 'lightest'],
    room: { ...plain, ...bag(LUGGAGE, [1, 2, 4, 6, 7]), places: [place('top', 'shelf', 1, { most: 4 }), place('middle', 'shelf', 2, { most: 8 }), KEEL(2, { least: 5 })], pan: 1, trial: 2 }, known: ['weights-luggage', 'shelf-plates', 'pan-one', 'trial-two'],
  },
  // Three barrels that follow a law, two bronze pieces and a dial of two colours.
  {
    id: 'law', level: 'hard', says: ['far', 'slightly', 'heavier', 'rule-up', 'rule-down', 'same', 'heaviest', 'lightest'], law: BARRELS,
    room: (() => { const b = bag([...BARRELS, 'anchor', 'bell'], [2, 3, 4, 7, 9]); return { ...plain, ...b, base: [...b.base, (w: World) => (w.small < w.medium && w.medium < w.big) || (w.small > w.medium && w.medium > w.big)], places: [LEFT(2), RIGHT(2), KEEL(1)], dial: 'colours' as const }; })(),
    known: ['weights-law', 'barrel-law', 'dial-colours', 'pan-two', 'sides-same'],
  },
  // A long arm on the right side of the hull: what hangs there counts twice.
  {
    id: 'arm', level: 'hard', says: ['twice', 'more-twice', 'less-twice', 'not-as', 'heavier', 'same', 'differ', 'heaviest', 'lightest'],
    room: { ...plain, ...bag(BRONZE, [1, 2, 3, 4, 5]), places: [LEFT(1), RIGHT(1), KEEL(3)], longArm: true, boom: LONG_ARM }, known: ['weights-five', 'hollow', 'long-arm', 'long-hook', 'pan-two'],
  },
];
export const caseOf = (id: string): Case => {
  const c = CASES.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown case ${id}`);
  return c;
};
export const casesOf = (level: BalanceLevel) => CASES.filter((c) => c.level === level).map((c) => c.id);
/** What everything weighs in a world. */
export const weights = (c: Case, w: World): Record<PieceId, number> => Object.fromEntries(c.room.pieces.map((p) => [p, weightOf(c.room, w, [p])]));
