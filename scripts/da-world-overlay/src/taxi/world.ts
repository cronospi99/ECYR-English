/**
 * Taxi Rush — the big city.
 *
 * Taxi Rush has its own city, drawn here from scratch and independent of the
 * walking city of Da World. The map is one regular grid — a street every 19
 * tiles, an avenue every 21, eight-metre roads and two-metre pavements, over
 * San Francisco style hills (grid.ts) — and the
 * ninety-one places of the old city centre live in its middle blocks, with the
 * eight districts around them (downtown, harbour, old town, campus, airport,
 * suburbs, market, parkside) and a six-lane highway along the south edge.
 *
 * Cheap on purpose: roads, pavements and lawns use the three ground materials;
 * buildings, lamps, trees and street furniture share one atlas material (see
 * textures.ts, buildings.ts); lane marks one more. Every static mesh is merged
 * per map cell (city.ts), so the whole map is a few hundred draw calls at
 * most and the camera only pays for what is in front of it.
 *
 * Everything gameplay needs is derived from the same grid: where a car may
 * drive (roads and pavements — this is Crazy Taxi), where the intersections are
 * (the arrow's route), and where the quiz traffic lights stand.
 */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
} from 'three';
import { PALETTE } from '../city/palette';
import { Ramps } from './ramps';
import { TowRamps } from './towtrucks';
import { mulberry32 } from '../core/rng';
import { CENTRE_PLACES, NEW_PLACES, type District } from './places';
import { CELL, Layer, Mesher, mergeByCell, rgb, setLand, tree, lamp } from './city';
import {
  ROAD_W, SW, K_MIN, K_MAX, J_MIN, J_MAX, VX, HZ, MIN_X, MAX_X, MIN_Z, HWY_Z0,
  TRAM_J, TRAM_K, avenueColumn, avenueOf, gradeAt, gridRoad, gridSidewalk, hillAt, hillSpan, mod, nodeHeight, streetOf,
} from './grid';
import { GROUND, emitBuilding, type Kind, type Lot, type Zone } from './buildings';
import { emitIcon, iconFor, planLot, signHeight } from './icons';
import { Sight } from './sight';
import { furnishBlock } from './furniture';
import { GROUND_LAYER as GL, cityDetail, cityMaterial, groundMaterial, lensMaterial } from './textures';
import { ARC, BAND, COAST, CURB as COAST_CURB, Plants, SPOT, WATER_Y, coastDrivable, coastPoint, coastS, coastU, railOpen, seaTime, type CoastPt } from './coast';
import { Halos } from '../world/halos';
import { buildCoast, COAST_PLACES, CORNER_FOUNTAIN } from './coastBuild';
import type { SkySample } from '../city/daynight';
import { look } from './look/sky';
import { portraits } from './look/facades';
import { neonBlade, neonBoard, neonOf } from './look/signs';
import { bladeQuads, paintLights, planBlades, wallLamps, wires, type Blade } from './look/town';
import { Glows } from './look/glows';
import { Color as TColor, Mesh as TMesh, type Object3D } from 'three';

export { CELL, mergeByCell };

/* ------------------------------------------------------------------ *
 * The grid                                                            *
 * ------------------------------------------------------------------ */

/** Pavement kerb height. */
const CURB = GROUND;

export { K_MIN, K_MAX, J_MIN, J_MAX, VX, HZ, MIN_X, MAX_X, MIN_Z, HWY_Z0, ROAD_W, hillAt };
const HWY_SHOULDER = 1.5, HWY_LANE = 3.2, HWY_GAP = 0.6, HWY_MEDIAN = 0.8;
export const HWY_W = HWY_SHOULDER * 2 + HWY_LANE * 6 + HWY_GAP * 2 + HWY_MEDIAN;
export const HWY_MID = HWY_Z0 + HWY_SHOULDER + HWY_LANE * 3 + HWY_GAP + HWY_MEDIAN / 2;
/** Lane centres: three westbound (north half), three eastbound (south half). */
export const HWY_LANES = [0, 1, 2].map((i) => HWY_Z0 + HWY_SHOULDER + HWY_LANE * (i + 0.5))
  .concat([0, 1, 2].map((i) => HWY_MID + HWY_MEDIAN / 2 + HWY_GAP + HWY_LANE * (i + 0.5)));
export const MAX_Z = HWY_Z0 + HWY_W + 12;

/* ECYR v2: the coast. Ocean Drive runs along the north edge of the grid (z < MIN_Z), bends
 * south at the north-east corner and runs down the east edge (x > MAX_X) to the highway. */
/** Ocean Drive from its west end to its south end, in coast space (see coast.ts). */
export const COAST_U0 = MIN_X - 12 - COAST.CX;
export const COAST_U1 = ARC + (MAX_Z - COAST.CZ);
/** The whole drivable map, coast included (the minimap and the collision grid use it). */
export const MAP_MIN_X = MIN_X - 20;
export const MAP_MAX_X = COAST.XE + BAND.shore + 24;
export const MAP_MIN_Z = COAST.ZN - SPOT.pierPlaza.s1 - 14;
export const MAP_MAX_Z = MAX_Z;
/** Where a shift starts: on Ocean Drive, eastbound, the beach and the pier ahead on the left. */
// (turned a little towards the sea, so the first view has the beach and the boardwalk in it)
export const TAXI_START = { x: -6, z: COAST.ZN + BAND.lanes[0] + 0.4, yaw: Math.PI / 2 + 0.3 };

/**
 * The coast on the minimap (called by the minimap painter with its own projection):
 * first the sea, the land, the beach and the boardwalk (`roads` false), then, over the
 * city's blocks, Ocean Drive and the pier (`roads` true).
 */
export function paintCoastMap(c: CanvasRenderingContext2D, X: (x: number) => number, Z: (z: number) => number, k: number, roads: boolean): void {
  const p: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
  const line = (off: number, width: number, colour: string, from = COAST_U0, to = COAST_U1) => {
    c.beginPath();
    for (let u = from; u <= to + 0.01; u += u >= 0 && u <= ARC ? 3 : 20) { coastPoint(Math.min(u, to), off, p); if (u === from) c.moveTo(X(p.x), Z(p.z)); else c.lineTo(X(p.x), Z(p.z)); }
    c.strokeStyle = colour; c.lineWidth = width * k; c.lineJoin = 'round'; c.lineCap = 'butt'; c.stroke();
  };
  if (!roads) {
    c.save();
    c.fillStyle = '#1fa6c9'; c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    // the land: everything inland of the beach
    c.beginPath();
    coastPoint(COAST_U0 - 200, BAND.board, p); c.moveTo(X(p.x), Z(p.z));
    for (let u = COAST_U0 - 200; u <= COAST_U1 + 200; u += u >= 0 && u <= ARC ? 3 : 20) { coastPoint(u, BAND.board, p); c.lineTo(X(p.x), Z(p.z)); }
    c.lineTo(X(MAP_MIN_X - 400), Z(MAP_MAX_Z + 400)); c.closePath();
    c.fillStyle = '#26472e'; c.fill();
    line((BAND.board + BAND.shore) / 2, BAND.shore - BAND.board, '#e8cf8f', COAST_U0 - 200, COAST_U1 + 200);
    line((BAND.side + BAND.board) / 2, BAND.board - BAND.side, '#b98a5a');
    line((BAND.road + BAND.side) / 2, BAND.side - BAND.road, '#c9c6bd');
    c.restore();
    return;
  }
  line(0, BAND.road * 2, '#3b4252');
  line(0, 0.9, '#f2c230');
  const P = SPOT.pier, PP = SPOT.pierPlaza;
  c.fillStyle = '#b98a5a';
  c.fillRect(X(COAST.CX + P.u - P.half), Z(COAST.ZN - P.s1), P.half * 2 * k, (P.s1 - P.s0) * k);
  c.fillRect(X(COAST.CX + PP.u0), Z(COAST.ZN - PP.s1), (PP.u1 - PP.u0) * k, (PP.s1 - PP.s0) * k);
  c.fillStyle = '#e6d3b0';
  for (const Q of [SPOT.plazaA, SPOT.plazaB]) c.fillRect(X(COAST.CX + Q.u0), Z(COAST.ZN - Q.s1), (Q.u1 - Q.u0) * k, (Q.s1 - Q.s0) * k);
  coastPoint(SPOT.lighthouse.u, SPOT.lighthouse.s, p);
  c.fillStyle = '#d9302b'; c.beginPath(); c.arc(X(p.x), Z(p.z), 4 * k, 0, Math.PI * 2); c.fill();
}

/** A block the bend of Ocean Drive cuts through: it becomes Palm Fountain Plaza, no lots. */
export function cornerBlock(x0: number, x1: number, z0: number, z1: number): boolean {
  // (blocks along the straights touch the road edge at s = -10 exactly; only the bend cuts in)
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [(x0 + x1) / 2, z0], [x1, (z0 + z1) / 2]]) if (coastS(x, z) > -9) return true;
  return false;
}


export interface Place {
  id: string;
  name: string;
  type: string;
  emoji: string;
  /** Where the taxi stops for it: the pavement in front of the door. */
  x: number;
  z: number;
  district: District | 'centre';
}

export interface QuizLight {
  id: number;
  /** Centre of the intersection (and the height of the land there). */
  x: number;
  z: number;
  y: number;
  red: boolean;
  timer: number;
  /** Seconds of red forced after a wrong answer. */
  hold: number;
  /** Answered on this red phase (correct). */
  cleared: boolean;
  lampR: Lamp;
  lampG: Lamp;
  badge: Sprite;
}

/** The red or green lenses of one light: setting `emissiveIntensity` rewrites their glow. */
export class Lamp {
  private v = NaN;
  constructor(private readonly layer: Layer, private readonly mesher: Mesher, private readonly ranges: [number, number][], v: number) {
    this.emissiveIntensity = v;
  }
  get emissiveIntensity(): number { return this.v; }
  set emissiveIntensity(v: number) {
    if (v === this.v) return;
    this.v = v;
    const mesh = this.layer.built.get(this.mesher);
    const attr = mesh?.geometry.getAttribute('aLayer');
    if (!mesh || !attr) return; // the city is still being built: the first flush picks the value up
    for (const [a, n] of this.ranges) (attr.array as Float32Array).fill(v, a, a + n);
    attr.needsUpdate = true;
  }
}

export interface Node {
  k: number;
  j: number;
  x: number;
  z: number;
}

/** Footprint of a building, for tests: no destination may stand inside one. */
export interface Footprint { x0: number; x1: number; z0: number; z1: number; placeId?: string }

/* ------------------------------------------------------------------ *
 * Sign atlas: one texture for every place name                         *
 * ------------------------------------------------------------------ */

const SIGN_W = 352, SIGN_H = 66, ATLAS_COLS = 4;

interface Sign { type?: string; name: string; emoji: string; hue: number; x: number; y: number; z: number; rotY: number; w: number }

const AVENUES = ['Oak', 'Maple', 'Cedar', 'Pine', 'Elm', 'Birch', 'Willow', 'Aspen', 'Poplar', 'Spruce', 'Hazel', 'Walnut', 'Cherry', 'Laurel', 'Linden'].map((n) => n + ' Ave');
const STREETS = ['Hill St', 'Mill St', 'Union St', 'Lake St', 'Queen St', 'Main St', 'Oak St', 'River Rd', 'Market St', 'Sunset Blvd', 'Park St', 'Church St', 'Bridge St', 'Garden St', 'King St', 'Harbour Rd'];
const STREET_NAMES = [...AVENUES, ...STREETS];

/** One canvas for every sign in the city: place names, street plates, and a stop and a yield sign. */
function signAtlas(names: Sign[], streets: string[], blades: readonly Blade[] = []): { tex: CanvasTexture; rows: number } {
  const total = names.length + streets.length + 1 + blades.length;
  const rows = Math.max(1, Math.ceil(total / ATLAS_COLS));
  const cv = document.createElement('canvas');
  // the lowest tier draws at one pixel per point: three quarters of the size reads the same
  // there and takes half the memory (this is the biggest picture in the city)
  const k = cityDetail() ? 1 : 0.72;
  cv.width = Math.round(SIGN_W * ATLAS_COLS * k);
  cv.height = Math.round(SIGN_H * rows * k);
  const c = cv.getContext('2d')!;
  c.scale(cv.width / (SIGN_W * ATLAS_COLS), cv.height / (SIGN_H * rows));
  names.forEach((n, i) => {
    const x = (i % ATLAS_COLS) * SIGN_W, y = Math.floor(i / ATLAS_COLS) * SIGN_H;
    if (look.on) { neonBoard(c, x, y, SIGN_W, SIGN_H, n.name, n.emoji, neonOf(n.hue)); return; }
    c.fillStyle = `hsl(${n.hue},70%,22%)`;
    c.fillRect(x, y, SIGN_W, SIGN_H);
    c.strokeStyle = `hsl(${n.hue},85%,62%)`;
    c.lineWidth = 6;
    c.strokeRect(x + 3, y + 3, SIGN_W - 6, SIGN_H - 6);
    c.font = '38px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    c.textBaseline = 'middle';
    c.fillText(n.emoji, x + 12, y + SIGN_H / 2 + 2);
    c.fillStyle = '#fff6dc';
    let size = 28;
    c.font = `800 ${size}px "Trebuchet MS",Arial,sans-serif`;
    while (c.measureText(n.name).width > SIGN_W - 78 && size > 13) { size -= 1; c.font = `800 ${size}px "Trebuchet MS",Arial,sans-serif`; }
    c.fillText(n.name, x + 62, y + SIGN_H / 2 + 1);
  });
  streets.forEach((name, k) => {
    const i = names.length + k, x = (i % ATLAS_COLS) * SIGN_W, y = Math.floor(i / ATLAS_COLS) * SIGN_H;
    c.fillStyle = '#17623a'; c.fillRect(x, y, SIGN_W, SIGN_H);
    c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.strokeRect(x + 4, y + 4, SIGN_W - 8, SIGN_H - 8);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 34px Arial,sans-serif'; c.fillText(name.toUpperCase(), x + SIGN_W / 2, y + SIGN_H / 2 + 2, SIGN_W - 24);
    c.textAlign = 'left';
  });
  {
    const i = names.length + streets.length, x = (i % ATLAS_COLS) * SIGN_W, y = Math.floor(i / ATLAS_COLS) * SIGN_H;
    c.fillStyle = '#444'; c.fillRect(x, y, SIGN_W, SIGN_H);
    // stop: red octagon in the first 66x66 square
    c.beginPath();
    STOP_POLY.forEach(([nx, ny], q) => { const px = x + (nx + 0.5) * SIGN_H, py = y + (0.5 - ny) * SIGN_H; if (q) c.lineTo(px, py); else c.moveTo(px, py); });
    c.closePath(); c.fillStyle = '#c8281e'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 17px Arial,sans-serif'; c.fillText('STOP', x + SIGN_H / 2, y + SIGN_H / 2 + 1);
    // yield: white triangle with a red border, pointing down
    c.beginPath();
    YIELD_POLY.forEach(([nx, ny], q) => { const px = x + SIGN_H + (nx + 0.5) * SIGN_H, py = y + (0.5 - ny) * SIGN_H; if (q) c.lineTo(px, py); else c.moveTo(px, py); });
    c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#c8281e'; c.lineWidth = 7; c.lineJoin = 'round'; c.stroke();
    c.textAlign = 'left';
  }
  blades.forEach((b, k) => { const i = names.length + streets.length + 1 + k; neonBlade(c, (i % ATLAS_COLS) * SIGN_W, Math.floor(i / ATLAS_COLS) * SIGN_H, SIGN_W, SIGN_H, b.word, neonOf(b.hue)); });
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, rows };
}

/** Octagon and triangle, in a unit square centred on the origin (also the texture layout). */
const STOP_POLY: [number, number][] = Array.from({ length: 8 }, (_, i) => [0.47 * Math.cos((i + 0.5) * Math.PI / 4), 0.47 * Math.sin((i + 0.5) * Math.PI / 4)]);
const YIELD_POLY: [number, number][] = [[-0.47, 0.4], [0.47, 0.4], [0, -0.42]];

function signQuad(i: number, rows: number, w: number, x: number, y: number, z: number, rotY: number): BufferGeometry {
  const h = w * (SIGN_H / SIGN_W);
  const g = new PlaneGeometry(w, h);
  const uv = g.getAttribute('uv');
  const u0 = (i % ATLAS_COLS) / ATLAS_COLS, u1 = u0 + 1 / ATLAS_COLS;
  const row = Math.floor(i / ATLAS_COLS);
  const v1 = 1 - row / rows, v0 = v1 - 1 / rows;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) ? u1 : u0, uv.getY(k) ? v1 : v0);
  g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

/** A road sign cut to its shape (stop or yield): a triangle fan over the shape's own atlas square. */
function shapeSign(cell: number, rows: number, second: boolean, poly: [number, number][], size: number, x: number, y: number, z: number, rotY: number, back = false): BufferGeometry {
  const col = cell % ATLAS_COLS, row = Math.floor(cell / ATLAS_COLS);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  poly.forEach(([nx, ny]) => {
    pos.push(nx * size, ny * size, 0); nor.push(0, 0, 1);
    // (its back is bare metal: the grey left over in the same cell)
    if (back) uv.push((col + 0.75) / ATLAS_COLS, 1 - (row + 0.5) / rows);
    else uv.push((col + (second ? SIGN_H / SIGN_W : 0) + (nx + 0.5) * (SIGN_H / SIGN_W)) / ATLAS_COLS, 1 - (row + 1) / rows + (ny + 0.5) / rows);
  });
  for (let i = 1; i < poly.length - 1; i++) idx.push(0, i, i + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.rotateY(rotY); g.translate(x, y, z);
  return g;
}

/* ------------------------------------------------------------------ *
 * The world                                                           *
 * ------------------------------------------------------------------ */

const SKY = {
  top: new TColor('#3f9bff'), bottom: new TColor('#bfe4ff'), fog: new TColor('#d3e6f2'), sun: new TColor('#fff0dc'),
  hemiSky: new TColor('#d3e1ea'), hemiGround: new TColor('#b9b0a2'),
};
void TMesh; void WATER_Y; void COAST_CURB;

const DISTRICT_OF = (dx: number, dz: number): District =>
  dz < 0 ? (dx < 0 ? 'campus' : dx > 0 ? 'parkside' : 'downtown')
    : dz > 0 ? (dx < 0 ? 'market' : dx > 0 ? 'airport' : 'suburbs')
      : dx < 0 ? 'oldtown' : 'harbour';

export const DISTRICT_LABEL: Record<District | 'centre', string> = {
  centre: 'City Centre',
  downtown: 'Downtown',
  harbour: 'The Harbour',
  oldtown: 'Old Town',
  campus: 'University Campus',
  airport: 'Airport District',
  suburbs: 'The Suburbs',
  market: 'Market Quarter',
  parkside: 'Parkside',
  coast: 'The Coast',
};

/** Which district a block belongs to (the minimap paints them). */
export function zoneOfBlock(k: number, j: number): District | 'centre' {
  if ((j === J_MIN - 1 || k === K_MAX) && j < J_MAX) return 'coast';
  const dx = k < CENTRE.k0 ? -1 : k > CENTRE.k1 ? 1 : 0, dz = j < CENTRE.j0 ? -1 : j > CENTRE.j1 ? 1 : 0;
  return dx === 0 && dz === 0 ? 'centre' : DISTRICT_OF(dx, dz);
}

/** The height a building on this lot stands at: level with the top of its lot (hills). */
function lotBase(l: { x0: number; x1: number; z0: number; z1: number }): number {
  return hillSpan(l.x0, l.x1, l.z0, l.z1).hi;
}

/**
 * Junctions with a quiz light: about one in twelve, spread over the map and never two
 * side by side (a question every few blocks, not at every corner).
 */
export function quizJunction(n: { k: number; j: number }): boolean {
  return mod(n.k * 5 + n.j * 3, 12) === 0;
}

/** How far in from the kerb people walk (the pavement is SW wide; lamps stand at the kerb). */
const WALK_IN = 1.7;
/** How busy each district's pavements are. */
const WALK_BUSY: Record<string, number> = { centre: 1.8, downtown: 1.6, market: 1.5, oldtown: 1.4, harbour: 1.1, campus: 1.3, coast: 1.2, suburbs: 0.6, airport: 0.7, parkside: 0.9 };

/** Street surfaces beyond the ground material's named three (see city/surfaces.ts). */
const SURF_BRICK = 4, SURF_CONCRETE = 5;

/** The old city centre: five avenues wide, six streets deep, in the middle of the grid. */
const CENTRE = { k0: -1, k1: 3, j0: -1, j1: 4 };
/** Blocks that hold the three big landmarks, along the south edge of the centre. */
const LANDMARK_BLOCKS: [number, number, 'stadium' | 'airport' | 'terminal'][] = [[1, 4, 'stadium'], [2, 4, 'airport'], [3, 4, 'terminal']];

interface Block {
  k: number; j: number;
  bx0: number; bx1: number; bz0: number; bz1: number;
  lx0: number; lx1: number; lz0: number; lz1: number;
  zone: Zone;
  fringe: boolean;
  park: boolean;
  lots: Lot[];
  /** Back-garden strip between the two rows of houses. */
  garden: boolean;
  /** Cut by the bend of Ocean Drive: paved over as a square, no lots. */
  corner: boolean;
}

function rollKind(zone: Zone, r: number): Kind {
  switch (zone) {
    case 'downtown': return r < 0.55 ? 'tower' : 'block';
    case 'harbour': case 'airport': return r < 0.6 ? 'hall' : r < 0.85 ? 'block' : 'house';
    case 'suburbs': return r < 0.85 ? 'house' : 'block';
    case 'oldtown': return r < 0.55 ? 'house' : 'block';
    case 'market': return r < 0.45 ? 'hall' : r < 0.8 ? 'house' : 'block';
    case 'campus': return r < 0.5 ? 'block' : r < 0.75 ? 'tower' : 'house';
    case 'parkside': return r < 0.5 ? 'house' : r < 0.9 ? 'block' : 'hall';
    case 'coast': return r < 0.6 ? 'house' : 'block';
    default: return r < 0.22 ? 'tower' : r < 0.77 ? 'block' : r < 0.9 ? 'house' : 'hall'; // centre
  }
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Level of detail, decided per map cell and per layer, never per object.
 * keep: always (ground, highway) · near: full buildings and trees up to NEAR_R ·
 * far: the same buildings as plain boxes beyond it · detail: furniture, signs,
 * awnings, signals and facade extras up to DETAIL_R.
 */
type ChunkKind = 'keep' | 'near' | 'far' | 'detail' | 'signs';
const LOD_BASE = { detail: 75, near: 120 };

/** What lies ahead on the route to a target (TaxiWorld.ahead). */
export interface RouteAhead { left: number; side: -1 | 0 | 1; metres: number; x: number; z: number; behind: boolean }
export const newRouteAhead = (): RouteAhead => ({ left: 0, side: 0, metres: 99, x: 0, z: 0, behind: false });

export class TaxiWorld {
  readonly group = new Group();
  readonly places: Place[] = [];
  readonly lights: QuizLight[] = [];
  readonly nodes: Node[] = [];
  /** Every building's footprint (for tests and tooling). */
  readonly footprints: Footprint[] = [];
  /** Merged static meshes, kept so far-away ones can be switched off. */
  private chunks: { mesh: Mesh; x: number; z: number; r: number; kind: ChunkKind }[] = [];
  private lodK = 1;
  private lightGroups: { g: Group; x: number; z: number }[] = [];
  /** 1 = a car may be here. */
  private grid: Uint8Array;
  /** The houses and the trees that can come between the camera and the cab. */
  readonly sight = new Sight(MAP_MIN_X, MAP_MIN_Z, MAP_MAX_X - MAP_MIN_X, MAP_MAX_Z - MAP_MIN_Z);
  private gw = MAP_MAX_X - MAP_MIN_X;
  private gh = MAP_MAX_Z - MAP_MIN_Z;
  /** Junctions for the arrow's route: the grid's, plus a row along Ocean Drive and a column down the east coast. */
  private route: Node[] = [];
  /** Blocks the bend cuts through (paved over as a square). */
  private corners: { x0: number; x1: number; z0: number; z1: number }[] = [];
  readonly plants = new Plants();
  private wheel: Mesh | null = null;
  private surfShop: Lot | null = null;
  private lawn: Object3D | null = null;
  /** Jump ramps on the beach. */
  readonly ramps: Ramps;
  /** Flatbed tow trucks with the bed tilted down: ramps in the streets (towtrucks.ts). */
  readonly tows: TowRamps;
  /** ECYR: one loop round every city block, along the middle of its pavement (pedestrians.ts). */
  readonly walks: { x0: number; x1: number; z0: number; z1: number; busy: number }[] = [];

  constructor() {
    this.group.name = 'taxi-world';
    for (let k = K_MIN - 1; k <= K_MAX; k++) for (let j = J_MIN - 1; j <= J_MAX; j++) {
      const x0 = Math.max(VX(k) + ROAD_W, MIN_X), x1 = Math.min(VX(k + 1), MAX_X), z0 = Math.max(HZ(j) + ROAD_W, MIN_Z), z1 = j >= J_MAX ? HWY_Z0 : HZ(j + 1);
      if (cornerBlock(x0, x1, z0, z1)) this.corners.push({ x0, x1, z0, z1 });
    }
    this.grid = new Uint8Array(this.gw * this.gh);
    for (let z = MAP_MIN_Z; z < MAP_MAX_Z; z++) {
      for (let x = MAP_MIN_X; x < MAP_MAX_X; x++) {
        let ok: boolean;
        const cs = coastS(x + 0.5, z + 0.5);
        if (cs > -10) ok = coastDrivable(coastU(x + 0.5, z + 0.5), cs, COAST_U0, COAST_U1);
        else if (x < MIN_X || x >= MAX_X || z < MIN_Z || z >= MAX_Z) ok = false;
        else if (this.corners.some((c) => x >= c.x0 - 0.01 && x < c.x1 && z >= c.z0 - 0.01 && z < c.z1)) ok = Math.hypot(x + 0.5 - CORNER_FOUNTAIN.x, z + 0.5 - CORNER_FOUNTAIN.z) > CORNER_FOUNTAIN.r + 0.7;
        else if (z >= HWY_Z0) {
          // the highway: everything but the median barrier, which avenues cut through
          const onHwy = z < HWY_Z0 + HWY_W;
          const median = Math.abs(z + 0.5 - HWY_MID) < HWY_MEDIAN / 2 + 0.3;
          ok = onHwy && (!median || avenueColumn(x));
        } else if (z >= HZ(J_MAX) + ROAD_W) ok = avenueColumn(x) || gridSidewalk(x, z) && z < HZ(J_MAX) + ROAD_W + 2;
        else ok = gridRoad(x, z) || gridSidewalk(x, z);
        this.grid[(z - MAP_MIN_Z) * this.gw + (x - MAP_MIN_X)] = ok ? 1 : 0;
      }
    }
    for (let k = K_MIN; k <= K_MAX; k++) for (let j = J_MIN; j <= J_MAX; j++) this.nodes.push({ k, j, x: VX(k) + ROAD_W / 2, z: HZ(j) + ROAD_W / 2 });
    // the route grid: one more row (Ocean Drive, j = J_MIN - 1) and column (the east coast,
    // k = K_MAX + 1), each junction put on the drive's centre line where the avenue or street meets it
    const p: CoastPt = { x: 0, z: 0, tx: 1, tz: 0 };
    for (let k = K_MIN; k <= K_MAX + 1; k++) {
      for (let j = J_MIN - 1; j <= J_MAX; j++) {
        if (k <= K_MAX && j >= J_MIN) { this.route.push(this.nodes[(k - K_MIN) * (J_MAX - J_MIN + 1) + (j - J_MIN)]); continue; }
        let u: number;
        if (k <= K_MAX) u = coastU(VX(k) + ROAD_W / 2, COAST.ZN); // where avenue k meets the drive
        else if (j >= J_MIN) u = coastU(COAST.XE, HZ(j) + ROAD_W / 2); // where street j meets it
        else u = ARC / 2; // the corner: the middle of the bend
        if (k === K_MAX && j === J_MIN - 1) { const x = VX(k) + ROAD_W / 2; u = COAST.R * (Math.acos(Math.min(1, (x - COAST.CX) / COAST.R)) * -1 + Math.PI / 2); }
        if (k === K_MAX + 1 && j === J_MIN) { const z = HZ(j) + ROAD_W / 2; u = COAST.R * (Math.asin(Math.max(-1, (z - COAST.CZ) / COAST.R)) + Math.PI / 2); }
        coastPoint(u, 0, p);
        this.route.push({ k, j, x: p.x, z: p.z });
      }
    }
    this.ramps = new Ramps(COAST_U0, COAST_U1, (x, z) => this.drivable(x, z));
    this.tows = new TowRamps((axis, i) => (axis === 'h' ? (TRAM_J as readonly number[]).includes(i) : (TRAM_K as readonly number[]).includes(i)), (x, z) => this.drivable(x, z));
    this.build();
  }

  /** Height of the ground under (x, z): the hills, plus the beach ramps and the tow trucks' beds. */
  groundAt(x: number, z: number): number {
    return hillAt(x, z) + this.ramps.heightAt(x, z) + this.tows.heightAt(x, z);
  }

  /** Height of a jump ramp under (x, z) (0 off the ramps): the cab launches off their lips. */
  rampAt(x: number, z: number): number {
    return this.ramps.heightAt(x, z) + this.tows.heightAt(x, z);
  }

  /** World height of a tow truck's top at (x, z) (-Infinity where none stands). */
  solidTop(x: number, z: number): number {
    return this.tows.solidTop(x, z);
  }

  /** By the sea the edges of the road are curves cut in squares, not the straight fronts of the blocks. */
  curved(x: number, z: number): boolean { return coastS(x, z) > -14; }

  /** Can a car be here? Roads and pavements yes; buildings, parks and the sea no. */
  drivable(x: number, z: number): boolean {
    const tx = Math.floor(x), tz = Math.floor(z);
    if (tx < MAP_MIN_X || tz < MAP_MIN_Z || tx >= MAP_MAX_X || tz >= MAP_MAX_Z) return false;
    return this.grid[(tz - MAP_MIN_Z) * this.gw + (tx - MAP_MIN_X)] === 1;
  }

  nodeAt(k: number, j: number): Node {
    const kk = Math.max(K_MIN, Math.min(K_MAX + 1, k)), jj = Math.max(J_MIN - 1, Math.min(J_MAX, j));
    return this.route[(kk - K_MIN) * (J_MAX - J_MIN + 2) + (jj - J_MIN + 1)];
  }

  nearestNode(x: number, z: number): Node {
    // on or by the coast: the nearest junction of Ocean Drive
    if (coastS(x, z) > -16) {
      let best = this.route[0], bd = Infinity;
      for (const n of this.route) {
        if (n.j !== J_MIN - 1 && n.k !== K_MAX + 1) continue;
        const d = (n.x - x) ** 2 + (n.z - z) ** 2;
        if (d < bd) { bd = d; best = n; }
      }
      return best;
    }
    const k = Math.max(K_MIN, Math.min(K_MAX, avenueOf(x)));
    const j = Math.max(J_MIN, Math.min(J_MAX, streetOf(z)));
    return this.nodeAt(k, j);
  }

  /* ---- the arrow's route (ECYR: a real shortest path over the streets that exist) ---- */

  /** Road links between route junctions: both ends (indices into `route`) and the length. */
  private links: { a: number; b: number; len: number }[] = [];
  private adj: { to: number; w: number }[][] = [];
  /** Shortest distance from every junction to the current target (cached per target). */
  private distTo: Float64Array = new Float64Array(0);
  private distX = NaN;
  private distZ = NaN;
  /** The link the current target stands on, and where along it. */
  private tLink = -1;
  /** Where the target's street passes nearest to it, and how far the target stands off it (the pier). */
  private tPx = 0;
  private tPz = 0;
  private tOff = 0;

  private routeIndex(k: number, j: number): number {
    return (k - K_MIN) * (J_MAX - J_MIN + 2) + (j - J_MIN + 1);
  }

  /** Link every pair of neighbouring junctions that a car can actually drive between. */
  private buildLinks(): void {
    const n = this.route.length;
    this.adj = Array.from({ length: n }, () => []);
    const link = (a: number, b: number, check: boolean) => {
      const A = this.route[a], B = this.route[b];
      const len = Math.hypot(B.x - A.x, B.z - A.z);
      if (check) {
        let ok = 0, all = 0;
        for (let t = 0.5; t < len; t += 1.5) {
          all++;
          if (this.drivable(A.x + (B.x - A.x) * (t / len), A.z + (B.z - A.z) * (t / len))) ok++;
        }
        if (all && ok / all < 0.85) return;
      }
      const w = check ? len : len * 1.06; // the drive curves a little between its junctions
      this.links.push({ a, b, len });
      this.adj[a].push({ to: b, w });
      this.adj[b].push({ to: a, w });
    };
    for (let k = K_MIN; k <= K_MAX + 1; k++) {
      for (let j = J_MIN - 1; j <= J_MAX; j++) {
        const i = this.routeIndex(k, j);
        const coastA = j === J_MIN - 1 || k === K_MAX + 1;
        if (k < K_MAX + 1) {
          const coastB = j === J_MIN - 1;
          link(i, this.routeIndex(k + 1, j), !(coastA && coastB));
        }
        if (j < J_MAX) {
          const coastB = k === K_MAX + 1;
          link(i, this.routeIndex(k, j + 1), !(coastA && coastB));
        }
      }
    }
  }

  /** Closest point on a link to (x, z): squared distance, and the share t along it from `a`. (One object, reused: this runs for every link, every frame.) */
  private onLink(L: { a: number; b: number; len: number }, x: number, z: number): { d2: number; t: number } {
    const A = this.route[L.a], B = this.route[L.b], out = this.onL;
    const ex = B.x - A.x, ez = B.z - A.z, l2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - A.x) * ex + (z - A.z) * ez) / l2));
    const px = A.x + ex * t - x, pz = A.z + ez * t - z;
    out.d2 = px * px + pz * pz; out.t = t;
    return out;
  }
  private readonly onL = { d2: 0, t: 0 };

  private nearestLink(x: number, z: number): { i: number; t: number } {
    const out = this.nearL;
    let bd = Infinity;
    for (let i = 0; i < this.links.length; i++) {
      const r = this.onLink(this.links[i], x, z);
      if (r.d2 < bd) { bd = r.d2; out.i = i; out.t = r.t; }
    }
    return out;
  }
  private readonly nearL = { i: 0, t: 0 };

  /** Dijkstra from the target outwards (a few hundred junctions: instant), once per target. */
  private prepareTarget(tx: number, tz: number): void {
    if (Math.abs(tx - this.distX) < 0.05 && Math.abs(tz - this.distZ) < 0.05) return;
    if (!this.links.length) this.buildLinks();
    this.distX = tx; this.distZ = tz;
    const n = this.route.length;
    const dist = this.distTo.length === n ? this.distTo : (this.distTo = new Float64Array(n));
    dist.fill(Infinity);
    const near = this.nearestLink(tx, tz);
    const L = this.links[near.i];
    this.tLink = near.i;
    {
      const A = this.route[L.a], B = this.route[L.b];
      this.tPx = A.x + (B.x - A.x) * near.t; this.tPz = A.z + (B.z - A.z) * near.t;
      this.tOff = Math.hypot(tx - this.tPx, tz - this.tPz);
    }
    dist[L.a] = L.len * near.t;
    dist[L.b] = L.len * (1 - near.t);
    const done = new Uint8Array(n);
    for (;;) {
      let u = -1, du = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < du) { du = dist[i]; u = i; }
      if (u < 0) break;
      done[u] = 1;
      for (const e of this.adj[u]) if (du + e.w < dist[e.to]) dist[e.to] = du + e.w;
    }
  }

  /**
   * The same route, for whoever drives it: metres left to the target, and the first corner on the
   * way (where it is, how far, which side: -1 left, 1 right, 0 none in the next few streets).
   * Fills `out`; nothing is allocated.
   */
  ahead(x: number, z: number, heading: number, tx: number, tz: number, out: RouteAhead): RouteAhead {
    this.prepareTarget(tx, tz);
    const here = this.nearestLink(x, z), hi = here.i, L = this.links[hi], dist = this.distTo;
    out.side = 0; out.metres = 99; out.behind = false;
    const fx = Math.sin(heading), fz = Math.cos(heading);
    if (hi === this.tLink) { out.left = Math.hypot(tx - x, tz - z); return out; }
    const A = this.route[L.a], B = this.route[L.b];
    const la = Math.hypot(A.x - x, A.z - z) + dist[L.a], lb = Math.hypot(B.x - x, B.z - z) + dist[L.b];
    let e = la <= lb ? L.a : L.b;
    out.left = Math.min(la, lb);
    const E = this.route[e], o = e === L.a ? B : A;
    let dx = E.x - o.x, dz = E.z - o.z, l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    if (dx * fx + dz * fz < 0) { out.behind = true; return out; }
    let gone = Math.max(0, (E.x - x) * dx + (E.z - z) * dz);
    const T = this.links[this.tLink];
    for (let i = 0; i < 5; i++) {
      const N = this.route[e];
      let nx: number, nz: number, to = -1;
      const viaA = e === T.a ? Math.hypot(this.tPx - N.x, this.tPz - N.z) : e === T.b ? Math.hypot(this.tPx - N.x, this.tPz - N.z) : Infinity;
      if (viaA <= dist[e] + 0.5) { nx = this.tPx - N.x; nz = this.tPz - N.z; }
      else {
        let bd = Infinity;
        for (const q of this.adj[e]) { const v = q.w + dist[q.to]; if (v < bd) { bd = v; to = q.to; } }
        if (to < 0) return out;
        nx = this.route[to].x - N.x; nz = this.route[to].z - N.z;
      }
      l = Math.hypot(nx, nz);
      if (l < 1.5) return out;
      nx /= l; nz /= l;
      if (nx * dx + nz * dz < 0.76) { out.side = dx * nz - dz * nx > 0 ? 1 : -1; out.metres = gone; out.x = N.x; out.z = N.z; return out; }
      if (to < 0) return out;
      gone += l; dx = nx; dz = nz; e = to;
    }
    return out;
  }

  /** On the beach (or the pier) and going to town: the railing only opens here and there, so first to the nearest way through it. */
  private offTheSand(x: number, z: number, tx: number, tz: number): { x: number; z: number } | null {
    const s = coastS(x, z);
    if (s < BAND.rail - 0.6) return null;
    const u = coastU(x, z), P = SPOT.pier, onPier = (q: number, w: number): boolean => w > BAND.rail && Math.abs(q - P.u) <= (w > SPOT.pierPlaza.s0 - 1 ? 10 : P.half);
    const tu = coastU(tx, tz), ts = coastS(tx, tz), there = onPier(tu, ts);
    if (onPier(u, s)) { if (there) return null; } else if (ts > BAND.rail + 1.5 && !there) return { x: tx, z: tz }; // (both on the sand)
    let gap: number = P.u;
    if (!onPier(u, s)) {
      let d = 0;
      for (; d < 60; d++) { let found = false; for (const q of [u + d, u - d]) if (railOpen(q - 1.4) && railOpen(q + 1.4)) { const a = coastPoint(q, BAND.rail + 0.1), b = coastPoint(q, BAND.rail + 4); if (this.drivable(a.x, a.z) && this.drivable(b.x, b.z)) { gap = q; found = true; break; } } if (found) break; }
      if (d >= 60) return null;
      // along the sand until it is in front of it
      if (Math.abs(u - gap) > 1.6 ) { const p = coastPoint(gap, BAND.rail + 4.5); if (Math.hypot(p.x - x, p.z - z) > 2.2) return { x: p.x, z: p.z }; }
    }
    const p = coastPoint(gap, BAND.side - 1);
    return { x: p.x, z: p.z };
  }

  /**
   * Where the arrow should point to get from (x,z) to the target: the next junction on the
   * shortest drivable route, turning early (a few metres before the junction) so the arrow
   * tells the driver which way to go in time, and the target itself on its own street.
   */
  waypoint(x: number, z: number, heading: number, tx: number, tz: number): { x: number; z: number } {
    if (Math.hypot(tx - x, tz - z) < 14) return { x: tx, z: tz };
    const out = this.offTheSand(x, z, tx, tz);
    if (out) return out;
    this.prepareTarget(tx, tz);
    const dist = this.distTo;
    const here = this.nearestLink(x, z);
    const L = this.links[here.i];
    // on the target's own street: straight to it, by way of the point nearest it when it stands
    // well off the street (out on the pier)
    const toTarget = (): { x: number; z: number } => this.tOff > 9 && Math.hypot(this.tPx - x, this.tPz - z) > 5 && Math.hypot(tx - x, tz - z) > this.tOff
      ? { x: this.tPx, z: this.tPz } : { x: tx, z: tz };
    if (here.i === this.tLink) return toTarget();
    const fx = Math.sin(heading), fz = Math.cos(heading);
    // through which end of this street? (turning round costs a little extra)
    const cost = (end: number, along: number) => {
      const N = this.route[end];
      const dx = N.x - x, dz = N.z - z, d = Math.hypot(dx, dz) || 1;
      const behind = (dx * fx + dz * fz) / d < -0.2 && d > 4 ? 14 : 0;
      return along + dist[end] + behind;
    };
    const ca = cost(L.a, L.len * here.t), cb = cost(L.b, L.len * (1 - here.t));
    const e = ca <= cb ? L.a : L.b;
    const E = this.route[e];
    if (!isFinite(dist[e])) return { x: tx, z: tz };
    const toE = Math.hypot(E.x - x, E.z - z);
    // close to that junction: show the way out of it
    if (toE < 12) {
      const T = this.links[this.tLink];
      if (e === T.a || e === T.b) {
        const viaTarget = e === T.a ? T.len * (this.onLink(T, tx, tz).t) : T.len * (1 - this.onLink(T, tx, tz).t);
        if (Math.abs(dist[e] - viaTarget) < 0.5) return toTarget();
      }
      let best = -1, bd = Infinity;
      for (const o of this.adj[e]) {
        const v = o.w + dist[o.to];
        if (v < bd) { bd = v; best = o.to; }
      }
      if (best >= 0 && bd <= dist[e] + 0.5) {
        const N = this.route[best];
        // still a few metres out: aim just past the junction, along the new street
        if (toE > 4) {
          const ox = N.x - E.x, oz = N.z - E.z, ol = Math.hypot(ox, oz) || 1;
          return { x: E.x + (ox / ol) * 10, z: E.z + (oz / ol) * 10 };
        }
        return { x: N.x, z: N.z };
      }
    }
    return { x: E.x, z: E.z };
  }

  setVisible(v: boolean): void {
    this.group.visible = v;
    // the walking city's endless lawn would cover the sea: the coast brings its own land
    if (!this.lawn) this.lawn = this.group.parent?.getObjectByName('lawn') ?? null;
    if (this.lawn) this.lawn.visible = !v;
  }

  /**
   * The seaside look (spec §A, Iluminación): a high warm sun from the south-east, a sky-blue
   * and sand hemisphere, a deep blue zenith over a pale horizon, and a light haze that keeps
   * the far end of the boulevard soft. Adjusts the day-night sample before it is applied.
   */
  tintSky(s: SkySample, tier: string): SkySample {
    if (s.night > 0.25) return s;
    const k = 1 - s.night / 0.25;
    s.top.lerp(SKY.top, k); s.bottom.lerp(SKY.bottom, k); s.fog.lerp(SKY.fog, k);
    s.sun.lerp(SKY.sun, k);
    s.sunIntensity += (2.7 - s.sunIntensity) * k;
    s.hemiSky.lerp(SKY.hemiSky, k); s.hemiGround.lerp(SKY.hemiGround, k);
    s.hemiIntensity += (1.05 - s.hemiIntensity) * k;
    s.envIntensity += (0.7 - s.envIntensity) * k;
    s.ambient *= 1 - 0.6 * k;
    s.dirX += (-0.5 - s.dirX) * k; s.dirY += (0.75 - s.dirY) * k; s.dirZ += (0.4 - s.dirZ) * k;
    // linear haze; the camera stops at 175, so the far edge must already be in the haze there
    // (environment.apply stretches fogFar by 1.35)
    const mobile = tier === 'low' || tier === 'medium';
    s.fogNear += ((mobile ? 55 : 70) - s.fogNear) * k;
    s.fogFar += ((mobile ? 150 : 172) / 1.35 - s.fogFar) * k;
    return s;
  }

  /**
   * Switch off whatever is too far to matter (past the fog). Cheap: a few hundred
   * distance checks. Call once per frame with the camera's focus (the taxi).
   */
  /** Governor / tier: scale every LOD distance (1 = full). */
  setLod(k: number): void { this.lodK = k; }

  focus(x: number, z: number, radius = 165): void {
    this.plants.radius = 150 * this.lodK;
    this.plants.update(x, z);
    const half = CELL / 2, k = this.lodK;
    radius = Math.max(110, radius * k);
    const LOD = { detail: LOD_BASE.detail * k, near: LOD_BASE.near * k };
    for (const c of this.chunks) {
      const d = Math.hypot(c.x - x, c.z - z);
      switch (c.kind) {
        case 'keep': c.mesh.visible = d - c.r < radius; break;
        case 'detail': c.mesh.visible = d - half < LOD.detail; break;
        // (big cells: by their edge, so that none shows up later than it used to)
        case 'signs': c.mesh.visible = d - c.r < LOD.detail; break;
        case 'near': c.mesh.visible = d < LOD.near; break;
        default: c.mesh.visible = d >= LOD.near && d < radius + half;
      }
    }
    for (const l of this.lightGroups) l.g.visible = Math.hypot(l.x - x, l.z - z) < LOD.detail + half;
  }

  update(dt: number, elapsed: number): void {
    seaTime.value = elapsed;
    if (this.wheel) { this.wheel.rotation.z -= dt * 0.12; this.wheel.updateMatrix(); }
    for (const L of this.lights) {
      L.timer -= dt;
      if (L.hold > 0) { L.hold -= dt; L.red = true; }
      else if (L.timer <= 0) {
        L.red = !L.red;
        L.cleared = false;
        L.timer = L.red ? 9 : 7;
      }
      L.lampR.emissiveIntensity = L.red ? 3.2 : 0.05;
      L.lampG.emissiveIntensity = L.red ? 0.05 : 2.6;
      L.badge.visible = L.red && !L.cleared;
      if (L.badge.visible) L.badge.position.y = L.y + 6.6 + Math.sin(elapsed * 3 + L.id) * 0.25;
    }
  }

  /* ---------------------------------------------------------------- */

  private track(layer: Layer, kind: ChunkKind): void {
    for (const mesh of layer.flush(this.group)) {
      // what is never swapped goes by where it really is (its cells may be big ones); the levels of
      // detail of a cell have to agree with each other, so they all go by the cell's middle
      const s = mesh.geometry.boundingSphere!, c = layer.centre.get(mesh)!;
      this.chunks.push({ mesh, x: kind === 'keep' ? s.center.x : c[0], z: kind === 'keep' ? s.center.z : c[1], r: s.radius, kind });
    }
  }

  private addChunk(mesh: Mesh, kind: ChunkKind): void {
    const s = mesh.geometry.boundingSphere!;
    this.chunks.push({ mesh, x: s.center.x, z: s.center.z, r: s.radius, kind });
  }

  private build(): void {
    setLand(hillAt);
    Mesher.lamps = [];
    if (look.on) portraits.begin(MAP_MIN_X, MAP_MAX_X, MAP_MIN_Z, MAP_MAX_Z);
    try { this.buildAll(); } finally { setLand(null); }
    if (!look.on) this.halos = new Halos(Mesher.lamps);
    if (look.on) { // the light of every lamp and sign, on the ground and in the wet street's mirror
      this.glows = new Glows(paintLights(Mesher.lamps, this.signs, this.blades));
      portraits.finish();
      this.group.add(this.glows.mesh, wires(this.lived));
    }
    Mesher.lamps = [];
    if (this.halos) this.group.add(this.halos.points);
  }

  private halos: Halos | null = null;
  private glows: Glows | null = null;
  private signs: Sign[] = [];
  private blades: Blade[] = [];
  private neon: MeshStandardMaterial | null = null;
  private readonly lived: Block[] = [];
  /** 0 day .. 1 night: the glow round the lamps. */
  setNight(night: number): void {
    this.halos?.setNight(night); this.glows?.update();
    if (this.neon) this.neon.emissiveIntensity = 0.35 + 0.95 * night;
  }

  private buildAll(): void {
    const rand = mulberry32(2026);
    this.group.add(this.ramps.mesh);
    this.group.add(this.tows.mesh);
    const ground = new Layer(groundMaterial(), false, true, CELL * 2);
    // the same atlas material in four layers: LOD switches whole layers of a cell on and off
    const near = new Layer(cityMaterial(), true);
    const far = new Layer(cityMaterial(), false);
    const detail = new Layer(cityMaterial(), false);
    const keep = new Layer(cityMaterial(), true);
    const ASPH = rgb(PALETTE.asphalt), PAVE = rgb(PALETTE.sidewalk), PARK = rgb(PALETTE.park);
    const LANE = rgb(PALETTE.laneMark);
    const ZEBRA = rgb(PALETTE.crosswalk);
    const UVN: [number, number, number, number] = [0, 0, 1, 1];
    // the street surface says where you are: brick in the old town, stone setts in the market
    // quarter, concrete slabs by the docks and the airport, grooved concrete on the steep hill
    // streets (as in San Francisco), asphalt everywhere else
    const BRICK = rgb('#b0765c'), CONC = rgb('#8d8b87'), SETTS = rgb('#8e8880'), SLAB = rgb('#918f8b');
    const road = (x0: number, x1: number, z0: number, z1: number): void => {
      if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const zone = zoneOfBlock(avenueOf(cx - ROAD_W / 2), streetOf(cz - ROAD_W / 2));
      const steep = gradeAt(cx, cz) > 0.17;
      const [layer, col] = zone === 'oldtown' ? [SURF_BRICK, BRICK] : steep ? [SURF_CONCRETE, CONC]
        : zone === 'market' ? [GL.paving, SETTS] : zone === 'harbour' || zone === 'airport' ? [SURF_CONCRETE, SLAB] : [GL.asphalt, ASPH];
      ground.at(cx, cz, layer).box(x0, x1, -0.09, 0, z0, z1, col);
    };
    const dash = (x: number, z: number, along: 'x' | 'z'): void => {
      const w = along === 'x' ? 1.3 : 0.12, d = along === 'x' ? 0.12 : 1.3;
      ground.at(x, z, GL.paint).top(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.008, UVN, LANE);
    };

    /* ---- roads: avenue and street segments between junctions, and the junctions ---- */
    for (let k = K_MIN; k <= K_MAX; k++) {
      const x0 = VX(k), cx = x0 + ROAD_W / 2;
      const spans: [number, number][] = [[MIN_Z, HZ(J_MIN)], [HZ(J_MAX) + ROAD_W, HWY_Z0]];
      for (let j = J_MIN; j < J_MAX; j++) spans.push([HZ(j) + ROAD_W, HZ(j + 1)]);
      for (const [za, zb] of spans) {
        road(x0, x0 + ROAD_W, za, zb);
        for (let z = za + 1.3; z < zb - 1.3; z += 2.6) dash(cx, z, 'z');
      }
    }
    for (let j = J_MIN; j <= J_MAX; j++) {
      const z0 = HZ(j), cz = z0 + ROAD_W / 2;
      const spans: [number, number][] = [[MIN_X, VX(K_MIN)], [VX(K_MAX) + ROAD_W, MAX_X]];
      for (let k = K_MIN; k < K_MAX; k++) spans.push([VX(k) + ROAD_W, VX(k + 1)]);
      for (const [xa, xb] of spans) {
        road(xa, xb, z0, z0 + ROAD_W);
        for (let x = xa + 1.3; x < xb - 1.3; x += 2.6) dash(x, cz, 'x');
      }
    }
    for (const n of this.nodes) {
      road(n.x - ROAD_W / 2, n.x + ROAD_W / 2, n.z - ROAD_W / 2, n.z + ROAD_W / 2);
      // zebra crossings on all four arms
      const m = ground.at(n.x, n.z, GL.paint);
      const zs = ROAD_W / 2 + 0.9;
      const nz = Math.round((ROAD_W - 0.6) / 1.1);
      for (let i = 0; i < nz; i++) {
        const o = (i - (nz - 1) / 2) * 1.1;
        for (const s of [-zs, zs]) {
          m.top(n.x + o - 0.275, n.x + o + 0.275, n.z + s - 0.7, n.z + s + 0.7, 0.012, UVN, ZEBRA);
          m.top(n.x + s - 0.7, n.x + s + 0.7, n.z + o - 0.275, n.z + o + 0.275, 0.012, UVN, ZEBRA);
        }
      }
    }

    /* ---- plan the blocks ---- */
    const blocks: Block[] = [];
    for (let k = K_MIN - 1; k <= K_MAX; k++) {
      for (let j = J_MIN - 1; j <= J_MAX; j++) {
        const bx0 = Math.max(VX(k) + ROAD_W, MIN_X), bx1 = Math.min(VX(k + 1), MAX_X);
        const bz0 = Math.max(HZ(j) + ROAD_W, MIN_Z), bz1 = j >= J_MAX ? HWY_Z0 : HZ(j + 1);
        // ECYR v2: the north row and the east column face the sea now: seafront shops, not lawn
        const coast = (j === J_MIN - 1 || k === K_MAX) && j < J_MAX;
        const corner = this.corners.some((c) => c.x0 === bx0 && c.z0 === bz0);
        const fringe = !coast && (k < K_MIN || k >= K_MAX || j < J_MIN || j >= J_MAX);
        const dx = k < CENTRE.k0 ? -1 : k > CENTRE.k1 ? 1 : 0, dz = j < CENTRE.j0 ? -1 : j > CENTRE.j1 ? 1 : 0;
        const zone: Zone = coast ? 'coast' : dx === 0 && dz === 0 ? 'centre' : DISTRICT_OF(dx, dz);
        const landmark = LANDMARK_BLOCKS.find(([lk, lj]) => lk === k && lj === j);
        const pr = rand();
        const park = !fringe && !landmark && !coast && pr < (zone === 'parkside' ? 0.45 : zone === 'suburbs' ? 0.18 : zone === 'campus' ? 0.22 : zone === 'centre' ? 0.06 : 0.05);
        blocks.push({
          k, j, bx0, bx1, bz0, bz1, lx0: bx0 + SW, lx1: bx1 - SW, lz0: bz0 + SW, lz1: j >= J_MAX ? bz1 : bz1 - SW,
          zone, fringe, park, corner, lots: [], garden: !fringe && !park && !landmark && !coast && (zone === 'suburbs' || zone === 'parkside'),
        });
      }
    }
    const lotOf = (b: Block, x0: number, x1: number, z0: number, z1: number, face: 'up' | 'down', kind: Kind, big = false, landmark?: Lot['landmark']): Lot => ({
      x0: x0 + 0.04, x1: x1 - 0.04, z0, z1, face, kind, zone: b.zone, big, landmark, shop: false, seed: Math.floor(rand() * 1e9),
    });
    for (const b of blocks) {
      if (b.fringe || b.park || b.corner) continue;
      const landmark = LANDMARK_BLOCKS.find(([lk, lj]) => lk === b.k && lj === b.j);
      if (landmark) { b.lots.push(lotOf(b, b.lx0, b.lx1, b.lz0, b.lz1, 'up', 'hall', true, landmark[2])); continue; }
      if ((b.zone === 'harbour' || b.zone === 'airport') && rand() < 0.3) {
        b.lots.push(lotOf(b, b.lx0 + 0.2, b.lx1 - 0.2, b.lz0, b.lz1, rand() < 0.5 ? 'up' : 'down', 'hall', true));
        continue;
      }
      const rowD = b.garden ? 2.6 : 3.3;
      const rows: { z0: number; z1: number; face: 'up' | 'down' }[] = [
        { z0: b.lz0, z1: b.lz0 + rowD, face: 'up' },
        { z0: b.lz1 - rowD, z1: b.lz1, face: 'down' },
      ];
      for (const row of rows) {
        let x = b.lx0;
        while (x < b.lx1 - 0.5) {
          const kind = rollKind(b.zone, rand());
          const wide = kind === 'tower' ? 4.5 : kind === 'hall' ? (rand() < 0.5 ? 4.5 : 3) : kind === 'block' ? (rand() < 0.5 ? 3 : 2.25) : 2.25;
          let w = Math.min(wide, b.lx1 - x);
          if (b.lx1 - (x + w) < 1.8) w = b.lx1 - x;
          if (w < 1.8) break;
          b.lots.push(lotOf(b, x, x + w, row.z0, row.z1, row.face, kind));
          x += w;
        }
      }
    }

    /* ---- hand the places their buildings ---- */
    const signs: Sign[] = [];
    const stopOf = (l: Lot): { x: number; z: number } => ({ x: (l.x0 + l.x1) / 2, z: l.face === 'up' ? l.z0 - 1.6 : l.z1 + 1.6 });
    const claim = (l: Lot, p: { id: string; name: string; type: string; emoji: string }, district: District | 'centre'): void => {
      l.shop = true;
      l.type = p.type;
      l.icon = iconFor(p.type);
      const s = stopOf(l);
      this.places.push({ id: p.id, name: p.name, type: p.type, emoji: p.emoji, x: s.x, z: s.z, district });
      const front = l.face === 'up' ? l.z0 - 0.05 : l.z1 + 0.05;
      const w = Math.min(4.2, Math.max(2.6, (l.x1 - l.x0) * 1.05));
      signs.push({ type: p.type, name: p.name, emoji: p.emoji, hue: Math.floor(rand() * 360), x: s.x, y: signHeight(l) + lotBase(l), z: front, rotY: l.face === 'up' ? Math.PI : 0, w });
    };
    // centre: landmarks first onto their big lots, the rest spread block by block
    const centreBlocks = blocks.filter((b) => b.zone === 'centre' && !b.fringe && !b.park);
    const normal: typeof CENTRE_PLACES = [];
    for (const p of CENTRE_PLACES) {
      if (p.landmark) {
        const lot = centreBlocks.flatMap((b) => b.lots).find((l) => l.landmark === p.landmark && !l.shop);
        if (lot) { claim(lot, p, 'centre'); continue; }
      }
      normal.push(p);
    }
    const queues = centreBlocks.filter((b) => !b.lots.some((l) => l.landmark)).map((b) => shuffle(b.lots.filter((l) => !l.big), rand));
    let qi = 0, spun = 0;
    for (const p of normal) {
      while (spun < queues.length * 2 && !queues[qi % queues.length].length) { qi++; spun++; }
      const q = queues[qi % queues.length];
      qi++;
      const lot = q.shift();
      if (!lot) throw new Error('taxi city: not enough centre lots for ' + p.id);
      spun = 0;
      claim(lot, p, 'centre');
    }
    // districts: a lot of the right kind where there is one, else the nearest free lot grows into it
    for (const district of new Set(NEW_PLACES.map((p) => p.district))) {
      const free = shuffle(blocks.filter((b) => b.zone === district && !b.fringe && !b.park).flatMap((b) => b.lots).filter((l) => !l.big), rand);
      for (const p of NEW_PLACES.filter((q) => q.district === district)) {
        let i = free.findIndex((l) => l.kind === p.kind);
        if (i < 0) { i = 0; free[0].kind = p.kind; }
        const [lot] = free.splice(i, 1);
        claim(lot, { id: 'tx-' + this.places.length, name: p.name, type: p.type, emoji: p.emoji }, district);
      }
    }

    // the seafront: shops on the lots that face Ocean Drive, landmarks on the beach and the pier
    {
      const front = shuffle(blocks.filter((b) => b.zone === 'coast' && b.j === J_MIN - 1 && !b.corner).flatMap((b) => b.lots).filter((l) => l.face === 'up' && !l.shop && l.x1 - l.x0 >= 2.2 && l.x0 > -60 && l.x1 < 175), rand);
      for (const p of COAST_PLACES) {
        if (p.at) {
          this.places.push({ id: p.id, name: p.name, type: p.type, emoji: p.emoji, x: p.at.x, z: p.at.z, district: 'coast' });
          if (p.sign) signs.push({ name: p.name, emoji: p.emoji, hue: p.sign.hue, x: p.sign.x, y: p.sign.y, z: p.sign.z, rotY: p.sign.rotY, w: p.sign.w });
          continue;
        }
        // nearest free seafront lot to where the place would like to be
        let bi = 0, bd = Infinity;
        front.forEach((l, i) => { const d = Math.abs((l.x0 + l.x1) / 2 - (p.nearX ?? 0)); if (d < bd) { bd = d; bi = i; } });
        const [lot] = front.splice(bi, 1);
        if (!lot) continue;
        lot.kind = p.kind ?? 'house';
        claim(lot, p, 'coast');
        if (p.id === 'surf-shop') this.surfShop = lot;
      }
    }

    /* ---- build the blocks ---- */
    const tail = (l: Lot) => ({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1 });
    for (const b of blocks) {
      if (b.corner) continue; // paved by the coast builder
      const cx = (b.bx0 + b.bx1) / 2, cz = (b.bz0 + b.bz1) / 2;
      // ECYR: the walk round the block that the people on the pavements follow
      if (b.j < J_MAX && b.bx1 - b.bx0 > 8 && b.bz1 - b.bz0 > 8) {
        this.walks.push({ x0: b.bx0 + WALK_IN, x1: b.bx1 - WALK_IN, z0: b.bz0 + WALK_IN, z1: b.bz1 - WALK_IN, busy: WALK_BUSY[b.zone] ?? 1 });
      }
      // pavement slab over the whole block (in tiles, so it bends with the hill), lawn or paving in the middle
      {
        const zone = b.zone;
        const pm = ground.at(cx, cz, zone === 'oldtown' ? SURF_BRICK : GL.paving);
        const col = zone === 'oldtown' ? rgb('#c9a88e') : zone === 'harbour' || zone === 'airport' ? rgb('#b8b6b0') : PAVE;
        const side = (): [number, number, number, number] => UVN;
        pm.wall('+z', b.bx0, b.bx1, b.bz0, b.bz1, 0, CURB, 4, side, col);
        pm.wall('-z', b.bx0, b.bx1, b.bz0, b.bz1, 0, CURB, 4, side, col);
        pm.wall('+x', b.bx0, b.bx1, b.bz0, b.bz1, 0, CURB, 4, side, col);
        pm.wall('-x', b.bx0, b.bx1, b.bz0, b.bz1, 0, CURB, 4, side, col);
        pm.topGrid(b.bx0, b.bx1, b.bz0, b.bz1, CURB, UVN, col, 2.6);
      }
      const green = b.fringe || b.park;
      if (green) {
        ground.at(cx, cz, GL.grass).topGrid(b.lx0, b.lx1, b.lz0, b.lz1, CURB + 0.03, UVN, PARK, 2.6);
        const m = near.at(cx, cz);
        const n = b.park ? 9 : b.fringe ? 4 : 0;
        for (let i = 0; i < n; i++) { const x = b.lx0 + 1 + rand() * Math.max(0.1, b.lx1 - b.lx0 - 2), z = b.lz0 + 1 + rand() * Math.max(0.1, b.lz1 - b.lz0 - 2), s = 0.9 + rand() * 0.6; this.sight.crown(x, z, s); tree(m, x, z, s, rand); }
      }
      if (b.fringe) continue;
      // street lamps along the north and south kerbs
      const lm = near.at(cx, cz);
      for (let x = b.bx0 + 2; x < b.bx1 - 1; x += 7) { lamp(lm, x, b.bz0 + 0.5, -1); lamp(lm, x, b.bz1 - 0.5, 1); this.sight.post(x, b.bz0 + 0.5, 0.1); this.sight.post(x, b.bz1 - 0.5, 0.1); }
      if (b.garden) {
        const gz0 = b.lz0 + 2.6, gz1 = b.lz1 - 2.6;
        ground.at(cx, cz, GL.grass).topGrid(b.lx0, b.lx1, gz0, gz1, CURB + 0.03, UVN, PARK, 2.6);
        for (let x = b.lx0 + 1.2; x < b.lx1 - 0.5; x += 2.6 + rand()) { const s = 0.55 + rand() * 0.25; this.sight.crown(x, (gz0 + gz1) / 2, s); tree(lm, x, (gz0 + gz1) / 2, s, rand); }
      }
      if (look.on && b.lots.length) { this.lived.push(b); wallLamps(lm, b, SW); }
      for (const l of b.lots) {
        const lx = (l.x0 + l.x1) / 2, lz = (l.z0 + l.z1) / 2;
        const built = planLot(l); // pushed back behind its yard, for forecourts and playgrounds
        this.sight.house(built.x0, built.x1, built.z0, built.z1);
        // on a hill the building sits level at the top of its lot; its walls reach down the slope
        const base = lotBase(l);
        const nm = near.at(lx, lz), fm = far.at(lx, lz), dm = detail.at(lx, lz);
        nm.pinAt(base, GROUND + 0.01); fm.pinAt(base, GROUND + 0.01); dm.pinAt(base, GROUND + 0.01);
        const top = emitBuilding(nm, built);
        emitBuilding(fm, built, true);
        emitIcon(dm, l, top, l.seed);
        nm.unpin(); fm.unpin(); dm.unpin();
        this.footprints.push(tail(l));
      }
      const stops = this.places.filter((p) => p.x >= b.bx0 && p.x <= b.bx1 && p.z >= b.bz0 && p.z <= b.bz1);
      furnishBlock(detail.at(cx, cz), b, stops, rand);
    }
    // tag the footprints that belong to a place, for the tests
    for (const p of this.places) {
      const f = this.footprints.find((q) => p.x >= q.x0 - 0.01 && p.x <= q.x1 + 0.01 && (Math.abs(p.z - (q.z0 - 1.6)) < 0.01 || Math.abs(p.z - (q.z1 + 1.6)) < 0.01));
      if (f) f.placeId = p.id;
    }

    /* ---- signs over every door ---- */
    const blades = look.on ? planBlades(signs) : [];
    const { tex, rows } = signAtlas(signs, STREET_NAMES, blades);
    this.signs = signs; this.blades = blades;
    const signMat = new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new Color('#ffffff'), emissiveIntensity: 0.55, roughness: 0.4, side: DoubleSide });
    if (look.on) this.neon = signMat;
    const sgeos = signs.map((n, i) => signQuad(i, rows, n.w, n.x, n.y, n.z, n.rotY));
    blades.forEach((b, k) => { const i = signs.length + STREET_NAMES.length + 1 + k, u = (i % ATLAS_COLS) / ATLAS_COLS, v = 1 - (Math.floor(i / ATLAS_COLS) + 1) / rows; sgeos.push(...bladeQuads(b, u, u + 1 / ATLAS_COLS, v, v + 1 / rows, SIGN_H / SIGN_W)); });
    // street-name plates at every junction, stop and yield signs where there is no light
    const lit = new Set(this.nodes.filter(quizJunction));
    const stopCell = signs.length + STREET_NAMES.length;
    for (const n of this.nodes) {
      const px = n.x + ROAD_W / 2 + 0.8, pz = n.z + ROAD_W / 2 + 0.8;
      const ph = hillAt(px, pz);
      const dm = detail.at(px, pz);
      dm.pin(px, pz);
      dm.box(px - 0.04, px + 0.04, CURB, CURB + 3.75, pz - 0.04, pz + 0.04, rgb('#6d747b'));
      dm.unpin();
      sgeos.push(signQuad(signs.length + (n.k - K_MIN), rows, 1.5, px, ph + CURB + 3.6, pz, 0));
      this.sight.post(px, pz, lit.has(n) ? 0.1 : 0.44);
      this.sight.post(n.x - ROAD_W / 2 - 0.8, n.z - ROAD_W / 2 - 0.8, lit.has(n) ? 0 : 0.44);
      sgeos.push(signQuad(signs.length + AVENUES.length + (n.j - J_MIN), rows, 1.5, px, ph + CURB + 3.25, pz, Math.PI / 2));
      if (look.on) { // the plates read from behind too, instead of mirrored
        sgeos.push(signQuad(signs.length + (n.k - K_MIN), rows, 1.5, px, ph + CURB + 3.6, pz - 0.02, Math.PI), signQuad(signs.length + AVENUES.length + (n.j - J_MIN), rows, 1.5, px - 0.02, ph + CURB + 3.25, pz, -Math.PI / 2));
      }
      if (lit.has(n)) continue;
      const yieldSign = mod(n.k + n.j, 2) === 1;
      const poly = yieldSign ? YIELD_POLY : STOP_POLY;
      // one facing each approach that has no pole of its own: north-west corner looks north, the plate pole looks south
      const qx = n.x - ROAD_W / 2 - 0.8, qz = n.z - ROAD_W / 2 - 0.8;
      const qh = hillAt(qx, qz);
      const qm = detail.at(qx, qz);
      qm.pin(qx, qz);
      qm.box(qx - 0.04, qx + 0.04, CURB, CURB + 2.5, qz - 0.04, qz + 0.04, rgb('#6d747b'));
      qm.unpin();
      sgeos.push(shapeSign(stopCell, rows, yieldSign, poly, 0.8, qx, qh + CURB + 2.35, qz - 0.06, Math.PI));
      sgeos.push(shapeSign(stopCell, rows, yieldSign, poly, 0.8, px, ph + CURB + 2.35, pz + 0.06, 0));
      // seen from behind they said POTS
      if (look.on) sgeos.push(shapeSign(stopCell, rows, yieldSign, poly, 0.8, qx, qh + CURB + 2.35, qz - 0.045, 0, true), shapeSign(stopCell, rows, yieldSign, poly, 0.8, px, ph + CURB + 2.35, pz + 0.045, Math.PI, true));
    }
    for (const merged of mergeByCell(sgeos, 1600, CELL * 2)) {
      const mesh = new Mesh(merged, signMat);
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.addChunk(mesh, 'signs');
    }
    sgeos.forEach((g) => g.dispose());

    /* ---- the coast: Ocean Drive, the boardwalk, the beach, the pier, the sea ---- */
    const built = buildCoast({
      ground, near, detail, keep, rand, plants: this.plants, group: this.group,
      u0: COAST_U0, u1: COAST_U1, corners: this.corners,
      onGridRoad: (x, z) => x >= MIN_X && x < MAX_X && z >= MIN_Z && z < HWY_Z0 && gridRoad(Math.floor(x), Math.floor(z)),
      surfShop: this.surfShop,
    });
    this.wheel = built.wheel;
    for (const p of this.plants.trunks()) this.sight.post(p.x, p.z, 0.3 * p.scale);
    this.plants.finish();
    this.group.add(this.plants.group);

    this.buildHighway(ground, keep);
    this.buildLights(detail, rand);

    this.track(ground, 'keep'); this.track(keep, 'keep'); this.track(near, 'near'); this.track(far, 'far'); this.track(detail, 'detail');
  }

  /**
   * Highway 1: six lanes, three each way, a concrete median barrier, steel
   * guard rails, overhead gantries with green signs, and lamp posts on the
   * median. The avenues meet it at grade, so a taxi can swing on and off.
   */
  private buildHighway(ground: Layer, city: Layer): void {
    const x0 = MIN_X, x1 = MAX_X;
    const ASPH = rgb(PALETTE.asphalt), LANE = rgb(PALETTE.laneMark), YELLOW = rgb('#f2c230');
    const UVN: [number, number, number, number] = [0, 0, 1, 1];
    const concrete = rgb('#b9b6ad'), steel = rgb('#a7aeb5'), dark = rgb('#2c3036'), lampCol = rgb('#fff6dc');
    const STEP = 40;
    for (let x = x0; x < x1; x += STEP) {
      const xe = Math.min(x + STEP, x1);
      ground.at((x + xe) / 2, HWY_Z0, GL.asphalt).box(x, xe, -0.09, 0, HWY_Z0, HWY_Z0 + HWY_W, ASPH);
    }
    const north = HWY_Z0 + HWY_SHOULDER, south = HWY_Z0 + HWY_W - HWY_SHOULDER;
    const medN = HWY_MID - HWY_MEDIAN / 2 - HWY_GAP, medS = HWY_MID + HWY_MEDIAN / 2 + HWY_GAP;
    const onAvenue = (x: number) => avenueColumn(Math.floor(x));
    // edge lines (solid white outside, solid yellow along the median)
    for (const [z, col] of [[north, LANE], [south, LANE], [medN, YELLOW], [medS, YELLOW]] as const) {
      for (let x = x0; x < x1; x += STEP) {
        const xe = Math.min(x + STEP, x1);
        ground.at((x + xe) / 2, z, GL.paint).top(x, xe, z - 0.08, z + 0.08, 0.012, UVN, col);
      }
    }
    // dashed lane dividers
    for (let i = 1; i < 3; i++) {
      for (const z of [north + HWY_LANE * i, medS + HWY_LANE * i]) {
        for (let x = x0 + 2; x < x1 - 2; x += 9) if (!onAvenue(x)) ground.at(x, z, GL.paint).top(x, x + 3.2, z - 0.07, z + 0.07, 0.012, UVN, LANE);
      }
    }
    // the median barrier (New Jersey profile, approximated in two steps) with gaps at the avenues
    let runStart: number | null = null;
    const flushRun = (a: number, b: number) => {
      if (b - a < 0.5) return;
      for (let x = a; x < b; x += STEP) {
        const xe = Math.min(x + STEP, b), m = city.at((x + xe) / 2, HWY_MID);
        m.box(x, xe, 0, 0.32, HWY_MID - HWY_MEDIAN / 2, HWY_MID + HWY_MEDIAN / 2, concrete);
        m.box(x, xe, 0.32, 0.87, HWY_MID - HWY_MEDIAN * 0.225, HWY_MID + HWY_MEDIAN * 0.225, concrete);
      }
    };
    for (let x = x0; x <= x1; x += 1) {
      const gap = onAvenue(x) || x === x1;
      if (!gap && runStart === null) runStart = x;
      if (gap && runStart !== null) { flushRun(runStart, x); runStart = null; }
    }
    // guard rails: continuous on the south edge, cut for the avenues on the north edge
    const rail = (a: number, b: number, z: number) => {
      if (b - a < 1) return;
      for (let x = a; x < b; x += STEP) {
        const xe = Math.min(x + STEP, b), m = city.at((x + xe) / 2, z);
        m.box(x, xe, 0.46, 0.78, z - 0.04, z + 0.04, steel);
        for (let px = x + 0.5; px < xe; px += 3) { const pz = z + (z > HWY_MID ? 0.12 : -0.12); m.box(px - 0.06, px + 0.06, 0, 0.7, pz - 0.06, pz + 0.06, dark); }
      }
    };
    rail(x0, x1, HWY_Z0 + HWY_W - 0.35);
    runStart = null;
    for (let x = x0; x <= x1; x += 1) {
      const gap = onAvenue(x) || x === x1;
      if (!gap && runStart === null) runStart = x;
      if (gap && runStart !== null) { rail(runStart, x, HWY_Z0 + 0.35); runStart = null; }
    }
    // median lamp posts
    for (let x = x0 + 6; x < x1; x += 21) {
      if (onAvenue(x)) continue;
      const m = city.at(x, HWY_MID);
      m.box(x - 0.08, x + 0.08, 0, 7, HWY_MID - 0.08, HWY_MID + 0.08, steel);
      m.box(x - 0.05, x + 0.05, 6.9, 7.0, HWY_MID - 1.6, HWY_MID + 1.6, steel);
      m.box(x - 0.25, x + 0.25, 6.79, 6.91, HWY_MID - 1.7, HWY_MID - 1.4, lampCol, 'lamp');
      m.box(x - 0.25, x + 0.25, 6.79, 6.91, HWY_MID + 1.4, HWY_MID + 1.7, lampCol, 'lamp');
    }

    // overhead gantries with green signs, both directions
    const gantries: { text: string; sub: string; x: number; z: number; rot: number }[] = [];
    const DEST_W = [['DOWNTOWN', 'Next exit · 1 km'], ['OLD TOWN', 'Exit 9 · keep left'], ['STADIUM', 'Exit 7 · 2 km'], ['AIRPORT', 'Exit 4 · 5 km']];
    const DEST_E = [['HARBOUR', 'Next exit · 1 km'], ['BEACH', 'Exit 12 · 3 km'], ['UNIVERSITY', 'Exit 14 · 2 km'], ['TECH PARK', 'Exit 15 · 4 km']];
    let gi = 0;
    for (let k = K_MIN; k < K_MAX; k += 3) {
      const x = VX(k) + ROAD_W + 9;
      const m = city.at(x, HWY_Z0);
      // two posts and a truss beam across all six lanes
      for (const z of [HWY_Z0 + 0.3, HWY_Z0 + HWY_W - 0.3]) m.box(x - 0.15, x + 0.15, 0, 7.2, z - 0.15, z + 0.15, steel);
      m.box(x - 0.11, x + 0.11, 7.0, 7.22, HWY_Z0, HWY_Z0 + HWY_W, steel);
      m.box(x - 0.11, x + 0.11, 6.2, 6.42, HWY_Z0, HWY_Z0 + HWY_W, steel);
      for (let z = HWY_Z0; z < HWY_Z0 + HWY_W; z += 1.2) m.box(x - 0.04, x + 0.04, 6.28, 7.14, z - 0.04, z + 0.04, steel);
      const [wt, ws] = DEST_W[gi % DEST_W.length], [et, es] = DEST_E[gi % DEST_E.length];
      gantries.push({ text: '◀ ' + wt, sub: ws, x: x + 0.18, z: (HWY_Z0 + medN) / 2, rot: Math.PI / 2 });
      gantries.push({ text: et + ' ▶', sub: es, x: x - 0.18, z: (medS + HWY_Z0 + HWY_W) / 2, rot: -Math.PI / 2 });
      gi++;
    }
    // every panel on one canvas: two columns of 512x200 cells
    const rows = Math.ceil(gantries.length / 2);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 200 * rows;
    const c = cv.getContext('2d')!;
    gantries.forEach((sg, i) => {
      const ox = (i % 2) * 512, oy = Math.floor(i / 2) * 200;
      c.fillStyle = '#0d6b3c'; c.fillRect(ox, oy, 512, 200);
      c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(ox + 10, oy + 10, 492, 180);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 26px "Arial Narrow",Arial,sans-serif'; c.fillText('HIGHWAY 1', ox + 256, oy + 42);
      c.font = '900 64px "Arial Narrow",Arial,sans-serif'; c.fillText(sg.text, ox + 256, oy + 104, 470);
      c.font = '700 28px Arial,sans-serif'; c.fillText(sg.sub, ox + 256, oy + 160, 470);
    });
    const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    const signMat = new MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new Color('#ffffff'), emissiveIntensity: 0.35, roughness: 0.5 });
    const panels: BufferGeometry[] = [];
    gantries.forEach((sg, i) => {
      const g = new PlaneGeometry(7.2, 2.8);
      const uv = g.getAttribute('uv');
      const u0 = (i % 2) * 0.5, v1 = 1 - Math.floor(i / 2) / rows, v0 = v1 - 1 / rows;
      for (let q = 0; q < uv.count; q++) uv.setXY(q, u0 + uv.getX(q) * 0.5, v0 + uv.getY(q) * (v1 - v0));
      g.rotateY(sg.rot); g.translate(sg.x, 6.7, sg.z);
      panels.push(g);
      // the back of the panel: plain steel, not the text mirrored
      const bx = sg.x - Math.sign(sg.rot) * 0.05;
      city.at(sg.x, HWY_Z0).box(bx - 0.03, bx + 0.03, 5.3, 8.1, sg.z - 3.6, sg.z + 3.6, rgb('#5d6b63'));
    });
    for (const merged of mergeByCell(panels, 40)) {
      const mesh = new Mesh(merged, signMat);
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
    panels.forEach((g) => g.dispose());
  }

  /**
   * The quiz lights, modelled properly: a concrete footing, a tapered
   * galvanised pole with a braced mast arm over the road, two double-faced
   * signal heads with yellow-bordered backplates, three lenses each under
   * their visors, and a push-button box for pedestrians. Two poles per
   * junction — one arm over the avenue, one over the street — so the light is
   * in front of the taxi whichever way it comes. The steel goes into the
   * city's shared geometry; only the red and green lenses are per light, so
   * they can change, and the amber ones are shared by all.
   */
  private buildLights(city: Layer, rand: () => number): void {
    const galv = rgb('#8f969d'), black = rgb('#15171a'), concrete = rgb('#a9a69e'), yellow = rgb('#ffd21a');
    const RED = rgb('#ff2a1a'), AMBER = rgb('#ffb21a'), GREEN = rgb('#2bff8a');
    const badgeTex = (() => {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
      const c = cv.getContext('2d')!;
      c.fillStyle = '#ffd21f'; c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2); c.fill();
      c.lineWidth = 8; c.strokeStyle = '#1b1035'; c.stroke();
      c.fillStyle = '#1b1035'; c.font = '900 84px "Trebuchet MS",Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 70);
      const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t;
    })();
    const badgeMat = new SpriteMaterial({ map: badgeTex, depthTest: true });
    // every lens of every light lives in one layer and one material; a light owns only the
    // vertex ranges of its red and green lenses
    const lens = new Layer(lensMaterial(), false, true);
    const Y0 = CURB;
    let id = 0;
    for (const n of this.nodes) {
      // a few junctions only (one in twelve or so), never two side by side
      if (!quizJunction(n)) continue;
      const g = new Group();
      const m: Mesher = city.at(n.x, n.z);
      const lm: Mesher = lens.at(n.x, n.z);
      const rangeR: [number, number][] = [], rangeG: [number, number][] = [];
      const red = rand() < 0.5;
      // pole at a corner; the arm reaches along `d` over the road; lenses face ±`f`
      const poles: { px: number; pz: number; dx: number; dz: number }[] = [
        { px: n.x + ROAD_W / 2 + 0.8, pz: n.z - ROAD_W / 2 - 0.8, dx: -1, dz: 0 },
        { px: n.x - ROAD_W / 2 - 0.8, pz: n.z + ROAD_W / 2 + 0.8, dx: 0, dz: -1 },
      ];
      for (const { px, pz, dx, dz } of poles) {
        m.pin(px, pz); lm.pin(px, pz);
        this.sight.post(px, pz, 0.2);
        const yaw = Math.atan2(dx, dz); // the arm's direction
        const at = (along: number, y: number, side = 0) => [px + dx * along + dz * side, Y0 + y, pz + dz * along - dx * side] as const;
        m.addGeometry(new CylinderGeometry(0.28, 0.34, 0.3, 10).translate(px, Y0 + 0.15, pz), concrete);
        m.addGeometry(new CylinderGeometry(0.1, 0.14, 5.5, 8).translate(px, Y0 + 3.05, pz), galv);
        m.addGeometry(new SphereGeometry(0.115, 8, 5).translate(px, Y0 + 5.8, pz), galv);
        // the mast arm and its brace
        const armL = 6.2;
        const arm = new CylinderGeometry(0.055, 0.09, armL, 8).rotateX(Math.PI / 2).rotateY(yaw);
        m.addGeometry(arm.translate(...at(armL / 2, 5.45)), galv);
        const braceL = Math.hypot(1.7, 0.9);
        const brace = new CylinderGeometry(0.035, 0.035, braceL, 6).rotateX(Math.PI / 2 - Math.atan2(0.9, 1.7)).rotateY(yaw);
        m.addGeometry(brace.translate(...at(0.85, 5.0)), galv);
        // pedestrian push-button box
        m.addGeometry(new BoxGeometry(0.2, 0.3, 0.16).rotateY(yaw).translate(...at(-0.17, 1.35)), black);
        // two signal heads on the arm, double-faced (one side for each direction)
        for (const along of [2.8, 5.3]) {
          const [hx, hy, hz] = at(along, 4.5);
          m.addGeometry(new CylinderGeometry(0.03, 0.03, 0.4, 5).translate(hx, hy + 0.75, hz), galv);
          m.addGeometry(new BoxGeometry(0.4, 1.12, 0.5).rotateY(yaw + Math.PI / 2).translate(hx, hy, hz), black);
          m.addGeometry(new BoxGeometry(0.66, 1.44, 0.03).rotateY(yaw + Math.PI / 2).translate(hx, hy, hz), yellow);
          for (const side of [-1, 1]) {
            for (const [col, dy, ranges] of [[RED, 0.34, rangeR], [AMBER, 0, null], [GREEN, -0.34, rangeG]] as const) {
              // lens: a shallow disc facing out of the head; visor: half a tube over it
              const lensG = new CylinderGeometry(0.125, 0.125, 0.03, 12).rotateX(Math.PI / 2).rotateY(yaw + Math.PI / 2);
              const [lx, ly, lz] = at(along, 4.5 + dy, side * 0.26);
              const start = lm.vertexCount;
              lm.layer = ranges === null ? 0.05 : ranges === rangeR ? (red ? 3.2 : 0.05) : (red ? 0.05 : 2.6);
              lm.addGeometry(lensG.translate(lx, ly, lz), col);
              ranges?.push([start, lm.vertexCount - start]);
              const visor = new CylinderGeometry(0.15, 0.15, 0.22, 8, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(yaw + Math.PI / 2);
              const [vx, vy, vz] = at(along, 4.5 + dy, side * 0.37);
              m.addGeometry(visor.translate(vx, vy, vz), black);
            }
          }
        }
        m.unpin(); lm.unpin();
      }
      const y0 = nodeHeight(n.k, n.j);
      const badge = new Sprite(badgeMat);
      badge.scale.set(2.2, 2.2, 1);
      badge.position.set(n.x, y0 + 7.2, n.z);
      g.add(badge);
      this.group.add(g);
      this.lightGroups.push({ g, x: n.x, z: n.z });
      this.lights.push({
        id: id++, x: n.x, z: n.z, y: y0, red, timer: 2 + rand() * 7, hold: 0, cleared: false, badge,
        lampR: new Lamp(lens, lm, rangeR, red ? 3.2 : 0.05), lampG: new Lamp(lens, lm, rangeG, red ? 0.05 : 2.6),
      });
    }
    for (const mesh of lens.flush(this.group)) this.addChunk(mesh, 'detail');
  }
}
