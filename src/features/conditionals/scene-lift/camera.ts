/* Looks of the lift for the shared lens (../scene/camera): both floors from the front on a big screen; the lobby,
   the cabin or the deck on a phone; and close-ups of each piece. */
import * as THREE from 'three';
import { shapeOf, type Frame } from '../scene/camera';
import { CABIN, FLOOR, PEOPLE } from '../physics/lift/layout';
import { CEILING, FLANK, SLAB } from './layout';

type V = readonly [number, number, number];
/** The front ends of the side walls: beyond them there is no hotel, and the player's view stops there. */
export const HOUSE: V[] = [-1, 1].flatMap((s) => [0, CEILING].map((y): V => [s * SLAB.side, y ? 40 : -40, FLANK]));
export interface Look { points: V[]; pitch: number; yaw: number; fov: number }
const people = (floor: 'lobby' | 'deck'): V[] => Object.values(PEOPLE[floor]).flat().flatMap(([x, y, z]) => [[x - 0.45, y - 0.1, z], [x + 0.45, y + 1.95, z]] as V[]);
/** Pixels kept free beside the outermost person on a phone. */
const EDGE = 26;
export const ALIAS: Record<string, string> = { near: 'bottom', far: 'top', departure: 'bottom', lobby: 'bottom', arrival: 'top', deck: 'top', door: 'exit', raft: 'cabin' };

/** Part of the canvas the interface leaves free, unless the caller says otherwise. */
export function freeArea(f: Frame) {
  const s = shapeOf(f.width, f.height);
  return f.safe ?? (s === 'tall' ? { x: 0, y: 40, width: f.width, height: f.height - 60 } : { x: 0, y: 0, width: f.width, height: f.height * (s === 'wide' ? 0.765 : 0.7) });
}
export function look(name: string, f: Frame, at: (name: string) => THREE.Vector3 | null): Look | null {
  const tall = shapeOf(f.width, f.height) === 'tall';
  if (name === 'all') return { points: [[-8.4, 0, 4.1], [8.4, 0, 4.1], [-3, CEILING - 0.45, 0], [5, CEILING - 0.45, 0]], pitch: 5.4, yaw: -2, fov: tall ? 30 : 23 };
  if (name === 'bottom' || name === 'top') {
    // as wide as the people; a screen with height to spare sees the lift above them, not more floor below
    const all = people(name === 'top' ? 'deck' : 'lobby'), free = freeArea(f), xs = all.map((p) => p[0]), left = Math.min(...xs), right = Math.max(...xs);
    // a narrow screen keeps air at the sides: nobody stands against the edge of a phone
    const air = free.width < 600 && free.height < 260 ? ((right - left) * EDGE) / (free.width - 2 * EDGE) : 0, wide = right - left + 2 * air; // a phone leaves a narrow, short strip
    if (air) all.push(...all.filter((p) => p[0] === left || p[0] === right).map(([x, y, z]) => [x === left ? x - air : x + air, y, z] as V));
    const room = Math.min(13, Math.max(3.9, (wide * 1.03 * free.height) / free.width)), floor = (name === 'top' ? FLOOR.deck : 0) - 0.55 - Math.max(0, room - 7) * 0.12;
    // upstairs the height to spare ends at the ceiling: from there on, the lobby below is worth more
    const low = name === 'top' ? Math.min(floor, CEILING + 0.9 - room) : floor;
    return { points: [...all, [0, low, 3], [0, low + room * 0.97, 1.5]], pitch: name === 'top' ? 7 : 8, yaw: 0, fov: 24 };
  }
  const c = at(name);
  if (!c) return null;
  if (name === 'cabin') { const y = THREE.MathUtils.clamp(c.y, FLOOR.lobby, FLOOR.deck); return { points: [[-1.9, y - 0.5, 1.6], [3.3, y - 0.5, 1.6], [-1.9, y + CABIN.height + 0.9, 1.2], [3.3, y + CABIN.height + 0.9, 1.2]], pitch: 7, yaw: -4, fov: 24 }; }
  const r = name === 'sea' || name === 'exit' ? 2.6 : name === 'panel' || name === 'cable' ? 2.2 : 1.9;
  return { points: [[c.x - r, c.y - r * 0.9, c.z + 0.4], [c.x + r, c.y - r * 0.9, c.z + 0.4], [c.x - r, c.y + r * 0.8, c.z - 0.3], [c.x + r, c.y + r * 0.8, c.z - 0.3]], pitch: 8, yaw: c.x < -2 ? -6 : c.x > 3 ? 6 : 0, fov: 24 };
}
