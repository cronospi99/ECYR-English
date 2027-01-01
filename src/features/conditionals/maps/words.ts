/* Words that every map uses to talk about a group of people. */
import { KINDS, type Counts } from '../rules';
import { PEOPLE } from '../sentences';

/** "a guard and two lamp carriers". */
export function loadText(load: Counts, es = false): string {
  const parts = KINDS.filter((k) => load[k] > 0).map((k) => {
    const p = PEOPLE[k];
    return es ? (load[k] === 1 ? p.es : p.esMany) : load[k] === 1 ? p.one : p.many;
  });
  const and = es ? ' y ' : ' and ';
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')}${and}${parts[parts.length - 1]}`;
}
