/* The Ballast Room as a machine: pieces of unknown weight, a big scale, shelves with a limit and the bathyscaphe.
   Pure and deterministic, in whole units. Nothing here knows the answer: it only knows what a scale, a shelf and a hull do.

   Two rules keep it honest:
   - the needle shows a READING, never a weight: with the plain dial it falls to one side just the same for 1 or for 10;
   - shelves and hull stand on props until the lever is pulled: putting a piece somewhere tells nothing. */
import type { Domains, Prop, World } from '../worlds';

/* ---------- constants ---------- */
/** With the dial of two colours: up to this difference the needle stays in the amber zone ("slightly"); over it, red ("far"). */
export const SLIGHT = 2;
/** The long hook of the scale is this many times as far as the pan: what hangs there counts that much. */
export const LONG_ARM = 2;
/** How far the beam leans (1 = as far as it goes) in each zone. */
export const LEAN = { level: 0, amber: 0.35, red: 1 } as const;

/* ---------- things ---------- */
export type PieceId = string;
export type PlaceId = string;
export interface Place {
  id: PlaceId;
  part: 'shelf' | 'left' | 'right' | 'keel' | 'quay';
  /** How many pieces go there: fewest and most. */
  slots: readonly [number, number];
  /** Most weight it holds; least weight it needs; biggest size that goes in. Written on its plate. */
  most?: number;
  least?: number;
  opening?: number;
}
export interface Room {
  pieces: readonly PieceId[];
  /** What is not known, and what is known about it. */
  vars: Domains;
  base: readonly Prop[];
  /** What a piece weighs and how big it is in a world. By default the variable of the piece is its weight. */
  weight?: (w: World, p: PieceId) => number;
  size?: (w: World, p: PieceId) => number;
  places: readonly Place[];
  dial: 'plain' | 'colours';
  /** Most pieces in a pan, and on a shelf to try it. */
  pan: number;
  trial: number;
  /** The scale has a long hook: one piece on it against one in the pan. */
  longArm?: boolean;
  /** Pieces that hang further out on the right side of the hull count this many times. */
  boom?: number;
}
export const weightOf = (r: Room, w: World, group: readonly PieceId[]) => group.reduce((n, p) => n + (r.weight ? r.weight(w, p) : (w[p] as number)), 0);
export const sizeOf = (r: Room, w: World, p: PieceId) => (r.size ? r.size(w, p) : 0);

/* ---------- measuring ---------- */
export type Measure =
  /** `long`: the right side hangs from the long hook. */
  | { k: 'scale'; left: readonly PieceId[]; right: readonly PieceId[]; long?: boolean }
  /** On the gauge of a place: its weight... */
  | { k: 'load'; pieces: readonly PieceId[]; place: PlaceId; limit: 'most' | 'least' }
  /** ...or through its opening. */
  | { k: 'fit'; pieces: readonly PieceId[]; place: PlaceId };
export type Reading =
  | 'level' | 'left' | 'right' | 'left-slightly' | 'left-far' | 'right-slightly' | 'right-far'
  /** load: inside the limit or not; fit: it goes in or not. */
  | 'yes' | 'no';
export const measureId = (m: Measure) =>
  m.k === 'scale' ? `${m.left.join('+')}|${m.right.join('+')}${m.long ? '*' : ''}` : m.k === 'load' ? `${m.pieces.join('+')}@${m.place}.${m.limit}` : `${m.pieces.join('+')}>${m.place}`;

export function read(r: Room, m: Measure, w: World): Reading {
  if (m.k === 'fit') return m.pieces.every((p) => sizeOf(r, w, p) <= placeOf(r, m.place).opening!) ? 'yes' : 'no';
  if (m.k === 'load') {
    const x = weightOf(r, w, m.pieces), at = placeOf(r, m.place);
    return (m.limit === 'most' ? x <= at.most! : x >= at.least!) ? 'yes' : 'no';
  }
  const d = weightOf(r, w, m.left) - weightOf(r, w, m.right) * (m.long ? LONG_ARM : 1);
  if (d === 0) return 'level';
  const side = d > 0 ? 'left' : 'right';
  return r.dial === 'plain' || m.long ? side : `${side}-${Math.abs(d) <= SLIGHT ? 'slightly' : 'far'}`;
}
/** Where the beam comes to rest: -1 = left pan down, 1 = right pan down. */
export function leanOf(x: Reading): number {
  if (x === 'level' || x === 'yes' || x === 'no') return LEAN.level;
  return (x.startsWith('left') ? -1 : 1) * (x.endsWith('slightly') ? LEAN.amber : LEAN.red);
}
export const placeOf = (r: Room, id: PlaceId): Place => r.places.find((p) => p.id === id)!;

function groups(list: readonly PieceId[], most: number): PieceId[][] {
  const out: PieceId[][] = [];
  const go = (at: number, now: PieceId[]) => { if (now.length) out.push(now); if (now.length < most) for (let i = at; i < list.length; i++) go(i + 1, [...now, list[i]]); };
  go(0, []);
  return out.sort((a, b) => a.length - b.length);
}
/** Is this a measure that the room allows? */
export function allowed(r: Room, m: Measure): boolean {
  const known = (g: readonly PieceId[], most: number) => g.length > 0 && g.length <= most && g.every((p, i) => r.pieces.includes(p) && g.indexOf(p) === i);
  if (m.k === 'scale') return known(m.left, r.pan) && known(m.right, r.pan) && !m.left.some((p) => m.right.includes(p)) && (!m.long || (!!r.longArm && m.left.length === 1 && m.right.length === 1));
  const at = r.places.find((p) => p.id === m.place);
  return !!at && known(m.pieces, m.k === 'fit' ? 1 : r.trial) && (m.k === 'fit' ? at.opening !== undefined : at[m.limit] !== undefined);
}
/** Everything that can be measured, each thing once (a scale turned round is the same scale). */
export function measuresOf(r: Room): Measure[] {
  const out: Measure[] = [], sides = groups(r.pieces, r.pan), at = (g: PieceId[]) => r.pieces.indexOf(g[0]);
  for (const left of sides) for (const right of sides) {
    if (left.some((p) => right.includes(p))) continue;
    if (left.length > right.length || (left.length === right.length && at(left) < at(right))) out.push({ k: 'scale', left, right });
    if (r.longArm && left.length === 1 && right.length === 1) out.push({ k: 'scale', left, right, long: true });
  }
  for (const p of r.places) {
    for (const pieces of groups(r.pieces, r.trial)) for (const limit of ['most', 'least'] as const) if (p[limit] !== undefined) out.push({ k: 'load', pieces, place: p.id, limit });
    if (p.opening !== undefined) for (const x of r.pieces) out.push({ k: 'fit', pieces: [x], place: p.id });
  }
  return out;
}

/* ---------- loading ---------- */
/** Where each piece is. */
export type Loading = Readonly<Record<PieceId, PlaceId>>;
/** In the order in which they would show. */
export const FAULTS = [
  /** It does not go through the opening. */ 'jammed',
  /** A shelf gives way and the piece slides down to the net. */ 'gives-way',
  /** Too little weight: it bobs on the water. */ 'bobs',
  /** One side weighs more: it goes down crooked and comes up again. */ 'crooked',
] as const;
export type Fault = (typeof FAULTS)[number];
export interface Trouble { fault: Fault; place: PlaceId; /** crooked: the side that goes down. */ side?: 'left' | 'right' }

export const inPlace = (r: Room, l: Loading, id: PlaceId) => r.pieces.filter((p) => l[p] === id);
/** Every piece has its place and no place has too many or too few. */
export const complete = (r: Room, l: Loading) =>
  r.pieces.every((p) => l[p] !== undefined) && r.places.every((p) => { const n = inPlace(r, l, p.id).length; return n >= p.slots[0] && n <= p.slots[1]; });
export function heel(r: Room, l: Loading, w: World): number {
  const side = (part: 'left' | 'right') => weightOf(r, w, r.pieces.filter((p) => r.places.some((x) => x.part === part && x.id === l[p])));
  return side('right') * (r.boom ?? 1) - side('left');
}
/** What happens when the props are taken away, if the pieces weigh this. */
export function trouble(r: Room, l: Loading, w: World): Trouble | null {
  for (const p of r.places) if (p.opening !== undefined && inPlace(r, l, p.id).some((x) => sizeOf(r, w, x) > p.opening!)) return { fault: 'jammed', place: p.id };
  for (const p of r.places) if (p.most !== undefined && weightOf(r, w, inPlace(r, l, p.id)) > p.most) return { fault: 'gives-way', place: p.id };
  for (const p of r.places) if (p.least !== undefined && weightOf(r, w, inPlace(r, l, p.id)) < p.least) return { fault: 'bobs', place: p.id };
  const h = heel(r, l, w);
  return h === 0 ? null : { fault: 'crooked', place: r.places.find((p) => p.part === (h > 0 ? 'right' : 'left'))!.id, side: h > 0 ? 'right' : 'left' };
}
/** Every way to fill the places. */
export function loadingsOf(r: Room): Loading[] {
  const out: Loading[] = [], count = new Map<PlaceId, number>();
  const go = (i: number, l: Record<PieceId, PlaceId>) => {
    if (i === r.pieces.length) { if (complete(r, l)) out.push({ ...l }); return; }
    for (const p of r.places) {
      const n = count.get(p.id) ?? 0;
      if (n >= p.slots[1]) continue;
      count.set(p.id, n + 1); l[r.pieces[i]] = p.id;
      go(i + 1, l);
      count.set(p.id, n); delete l[r.pieces[i]];
    }
  };
  go(0, {});
  return out;
}
