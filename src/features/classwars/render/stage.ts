/* Class Wars — drawing for the side-view modes: Sky Detention (academy floors floating in a starry
   night, with their furniture on top), Splash Recess (white blocks to paint inside the academy's
   storeys) and the spawn pedestal. */
import { PAINT_CELL, TEAM_COLORS, TEAM_DARK, TILE, rng } from '../game/constants';
import { paintCols, paintRows, type GameMap, type Plat } from '../game/map';
import type { VisualWorld } from '../game/vis';
import { INK, propSprite } from './sprites';
import { SMART, floor } from '@/features/smartart/pieces';
import { storey, type Storey } from '@/features/smartart/rooms';
import type { PropKind } from '../game/map';
import { platAt } from '../game/climb';

type G = CanvasRenderingContext2D;

/* ------------------------------------------------------------ knockback */
export class Stage {
  private map: GameMap;
  private cache = new Map<string, HTMLCanvasElement>();
  private s = 0;
  constructor(map: GameMap) { this.map = map; }

  private stars: [number, number, number, number, number][] = [];
  private ghosts: [number, number, number, number][] = [];

  /** Screen-space sky with parallax (call before the world transform). */
  sky(g: G, w: number, h: number, camX: number, camY: number, z: number, now: number) {
    if (this.map.tiles) return this.inside(g, w, h, camX, camY, z);
    if (!this.stars.length) {
      const R = rng(this.map.seed ^ 0x5f3a);
      // x, y in a 1600×1000 tile, size, layer (parallax), twinkle phase
      for (let i = 0; i < 230; i++) this.stars.push([R() * 1600, R() * 1000, R() < 0.12 ? 2 : R() < 0.45 ? 1 : 0, R() < 0.5 ? 0 : 1, R() * 6.3]);
      for (let i = 0; i < 9; i++) this.ghosts.push([R() * 2400, 120 + R() * 700, 160 + R() * 240, Math.floor(R() * 4)]);
    }
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#16187a'); gr.addColorStop(0.45, '#2a2fd0'); gr.addColorStop(1, '#5a43d6');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // soft violet glow drifting with the camera
    const gx = w * 0.7 - camX * 0.03, gy = h * 0.35 - camY * 0.03, gR = Math.max(w, h) * 0.55;
    const ng = g.createRadialGradient(gx, gy, 0, gx, gy, gR);
    ng.addColorStop(0, 'rgba(190,120,255,0.28)'); ng.addColorStop(1, 'rgba(190,120,255,0)');
    g.fillStyle = ng; g.fillRect(0, 0, w, h);
    // stars: two parallax layers, a few twinkling four-point sparkles
    const k = Math.max(1, z * 0.8);
    for (const [sx, sy, size, layer, ph] of this.stars) {
      const par = layer ? 0.12 : 0.05;
      const x = (((sx * k - camX * par) % (1600 * k)) + 1600 * k) % (1600 * k);
      const y = (((sy * k - camY * par) % (1000 * k)) + 1000 * k) % (1000 * k);
      for (let ox = x; ox < w; ox += 1600 * k) for (let oy = y; oy < h; oy += 1000 * k) {
        const tw = 0.55 + 0.45 * Math.sin(now * 0.002 + ph);
        if (size === 2) sparkle(g, ox, oy, 5 * k * (0.7 + tw * 0.5), `rgba(255,255,255,${0.6 + tw * 0.4})`);
        else { g.fillStyle = size ? `rgba(255,240,255,${0.5 + tw * 0.5})` : `rgba(200,210,255,${0.35 + tw * 0.4})`; const d = (size ? 2.4 : 1.6) * k; g.fillRect(ox - d / 2, oy - d / 2, d, d); }
      }
    }
    // faint far-away platforms and clouds
    g.save();
    for (const [bx, by, bw, v] of this.ghosts) {
      const x = ((bx * k - camX * 0.35) % (2600 * k) + 2600 * k) % (2600 * k) - 300 * k, y = by * k - camY * 0.2;
      if (x > w + 50 || x + bw * k < -50) continue;
      g.globalAlpha = 0.2;
      slab(g, x, y, bw * k * 0.7, 60 * k * 0.7, v, k * 0.7, false);
    }
    g.globalAlpha = 1;
    const R = rng(this.map.seed);
    g.fillStyle = 'rgba(190,170,255,0.16)';
    for (let i = 0; i < 10; i++) {
      const base = R() * 2600, y = 80 + R() * h * 0.85, sc = 0.7 + R() * 0.9;
      const x = ((base - camX * (0.15 + sc * 0.08) + now * 0.006 * sc) % 2800 + 2800) % 2800 - 300;
      g.beginPath();
      for (const [dx, dy, r] of [[0, 0, 26], [32, -12, 32], [66, 0, 24], [34, 8, 24]]) { g.moveTo(x + dx * sc + r * sc, y + dy * sc - camY * 0.05); g.arc(x + dx * sc, y + dy * sc - camY * 0.05, r * sc, 0, 7); }
      g.fill();
    }
    g.restore();
  }

  /** Splash Recess background: two storeys of the academy per screen tile, washed out so the paint
      and the players stay in front. Baked once and scrolled slower than the blocks. */
  private back: HTMLCanvasElement | null = null;
  private inside(g: G, w: number, h: number, camX: number, camY: number, z: number) {
    const W = 1400, H = 430;
    if (!this.back) {
      const kinds: Storey[] = ['reception', 'classroom', 'library', 'study'];
      const c = document.createElement('canvas'), first = this.map.seed % 4;
      c.width = W; c.height = H * 2;
      const b = c.getContext('2d')!;
      for (let r = 0; r < 2; r++) { b.save(); b.translate(0, r * H); storey(b, kinds[(first + r) % 4], W, H, (this.map.seed % 90) + r); b.restore(); }
      b.fillStyle = 'rgba(255,247,242,0.6)'; b.fillRect(0, 0, c.width, c.height);
      this.back = c;
    }
    const k = Math.max(0.85, z * 0.78), tw = W * k, th = H * 2 * k, par = 0.4 * z;
    const x0 = -((((camX * par) % tw) + tw) % tw), y0 = -((((camY * par) % th) + th) % th);
    for (let y = y0; y < h; y += th) for (let x = x0; x < w; x += tw) g.drawImage(this.back, x, y, tw + 0.6, th + 0.6);
  }

  /** Color Clash: painted blocks drawn over the white ones (only the visible ones). */
  paint(g: G, vis: VisualWorld, x0: number, x1: number, y0: number, y1: number) {
    const t = this.map.tiles, grid = vis.paint;
    if (!t || !grid) return;
    const c0 = Math.max(0, Math.floor(x0 / TILE)), c1 = Math.min(t.cols - 1, Math.floor(x1 / TILE));
    const r0 = Math.max(0, Math.floor(y0 / TILE)), r1 = Math.min(t.rows - 1, Math.floor(y1 / TILE));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const v = grid[r * t.cols + c];
        if (!v) continue;
        const x = c * TILE, y = r * TILE;
        g.fillStyle = TEAM_COLORS[v - 1];
        g.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
        g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(x + 4, y + 4, TILE - 8, 5);
        g.strokeStyle = TEAM_DARK[v - 1]; g.lineWidth = 2; g.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
        g.fillStyle = TEAM_DARK[v - 1];
        for (const [dx, dy] of [[9, 9], [TILE - 9, 9], [9, TILE - 9], [TILE - 9, TILE - 9]]) { g.beginPath(); g.arc(x + dx, y + dy, 2, 0, 7); g.fill(); }
      }
  }

  /** Platforms in world space. */
  draw(g: G, S: number, x0: number, x1: number, y0: number, y1: number, clock = 0) {
    if (S !== this.s) { this.cache.clear(); this.s = S; }
    for (const p of this.map.plats) {
      const mx = p.mv?.dx ?? 0;
      if (p.x - mx > x1 || p.x + p.w + PAD + mx < x0 || p.y - PAD > y1 || p.y + p.h + PAD < y0) continue;
      const key = `${p.x},${p.y}`;
      let c = this.cache.get(key);
      if (!c) { c = this.bake(p, S); this.cache.set(key, c); }
      const at = platAt(p, clock);
      g.drawImage(c, at.x - PAD, at.y - PAD, p.w + PAD * 2, p.h + PAD * 2);
    }
    // furniture on the academy floors, behind the players and dimmed by the night
    for (const d of this.decor()) {
      if (d.x + 140 < x0 || d.x - 140 > x1 || d.y < y0 || d.y - 160 > y1) continue;
      const sp = this.night(d.k, d.v, S);
      g.drawImage(sp.c, d.x - sp.ax, d.y - 7 - sp.ay, sp.w, sp.h);
    }
  }

  /** What stands on each Sky Detention floor (same on every device: it depends only on the map). */
  private items: { k: PropKind; x: number; y: number; v: number }[] | null = null;
  private decor() {
    if (this.items) return this.items;
    this.items = [];
    if (this.map.kind !== 'kb') return this.items;
    const R = rng(this.map.seed ^ 0x77a1);
    const sets: [PropKind, number][][] = [
      [['wallWord', 250], ['screen', 170], ['armchair', 90], ['planter', 80]],
      [['booths', 250], ['planter', 90], ['shelf', 150], ['pouf', 70]],
      [['wallMural', 250], ['poufs', 160], ['planter', 90]],
      [['wallGlass', 250], ['counter', 210], ['shelf', 150], ['armchair', 100]],
      [['sofa', 200], ['screen', 170], ['sofa', 200], ['planter', 90]],
    ];
    this.map.plats.forEach((p, i) => {
      if (p.mv) return;
      let x = p.x + 40 + R() * 30, s = i + Math.floor(R() * 5);
      while (x < p.x + p.w - 60) {
        for (const [k, w] of sets[s % sets.length]) { if (x + w > p.x + p.w - 24) continue; this.items!.push({ k, x: x + w / 2, y: p.y, v: Math.floor(R() * 8) }); x += w; }
        x += 90 + R() * 120; s++;
      }
    });
    return this.items;
  }
  private dim = new Map<string, ReturnType<typeof propSprite>>();
  private night(k: PropKind, v: number, S: number) {
    const key = `${k}${v}@${S}`;
    let sp = this.dim.get(key);
    if (sp) return sp;
    if (this.dim.size > 90) this.dim.clear();
    const o = propSprite(k, v, 1, S);
    const c = document.createElement('canvas');
    c.width = (o.c as HTMLCanvasElement).width; c.height = (o.c as HTMLCanvasElement).height;
    const g = c.getContext('2d')!;
    g.drawImage(o.c, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(38,40,140,0.34)'; g.fillRect(0, 0, c.width, c.height);
    sp = { ...o, c };
    this.dim.set(key, sp);
    return sp;
  }

  private bake(p: Plat, S: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    const w = p.w + PAD * 2, h = p.h + PAD * 2;
    c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
    const g = c.getContext('2d')!;
    g.scale(S, S);
    g.translate(PAD - p.x, PAD - p.y);
    if (this.map.tiles) blocks(g, p, this.map); else slab(g, p.x, p.y, p.w, p.h, p.v, 1, true);
    return c;
  }
}
const PAD = 26;

/** Accent of each floating floor (beam, its light and its shade): red, petrol, olive, yellow. */
const ACC = [
  [SMART.red, SMART.redHi, SMART.redLo],
  [SMART.petrol, SMART.petrolHi, SMART.petrolLo],
  [SMART.olive, SMART.oliveHi, SMART.oliveLo],
  ['#f2b632', '#ffdc7a', '#b07f12'],
];

/**
 * A floor of the academy floating in the air, seen slightly from above: tiled top (where feet stand,
 * at y), a steel beam in its accent colour, a dark band with lit windows and a second beam. Also used
 * for the faint background floors (detail = false) and the spawn pedestal.
 */
export function slab(g: G, x: number, y: number, w: number, h: number, v: number, s: number, detail: boolean) {
  const [acc, hi, lo] = ACC[(((v + 2) % 4) + 4) % 4]; // v 2 is the main floor: red
  const T = 12 * s, K = 18 * s, B = 15 * s, fy = y + T, by = y + h, side = (y0: number, y1: number, c: string) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + w, y0); g.lineTo(x + w + K, y0 - T * 2); g.lineTo(x + w + K, y1 - T * 2); g.lineTo(x + w, y1); g.closePath(); g.fill(); };
  // front: windows band between two beams
  const wy = fy + B, wh = Math.max(6 * s, by - B * 0.8 - wy);
  const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#3c363c'); gr.addColorStop(1, '#1f1b1f');
  g.fillStyle = gr; g.fillRect(x, wy, w, wh); side(wy, wy + wh, '#171417');
  if (detail) {
    const R = rng(Math.round(x * 3 + y)), n = Math.max(1, Math.round(w / (58 * s))), cw = w / n, pad = Math.min(9 * s, wh * 0.18);
    for (let i = 0; i < n; i++) {
      const lit = R() < 0.62, px = x + i * cw + 7 * s, pw = cw - 14 * s;
      const wg = g.createLinearGradient(0, wy, 0, wy + wh);
      if (lit) { wg.addColorStop(0, '#fff0c4'); wg.addColorStop(1, '#f5b95e'); } else { wg.addColorStop(0, '#5a7f98'); wg.addColorStop(1, '#32495c'); }
      g.fillStyle = wg; g.fillRect(px, wy + pad, pw, wh - pad * 2);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(px + pw * 0.15, wy + wh - pad); g.lineTo(px + pw * 0.45, wy + pad); g.lineTo(px + pw * 0.65, wy + pad); g.lineTo(px + pw * 0.35, wy + wh - pad); g.fill();
      if (lit && wh > 40 * s) { g.fillStyle = 'rgba(70,35,20,0.55)'; if (R() < 0.5) { g.fillRect(px + pw * 0.2, wy + wh - pad - 16 * s, pw * 0.6, 4 * s); g.fillRect(px + pw * 0.28, wy + wh - pad - 12 * s, 3 * s, 12 * s); g.fillRect(px + pw * 0.68, wy + wh - pad - 12 * s, 3 * s, 12 * s); } else { g.beginPath(); g.arc(px + pw * 0.5, wy + wh - pad - 16 * s, 8 * s, 0, 7); g.fill(); g.fillRect(px + pw * 0.5 - 9 * s, wy + wh - pad - 9 * s, 18 * s, 9 * s); } }
      g.strokeStyle = INK; g.lineWidth = 2.5 * s; g.strokeRect(px, wy + pad, pw, wh - pad * 2); g.beginPath(); g.moveTo(px + pw / 2, wy + pad); g.lineTo(px + pw / 2, wy + wh - pad); g.stroke();
    }
  }
  // beams
  for (const [y0, t] of [[fy, B], [by - B * 0.8, B * 0.8]]) { g.fillStyle = acc; g.fillRect(x, y0, w, t); g.fillStyle = hi; g.fillRect(x, y0, w, t * 0.28); g.fillStyle = lo; g.fillRect(x, y0 + t * 0.74, w, t * 0.26); side(y0, y0 + t, lo); }
  // top: floor tiles in light perspective
  g.save(); g.beginPath(); g.moveTo(x, fy); g.lineTo(x + w, fy); g.lineTo(x + w + K, y - T); g.lineTo(x + K, y - T); g.closePath(); g.fillStyle = '#e4ded7'; g.fill();
  if (detail) {
    g.clip(); floor(g, v % 4 === 3 ? 'wood' : 'terrazzo', x, y - T, w + K, T * 2, 3);
    g.strokeStyle = 'rgba(95,85,80,0.45)'; g.lineWidth = 2 * s; g.beginPath(); for (let q = x + 52 * s; q < x + w; q += 52 * s) { g.moveTo(q, fy); g.lineTo(q + K, y - T); } g.moveTo(x + K / 2, y); g.lineTo(x + w + K / 2, y); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x, fy - 3 * s, w, 3 * s);
  }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = (detail ? 4 : 3) * s; g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x, fy); g.lineTo(x + K, y - T); g.lineTo(x + w + K, y - T); g.lineTo(x + w + K, by - T * 2); g.lineTo(x + w, by); g.lineTo(x, by); g.closePath();
  g.moveTo(x, fy); g.lineTo(x + w, fy); g.lineTo(x + w + K, y - T); g.moveTo(x + w, fy); g.lineTo(x + w, by);
  g.moveTo(x, fy + B); g.lineTo(x + w, fy + B); g.moveTo(x, by - B * 0.8); g.lineTo(x + w, by - B * 0.8);
  g.stroke();
}

/** The spawn pedestal: a small block under a player who just came back (fades out at the end). */
export function pedestal(g: G, x: number, y: number, alpha: number, v: number) {
  g.save();
  g.globalAlpha = alpha;
  slab(g, x - 46, y, 92, 58, v, 1, true);
  g.restore();
}

function sparkle(g: G, x: number, y: number, r: number, color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r);
  g.fill();
}

/** A run of white riveted blocks (Color Clash); the outline only on sides that face the air. */
function blocks(g: G, p: Plat, map: GameMap) {
  const t = map.tiles!;
  const solid = (c: number, r: number) => c < 0 || r < 0 || c >= t.cols || r >= t.rows || !!t.grid[r * t.cols + c];
  const r = Math.round(p.y / TILE);
  for (let x = p.x; x < p.x + p.w; x += TILE) {
    const c = Math.round(x / TILE);
    g.fillStyle = '#f4f2fb'; g.fillRect(x, p.y, TILE, TILE);
    g.fillStyle = '#dcd8ec'; g.fillRect(x, p.y + TILE - 7, TILE, 7);
    g.strokeStyle = '#c3bedb'; g.lineWidth = 2; g.strokeRect(x + 3, p.y + 3, TILE - 6, TILE - 6);
    g.fillStyle = '#a9a3c6';
    for (const [dx, dy] of [[9, 9], [TILE - 9, 9], [9, TILE - 9], [TILE - 9, TILE - 9]]) { g.beginPath(); g.arc(x + dx, p.y + dy, 2.2, 0, 7); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'square';
    g.beginPath();
    if (!solid(c, r - 1)) { g.moveTo(x, p.y); g.lineTo(x + TILE, p.y); }
    if (!solid(c, r + 1)) { g.moveTo(x, p.y + TILE); g.lineTo(x + TILE, p.y + TILE); }
    if (!solid(c - 1, r)) { g.moveTo(x, p.y); g.lineTo(x, p.y + TILE); }
    if (!solid(c + 1, r)) { g.moveTo(x + TILE, p.y); g.lineTo(x + TILE, p.y + TILE); }
    g.stroke();
  }
}

/* --------------------------------------------------------------- paint */
const PK = 0.25; // paint canvas scale (world px → canvas px)
const BLOCK = 3; // cells redrawn together

export class PaintLayer {
  c: HTMLCanvasElement;
  private g: G;
  private cols: number;
  private rows: number;
  constructor(map: GameMap) {
    this.cols = paintCols(map);
    this.rows = paintRows(map);
    this.c = document.createElement('canvas');
    this.c.width = Math.ceil(map.w * PK);
    this.c.height = Math.ceil(map.h * PK);
    this.g = this.c.getContext('2d')!;
  }

  /** Bring the canvas up to date with the visual world's paint grid. */
  sync(vis: VisualWorld) {
    const grid = vis.paint;
    if (!grid) return;
    if (vis.paintAll) {
      vis.paintAll = false;
      vis.paintDirty.length = 0;
      this.g.clearRect(0, 0, this.c.width, this.c.height);
      this.blob(grid, 0, 0, this.cols, this.rows);
      return;
    }
    if (!vis.paintDirty.length) return;
    const blocks = new Set<number>();
    for (const i of vis.paintDirty) blocks.add(Math.floor((i % this.cols) / BLOCK) + Math.floor(Math.floor(i / this.cols) / BLOCK) * 1000);
    vis.paintDirty.length = 0;
    const g = this.g, cs = PAINT_CELL * PK;
    for (const b of blocks) {
      const bx = (b % 1000) * BLOCK, by = Math.floor(b / 1000) * BLOCK;
      g.save();
      g.beginPath(); g.rect(bx * cs, by * cs, BLOCK * cs, BLOCK * cs); g.clip();
      g.clearRect(bx * cs, by * cs, BLOCK * cs, BLOCK * cs);
      this.blob(grid, bx - 1, by - 1, bx + BLOCK + 1, by + BLOCK + 1);
      g.restore();
    }
  }

  private blob(grid: Uint8Array, c0: number, r0: number, c1: number, r1: number) {
    const g = this.g, cs = PAINT_CELL * PK, rad = cs * 0.8;
    for (let t = 1; t <= TEAM_COLORS.length; t++) {
      g.fillStyle = TEAM_COLORS[t - 1];
      g.beginPath();
      for (let cy = Math.max(0, r0); cy < Math.min(this.rows, r1); cy++)
        for (let cx = Math.max(0, c0); cx < Math.min(this.cols, c1); cx++) {
          if (grid[cy * this.cols + cx] !== t) continue;
          const x = (cx + 0.5) * cs, y = (cy + 0.5) * cs;
          g.moveTo(x + rad, y); g.arc(x, y, rad, 0, 7);
        }
      g.fill();
    }
  }
}
