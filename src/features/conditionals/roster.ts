/* Who is who in the scene. The rules count people (two guards on the far bank); this remembers WHICH ones,
   so that the person who is touched is the one who gets on. It never changes a rule or a result.

   Each group keeps an order: its first `far` people are on the far side and the rest on the near one. Where a
   group has to choose by itself, the next one in that order goes, and the last one over comes back first. */
import { KINDS, type Counts, type Kind } from './rules';

/** "X0", "Z1"…: the group and the place in CREW (crew.ts). It is always the same person. */
export type PersonId = `${Kind}${number}`;
export type Order = Readonly<Record<Kind, readonly number[]>>;
export interface Roster {
  order: Order;
  /** Who is on the raft (or in the cabin) now, seat by seat. */
  aboard: readonly PersonId[];
}
/** The part of a board that says where people are. */
export interface Whereabouts { people: Counts; far: Counts; raftSide: 0 | 1 }

export const idOf = (kind: Kind, index: number): PersonId => `${kind}${index}`;
export const kindOf = (id: PersonId) => id[0] as Kind;
export const indexOf = (id: PersonId) => Number(id.slice(1));

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
export const firstOrder = (people: Counts): Order => ({ X: upTo(people.X), Y: upTo(people.Y), Z: upTo(people.Z) });
const orderOf = (w: Whereabouts, order?: Order): Order => order ?? firstOrder(w.people);

/** The side a person is on (riders count on the side the raft is at). */
export const sideOf = (w: Whereabouts, id: PersonId, order?: Order): 0 | 1 =>
  (orderOf(w, order)[kindOf(id)].indexOf(indexOf(id)) < w.far[kindOf(id)] ? 1 : 0);

/** People of a group on a side, in the order they would go: the nearest to leaving first. */
export function waiting(w: Whereabouts, kind: Kind, side: 0 | 1, order?: Order): number[] {
  const list = orderOf(w, order)[kind];
  return side ? list.slice(0, w.far[kind]).reverse() : list.slice(w.far[kind]);
}

/** Exactly `load` people from the side of the raft: first those already chosen, then the next ones in order. */
export function boardingOf(w: Whereabouts, load: Counts, roster?: Partial<Roster>): PersonId[] {
  const order = orderOf(w, roster?.order);
  return KINDS.flatMap((k) => {
    const next = waiting(w, k, w.raftSide, order), chosen = next.filter((i) => roster?.aboard?.includes(idOf(k, i)));
    const go = [...chosen, ...next.filter((i) => !chosen.includes(i))].slice(0, load[k]);
    return order[k].filter((i) => go.includes(i)).map((i) => idOf(k, i));
  });
}

/** The order once these people have gone to the other side. */
export function crossed(w: Whereabouts, riders: readonly PersonId[], order: Order): Order {
  const out = { ...order };
  for (const k of KINDS) {
    const gone = (i: number) => riders.includes(idOf(k, i)), far = order[k].slice(0, w.far[k]), near = order[k].slice(w.far[k]);
    const go = order[k].filter(gone);
    if (go.length) out[k] = w.raftSide ? [...far.filter((i) => !gone(i)), ...go, ...near] : [...far, ...go, ...near.filter((i) => !gone(i))];
  }
  return out;
}
