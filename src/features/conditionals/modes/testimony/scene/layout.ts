/* Where everything stands in The Records Room. Metres, Y up. Four booths with their speaking horns in the middle, a wall of
   drawers on each side, the desk in front and a window on the sea over the booths. */
import type { RGB } from '../../../scene/builder';
import type { LampSpot } from '../../../scene-lock/layout';

export type V3 = [number, number, number];
export const WALL = -4.7, CEILING = 10.6, SIDE = 25;
/** The booths: centre of each one, width between posts, sill and top of the opening, where the front is and where people stand. */
export const BOOTH = { xs: [-3.54, -1.18, 1.18, 3.54], w: 1.96, sill: 1.12, top: 3.3, front: -2.9, back: -4.5, floor: 0.34, lampY: 3.92, hornY: 0.74 } as const;
export const PERSON_SIZE = 1.46;
/** Window over the booths: half width, sill, top. */
export const WINDOW = { hw: 3.5, y0: 4.85, y1: 9.9 } as const;
/** The great clock, on the lintel of the booths. */
export const CLOCK = { x: 0, y: 5.42, z: -3.5, r: 0.5 } as const;
/** The two walls of drawers: from x0 to x1, and the same on the left. */
export const BANK = { x0: 5.5, x1: 12.3, y0: 0.5, y1: 10.1, z: -3.35, cols: 8, rows: 18 } as const;
export const CELL = { w: (BANK.x1 - BANK.x0) / BANK.cols, h: (BANK.y1 - BANK.y0) / BANK.rows } as const;
/** Drawers that receive the records, in the order of the file: column from the middle out and row from the floor. */
const HOLDERS: readonly (readonly [side: -1 | 1, col: number, row: number])[] = [[-1, 1, 4], [1, 1, 4], [-1, 3, 5], [1, 3, 5], [-1, 2, 2], [1, 2, 2], [-1, 4, 3], [1, 4, 3], [-1, 0, 6], [1, 0, 6]];
/** The middle of the front of the drawer of a record. */
export function drawerAt(entry: number): V3 { const [s, c, r] = HOLDERS[entry % HOLDERS.length]; return [s * (BANK.x0 + (c + 0.5) * CELL.w), BANK.y0 + (r + 0.5) * CELL.h, BANK.z]; }
/** Bays of two columns in each wall. What is not a plain drawer: open niche, rows of deep drawers, and the drawers left ajar [side, col, row, how far]. */
export const BAY = { rows: [2, 6], niche: { bay: 1, rows: [3, 4] }, files: { bay: 3 }, walk: 4.74 } as const;
export const AJAR: readonly (readonly [side: -1 | 1, col: number, row: number, out: number])[] = [[-1, 1, 2, 0.3], [-1, 4, 5, 0.16], [-1, 0, 3, 0.42], [-1, 5, 2, 0.22], [1, 0, 2, 0.2], [1, 4, 4, 0.34], [1, 1, 5, 0.14], [1, 5, 5, 0.26]];
/** Is there a plain closed drawer in this cell? */
export function isDrawer(side: -1 | 1, col: number, row: number) {
  const bay = col >> 1; if (row < BAY.rows[0] || row > BAY.rows[1] || bay === BAY.files.bay) return false;
  return !(bay === BAY.niche.bay && row >= BAY.niche.rows[0] && row <= BAY.niche.rows[1]) && !AJAR.some(([s, c, r]) => s === side && c === col && r === row);
}
/** The desk: top, and what stands on it. The typewriter is a little to the left and the press to the right. */
export const DESK = { x: 0, y: 0.92, z: 1.55, w: 6.1, d: 1.5, type: 0, press: 2.36, hatch: -2.36 } as const;
/** The press: where the die rests over the foot, how far it comes down and where its wheel is, over the desk. */
export const PRESS = { rest: 0.5, drop: 0.2, wheel: 1.27 } as const;
/** The lamp that swings over the desk. */
export const LAMP = { x: 0, z: 1.5, hang: 7.6, length: 1.0 } as const;
/** Way of the capsule on each side: down the hatch, along the floor behind the desk, up beside the pillar and over to the drawers. */
export function tubePath(side: -1 | 1): V3[] {
  const s = side, x = 4.92;
  return [[DESK.hatch, 1.38, DESK.z - 0.1], [DESK.hatch, 0.75, DESK.z - 0.1], [DESK.hatch + s * 0.12, 0.34, 0.9], [s < 0 ? -3.4 : -1.2, 0.3, 0.35], [s * 4.3, 0.3, 0.2], [s * x, 0.75, 0.15], [s * x, 2.2, 0.15], [s * x, 3.9, 0.1], [s * x, 4.42, -0.3], [s * x, 4.5, -1.6], [s * (x + 0.35), 4.5, BANK.z + 0.62], [s * 7.2, 4.5, BANK.z + 0.55], [s * 12.4, 4.5, BANK.z + 0.55]];
}
/** Where the lamp of each booth hangs: over the glass, before the face. */
export const BOOTH_LAMP = { y: 3.2, z: -3.14 } as const;
/** Lit groups of the glow mesh (index into uGain). 1, 2, 3 and 6 are the four booths; `dial` and `vial` are the kit's. */
export const LIT = { warm: 0, booth: [1, 2, 3, 6], dial: 4, vial: 5, desk: 7 } as const;
const WARM: RGB = [6.2, 2.8, 0.75];
/** As many as in the river: the shared shaders read them from the same uniforms. */
export const LAMPS: LampSpot[] = [
  { x: -4.92, z: BOOTH.front + 0.6, y0: 3.2, y1: 4.1, r: 0.2, c: WARM, haze: 0.9, group: 'city' },
  { x: 4.92, z: BOOTH.front + 0.6, y0: 3.2, y1: 4.1, r: 0.2, c: WARM, haze: 0.9, group: 'city' },
  { x: 0, z: BOOTH.front + 0.5, y0: 3.3, y1: 3.9, r: 0.16, c: [4.8, 2.3, 0.7], haze: 0.45, group: 'city' },
  { x: LAMP.x, z: LAMP.z, y0: 6.4, y1: 6.6, r: 0.26, c: [4.6, 2.3, 0.8], haze: 0.12, group: 'deck' },
  { x: -8.9, z: -1.6, y0: 7.6, y1: 8.3, r: 0.3, c: [4.8, 2.3, 0.75], haze: 0.6, group: 'deck' },
  { x: 8.9, z: -1.6, y0: 7.6, y1: 8.3, r: 0.3, c: [4.8, 2.3, 0.75], haze: 0.6, group: 'deck' },
  { x: -13.4, z: BOOTH.front + 0.6, y0: 3.2, y1: 4.1, r: 0.2, c: WARM, haze: 0.9, group: 'city' },
  { x: 13.4, z: BOOTH.front + 0.6, y0: 3.2, y1: 4.1, r: 0.2, c: WARM, haze: 0.9, group: 'city' },
  { x: 0, z: WALL - 0.3, y0: 5.2, y1: 9.4, r: 2.6, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
  { x: -17, z: WALL - 0.3, y0: 2.4, y1: 9.2, r: 1.8, c: [0.1, 0.3, 0.31], haze: 0.05, group: 'sea' },
];
