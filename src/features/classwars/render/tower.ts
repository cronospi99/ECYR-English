/* Class Wars — drawing for Top of the Class: the academy's storeys one over another (wall, windows,
   furniture), the terrace, the open sky up to the stars, and everything you can stand on. Storeys and
   ledges are baked once per scale and reused. */
import { rng } from '../game/constants';
import { CLIMB_WALL, STOREY_H, STOREY_M, platAt, type StoreyKind } from '../game/climb';
import type { GameMap, Plat } from '../game/map';
import type { VisualWorld } from '../game/vis';
import { INK } from './sprites';
import { SMART } from '@/features/smartart/pieces';
import { FLOOR_H, hills, storey } from '@/features/smartart/rooms';
import { LEDGE_PAD, ledge, summit } from '@/features/smartart/ledges';

type G = CanvasRenderingContext2D;
interface Baked { c: HTMLCanvasElement; x: number; y: number; w: number; h: number }
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
/** Sky colours by height: street, afternoon, dusk, night, space (top and bottom of the screen). */
const SKY: [number, number[], number[]][] = [
  [0, [111, 195, 242], [214, 240, 252]], [0.5, [86, 160, 236], [255, 224, 190]], [0.68, [92, 84, 196], [255, 158, 128]], [0.84, [30, 26, 104], [120, 72, 178]], [1, [12, 12, 56], [44, 30, 112]],
];

export class TowerStage {
  private map: GameMap;
  private rooms = new Map<string, HTMLCanvasElement>();
  private ledges = new Map<string, Baked>();
  private s = 0;
  private stars: number[][] = [];
  private clouds: number[][] = [];
  constructor(map: GameMap) {
    this.map = map;
    const R = rng(map.seed ^ 0x3c1d);
    for (let i = 0; i < 170; i++) this.stars.push([R(), R(), 1 + R() * 2.2, R() * 6.3]);
    for (let i = 0; i < 26; i++) this.clouds.push([R() * 1.6 - 0.3, R(), 0.6 + R() * 1.1, 0.25 + R() * 0.45]);
  }

  /** The sky for the height of the camera (screen space, before the world transform). */
  sky(g: G, w: number, h: number, camX: number, camY: number, z: number, now: number) {
    const t = this.map.tower!, k = Math.max(0, Math.min(1, (t.ground - camY) / (t.ground - t.summit)));
    let i = 1; while (i < SKY.length - 1 && SKY[i][0] < k) i++;
    const [k0, a0, b0] = SKY[i - 1], [k1, a1, b1] = SKY[i], q = (k - k0) / (k1 - k0);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(mix(a0, a1, q))); gr.addColorStop(1, css(mix(b0, b1, q)));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const night = Math.max(0, Math.min(1, (k - 0.6) / 0.25));
    if (night > 0) {
      for (const [sx, sy, r, ph] of this.stars) {
        const y = ((((sy * h * 1.4 - camY * 0.04 * z) % (h * 1.4)) + h * 1.4) % (h * 1.4));
        g.globalAlpha = night * (0.45 + 0.55 * Math.abs(Math.sin(now * 0.0012 + ph)));
        g.fillStyle = '#fff'; g.beginPath(); g.arc(sx * w, y, r, 0, 7); g.fill();
      }
      // a big moon near the top
      g.globalAlpha = night ** 3; const mx = w * 0.82, my = h * (0.2 + (1 - k) * 1.6), mr = Math.min(w, h) * 0.13;
      const gl = g.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.6); gl.addColorStop(0, 'rgba(255,240,200,0.5)'); gl.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gl; g.fillRect(mx - mr * 3, my - mr * 3, mr * 6, mr * 6);
      g.fillStyle = '#fff4d2'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill(); g.fillStyle = 'rgba(222,196,140,0.55)'; for (const [dx, dy, r] of [[-0.35, -0.2, 0.2], [0.25, 0.3, 0.26], [0.35, -0.35, 0.12]]) { g.beginPath(); g.arc(mx + dx * mr, my + dy * mr, r * mr, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    // hills by the street, sinking as you climb
    const base = h * 0.92 + (t.ground - camY) * 0.10 * z;
    if (base < h + 460) { g.save(); g.translate(0, base - 420); hills(g, w, 420, this.map.seed % 7); g.fillStyle = '#5f9f66'; g.fillRect(0, 419, w, h); g.restore(); }
    // clouds at several depths
    g.fillStyle = `rgba(255,255,255,${0.75 - night * 0.5})`;
    const span = h * 2.2;
    for (const [cx, cy, s, d] of this.clouds) {
      if (k < 0.04 && d > 0.4) continue;
      const x = cx * w - (camX - this.map.w / 2) * d * 0.4 * z + Math.sin(now * 0.00008 + cx * 9) * 30, y = ((((cy * span - camY * d * 0.5 * z) % span) + span) % span) - h * 0.4, q2 = s * Math.max(0.8, z);
      if (y < -90 || y > h + 90) continue;
      g.beginPath(); for (const [dx, dy, r] of [[0, 0, 26], [32, -13, 34], [68, -2, 26], [36, 8, 26]]) { g.moveTo(x + (dx + r) * q2, y + dy * q2); g.arc(x + dx * q2, y + dy * q2, r * q2, 0, 7); } g.fill();
    }
  }

  /** One storey's wall and furniture, washed so the ledges and the players stand out. */
  private room(i: number, S: number) {
    const k = Math.min(1.25, S), kind = this.map.tower!.kinds[i], key = `${i}@${k}`;
    let c = this.rooms.get(key);
    if (c) { this.rooms.delete(key); this.rooms.set(key, c); return c; }
    if (this.rooms.size > 4) this.rooms.delete(this.rooms.keys().next().value!);
    const w = this.map.w - CLIMB_WALL * 2;
    c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(STOREY_H * k);
    const g = c.getContext('2d')!; g.scale(k, k);
    // drawn a bit lower: its own floor hides behind the real one
    g.save(); g.translate(0, FLOOR_H - 4); storey(g, kind as Exclude<StoreyKind, 'sky'>, w, STOREY_H, (this.map.seed % 97) + i * 3, { open: kind === 'terrace' }); g.restore();
    if (kind !== 'terrace') {
      g.fillStyle = kind === 'cinema' ? 'rgba(48,20,30,0.25)' : 'rgba(255,248,243,0.46)'; g.fillRect(0, 0, w, STOREY_H);
      const sh = g.createLinearGradient(0, 26, 0, 120); sh.addColorStop(0, 'rgba(50,25,30,0.35)'); sh.addColorStop(1, 'rgba(50,25,30,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, 120);
    }
    this.rooms.set(key, c);
    return c;
  }

  private ledge(p: Plat, S: number, wall: boolean): Baked {
    const k = p.k ?? 'floor', key = `${k}|${p.w}|${p.v}|${wall ? 1 : 0}`;
    let b = this.ledges.get(key);
    if (b) return b;
    const [l, t, r, bt] = LEDGE_PAD[k], w = p.w + l + r, h = t + bt;
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(w * S); c.height = Math.ceil(h * S); return c; };
    const a = mk(), ga = a.getContext('2d')!; ga.scale(S, S); ga.translate(l, t); ledge(ga, k, p.w, k === 'floor' && !wall ? -1 : p.v);
    const c = mk(), g = c.getContext('2d')!;
    if (wall) { g.shadowColor = 'rgba(50,22,26,0.30)'; g.shadowOffsetX = 5 * S; g.shadowOffsetY = 8 * S; }
    g.drawImage(a, 0, 0);
    b = { c, x: -l, y: -t, w, h };
    this.ledges.set(key, b);
    return b;
  }

  draw(g: G, S: number, x0: number, x1: number, y0: number, y1: number, clock = 0) {
    if (S !== this.s) { this.ledges.clear(); this.s = S; }
    const t = this.map.tower!, W = this.map.w, inside = t.kinds.indexOf('terrace');
    for (let i = 0; i < t.floors; i++) {
      const y = t.ground - i * STOREY_H, top = y - STOREY_H;
      if (top > y1 || y + 60 < y0) continue;
      if (t.kinds[i] === 'sky') { this.ropes(g, i, y, top); continue; }
      g.drawImage(this.room(i, S), CLIMB_WALL, top, W - CLIMB_WALL * 2, STOREY_H);
      if (i < inside) for (const x of [0, W - CLIMB_WALL]) {
        // the building's outer columns
        const c = g.createLinearGradient(x, 0, x + CLIMB_WALL, 0); c.addColorStop(0, SMART.redLo); c.addColorStop(0.35, SMART.red); c.addColorStop(0.6, SMART.redHi); c.addColorStop(1, SMART.redLo);
        g.fillStyle = c; g.fillRect(x, top, CLIMB_WALL, STOREY_H + 1);
        g.fillStyle = 'rgba(40,5,5,0.35)'; for (let q = top + 60; q < y; q += 120) { g.fillRect(x, q, CLIMB_WALL, 5); for (const d of [10, CLIMB_WALL - 10]) { g.beginPath(); g.arc(x + d, q - 12, 3, 0, 7); g.fill(); } }
        g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, top); g.lineTo(x, y); g.moveTo(x + CLIMB_WALL, top); g.lineTo(x + CLIMB_WALL, y); g.stroke();
      }
    }
    // the street under the tower
    if (y1 > t.ground) { g.fillStyle = '#6b6664'; g.fillRect(-600, t.ground + 12, W + 1200, 400); g.fillStyle = '#d9d3cc'; g.fillRect(-600, t.ground + 2, W + 1200, 12); }
    // metres on the wall of every floor
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '900 34px Inter, system-ui, sans-serif'; g.lineJoin = 'round';
    for (const p of this.map.plats) {
      if (p.y > y1 + 160 || p.y < y0 - 160) continue;
      const q = platAt(p, clock);
      if (q.x > x1 + 40 || q.x + p.w < x0 - 40) continue;
      const floor = Math.round((t.ground - p.y) / STOREY_H), b = this.ledge(p, S, p.k === 'floor' ? floor <= inside : floor < 0 || p.y > t.ground - inside * STOREY_H);
      g.drawImage(b.c, q.x + b.x, q.y + b.y, b.w, b.h);
      if (p.floor && floor > 0) {
        const txt = `${floor * STOREY_M} m`; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText(txt, CLIMB_WALL + 18, p.y - 14); g.fillStyle = '#ffd23f'; g.fillText(txt, CLIMB_WALL + 18, p.y - 14);
      }
    }
    if (y0 < t.summit) { g.save(); g.translate(W / 2, t.summit); const gl = g.createRadialGradient(0, -130, 20, 0, -130, 260); gl.addColorStop(0, 'rgba(255,225,130,0.75)'); gl.addColorStop(1, 'rgba(255,225,130,0)'); g.fillStyle = gl; g.fillRect(-270, -400, 540, 400); summit(g); g.restore(); }
  }

  /** Open sky: ropes with little flags at both sides (they also show where you cannot go past). */
  private ropes(g: G, i: number, y: number, top: number) {
    const C = [SMART.red, '#ffffff', SMART.petrol, '#f2b632', SMART.olive];
    for (const [n, x] of [CLIMB_WALL - 8, this.map.w - CLIMB_WALL + 8].entries()) {
      g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(x, top); g.lineTo(x, y); g.stroke(); g.strokeStyle = '#e8dcc6'; g.lineWidth = 2; g.stroke();
      for (let q = 0; q < 8; q++) { const fy = top + 45 + q * 90, s = n ? -1 : 1; g.beginPath(); g.moveTo(x, fy); g.lineTo(x + s * 34, fy + 13); g.lineTo(x, fy + 28); g.closePath(); g.fillStyle = C[(q + i * 3) % C.length]; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
    }
  }

  paint(_g: G, _v: VisualWorld, _a: number, _b: number, _c: number, _d: number) { /* nothing to paint here */ }
}
