/* Labels of a group, as shown: name · role · what they can do. */
import { tx } from '@/lib/gameLang';
import { CREW } from '../crew';
import type { Kind } from '../rules';
import { PEOPLE } from '../sentences';

// the chip of PEOPLE begins with the group letter: the name comes from CREW instead
const words = (k: Kind) => tx(PEOPLE[k].chip).split(' · ').slice(1);
export const crewTitle = (k: Kind) => `${CREW[k].name} · ${words(k)[0]}`;
export const crewSkill = (k: Kind) => words(k)[1];
export const crewChip = (k: Kind) => [CREW[k].name, ...words(k)].join(' · ');
