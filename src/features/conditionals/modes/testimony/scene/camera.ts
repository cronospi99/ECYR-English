/* Looks of the records room for the shared lens: the whole room, the booths, one witness, the desk, a wall of drawers, the press. */
import { shapeOf, type Frame } from '../../../scene/camera';
import { BOOTH, DESK } from './layout';

type V = readonly [number, number, number];
export type Focus = 'all' | 'booths' | 'desk' | 'press' | `witness:${number}` | `drawers:${-1 | 1}` | `box:${string}`;
export interface Look { points: V[]; pitch: number; yaw: number; fov: number }
export function freeArea(f: Frame) { const s = shapeOf(f.width, f.height); return f.safe ?? (s === 'tall' ? { x: 0, y: 84, width: f.width, height: 300 } : { x: 0, y: 0, width: f.width, height: f.height * (s === 'wide' ? 0.765 : 0.7) }); }
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1 = z0): V[] => [[x0, y0, z0], [x1, y0, z0], [x0, y1, z1], [x1, y1, z1]];
/** The whole room, for the view in the player's hands: on a phone the automatic look leaves the drawers out. `ROOM` = where it has to stop. */
export const room = (f: Frame): Look => { const l = look('all', f), tall = shapeOf(f.width, f.height) === 'tall'; return { ...l, points: [...box(-9.4, 9.4, tall ? 0 : 0.9, tall ? 6.2 : 4.5, BOOTH.front), [0, 0.72, DESK.z + 0.7]] }; };
export const ROOM: V[] = [[-12.6, 0.05, 2.4], [12.6, 0.05, 2.4], [-12.6, 10, -2], [12.6, 10, -2]];
export function look(name: string, f: Frame): Look {
  const tall = shapeOf(f.width, f.height) === 'tall', z = BOOTH.front;
  if (name.startsWith('witness:')) { const x = BOOTH.xs[Number(name.slice(8))] ?? 0; return { points: box(x - (tall ? 1.35 : 2.2), x + (tall ? 1.35 : 2.2), 0.5, 4.2, z), pitch: 3, yaw: x * -2.2, fov: 22 }; }
  if (name === 'booths') return { points: box(-4.7, 4.7, 0.25, 4.3, z), pitch: 4, yaw: 0, fov: 24 };
  if (name === 'desk') return { points: [...box(-3.3, 1.5, DESK.y - 0.3, 2.35, DESK.z, DESK.z - 0.4)], pitch: 15, yaw: 7, fov: 24 };
  if (name === 'press') return { points: [...box(DESK.press - 1.9, DESK.press + 1.6, DESK.y - 0.35, 2.55, DESK.z, DESK.z - 0.4)], pitch: 13, yaw: -9, fov: 24 };
  if (name.startsWith('drawers:')) { const s = Number(name.slice(8)); return { points: box(s < 0 ? -9.9 : 4.4, s < 0 ? -4.4 : 9.9, 0.9, 4.75, -3.3), pitch: 4, yaw: s * -7, fov: 24 }; }
  if (name.startsWith('box:')) { const [x0, x1, y0, y1, yaw = 0, pitch = 6] = name.slice(4).split(',').map(Number); return { points: box(x0, x1, y0, y1, z + 1), pitch, yaw, fov: 26 }; } // for pictures
  return tall ? { points: box(-4.9, 4.9, 0.0, 6.2, -0.4, z), pitch: 7, yaw: 0, fov: 26 } : { points: [...box(-6.4, 6.4, 0.9, 4.5, z), [0, 0.72, DESK.z + 0.7]], pitch: 6, yaw: 0, fov: 26 };
}
