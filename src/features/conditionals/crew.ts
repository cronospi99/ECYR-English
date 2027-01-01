/* What the player sees of each group, in one place. X, Y and Z stay as the ids
   of the rules; when people get names of their own, only this table changes. */
import type { Kind } from './rules';

export type Role = 'lamp' | 'guard' | 'fuel';
export const CREW: Record<Kind, { name: string; role: Role; people: readonly string[] }> = {
  X: { name: 'X', role: 'lamp', people: ['X', 'X'] },
  Y: { name: 'Y', role: 'guard', people: ['Y', 'Y'] },
  Z: { name: 'Z', role: 'fuel', people: ['Z', 'Z'] },
};

/** The name of one person of a group (the first is 0). */
export const crewName = (kind: Kind, index = 0) => CREW[kind].people[index] ?? CREW[kind].name;
