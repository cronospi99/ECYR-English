/* Where everything stands in The Ballast Room. Metres, Y up. The scale on the left, the tank with the bathyscaphe on the right. */
import type { RGB } from '../../../scene/builder';
import type { LampSpot } from '../../../scene-lock/layout';
import type { Case } from '../cases';
import { inPlace, placeOf, type Loading, type PieceId, type PlaceId } from '../room';

export type V3 = [number, number, number];
export const WALL = -5.2, CEILING = 11.4, SIDE = 27;
/** The scale: its column, the knife edge, how far the pans hang from it and how low. */
export const SCALE = { x: -5, z: 0, pivot: 5.55, reach: 2.55, drop: 3.35, pan: 1.16, dial: 6.75, dialR: 0.78 } as const;
/** With the long hook the pans hang nearer, so that twice as far fits in the room. */
export const SHORT = 1.85;
export const reachOf = (c: Case) => (c.room.longArm ? SHORT : SCALE.reach);
/** The counter in front of the scale, where the pieces wait. It runs on rails to the tank. */
export const COUNTER = { y: 1.02, z: 2.75, depth: 0.95, step: 0.84 } as const;
export const TANK = { x: 7.05, x0: 2.4, x1: 12.1, z0: -3.4, z1: 1.5, floor: 0.45, top: 5.5 } as const;
export const SUB = { scale: 0.85, x: TANK.x, z: -0.5 } as const;
/** A frame with the three shelves of the sub to try pieces on: each one has its gauge. */
export const TRIAL = { x: 0.15, z: -0.9, top: 4.55, middle: 2.85, keel: 1.15, width: 2.0 } as const;
export const CREW: readonly (readonly [number, number, number, number, 'X' | 'Y'])[] = [[-9.35, 0, 1.0, 0.55, 'X'], [1.35, 0, 1.3, -0.35, 'Y']];
export const CREW_SIZE = 1.12;

export const WINDOWS = [[-5, 3.1, 1.9, 10.6], [-13.2, 2.7, 1.6, 10.2], [15.4, 2.6, 1.6, 10.2], [7.05, 3.3, 5.95, 10.5]] as const;
export const PILLARS = [-16.8, -9.4, -0.6, 12.9, 19.8] as const;
export const LIT = { warm: 0, tank: 1, trial: 2, lit: 3, dial: 4, vial: 5, craft: 6, signal: 7 } as const;
const WARM: RGB = [6.5, 2.9, 0.75];
export const LAMPS: LampSpot[] = [
  { x: -9.4, z: WALL + 1.0, y0: 3.3, y1: 4.2, r: 0.2, c: WARM, haze: 1, group: 'city' },
  { x: -0.6, z: WALL + 1.0, y0: 3.3, y1: 4.2, r: 0.2, c: WARM, haze: 1, group: 'city' },
  { x: 12.9, z: WALL + 1.0, y0: 3.3, y1: 4.2, r: 0.2, c: WARM, haze: 1, group: 'city' },
  { x: -7.9, z: -1.9, y0: 8.3, y1: 9.0, r: 0.3, c: [5.0, 2.4, 0.75], haze: 0.7, group: 'deck' },
  { x: -2.1, z: -1.9, y0: 8.3, y1: 9.0, r: 0.3, c: [5.0, 2.4, 0.75], haze: 0.7, group: 'deck' },
  { x: 3.1, z: -3.4, y0: 8.5, y1: 9.2, r: 0.3, c: [5.0, 2.4, 0.75], haze: 0.7, group: 'deck' },
  { x: 11.0, z: -3.4, y0: 8.5, y1: 9.2, r: 0.3, c: [5.0, 2.4, 0.75], haze: 0.7, group: 'deck' },
  { x: -5, z: WALL - 0.3, y0: 2.4, y1: 9.6, r: 2.4, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
  { x: 7, z: -3.2, y0: 0.8, y1: 4.6, r: 3.0, c: [0.1, 0.34, 0.33], haze: 0.05, group: 'sea' },
  { x: -13.2, z: WALL - 0.3, y0: 2.4, y1: 9.6, r: 1.8, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
];

// ---------------------------------------------------------------- how wide each piece is and where it goes
/** Footprint: width and height. */
export const SIZE: Record<string, readonly [number, number]> = {
  anchor: [0.82, 0.98], bell: [0.76, 0.84], wheel: [0.84, 0.92], lantern: [0.58, 0.96], horn: [0.82, 0.76],
  trunk: [0.9, 0.72], sack: [0.74, 0.86], drum: [0.78, 0.66], basket: [0.8, 0.7], suitcase: [0.84, 0.74],
  small: [0.5, 0.56], medium: [0.68, 0.78], big: [0.84, 1.0],
};
export const sizeOfPiece = (p: PieceId) => SIZE[p] ?? [0.75, 0.82];
/** Places for n things around the middle: one row, and a second one on top when there are more than `row`. [x, y, z] */
export function spots(n: number, row: number, dx: number, dy = 0.8): V3[] {
  const out: V3[] = [];
  for (let k = 0; k < n; k++) { const r = Math.floor(k / row), here = Math.min(row, n - r * row); out.push([((k % row) - (here - 1) / 2) * dx, r * dy, r * -0.02]); }
  return out;
}
/** The frame of the sub: each place from the middle of the hull. `w` = how wide it is, `row` = pieces side by side. */
export interface Berth { id: PlaceId; x: number; y: number; w: number; row: number; z: number }
export function berths(c: Case): Berth[] {
  const side = c.room.places.find((p) => p.part === 'left'), n = side?.slots[1] ?? 1, w = n > 1 ? 1.75 : 1.0, arm = n > 1 ? 2.12 : 1.9;
  return c.room.places.flatMap((p): Berth[] => {
    if (p.part === 'left') return [{ id: p.id, x: -arm, y: -0.42, w, row: 2, z: 0.15 }];
    if (p.part === 'right') return [{ id: p.id, x: c.room.boom ? arm * c.room.boom : arm, y: -0.42, w, row: 2, z: 0.15 }];
    if (p.part === 'keel') return [{ id: p.id, x: 0, y: -2.16, w: Math.max(1.1, p.slots[1] * 0.9), row: 3, z: 0.25 }];
    if (p.part === 'shelf') return [p.id === 'top' ? { id: p.id, x: 0, y: 2.2, w: 1.3, row: 1, z: 0.05 } : { id: p.id, x: 0, y: 1.28, w: 1.9, row: 2, z: 0.05 }];
    return [];
  });
}
/** Where a piece of the load goes, from the middle of the hull; null if it stays on the quay. */
export function berthSpot(c: Case, list: readonly Berth[], l: Loading, p: PieceId): V3 | null {
  const at = list.find((b) => b.id === l[p]);
  if (!at) return null;
  const on = inPlace(c.room, l, at.id), s = spots(placeOf(c.room, at.id).slots[1], at.row, 0.88)[on.indexOf(p)];
  return [at.x + s[0], at.y + s[1], at.z + s[2]];
}
export const counterSpot = (c: Case, p: PieceId): V3 => { const n = c.room.pieces.length, step = Math.min(COUNTER.step, 7.2 / n) * (n < 6 ? 1.14 : 1); return [(c.room.pieces.indexOf(p) - (n - 1) / 2) * step, COUNTER.y, COUNTER.z]; };
/** On a pan, from its middle. */
export const panSpot = (i: number, n: number): V3 => spots(n, 2, 0.84)[i];
