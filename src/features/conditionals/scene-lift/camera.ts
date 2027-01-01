/* Looks of the lift for the shared lens (../scene/camera): both floors from the front on a big screen; the lobby,
   the cabin or the deck on a phone; and close-ups of each piece. */
import * as THREE from 'three';
import { shapeOf, type Frame } from '../scene/camera';
import { CABIN, FLOOR, PEOPLE } from '../physics/lift/layout';
import { CEILING } from './layout';

type V = readonly [number, number, number];
export interface Look { points: V[]; pitch: number; yaw: number; fov: number }
const people = (floor: 'lobby' | 'deck'): V[] => Object.values(PEOPLE[floor]).flat().flatMap(([x, y, z]) => [[x - 0.45, y - 0.1, z], [x + 0.45, y + 1.95, z]] as V[]);
export const ALIAS: Record<string, string> = { near: 'bottom', far: 'top', departure: 'bottom', lobby: 'bottom', arrival: 'top', deck: 'top', door: 'exit', raft: 'cabin' };

/** Part of the canvas the interface leaves free, unless the caller says otherwise. */
export function freeArea(f: Frame) {
  const s = shapeOf(f.width, f.height);
  return f.safe ?? (s === 'tall' ? { x: 0, y: 40, width: f.width, height: f.height - 60 } : { x: 0, y: 0, width: f.width, height: f.height * (s === 'wide' ? 0.765 : 0.7) });
}
export function look(name: string, f: Frame, at: (name: string) => THREE.Vector3 | null): Look | null {
  const tall = shapeOf(f.width, f.height) === 'tall';
  if (name === 'all') return { points: [[-8.4, 0, 4.1], [8.4, 0, 4.1], [-3, CEILING - 0.15, 0], [5, CEILING - 0.15, 0]], pitch: 5.4, yaw: -2, fov: tall ? 30 : 23 };
  if (name === 'bottom') return { points: [...people('lobby'), [-1.4, 3.3, 1.5], [2.9, 0, 3.6]], pitch: 9, yaw: 0, fov: 24 };
  if (name === 'top') return { points: [...people('deck'), [0, 9.2, 1.5], [0, 5.5, 4.1]], pitch: 7, yaw: 0, fov: 24 };
  const c = at(name);
  if (!c) return null;
  if (name === 'cabin') { const y = THREE.MathUtils.clamp(c.y, FLOOR.lobby, FLOOR.deck); return { points: [[-1.9, y - 0.5, 1.6], [3.3, y - 0.5, 1.6], [-1.9, y + CABIN.height + 0.9, 1.2], [3.3, y + CABIN.height + 0.9, 1.2]], pitch: 7, yaw: -4, fov: 24 }; }
  const r = name === 'sea' || name === 'exit' ? 2.6 : name === 'panel' || name === 'cable' ? 2.2 : 1.9;
  return { points: [[c.x - r, c.y - r * 0.9, c.z + 0.4], [c.x + r, c.y - r * 0.9, c.z + 0.4], [c.x - r, c.y + r * 0.8, c.z - 0.3], [c.x + r, c.y + r * 0.8, c.z - 0.3]], pitch: 8, yaw: c.x < -2 ? -6 : c.x > 3 ? 6 : 0, fov: 24 };
}
