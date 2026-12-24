/* ECYR English — the world of the videogame mode: what a map is and how you walk, see and find your way in it.
   Every map is plain data (maps/*.ts, world units); this file turns it into a grid that movement, sight,
   pathfinding and the painter share, so what you see is exactly what you can walk on. */

export interface Rect { x: number; y: number; w: number; h: number }
export interface Pt { x: number; y: number }

export type Floor =
  | "wood" | "tile" | "carpet" | "check" | "lab" | "marble" | "hall" | "rug"
  | "grass" | "path" | "plaza" | "parquet" | "court" | "terrazzo" | "concrete" | "soil" | "deck" | "steel";

export interface Room {
  id: string;
  en: string;
  es: string;
  /* one-line description used when a mission is completed in that room */
  about: string;
  /* delivery clues, from easy (A1–A2) to hard (B2–C2): they describe the place without naming it */
  clue: [string, string, string];
  r: Rect;
  floor: Floor;
  accent: string;
}

/* what the interface needs to name a spot */
export interface Place { id: string; en: string; es: string; about: string; accent: string }

/* a floor area that is not a room: corridors, lawns, paths, bridges */
export interface Area extends Rect { floor: Floor; label?: string }
export type Door = Rect & { v: boolean };
/* furniture players walk around; `z` is how tall it stands (drawn above its footprint) */
export type Furniture = Rect & { kind: string; label?: string; c?: string; z?: number };
/* floor art nobody bumps into */
export type Decal = Rect & { kind: string; label?: string; c?: string };

export interface Station {
  id: string;
  room: string;
  x: number;
  y: number;
  mission: string; // classic mission id (missions.ts)
  /* unit challenges that make sense at this spot (units.ts) */
  fits: string[];
  label: string;
}

/* linked vents form a network an impostor can hop through */
export interface Vent { id: string; x: number; y: number; room: string; links: string[] }
/* moving walkway: carries whoever stands on it (units / second) */
export interface Belt extends Rect { vx: number; vy: number }
export interface Office { id: string; en: string; es: string; r: Rect }

export type MapId = "academy" | "campus" | "airport";

export interface MapSpec {
  id: MapId;
  en: string;
  es: string;
  blurbEn: string;
  blurbEs: string;
  /* recommended number of players */
  size: [number, number];
  w: number;
  h: number;
  theme: "academy" | "campus" | "airport";
  /* painted in this order: areas, then solid blocks (buildings), then rooms and doors carved into them */
  areas: Area[];
  blocks?: Rect[];
  /* you see across it but cannot walk on it */
  water?: Rect[];
  bridges?: Area[];
  /* green walls: they stop your feet and your eyes */
  hedges?: Rect[];
  /* how anywhere outside the rooms is called */
  hall: Place;
  rooms: Room[];
  doors: Door[];
  offices?: Office[];
  glass?: Rect[];
  furniture: Furniture[];
  decals?: Decal[];
  stations: Station[];
  vents: Vent[];
  belts?: Belt[];
  bell: Pt;
  /* repair points of each sabotage */
  fuse: Pt & { room: string };
  panels: { id: "A" | "B"; x: number; y: number; room: string }[];
  router: Pt & { room: string };
  /* attendance board: how many people are in each room right now */
  board?: Pt & { room: string };
  /* the watchman and his scanner arch */
  guard?: Pt;
  scanner?: Rect;
  /* closed in some games */
  bathDoor?: Door;
  bookSpots: Pt[];
  lamps?: Pt[];
}

export const RANGE = { use: 110, kill: 130, report: 150, bell: 150, vent: 95, fix: 110, drop: 120 };
export const VISION = { crew: 480, impostor: 600, lightsOut: 0.4 };
export const SPEED = 390; // units / second
export const GHOST_SPEED = 1.35;
/* feet: half-width and half-depth of the space a character needs */
const RX = 18, RY = 12;

export const CELL = 10;
export const FLOOR = 1, SOLID = 2, CLEAR = 4, HEDGE = 8, WATER = 16; // CLEAR: does not block the view
const NAV = 20;
const INF = 0x3fffffff;

export class GameMap {
  readonly spec: MapSpec;
  readonly id: MapId;
  readonly w: number;
  readonly h: number;
  readonly gw: number;
  readonly gh: number;
  readonly grid: Uint8Array;
  readonly rooms: Room[];
  readonly stations: Station[];
  readonly vents: Vent[];
  private readonly nw: number;
  private readonly nh: number;
  private nav: Uint8Array | null = null;
  private flows = new Map<string, Int32Array>();
  /* doors that are shut right now (bathrooms out of order, "doors" sabotage) */
  closed: Rect[] = [];
  private closedKey = "";

  constructor(spec: MapSpec) {
    this.spec = spec;
    this.id = spec.id;
    this.w = spec.w; this.h = spec.h;
    this.rooms = spec.rooms;
    this.stations = spec.stations;
    this.vents = spec.vents;
    this.gw = Math.ceil(spec.w / CELL); this.gh = Math.ceil(spec.h / CELL);
    this.nw = Math.ceil(spec.w / NAV); this.nh = Math.ceil(spec.h / NAV);
    const g = new Uint8Array(this.gw * this.gh);
    const paint = (r: Rect, fn: (v: number) => number) => {
      const y1 = Math.min(this.gh, Math.round((r.y + r.h) / CELL)), x1 = Math.min(this.gw, Math.round((r.x + r.w) / CELL));
      for (let y = Math.max(0, Math.round(r.y / CELL)); y < y1; y++) for (let x = Math.max(0, Math.round(r.x / CELL)); x < x1; x++) g[y * this.gw + x] = fn(g[y * this.gw + x]);
    };
    const open = () => FLOOR | CLEAR;
    spec.areas.forEach((a) => paint(a, open));
    spec.water?.forEach((r) => paint(r, () => CLEAR | WATER));
    spec.bridges?.forEach((r) => paint(r, open));
    spec.blocks?.forEach((r) => paint(r, () => 0));
    spec.hedges?.forEach((r) => paint(r, () => HEDGE));
    spec.rooms.forEach((r) => paint(r.r, open));
    spec.doors.forEach((r) => paint(r, open));
    spec.glass?.forEach((r) => paint(r, (v) => v | SOLID));
    spec.furniture.forEach((r) => paint(r, (v) => v | SOLID));
    this.grid = g;
  }

  setClosed(r: Rect[]) {
    const key = r.map((d) => `${d.x},${d.y}`).sort().join(";");
    if (key === this.closedKey) return;
    this.closedKey = key;
    this.closed = r;
    this.nav = null;
    this.flows.clear();
  }

  private at(x: number, y: number) {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    return cx < 0 || cy < 0 || cx >= this.gw || cy >= this.gh ? 0 : this.grid[cy * this.gw + cx];
  }
  isFloor(x: number, y: number) { return (this.at(x, y) & FLOOR) !== 0; }
  /* walls, hedges and shut doors stop the eye; furniture, glass and water do not */
  seeThrough(x: number, y: number) {
    if ((this.at(x, y) & CLEAR) === 0) return false;
    for (const b of this.closed) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return false;
    return true;
  }

  walkable(x: number, y: number): boolean {
    for (const b of this.closed) if (x > b.x - RX && x < b.x + b.w + RX && y > b.y - RY && y < b.y + b.h + RY) return false;
    const ok = (dx: number, dy: number) => (this.at(x + dx, y + dy) & (FLOOR | SOLID)) === FLOOR;
    return ok(-RX, 0) && ok(RX, 0) && ok(0, -RY) && ok(0, RY) && ok(-13, -8) && ok(13, -8) && ok(-13, 8) && ok(13, 8) && ok(0, 0);
  }

  /* move with sliding: along walls, and around the corner of a door frame you barely clip */
  move(x: number, y: number, dx: number, dy: number): Pt {
    /* a door closed on you: step out to the closest free floor */
    if (!this.walkable(x, y)) { const q = this.nearestFree({ x, y }); if (q) return q; }
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    const sx = dx / n, sy = dy / n;
    for (let i = 0; i < n; i++) {
      const ox = x, oy = y;
      if (sx && this.walkable(x + sx, y)) x += sx;
      if (sy && this.walkable(x, y + sy)) y += sy;
      if (x === ox && y === oy && (sx || sy)) {
        /* stuck: look for an opening a small step to the side */
        const along = Math.abs(sx) > Math.abs(sy);
        const step = Math.hypot(sx, sy) * 0.8;
        for (const o of [12, 24, 36]) {
          let moved = false;
          for (const s of [1, -1]) {
            const px = along ? x : x + o * s, py = along ? y + o * s : y;
            if (this.walkable(px, py) && this.walkable(px + (along ? sx : 0), py + (along ? 0 : sy))) {
              const qx = along ? x : x + step * s, qy = along ? y + step * s : y;
              if (this.walkable(qx, qy)) { x = qx; y = qy; moved = true; }
              break;
            }
          }
          if (moved) break;
        }
        break;
      }
    }
    return { x, y };
  }

  /* ghosts float through walls but stay inside the map */
  ghostMove(x: number, y: number, dx: number, dy: number): Pt {
    return { x: Math.max(60, Math.min(this.w - 60, x + dx)), y: Math.max(60, Math.min(this.h - 40, y + dy)) };
  }

  beltAt(x: number, y: number): Belt | null {
    return this.spec.belts?.find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || null;
  }

  /* ray-marched visibility polygon around the eye: flat [x0, y0, x1, y1, …] */
  sight(ex: number, ey: number, radius: number, rays = 160): Float32Array {
    const pts = new Float32Array(rays * 2);
    const step = 10;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      let d = 0;
      while (d < radius) {
        d += step;
        /* step into the wall so the wall itself stays lit */
        if (!this.seeThrough(ex + dx * d, ey + dy * d)) { d += dy < -0.25 ? 74 : 26; break; }
      }
      d = Math.min(d, radius);
      pts[i * 2] = ex + dx * d;
      pts[i * 2 + 1] = ey + dy * d;
    }
    return pts;
  }

  /* true when no wall lies between a and b */
  lineOfSight(a: Pt, b: Pt) {
    const n = Math.ceil(dist(a, b) / 10);
    for (let i = 1; i < n; i++) if (!this.seeThrough(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  }

  roomAt(x: number, y: number): Room | null {
    const o = this.spec.offices?.find((of) => inside(x, y, of.r));
    if (o) return { id: o.id, en: o.en, es: o.es, about: "", clue: ["", "", ""], r: o.r, floor: "carpet", accent: "#f5c518" };
    return this.rooms.find((rm) => inside(x, y, rm.r)) || null;
  }
  room(id: string) { return this.rooms.find((r) => r.id === id); }
  /* the name of a spot: its room, or the hallway / outdoors */
  place(id: string): Place { return this.room(id) || this.spec.hall; }
  placeAt(x: number, y: number): Place { return this.roomAt(x, y) || this.spec.hall; }
  /* where a delivery is dropped in a room: a free spot near its middle */
  dropPoint(id: string): Pt {
    const r = this.room(id)?.r;
    if (!r) return this.spec.bell;
    const c = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    return this.nearestFree(c) || c;
  }
  station(id: string) { return this.stations.find((s) => s.id === id); }

  /* doors that belong to a room (the ones the "doors" sabotage shuts) */
  roomDoors(id: string): Door[] {
    const r = this.room(id)?.r;
    if (!r) return [];
    return this.spec.doors.filter((d) => d.x < r.x + r.w && d.x + d.w > r.x && d.y < r.y + r.h && d.y + d.h > r.y);
  }

  spawn(i: number, n: number): Pt {
    const a = (i / Math.max(1, n)) * Math.PI * 2 - Math.PI / 2;
    const { bell } = this.spec;
    const p = { x: Math.round(bell.x + Math.cos(a) * 200), y: Math.round(bell.y + Math.sin(a) * 160) };
    return this.walkable(p.x, p.y) ? p : this.nearestFree(p) || p;
  }

  /* ---- pathfinding: one distance field per destination, shared by the guide line and the bots ---- */
  private navGrid() {
    if (this.nav) return this.nav;
    const g = new Uint8Array(this.nw * this.nh);
    for (let y = 0; y < this.nh; y++) for (let x = 0; x < this.nw; x++) g[y * this.nw + x] = this.walkable(x * NAV, y * NAV) ? 1 : 0;
    this.nav = g;
    return g;
  }
  nearestFree(p: Pt): Pt | null {
    const g = this.navGrid();
    const cx = Math.round(p.x / NAV), cy = Math.round(p.y / NAV);
    let best: Pt | null = null, bd = Infinity;
    for (let r = 0; r < 14 && !best; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= this.nw || y >= this.nh || !g[y * this.nw + x]) continue;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = { x: x * NAV, y: y * NAV }; }
    }
    return best;
  }
  private flow(to: Pt): Int32Array | null {
    const t = this.nearestFree(to);
    if (!t) return null;
    const start = (t.y / NAV) * this.nw + t.x / NAV;
    const key = String(start);
    const hit = this.flows.get(key);
    if (hit) return hit;
    const g = this.navGrid(), W = this.nw, H = this.nh;
    const d = new Int32Array(W * H).fill(INF);
    d[start] = 0;
    /* bucket queue: straight steps cost 5, diagonals 7 */
    let buckets: number[][] = [[start]];
    for (let c = 0; c < buckets.length; c++) {
      const b = buckets[c];
      if (!b) continue;
      for (const n of b) {
        if (d[n] !== c) continue;
        const x = n % W, y = (n - x) / W;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const m = ny * W + nx;
          if (!g[m] || (dx && dy && (!g[y * W + nx] || !g[ny * W + x]))) continue;
          const v = c + (dx && dy ? 7 : 5);
          if (v < d[m]) { d[m] = v; (buckets[v] ||= []).push(m); }
        }
      }
      buckets[c] = [];
    }
    buckets = [];
    if (this.flows.size > 60) this.flows.clear();
    this.flows.set(key, d);
    return d;
  }
  /* walking distance in world units, or Infinity */
  walkDist(from: Pt, to: Pt): number {
    const d = this.flow(to), a = this.nearestFree(from);
    if (!d || !a) return Infinity;
    const v = d[(a.y / NAV) * this.nw + a.x / NAV];
    return v === INF ? Infinity : (v / 5) * NAV;
  }
  private clearLine(a: Pt, b: Pt) {
    const n = Math.ceil(dist(a, b) / 10);
    for (let i = 1; i < n; i++) if (!this.walkable(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false;
    return true;
  }
  /* waypoints from → to; null when there is no way (a shut door) */
  path(from: Pt, to: Pt): Pt[] | null {
    const d = this.flow(to), a = this.nearestFree(from);
    if (!d || !a) return null;
    const W = this.nw;
    let c = (a.y / NAV) * W + a.x / NAV;
    if (d[c] === INF) return null;
    const cells: Pt[] = [a];
    while (d[c] > 0) {
      const x = c % W, y = (c - x) / W;
      let best = c;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= W || ny >= this.nh) continue;
        const m = ny * W + nx;
        if (d[m] >= d[best]) continue;
        if (dx && dy && (d[y * W + nx] === INF || d[ny * W + x] === INF)) continue;
        best = m;
      }
      if (best === c) break;
      c = best;
      cells.push({ x: (c % W) * NAV, y: Math.floor(c / W) * NAV });
    }
    /* pull the string tight */
    const out: Pt[] = [];
    let cur = from, i = 0;
    while (i < cells.length) {
      let j = i;
      while (j + 1 < cells.length && j - i < 24 && this.clearLine(cur, cells[j + 1])) j++;
      out.push(cells[j]);
      cur = cells[j];
      i = j + 1;
    }
    return out;
  }
}

const inside = (x: number, y: number, r: Rect) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
