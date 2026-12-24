/* Draws the living world on one canvas: the map comes from tiles baked once (vector art → bitmap), people, effects
   and fog are painted on top every frame. Nothing here knows about React. */
import type { Belt, Furniture, GameMap, Pt, Rect } from "../map";
import type { Look } from "../types";
import { K, alpha, box, label, makeCanvas, oval, type Ctx } from "./draw";
import { bake, drawVent, paintMap, pieceBounds } from "./paint";
import { drawPiece } from "./pieces";
import { drawGuard, drawLingo, type Pose } from "./people";

const PAD = 60; // world units shown beyond the edges of the map

/* ------------------------------------------------ the whole map, small: minimap, projector, and what you see
   for an instant while a sharp tile is being painted. It is painted in strips, a little per frame. */
export class Overview {
  readonly cv: HTMLCanvasElement;
  private i = 0;
  private readonly n: number;
  constructor(readonly map: GameMap, readonly scale: number, private readonly names = true) {
    this.cv = makeCanvas((map.w + PAD * 2) * scale, (map.h + PAD * 2) * scale);
    this.n = Math.max(6, Math.ceil(this.cv.width * this.cv.height / 160000));
    const c = this.cv.getContext("2d")!;
    c.fillStyle = map.spec.theme === "campus" ? "#4d7d38" : "#1c2529";
    c.fillRect(0, 0, this.cv.width, this.cv.height);
  }
  get ready() { return this.i >= this.n; }
  /* paint the next strips for about `ms`; true once finished */
  step(ms = 8): boolean {
    const t0 = performance.now();
    while (this.i < this.n && (performance.now() - t0 < ms)) {
      const a = Math.floor((this.cv.width * this.i) / this.n), b = Math.floor((this.cv.width * (this.i + 1)) / this.n);
      const c = this.cv.getContext("2d")!;
      c.save();
      c.beginPath(); c.rect(a, 0, b - a, this.cv.height); c.clip();
      c.scale(this.scale, this.scale); c.translate(PAD, PAD);
      paintMap(c, this.map, { x: a / this.scale - PAD - 2, y: -PAD, w: (b - a) / this.scale + 4, h: this.map.h + PAD * 2 }, { names: this.names });
      c.restore();
      this.i++;
    }
    return this.ready;
  }
  /* world rectangle covered by the picture */
  get area(): Rect { return { x: -PAD, y: -PAD, w: this.map.w + PAD * 2, h: this.map.h + PAD * 2 }; }
}
const views = new Map<string, Overview>();
export function overview(map: GameMap, scale: number, names = true): Overview {
  const s = Math.round(scale * 50) / 50 || 0.02, key = `${map.id}:${s}:${names}`;
  let v = views.get(key);
  if (!v) { v = new Overview(map, s, names); if (views.size > 3) views.delete(views.keys().next().value!); views.set(key, v); }
  return v;
}

/* ------------------------------------------------ sharp tiles around the camera */
const TILE = 256;
class Tiles {
  private tiles = new Map<string, { cv: HTMLCanvasElement; used: number }>();
  private k = 0;
  private tick = 0;
  constructor(private readonly map: GameMap) {}
  private bakeTile(x: number, y: number) {
    const cv = makeCanvas(TILE, TILE), c = cv.getContext("2d")!, s = TILE / this.k;
    c.scale(this.k, this.k); c.translate(-x * s, -y * s);
    paintMap(c, this.map, { x: x * s - 1, y: y * s - 1, w: s + 2, h: s + 2 });
    this.tiles.set(`${x},${y}`, { cv, used: this.tick });
  }
  /* ox, oy: device pixels of the world origin (whole numbers, so tiles never show seams) */
  draw(c: Ctx, k: number, ox: number, oy: number, W: number, H: number, small: Overview, moving: Pt) {
    if (Math.abs(k - this.k) > 1e-4) { this.k = k; this.tiles.clear(); }
    this.tick++;
    const x0 = Math.floor(-ox / TILE), y0 = Math.floor(-oy / TILE), x1 = Math.floor((W - 1 - ox) / TILE), y1 = Math.floor((H - 1 - oy) / TILE);
    const t0 = performance.now();
    let baked = 0, backed = false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const key = `${x},${y}`;
      if (!this.tiles.has(key) && (baked === 0 || performance.now() - t0 < 9)) { this.bakeTile(x, y); baked++; }
      const t = this.tiles.get(key);
      if (t) { t.used = this.tick; continue; }
      if (!backed) { backed = true; const a = small.area; c.drawImage(small.cv, ox + a.x * k, oy + a.y * k, a.w * k, a.h * k); }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = this.tiles.get(`${x},${y}`); if (t) c.drawImage(t.cv, ox + x * TILE, oy + y * TILE); }
    /* nothing missing: get the tiles you are walking towards ready */
    if (!baked && this.tick % 4 === 0) {
      const dx = Math.sign(Math.round(moving.x * 2)), dy = Math.sign(Math.round(moving.y * 2));
      out: for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) {
        if (this.tiles.has(`${x},${y}`) || (x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue;
        if ((dx && (dx > 0 ? x < x1 : x > x0)) || (dy && (dy > 0 ? y < y1 : y > y0))) { if (dx || dy) { if (!((dx > 0 && x > x1) || (dx < 0 && x < x0) || (dy > 0 && y > y1) || (dy < 0 && y < y0))) continue; } }
        this.bakeTile(x, y);
        break out;
      }
    }
    const max = (x1 - x0 + 3) * (y1 - y0 + 3) + 4;
    if (this.tiles.size > max) { const old = [...this.tiles.entries()].sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - max); old.forEach(([key]) => this.tiles.delete(key)); }
  }
}

/* ------------------------------------------------ what the game hands over each frame */
export interface Actor { id: string; look: Look; x: number; y: number; pose: Pose; name?: string; nameColor?: string; ring?: boolean; emote?: { e: string; age: number }; me?: boolean; carry?: boolean; seed?: string }
export interface Marker { x: number; y: number; c: string; kind: "mission" | "book" | "fix" | "drop" | "ring"; on?: boolean; tracked?: boolean }
export interface Frame {
  t: number;
  /* camera: world point at the middle of the screen */
  cx: number; cy: number;
  moving: Pt;
  actors: Actor[];
  vents: { x: number; y: number; open: number }[];
  dust: { x: number; y: number; r: number; a: number }[];
  zap?: { x: number; y: number; age: number };
  guard?: { look: number; alert: boolean; say?: string };
  shut: Rect[];
  bathShut?: Rect;
  /* null = you see everything (ghosts) */
  sight: Float32Array | null;
  eye: Pt; vision: number; dark: boolean;
  markers: Marker[];
  guide: Pt[] | null; guideColor: string;
  scan: number;
}

export class Scene {
  private readonly tiles: Tiles;
  private readonly small: Overview;
  private fog: HTMLCanvasElement | null = null;
  k = 1; ox = 0; oy = 0; // device px per unit, and where the world origin falls
  constructor(readonly map: GameMap, private readonly cv: HTMLCanvasElement) {
    this.tiles = new Tiles(map);
    this.small = overview(map, 0.16, false);
  }

  /* css size and css px per world unit; `lite` = slow phone */
  resize(w: number, h: number, scale: number, lite: boolean) {
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.25 : 2, Math.sqrt((lite ? 1.1e6 : 2.8e6) / Math.max(1, w * h)));
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.cv.width !== W) this.cv.width = W;
    if (this.cv.height !== H) this.cv.height = H;
    this.k = scale * dpr;
  }

  draw(f: Frame, lite: boolean) {
    const c = this.cv.getContext("2d", { alpha: false })!, W = this.cv.width, H = this.cv.height, k = this.k;
    if (!this.small.ready) this.small.step(5);
    const ox = (this.ox = Math.round(W / 2 - f.cx * k)), oy = (this.oy = Math.round(H / 2 - f.cy * k));
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.tiles.draw(c, k, ox, oy, W, H, this.small, f.moving);
    const view: Rect = { x: -ox / k - 120, y: -oy / k - 60, w: W / k + 240, h: H / k + 260 };
    const inView = (p: Pt) => p.x > view.x && p.x < view.x + view.w && p.y > view.y && p.y < view.y + view.h;
    c.setTransform(k, 0, 0, k, ox, oy);
    c.lineJoin = "round"; c.lineCap = "round";

    for (const b of this.map.spec.belts || []) if (b.x < view.x + view.w && b.x + b.w > view.x && b.y < view.y + view.h && b.y + b.h > view.y) belt(c, b, f.t);
    if (f.bathShut) shut(c, f.bathShut, true, f.t);
    for (const r of f.shut) shut(c, r, false, f.t);
    for (const v of f.vents) drawVent(c, v.x, v.y, v.open);
    for (const d of f.dust) { c.globalAlpha = 0.45 * (1 - d.a); oval(c, d.x, d.y - d.a * 8, d.r + d.a * 8, d.r + d.a * 8, "#d9d4c4", 0); }
    c.globalAlpha = 1;

    this.people(c, f, inView);
    if (f.zap && f.zap.age < 1.4) zap(c, f.zap.x, f.zap.y, f.zap.age);

    if (f.sight) this.drawFog(c, f, W, H, lite);
    c.setTransform(k, 0, 0, k, ox, oy);
    if (f.guide && f.guide.length) guide(c, f.guide, f.guideColor, f.t);
    for (const m of f.markers) if (inView(m)) marker(c, m, f.t);
  }

  /* people sorted from back to front, with the furniture that stands in front of them painted again on top */
  private people(c: Ctx, f: Frame, inView: (p: Pt) => boolean) {
    const list: { y: number; go: () => void }[] = [];
    const front = new Map<Furniture, boolean>();
    const pieces = bake(this.map).pieces;
    const actors = f.actors.filter((a) => inView(a));
    for (const a of actors) {
      list.push({ y: a.y, go: () => actor(c, a, f.t) });
      if (a.pose.ghost) continue;
      for (const p of pieces) {
        if (p.y + p.h <= a.y || p.y > a.y + 230) continue;
        const b = pieceBounds(p);
        if (b.x < a.x + 34 && b.x + b.w > a.x - 34 && b.y < a.y && b.y + b.h > a.y - 100) front.set(p, front.get(p) || !!a.me);
      }
    }
    front.forEach((hidesMe, p) => list.push({ y: p.y + p.h, go: () => { if (hidesMe) c.globalAlpha = 0.5; drawPiece(c, p); c.globalAlpha = 1; } }));
    const g = this.map.spec.guard;
    if (g && f.guard && inView(g)) {
      const look = f.guard;
      list.push({ y: g.y, go: () => {
        c.save(); c.translate(g.x, g.y); c.scale(0.82, 0.82); drawGuard(c, f.t, look.look, look.alert); c.restore();
        if (look.say) bubble(c, g.x + 36, g.y - 186, look.say, 15);
      } });
    }
    list.sort((a, b) => a.y - b.y).forEach((x) => x.go());
    const s = this.map.spec.scanner;
    if (s && f.scan > 0) { c.fillStyle = alpha("#8fd14f", f.scan * 0.4); c.fillRect(s.x, s.y - 60, s.w, s.h + 60); }
  }

  private drawFog(c: Ctx, f: Frame, W: number, H: number, lite: boolean) {
    const q = lite ? 0.16 : 0.25, w = Math.max(1, Math.round(W * q)), h = Math.max(1, Math.round(H * q));
    if (!this.fog) this.fog = makeCanvas(w, h);
    const cv = this.fog, g = cv.getContext("2d")!;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const kk = this.k * q, ox = this.ox * q, oy = this.oy * q;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, w, h);
    g.fillStyle = f.dark ? "rgba(3,5,8,0.92)" : "rgba(8,11,16,0.6)";
    g.fillRect(0, 0, w, h);
    const cx = ox + f.eye.x * kk, cy = oy + f.eye.y * kk, R = f.vision * kk;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    gr.addColorStop(0, "#000"); gr.addColorStop(0.72, "#000"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-out";
    g.fillStyle = gr;
    g.beginPath();
    const s = f.sight!;
    for (let i = 0; i < s.length; i += 2) { const x = ox + s[i] * kk, y = oy + s[i + 1] * kk; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.closePath(); g.fill();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(cv, 0, 0, W, H);
  }
}

/* ------------------------------------------------ people and effects */
export function actor(c: Ctx, a: Actor, t: number) {
  c.save(); c.translate(a.x, a.y);
  drawLingo(c, a.look, { ...a.pose, t, seed: a.seed ?? a.id });
  c.lineJoin = "round"; c.lineCap = "round";
  if (a.carry) { c.save(); c.translate(30 * (a.pose.dir && a.pose.dir < 0 ? -1 : 1), -26 + Math.sin(t * 6) * 1.5); parcel(c, 0.8); c.restore(); }
  if (a.ring) { c.save(); c.translate(0, -44); c.rotate(t * 2); c.setLineDash([9, 7]); c.lineWidth = 4; c.strokeStyle = "#e23d4f"; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.stroke(); c.restore(); }
  if (a.name) label(c, a.name, 0, -124, 20, a.nameColor || "#f2efe6", { stroke: K, sw: 5, font: "Archivo,system-ui,sans-serif", weight: 800 });
  if (a.emote && a.emote.age < 2.6) {
    const g = a.emote.age, z = Math.min(1, g * 5);
    c.globalAlpha = g > 2.2 ? Math.max(0, (2.6 - g) / 0.4) : 1;
    c.translate(0, -164 - Math.min(1, g * 4) * 10); c.scale(z, z);
    bubble(c, -30, 0, a.emote.e, 30);
  }
  c.restore();
}
export function parcel(c: Ctx, s = 1) {
  c.save(); c.scale(s, s);
  box(c, -17, -18, 34, 28, 3, "#c48a52", 3); c.fillStyle = "#e8c690"; c.fillRect(-4, -18, 8, 28); box(c, 4, -12, 10, 8, 1, "#f2efe6", 1.5);
  c.restore();
}
function bubble(c: Ctx, x: number, y: number, text: string, size: number) {
  c.font = `800 ${size}px Archivo,system-ui,sans-serif`;
  const w = Math.max(44, c.measureText(text).width + 24), h = size + 18;
  box(c, x, y - h / 2, w, h, 12, "#f2efe6", 3.5);
  c.beginPath(); c.moveTo(x + 16, y + h / 2 - 2); c.lineTo(x + 18, y + h / 2 + 11); c.lineTo(x + 30, y + h / 2 - 2); c.fillStyle = "#f2efe6"; c.fill(); c.lineWidth = 3; c.strokeStyle = K; c.beginPath(); c.moveTo(x + 15, y + h / 2); c.lineTo(x + 18, y + h / 2 + 11); c.lineTo(x + 31, y + h / 2); c.stroke();
  c.fillStyle = K; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, x + w / 2, y + 1);
}
function zap(c: Ctx, x: number, y: number, age: number) {
  c.save(); c.translate(x, y - 50); const s = 0.6 + Math.min(1, age * 4) * 0.8; c.scale(s, s); c.globalAlpha = Math.max(0, 1 - age / 1.4);
  c.beginPath();
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, r = i % 2 ? 30 : 68 + (i % 4) * 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = "#f5c518"; c.fill(); c.lineWidth = 6; c.strokeStyle = K; c.stroke();
  label(c, "ZAP!", 0, 12, 32, "#e23d4f", { stroke: K, sw: 4 });
  c.restore();
}
/* chevrons that slide along a moving walkway */
function belt(c: Ctx, b: Belt, t: number) {
  const horiz = Math.abs(b.vx) > Math.abs(b.vy), v = horiz ? b.vx : b.vy, L = horiz ? b.w : b.h, step = 130, off = (((t * v) % step) + step) % step, d = Math.sign(v) * 14;
  c.save(); c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
  c.strokeStyle = "rgba(245,197,24,0.55)"; c.lineWidth = 8;
  for (let s = off - step; s < L + step; s += step) {
    c.beginPath();
    if (horiz) { const x = b.x + s, y = b.y + b.h / 2; c.moveTo(x - d, y - 18); c.lineTo(x + d, y); c.lineTo(x - d, y + 18); }
    else { const y = b.y + s, x = b.x + b.w / 2; c.moveTo(x - 18, y - d); c.lineTo(x, y + d); c.lineTo(x + 18, y - d); }
    c.stroke();
  }
  c.restore();
}
/* a door that is shut: a roller shutter, or the bathroom's cleaning barrier */
function shut(c: Ctx, r: Rect, bath: boolean, t: number) {
  const up = r.w >= r.h ? 44 : 30;
  box(c, r.x - 4, r.y - up, r.w + 8, r.h + up, 4, bath ? "#e6e2d6" : "#59646b", 4);
  c.save(); c.beginPath(); c.rect(r.x - 2, r.y - up + 2, r.w + 4, r.h + up - 4); c.clip();
  c.strokeStyle = bath ? "rgba(226,61,79,0.8)" : "rgba(14,17,19,0.45)"; c.lineWidth = bath ? 12 : 3;
  if (bath) for (let x = -r.h - up; x < r.w + r.h + up; x += 34) { c.beginPath(); c.moveTo(r.x + x, r.y + r.h); c.lineTo(r.x + x + r.h + up, r.y - up); c.stroke(); }
  else for (let y = r.y - up + 12; y < r.y + r.h; y += 12) { c.beginPath(); c.moveTo(r.x, y); c.lineTo(r.x + r.w, y); c.stroke(); }
  c.restore();
  const x = r.x + r.w / 2, y = r.y + r.h / 2 - up / 2;
  if (bath) { box(c, x - 58, y - 15, 116, 30, 4, "#e23d4f", 3.5); label(c, "OUT OF ORDER", x, y + 5, 14, "#fff"); }
  else { oval(c, x, y, 17, 17, Math.sin(t * 10) > 0 ? "#e23d4f" : "#8a1f2c", 3.5); box(c, x - 7, y - 2, 14, 11, 2, "#f2efe6", 2); c.beginPath(); c.arc(x, y - 2, 5, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = "#f2efe6"; c.stroke(); }
}
function guide(c: Ctx, pts: Pt[], col: string, t: number) {
  /* dots that run towards the mission; they fade out far from you */
  let left = 34 - ((t * 70) % 34), run = 0;
  c.fillStyle = col;
  for (let i = 1; i < pts.length && run < 900; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let s = left; s < L && run + s < 900; s += 34) {
      const q = run + s;
      if (q < 46) continue;
      c.globalAlpha = Math.min(1, (q - 40) / 60) * Math.max(0, 1 - q / 900) * 0.9;
      c.beginPath(); c.ellipse(a.x + ((b.x - a.x) * s) / L, a.y + ((b.y - a.y) * s) / L, 7, 4.6, 0, 0, 7); c.fill();
    }
    run += L;
    left = (34 - ((L - left) % 34)) % 34;
  }
  c.globalAlpha = 1;
}
function marker(c: Ctx, m: Marker, t: number) {
  const b = Math.sin(t * 4 + m.x) * 4;
  if (m.kind === "book") {
    oval(c, m.x, m.y + 12, 20, 5, "rgba(0,0,0,0.3)", 0);
    c.save(); c.translate(m.x, m.y - 10 + b); c.rotate(-0.17); box(c, -16, -12, 32, 24, 3, "#3a5bc7", 3); c.strokeStyle = "#f5c518"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-10, -4); c.lineTo(10, -4); c.moveTo(-10, 3); c.lineTo(8, 3); c.stroke(); c.restore();
    c.lineWidth = 3; c.strokeStyle = m.c; c.setLineDash([7, 7]); c.beginPath(); c.arc(m.x, m.y - 8, 32, t, t + 6.28); c.stroke(); c.setLineDash([]);
    return;
  }
  if (m.kind === "fix" || m.kind === "ring") {
    c.lineWidth = 6; c.strokeStyle = m.on ? "#7bbf5a" : m.c; c.beginPath(); c.arc(m.x, m.y - 30, 48 + Math.sin(t * 9) * 6, 0, 7); c.stroke();
    return;
  }
  /* mission: a glowing ring on the floor and a bouncing pin */
  const R = 34 + Math.sin(t * 5) * 3;
  c.lineWidth = m.tracked ? 6 : 4; c.strokeStyle = m.c; c.globalAlpha = 0.95; c.beginPath(); c.ellipse(m.x, m.y, R, R * 0.62, 0, 0, 7); c.stroke();
  c.globalAlpha = 0.18; c.fillStyle = m.c; c.fill(); c.globalAlpha = 1;
  c.save(); c.translate(m.x, m.y - 44 + b); const z = m.tracked ? 1.15 : 0.9; c.scale(z, z);
  c.beginPath(); c.moveTo(0, 20); c.bezierCurveTo(-6, 8, -21, 2, -21, -14); c.arc(0, -14, 21, Math.PI, 0); c.bezierCurveTo(21, 2, 6, 8, 0, 20); c.closePath(); c.fillStyle = m.c; c.fill(); c.lineWidth = 4; c.strokeStyle = K; c.stroke();
  if (m.kind === "drop") { c.translate(0, -10); parcel(c, 0.62); } else label(c, "!", 0, -4, 28, K);
  c.restore();
}
