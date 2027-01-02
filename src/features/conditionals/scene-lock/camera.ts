/* Looks of the lock for the shared lens (../scene/camera): the whole section on a big screen; on a phone the tower
   with a strip of the city and another of the sea; and close-ups of each piece. */
import * as THREE from 'three';
import { shapeOf, type Frame } from '../scene/camera';

type V = readonly [number, number, number];
export interface Look { points: V[]; pitch: number; yaw: number; fov: number }
/** Part of the canvas the interface leaves free, unless the caller says otherwise. */
export function freeArea(f: Frame) {
  const s = shapeOf(f.width, f.height);
  return f.safe ?? (s === 'tall' ? { x: 0, y: 40, width: f.width, height: f.height - 60 } : { x: 0, y: 0, width: f.width, height: f.height * (s === 'wide' ? 0.58 : 0.6) });
}
/** The whole section, for the view in the player's hands: on a phone the automatic look leaves half of the sea out. `HALL` = where it has to stop. */
export const section = (f: Frame): Look => { const l = look('all', { width: Math.max(f.width, f.height + 1), height: f.height }, () => null)!; return { ...l, points: [[-11.6, -0.1, 1], [11.6, -0.1, 1], ...l.points.slice(2)] }; };
export const HALL: V[] = [[-15.5, -0.2, 3.4], [15.5, -0.2, 3.4], [-15.5, 10.8, -2], [15.5, 10.8, -2]];
export function look(name: string, f: Frame, at: (name: string) => THREE.Vector3 | null): Look | null {
  const shape = shapeOf(f.width, f.height), tall = shape === 'tall';
  if (name === 'all') return tall
    ? { points: [[-5.75, 0.1, 2], [5.75, 0.1, 2], [-5.75, 9.0, 0], [5.75, 9.0, 0], [0, -0.3, 3.9], [0, 9.9, 0]], pitch: 8, yaw: 0, fov: 24 }
    : { points: [[-8.5, -0.1, 3.2], [8.5, -0.1, 3.2], [0, -0.2, 3.9], [0, 9.75, 0]], pitch: 8, yaw: 0, fov: 24 };
  if (name === 'tower') return { points: [[-4.2, 0, 2], [4.2, 0, 2], [0, -0.2, 3.9], [0, 7.6, 0]], pitch: 8, yaw: 0, fov: 24 };
  if (name === 'sea') return { points: [[0.5, 0.2, 1.7], [12, 0.2, 1.7], [0.5, 6.6, 0], [12, 6.6, 0]], pitch: 6, yaw: -7, fov: 26 };
  if (name === 'ride') { // with the load on its way: out to sea, or home
    const l = at('load'); if (!l) return null;
    const x = Math.max(-8.6, Math.min(10.6, l.x)), w = tall ? 3.6 : 5.4;
    return { points: [[x - w, 0.3, 1.8], [x + w, 0.3, 1.8], [x - w, 7.0, 0], [x + w, 7.0, 0]], pitch: 7, yaw: Math.max(-9, Math.min(7, -x * 0.7)), fov: 24 };
  }
  const c = at(name);
  if (!c) return null;
  const r = name === 'craft' || name === 'load' ? 3.0 : name === 'inner' || name === 'outer' ? 3.4 : 1.7;
  return { points: [[c.x - r, c.y - r * 0.9, c.z + 0.4], [c.x + r, c.y - r * 0.9, c.z + 0.4], [c.x - r, c.y + r * 0.8, c.z - 0.3], [c.x + r, c.y + r * 0.8, c.z - 0.3]], pitch: 8, yaw: c.x < -3 ? -7 : c.x > 3 ? 7 : 0, fov: 24 };
}
