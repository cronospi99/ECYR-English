/* Who is who, in one place. X, Y and Z stay as the ids of the rules; every person has a
   name, and a group is known by what it does (ui/crewText.ts). To change a name, only this table. */
import type { Kind } from './rules';

export type Role = 'lamp' | 'guard' | 'fuel';
/** `name` speaks for the group where only one person of it is needed; `people`, everybody in it, in order. */
export const CREW: Record<Kind, { name: string; role: Role; people: readonly string[] }> = {
  X: { name: 'Catherine', role: 'lamp', people: ['Catherine', 'Jessica'] },
  Y: { name: 'Patrick', role: 'guard', people: ['Patrick', 'Simon'] },
  Z: { name: 'Thomas', role: 'fuel', people: ['Thomas', 'Henry'] },
};

/** The name of one person of a group (the first is 0). */
export const crewName = (kind: Kind, index = 0) => CREW[kind].people[index] ?? CREW[kind].name;
