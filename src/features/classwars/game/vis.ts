/* Class Wars — the visual copy of the world that every screen keeps (players' phones and the
   projector). It is fed by the host's events: boxes, gems, projectiles, zones and one-shot
   effects. The renderer drains `fx` every frame for particles, popups, shakes and sounds. */
import { BLASTER, PIXEL_PJ, WEAPONS, PJ_LOOK, isPixelPj } from './defs';
import { BOX_COOLDOWN_MS, byteToAim } from './constants';
import { t } from '../i18n';
import type { Moment } from './day';
import { hitsWall, paintCols, paintRows, type GameMap } from './map';
import { unrle } from './sim';
import type { Ev } from './sim';

/** readyAt > now: somebody opened it and it is grey until then. */
export interface VBox { id: number; x: number; y: number; born: number; readyAt: number }
export interface VGem { id: number; x: number; y: number; v: number; born: number; fx: number; fy: number; take?: { idx: number; at: number } }
export interface VProj { id: number; kind: number; x: number; y: number; vx: number; vy: number; range: number; dist: number; owner: number; born: number; local?: boolean }
export interface VZone { id: number; kind: number; x: number; y: number; r: number; born: number; until: number; owner: number }
export interface VTele { x: number; y: number; r: number; at: number; born: number; kind: number }
export interface PState { hurtAt: number; koAt: number; swingAt: number; swingAim: number; powerAt: number; spawnAt: number; spawnX: number; spawnY: number; blockAt: number; statusAt: number; status: string; launchAt: number }

export type Fxq =
  | { t: 'dmg'; idx: number; v: number; shield: boolean }
  | { t: 'ko'; idx: number; killer: number; lost: number }
  | { t: 'box'; idx: number; x: number; y: number; eff: number; param: number; dia: number; out: number }
  | { t: 'tired'; idx: number }
  | { t: 'nokey'; idx: number }
  | { t: 'overtime'; ms: number }
  | { t: 'day'; k: Moment; inMs: number; ms: number; place: boolean }
  | { t: 'finish'; idx: number; n: number; left: number }
  | { t: 'time'; ms: number }
  | { t: 'bucket'; idx: number; n: number }
  | { t: 'lock'; room: number; team: number }
  | { t: 'boing'; x: number; y: number }
  | { t: 'gem'; idx: number; v: number; x: number; y: number }
  | { t: 'boom'; x: number; y: number; r: number; kind: string }
  | { t: 'hit'; x: number; y: number; kind: number }
  | { t: 'ans'; idx: number; gain: number; streak: number }
  | { t: 'buy'; idx: number; up: number; lvl: number }
  | { t: 'tp'; idx: number; kind: string; x: number; y: number; fx: number; fy: number }
  | { t: 'power'; idx: number; ci: number }
  | { t: 'wave'; x: number; y: number; r: number; kind: number }
  | { t: 'cone'; idx: number; aim: number; r: number; kind: number }
  | { t: 'laser'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'grenade'; x1: number; y1: number; x2: number; y2: number }
  | { t: 'shoot'; idx: number; kind: number }
  | { t: 'reload'; idx: number }
  | { t: 'launch'; idx: number; v: number }
  | { t: 'status'; idx: number; s: string }
  | { t: 'block'; idx: number }
  | { t: 'costume'; idx: number; ci: number }
  | { t: 'weapon'; idx: number; w: number };

/** What is on (or about to start) in the school day; times are this device's clock. */
export interface VDay { k: Moment; from: number; until: number; x: number; y: number; r: number }

export class VisualWorld {
  map: GameMap;
  boxes = new Map<number, VBox>();
  gems = new Map<number, VGem>();
  projs = new Map<number, VProj>();
  zones: VZone[] = [];
  teles: VTele[] = [];
  ps = new Map<number, PState>();
  fx: Fxq[] = [];
  feed: { at: number; text: string; color: string }[] = [];
  myIdx = -1;
  /** Names for the feed. */
  nameOf: (idx: number) => string = (i) => `#${i}`;
  private localSeq = 0;
  /** Color Clash: cell owners (team + 1), cells changed since the renderer last looked, team totals. */
  paint: Uint8Array | null = null;
  paintDirty: number[] = [];
  paintAll = true;
  teamCells: number[] = [];
  day: VDay | null = null;
  /** Splash Recess: locked classrooms. */
  locks = new Map<number, { team: number; until: number }>();
  /** Sky Detention: the wanted player. */
  wanted = -1;

  constructor(map: GameMap) {
    this.map = map;
    if (map.kind === 'paint') this.paint = new Uint8Array(paintCols(map) * paintRows(map));
  }

  st(idx: number): PState {
    let s = this.ps.get(idx);
    if (!s) { s = { hurtAt: -1e9, koAt: -1e9, swingAt: -1e9, swingAim: 0, powerAt: -1e9, spawnAt: -1e9, spawnX: 0, spawnY: 0, blockAt: -1e9, statusAt: -1e9, status: '', launchAt: -1e9 }; this.ps.set(idx, s); }
    return s;
  }

  pushFeed(text: string, color = '#fff') {
    this.feed.unshift({ at: performance.now(), text, color });
    if (this.feed.length > 6) this.feed.length = 6;
  }

  loadFull(f: { boxes: number[][]; gems: number[][]; zones: number[][]; paint?: number[] | null; ts?: number[]; day?: (string | number)[] | null; locks?: (0 | number[])[]; wanted?: number }) {
    const now = performance.now();
    this.day = f.day ? { k: f.day[0] as Moment, from: now, until: now + (f.day[1] as number), x: f.day[2] as number, y: f.day[3] as number, r: f.day[4] as number } : null;
    this.locks.clear();
    f.locks?.forEach((l, i) => { if (l) this.locks.set(i, { team: l[0], until: now + l[1] }); });
    this.wanted = f.wanted ?? -1;
    if (this.paint && f.paint) { unrle(f.paint, this.paint); this.paintAll = true; }
    if (f.ts) this.teamCells = f.ts;
    this.boxes.clear();
    this.gems.clear();
    for (const [id, x, y, left] of f.boxes) this.boxes.set(id, { id, x, y, born: now - 2000, readyAt: left ? now + left : 0 });
    for (const [id, x, y, v] of f.gems) this.gems.set(id, { id, x, y, v, born: now - 2000, fx: x, fy: y });
    this.zones = f.zones.map(([id, kind, x, y, r, left, owner]) => ({ id, kind, x, y, r, born: now, until: now + left, owner }));
  }

  /** Cosmetic projectile for our own shot, shown before the host confirms it. */
  localShot(kind: number, x: number, y: number, aim: number, owner: number) {
    const w = isPixelPj(kind) ? WEAPONS[7] : WEAPONS[kind];
    if (!w || w.kind === 'melee' || w.kind === 'grenade') return;
    const angles = w.kind === 'spread' ? [-0.22, 0, 0.22] : [0];
    for (const off of angles) {
      const id = -(++this.localSeq);
      this.projs.set(id, { id, kind, x, y, vx: Math.cos(aim + off) * w.speed, vy: Math.sin(aim + off) * w.speed, range: w.range, dist: 0, owner, born: performance.now(), local: true });
    }
  }

  apply(events: Ev[]) {
    const now = performance.now();
    for (const e of events) {
      const k = e[0] as string;
      const n = (i: number) => e[i] as number;
      switch (k) {
        case 'pj': {
          const owner = n(6);
          if (owner === this.myIdx && (n(2) < 20 || isPixelPj(n(2)))) {
            // replace our cosmetic copy (closest local projectile of that kind)
            let best: VProj | null = null;
            for (const p of this.projs.values()) if (p.local && p.kind === n(2) && (!best || p.born < best.born)) best = p;
            if (best) { this.projs.delete(best.id); }
          }
          const a = byteToAim(n(5));
          const sp = n(7);
          this.projs.set(n(1), { id: n(1), kind: n(2), x: n(3), y: n(4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, range: n(8), dist: 0, owner, born: now });
          if (owner !== this.myIdx) this.fx.push({ t: 'shoot', idx: owner, kind: n(2) });
          break;
        }
        case 'ph': {
          const p = this.projs.get(n(1));
          this.projs.delete(n(1));
          this.fx.push({ t: 'hit', x: n(2), y: n(3), kind: p?.kind ?? 0 });
          break;
        }
        case 'rf': {
          const p = this.projs.get(n(1));
          if (p) {
            const a = byteToAim(n(5)), sp = Math.hypot(p.vx, p.vy);
            p.x = n(3); p.y = n(4); p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp; p.dist = 0; p.owner = n(2);
          }
          this.fx.push({ t: 'block', idx: n(2) });
          break;
        }
        case 'sw': { const s = this.st(n(1)); s.swingAt = now; s.swingAim = byteToAim(n(2)); this.fx.push({ t: 'shoot', idx: n(1), kind: 1 }); break; }
        case 'gr': this.fx.push({ t: 'grenade', x1: n(2), y1: n(3), x2: n(4), y2: n(5) }); this.teles.push({ x: n(4), y: n(5), r: WEAPONS[6].radius, at: now + 700, born: now, kind: 1 }); break;
        case 'ex': this.fx.push({ t: 'boom', x: n(1), y: n(2), r: n(3), kind: e[4] as string }); break;
        case 'tg': this.teles.push({ x: n(1), y: n(2), r: n(3), at: now + n(4), born: now, kind: n(5) }); break;
        case 'kb': {
          // a launch (high %): the renderer draws a speed trail and a ring for a moment
          const v = Math.hypot(n(2), n(3));
          if (v > 850) { this.st(n(1)).launchAt = now; this.fx.push({ t: 'launch', idx: n(1), v }); }
          break;
        }
        case 'dm': this.st(n(1)).hurtAt = now; this.fx.push({ t: 'dmg', idx: n(1), v: n(2), shield: n(4) === 1 }); break;
        case 'bk': this.st(n(1)).blockAt = now; this.fx.push({ t: 'block', idx: n(1) }); break;
        case 'ko': {
          this.st(n(1)).koAt = now;
          this.fx.push({ t: 'ko', idx: n(1), killer: n(2), lost: n(3) });
          const killer = n(2);
          const kn = this.nameOf(killer), vn = this.nameOf(n(1));
          this.pushFeed(killer >= 0 && killer !== n(1) ? (killer === this.myIdx ? t(`You knocked out ${vn}`, `Noqueaste a ${vn}`) : t(`${kn} knocked out ${vn}`, `${kn} noqueó a ${vn}`)) : t(`${vn} is out`, `${vn} quedó fuera de combate`), killer === this.myIdx ? '#ffd60a' : n(1) === this.myIdx ? '#ff6b6b' : '#fff');
          break;
        }
        case 'tp': {
          const s = this.st(n(1));
          const kind = e[5] as string;
          if (kind === 'spawn') { s.spawnAt = now; s.spawnX = n(2); s.spawnY = n(3); }
          this.fx.push({ t: 'tp', idx: n(1), kind, x: n(2), y: n(3), fx: n(6), fy: n(7) });
          break;
        }
        case 'gm': this.gems.set(n(1), { id: n(1), x: n(2), y: n(3), v: n(4), born: now, fx: n(5), fy: n(6) }); break;
        case 'gc': {
          const g = this.gems.get(n(1));
          if (g) g.take = { idx: n(2), at: now };
          this.fx.push({ t: 'gem', idx: n(2), v: n(3), x: g?.x ?? 0, y: g?.y ?? 0 });
          break;
        }
        case 'bx': this.boxes.set(n(1), { id: n(1), x: n(2), y: n(3), born: now, readyAt: 0 }); break;
        case 'bo': {
          const b = this.boxes.get(n(1));
          if (b) b.readyAt = now + BOX_COOLDOWN_MS;
          this.fx.push({ t: 'box', idx: n(2), x: b?.x ?? 0, y: b?.y ?? 0, eff: n(3), param: n(4), dia: n(5) || 0, out: n(6) ?? 0 });
          break;
        }
        case 'ne': this.fx.push({ t: 'tired', idx: n(1) }); break;
        case 'nk': if (n(1) === this.myIdx) this.fx.push({ t: 'nokey', idx: n(1) }); break;
        case 'ot': this.fx.push({ t: 'overtime', ms: n(1) }); this.pushFeed(t('Level! 30 seconds of overtime', '¡Empate! 30 segundos más'), '#ffd60a'); break;
        case 'sd': {
          const k = e[1] as Moment, from = now + n(2);
          this.day = { k, from, until: from + n(3), x: n(4), y: n(5), r: n(6) };
          this.fx.push({ t: 'day', k, inMs: n(2), ms: n(3), place: n(6) > 0 });
          break;
        }
        case 'fi': {
          const who = this.nameOf(n(1));
          this.fx.push({ t: 'finish', idx: n(1), n: n(2), left: n(3) });
          this.pushFeed(t(`${who} made it! (#${n(2)})`, `¡${who} llegó! (#${n(2)})`), '#ffd23f');
          break;
        }
        case 'mt': this.fx.push({ t: 'time', ms: n(1) }); this.pushFeed(t('One more minute', 'Un minuto más'), '#7dff9a'); if (this.day?.k === 'bell') this.day = null; break;
        case 'bk2': this.fx.push({ t: 'bucket', idx: n(1), n: n(2) }); break;
        case 'lk': this.locks.set(n(1), { team: n(2), until: now + n(3) }); this.fx.push({ t: 'lock', room: n(1), team: n(2) }); break;
        case 'wd': this.wanted = n(1); break;
        case 'zn': this.zones.push({ id: n(1), kind: n(2), x: n(3), y: n(4), r: n(5), born: now, until: now + n(6), owner: n(7) }); break;
        case 'st': { const s = this.st(n(1)); s.statusAt = now; s.status = e[2] as string; this.fx.push({ t: 'status', idx: n(1), s: e[2] as string }); break; }
        case 'rv': break;
        case 'cs': this.fx.push({ t: 'costume', idx: n(1), ci: n(2) }); break;
        case 'wp': this.fx.push({ t: 'weapon', idx: n(1), w: n(2) }); break;
        case 'wb': this.fx.push({ t: 'buy', idx: n(1), up: -1, lvl: n(2) }); break;
        case 'rl': this.fx.push({ t: 'reload', idx: n(1) }); break;
        case 'pw': this.st(n(1)).powerAt = now; this.fx.push({ t: 'power', idx: n(1), ci: n(2) }); break;
        case 'wave': this.fx.push({ t: 'wave', x: n(1), y: n(2), r: n(3), kind: n(4) }); break;
        case 'cone': this.fx.push({ t: 'cone', idx: n(1), aim: byteToAim(n(2)), r: n(3), kind: n(4) }); break;
        case 'lz': this.fx.push({ t: 'laser', x1: n(1), y1: n(2), x2: n(3), y2: n(4) }); break;
        case 'an': this.fx.push({ t: 'ans', idx: n(1), gain: n(2), streak: n(3) }); break;
        case 'by': this.fx.push({ t: 'buy', idx: n(1), up: n(2), lvl: n(3) }); break;
        case 'pd':
          if (this.paint) for (let i = 1; i + 1 < e.length; i += 2) { this.paint[n(i)] = n(i + 1); this.paintDirty.push(n(i)); }
          break;
        case 'ts': this.teamCells = (e.slice(1) as number[]); break;
      }
    }
  }

  /** Advance cosmetic things (projectiles fly locally between events). */
  update(dt: number) {
    const now = performance.now();
    for (const p of this.projs.values()) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.dist += Math.hypot(p.vx, p.vy) * dt;
      const pierce = p.kind === 4;
      if (p.dist > p.range + 40 || (!pierce && hitsWall(this.map, p.x, p.y + 18, 4) && now - p.born > 30) || now - p.born > 2500) {
        this.projs.delete(p.id);
        if (p.local) this.fx.push({ t: 'hit', x: p.x, y: p.y, kind: p.kind });
      }
    }
    for (const g of this.gems.values()) if (g.take && now - g.take.at > 380) this.gems.delete(g.id);
    if (this.zones.length) this.zones = this.zones.filter((z) => z.until > now);
    if (this.day && now > this.day.until) this.day = null;
    if (this.teles.length) this.teles = this.teles.filter((t) => t.at > now - 50);
  }
}

/** Trail / hit colour per projectile kind. */
export const PROJ_LOOK: Record<number, { color: string; r: number }> = {
  0: { color: '#ffffff', r: 6 },
  2: { color: '#7fdcff', r: 9 },
  3: { color: '#ff7aa8', r: 10 },
  4: { color: '#d7ff3a', r: 7 },
  5: { color: '#cfd8dc', r: 5 },
  ...Object.fromEntries(Object.entries(PJ_LOOK).map(([k, v]) => [k, { color: v.color, r: 11 }])),
  ...Object.fromEntries(BLASTER.map((b, i) => [PIXEL_PJ + i, { color: b.color, r: 8 }])),
};
