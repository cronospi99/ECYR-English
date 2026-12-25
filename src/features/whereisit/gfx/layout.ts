/**
 * "Where Is It?" 3D — geometría pura (sin three.js): cámara fija de 3/4 y el mapeo de las cajas 2D de los
 * datos (fracciones de la escena 16:10, origen arriba-izquierda) a un mundo 3D cuya proyección coincide con ellas.
 *
 * La lógica de acierto sigue siendo la 2D de relations.ts; esto solo decide DÓNDE dibujar cada cosa:
 *  - cada ancla se modela dentro de un "marco" (frame) cuya cara frontal proyecta sobre su caja 2D;
 *  - cada objeto suelto se resuelve a una pose de reposo (suelo, encima de una superficie, dentro de un contenedor,
 *    flotando delante de algo o junto a la pared) cuya proyección cae sobre su caja 2D.
 * Sin dependencias para poder probarlo en Node (scripts/test-where-is-it-3d.mjs).
 */
import { coverage, type Box } from '../relations';

export type Kind = 'room' | 'street' | 'garden';
export interface SceneLike {
  id: string; title: string; anchors: AnchorLike[];
  /** a world written directly in metres (people mode, ../people/scenes.ts) instead of deduced from the 2D boxes */
  world?: () => World;
}
export interface AnchorLike { id: string; word: string; art: string | null; prop?: string; x: number; y: number; w: number; h: number; z: number; surface: boolean; container: boolean }

export const ASPECT = 16 / 10;
export const kindOf = (s: { id: string; title: string }): Kind => {
  const t = `${s.id} ${s.title}`.toLowerCase();
  if (/street|road|city|town|shop|crossing/.test(t)) return 'street';
  if (/park|garden|yard|playground|beach|farm|zoo|camp|outside|forest/.test(t)) return 'garden';
  return 'room';
};

// ------------------------------------------------------------------------------------------- camera

export type V3 = [number, number, number];
export interface Cam { fov: number; pitch: number; h: number; tanV: number; tanH: number; fwd: V3; up: V3 }
const DEG = Math.PI / 180;
const CAMS: Record<Kind, { fov: number; pitch: number; h: number }> = {
  room: { fov: 24, pitch: 24, h: 4 },
  street: { fov: 28, pitch: 26, h: 16 },
  garden: { fov: 30, pitch: 13, h: 7 },
};
export const makeCam = (kind: Kind): Cam => makeCamera(CAMS[kind]);
export function makeCamera(c: { fov: number; pitch: number; h: number }): Cam {
  const p = c.pitch * DEG, tanV = Math.tan((c.fov / 2) * DEG);
  return { ...c, tanV, tanH: tanV * ASPECT, fwd: [0, -Math.sin(p), -Math.cos(p)], up: [0, Math.cos(p), -Math.sin(p)] };
}
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Ray from the camera (at 0,h,0) through a screen point (fractions). */
export function rayDir(c: Cam, sx: number, sy: number): V3 {
  const nx = (2 * sx - 1) * c.tanH, ny = (1 - 2 * sy) * c.tanV;
  return [nx, c.fwd[1] + ny * c.up[1], c.fwd[2] + ny * c.up[2]];
}
/** Where the ray through (sx, sy) meets the horizontal plane Y = y (null if it never does in front of the camera). */
export function hitY(c: Cam, sx: number, sy: number, y: number): V3 | null {
  const d = rayDir(c, sx, sy);
  if (d[1] >= -1e-6) return null;
  const t = (y - c.h) / d[1];
  return t > 0 ? [d[0] * t, c.h + d[1] * t, d[2] * t] : null;
}
/** Where the ray through (sx, sy) meets the vertical plane Z = z. */
export function hitZ(c: Cam, sx: number, sy: number, z: number): V3 {
  const d = rayDir(c, sx, sy);
  const t = z / d[2];
  return [d[0] * t, c.h + d[1] * t, d[2] * t];
}
/** Distance along the view axis. */
export const depthOf = (c: Cam, p: V3) => dot([p[0], p[1] - c.h, p[2]], c.fwd);
export function project(c: Cam, p: V3): { sx: number; sy: number; depth: number } {
  const rel: V3 = [p[0], p[1] - c.h, p[2]];
  const depth = dot(rel, c.fwd);
  return { sx: 0.5 + (0.5 * rel[0]) / (depth * c.tanH), sy: 0.5 - (0.5 * dot(rel, c.up)) / (depth * c.tanV), depth };
}
/** World metres covered by the whole screen height / width at a given view depth. */
export const unitH = (c: Cam, depth: number) => 2 * depth * c.tanV;
export const unitW = (c: Cam, depth: number) => 2 * depth * c.tanH;

// ------------------------------------------------------------------------------------------- anchor types

export type AnchorType =
  | 'window' | 'picture' | 'clock' | 'whiteboard' | 'door' | 'bookshelf' | 'chest' | 'sofa' | 'armchair' | 'table' | 'lamp' | 'tv'
  | 'plant' | 'box' | 'cupboard' | 'fridge' | 'counter' | 'oven' | 'sink' | 'chair' | 'desk' | 'bin' | 'building' | 'busstop'
  | 'streetlight' | 'trafficlight' | 'crosswalk' | 'tree' | 'kiosk' | 'bench' | 'flowerbed' | 'swings' | 'pond' | 'picnic' | 'slide'
  | 'mirror' | 'bathtub' | 'toilet' | 'washer' | 'shower' | 'bed' | 'nightstand' | 'filing' | 'printer' | 'fence' | 'shed' | 'kennel' | 'tent' | 'pool' | 'block';

export function anchorType(a: { word: string; art: string | null; prop?: string }, kind: Kind): AnchorType {
  const w = `${a.word} ${a.prop ?? ''} ${a.art ?? ''}`.toLowerCase();
  const T: [RegExp, AnchorType][] = [
    [/mirror/, 'mirror'], [/bath ?tub/, 'bathtub'], [/toilet/, 'toilet'], [/washing|washer/, 'washer'], [/shower/, 'shower'], [/nightstand|bedside/, 'nightstand'],
    [/filing/, 'filing'], [/printer/, 'printer'], [/fence/, 'fence'], [/\bshed\b/, 'shed'], [/kennel|dog ?house/, 'kennel'], [/\btent\b/, 'tent'], [/pool/, 'pool'],
    [/armchair/, 'armchair'], [/sofa|couch/, 'sofa'], [/chest/, 'chest'], [/bookshel|bookcase/, 'bookshelf'], [/picture|painting|poster|photo/, 'picture'],
    [/window/, 'window'], [/clock/, 'clock'], [/fridge|refrigerator/, 'fridge'], [/cupboard|cabinet|wardrobe/, 'cupboard'], [/counter/, 'counter'],
    [/oven|cooker|stove/, 'oven'], [/sink/, 'sink'], [/picnic/, 'picnic'], [/whiteboard|blackboard|\bboard\b/, 'whiteboard'], [/door/, 'door'],
    [/traffic/, 'trafficlight'], [/street ?light|streetlight|lamp ?post/, 'streetlight'], [/bus ?stop/, 'busstop'], [/crossing|crosswalk/, 'crosswalk'],
    [/tree/, 'tree'], [/kiosk|stall/, 'kiosk'], [/bench/, 'bench'], [/flower/, 'flowerbed'], [/\bbed\b/, 'bed'], [/swing/, 'swings'], [/pond|lake|fountain/, 'pond'],
    [/slide/, 'slide'], [/\btv\b|television/, 'tv'], [/plant/, 'plant'], [/\bbox\b/, 'box'], [/\bbin\b|trash|basket/, 'bin'],
    [/bank|bakery|supermarket|post office|hotel|library|caf|coffee|school|shop|museum|cinema|hospital|restaurant|station|store/, 'building'],
    [/table/, 'table'], [/desk/, 'desk'], [/chair|stool/, 'chair'], [/lamp|light/, kind === 'room' ? 'lamp' : 'streetlight'],
  ];
  for (const [re, t] of T) if (re.test(w)) return t;
  return 'block';
}

interface TypeInfo {
  wall?: boolean; flat?: boolean; hug?: boolean; solid?: boolean;
  /** depth from width/height of the frame (metres) */
  d: (w: number, h: number) => number;
  /** clearance under it as a share of its height (tables, chairs...) */
  clear?: number;
  /** share of the frame footprint that blocks the floor (trunks, poles) */
  foot?: number;
  /** container shelves (share of height, from the base); 'w' = the object floats (water) */
  shelves?: number[]; water?: boolean;
  /** container front fades when something is inside */
  fade?: boolean;
  /** seats: things put "on" it rest at this share of the height (the backrest rises above the 2D box) */
  seat?: number;
  /** where its top surface is, as shares of its depth from the back (a toilet's tank, a bed's mattress) */
  topZ?: [number, number];
}
const R = (k: number, lo: number, hi: number) => (w: number) => Math.max(lo, Math.min(hi, w * k));
export const TYPE: Record<AnchorType, TypeInfo> = {
  window: { wall: true, d: () => 0.08 }, picture: { wall: true, d: () => 0.05 }, clock: { wall: true, d: () => 0.08 },
  whiteboard: { wall: true, d: () => 0.08 }, door: { wall: true, d: () => 0.08 },
  bookshelf: { hug: true, solid: true, d: () => 0.42, shelves: [0.05, 0.37, 0.69] },
  chest: { hug: true, solid: true, d: () => 0.55, shelves: [0.12, 0.42, 0.7], fade: true },
  sofa: { hug: true, solid: true, d: R(0.5, 0.9, 1.1), seat: 0.84, topZ: [0.52, 0.96] },
  armchair: { solid: true, d: R(0.9, 0.8, 1.0), shelves: [0.62], seat: 0.62, topZ: [0.48, 0.96] },
  table: { d: R(0.62, 0.5, 1.4), clear: 0.86 },
  lamp: { solid: true, d: (w) => w, foot: 0.45 },
  tv: { hug: true, solid: true, d: () => 0.5 },
  plant: { solid: true, d: (w) => w * 0.9, foot: 0.7 },
  box: { solid: true, d: (w) => w * 0.85, shelves: [0.12], fade: true },
  cupboard: { hug: true, solid: true, d: () => 0.45, shelves: [0.06, 0.52], fade: true },
  fridge: { hug: true, solid: true, d: () => 0.75, shelves: [0.08, 0.38, 0.66], fade: true },
  counter: { hug: true, solid: true, d: () => 0.65 },
  oven: { hug: true, solid: true, d: () => 0.65 },
  sink: { hug: true, solid: true, d: () => 0.65, shelves: [0.74] },
  chair: { d: R(0.95, 0.45, 0.6), clear: 0.8, seat: 0.84, topZ: [0.14, 0.96] },
  desk: { d: R(0.55, 0.55, 0.8), clear: 0.82 },
  bin: { solid: true, d: (w) => w, shelves: [0.3], fade: true },
  building: { solid: true, d: (w) => Math.max(1.6, w * 0.42), fade: true },
  busstop: { d: () => 1.6, clear: 0.8 },
  streetlight: { solid: true, d: () => 0.5, foot: 0.3 },
  trafficlight: { solid: true, d: () => 0.5, foot: 0.3 },
  crosswalk: { flat: true, d: () => 0 },
  tree: { solid: true, d: (w) => w * 0.8, foot: 0.16 },
  kiosk: { solid: true, d: (w) => w * 0.8, shelves: [0.38], fade: true },
  bench: { d: () => 0.6, clear: 0.7, seat: 0.82, topZ: [0.24, 0.96] },
  flowerbed: { flat: true, d: () => 0, shelves: [0.1] },
  swings: { d: () => 1.6, clear: 0.95 },
  pond: { flat: true, d: () => 0, shelves: [0], water: true },
  picnic: { d: R(0.85, 1.4, 2.0), clear: 0.6 },
  slide: { d: () => 0.9, clear: 0.7 },
  mirror: { wall: true, d: () => 0.05 },
  bathtub: { hug: true, solid: true, d: R(0.5, 0.7, 0.85), shelves: [0.22] },
  toilet: { hug: true, solid: true, d: R(1.2, 0.6, 0.75), topZ: [0, 0.3] },
  washer: { hug: true, solid: true, d: () => 0.6, shelves: [0.2], fade: true },
  shower: { hug: true, d: R(1, 0.8, 1.0), shelves: [0.05] },
  bed: { hug: true, d: R(1.05, 1.5, 2.1), clear: 0.36, seat: 0.7, topZ: [0.12, 1] },
  nightstand: { hug: true, solid: true, d: () => 0.42, shelves: [0.12, 0.52] },
  filing: { hug: true, solid: true, d: () => 0.6, shelves: [0.05, 0.36, 0.67] },
  printer: { hug: true, solid: true, d: () => 0.5 },
  fence: { solid: true, d: () => 0.12 },
  shed: { solid: true, d: (w) => Math.max(1.6, w * 0.8), shelves: [0.03] },
  kennel: { solid: true, d: (w) => Math.max(0.7, w), shelves: [0.06], fade: true },
  tent: { solid: true, d: (w) => w * 0.85, shelves: [0.03] },
  pool: { flat: true, d: () => 0, shelves: [0], water: true },
  block: { solid: true, d: (w) => w * 0.6 },
};

// ------------------------------------------------------------------------------------------- world

export interface Frame {
  id: string; type: AnchorType; mount: 'wall' | 'floor' | 'flat'; box: Box; z2d: number;
  x0: number; x1: number; zf: number; zb: number; y0: number; y1: number;
  /** height where things placed "on" it rest */
  top: number;
  solid: boolean; clear: number; foot: number; surface: boolean; container: boolean; fade: boolean; water: boolean;
  /** absolute Y of each shelf inside (containers) */
  shelves: number[];
  /** z range (absolute) of its top surface when it is not the whole footprint */
  topZ?: [number, number];
  /** real, human-size piece (people mode): seats at sitting height and free of cushions where somebody sits */
  human?: boolean;
  /** its word, when the world was written directly (people mode) */
  word?: string;
}
export interface World {
  kind: Kind; cam: Cam; wallZ: number; backLine: number; frames: Frame[]; nearZ: number;
  /** rugs on the floor (x0, z0, x1, z1, top y): things standing there rest on the pile, not sunk into it */
  rugs?: [number, number, number, number, number][];
  /** rooms: x of the side walls (default: just outside the resting view) */
  side?: number;
}
/** Floor height at (x, z): the top of a rug there, else 0. */
export const floorAt = (w: World, x: number, z: number) => (w.rugs ?? []).reduce((y, [x0, z0, x1, z1, t]) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? Math.max(y, t) : y), 0);

const WALL_TYPES = new Set<AnchorType>(['window', 'picture', 'clock', 'whiteboard', 'door', 'mirror']);

function backLineFor(kind: Kind, anchors: AnchorLike[], types: AnchorType[]): number {
  const bottoms = anchors.map((a, i) => ({ b: a.y + a.h, t: types[i] }));
  if (kind === 'room') {
    const floorish = bottoms.filter((x) => !WALL_TYPES.has(x.t) && x.b >= 0.45).map((x) => x.b);
    return Math.max(0.42, Math.min(0.56, (floorish.length ? Math.min(...floorish) : 0.6) - 0.04));
  }
  if (kind === 'street') {
    const back = anchors.filter((a, i) => a.y + a.h <= 0.46 && !TYPE[types[i]].flat).map((a) => a.y + a.h);
    return back.length ? Math.max(...back) : 0.4;
  }
  const all = bottoms.filter((x) => !TYPE[x.t].flat).map((x) => x.b);
  return Math.max(0.3, Math.min(0.5, (all.length ? Math.min(...all) : 0.5) - 0.06));
}

export function buildWorld(scene: SceneLike): World {
  if (scene.world) return scene.world();
  const kind = kindOf(scene);
  const cam = makeCam(kind);
  const types = scene.anchors.map((a) => anchorType(a, kind));
  const backLine = backLineFor(kind, scene.anchors, types);
  const wallP = hitY(cam, 0.5, backLine, 0);
  const wallZ = wallP ? wallP[2] : -50;
  const nearP = hitY(cam, 0.5, 1, 0);
  const frames = scene.anchors.map((a, i) => frameFor(cam, kind, wallZ, backLine, a, types[i]));
  return { kind, cam, wallZ, backLine, frames, nearZ: nearP ? nearP[2] : -1 };
}

function frameFor(cam: Cam, kind: Kind, wallZ: number, backLine: number, a: AnchorLike, type: AnchorType): Frame {
  const info = TYPE[type];
  const box: Box = { x: a.x, y: a.y, w: a.w, h: a.h, z: a.z, surface: a.surface, container: a.container };
  const bottom = a.y + a.h, cx = a.x + a.w / 2;
  const base = {
    id: a.id, type, box, z2d: a.z, solid: !!info.solid, clear: 0, foot: info.foot ?? 1, surface: a.surface, container: a.container,
    fade: !!info.fade, water: !!info.water, shelves: [] as number[],
  };
  const onWall = kind === 'room' && (WALL_TYPES.has(type) || bottom <= backLine + 0.015);
  if (onWall) {
    const d = info.wall ? info.d(0, 0) : Math.min(0.5, info.d(1, 1));
    const zf = wallZ + d;
    const tl = hitZ(cam, a.x, a.y, zf), br = hitZ(cam, a.x + a.w, bottom, zf);
    const y0 = Math.max(0, br[1]), y1 = Math.max(y0 + 0.1, tl[1]);
    return { ...base, mount: 'wall', x0: tl[0], x1: br[0], zf, zb: wallZ, y0, y1, top: y1, solid: false, shelves: (info.shelves ?? []).map((s) => y0 + s * (y1 - y0)) };
  }
  if (info.flat) {
    const back = hitY(cam, cx, a.y, 0), front = hitY(cam, cx, bottom, 0);
    const zf = front ? front[2] : wallZ + 1, zb = Math.min(zf - 0.2, back ? back[2] : zf - 1);
    const mid = (zf + zb) / 2;
    const l = hitZ(cam, a.x, (a.y + bottom) / 2, mid), r = hitZ(cam, a.x + a.w, (a.y + bottom) / 2, mid);
    const h = type === 'flowerbed' ? Math.max(0.3, (r[0] - l[0]) * 0.22) : type === 'pond' ? 0.12 : type === 'pool' ? 0.3 : 0.012;
    return { ...base, mount: 'flat', x0: l[0], x1: r[0], zf, zb, y0: 0, y1: h, top: type === 'flowerbed' ? h * 0.6 : h, solid: false, shelves: (info.shelves ?? []).map((s) => (type === 'pond' ? 0.02 : type === 'pool' ? 0.2 : s * h + 0.12)) };
  }
  // stands on the floor: the front-bottom edge sits on the 2D box's bottom edge
  const fp = hitY(cam, cx, bottom, 0) ?? [0, 0, wallZ + 1];
  let zf = fp[2];
  const l = hitZ(cam, a.x, bottom, zf), r = hitZ(cam, a.x + a.w, bottom, zf);
  const w = r[0] - l[0];
  let d = info.d(w, 0);
  if (kind === 'room') {
    zf = Math.min(zf, -1);
    const gap = zf - d - wallZ;
    if (gap < 0.04) d = Math.max(0.15, zf - wallZ - 0.04);
    else if (info.hug && gap < 0.3) d = zf - wallZ - 0.04;
  }
  // the 2D box's top edge falls on the middle of the top face (where things placed "on" it rest)
  const top = hitZ(cam, cx, a.y, zf - d / 2)[1];
  const y1 = Math.max(0.15, top);
  const stories = Math.max(1, Math.round(y1 / 2.6));
  const shelves = type === 'building' ? Array.from({ length: stories }, (_, i) => (i * y1) / stories + 0.08) : (info.shelves ?? []).map((s) => s * y1);
  const topZ: [number, number] | undefined = info.topZ ? [zf - d + info.topZ[0] * d, zf - d + info.topZ[1] * d] : undefined;
  return { ...base, mount: 'floor', x0: l[0], x1: r[0], zf, zb: zf - d, y0: 0, y1, top: y1 * (info.seat ?? 1), clear: (info.clear ?? 0) * y1, shelves, topZ };
}

// ------------------------------------------------------------------------------------------- loose objects

export type Support = 'floor' | 'top' | 'in' | 'water' | 'air' | 'under';
export interface Rest {
  x: number; y: number; z: number;
  /** world height of the object (its model is 1 unit tall) */
  s: number;
  support: Support; anchor?: string;
}
/** Model proportions: width and depth for a height of 1. */
export interface Dims { w: number; d: number }
/** Optional hint: the relation the picture must show (the correction). */
export interface Hint { rel: string; anchors: string[] }

const right = (b: Box) => b.x + b.w;
const hFrac = (o: Box, a: Box) => (o.w > 0 ? Math.max(0, Math.min(right(o), right(a)) - Math.max(o.x, a.x)) / o.w : 0);
const vOverlap = (o: Box, a: Box) => Math.min(o.y + o.h, a.y + a.h) - Math.max(o.y, a.y);
const clampN = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));

/**
 * X span of the surface where things placed "on" a frame really rest. Seats with arms (sofa, armchair, bench) only
 * between the arms, on the cushion: a hat "on the armchair" never sinks into an armrest (same sizes as anchors3d.ts).
 */
export function restSpanX(f: Frame): [number, number] {
  const W = f.x1 - f.x0;
  if (f.type === 'sofa' || f.type === 'armchair') { const arm = Math.min(W * 0.14, 0.24); return [f.x0 + arm + 0.02, f.x1 - arm - 0.02]; }
  if (f.type === 'bench') return [f.x0 + 0.21, f.x1 - 0.21];
  if (f.type === 'chair') return [f.x0 + W * 0.08, f.x1 - W * 0.08];
  return [f.x0 + 0.01, f.x1 - 0.01];
}

/** World height the object must have at `p` so it covers ~92 % of its 2D box (and never more than its width). */
function sizeAt(w: World, o: Box, dims: Dims, p: V3): number {
  const depth = Math.max(0.5, depthOf(w.cam, p));
  return Math.min(o.h * unitH(w.cam, depth) * 0.92, (o.w * unitW(w.cam, depth) * 0.98) / Math.max(0.2, dims.w));
}

/**
 * Rest pose for a loose object whose 2D box is `o` (o.z = its depth layer from depthFor). The projection of the
 * returned pose falls on the 2D box whenever the scene lets it rest there; otherwise it floats (support 'air').
 */
export function solve(w: World, o: Box, dims: Dims, hint?: Hint): Rest {
  const { cam } = w;
  const cx = o.x + o.w / 2, by = o.y + o.h;
  const rel = hint?.rel;
  const hinted = (f: Frame) => !!hint && hint.anchors.includes(f.id);
  const fin = (p: V3, support: Support, anchor?: string, maxS = Infinity): Rest => {
    const s = Math.min(maxS, sizeAt(w, o, dims, p));
    return { x: p[0], y: p[1], z: p[2], s, support, anchor };
  };

  // 1) inside a container (same rule the 2D view uses for its "inside" bubble)
  let cont: Frame | null = null;
  for (const f of w.frames) {
    if (!f.container || !f.shelves.length) continue;
    if (coverage(o, f.box) < 0.85) continue;
    if (!cont || f.box.w * f.box.h < cont.box.w * cont.box.h) cont = f;
  }
  if (cont && !(rel && /^(behind|in front of|on|on top of|above|over)$/.test(rel) && !hinted(cont))) return inside(w, o, dims, cont);

  // 2) resting on a surface (same tolerance as check('on'))
  let top: { f: Frame; d: number } | null = null;
  for (const f of w.frames) {
    if (!f.surface) continue;
    const d = f.box.y - by;
    if (d <= 0.05 && d >= -0.06 && cx >= f.box.x && cx <= right(f.box) && hFrac(o, f.box) >= 0.5 && (!top || Math.abs(d) < top.d)) top = { f, d: Math.abs(d) };
  }
  if (top && !(rel && /^(under|beneath|underneath|below|in front of|behind)$/.test(rel))) {
    const f = top.f;
    const Y = f.top;
    let p = hitY(cam, cx, by, Y) ?? hitZ(cam, cx, by, (f.zf + f.zb) / 2);
    const [zb, zf] = f.topZ ?? [f.zb, f.zf];
    const [sx0, sx1] = restSpanX(f);
    // it has to fit on the surface (between a seat's arms, on its cushion), never hang over or sink into an edge
    const fitS = Math.min((Math.max(0.05, sx1 - sx0) * 0.94) / Math.max(0.2, dims.w), f.topZ ? (Math.max(0.05, zf - zb) * 0.94) / Math.max(0.2, dims.d) : Infinity);
    for (let k = 0; k < 2; k++) {
      const s = Math.min(fitS, sizeAt(w, o, dims, p));
      const r = (s * dims.d) / 2, rx = (s * dims.w) / 2;
      const z = clampN(p[2], zb + Math.min(r, (zf - zb) / 2), zf - Math.min(r, (zf - zb) / 2));
      p = [clampN(p[0], sx0 + rx, sx1 - rx), Y, z];
    }
    return fin(p, 'top', f.id, fitS);
  }

  // 3) hinted relations that float: above / over something
  if (rel && /^(above|over)$/.test(rel)) {
    const f = w.frames.find(hinted);
    if (f) return air(w, o, dims, f.mount === 'wall' ? f.zf + 0.3 : (f.zf + f.zb) / 2);
  }

  // 4) on the floor / ground
  let p = hitY(cam, cx, by, 0);
  const minZ = w.kind === 'room' ? w.wallZ : w.wallZ - 60;
  if (!p || p[2] < minZ + 0.05) return air(w, o, dims, (w.kind === 'room' ? w.wallZ : minZ) + 0.25);
  const order = [...w.frames].filter((f) => f.mount !== 'flat').sort((a, b) => b.zf - a.zf);
  let maxS = Infinity, support: Support = 'floor', anchor: string | undefined;
  for (const f of order) {
    const r: number = (sizeAt(w, o, dims, p) * dims.d) / 2;
    const footX0 = f.x0 + ((1 - f.foot) * (f.x1 - f.x0)) / 2, footX1 = f.x1 - ((1 - f.foot) * (f.x1 - f.x0)) / 2;
    const footZf = f.zf - ((1 - f.foot) * (f.zf - f.zb)) / 2, footZb = f.zb + ((1 - f.foot) * (f.zf - f.zb)) / 2;
    const inX = p[0] > footX0 - r * 0.6 && p[0] < footX1 + r * 0.6;
    const behindFront = p[2] < footZf + r;
    if (inX && hinted(f) && f.clear > 0 && !f.solid && /^(under|beneath|underneath)$/.test(rel ?? '')) {
      // the correction "under the table": on the floor between its legs, not a hand above it just in front
      maxS = Math.min(maxS, f.clear * 0.88);
      const rr = Math.min(r, (maxS * dims.d) / 2);
      p = [p[0], 0, clampN(p[2], footZb + rr, Math.max(footZb + rr, footZf - rr * 0.7))];
      support = 'under'; anchor = f.id;
      continue;
    }
    const front = o.z > f.z2d || (hinted(f) && rel === 'in front of');
    const twoD = vOverlap(o, f.box) > 0.01 && hFrac(o, f.box) > 0.05;
    // (a correction beside something else is simply farther back, not hovering over this one)
    const aboveIt = !twoD && (!rel || hinted(f)) && hFrac(o, f.box) >= 0.3 && by <= f.box.y + 0.02 && by >= f.box.y - 0.2 && f.mount === 'floor' && f.solid;
    // drawn in front of it in 2D but its floor spot is hidden behind / inside it → stand (or float) right in front
    if (inX && behindFront && front && f.mount !== 'wall' && (twoD || aboveIt)) {
      if (aboveIt && p[2] < f.zb) return air(w, o, dims, (f.zf + f.zb) / 2);
      const z = Math.min(0, footZf + r + 0.02);
      const q = hitZ(cam, cx, by, z);
      if (q[1] <= Math.max(0.05, sizeAt(w, o, dims, q) * 0.25)) { p = [q[0], 0, z]; continue; }
      return air(w, o, dims, z);
    }
    const inFoot = inX && p[2] < footZf + r && p[2] > footZb - r;
    if (!inFoot || f.mount === 'wall') continue;
    const back = o.z < f.z2d || (hinted(f) && /behind|beyond|at the back/.test(rel ?? ''));
    if (f.clear > 0 && !f.solid && !back && (o.y + o.h / 2 >= f.box.y + 0.45 * f.box.h || (hinted(f) && /under|beneath/.test(rel ?? '')))) {
      // open underneath (table, desk, chair...): stand under it, small enough to fit
      maxS = Math.min(maxS, f.clear * 0.88);
      support = 'under'; anchor = f.id;
      continue;
    }
    if (back) p = [p[0], 0, footZb - r - 0.02];
    else p = [p[0], 0, footZf + r + 0.02];
  }
  if (w.kind === 'room') p = [p[0], 0, Math.max(p[2], w.wallZ + (sizeAt(w, o, dims, p) * dims.d) / 2 + 0.02)];
  return fin(p, support, anchor, maxS);
}

function air(w: World, o: Box, dims: Dims, z: number): Rest {
  const cx = o.x + o.w / 2, by = o.y + o.h;
  const p = hitZ(w.cam, cx, by, z);
  const s = sizeAt(w, o, dims, p);
  if (p[1] <= 0.02) return { x: p[0], y: 0, z, s, support: 'floor' };
  return { x: p[0], y: p[1], z, s, support: 'air' };
}

function inside(w: World, o: Box, dims: Dims, f: Frame): Rest {
  const { cam } = w;
  const cx = o.x + o.w / 2, by = o.y + o.h;
  const zm = (f.zf + f.zb) / 2;
  // the highest shelf that projects at or below the object's bottom edge
  let shelf = f.shelves[0] as number;
  for (const y of f.shelves) if (project(cam, [cx, y, zm]).sy >= by - 0.03) shelf = y;
  else break;
  const idx = f.shelves.indexOf(shelf);
  const next = f.shelves[idx + 1] ?? (f.mount === 'flat' ? shelf + 9 : f.y1);
  const inset = (f.x1 - f.x0) * 0.08;
  let p = hitY(cam, cx, by, shelf) ?? [cx, shelf, zm];
  const depth = f.zf - f.zb;
  const s0 = sizeAt(w, o, dims, [p[0], shelf, zm]);
  const fitH = f.water ? Infinity : f.type === 'bin' || f.type === 'box' || f.type === 'sink' || f.type === 'armchair' || f.type === 'flowerbed' || f.type === 'bathtub' || f.type === 'shower' ? (next - shelf) * 2.2 : (next - shelf) * 0.86;
  const span = f.type === 'armchair' || f.type === 'sofa' ? restSpanX(f) : [f.x0 + inset, f.x1 - inset];
  const s = Math.min(s0, fitH, ((span[1] - span[0]) * 0.9) / Math.max(0.2, dims.w), f.mount === 'flat' ? Infinity : ((depth * 0.85) / Math.max(0.2, dims.d)));
  const r = (s * Math.max(dims.w, dims.d)) / 2;
  const [sx0, sx1] = f.type === 'armchair' || f.type === 'sofa' ? restSpanX(f) : [f.x0 + inset, f.x1 - inset];
  const x = clampN(p[0], sx0 + r, sx1 - r);
  // seats (armchair): on the front of the cushion, never sunk into the backrest
  const [zb0, zf0] = f.topZ ?? [f.zb, f.zf];
  const z = f.topZ ? clampN(p[2], zb0 + r, zf0 - r) : clampN(p[2], f.zb + r + depth * 0.06, f.zf - r - depth * 0.1);
  p = [x, shelf, z];
  return { x: p[0], y: p[1], z: p[2], s, support: f.water ? 'water' : 'in', anchor: f.id };
}

/** Screen box covered by a rest pose (for tests / hit areas). */
export function restBox(w: World, r: Rest, dims: Dims): { x0: number; y0: number; x1: number; y1: number } {
  const hw = (r.s * dims.w) / 2;
  const pts: V3[] = [[r.x - hw, r.y, r.z], [r.x + hw, r.y, r.z], [r.x - hw, r.y + r.s, r.z], [r.x + hw, r.y + r.s, r.z]];
  const ps = pts.map((p) => project(w.cam, p));
  return { x0: Math.min(...ps.map((q) => q.sx)), x1: Math.max(...ps.map((q) => q.sx)), y0: Math.min(...ps.map((q) => q.sy)), y1: Math.max(...ps.map((q) => q.sy)) };
}
