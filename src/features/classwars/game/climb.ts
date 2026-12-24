/* Class Wars — Top of the Class: a tower to climb. The academy's storeys one over another, then the
   terrace and the open sky up to the summit. Every storey starts with a full-width floor you jump
   up through, so a fall never costs more than one storey. The map comes from a seed like the others;
   ledges can be soft (they bounce you) or move, always as a function of the match clock, so the
   teacher's screen and every phone see them in the same place. */
import { GRAVITY, JUMP_V, KB_HW, KB_SPEED, rng } from './constants';
import type { GameMap, Plat } from './map';
import type { Sim, SimPlayer } from './sim';

export const CLIMB_W = 1400;
/** Height of a storey and the walls' inner side. */
export const STOREY_H = 720;
export const CLIMB_WALL = 44;
/** Metres a storey counts for. */
export const STOREY_M = 50;
/** Extra metres for the first three on the summit, and how many arrivals end the match. */
export const SUMMIT_BONUS = [30, 20, 10] as const;
export const SUMMIT_ENDS = 3;
/** Energy a jump costs (walking costs the same as in the other modes). */
export const JUMP_ENERGY = 180;
export const BOUNCE_V = 1180;
export const CLIMB_MAX_JUMPS = 2;

/** What a ledge is (see smartart/ledges). `pouf` bounces; `lift` and `plane` move. */
export type LedgeKind = 'floor' | 'desk' | 'shelf' | 'sign' | 'books' | 'screen' | 'planter' | 'pouf' | 'lift' | 'cloud' | 'balloon' | 'plane';
export type StoreyKind = 'reception' | 'study' | 'classroom' | 'library' | 'cinema' | 'terrace' | 'sky';
export interface Tower { floors: number; ground: number; summit: number; kinds: StoreyKind[] }

/** How many storeys a match of these minutes gets (a good climber needs about 25 s for each). */
export const climbFloors = (minutes: number) => Math.max(8, Math.min(28, Math.round(4 + minutes * 2.4)));
export const storeyOf = (t: Tower, y: number) => Math.max(0, Math.min(t.floors, Math.floor((t.ground - y + 2) / STOREY_H)));
export const metres = (t: Tower, y: number) => Math.max(0, Math.min(t.floors * STOREY_M, Math.floor(((t.ground - y) / STOREY_H) * STOREY_M)));

const INDOOR: StoreyKind[] = ['reception', 'study', 'classroom', 'library', 'cinema'];
const INSIDE: LedgeKind[] = ['desk', 'shelf', 'sign', 'books', 'screen', 'planter', 'desk', 'shelf'];
const OUTSIDE: LedgeKind[] = ['cloud', 'balloon', 'books', 'cloud', 'balloon'];
const WIDTH: Record<LedgeKind, number> = { floor: 0, desk: 190, shelf: 200, sign: 180, books: 150, screen: 170, planter: 170, pouf: 110, lift: 160, cloud: 190, balloon: 150, plane: 170 };
const THICK: Record<LedgeKind, number> = { floor: 26, desk: 16, shelf: 14, sign: 58, books: 44, screen: 92, planter: 44, pouf: 52, lift: 40, cloud: 46, balloon: 16, plane: 30 };

export function generateTower(seed: number, floors: number): GameMap {
  const R = rng(seed);
  const n = Math.max(4, Math.min(28, floors | 0));
  const W = CLIMB_W, H = 460 + n * STOREY_H + 60, ground = H - 60;
  const inside = Math.max(3, Math.round(n * 0.6));
  const first = Math.floor(R() * 4); // which room comes after the reception
  const kinds: StoreyKind[] = [];
  for (let i = 0; i < n; i++) kinds.push(i === 0 ? 'reception' : i < inside ? INDOOR[1 + ((first + i - 1) % 4)] : i === inside ? 'terrace' : 'sky');
  const map: GameMap = { seed, kind: 'climb', size: n, rooms: [], plats: [], w: W, h: H, props: [], colliders: [], ponds: [], paths: [], burrows: [], bushes: [], grid: new Map(), tower: { floors: n, ground, summit: ground - n * STOREY_H, kinds } };
  const add = (k: LedgeKind, cx: number, y: number, o: Partial<Plat> = {}) => {
    const w = k === 'floor' ? W - CLIMB_WALL * 2 : o.w ?? WIDTH[k];
    const x = Math.max(CLIMB_WALL + 6, Math.min(W - CLIMB_WALL - 6 - w, Math.round(cx - w / 2)));
    const p: Plat = { x: k === 'floor' ? CLIMB_WALL : x, y: Math.round(y), h: THICK[k], thin: true, v: Math.floor(R() * 60), ...o, w, k };
    if (k === 'pouf') p.bounce = BOUNCE_V;
    if (k === 'lift') p.mv = { dx: 0, dy: 44, T: 4200 + R() * 1200, ph: R() * 6.28 };
    if (k === 'plane') p.mv = { dx: 84, dy: 0, T: 4800 + R() * 1600, ph: R() * 6.28 };
    map.plats.push(p);
    return p;
  };
  const spare: Plat[] = []; // the other way: dropped again where the route needs the place
  let cx = W / 2 + (R() - 0.5) * 500, dir = R() < 0.5 ? -1 : 1;
  for (let i = 0; i <= n; i++) {
    const y0 = ground - i * STOREY_H;
    add('floor', W / 2, y0, { floor: true });
    if (i === n) break;
    const t = i / Math.max(1, n - 1), out = i > inside || (i === inside && n > inside);
    const steps = Math.round(STOREY_H / (122 + 48 * t)) - 1; // first storeys: one jump; near the sky: two
    const rise = STOREY_H / (steps + 1);
    let last: LedgeKind = 'floor';
    for (let s = 1; s <= steps; s++) {
      // the route: every ledge is within a comfortable jump of the one before
      const special: number = i > 0 && last !== 'lift' && last !== 'plane' && last !== 'pouf' ? R() : 1;
      const k: LedgeKind = special < 0.13 ? 'pouf' : special < 0.13 + 0.16 * (0.5 + t) ? (out ? 'plane' : 'lift') : (out ? OUTSIDE : INSIDE)[Math.floor(R() * (out ? OUTSIDE : INSIDE).length)];
      const reach = (k === 'plane' ? 130 : 165) + R() * (60 + 60 * t);
      if (R() < 0.3) dir = -dir;
      if (cx + dir * reach > W - 170 || cx + dir * reach < 170) dir = -dir;
      cx += dir * reach;
      const y = y0 - rise * s + (R() - 0.5) * 16;
      const p = add(k, cx, y, { w: Math.round(WIDTH[k] * (1.06 - 0.24 * t)) });
      cx = p.x + p.w / 2;
      const hit = spare.find((q) => Math.abs(q.y - p.y) < 90 && q.x < p.x + p.w + 30 && q.x + q.w > p.x - 30);
      if (hit) map.plats.splice(map.plats.indexOf(hit), 1);
      last = k;
      // now and then another way to go, on the other side
      if (R() < 0.55) {
        const ox = cx + (cx > W / 2 ? -1 : 1) * (300 + R() * 130);
        const set = out ? OUTSIDE : INSIDE, k2 = R() < 0.15 ? 'pouf' : set[Math.floor(R() * set.length)];
        if (ox > 150 && ox < W - 150) spare.push(add(k2, ox, y + (R() - 0.5) * 50, { w: Math.round(WIDTH[k2] * 0.95) }));
      }
    }
  }
  for (let i = 0; i < 12; i++) map.burrows.push({ id: i, x: 120 + ((i * 5) % 12) * ((W - 240) / 11), y: ground - 2 });
  return map;
}

/** Where a platform is at a moment of the match (`oy`: its top one step before). */
export function platAt(p: Plat, now: number): { x: number; y: number } {
  if (!p.mv) return p;
  const a = Math.sin((now / p.mv.T) * Math.PI * 2 + p.mv.ph);
  return { x: p.x + p.mv.dx * a, y: p.y + p.mv.dy * a };
}

/** The ledge under these feet (a few px of tolerance: phones report a moment late). */
export function support(map: GameMap, x: number, y: number, now: number, tol = 5): Plat | null {
  for (const p of map.plats) {
    if (Math.abs(p.y - y) > 60) continue;
    const q = platAt(p, now);
    if (x + KB_HW > q.x && x - KB_HW < q.x + p.w && Math.abs(q.y - y) <= (p.mv ? tol + 14 : tol)) return p;
  }
  return null;
}

/* ----------------------------------------------------------------- bots */
const JUMP_1 = (JUMP_V * JUMP_V) / (2 * GRAVITY), V2 = JUMP_V * 0.92, JUMP_2 = JUMP_1 + (V2 * V2) / (2 * GRAVITY);
/** Seconds in the air until landing `rise` px higher, with one or two jumps (0 = not enough). */
export function airTime(rise: number, jumps: 1 | 2) {
  const top = jumps === 1 ? JUMP_1 : JUMP_2;
  if (rise > top - 8) return 0;
  return JUMP_V / GRAVITY + (jumps === 2 ? V2 / GRAVITY : 0) + Math.sqrt((2 * (top - rise)) / GRAVITY);
}

/** Pick the next ledge up, walk under its edge, jump (twice if it is far) and steer onto it. */
export function climbThink(sim: Sim, p: SimPlayer) {
  const b = p.brain!, body = p.body, m = sim.map, R = sim.rand;
  if (!body) return;
  const mul = Math.max(0.4, sim.speedMul(p));
  const on = body.ground ? support(m, p.x, p.y, sim.now) : null;
  const boing = body.boing === body.t ? support(m, p.x, p.y, sim.now) : null; // just thrown up by a soft one
  // looks where to go next before jumping again, as people do (longer for the easy ones)
  if (on) {
    const i = m.plats.indexOf(on);
    if (b.at !== i) { b.at = i; b.rest = sim.now + sim.bot.rest[0] + R() * (sim.bot.rest[1] - sim.bot.rest[0]); }
    if (sim.now < b.rest) { p.mx = 0; b.plan = Math.max(b.plan ?? 0, b.rest + 3000); return; }
  }
  const from = on ?? boing;
  if (from && (boing || b.nx === undefined || sim.now > b.plan || m.plats[b.nx] === from || (sim.now > b.plan - 3000 && platAt(m.plats[b.nx], sim.now).y > p.y - 20))) {
    // the same ledge failed a couple of times: leave it for a while
    if (b.nx !== undefined && from === m.plats[b.nx]) b.miss = 0;
    else if (b.nx !== undefined && ++b.miss >= 2) { b.ban = b.nx; b.miss = 0; }
    b.miss ??= 0;
    let best = -1e9, bi = -1;
    m.plats.forEach((q, i) => {
      const up = p.y - q.y, rise = Math.max(1, up - (boing ? 110 : 0)); // a bounce goes higher than a jump
      if (i === b.ban || up < 50 || rise > JUMP_2 - 38 - (q.mv?.dy ?? 0)) return;
      const c = platAt(from, sim.now), l = boing ? p.x : Math.max(c.x, m.w * 0.04), r = boing ? p.x : c.x + from.w;
      const gap = Math.max(0, q.x - r, l - (q.x + q.w)) + (q.mv?.dx ?? 0);
      if (gap > airTime(rise, 2) * KB_SPEED * mul * 0.8) return;
      const near = Math.max(0, q.x - p.x, p.x - (q.x + q.w));
      let box = 0;
      if (p.keys > 0) for (const bo of sim.boxes.values()) if (bo.readyAt < sim.now && Math.abs(bo.y - q.y) < 6 && bo.x > q.x && bo.x < q.x + q.w) box = 130;
      const score = up * 0.9 - near * 0.35 - gap * 0.6 + box + (q.bounce ? 90 : 0) + R() * 120;
      if (score > best) { best = score; bi = i; }
    });
    if (bi < 0) {
      // a dead end: hop to a ledge beside or a little below and go on from there
      let bd = 1e9;
      m.plats.forEach((q, i) => {
        const down = q.y - p.y, d = Math.max(0, q.x - p.x, p.x - q.x - q.w);
        if (q === from || down < -50 || down > 260 || d > 380) return;
        const c = d + Math.abs(down) + R() * 150;
        if (c < bd) { bd = c; bi = i; }
      });
      b.ban = m.plats.indexOf(from); // and do not come straight back
    }
    if (bi < 0) p.downQ = true; // nothing around: just drop
    if (bi >= 0) { b.nx = bi; b.plan = sim.now + 4000; }
  }
  const tgt = b.nx !== undefined ? m.plats[b.nx] : null;
  p.mx = 0;
  if (!tgt) return;
  const q = platAt(tgt, sim.now), rise = p.y - q.y, mid = q.x + tgt.w / 2;
  if (on) {
    // the spot of this ledge nearest to the target
    const c = platAt(on, sim.now), lo = c.x + 6, hi = c.x + on.w - 6;
    const inset = Math.min(40, tgt.w / 3);
    const want = p.x < q.x + inset ? q.x + inset : p.x > q.x + tgt.w - inset ? q.x + tgt.w - inset : p.x;
    const go = Math.max(lo, Math.min(hi, want));
    if (Math.abs(go - p.x) > 14) p.mx = Math.sign(go - p.x);
    else if (rise < -20 && p.x > q.x && p.x < q.x + tgt.w) p.downQ = true; // right below: drop through
    else { p.jumpQ = true; p.mx = Math.abs(mid - p.x) > 20 ? Math.sign(mid - p.x) : 0; }
  } else {
    if (Math.abs(mid - p.x) > Math.min(26, tgt.w / 5)) p.mx = Math.sign(mid - p.x);
    const gap = Math.max(0, q.x - p.x, p.x - q.x - tgt.w);
    // the second jump: near the top of the first one, when it is needed
    if (body.air > 0 && body.vy > -50 && rise > -30 && (rise > 4 || gap > 60)) p.jumpQ = true;
  }
}
