/* Where the still things of the hotel stand. Everything that moves or that somebody uses is measured in
   ../physics/lift/layout.ts; this file only adds the walls around it. Metres, Y up, camera towards +Z. */
import { FLOOR, ROOM } from '../physics/lift/layout';
import type { RGB } from '../scene/builder';

export const WALL = ROOM.z0;
/** The slab of the upper floor: front edge, and how far the picture goes on to the sides. */
export const SLAB = { front: 4.1, side: 19 } as const;
export const CEILING = 11.55;
/** How far towards the camera the side walls come (at x = ±SLAB.side). */
export const FLANK = 20;
/** Pilasters of the back wall; the lift stands in the wide bay, the exit in the one on its right. */
export const PILLARS = [-16.1, -11.5, -6.9, -2.3, 4.1, 8.7, 13.3, 17.9] as const;
export const EXIT = { x: 6.4, y: FLOOR.deck, z: WALL + 0.1, w: 2.5, h: 3.3 } as const;
export const DRAIN = { x: 7.0, z: 1.5, w: 2.0, d: 1.0 } as const;
/** Where the sea falls in when the bulkhead leaks. */
export const INLET = { x: 6.9, y: 1.55, z: -1.0, reach: 0.9 } as const;
export const COLUMNS = [-14.4, -9.2, 9.9, 15.0] as const;

/** Lit groups of the glow mesh (index into uGain). `deck`, `dial` and `vial` keep the numbers the kit uses. */
export const LIT = { deck: 0, exit: 1, pump: 2, brake: 3, dial: 4, vial: 5, light: 6, lobby: 7 } as const;
export const CIRCUIT: Record<'pump' | 'brake' | 'light', RGB> = { pump: [0.05, 1.45, 0.55], brake: [2.3, 0.24, 0.03], light: [1.5, 0.66, 0.13] };

export interface LampSpot { x: number; z: number; y0: number; y1: number; r: number; c: RGB; haze: number; group: 'lobby' | 'deck' | 'exit' | 'cabin' | 'sea' }
/** Same number and shape as the lamps of the river: the shared shaders read them from the same uniforms. */
export const LAMPS: LampSpot[] = [
  { x: -6.9, z: -2.55, y0: 3.0, y1: 3.9, r: 0.2, c: [6.5, 2.9, 0.75], haze: 0.8, group: 'lobby' },
  { x: 8.7, z: -2.55, y0: 3.0, y1: 3.9, r: 0.2, c: [6.5, 2.9, 0.75], haze: 0.8, group: 'lobby' },
  { x: -11.5, z: -2.55, y0: 3.0, y1: 3.9, r: 0.2, c: [6.5, 2.9, 0.75], haze: 0.8, group: 'lobby' },
  { x: 0, z: 0, y0: 2.2, y1: 2.5, r: 0.45, c: [5.2, 2.6, 0.9], haze: 0.5, group: 'cabin' },
  { x: EXIT.x, z: WALL - 0.6, y0: 6.5, y1: 8.7, r: 0.6, c: [1.9, 1.05, 0.38], haze: 0.6, group: 'exit' },
  { x: -6.9, z: -2.55, y0: 8.7, y1: 9.6, r: 0.2, c: [6.5, 2.9, 0.75], haze: 0.9, group: 'deck' },
  { x: 8.9, z: -2.55, y0: 8.7, y1: 9.6, r: 0.2, c: [6.5, 2.9, 0.75], haze: 0.9, group: 'deck' },
  { x: 0.9, z: WALL - 0.4, y0: 2.0, y1: 9.5, r: 2.0, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
  { x: -9.2, z: WALL - 0.4, y0: 1.5, y1: 4.5, r: 1.6, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
  { x: 11.0, z: WALL - 0.4, y0: 1.5, y1: 4.5, r: 1.6, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
];
/** Place in LAMPS of the one that travels with the cabin. */
export const CABIN_LAMP = 3;
