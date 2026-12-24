/* Class Wars — the lawn arena. Generated from a seed so every device builds the same map
   (only the seed travels over the network), plus collision helpers shared by the host
   simulation and the clients' movement prediction. */
import { generateTower, type LedgeKind, type Tower } from './climb';
import { KB_H, KB_W, PAINT_CELL, PLAYER_R, ROOM_COLS, ROOM_ROWS, SIZE_K, TILE, WORLD_H, WORLD_W, rng, sideView, type Game } from './constants';

export type PropKind =
  | 'tree' | 'pine' | 'bush' | 'pot' | 'rock' | 'crate' | 'barrel' | 'bench' | 'fenceH' | 'fenceV'
  | 'clover' | 'flowers' | 'stump' | 'mushroom' | 'lamp'
  // the academy: walls, street front and furniture (drawn by features/smartart)
  | 'wallWord' | 'wallMural' | 'wallPlain' | 'wallGlass' | 'wallDoor' | 'facade'
  | 'booths' | 'armchair' | 'sofa' | 'screen' | 'poufs' | 'pouf' | 'counter' | 'planter' | 'shelf';

/** A room of the academy on the campus: a floor with its furniture (x, y = top-left corner). */
export type RoomKind = 'reception' | 'classroom' | 'study' | 'cinema' | 'library';
export interface Room { k: RoomKind; x: number; y: number; w: number; h: number; v: number }

export interface Prop { k: PropKind; x: number; y: number; v: number; s: number }
/** c = circle, r = box (half sizes), e = ellipse (ponds). tall = blocks projectiles. */
export interface Collider { t: 'c' | 'r' | 'e'; x: number; y: number; r: number; hw: number; hh: number; tall: boolean }
export interface Pond { x: number; y: number; rx: number; ry: number; wob: number[] }
export interface Path { pts: [number, number][]; w: number }
export interface Burrow { id: number; x: number; y: number }

/** Knockback platform: solid blocks stop you from every side; thin ones (`thin`) only from above. */
export interface Plat {
  x: number; y: number; w: number; h: number; thin: boolean; v: number;
  /** Tower: what it is; `floor` cannot be dropped through; `bounce` throws you up at this speed. */
  k?: LedgeKind; floor?: boolean; bounce?: number;
  /** Moves back and forth around (x, y) with the match clock: reach in px, period in ms, phase. */
  mv?: { dx: number; dy: number; T: number; ph: number };
}

export interface GameMap {
  seed: number;
  kind: Game;
  /** Side-view platforms (empty on the lawn). */
  plats: Plat[];
  /** Color Clash: the block grid (1 = solid), TILE px per block. */
  tiles?: { cols: number; rows: number; grid: Uint8Array };
  w: number;
  h: number;
  /** Size step the map was built with (see mapSize). */
  size: number;
  rooms: Room[];
  /** Some platform moves. */
  moving?: boolean;
  /** Top of the Class: the storeys. */
  tower?: Tower;
  props: Prop[]; // drawn, y-sorted when tall
  colliders: Collider[];
  ponds: Pond[];
  paths: Path[];
  burrows: Burrow[];
  bushes: { x: number; y: number; r: number }[];
  grid: Map<number, number[]>;
}

export const EDGE = 46; // hedge thickness around the world
const CELL = 128;
const key = (cx: number, cy: number) => cy * 1000 + cx;

/** Which props are solid, with their collider and visual footprint. */
export const PROP_INFO: Record<PropKind, { solid: boolean; tall: boolean; r?: number; hw?: number; hh?: number; flat?: boolean }> = {
  tree: { solid: true, tall: true, r: 24 },
  pine: { solid: true, tall: true, r: 20 },
  bush: { solid: false, tall: false },
  pot: { solid: true, tall: true, r: 17 },
  rock: { solid: true, tall: true, r: 30 },
  crate: { solid: true, tall: true, hw: 29, hh: 24 },
  barrel: { solid: true, tall: true, r: 21 },
  bench: { solid: true, tall: false, hw: 50, hh: 15 },
  fenceH: { solid: true, tall: true, hw: 34, hh: 7 },
  fenceV: { solid: true, tall: true, hw: 7, hh: 34 },
  clover: { solid: false, tall: false, flat: true },
  flowers: { solid: false, tall: false, flat: true },
  stump: { solid: true, tall: true, r: 20 },
  mushroom: { solid: false, tall: false, flat: true },
  lamp: { solid: true, tall: true, r: 10 },
  wallWord: { solid: true, tall: true, hw: 118, hh: 10 },
  wallMural: { solid: true, tall: true, hw: 118, hh: 10 },
  wallPlain: { solid: true, tall: true, hw: 58, hh: 10 },
  wallGlass: { solid: true, tall: true, hw: 118, hh: 10 },
  wallDoor: { solid: true, tall: true, hw: 58, hh: 10 },
  facade: { solid: false, tall: false },
  // furniture you can shoot over
  booths: { solid: true, tall: false, hw: 110, hh: 16 },
  armchair: { solid: true, tall: false, hw: 32, hh: 13 },
  sofa: { solid: true, tall: false, hw: 78, hh: 14 },
  poufs: { solid: true, tall: false, hw: 58, hh: 18 },
  pouf: { solid: true, tall: false, r: 22 },
  counter: { solid: true, tall: false, hw: 86, hh: 15 },
  screen: { solid: true, tall: true, hw: 42, hh: 10 },
  planter: { solid: true, tall: true, r: 18 },
  shelf: { solid: true, tall: true, hw: 60, hh: 12 },
};

function distToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px, y = ay + dy * t - py;
  return Math.sqrt(x * x + y * y);
}

export function distToPath(p: Path, x: number, y: number) {
  let d = Infinity;
  for (let i = 1; i < p.pts.length; i++) d = Math.min(d, distToSeg(x, y, p.pts[i - 1][0], p.pts[i - 1][1], p.pts[i][0], p.pts[i][1]));
  return d;
}

/* Rooms: furniture positions from the room's top centre (dx, dy), drawn from the academies' real
   spaces. Every back wall has a doorway in the middle or on a side, so nobody gets cornered. */
type Item = [k: PropKind, dx: number, dy: number, v?: number];
const ROOM_W = 620, ROOM_H = 430;
const ROOMS: Record<RoomKind, (v: number) => Item[]> = {
  classroom: (v) => [
    ['wallWord', -192, 6, v], ['wallMural', 192, 6, v + 1], ['screen', 0, 84, v],
    ...[128, 226, 324].flatMap((y): Item[] => [['armchair', -232, y, 0], ['armchair', 232, y, 1]]),
    ['armchair', -96, 176, 0], ['armchair', 96, 176, 1], ['armchair', -96, 290, 0], ['armchair', 96, 290, 1],
    ['planter', -284, 60], ['planter', 284, 60],
  ],
  study: (v) => [
    ['wallWord', -192, 6, v + 2], ['wallDoor', 132, 6, v], ['wallPlain', 250, 6, v],
    ['booths', -178, 150, v], ['booths', 178, 150, v + 1], ['booths', -178, 300, v + 2], ['booths', 178, 300, v + 3],
    ['planter', -10, 372],
  ],
  reception: (v) => [
    ['wallMural', -192, 6, v], ['wallGlass', 192, 6, v], ['counter', -186, 104, v],
    ['poufs', 60, 232, 0], ['planter', 284, 62], ['planter', -284, 330], ['shelf', 226, 372, v], ['pouf', -150, 318, 1], ['pouf', -84, 344, 2],
  ],
  cinema: (v) => [
    ['wallWord', -192, 6, 8], ['wallWord', 192, 6, v + 4], ['screen', 0, 84, v + 3],
    ['sofa', -170, 196, 0], ['sofa', 170, 196, 0], ['sofa', -170, 312, 0], ['sofa', 170, 312, 0], ['pouf', 0, 254, 0], ['planter', -284, 390], ['planter', 284, 390],
  ],
  library: (v) => [
    ['wallGlass', -192, 6, v], ['wallMural', 192, 6, v + 3], ['shelf', -210, 150, v], ['shelf', -40, 150, v + 1], ['shelf', 210, 214, v + 2], ['shelf', -130, 300, v + 3], ['shelf', 60, 330, v + 4],
    ['pouf', 60, 236, 0], ['pouf', -260, 236, 1], ['pouf', 262, 340, 2], ['planter', 284, 62],
  ],
};

export function generateMap(seed: number, portals = 7, kind: Game = 'arena', size = 2): GameMap {
  if (kind !== 'arena') {
    const m = kind === 'kb' ? generateStage(seed, size) : kind === 'paint' ? generateBlocks(seed, size) : generateTower(seed, size);
    m.moving = m.plats.some((p) => p.mv);
    return m;
  }
  const R = rng(seed);
  const K = SIZE_K[size] ?? 1, K2 = K * K; // side and area factors
  const W = Math.round((WORLD_W * K) / 64) * 64, H = Math.round((WORLD_H * K) / 64) * 64;
  const rr = (a: number, b: number) => a + R() * (b - a);
  const map: GameMap = { seed, kind, size, rooms: [], plats: [], w: W, h: H, props: [], colliders: [], ponds: [], paths: [], burrows: [], bushes: [], grid: new Map() };

  // Portals (spawn + teleport tunnels): corners, sides and the centre plaza; bigger matches get
  // more of them, between those, so nobody is far from one.
  const spots: [number, number][] = [
    [0.13, 0.16], [0.5, 0.12], [0.87, 0.16], [0.12, 0.84], [0.5, 0.88], [0.88, 0.84], [0.5, 0.5],
    [0.29, 0.33], [0.71, 0.67], [0.71, 0.33], [0.29, 0.67], [0.08, 0.5], [0.92, 0.5], [0.31, 0.1], [0.69, 0.9], [0.69, 0.1], [0.31, 0.9],
  ];
  spots.slice(0, Math.max(7, Math.min(spots.length, portals))).forEach(([fx, fy], i) => {
    const x = fx * W + (i === 6 ? 0 : rr(-60, 60)), y = fy * H + (i === 6 ? 0 : rr(-40, 40));
    map.burrows.push({ id: i, x, y });
  });

  // Dirt paths from the plaza to some burrows (curvy polylines).
  const c = map.burrows[6];
  for (const i of [0, 2, 3, 5, 1]) {
    const b = map.burrows[i];
    const pts: [number, number][] = [];
    const nx = -(b.y - c.y), ny = b.x - c.x;
    const nl = Math.hypot(nx, ny) || 1;
    const bend = rr(-0.22, 0.22) * Math.hypot(b.x - c.x, b.y - c.y);
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const k = Math.sin(t * Math.PI) * bend;
      pts.push([c.x + (b.x - c.x) * t + (nx / nl) * k, c.y + (b.y - c.y) * t + (ny / nl) * k]);
    }
    map.paths.push({ pts, w: rr(54, 70) });
  }

  // Occupancy for spacing (x, y, radius).
  const occ: [number, number, number][] = [];
  const inRoom = (x: number, y: number, r: number) => map.rooms.some((q) => x > q.x - r && x < q.x + q.w + r && y > q.y - r && y < q.y + q.h + r);
  const clearOf = (x: number, y: number, r: number, gap: number) => {
    if (inRoom(x, y, r + 34)) return false;
    if (((x - map.burrows[6].x) / (250 + r)) ** 2 + ((y - map.burrows[6].y) / (210 + r)) ** 2 < 1) return false; // the plaza stays open
    if (x < EDGE + r + 30 || y < EDGE + r + 30 || x > W - EDGE - r - 30 || y > H - EDGE - r - 30) return false;
    for (const b of map.burrows) if (Math.hypot(b.x - x, b.y - y) < 150 + r) return false;
    for (const p of map.paths) if (distToPath(p, x, y) < p.w / 2 + r + 8) return false;
    for (const pd of map.ponds) if (((x - pd.x) / (pd.rx + r + gap)) ** 2 + ((y - pd.y) / (pd.ry + r + gap)) ** 2 < 1) return false;
    for (const [ox, oy, or] of occ) if (Math.hypot(ox - x, oy - y) < or + r + gap) return false;
    return true;
  };

  // The academy: its street front along the top, and a few of its rooms out on the campus.
  const FW = 320, fn = Math.ceil(W / FW);
  for (let i = 0; i < fn; i++) map.props.push({ k: 'facade', x: ((i + 0.5) * W) / fn, y: EDGE + 6, v: i, s: 1 });
  const kinds: RoomKind[] = ['classroom', 'reception', 'study', 'cinema', 'library'];
  for (let i = kinds.length - 1; i > 1; i--) { const j = 1 + Math.floor(R() * i); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  for (const k of kinds.slice(0, size === 0 ? 2 : size === 1 ? 3 : size === 2 ? 4 : 5)) {
    for (let t = 0; t < 260; t++) {
      const x = rr(EDGE + 70, W - EDGE - 70 - ROOM_W), y = rr(EDGE + 210, H - EDGE - 90 - ROOM_H);
      const gap = t < 180 ? 120 : 70;
      if (map.burrows.some((b) => b.x > x - 110 && b.x < x + ROOM_W + 110 && b.y > y - 170 && b.y < y + ROOM_H + 100)) continue;
      if (map.rooms.some((q) => x < q.x + q.w + gap && x + ROOM_W + gap > q.x && y < q.y + q.h + gap + 130 && y + ROOM_H + gap + 130 > q.y)) continue;
      const room: Room = { k, x: Math.round(x), y: Math.round(y), w: ROOM_W, h: ROOM_H, v: Math.floor(R() * 8) };
      map.rooms.push(room);
      for (const [pk, dx, dy, v] of ROOMS[k](room.v)) map.props.push({ k: pk, x: room.x + ROOM_W / 2 + dx, y: room.y + dy, v: v ?? 0, s: 1 });
      break;
    }
  }
  // seats around the central portal
  for (const [dx, dy, v] of [[-150, -40, 0], [150, -40, 1], [-150, 78, 2], [150, 78, 0]]) map.props.push({ k: 'pouf', x: c.x + dx, y: c.y + dy, v, s: 1 }), occ.push([c.x + dx, c.y + dy, 24]);

  // Ponds.
  for (let n = 0, tries = 0; n < Math.round(3 * K2) && tries < 200; tries++) {
    const rx = rr(120, 190), ry = rr(80, 125);
    const x = rr(300, W - 300), y = rr(300, H - 300);
    if (!clearOf(x, y, Math.max(rx, ry), 60)) continue;
    map.ponds.push({ x, y, rx, ry, wob: Array.from({ length: 12 }, () => rr(0.9, 1.08)) });
    n++;
  }

  const place = (k: PropKind, x: number, y: number, gap: number, v = 0, s = 1) => {
    const info = PROP_INFO[k];
    const r = (info.r ?? Math.max(info.hw ?? 20, info.hh ?? 20)) * s;
    if (info.solid && !clearOf(x, y, r, gap)) return false;
    if (!info.solid && (x < EDGE + 30 || y < EDGE + 30 || x > W - EDGE - 30 || y > H - EDGE - 30)) return false;
    map.props.push({ k, x, y, v, s });
    if (info.solid) occ.push([x, y, r]);
    return true;
  };
  const tryPlace = (k: PropKind, n: number, gap: number, area?: [number, number, number]) => {
    let placed = 0;
    for (let t = 0; t < n * 30 && placed < n; t++) {
      const x = area ? area[0] + rr(-area[2], area[2]) : rr(EDGE, W - EDGE);
      const y = area ? area[1] + rr(-area[2], area[2]) : rr(EDGE, H - EDGE);
      if (place(k, x, y, gap, Math.floor(R() * 3), rr(0.9, 1.12))) placed++;
    }
    return placed;
  };

  // Groves: trees with bushes, pots and flowers around them.
  for (let g = 0; g < Math.round(13 * K2); g++) {
    const gx = rr(200, W - 200), gy = rr(200, H - 200);
    if (!clearOf(gx, gy, 40, 40)) continue;
    tryPlace(R() < 0.7 ? 'tree' : 'pine', 2 + Math.floor(R() * 3), 46, [gx, gy, 170]);
    tryPlace('pot', R() < 0.6 ? 1 : 0, 40, [gx, gy, 150]);
    tryPlace('stump', R() < 0.3 ? 1 : 0, 46, [gx, gy, 170]);
  }
  tryPlace('tree', Math.round(10 * K2), 60);
  tryPlace('rock', Math.round(12 * K2), 54);
  tryPlace('planter', Math.round(8 * K2), 60);
  // Crate / barrel piles.
  for (let g = 0; g < Math.round(6 * K2); g++) {
    const gx = rr(240, W - 240), gy = rr(240, H - 240);
    tryPlace('crate', 1 + Math.floor(R() * 2), 6, [gx, gy, 70]);
    tryPlace('barrel', 1 + Math.floor(R() * 2), 6, [gx, gy, 80]);
  }
  // Benches and lamps beside the paths.
  for (const p of map.paths) {
    for (let i = 3; i < p.pts.length - 2; i += 4 + Math.floor(R() * 3)) {
      const [ax, ay] = p.pts[i - 1], [bx, by] = p.pts[i];
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1;
      const side = R() < 0.5 ? -1 : 1;
      const off = p.w / 2 + 34;
      const x = bx + (-dy / l) * off * side, y = by + (dx / l) * off * side;
      if (R() < 0.55) place('bench', x, y, 30); else place('lamp', x, y, 40);
    }
  }
  // Fence runs.
  for (let f = 0; f < Math.round(7 * K2); f++) {
    const horiz = R() < 0.55;
    const n = 3 + Math.floor(R() * 4);
    const x0 = rr(260, W - 260 - (horiz ? n * 68 : 0)), y0 = rr(260, H - 260 - (horiz ? 0 : n * 68));
    let ok = true;
    for (let i = 0; i < n && ok; i++) if (!clearOf(horiz ? x0 + i * 68 : x0, horiz ? y0 : y0 + i * 68, 36, 26)) ok = false;
    if (!ok) continue;
    for (let i = 0; i < n; i++) place(horiz ? 'fenceH' : 'fenceV', horiz ? x0 + i * 68 : x0, horiz ? y0 : y0 + i * 68, -80);
  }
  tryPlace('pot', Math.round(12 * K2), 70);
  tryPlace('barrel', 4, 60);
  // Bushes (walk-through hiding spots).
  for (let t = 0; t < 400 && map.bushes.length < 34 * K2; t++) {
    const x = rr(EDGE + 40, W - EDGE - 40), y = rr(EDGE + 40, H - EDGE - 40);
    if (!clearOf(x, y, 34, 10)) continue;
    if (map.bushes.some((b) => Math.hypot(b.x - x, b.y - y) < 90)) continue;
    const s = rr(0.9, 1.25);
    map.bushes.push({ x, y, r: 34 * s });
    map.props.push({ k: 'bush', x, y, v: Math.floor(R() * 3), s });
  }
  // Flat decoration.
  for (let i = 0; i < 70 * K2; i++) {
    const p: Prop = { k: R() < 0.45 ? 'clover' : R() < 0.85 ? 'flowers' : 'mushroom', x: rr(EDGE + 20, W - EDGE - 20), y: rr(EDGE + 20, H - EDGE - 20), v: Math.floor(R() * 4), s: rr(0.8, 1.2) };
    if (!inRoom(p.x, p.y, 16)) map.props.push(p);
  }

  // Colliders.
  for (const p of map.props) {
    const info = PROP_INFO[p.k];
    if (!info.solid) continue;
    if (info.r) map.colliders.push({ t: 'c', x: p.x, y: p.y, r: info.r * p.s, hw: 0, hh: 0, tall: info.tall });
    else map.colliders.push({ t: 'r', x: p.x, y: p.y, r: 0, hw: info.hw ?? 20, hh: info.hh ?? 20, tall: info.tall });
  }
  for (const pd of map.ponds) map.colliders.push({ t: 'e', x: pd.x, y: pd.y, r: 0, hw: pd.rx * 0.94, hh: pd.ry * 0.92, tall: false });

  indexColliders(map);
  return map;
}

function indexColliders(map: GameMap) {
  map.colliders.forEach((c2, i) => {
    const ex = c2.t === 'c' ? c2.r : c2.hw, ey = c2.t === 'c' ? c2.r : c2.hh;
    for (let cx = Math.floor((c2.x - ex - PLAYER_R) / CELL); cx <= Math.floor((c2.x + ex + PLAYER_R) / CELL); cx++)
      for (let cy = Math.floor((c2.y - ey - PLAYER_R) / CELL); cy <= Math.floor((c2.y + ey + PLAYER_R) / CELL); cy++) {
        const k = key(cx, cy);
        const arr = map.grid.get(k);
        if (arr) arr.push(i); else map.grid.set(k, [i]);
      }
  });
}

/* ------------------------------------------------------------ knockback */
/** The night-sky stage: at most 7 bases floating far apart over the void — one long solid floor
    and small one-way platforms around it, mirrored left/right, with a few seeded variations. Every
    gap can be crossed with a double jump (one jump rises ~160 px, both ~300 px, and a full double
    jump carries ~360 px sideways), but the void between them makes every hit risky. Spawn points
    (in `burrows`) float in the air above the floor (you appear on a pedestal that vanishes): 0 far
    left, 1 far right, 2–3 inner left/right, then the rest. `v` picks the platform colour. */
function generateStage(seed: number, size = 2): GameMap {
  const R = rng(seed);
  const rr = (a: number, b: number) => a + R() * (b - a);
  const W = KB_W, H = KB_H, K = [0.8, 0.9, 1, 1][size] ?? 1; // smaller groups get a shorter floor
  const map: GameMap = { seed, kind: 'kb', size, rooms: [], plats: [], w: W, h: H, props: [], colliders: [], ponds: [], paths: [], burrows: [], bushes: [], grid: new Map() };
  const mid = W / 2;
  const add = (cx: number, top: number, w: number, thin: boolean, h: number, v: number) => map.plats.push({ x: Math.round(cx - w / 2), y: Math.round(top), w: Math.round(w), h, thin, v });
  const pair = (dx: number, top: number, w: number, v: number) => { add(mid - dx, top, w, true, 72, v); add(mid + dx, top, w, true, 72, v); };
  const layout = Math.floor(R() * 3);
  const FLOOR = 1200;
  const half = (layout === 1 ? 950 : 1060) * K; // floor half width (a long walk: ~7 s end to end)
  add(mid, FLOOR, half * 2, false, 132, 2);
  // side bases: a wide gap (~240–280 px) at about the same height as the floor
  const sw = rr(600, 700) * K, sGap = rr(240, 280);
  const sdx = half + sGap + sw / 2;
  pair(sdx, FLOOR - rr(40, 80), sw, 1);
  // upper bases over the floor's ends (reach them by jumping up through them)
  const uw = rr(460, 540) * K, udx = half - uw / 2 - rr(120, 220);
  const uy = FLOOR - rr(225, 250);
  pair(udx, uy, uw, 3);
  if (layout === 2) add(mid, uy - rr(220, 240), rr(560, 640), true, 72, 0); // a top base in the middle (6 in all)
  else pair(sdx + rr(-60, 60), FLOOR - rr(275, 300), rr(420, 480), 0); // high bases over the side ones (7 in all)
  // the highest ones drift slowly from side to side
  for (const p of map.plats.slice(layout === 2 ? -1 : -2)) p.mv = { dx: layout === 2 ? 170 : 70, dy: 0, T: layout === 2 ? 13000 : 9000, ph: R() * 6.28 };
  // spawn points in the air above the floor, clear of platforms
  const free = (x: number, feet: number) => !map.plats.some((p) => x + 70 > p.x && x - 70 < p.x + p.w && p.y + p.h + 10 > feet - 150 && p.y < feet + 30);
  const spots: number[] = [];
  for (const dx of [950, 600, 250, 0, 780, 420, 120]) for (const s of dx ? [-1, 1] : [1]) if (dx < half - 70 && free(mid + s * dx, FLOOR - 170)) spots.push(mid + s * dx);
  const order = [...spots].sort((a, b) => a - b);
  const pick = (x: number | undefined) => { if (x === undefined) return; const i = spots.indexOf(x); if (i >= 0) spots.splice(i, 1); map.burrows.push({ id: map.burrows.length, x, y: FLOOR - 170 - 62 }); };
  pick(order[0]); pick(order[order.length - 1]); pick(order[1]); pick(order[order.length - 2]);
  for (const x of [...spots]) pick(x);
  if (!map.burrows.length) map.burrows.push({ id: 0, x: mid, y: FLOOR - 232 });
  // solid blocks also block projectiles (the one-way platforms do not)
  for (const p of map.plats) if (!p.thin) map.colliders.push({ t: 'r', x: p.x + p.w / 2, y: p.y + p.h / 2, r: 0, hw: p.w / 2, hh: p.h / 2, tall: true });
  indexColliders(map);
  return map;
}

/* ---------------------------------------------------------- Color Clash */
/** A side-view level made of blocks, mirrored left/right so no team has a better side: a thick
    floor, walls, a ceiling and floating rows of blocks every few rows (reachable with a jump),
    with a few pillars and stairs. Team spawns (in `burrows`): bottom-left, bottom-right, then the
    top corners; the rest are platform tops. */
function generateBlocks(seed: number, size = 2): GameMap {
  const R = rng(seed);
  const [cols, rows] = [[44, 30], [54, 34], [64, 38], [76, 42]][size] ?? [64, 38];
  const grid = new Uint8Array(cols * rows);
  const set = (c: number, r: number) => { if (c >= 0 && c < cols && r >= 0 && r < rows) { grid[r * cols + c] = 1; grid[r * cols + (cols - 1 - c)] = 1; } };
  for (let c = 0; c < cols; c++) { set(c, 0); set(c, rows - 1); set(c, rows - 2); }
  for (let r = 0; r < rows; r++) { set(0, r); set(1, r); }
  const half = cols / 2;
  // floating rows: a band every 4 rows, segments of 3–9 blocks with gaps you can jump across
  for (let r = rows - 6, band = 0; r >= 4; r -= 4, band++) {
    let c = 3 + Math.floor(R() * 4) + (band % 2) * 2;
    while (c < half - 1) {
      const len = 3 + Math.floor(R() * 7);
      for (let k = 0; k < len && c + k < half; k++) set(c + k, r);
      // sometimes a block step under one end, as stairs
      if (R() < 0.25) set(c, r + 1);
      c += len + 3 + Math.floor(R() * 4);
    }
  }
  // pillars on the floor
  for (let i = 0; i < 3; i++) {
    const c = 6 + Math.floor(R() * (half - 9)), h = 1 + Math.floor(R() * 2);
    for (let k = 0; k < h; k++) set(c, rows - 3 - k);
  }
  const W = cols * TILE, H = rows * TILE;
  const map: GameMap = { seed, kind: 'paint', size, rooms: [], plats: [], tiles: { cols, rows, grid }, w: W, h: H, props: [], colliders: [], ponds: [], paths: [], burrows: [], bushes: [], grid: new Map() };
  // physics rectangles: runs of solid blocks per row
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols;) {
      if (!grid[r * cols + c]) { c++; continue; }
      let e = c;
      while (e < cols && grid[r * cols + e]) e++;
      map.plats.push({ x: c * TILE, y: r * TILE, w: (e - c) * TILE, h: TILE, thin: false, v: r });
      c = e;
    }
  // spawns: team corners first, then free platform tops
  const top = (c: number) => { for (let r = 1; r < rows; r++) if (grid[r * cols + c] && !grid[(r - 1) * cols + c]) return r; return rows - 2; };
  const highTop = (c: number) => { for (let r = 2; r < rows; r++) if (grid[r * cols + c] && !grid[(r - 1) * cols + c] && !grid[(r - 2) * cols + c]) return r; return rows - 2; };
  map.burrows.push({ id: 0, x: 4 * TILE, y: (rows - 2) * TILE - 2 });
  map.burrows.push({ id: 1, x: (cols - 4) * TILE, y: (rows - 2) * TILE - 2 });
  let tl = 4; while (tl < half && highTop(tl) > rows / 2) tl++;
  map.burrows.push({ id: 2, x: (tl + 0.5) * TILE, y: highTop(tl) * TILE - 2 });
  map.burrows.push({ id: 3, x: (cols - tl - 0.5) * TILE, y: highTop(tl) * TILE - 2 });
  for (let c = 4; c < cols - 4; c += 7) map.burrows.push({ id: map.burrows.length, x: (c + 0.5) * TILE, y: top(c) * TILE - 2 });
  return map;
}

/** Splash Recess: how the level splits into classrooms (each about ROOM_COLS × ROOM_ROWS blocks). */
export function paintRooms(map: GameMap) {
  const cols = paintCols(map), rows = paintRows(map), across = Math.max(1, Math.round(cols / ROOM_COLS)), down = Math.max(1, Math.round(rows / ROOM_ROWS));
  const c = (i: number) => Math.ceil((i * cols) / across - 0.5), r = (i: number) => Math.ceil((i * rows) / down - 0.5);
  return {
    count: across * down,
    of: (i: number) => Math.min(down - 1, Math.floor(((Math.floor(i / cols) + 0.5) / rows) * down)) * across + Math.min(across - 1, Math.floor((((i % cols) + 0.5) / cols) * across)),
    /** The room's box in px. */
    box: (k: number) => { const a = k % across, d = Math.floor(k / across); return { x: c(a) * PAINT_CELL, y: r(d) * PAINT_CELL, w: (c(a + 1) - c(a)) * PAINT_CELL, h: (r(d + 1) - r(d)) * PAINT_CELL }; },
  };
}

export const paintCols = (map: GameMap) => Math.ceil(map.w / PAINT_CELL);
export const paintRows = (map: GameMap) => Math.ceil(map.h / PAINT_CELL);
/** 1 = this block can be painted: a solid block with air above it (you can stand on it). */
export function paintMask(map: GameMap): Uint8Array {
  const cols = paintCols(map), rows = paintRows(map);
  const m = new Uint8Array(cols * rows);
  const g = map.tiles?.grid;
  if (!g) return m;
  for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) if (g[r * cols + c] && !g[(r - 1) * cols + c]) m[r * cols + c] = 1;
  return m;
}
/** Is the block at (x, y) solid? */
export const solidAt = (map: GameMap, x: number, y: number) => {
  const t = map.tiles;
  if (!t) return false;
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  return c < 0 || r < 0 || c >= t.cols || r >= t.rows || !!t.grid[r * t.cols + c];
};

function near(map: GameMap, x: number, y: number): number[] {
  return map.grid.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) ?? [];
}

/** Push a circle out of every solid collider and keep it inside the hedge. */
export function resolve(map: GameMap, x: number, y: number, r = PLAYER_R): [number, number] {
  for (let it = 0; it < 3; it++) {
    let moved = false;
    for (const i of near(map, x, y)) {
      const c = map.colliders[i];
      if (c.t === 'c') {
        const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy), m = c.r + r;
        if (d < m) {
          const k = d < 0.001 ? 1 : d;
          x = c.x + (dx / k) * m;
          y = c.y + (dy / k) * m;
          moved = true;
        }
      } else if (c.t === 'r') {
        const nx = Math.max(c.x - c.hw, Math.min(x, c.x + c.hw)), ny = Math.max(c.y - c.hh, Math.min(y, c.y + c.hh));
        const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 0.001) {
            x = nx + (dx / d) * r;
            y = ny + (dy / d) * r;
          } else {
            // centre inside the box: leave by the nearest side
            const l = x - (c.x - c.hw), rt = c.x + c.hw - x, t = y - (c.y - c.hh), b = c.y + c.hh - y;
            const m = Math.min(l, rt, t, b);
            if (m === l) x = c.x - c.hw - r; else if (m === rt) x = c.x + c.hw + r; else if (m === t) y = c.y - c.hh - r; else y = c.y + c.hh + r;
          }
          moved = true;
        }
      } else {
        const ax = c.hw + r, ay = c.hh + r;
        const dx = x - c.x, dy = y - c.y;
        const d = (dx / ax) ** 2 + (dy / ay) ** 2;
        if (d < 1) {
          const s = 1 / Math.sqrt(Math.max(d, 0.0001));
          x = c.x + dx * s;
          y = c.y + dy * s;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  if (sideView(map.kind)) return [x, y];
  const m = EDGE + r;
  x = x < m ? m : x > map.w - m ? map.w - m : x;
  y = y < m ? m : y > map.h - m ? map.h - m : y;
  return [x, y];
}

/** Move by (dx, dy) in small steps so fast movement cannot tunnel through props. */
export function moveCircle(map: GameMap, x: number, y: number, dx: number, dy: number, r = PLAYER_R): [number, number] {
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / (r * 0.8)));
  for (let i = 0; i < steps; i++) [x, y] = resolve(map, x + dx / steps, y + dy / steps, r);
  return [x, y];
}

/** Does a projectile at (x, y) hit something tall (or leave the arena)? */
export function hitsWall(map: GameMap, x: number, y: number, r = 4): boolean {
  if (map.tiles) return solidAt(map, x, y);
  if (map.kind === 'climb') return x < 0 || x > map.w;
  if (map.kind === 'kb') { if (x < -400 || x > map.w + 400 || y < -600 || y > map.h + 200) return true; }
  else if (x < EDGE || y < EDGE || x > map.w - EDGE || y > map.h - EDGE) return true;
  for (const i of near(map, x, y)) {
    const c = map.colliders[i];
    if (!c.tall) continue;
    if (c.t === 'c') {
      if (Math.hypot(x - c.x, y - c.y) < c.r + r - 4) return true;
    } else if (c.t === 'r') {
      if (Math.abs(x - c.x) < c.hw + r - 2 && Math.abs(y - c.y) < c.hh + r - 2) return true;
    }
  }
  return false;
}

export function inBush(map: GameMap, x: number, y: number) {
  for (const b of map.bushes) if ((x - b.x) ** 2 + (y - b.y) ** 2 < (b.r * 0.85) ** 2) return true;
  return false;
}

/** A random free spot (not inside props, ponds or on a burrow). */
export function freeSpot(map: GameMap, rand: () => number, margin = 120): [number, number] {
  for (let t = 0; t < 80; t++) {
    const x = margin + rand() * (map.w - margin * 2), y = margin + rand() * (map.h - margin * 2);
    const [rx, ry] = resolve(map, x, y, 30);
    if (Math.hypot(rx - x, ry - y) > 1) continue;
    if (map.burrows.some((b) => Math.hypot(b.x - x, b.y - y) < 110)) continue;
    return [x, y];
  }
  return [map.w / 2 + 200, map.h / 2];
}
