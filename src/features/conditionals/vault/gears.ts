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
/** The sector has two teeth. Each takes hold of a rack `HOLD` pitches before the closest point and lets go as far after it:
 *  any sooner and it would strike a rack that stands still. From that comes the run of every bolt. */
export const SECTOR_TEETH = 2, HOLD = 2.2, TRAVEL = (SECTOR_TEETH - 1 + 2 * HOLD) * PITCH, ARC = TRAVEL / radius(Z.sector);
/** Turns of the wheel for one of the sector. */
export const RATIO = (Z.lay * Z.main) / (Z.hand * Z.back);
/** Lay shafts: direction from the centre and distance. */
export const LAY = [-2.478, -0.663], REACH = radius(Z.hand) + radius(Z.lay);
/** Sector angle before anything moves: a little play before the first rack. */
export const START = -0.2, END = (3 * Math.PI) / 2 + ARC + 0.14;
/** Which way each bolt points, in the order the sector finds them: right, top, left, bottom. */
export const BOLT_ANGLE = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** Angle of gear B (zb teeth) in mesh with A; `dir` points from A to B. */
const mesh = (a: number, za: number, zb: number, dir: number) => dir + Math.PI + (TAU / zb) * (0.5 - (a - dir) / (TAU / za));
export const wheelOf = (sector: number) => (sector - START) * RATIO;
export const sectorOf = (wheel: number) => START + wheel / RATIO;
export const layOf = (wheel: number, k: number) => mesh(wheel, Z.hand, Z.lay, LAY[k]);
/** How far the back gear is turned on its shaft so that it also meshes with the main one. */
export const LAY_KEY = [0, 1].map((k) => mesh(START + Math.PI / 2, Z.main, Z.back, LAY[k]) - layOf(0, k));
/** Rotation of the main gear and its sector (tooth j of the sector is at -(HOLD + j) pitches in the piece). */
export const mainOf = (wheel: number) => sectorOf(wheel) + Math.PI / 2;
/** Metres that rack i has been pulled in. */
export const pulled = (wheel: number, i: number) => radius(Z.sector) * clamp(sectorOf(wheel) - (i * Math.PI) / 2, 0, ARC);

/** Shape of a tooth: half widths at root and tip (of a pitch), and how deep the gap is (modules). Narrow enough never to rub. */
export const ROOT = 0.31, TOP = 0.11, DEEP = 1.25;
/** First tooth of the sector, as an angle of the piece. */
export const FIRST = (-HOLD * TAU) / Z.sector;
/** Outline of the rack every bolt carries, along +X, teeth towards the centre. Short at the near end: pulled in, it stays clear of its neighbour. */
export function rack(back: number): [number, number][] {
  const r = radius(Z.sector), p: [number, number][] = [], low = r + DEEP * MODULE, near = (HOLD - 0.5) * PITCH;
  p.push([near - 0.42 * PITCH, back], [near - 0.42 * PITCH, low]);
  for (let k = 0; k < 6; k++) { const x = near + k * PITCH; p.push([x - ROOT * PITCH, low], [x - TOP * PITCH, r - MODULE], [x + TOP * PITCH, r - MODULE], [x + ROOT * PITCH, low]); }
  p.push([near + 6 * PITCH, low], [near + 6 * PITCH, back]);
  return p;
}
/** Outline of a gear or of an arc of one: trapezoid teeth with a little backlash. */
export function teeth(z: number, from = 0, count: number = z, blank = radius(z) - 1.3 * MODULE): [number, number][] {
  const p: [number, number][] = [], r = radius(z), a = TAU / z, at = (q: number, d: number) => p.push([Math.cos(q) * d, Math.sin(q) * d]);
  if (count < 0) { count = -count; from -= (count - 1) * a; } // the first is the one in front
  for (let k = 0; k < count; k++) { const c = from + k * a; at(c - ROOT * a, r - DEEP * MODULE); at(c - TOP * a, r + MODULE); at(c + TOP * a, r + MODULE); at(c + ROOT * a, r - DEEP * MODULE); }
  if (count < z) { const s = from + (count - 0.5) * a, e = from - 0.5 * a + TAU, n = 28; for (let k = 0; k <= n; k++) at(s + ((e - s) * k) / n, blank); }
  return p;
}
