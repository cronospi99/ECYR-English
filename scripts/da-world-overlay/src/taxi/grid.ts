/**
 * Taxi Rush — the street grid and the lie of the land.
 *
 * The grid: an avenue every 22 m (x), a street every 20 m (z), nine-metre
 * roads (two wide lanes) and pavements a little over two metres deep. The
 * north and east edges of the city (MIN_Z and MAX_X) are where the coast was
 * built, so the grid is anchored there; it grows west and south (the highway
 * follows the south edge).
 *
 * The land: San Francisco style hills. Every junction has a height; junctions
 * are flat, the road between two junctions is a straight ramp, and a block is
 * the bilinear patch between its four corners. So a car on an avenue never
 * leans sideways, the crossings are level (and launch the cab when it comes
 * over the top of a steep street), and the coast, the highway and the edges of
 * the city stay at sea level.
 */

/** Road width (m): two lanes of four and a half metres. */
export const ROAD_W = 9;
/** Pavement width that is drawn (lots start behind it). */
export const SW = 2.2;
/** Pavement width a car may drive on (whole tiles, inside the drawn pavement). */
export const SW_DRIVE = 2;
export const PITCH_X = 22, PITCH_Z = 20;
/** Where avenue 0 / street 0 start, chosen so that the coast's edges (x = 225, z = -95) stay put. */
const OX = 4, OZ = 17;
/** Margin between the outermost avenue / street and the city's edge. */
const EDGE_X = 14, EDGE_Z = 12;

export const K_MIN = -9, K_MAX = 9; // avenues (x)
export const J_MIN = -5, J_MAX = 14; // streets (z)
export const VX = (k: number): number => OX + PITCH_X * k;
export const HZ = (j: number): number => OZ + PITCH_Z * j;
export const MIN_X = VX(K_MIN) - EDGE_X;
export const MAX_X = VX(K_MAX) + ROAD_W + EDGE_X;
export const MIN_Z = HZ(J_MIN) - EDGE_Z;
/** ECYR rebuild: a six-lane highway along the south edge of the city. */
export const HWY_Z0 = HZ(J_MAX) + ROAD_W + EDGE_X;

/** The tram's loop: avenues TRAM_K[0] (west) and TRAM_K[1] (east), streets TRAM_J[0] (north) and TRAM_J[1] (south). */
export const TRAM_K = [-7, 6] as const, TRAM_J = [-1, 12] as const;

export const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** Tile column on an avenue's carriageway? */
export const avenueColumn = (tx: number): boolean => mod(tx - OX, PITCH_X) < ROAD_W;
/** Tile on the road grid? */
export const gridRoad = (tx: number, tz: number): boolean => mod(tx - OX, PITCH_X) < ROAD_W || mod(tz - OZ, PITCH_Z) < ROAD_W;
/** Tile on a drivable pavement? */
export const gridSidewalk = (tx: number, tz: number): boolean => {
  if (gridRoad(tx, tz)) return false;
  const ax = mod(tx - OX, PITCH_X), az = mod(tz - OZ, PITCH_Z);
  return ax < ROAD_W + SW_DRIVE || ax >= PITCH_X - SW_DRIVE || az < ROAD_W + SW_DRIVE || az >= PITCH_Z - SW_DRIVE;
};
/** Nearest avenue / street index to a point. */
export const avenueOf = (x: number): number => Math.round((x - ROAD_W / 2 - OX) / PITCH_X);
export const streetOf = (z: number): number => Math.round((z - ROAD_W / 2 - OZ) / PITCH_Z);

/* ------------------------------------------------------------------ *
 * Hills                                                                *
 * ------------------------------------------------------------------ */

const NK = K_MAX - K_MIN + 1, NJ = J_MAX - J_MIN + 1;
/** Height of every junction (m). */
const NODE_H = new Float32Array(NK * NJ);

/** Steepest street allowed (rise over run): San Francisco's steepest blocks are about 0.31. */
const MAX_GRADE = 0.29;

/** The hills: centre (avenue k, street j), height (m) and spread (in blocks). */
const HILLS: { k: number; j: number; h: number; s: number; name: string }[] = [
  { k: -2, j: 1.5, h: 17, s: 1.5, name: 'Old Town Hill' },
  { k: 1, j: -2, h: 13, s: 1.2, name: 'Downtown Heights' },
  { k: 5.5, j: -0.5, h: 14, s: 1.25, name: 'Parkside Hill' },
  { k: 0.5, j: 7.3, h: 14, s: 1.35, name: 'Twin Hills' },
  { k: -6.5, j: 3.5, h: 16, s: 1.6, name: 'Western Heights' },
  { k: -5, j: 11.5, h: 12, s: 1.4, name: 'Mission Ridge' },
  { k: 4.5, j: 11.5, h: 13, s: 1.3, name: 'Bayview Hill' },
];

function flatNode(k: number, j: number): boolean {
  // the edges (coast, highway, west fringe) and the big landmark blocks stay at sea level
  if (k <= K_MIN || k >= K_MAX || j <= J_MIN || j >= J_MAX) return true;
  if (k >= 7 && j <= -3) return true; // the bend of Ocean Drive and Palm Fountain Plaza
  if (k >= 1 && k <= 4 && j >= 4 && j <= 5) return true;
  return false;
}

(function plan() {
  for (let k = K_MIN; k <= K_MAX; k++) for (let j = J_MIN; j <= J_MAX; j++) {
    let h = 0;
    if (!flatNode(k, j)) for (const H of HILLS) h += H.h * Math.exp(-((k - H.k) ** 2 + (j - H.j) ** 2) / (2 * H.s * H.s));
    NODE_H[(k - K_MIN) * NJ + (j - J_MIN)] = h;
  }
  // relax until no street is steeper than MAX_GRADE (only ever lowers the high side)
  const at = (k: number, j: number) => (k - K_MIN) * NJ + (j - J_MIN);
  for (let it = 0; it < 60; it++) {
    let changed = false;
    for (let k = K_MIN; k <= K_MAX; k++) for (let j = J_MIN; j <= J_MAX; j++) {
      const i = at(k, j);
      for (const [dk, dj, run] of [[1, 0, PITCH_X - ROAD_W], [-1, 0, PITCH_X - ROAD_W], [0, 1, PITCH_Z - ROAD_W], [0, -1, PITCH_Z - ROAD_W]] as const) {
        const k2 = k + dk, j2 = j + dj;
        if (k2 < K_MIN || k2 > K_MAX || j2 < J_MIN || j2 > J_MAX) continue;
        const lim = NODE_H[at(k2, j2)] + run * MAX_GRADE;
        if (NODE_H[i] > lim + 1e-4) { NODE_H[i] = lim; changed = true; }
      }
    }
    if (!changed) break;
  }
})();

/** Height of junction (k, j); 0 off the grid. */
export function nodeHeight(k: number, j: number): number {
  if (k < K_MIN || k > K_MAX || j < J_MIN || j > J_MAX) return 0;
  return NODE_H[(k - K_MIN) * NJ + (j - J_MIN)];
}

/** Continuous grid coordinate along one axis: whole numbers across a carriageway, a straight ramp between. */
function gridCoord(p: number, origin: number, pitch: number, lo: number, hi: number): number {
  const t = (p - origin) / pitch;
  let i = Math.floor(t);
  const off = p - (origin + i * pitch);
  let f = off <= ROAD_W ? 0 : (off - ROAD_W) / (pitch - ROAD_W);
  if (i < lo) { i = lo; f = 0; }
  if (i >= hi) { i = hi; f = 0; }
  return i + f;
}

/** Height of the land at (x, z) (m): the hills, 0 at the coast and on the highway. */
export function hillAt(x: number, z: number): number {
  if (x <= MIN_X || x >= MAX_X || z <= MIN_Z || z >= HWY_Z0) return 0;
  const u = gridCoord(x, OX, PITCH_X, K_MIN, K_MAX), v = gridCoord(z, OZ, PITCH_Z, J_MIN, J_MAX);
  const k = Math.floor(u), j = Math.floor(v), fu = u - k, fv = v - j;
  const h00 = nodeHeight(k, j), h10 = nodeHeight(k + 1, j), h01 = nodeHeight(k, j + 1), h11 = nodeHeight(k + 1, j + 1);
  if (h00 === 0 && h10 === 0 && h01 === 0 && h11 === 0) return 0;
  return (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv;
}

/** Highest and lowest land under a rectangle (corners and middle). */
export function hillSpan(x0: number, x1: number, z0: number, z1: number): { lo: number; hi: number } {
  let lo = Infinity, hi = -Infinity;
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, (z0 + z1) / 2]]) {
    const h = hillAt(x, z);
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  return { lo, hi };
}

/** How steep the land is at a block (for the street surface: steep streets are concrete). */
export function gradeAt(x: number, z: number): number {
  const e = 0.6;
  return Math.hypot(hillAt(x + e, z) - hillAt(x - e, z), hillAt(x, z + e) - hillAt(x, z - e)) / (2 * e);
}
