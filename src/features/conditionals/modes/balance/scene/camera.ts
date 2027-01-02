/* Looks of the ballast room for the shared lens: the scale, the frame of shelves, the sub hanging, the sub going down. */
import * as THREE from 'three';
import { shapeOf, type Frame } from '../../../scene/camera';
import { SCALE, TANK, TRIAL } from './layout';

type V = readonly [number, number, number];
export type Focus = 'all' | 'bench' | 'trial' | 'load' | 'dive';
export interface Look { points: V[]; pitch: number; yaw: number; fov: number }
export function freeArea(f: Frame) { const s = shapeOf(f.width, f.height); return f.safe ?? (s === 'tall' ? { x: 0, y: 84, width: f.width, height: 300 } : { x: 0, y: 0, width: f.width, height: f.height * (s === 'wide' ? 0.765 : 0.7) }); }
/** The whole room, for the view in the player's hands: on a tall screen the automatic look leaves the tank out. `ROOM` = where it has to stop. */
export const room = (f: Frame): Look => look('all', { width: Math.max(f.width, f.height + 1), height: f.height }, { left: 0, right: 0, counter: 0, boom: false, roof: false }, () => null)!;
export const ROOM: V[] = [[-15, 0.2, 3.2], [16.5, 0.2, 3.2], [-15, 10.9, -2], [16.5, 10.9, -2]];
/** `wide` = half of the scale to the left and to the right of its column; `boom` = the long arm of the sub; `roof` = its shelves. */
export function look(name: Focus | string, f: Frame, c: { left: number; right: number; counter: number; boom: boolean; roof: boolean }, at: (name: string) => THREE.Vector3 | null): Look | null {
  const tall = shapeOf(f.width, f.height) === 'tall', x = SCALE.x, box = (x0: number, x1: number, y0: number, y1: number, z = 1.2): V[] => [[x0, y0, z], [x1, y0, z], [x0, y1, 0], [x1, y1, 0]];
  if (name === 'all') return tall ? { points: box(x - 4.1, x + 4.1, 0.1, 9.6, 3.2), pitch: 7, yaw: -4, fov: 26 } : { points: box(x - 4.4, TANK.x1 + 0.2, 0.1, 9.6, 3.2), pitch: 7, yaw: 0, fov: 26 };
  if (name === 'bench') return { points: [[x - Math.max(c.left, c.counter), 0.35, 3.2], [x + Math.max(c.right, c.counter), 0.35, 3.2], [x - c.left, 3, 0], [x + c.right, 3, 0], [x, SCALE.dial + SCALE.dialR + 0.35, 0]], pitch: 8, yaw: -3, fov: 24 };
  if (name === 'trial') return { points: [...box(TRIAL.x - 1.5, TRIAL.x + 1.5, 0.2, TRIAL.top + 1.5, 0)], pitch: 6, yaw: 4, fov: 24 };
  if (name.startsWith('box:')) { const [x0, x1, y0, y1] = name.slice(4).split(',').map(Number); return { points: [[x0, y0, 0.5], [x1, y0, 0.5], [x0, y1, 0], [x1, y1, 0]], pitch: 7, yaw: -4, fov: 26 }; } // for pictures
  const r = c.boom ? 4.4 : 2.9, l = 2.9, mid = TANK.x;
  if (name === 'load') return { points: [[mid - l, 5.0, 0.5], [mid + r, 5.0, 0.5], [mid, c.roof ? 10.3 : 9.0, 0]], pitch: 5, yaw: 0, fov: 24 };
  if (name === 'dive') return { points: [[mid - (tall ? l : 4.4), 0.25, 1.7], [mid + (tall ? r : 4.4), 0.25, 1.7], [mid, c.roof ? 10.3 : 8.9, 0]], pitch: 6, yaw: 0, fov: 26 };
  const p = at(name); if (!p) return null;
  return { points: box(p.x - 1.2, p.x + 1.2, p.y - 0.9, p.y + 1.0, p.z), pitch: 8, yaw: 0, fov: 24 };
}
