/* Labels of a group, as shown: names · role · what they can do. A level may have only one
   person of a group, and some may be on the other bank: `from` and `to` say who is meant. */
import { t, tx, type Tx } from '@/lib/gameLang';
import { CREW } from '../crew';
import type { Kind } from '../rules';
import { PEOPLE } from '../sentences';

/** The words of PEOPLE speak of one person: these are the same for two. */
const TWO: Record<Kind, Tx> = { X: ['lamp · row', 'lámpara · reman'], Y: ['guards · row', 'vigilantes · reman'], Z: ['fuel · can’t row', 'bidón · no reman'] };
// the chip of PEOPLE begins with the group letter: the names come from CREW instead
const words = (k: Kind, n: number) => (n > 1 ? tx(TWO[k]).split(' · ') : tx(PEOPLE[k].chip).split(' · ').slice(1));
const all = (k: Kind) => CREW[k].people.length;

export const crewNames = (k: Kind, from = 0, to = all(k)) => CREW[k].people.slice(from, to).join(t(' & ', ' y '));
// the last name and the role never part: a narrow label breaks after "&"
export const crewTitle = (k: Kind, from = 0, to = all(k)) => `${crewNames(k, from, to)}\u00a0·\u00a0${words(k, to - from)[0]}`;
export const crewSkill = (k: Kind, n = all(k)) => words(k, n)[1];
export const crewChip = (k: Kind, n = all(k)) => [crewNames(k, 0, n), ...words(k, n)].join(' · ');
