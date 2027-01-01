/* What stands still around the lock and its lamps. What moves or is touched is measured in ../physics/lock/layout. */
import type { RGB } from '../scene/builder';

export const WALL = -6.2, CEILING = 11.3, SIDE = 20;
/** Bays of the back wall: centre, half width, sill, top of the window. */
export const WINDOWS = [[-9.4, 2.7, 1.5, 10.3], [-15.6, 2.3, 1.5, 10.0], [0, 2.3, 7.0, 10.6], [9.4, 2.9, 7.1, 10.5], [16.4, 2.6, 7.1, 10.3]] as const;
export const PILLARS = [-12.7, -5.9, 5.9, 12.9] as const;
/** Lit groups of the glow mesh (index into uGain). `dial` and `vial` keep the numbers the kit uses. */
export const LIT = { city: 0, chamber: 1, inner: 2, outer: 3, dial: 4, vial: 5, craft: 6, signal: 7 } as const;
export interface LampSpot { x: number; z: number; y0: number; y1: number; r: number; c: RGB; haze: number; group: 'city' | 'chamber' | 'deck' | 'sea' }
/** As many as in the river: the shared shaders read them from the same uniforms. */
export const LAMPS: LampSpot[] = [
  { x: -6.3, z: -4.9, y0: 3.3, y1: 4.2, r: 0.2, c: [6.5, 2.9, 0.75], haze: 1, group: 'city' },
  { x: -12.7, z: -5.4, y0: 3.3, y1: 4.2, r: 0.2, c: [6.5, 2.9, 0.75], haze: 1, group: 'city' },
  { x: -7.9, z: 1.3, y0: 5.5, y1: 6.1, r: 0.3, c: [5.2, 2.5, 0.75], haze: 0.9, group: 'city' },
  { x: 0, z: -3.1, y0: 5.5, y1: 5.9, r: 0.5, c: [3.9, 2.1, 0.72], haze: 0.45, group: 'chamber' },
  { x: -7.7, z: -1.6, y0: 8.7, y1: 9.5, r: 0.26, c: [6.0, 2.7, 0.7], haze: 0.8, group: 'deck' },
  { x: 7.7, z: -1.6, y0: 8.7, y1: 9.5, r: 0.26, c: [6.0, 2.7, 0.7], haze: 0.8, group: 'deck' },
  { x: 12.9, z: -5.4, y0: 8.3, y1: 9.2, r: 0.2, c: [6.0, 2.7, 0.7], haze: 0.8, group: 'deck' },
  { x: -9.4, z: WALL - 0.4, y0: 1.8, y1: 9.5, r: 2.0, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
  { x: 9.5, z: WALL, y0: 1.0, y1: 5.0, r: 3.0, c: [0.1, 0.34, 0.33], haze: 0.05, group: 'sea' },
  { x: 0, z: WALL - 0.4, y0: 7.4, y1: 10.2, r: 1.8, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
];
