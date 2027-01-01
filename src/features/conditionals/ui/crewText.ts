/* Labels of a group, as shown: names · role · what they can do. A level may have only one
   person of a group, and some may be on the other bank: `from` and `to` say who is meant. */
import { t, tx } from '@/lib/gameLang';
import { CREW, crewName } from '../crew';
import { mapOf, type MapId } from '../maps';
import { indexOf, type PersonId } from '../roster';
import type { Kind } from '../rules';

/** Role and skill, in the words of the map: "rows" in the river, "weighs 2" in the lift. */
const words = (k: Kind, n: number, map: MapId) => tx(mapOf(map).crew[k][n > 1 ? 'two' : 'one']).split(' · ');
const all = (k: Kind) => CREW[k].people.length;

export const crewNames = (k: Kind, from = 0, to = all(k)) => CREW[k].people.slice(from, to).join(t(' & ', ' y '));
// the dot stays with the last name: a narrow label breaks after "&" and, if it must, before the role
export const crewTitle = (k: Kind, from = 0, to = all(k)) => `${crewNames(k, from, to)}\u00a0· ${words(k, to - from, 'river')[0]}`;
/** The same, for these people exactly. */
export const crewTitleOf = (k: Kind, who: readonly PersonId[], map: MapId = 'river') =>
  `${who.map(indexOf).sort().map((i) => crewName(k, i)).join(t(' & ', ' y '))}\u00a0· ${words(k, who.length, map)[0]}`;
export const crewSkill = (k: Kind, n = all(k), map: MapId = 'river') => words(k, n, map)[1];
export const crewChip = (k: Kind, n = all(k), map: MapId = 'river') => [crewNames(k, 0, n), ...words(k, n, map)].join(' · ');
