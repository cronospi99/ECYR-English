/* Whole academy storeys seen from the front (wall, floor, furniture and ceiling), made with the
   pieces next to this file. Side-view games use them as backgrounds: draw one into a canvas of
   `w` × `h` and scroll it. (0, 0) is the top-left corner; the floor is the bottom FLOOR_H. */
import * as A from './pieces';
import { SMART, type G } from './pieces';

export type Storey = 'street' | 'reception' | 'classroom' | 'study' | 'cinema' | 'library' | 'terrace';
export const FLOOR_H = 46;

const at = (g: G, x: number, y: number, f: () => void, s = 1) => { g.save(); g.translate(x, y); if (s !== 1) g.scale(s, s); f(); g.restore(); };
const grad = (g: G, y0: number, y1: number, ...c: string[]) => { const k = g.createLinearGradient(0, y0, 0, y1); c.forEach((q, i) => k.addColorStop(i / Math.max(1, c.length - 1), q)); return k; };

/** Skirting, floor in light perspective and the slab under it. */
function ground(g: G, w: number, h: number, kind: A.FloorKind) {
  const y = h - FLOOR_H;
  A.floor(g, kind, 0, y, w, FLOOR_H - 12, 7);
  const sh = g.createLinearGradient(0, y, 0, y + FLOOR_H); sh.addColorStop(0, 'rgba(30,20,24,0.35)'); sh.addColorStop(0.5, 'rgba(30,20,24,0.05)'); g.fillStyle = sh; g.fillRect(0, y, w, FLOOR_H - 12);
  g.fillStyle = SMART.blackLo; g.fillRect(0, y - 9, w, 9);
  g.fillStyle = SMART.red; g.fillRect(0, h - 13, w, 13); g.fillStyle = SMART.redHi; g.fillRect(0, h - 13, w, 3); g.fillStyle = SMART.redLo; g.fillRect(0, h - 4, w, 4);
}
/** A framed picture hung on the wall. */
function frame(g: G, x: number, y: number, w: number, h: number, v: number) { g.fillStyle = 'rgba(40,20,20,0.22)'; g.fillRect(x + 5, y + 7, w, h); A.mural(g, x, y, w, h, v); g.lineWidth = 6; g.strokeStyle = SMART.blackLo; g.strokeRect(x, y, w, h); }

/** `open`: outdoor storeys leave their sky out (the caller has its own behind). */
export function storey(g: G, kind: Storey, w: number, h: number, seed = 1, o: { open?: boolean } = {}) {
  const F = h - FLOOR_H; // where things stand
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  switch (kind) {
    case 'reception': {
      g.fillStyle = grad(g, 0, F, '#fdfaf6', '#f1e9df'); g.fillRect(0, 0, w, h);
      frame(g, w * 0.3, 74, 460, F - 92, seed);
      A.drops(g, w * 0.02, 60, w * 0.26, 130, seed + 1); A.drops(g, w * 0.3 + 480, 60, w * 0.24, 120, seed + 5);
      ground(g, w, h, 'terrazzo');
      at(g, w * 0.13, F + 8, () => A.wallGlass(g, 250, 210)); at(g, w * 0.84, F + 8, () => A.wallDoor(g, 150, 210, '101'));
      at(g, w * 0.3 - 6, F + 20, () => A.planter(g, 1.25)); at(g, w * 0.72, F + 22, () => A.counter(g, 190)); at(g, w * 0.5, F + 24, () => A.poufs(g), 1.15); at(g, w * 0.96, F + 22, () => A.planter(g, 1.2));
      at(g, 0, 16, () => A.plantCeiling(g, 0, w, seed, { drop: 66 }));
      break;
    }
    case 'classroom': {
      g.fillStyle = grad(g, 0, F, '#ffffff', '#efe8e0'); g.fillRect(0, 0, w, h);
      // tall windows with trees outside
      for (const k of [0.04, 0.78]) { const x = w * k, ww = 190; g.fillStyle = grad(g, 60, F - 20, '#bfe6f8', '#e9f8ee'); g.fillRect(x, 60, ww, F - 90); for (const [dx, dy, r] of [[40, F - 70, 40], [90, F - 80, 52], [150, F - 66, 42]]) { g.fillStyle = dx === 90 ? SMART.leaf : SMART.leafHi; g.beginPath(); g.arc(x + dx, Math.min(dy, F - 40), r, 0, 7); g.save(); g.beginPath(); g.rect(x, 60, ww, F - 90); g.clip(); g.beginPath(); g.arc(x + dx, dy, r, 0, 7); g.fill(); g.restore(); } g.lineWidth = 7; g.strokeStyle = SMART.blackLo; g.strokeRect(x, 60, ww, F - 90); g.lineWidth = 5; g.beginPath(); g.moveTo(x + ww / 2, 60); g.lineTo(x + ww / 2, F - 30); g.moveTo(x, 60 + (F - 90) * 0.4); g.lineTo(x + ww, 60 + (F - 90) * 0.4); g.stroke(); }
      g.fillStyle = SMART.red; g.fillRect(w * 0.28, 52, w * 0.42, F - 60); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(w * 0.28, 52, w * 0.42, 40);
      A.sign(g, ['SPEAK UP!', 'YOU CAN!', 'WELL DONE'][seed % 3], w * 0.49, 92, 44);
      ground(g, w, h, 'tile');
      at(g, w * 0.49, F + 14, () => A.screen(g, ['UNIT 1', 'HELLO!', 'QUIZ!'][seed % 3], seed + 1, 190));
      for (const [k, f] of [[0.1, 1], [0.2, 1], [0.31, 1], [0.67, -1], [0.78, -1], [0.9, -1]] as const) at(g, w * k, F + 24, () => A.armchair(g, f), 1.12);
      at(g, 0, 6, () => A.tubes(g, 0, w, seed));
      break;
    }
    case 'study': {
      g.fillStyle = grad(g, 0, F, '#ff6a55', SMART.red, '#c92a23'); g.fillRect(0, 0, w, h);
      A.sign(g, ['READ ON', 'ASK ME', "LET'S TALK"][seed % 3], w * 0.5, 118, 66);
      A.comicStrip(g, 0, F - 150, w, 150, seed); g.fillStyle = 'rgba(60,8,8,0.3)'; g.fillRect(0, F - 155, w, 5);
      ground(g, w, h, 'tile');
      for (let i = 0; i < Math.floor(w / 300); i++) at(g, 150 + i * 300, F + 18, () => A.booths(g, 3, seed + i), 1.18);
      g.fillStyle = SMART.black; g.fillRect(0, 0, w, 10); at(g, 0, 8, () => A.tubes(g, 0, w, seed + 3));
      break;
    }
    case 'cinema': {
      g.fillStyle = grad(g, 0, F, '#4a1518', '#2a1014'); g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (let x = 0; x < w; x += 44) g.fillRect(x, 0, 20, F);
      const sw = Math.min(620, w * 0.52), sx = (w - sw) / 2; const gl = g.createRadialGradient(w / 2, F * 0.45, 40, w / 2, F * 0.45, sw * 0.8); gl.addColorStop(0, 'rgba(255,230,190,0.55)'); gl.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
      frame(g, sx, 40, sw, F - 130, seed + 3);
      for (const k of [0.07, 0.16, 0.84, 0.93]) { g.fillStyle = SMART.red; g.fillRect(w * k - 34, 70, 68, 100); g.lineWidth = 5; g.strokeStyle = SMART.blackLo; g.strokeRect(w * k - 34, 70, 68, 100); A.sign(g, ['GO', 'WOW', 'YES', 'FUN'][Math.round(k * 10) % 4], w * k, 120, 15); }
      ground(g, w, h, 'dark');
      for (const k of [0.16, 0.38, 0.62, 0.84]) at(g, w * k, F + 24, () => A.sofa(g, 3), 1.25);
      at(g, w * 0.02 + 20, F + 20, () => A.planter(g, 1.2)); at(g, w * 0.98 - 20, F + 20, () => A.planter(g, 1.2));
      at(g, 0, 0, () => { A.lamp(g, w * 0.2, 26, 2); A.lamp(g, w * 0.8, 26, 2); });
      break;
    }
    case 'library': {
      g.fillStyle = grad(g, 0, F, '#f7efe4', '#ead9c4'); g.fillRect(0, 0, w, h);
      frame(g, w * 0.36, 66, 330, F - 180, seed + 2);
      ground(g, w, h, 'wood');
      for (const k of [0.09, 0.22, 0.74, 0.87]) { at(g, w * k, F - 96, () => A.shelf(g, 140, seed + Math.round(k * 50)), 1.2); at(g, w * k, F + 12, () => A.shelf(g, 140, seed + Math.round(k * 90)), 1.2); }
      at(g, w * 0.4, F + 22, () => A.pouf(g, 1), 1.3); at(g, w * 0.5, F + 26, () => A.pouf(g, 0), 1.3); at(g, w * 0.6, F + 22, () => A.pouf(g, 2), 1.3); at(g, w * 0.66, F + 20, () => A.planter(g, 1.3));
      at(g, 0, 0, () => { for (let i = 0; i < w / 170; i++) A.lamp(g, 80 + i * 170, 34 + (i % 3) * 24, (i % 3) as 0 | 1 | 2, 1.1); });
      break;
    }
    case 'terrace': {
      if (!o.open) { g.fillStyle = grad(g, 0, F, '#8fd0f5', '#d9f1fb', '#ffe9cf'); g.fillRect(0, 0, w, h); hills(g, w, F, seed); }
      ground(g, w, h, 'wood');
      for (let i = 0; i < Math.ceil(w / 150); i++) at(g, 75 + i * 150, F + 6, () => A.railing(g, 146), 1.2);
      for (const [k, s] of [[0.08, 1.6], [0.27, 1.2], [0.66, 1.3], [0.94, 1.7]]) at(g, w * k, F + 22, () => A.planter(g, s));
      at(g, w * 0.42, F + 24, () => A.poufs(g), 1.2); at(g, w * 0.8, F + 24, () => A.sofa(g, 2), 1.2);
      at(g, 0, 14, () => A.plantCeiling(g, w * 0.3, w * 0.42, seed, { drop: 70 }));
      break;
    }
    default: {
      g.fillStyle = grad(g, 0, F, '#6fc3f2', '#cfeefb'); g.fillRect(0, 0, w, h);
      hills(g, w, F - 40, seed);
      at(g, w * 0.5, F, () => A.facade(g, 760, F - 60, 'ENGLISH', 1));
      for (const [k, s] of [[0.06, 1.3], [0.14, 0.9], [0.88, 1.1], [0.96, 1.4]]) tree(g, w * k, F + 14, s);
      g.fillStyle = '#6b6664'; g.fillRect(0, F, w, FLOOR_H); g.fillStyle = '#d9d3cc'; g.fillRect(0, F, w, 12); g.fillStyle = '#ffd257'; for (let x = 10; x < w; x += 90) g.fillRect(x, F + 26, 46, 5);
    }
  }
  g.restore();
}

export function hills(g: G, w: number, base: number, seed: number) {
  for (const [c, k, a] of [['#9cc9d9', 0.55, 90], ['#7fb98f', 0.72, 64], ['#5f9f66', 0.86, 44]] as const) {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, base); for (let x = 0; x <= w; x += 24) g.lineTo(x, base * k - Math.sin(x * 0.006 + seed + k * 9) * a * 0.6 - Math.sin(x * 0.017 + seed * 2) * a * 0.28); g.lineTo(w, base); g.fill();
  }
}
export function tree(g: G, x: number, y: number, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 4; g.strokeStyle = A.INK; g.lineJoin = 'round';
  g.fillStyle = '#8a5a35'; g.beginPath(); g.rect(-10, -64, 20, 66); g.fill(); g.stroke();
  const pts = [[-34, -90, 34], [34, -90, 34], [0, -116, 42], [-16, -74, 30], [20, -72, 30]] as const;
  g.lineWidth = 8; for (const [cx, cy, r] of pts) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); } g.fillStyle = '#4aa83f'; for (const [cx, cy, r] of pts) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
  g.fillStyle = '#72cf5a'; for (const [cx, cy, r] of [[-28, -100, 15], [8, -128, 18], [30, -100, 12]] as const) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); }
  g.restore();
}
