/* The witnesses of The Records Room. Names come from crew.ts and nowhere else; here only how each one is spoken of. */
import { crewName } from '../../crew';
import type { Kind } from '../../rules';

export type Who = 'X1' | 'X2' | 'Y1' | 'Y2' | 'Z1' | 'Z2';
export const WHO: readonly Who[] = ['X1', 'X2', 'Y1', 'Y2', 'Z1', 'Z2'];
export const kindOf = (w: Who) => w[0] as Kind;
export const indexOf = (w: Who) => Number(w[1]) - 1;
export const nameOf = (w: Who) => crewName(kindOf(w), indexOf(w));
/** X are women and Y and Z are men, as in the rest of the game. */
export const sheOrHe = (w: Who) => (w[0] === 'X' ? 'she' : 'he');

/** What the file can end up saying about a witness. */
export type Label = 'honest' | 'liar' | 'slow';
