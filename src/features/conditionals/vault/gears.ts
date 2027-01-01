/* The gear train of the vault as pure numbers: nothing here is for show. The hand wheel turns a pinion; two lay
   shafts, each with two gears, bring the turn back to the centre, slower and stronger, to a sector that has teeth
   on a fifth of its edge. As it goes round it meets four racks one after another and pulls each bolt out.
   Angles in radians, counter-clockwise as seen from the room, teeth centred on angle 0. */
const TAU = Math.PI * 2;
/** Size of a tooth: pitch diameter / number of teeth. */
export const MODULE = 1 / 30;
export const Z = { hand: 14, lay: 28, back: 18, main: 24, sector: 30 } as const;
export const radius = (teeth: number) => (teeth * MODULE) / 2;
export const PITCH = Math.PI * MODULE;
/** Teeth of the sector, and with them the run of every bolt. */
export const SECTOR_TEETH = 6, TRAVEL = SECTOR_TEETH * PITCH, ARC = (SECTOR_TEETH * TAU) / Z.sector;
/** Turns of the wheel for one of the sector. */
export const RATIO = (Z.lay * Z.main) / (Z.hand * Z.back);
/** Lay shafts: direction from the centre and distance. */
export const LAY = [-2.478, -0.663], REACH = radius(Z.hand) + radius(Z.lay);
/** Sector angle before anything moves: a little play before the first rack. */
export const START = -0.2, END = (3 * Math.PI) / 2 + ARC + 0.14;
/** Which way each bolt points, in the order the sector finds them: right, top, left, bottom. */
export const BOLT_ANGLE = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Angle of gear B (teeth zb) in mesh with A, which lies in direction `dir` from... A towards B. */
const mesh = (a: number, za: number, zb: number, dir: number) => dir + Math.PI + (TAU / zb) * (0.5 - (a - dir) / (TAU / za));
export const wheelOf = (sector: number) => (sector - START) * RATIO;
export const sectorOf = (wheel: number) => START + wheel / RATIO;
export const layOf = (wheel: number, k: number) => mesh(wheel, Z.hand, Z.lay, LAY[k]);
/** How far the back gear is turned on its shaft so that it also meshes with the main one. */
export const LAY_KEY = [0, 1].map((k) => mesh(START + Math.PI / 2, Z.main, Z.back, LAY[k]) - layOf(0, k));
/** Rotation of the main gear and its sector (the sector's leading edge is at angle 0 of the piece). */
export const mainOf = (wheel: number) => sectorOf(wheel) + Math.PI / 2;
/** Metres that rack i has been pulled in. */
export const pulled = (wheel: number, i: number) => radius(Z.sector) * clamp(sectorOf(wheel) - (i * Math.PI) / 2, 0, ARC);

/** Outline of a gear or of an arc of one: trapezoid teeth with a little backlash. */
export function teeth(z: number, from = 0, count = z, blank = radius(z) - 1.3 * MODULE): [number, number][] {
  const p: [number, number][] = [], r = radius(z), a = TAU / z, at = (q: number, d: number) => p.push([Math.cos(q) * d, Math.sin(q) * d]);
  for (let k = 0; k < count; k++) { const c = from + k * a; at(c - 0.33 * a, r - 1.2 * MODULE); at(c - 0.14 * a, r + MODULE); at(c + 0.14 * a, r + MODULE); at(c + 0.33 * a, r - 1.2 * MODULE); }
  if (count < z) { const s = from + (count - 0.5) * a, e = from - 0.5 * a + TAU, n = 28; for (let k = 0; k <= n; k++) at(s + ((e - s) * k) / n, blank); }
  return p;
}
