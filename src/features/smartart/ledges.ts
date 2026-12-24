/* Things to stand on, drawn from the front (side-view games): academy furniture hung on the wall, a
   window-cleaner's lift, balloons, clouds and paper planes. Same coordinates for all of them:
   (0, 0) is the top-left corner of the surface where the feet stand and `w` its width; everything
   else hangs below (or a little above, at the ends). */
import { INK, SMART, comicStrip, sign, type G } from './pieces';

export type Ledge = 'floor' | 'desk' | 'shelf' | 'sign' | 'books' | 'screen' | 'planter' | 'pouf' | 'lift' | 'cloud' | 'balloon' | 'plane';
const WORDS = ['CLIMB', 'KEEP UP', 'HIGHER', 'YOU CAN', 'NICE', 'GO ON', 'ALMOST', 'JUMP'];
const BOOKS = [[SMART.red, SMART.redLo], [SMART.petrol, SMART.petrolLo], ['#f2b632', '#b07f12'], [SMART.olive, SMART.oliveLo], ['#f4efe8', '#cfc6ba']];
const TAU = Math.PI * 2;

const rr = (g: G, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, lw = 3.5) => {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
};
const vg = (g: G, y0: number, y1: number, ...c: string[]) => { const k = g.createLinearGradient(0, y0, 0, y1); c.forEach((q, i) => k.addColorStop(i / Math.max(1, c.length - 1), q)); return k; };
const line = (g: G, pts: number[], lw = 3.5, c: string = INK) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.lineWidth = lw; g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
const plank = (g: G, w: number, h = 14) => {
  rr(g, 0, 0, w, h, 5, vg(g, 0, h, '#f0cf9f', '#d9a86a'));
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(6, 3, w - 12, 3);
  g.strokeStyle = 'rgba(140,90,40,0.35)'; g.lineWidth = 1.5; for (let x = 26; x < w - 10; x += 44) { g.beginPath(); g.moveTo(x, h - 4); g.lineTo(x + 20, h - 4); g.stroke(); }
};
const shine = (g: G, x: number, y: number, r: number) => { g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.18, r * 0.32, 0.6, 0, TAU); g.fill(); };

/** Room needed around a ledge when it is baked into a picture: [left, top, right, bottom]. */
export const LEDGE_PAD: Record<Ledge, [number, number, number, number]> = {
  floor: [4, 6, 4, 40], desk: [8, 30, 8, 60], shelf: [8, 34, 8, 40], sign: [8, 8, 8, 72], books: [14, 8, 14, 60], screen: [8, 56, 8, 108], planter: [12, 10, 12, 84],
  pouf: [10, 12, 10, 80], lift: [12, 130, 12, 60], cloud: [26, 16, 26, 66], balloon: [16, 150, 16, 30], plane: [20, 30, 34, 52],
};

export function ledge(g: G, k: Ledge, w: number, v: number) {
  g.save();
  switch (k) {
    case 'desk': {
      // a study desk on two wall brackets, with a laptop or books at one end
      for (const x of [w * 0.16, w * 0.84]) { line(g, [x, 14, x, 44, x + (x < w / 2 ? 24 : -24), 14], 6, SMART.blackLo); }
      const L = v % 2 === 0, bx = L ? 14 : w - 50;
      if (v % 3) { rr(g, bx, -24, 36, 23, 3, '#8fd6f5', 3); rr(g, bx - 5, -4, 46, 6, 2, '#3b363c', 2.5); }
      else { rr(g, bx, -9, 38, 9, 2, SMART.red, 2.5); rr(g, bx + 4, -18, 32, 9, 2, SMART.petrol, 2.5); }
      plank(g, w, 16);
      break;
    }
    case 'shelf': {
      for (const x of [16, w - 28]) rr(g, x, 12, 12, 20, 3, SMART.blackLo, 0);
      let x = 14; const R = (n: number) => ((v * 7 + n * 13) % 10) / 10;
      for (let i = 0; i < 4; i++) { const bw = 9 + R(i) * 6, bh = 20 + R(i + 5) * 12, c = BOOKS[(v + i) % BOOKS.length]; rr(g, x, -bh, bw, bh, 2, c[0], 2.5); x += bw; }
      x = w - 14; for (let i = 0; i < 2; i++) { const bw = 10 + R(i + 9) * 5, bh = 22 + R(i + 3) * 9, c = BOOKS[(v + i + 2) % BOOKS.length]; x -= bw; rr(g, x, -bh, bw, bh, 2, c[0], 2.5); }
      plank(g, w, 14);
      break;
    }
    case 'sign': {
      // the academy's red wall panel, with its comic strip underneath
      rr(g, 0, 0, w, 66, 5, vg(g, 0, 46, SMART.redHi, SMART.red), 0);
      g.save(); g.beginPath(); g.roundRect(0, 0, w, 66, 5); g.clip(); comicStrip(g, 0, 46, w, 20, v); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, 6); g.restore();
      sign(g, WORDS[v % WORDS.length], w / 2, 26, Math.min(22, w / 9));
      g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.roundRect(0, 0, w, 66, 5); g.stroke(); line(g, [2, 46, w - 2, 46], 2.5);
      break;
    }
    case 'books': {
      // three giant books, one on another
      const hs = [18, 17, 19]; let y = 0;
      hs.forEach((h, i) => {
        const c = BOOKS[(v + i) % BOOKS.length], dx = [0, 8, -6][i], bw = w + [0, -14, 10][i], left = (v + i) % 2 === 0;
        rr(g, dx, y, bw, h, 5, c[0], 3.5);
        g.fillStyle = '#fbf6ec'; g.fillRect(left ? dx + bw - 14 : dx + 3, y + 4, 11, h - 8); g.fillStyle = 'rgba(120,100,80,0.4)'; for (let q = y + 7; q < y + h - 4; q += 3) g.fillRect(left ? dx + bw - 14 : dx + 3, q, 11, 1);
        g.fillStyle = c[1]; g.fillRect(left ? dx + 14 : dx + bw - 24, y + 2, 5, h - 4); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(dx + 26, y + 3, bw - 60, 3);
        y += h - 1;
      });
      break;
    }
    case 'screen': {
      // a hanging TV: you stand on its top edge
      for (const x of [w * 0.2, w * 0.8]) line(g, [x, -52, x, 4], 4, SMART.blackLo);
      rr(g, 0, 0, w, 96, 8, vg(g, 0, 96, '#3d373e', '#1e1a1f'), 4);
      const c = [['#37a0c9', '#1d5a78'], ['#9dbb3b', '#5e7420'], ['#8f63d9', '#4c2d90']][v % 3];
      rr(g, 9, 11, w - 18, 74, 3, vg(g, 11, 85, c[0], c[1]), 2.5);
      sign(g, ['UP!', 'NEXT', 'LEVEL', 'GO!'][v % 4], w / 2, 46, 24);
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.moveTo(20, 85); g.lineTo(54, 11); g.lineTo(84, 11); g.lineTo(50, 85); g.fill();
      break;
    }
    case 'planter': {
      // a wooden box of plants hanging over its edge
      const n = Math.max(5, Math.round(w / 20));
      for (let i = 0; i < n; i++) { const x = 10 + ((w - 20) * i) / (n - 1), len = 16 + ((v * 5 + i * 17) % 28); line(g, [x, 34, x + 3, 34 + len], 3, SMART.leafLo ?? '#2f7d38'); for (let q = 40; q < 34 + len; q += 9) { g.fillStyle = (i + q) % 2 ? SMART.leaf : SMART.leafHi; g.beginPath(); g.ellipse(x + ((q / 9) % 2 ? -5 : 7), q, 7, 4.4, (q / 9) % 2 ? 0.5 : -0.5, 0, TAU); g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); } }
      rr(g, 0, 0, w, 40, 6, vg(g, 0, 40, '#efcb98', '#c98f52'));
      g.fillStyle = 'rgba(120,70,30,0.35)'; for (let x = 22; x < w - 8; x += 26) g.fillRect(x, 6, 3, 30);
      g.fillStyle = SMART.leaf; g.fillRect(4, 1, w - 8, 6); g.fillStyle = SMART.leafHi; for (let x = 10; x < w - 8; x += 15) { g.beginPath(); g.arc(x, 4, 5, Math.PI, 0); g.fill(); }
      line(g, [3, 1, w - 3, 1], 3);
      break;
    }
    case 'pouf': {
      // the soft cube: it throws you up
      const c = [[SMART.redHi, SMART.red, SMART.redLo], [SMART.petrolHi, SMART.petrol, SMART.petrolLo], [SMART.oliveHi, SMART.olive, SMART.oliveLo]][v % 3];
      for (const x of [14, w - 14]) line(g, [x, 54, x, 66], 6, SMART.blackLo);
      rr(g, 0, 16, w, 44, 12, vg(g, 16, 60, c[1], c[2]), 4);
      rr(g, -4, 0, w + 8, 24, 12, vg(g, 0, 24, c[0], c[1]), 4);
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.roundRect(10, 4, w - 34, 5, 3); g.fill();
      // arrows up: this one jumps
      for (const x of [w / 2 - 16, w / 2 + 16]) line(g, [x - 8, 46, x, 37, x + 8, 46], 5, '#fff');
      break;
    }
    case 'lift': {
      // window cleaner's platform on two cables
      for (const x of [14, w - 14]) { line(g, [x, -126, x, 4], 5); line(g, [x, -126, x, 4], 2, '#c9d2da'); }
      rr(g, 0, 8, w, 34, 4, vg(g, 8, 42, '#ffd45a', '#e39a1d'));
      g.save(); g.beginPath(); g.roundRect(2, 12, w - 4, 26, 2); g.clip(); g.fillStyle = SMART.black; for (let x = -20; x < w; x += 34) { g.beginPath(); g.moveTo(x, 38); g.lineTo(x + 14, 38); g.lineTo(x + 34, 12); g.lineTo(x + 20, 12); g.fill(); } g.restore();
      rr(g, -3, 0, w + 6, 12, 4, '#e7edf2');
      break;
    }
    case 'cloud': {
      const puffs: [number, number, number][] = [[w * 0.08, 22, 20], [w * 0.33, 30, 27], [w * 0.62, 29, 29], [w * 0.92, 22, 20], [w * 0.48, 37, 24]];
      // flat on top, where the feet go
      g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.roundRect(-2, 0, w + 4, 24, 11); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.fillStyle = vg(g, 0, 60, '#ffffff', '#cfe3f6'); g.fill();
      g.fillStyle = 'rgba(130,170,215,0.5)'; for (const [x, y, r] of puffs.slice(1, 4)) { g.beginPath(); g.ellipse(x, y + r * 0.6, r * 0.6, r * 0.18, 0, 0, TAU); g.fill(); }
      break;
    }
    case 'balloon': {
      const cs = [[SMART.red, SMART.redLo], ['#2f6fe0', '#1d469a'], ['#f2b632', '#b07f12']];
      const up = -112;
      for (const [i, x] of [w * 0.16, w * 0.84].entries()) {
        const c = cs[(v + i) % 3], bx = x + (i ? 8 : -8);
        line(g, [x, 4, bx, up + 34], 2.5);
        g.beginPath(); g.ellipse(bx, up, 25, 31, 0, 0, TAU); const q = g.createRadialGradient(bx - 8, up - 12, 3, bx, up, 32); q.addColorStop(0, '#ffffff'); q.addColorStop(0.22, c[0]); q.addColorStop(1, c[1]); g.fillStyle = q; g.fill(); g.lineWidth = 3.5; g.strokeStyle = INK; g.stroke();
        g.fillStyle = c[1]; g.beginPath(); g.moveTo(bx - 6, up + 38); g.lineTo(bx, up + 30); g.lineTo(bx + 6, up + 38); g.closePath(); g.fill(); g.lineWidth = 2.5; g.stroke(); shine(g, bx, up, 26);
      }
      plank(g, w, 16);
      break;
    }
    case 'plane': {
      // a paper plane made of squared paper
      g.lineJoin = 'round';
      const poly = (p: number[], f: string) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = f; g.fill(); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); };
      poly([w * 0.2, 4, w + 22, 6, w * 0.34, 44], '#b9cbe0');
      poly([-14, 0, w + 22, 6, w * 0.24, 24], '#ffffff');
      g.save(); g.beginPath(); g.moveTo(-14, 0); g.lineTo(w + 22, 6); g.lineTo(w * 0.24, 24); g.clip(); g.strokeStyle = 'rgba(70,130,210,0.3)'; g.lineWidth = 1.5; for (let x = -10; x < w + 20; x += 12) { g.beginPath(); g.moveTo(x, -4); g.lineTo(x, 28); g.stroke(); } g.restore();
      line(g, [0, 0, w, 0], 5, '#ffffff'); line(g, [-14, -1, w + 20, 3], 3.5);
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; for (const y of [10, 22]) { g.beginPath(); g.moveTo(-20, y); g.lineTo(-20 + (y - 40) * 0.2, y); g.stroke(); }
      break;
    }
    default: { // floor
      const c = [[SMART.red, SMART.redHi, SMART.redLo], ['#dfe8f4', '#ffffff', '#a9bcd2']][v === -1 ? 1 : 0];
      rr(g, 0, 0, w, 12, 0, '#eee7df', 0); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(0, 0, w, 3);
      g.strokeStyle = 'rgba(110,95,88,0.4)'; g.lineWidth = 2; g.beginPath(); for (let x = 48; x < w; x += 48) { g.moveTo(x, 1); g.lineTo(x, 12); } g.stroke();
      rr(g, 0, 12, w, 18, 0, c[0], 0); g.fillStyle = c[1]; g.fillRect(0, 12, w, 5); g.fillStyle = c[2]; g.fillRect(0, 25, w, 5);
      line(g, [0, 0, w, 0], 4); line(g, [0, 12, w, 12], 2.5); line(g, [0, 30, w, 30], 4);
    }
  }
  g.restore();
}

/** The summit's prize: a golden cup on a podium with a flag. (0, 0) = centre of its base. */
export function summit(g: G) {
  g.save(); g.lineJoin = 'round';
  rr(g, -92, -34, 184, 34, 4, vg(g, -34, 0, SMART.redHi, SMART.redLo), 4); rr(g, -62, -66, 124, 34, 4, vg(g, -66, -32, '#ffffff', '#d9d3cc'), 4);
  sign(g, 'TOP', 0, -48, 18, SMART.red, { shadow: 'rgba(0,0,0,0)' });
  const gold = vg(g, -190, -66, '#fff1ab', '#ffcf3a', '#d28a10');
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 44, -154, 20, 24, 0, 0, TAU); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); g.lineWidth = 8; g.strokeStyle = '#f6bd2e'; g.stroke(); }
  g.beginPath(); g.moveTo(-46, -190); g.lineTo(46, -190); g.quadraticCurveTo(44, -120, 12, -108); g.lineTo(12, -84); g.lineTo(30, -80); g.lineTo(30, -66); g.lineTo(-30, -66); g.lineTo(-30, -80); g.lineTo(-12, -84); g.lineTo(-12, -108); g.quadraticCurveTo(-44, -120, -46, -190); g.closePath(); g.fillStyle = gold; g.fill(); g.lineWidth = 4.5; g.strokeStyle = INK; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-24, -160, 6, 20, 0.12, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 7 : 16; g.lineTo(8 + Math.cos(a) * r, -154 + Math.sin(a) * r); } g.closePath(); g.fill();
  g.restore();
}
