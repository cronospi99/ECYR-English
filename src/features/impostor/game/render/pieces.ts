/* Furniture and props, drawn in world coordinates. The rectangle of a piece is its footprint on the floor (what you
   bump into); most pieces stand taller than that and are drawn above it. Everything here is original line art. */
import type { Furniture } from "../map";
import { DISPLAY, K, MONO, box, hgrad, label, line, mix, oval, rng, rr, shade, solid, vgrad, type Ctx } from "./draw";

const BOOKS = ["#e23d4f", "#3a5bc7", "#f5c518", "#2fb3a0", "#9b6bd3", "#f07a1a", "#eeeae0", "#7bbf5a"];
const WOOD = "#a8774a", DARKWOOD = "#6b4a2e", STEEL = "#8b969c", CREAM = "#f2efe6";

/* how far a piece rises above its footprint, and how far it spills over the sides */
const TALL: Record<string, number> = {
  tree: 190, palm: 150, lamp: 170, statue: 150, shelf: 40, shelfH: 54, bookcase: 66, lockers: 70, rack: 70, fridge: 80, vending: 84, arcade: 84, depboard: 90, screen: 74, board: 60, hoop: 110,
  skeleton: 96, bust: 80, easel: 90, plant: 76, planter: 96, plantbed: 54, globe: 64, speakers: 62, shopshelf: 66, perfume: 54, booth: 76, xray: 56, console: 40, kiosk: 90, radiodesk: 34, piano: 50, drums: 46,
  stage: 26, flag: 110, counter: 34, counter2: 34, checkin: 44, gatedesk: 40, frontdesk: 36, bar: 40, engine: 60, washers: 56, stove: 40, coffeebar: 44, stallsH: 66, stalls: 40, sinksH: 40, filing: 56, bookcaseV: 60,
  bossdesk: 34, crate: 40, barrels: 46, parcels: 60, suitcases: 50, mats: 26, bleachers: 40, frames: 50, clock: 40, ac: 24, hedge: 52, barrier: 34, trolley: 40, toolcart: 44, radar: 40, wing: 30, basket: 30, bedN: 26, scale: 60, foosball: 30, podium: 46, bell: 20, ballrack: 50, npc: 0, sofa: 26, sofaV: 22, toybox: 34, salesdesk: 26, cafetable: 26
};
const WIDE: Record<string, number> = { tree: 90, palm: 70, lamp: 30, planter: 26, wing: 30, hoop: 20 };
export const tall = (f: Furniture) => TALL[f.kind] ?? 26;
export const spill = (f: Furniture) => WIDE[f.kind] ?? 12;

const shadow = (c: Ctx, x: number, y: number, rx: number, ry: number) => { c.fillStyle = "rgba(8,10,14,0.3)"; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };

function books(c: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  const R = rng(seed); let px = x;
  while (px < x + w - 6) {
    const bw = Math.min(x + w - px, 7 + R() * 8), bh = h * (0.72 + R() * 0.26);
    c.fillStyle = BOOKS[Math.floor(R() * BOOKS.length)]; c.fillRect(px, y + h - bh, bw, bh);
    c.fillStyle = "rgba(255,255,255,0.3)"; c.fillRect(px + 1.5, y + h - bh + 3, 1.6, bh - 6);
    c.fillStyle = "rgba(0,0,0,0.45)"; c.fillRect(px + bw - 1, y + h - bh, 1.2, bh);
    px += bw + 0.6;
  }
}
/* leafy ball: three tones of overlapping blobs */
function foliage(c: Ctx, x: number, y: number, r: number, col: string, seed: number, squash = 0.86) {
  const R = rng(seed);
  const blobs = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 7 + R(); const d = r * (0.42 + R() * 0.2); return [x + Math.cos(a) * d, y + Math.sin(a) * d * squash, r * (0.42 + R() * 0.12)] as const; });
  c.fillStyle = K; blobs.forEach(([bx, by, br]) => { c.beginPath(); c.arc(bx, by, br + 3.5, 0, 7); c.fill(); });
  c.beginPath(); c.ellipse(x, y, r * 0.8, r * 0.74 * squash, 0, 0, 7); c.fill();
  c.fillStyle = shade(col, 0.74); blobs.forEach(([bx, by, br]) => { c.beginPath(); c.arc(bx, by, br, 0, 7); c.fill(); });
  c.beginPath(); c.ellipse(x, y, r * 0.8, r * 0.74 * squash, 0, 0, 7); c.fill();
  c.fillStyle = col; blobs.forEach(([bx, by, br]) => { c.beginPath(); c.arc(bx - br * 0.16, by - br * 0.24, br * 0.8, 0, 7); c.fill(); });
  c.fillStyle = shade(col, 1.22); blobs.filter((_, i) => i % 2).forEach(([bx, by, br]) => { c.beginPath(); c.arc(bx - br * 0.3, by - br * 0.42, br * 0.38, 0, 7); c.fill(); });
}
function leaves(c: Ctx, x: number, y: number, len: number, n: number, col: string, spread = 2.6) {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + ((i / (n - 1)) - 0.5) * spread, l = len * (1 - Math.abs(i / (n - 1) - 0.5) * 0.35);
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l, nx = -Math.sin(a) * l * 0.2, ny = Math.cos(a) * l * 0.2;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + nx, y + Math.sin(a) * l * 0.5 + ny, ex, ey); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 - nx, y + Math.sin(a) * l * 0.5 - ny, x, y);
    c.fillStyle = shade(col, i % 2 ? 0.86 : 1.08); c.fill(); c.lineWidth = 2.5; c.strokeStyle = K; c.stroke();
    line(c, [x, y, x + (ex - x) * 0.8, y + (ey - y) * 0.8], 1.2, shade(col, 0.6));
  }
}
function chair(c: Ctx, x: number, y: number, col: string) {
  shadow(c, x, y + 4, 15, 7);
  oval(c, x, y, 13, 9, col, 2.5); oval(c, x, y - 2.5, 9.5, 5.5, col.startsWith("#") ? shade(col, 1.25) : col, 0);
}
function screenArt(c: Ctx, x: number, y: number, w: number, h: number, hue = "#3fa7d6") {
  box(c, x, y, w, h, 3, vgrad(c, y, y + h, shade(hue, 1.3), shade(hue, 0.7)), 2.5);
  c.fillStyle = "rgba(255,255,255,0.75)"; for (let i = 0; i < 3; i++) c.fillRect(x + 5, y + 5 + i * (h - 8) / 3, (w - 12) * [0.8, 0.55, 0.68][i], 2.4);
}
function cup(c: Ctx, x: number, y: number, col = CREAM) { box(c, x - 6, y - 10, 12, 11, 3, col, 2); c.lineWidth = 2; c.strokeStyle = K; c.beginPath(); c.arc(x + 7, y - 5, 3.5, -1.4, 1.4); c.stroke(); oval(c, x, y - 10, 5, 2, "#5e3b25", 0); }
function plate(c: Ctx, x: number, y: number, food: string) { oval(c, x, y, 13, 7, "#fff", 2); oval(c, x, y - 2, 7, 4, food, 1.5); }

export function drawPiece(c: Ctx, f: Furniture) {
  const { x, y, w, h } = f, cx = x + w / 2, b = y + h, seed = Math.abs(Math.round(x * 7 + y * 13));
  c.lineJoin = "round"; c.lineCap = "round";
  switch (f.kind) {
    /* ------------------------------------------------ desks and tables */
    case "desk": case "salesdesk": case "examdesk": case "gatedesk": {
      const top = f.kind === "salesdesk" ? CREAM : f.kind === "gatedesk" ? "#3a5bc7" : f.kind === "examdesk" ? "#d9c9a4" : "#c9a36d";
      const z = f.kind === "gatedesk" ? 38 : 22;
      if (f.kind !== "gatedesk") chair(c, cx, b + 16, "#4a5359");
      solid(c, x, y, w, h, z, top, f.kind === "gatedesk" ? "#253c8c" : DARKWOOD);
      if (f.kind === "salesdesk") { screenArt(c, x + 10, y - z - 22, 34, 24); box(c, x + w - 40, y - z + 8, 26, 17, 2, "#fff", 2); line(c, [x + w - 36, y - z + 19, x + w - 30, y - z + 14, x + w - 25, y - z + 17, x + w - 18, y - z + 11], 2, "#e23d4f"); }
      else if (f.kind === "gatedesk") { screenArt(c, x + 14, y - z - 18, 34, 22, "#7bbf5a"); label(c, `GATE ${f.label || ""}`, cx, b - 14, 17, "#f5c518"); }
      else { c.save(); c.translate(cx - 6, y - z + h / 2); c.rotate(-0.08); box(c, -17, -13, 34, 25, 1, "#fff", 1.8); for (let i = 0; i < 4; i++) line(c, [-12, -8 + i * 5, i === 3 ? 2 : 12, -8 + i * 5], 1.2, "#9aa3ad"); c.restore(); line(c, [cx + 20, y - z + 12, cx + 32, y - z + 26], 4, "#f5c518"); }
      return;
    }
    case "kidtable":
      [-1, 1].forEach((s, i) => chair(c, cx + s * (w / 2 - 24), b + 14, i ? "#3a5bc7" : "#e23d4f"));
      solid(c, x, y, w, h, 18, "#f5c518", "#b8860b", 16);
      box(c, cx - 26, y - 4, 24, 18, 2, "#fff", 2); [["#e23d4f", 8], ["#3a5bc7", 18], ["#7bbf5a", 28]].forEach(([k, dx]) => line(c, [cx + (dx as number), y - 2, cx + (dx as number) + 4, y + 14], 4, k as string));
      return;
    case "readtable": case "bigtable": case "meeting": case "coffeetable": {
      const low = f.kind === "coffeetable";
      if (!low) for (let i = 0; i < Math.floor(w / 90); i++) chair(c, x + 45 + i * 90, b + 14, f.kind === "readtable" ? "#2fb3a0" : "#4a5359");
      solid(c, x, y, w, h, low ? 14 : 24, WOOD, DARKWOOD, 9);
      const ty = y - (low ? 14 : 24);
      c.lineWidth = 1.6; c.strokeStyle = "rgba(94,59,37,0.55)"; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + 10, ty + (h * i) / 4); c.bezierCurveTo(cx - 20, ty + (h * i) / 4 - 4, cx + 20, ty + (h * i) / 4 + 4, x + w - 10, ty + (h * i) / 4); c.stroke(); }
      if (f.kind === "readtable") { openBook(c, cx - 36, ty + h / 2); openBook(c, cx + 40, ty + h / 2 + 6); lampSmall(c, cx, ty + h / 2 - 4); }
      if (f.kind === "bigtable") { cup(c, cx - 50, ty + 34); cup(c, cx + 60, ty + 56, "#e23d4f"); box(c, cx - 20, ty + 30, 34, 26, 1, "#fff", 2); box(c, cx - 8, ty + 40, 34, 26, 1, "#fff8d8", 2); line(c, [cx - 2, ty + 48, cx + 18, ty + 48], 2, "#e23d4f"); }
      if (f.kind === "meeting") { for (let i = 0; i < 3; i++) { box(c, x + 34 + i * (w / 3), ty + 16, 32, 22, 2, i === 1 ? "#3b4349" : "#fff", 2); } cup(c, x + w - 30, ty + 40); }
      if (low) { cup(c, cx - 22, ty + 34); box(c, cx + 2, ty + 14, 30, 22, 2, "#e98fc0", 2); }
      return;
    }
    case "bossdesk":
      box(c, cx - 26, y - 62, 52, 40, 10, "#3b2417", 3);
      solid(c, x, y, w, h, 30, "#8a5a3b", "#4d2f1b", 6);
      box(c, cx - 22, y - 12, 44, 30, 2, "#fff", 2); line(c, [cx - 14, y, cx + 10, y], 2, "#9aa3ad"); line(c, [cx - 14, y + 8, cx + 4, y + 8], 2, "#3a5bc7");
      lampSmall(c, x + 30, y + 14); oval(c, x + w - 36, y - 2, 12, 12, "#f5c518", 2.5); line(c, [x + w - 42, y + 9, x + w - 45, y + 24, x + w - 36, y + 17, x + w - 27, y + 24, x + w - 30, y + 9], 3, "#e23d4f");
      return;
    case "chemtable":
      solid(c, x, y, w, h, 28, "#e6ebe4", "#4fb39a", 5);
      for (let i = 0; i < Math.floor(w / 46); i++) flask(c, x + 26 + i * 44, y - 6 + (i % 2) * 14, ["#8fd14f", "#ef8fc4", "#4fb7e8", "#f5c518"][(i + x) % 4], i % 2 === 0);
      return;
    case "labdesk": {
      const n = Math.max(1, Math.floor(w / 86)), step = w / n;
      for (let i = 0; i < n; i++) chair(c, x + step * (i + 0.5), b + 15, "#3a5bc7");
      solid(c, x, y, w, h, 24, "#2b3236", "#14181b", 4);
      for (let i = 0; i < n; i++) { const mx = x + step * (i + 0.5); box(c, mx - 4, y - 26, 8, 14, 1, "#14181b", 2); screenArt(c, mx - 27, y - 56, 54, 34); box(c, mx - 20, y + 4, 40, 10, 2, "#c9cfc9", 2); c.lineWidth = 4; c.strokeStyle = "#f5c518"; c.beginPath(); c.arc(mx + 30, y + 8, 7, Math.PI, 0); c.stroke(); }
      return;
    }
    case "radiodesk":
      chair(c, cx, b + 16, "#e23d4f");
      solid(c, x, y, w, h, 28, "#3b2f55", "#1f1830", 8);
      for (let i = 0; i < 7; i++) { line(c, [x + 26 + i * 15, y - 16, x + 26 + i * 15, y + 14], 2, "#0e1113"); box(c, x + 21 + i * 15, y - 10 + ((i * 7) % 18), 10, 7, 2, ["#e23d4f", "#f5c518", "#7bbf5a"][i % 3], 1.5); }
      line(c, [cx + 46, y, cx + 40, y - 34, cx + 22, y - 46], 5, STEEL); box(c, cx + 8, y - 60, 20, 26, 9, "#4a5359", 3); line(c, [cx + 10, y - 48, cx + 26, y - 48], 2, K);
      return;
    case "podium":
      solid(c, x, y, w, h, 44, WOOD, DARKWOOD, 4); openBook(c, cx, y - 22); line(c, [x + w - 10, y - 38, x + w - 16, y - 60], 3, K); oval(c, x + w - 16, y - 62, 5, 6, "#3b4349", 2); return;
    /* ------------------------------------------------ shelves */
    case "shelf": {
      solid(c, x, y, w, h, 34, DARKWOOD, "#4d3420", 3);
      const n = Math.floor(h / 24), R = rng(seed);
      for (let i = 0; i < n; i++) { const by = y - 30 + i * ((h - 6) / n); c.fillStyle = BOOKS[Math.floor(R() * BOOKS.length)]; c.fillRect(x + 5, by, w - 10, 17); c.lineWidth = 1.5; c.strokeStyle = K; c.strokeRect(x + 5, by, w - 10, 17); c.fillStyle = "rgba(255,255,255,0.28)"; c.fillRect(x + 7, by + 2, w - 14, 3); }
      return;
    }
    case "shelfH": case "bookcase": {
      const z = f.kind === "bookcase" ? 62 : 50;
      solid(c, x, y, w, h, z, "#7d5432", DARKWOOD, 3);
      const rows = 2, fh = (z - 8) / rows;
      for (let i = 0; i < rows; i++) { const ry = b - z + 2 + i * fh; c.fillStyle = "#2a1b10"; c.fillRect(x + 6, ry, w - 12, fh - 5); books(c, x + 8, ry + 1, w - 16, fh - 6, seed + i); }
      return;
    }
    case "filing": {
      solid(c, x, y, w, h, 52, "#a9b3b8", STEEL, 3);
      const n = Math.round(w / 45), sw = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { box(c, x + i * sw + 4, b - 50 + j * 24, sw - 8, 20, 2, "#c3cbcf", 1.8); line(c, [x + i * sw + sw / 2 - 7, b - 38 + j * 24, x + i * sw + sw / 2 + 7, b - 38 + j * 24], 3, "#4a5359"); }
      return;
    }
    case "lockers": {
      const vert = h > w; solid(c, x, y, w, h, 64, "#a9b3b8", STEEL, 3);
      if (vert) for (let i = 1; i < h / 50; i++) line(c, [x, y - 64 + i * 50, x + w, y - 64 + i * 50], 2);
      else for (let i = 1; i < w / 40; i++) line(c, [x + i * 40, b - 62, x + i * 40, b], 2);
      for (let i = 0; i < 3; i++) line(c, [x + 8, b - 50 + i * 6, x + Math.min(w - 8, 32), b - 50 + i * 6], 2, "#4a5359");
      return;
    }
    case "rack": case "shopshelf": {
      const z = 64; solid(c, x, y, w, h, z, "#8b969c", "#4a5359", 3);
      const R = rng(seed);
      for (let j = 0; j < 2; j++) { const ry = b - z + 4 + j * 30; c.fillStyle = "#1b2023"; c.fillRect(x + 6, ry, w - 12, 25);
        for (let px = x + 10; px < x + w - 26;) { const iw = 16 + R() * 14, ih = 12 + R() * 10; const col = f.kind === "rack" ? ["#a8774a", "#3a5bc7", "#7bbf5a", "#c9a227", "#e23d4f"][Math.floor(R() * 5)] : ["#ef8fc4", "#4fb7e8", "#f5c518", "#9b6bd3", "#f2efe6"][Math.floor(R() * 5)]; box(c, px, ry + 25 - ih, iw, ih, f.kind === "rack" ? 2 : 5, col, 1.8); px += iw + 4; } }
      return;
    }
    case "parcels": case "crate": case "suitcases": case "basket": case "toybox": {
      if (f.kind === "suitcases") { [["#e23d4f", 0, 0.62, 44], ["#3a5bc7", 0.4, 0.6, 36], ["#f5c518", 0.16, 0.5, 26]].forEach(([k, dx, ww, z], i) => { const sx = x + w * (dx as number), sy = y + (i * h) / 4; solid(c, sx, sy, w * (ww as number), h * 0.5, z as number, k as string, k as string, 8); c.lineWidth = 3; c.strokeStyle = K; c.strokeRect(sx + (w * (ww as number)) / 2 - 10, sy - (z as number) - 7, 20, 7); }); return; }
      if (f.kind === "parcels") { [[0, 0.55, 40, 0], [0.5, 0.5, 28, 0.1], [0.15, 0.4, 58, 0.45]].forEach(([dx, ww, z, dy]) => { const px = x + w * dx, pw = w * ww, py = y + h * dy, ph = h * 0.55; solid(c, px, py, pw, ph, z, "#c79a63", "#a8774a", 3); c.fillStyle = "#e8d3a8"; c.fillRect(px + pw / 2 - 5, py - z + 2, 10, ph - 4); }); return; }
      if (f.kind === "toybox") { solid(c, x, y, w, h, 30, "#3a5bc7", "#253c8c", 6); oval(c, cx - 18, y - 10, 17, 15, "#a8774a", 3); oval(c, cx - 30, y - 23, 6, 6, "#a8774a", 2.5); oval(c, cx - 6, y - 23, 6, 6, "#a8774a", 2.5); oval(c, cx - 23, y - 12, 2, 2.5, K, 0); oval(c, cx - 13, y - 12, 2, 2.5, K, 0); oval(c, cx + 24, y, 14, 14, "#e23d4f", 3); line(c, [cx + 11, y - 2, cx + 37, y + 2], 3, "#fff"); return; }
      if (f.kind === "basket") { solid(c, x, y, w, h, 26, "#eeeae0", "#c9cfc9", 10); oval(c, cx - 10, y - 14, 15, 9, "#4fb7e8", 2); oval(c, cx + 10, y - 18, 13, 8, "#ef8fc4", 2); return; }
      solid(c, x, y, w, h, 36, "#b98a5c", "#8a5a3b", 3); line(c, [x + 4, b - 32, x + w - 4, b - 4], 4, "#6b4a2e"); line(c, [x + w - 4, b - 32, x + 4, b - 4], 4, "#6b4a2e"); line(c, [x + 4, y - 36 + h / 2, x + w - 4, y - 36 + h / 2], 2, "#8a5a3b"); return;
    }
    /* ------------------------------------------------ counters */
    case "counter": case "counter2": case "bar": case "coffeebar": case "checkin": case "frontdesk": {
      const front = f.c || (f.kind === "bar" ? "#4d2f1b" : f.kind === "checkin" ? "#253c8c" : f.kind === "frontdesk" ? "#2b3236" : f.kind === "counter2" ? "#253c8c" : f.kind === "coffeebar" ? DARKWOOD : "#b4441f");
      if (f.kind === "bar") for (let i = 0; i < 4; i++) { shadow(c, x + 40 + i * ((w - 80) / 3), b + 22, 13, 6); oval(c, x + 40 + i * ((w - 80) / 3), b + 10, 13, 8, "#c9a227", 3); }
      solid(c, x, y, w, h, 34, f.kind === "frontdesk" ? "#4a5359" : "#e6e2d6", front, 6);
      if (f.kind === "counter") { for (let i = 0; i < Math.floor(w / 44); i++) [() => cup(c, x + 24 + i * 44, y + 2), () => plate(c, x + 24 + i * 44, y - 4, "#c9884a"), () => plate(c, x + 24 + i * 44, y - 4, "#ef8fc4")][i % 3](); c.fillStyle = "rgba(255,255,255,0.22)"; for (let i = 0; i < w / 30; i += 2) c.fillRect(x + 4 + i * 30, b - 30, Math.min(26, w - 8 - i * 30), 26); }
      if (f.kind === "bar") { for (let i = 0; i < 6; i++) box(c, x + 24 + i * 40, y - 48, 11, 26, 3, ["#3f8f4a", "#e23d4f", "#f5c518"][i % 3], 2); }
      if (f.kind === "coffeebar") { box(c, x + 12, y - 62, 46, 42, 5, "#3b4349", 3); oval(c, x + 26, y - 50, 4, 4, "#e23d4f", 1.5); oval(c, x + 42, y - 50, 4, 4, "#7bbf5a", 1.5); cup(c, x + 35, y - 21); cup(c, x + 84, y + 2, "#e23d4f"); cup(c, x + 106, y + 4); }
      if (f.kind === "checkin") { screenArt(c, x + 16, y - 56, 40, 26, "#f5c518"); box(c, x + 80, y - 26, 34, 20, 2, "#fff", 2); label(c, "CHECK-IN", cx, b - 12, 15, "#f5c518"); }
      if (f.kind === "frontdesk") { hazard(c, x + 4, b - 12, w - 8, 9); label(c, "ECYR ENGLISH", cx, b - 17, Math.min(17, w / 11), "#f5c518"); screenArt(c, x + w - 62, y - 60, 44, 28); cup(c, x + 30, y - 6); }
      if (f.kind === "counter2") { label(c, f.label || "INFO", cx, b - 10, 18, "#f5c518"); screenArt(c, x + 30, y - 58, 40, 26); if (w > 250) screenArt(c, x + w - 80, y - 58, 40, 26); box(c, cx - 18, y - 22, 36, 22, 2, "#fff", 2); }
      return;
    }
    case "stove": solid(c, x, y, w, h, 38, "#4a5359", "#8b969c", 4); [0, 1, 2].forEach((i) => { oval(c, x + 28 + i * 50, y - 12, 17, 9, "#1b2023", 2.5); if (i !== 1) oval(c, x + 28 + i * 50, y - 12, 11, 5.5, "#f07a1a", 0); }); box(c, x + 62, y - 44, 36, 26, 5, "#c9cfc9", 3); line(c, [x + 58, y - 34, x + 102, y - 34], 4, K); for (let i = 0; i < 3; i++) oval(c, x + 24 + i * 24, b - 24, 5, 5, "#e23d4f", 2); return;
    case "fridge": solid(c, x, y, w, h, 76, "#dfe5e6", "#c3cbcf", 5); line(c, [x + 3, b - 48, x + w - 3, b - 48], 3); line(c, [x + 10, b - 40, x + 10, b - 18], 4, "#4a5359"); line(c, [x + 10, b - 70, x + 10, b - 56], 4, "#4a5359"); box(c, x + 24, b - 72, 18, 16, 1, "#f5c518", 2); return;
    case "vending": case "arcade": {
      const col = f.kind === "arcade" ? "#6c45a0" : "#e23d4f"; solid(c, x, y, w, h, 80, shade(col, 1.1), col, 5);
      if (f.kind === "arcade") { screenArt(c, x + 9, b - 74, w - 18, 32, "#8fd14f"); oval(c, x + 18, b - 32, 5, 5, "#e23d4f", 2); oval(c, x + w - 18, b - 32, 5, 5, "#f5c518", 2); label(c, "PLAY", cx, b - 8, 14, "#f5c518"); }
      else { box(c, x + 7, b - 74, w - 14, 48, 3, "#bfe4f2", 2.5); for (let i = 0; i < 3; i++) for (let j = 0; j < Math.floor((w - 20) / 13); j++) box(c, x + 11 + j * 13, b - 70 + i * 15, 9, 11, 2, BOOKS[(i * 3 + j) % 7], 1.2); box(c, x + 12, b - 20, w - 24, 12, 2, "#1b2023", 2); }
      return;
    }
    case "cafetable": {
      const rx = w / 2 - 6; [[-1, 0], [1, 0]].forEach(([s]) => chair(c, cx + s * (w / 2 + 6), y + h / 2 + 10, "#b4441f"));
      shadow(c, cx + 3, b - 8, rx, 18); box(c, cx - 7, y + h / 2 - 12, 14, h / 2, 3, "#4a5359", 3); oval(c, cx, b - 6, 22, 9, "#3b4349", 3); oval(c, cx, y + h / 2 - 12, rx, h * 0.33, vgrad(c, y, y + h * 0.7, "#fffdf6", "#d8d2c2"), 3.5);
      plate(c, cx - 18, y + h / 2 - 14, ["#e8b04a", "#e98fc0", "#8fd14f"][seed % 3]); cup(c, cx + 18, y + h / 2 - 8, seed % 2 ? CREAM : "#4fb7e8"); return;
    }
    /* ------------------------------------------------ sofas and seats */
    case "sofa": { const k = f.c || "#9b6bd3"; c.fillStyle = "rgba(8,10,14,0.28)"; rr(c, x - 2, y + 8, w + 8, h + 4, 16); c.fill(); box(c, x, y - 24, w, h * 0.7, 14, shade(k, 0.78)); box(c, x + 10, y + 2, w - 20, h - 8, 10, vgrad(c, y, b, shade(k, 1.18), k)); line(c, [cx, y + 6, cx, b - 10], 2.5, shade(k, 0.6)); box(c, x - 4, y - 6, 18, h + 4, 9, k); box(c, x + w - 14, y - 6, 18, h + 4, 9, k); box(c, x + 24, y - 8, 28, 22, 7, "#f5c518", 2.5); return; }
    case "sofaV": { const k = f.c || "#9b6bd3"; c.fillStyle = "rgba(8,10,14,0.28)"; rr(c, x, y + 8, w + 8, h + 3, 16); c.fill(); box(c, x, y - 16, w, h + 14, 14, k); box(c, x + 16, y - 2, w - 22, h - 16, 9, hgrad(c, x, x + w, shade(k, 0.95), shade(k, 1.25))); line(c, [x + 18, y + h / 2 - 8, x + w - 8, y + h / 2 - 8], 2.5, shade(k, 0.6)); return; }
    case "seats": case "gateseats": {
      const n = Math.max(2, Math.floor(w / (f.kind === "seats" ? 32 : 46))), sw = w / n, k = f.kind === "seats" ? "#b4441f" : "#3a5bc7";
      c.fillStyle = "rgba(8,10,14,0.28)"; rr(c, x, y + 6, w + 6, h, 8); c.fill();
      for (let i = 0; i < n; i++) { const sx = x + i * sw; box(c, sx + 2, y - 20, sw - 4, 32, 8, shade(k, 0.82)); box(c, sx + 2, y + 8, sw - 4, h - 12, 7, vgrad(c, y + 8, b, shade(k, 1.22), k)); }
      return;
    }
    case "bench": { const vert = h > w; if (vert) { solid(c, x, y, w, h, 16, WOOD, DARKWOOD, 5); for (let i = 1; i < 3; i++) line(c, [x + (w * i) / 3, y - 12, x + (w * i) / 3, b - 20], 2, "#7d5432"); return; } box(c, x + 8, b - 14, 10, 14, 2, "#3b4349", 2.5); box(c, x + w - 18, b - 14, 10, 14, 2, "#3b4349", 2.5); solid(c, x, y, w, h - 8, 14, "#b98a5c", DARKWOOD, 5); line(c, [x + 6, y + 2, x + w - 6, y + 2], 2, "#7d5432"); return; }
    case "bleachers": for (let i = 2; i >= 0; i--) { const sy = y + ((2 - i) * h) / 3; solid(c, x, sy, w, h / 3, 12 + i * 12, i % 2 ? "#f07a1a" : "#eeeae0", "#4a5359", 3); } return;
    /* ------------------------------------------------ nature */
    case "tree": { shadow(c, cx + 14, b - 2, 74, 26); box(c, cx - 11, y - 62, 22, 62 + h, 7, hgrad(c, cx - 11, cx + 11, "#8a5a3b", "#5e3b25"), 3.5); const k = ["#5f9a2b", "#3f8f4a", "#7bab3a"][seed % 3]; foliage(c, cx, y - 108, 72, k, seed); return; }
    case "palm": shadow(c, cx + 8, b - 4, 44, 14); solid(c, x, y, w, h, 14, "#b4693f", "#8a4a2a", 8); c.lineWidth = 13; c.strokeStyle = K; c.beginPath(); c.moveTo(cx, y - 6); c.quadraticCurveTo(cx + 10, y - 50, cx + 2, y - 92); c.stroke(); c.lineWidth = 8; c.strokeStyle = "#a8774a"; c.stroke(); leaves(c, cx + 2, y - 90, 62, 9, "#3f8f4a", 4.4); return;
    case "plant": case "plants": solid(c, cx - 18, b - 32, 36, 28, 18, "#5e3b25", "#c9683a", 7); leaves(c, cx, b - 48, Math.max(44, w * 0.9), 7, "#3f8f4a", 2.8); return;
    case "planter": shadow(c, cx + 6, b, w * 0.6, 20); oval(c, cx, b - 22, w / 2, 24, "#8a8375", 4); box(c, x, y + h / 2 - 18, w, h / 2 - 2, 10, hgrad(c, x, x + w, "#c6bfac", "#8d8573"), 0); line(c, [x, y + h / 2 - 16, x, b - 24], 4); line(c, [x + w, y + h / 2 - 16, x + w, b - 24], 4); oval(c, cx, y + h / 2 - 18, w / 2, 24, "#d9d2bf", 4); oval(c, cx, y + h / 2 - 18, w / 2 - 9, 17, "#4d3420", 2.5); foliage(c, cx, y + h / 2 - 54, w * 0.46, "#4f9a3c", seed); [[-24, -62], [14, -78], [28, -46], [-6, -44]].forEach(([dx, dy], i) => oval(c, cx + dx, y + h / 2 + dy, 6, 6, ["#ef8fc4", "#f5c518", "#fff"][i % 3], 2)); return;
    case "plantbed": { solid(c, x, y, w, h, 16, "#5e3b25", "#a8774a", 5); const R = rng(seed); for (let i = 0; i < Math.floor(w / 30); i++) { const px = x + 18 + i * 30; if (seed % 2) leaves(c, px, y + 12 + (i % 2) * 14, 28 + R() * 14, 5, i % 2 ? "#5f9a2b" : "#3f8f4a", 2.2); else { line(c, [px, y + 16, px, y - 22], 4, "#3f8f4a"); foliage(c, px, y - 24, 13, "#5f9a2b", seed + i); oval(c, px + 5, y - 20, 5, 6, "#e23d4f", 2); } } box(c, x + 8, b - 26, 34, 16, 2, "#fff", 2); return; }
    case "flowerbed": { box(c, x, y, w, h, 14, "#5e3b25", 3.5, "#3b2417"); const R = rng(seed); for (let i = 0; i < (w * h) / 260; i++) { const px = x + 10 + R() * (w - 20), py = y + 10 + R() * (h - 18); oval(c, px, py + 3, 8, 6, "#3f8f4a", 0); const k = ["#e23d4f", "#f5c518", "#ef8fc4", "#fff"][Math.floor(R() * 4)]; [0, 1, 2, 3, 4].forEach((j) => oval(c, px + Math.cos(j * 1.256) * 4, py + Math.sin(j * 1.256) * 4, 3, 3, k, 0)); oval(c, px, py, 2.2, 2.2, "#c9a227", 0); } return; }
    case "hedge": {
      c.fillStyle = "rgba(8,10,14,0.3)"; rr(c, x - 2, y + 8, w + 14, h + 5, 14); c.fill();
      const z = 46, R = rng(seed); box(c, x - 2, y - z, w + 4, h + z, 14, vgrad(c, y - z, b, "#4f8f35", "#22491c"), 4);
      c.save(); rr(c, x - 2, y - z, w + 4, h + z, 14); c.clip(); box(c, x - 2, y - z, w + 4, h + 4, 14, "#69aa42", 0);
      for (let i = 0; i < (w * (h + z)) / 90; i++) { const px = x + R() * w, py = y - z + R() * (h + z), top = py < y - z + h; c.fillStyle = top ? (R() < 0.5 ? "#7fc04f" : "#5a9a38") : R() < 0.5 ? "#3f7a2c" : "#2f6123"; c.beginPath(); c.ellipse(px, py, 5 + R() * 4, 3.5 + R() * 2, R() * 3, 0, 7); c.fill(); }
      c.restore(); return;
    }
    /* ------------------------------------------------ outdoors */
    case "lamp": shadow(c, cx, b, 18, 8); box(c, cx - 9, b - 16, 18, 16, 4, "#2b3236", 3); line(c, [cx, b - 12, cx, y - 128], 9, K); line(c, [cx, b - 12, cx, y - 128], 4, "#5b666d"); box(c, cx - 15, y - 160, 30, 34, 7, vgrad(c, y - 160, y - 126, "#fff6c8", "#f5c518"), 3.5); line(c, [cx - 19, y - 161, cx + 19, y - 161], 7, "#2b3236"); return;
    case "statue": shadow(c, cx + 6, b, w * 0.62, 20); solid(c, x, y + 10, w, h - 10, 24, "#d9d2bf", "#a39b88", 6); solid(c, x + 18, y + 20, w - 36, h - 40, 52, "#e5e0d2", "#b3ab97", 5); box(c, cx - 26, y - 92, 52, 38, 5, "#8fb0a6", 3.5); c.beginPath(); c.moveTo(cx, y - 90); c.lineTo(cx, y - 56); c.lineWidth = 3; c.strokeStyle = "#4d6f66"; c.stroke(); for (let i = 0; i < 3; i++) { line(c, [cx - 20, y - 82 + i * 8, cx - 6, y - 80 + i * 8], 2, "#4d6f66"); line(c, [cx + 6, y - 80 + i * 8, cx + 20, y - 82 + i * 8], 2, "#4d6f66"); } label(c, "LEARN", cx, y - 14, 15, "#5b5546"); return;
    case "kiosk": case "booth": { solid(c, x, y, w, h, 36, "#e6e2d6", f.kind === "booth" ? "#6c45a0" : "#d0552a", 6); box(c, x + 8, y - 84, w - 16, 50, 4, "rgba(170,220,240,0.55)", 3); box(c, x - 8, y - 96, w + 16, 22, 6, f.kind === "booth" ? "#9b6bd3" : "#f5c518", 3.5); label(c, f.label || "PASSPORTS", cx, y - 79, f.label ? 17 : 13, K); return; }
    case "bell": shadow(c, cx + 4, b - 26, w * 0.54, w * 0.34); oval(c, cx, y + h / 2 + 8, w / 2, w * 0.36, "#1b2023", 5); oval(c, cx, y + h / 2, w / 2, w * 0.36, "#2b3236", 5); c.save(); c.beginPath(); c.ellipse(cx, y + h / 2, w / 2 - 14, w * 0.36 - 11, 0, 0, 7); c.clip(); hazard(c, x, y, w, h); c.restore(); oval(c, cx, y + h / 2, w / 2 - 34, w * 0.36 - 26, "#3b4349", 4); oval(c, cx, y + h / 2 - 2, 38, 27, "#a5232f", 5); oval(c, cx, y + h / 2 - 12, 38, 27, vgrad(c, y + h / 2 - 40, y + h / 2 + 14, "#ff6b7a", "#e23d4f"), 5); oval(c, cx - 12, y + h / 2 - 22, 10, 5, "rgba(255,255,255,0.6)", 0); return;
    /* ------------------------------------------------ sport */
    case "hoop": line(c, [cx, b, cx, y - 40], 10, K); line(c, [cx, b, cx, y - 40], 5, STEEL); box(c, cx - 40, y - 104, 80, 56, 5, "#fff", 4); box(c, cx - 16, y - 84, 32, 24, 1, "rgba(0,0,0,0)", 3, "#e23d4f"); c.lineWidth = 5; c.strokeStyle = "#f07a1a"; c.beginPath(); c.ellipse(cx, y - 48, 18, 7, 0, 0, 7); c.stroke(); c.lineWidth = 1.6; c.strokeStyle = "#fff"; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(cx + i * 8, y - 44); c.lineTo(cx + i * 4, y - 18); c.stroke(); } return;
    case "ballrack": solid(c, x, y, w, h, 20, "#4a5359", "#2b3236", 5); for (let i = 0; i < 3; i++) ball(c, cx, y - 8 + i * 36, 16, ["#f07a1a", "#eeeae0", "#f07a1a"][i]); return;
    case "mats": for (let i = 0; i < 3; i++) box(c, x + i * 3, y + i * 4 - 14, w - 8, h - 6, 8, ["#253c8c", "#3a5bc7", "#4fb7e8"][i], 3); line(c, [x + 10, y + h / 2, x + w - 8, y + h / 2], 3, "#253c8c"); return;
    /* ------------------------------------------------ art and music */
    case "easel": line(c, [cx - 20, b, cx - 6, y - 70], 6, DARKWOOD); line(c, [cx + 20, b, cx + 6, y - 70], 6, DARKWOOD); box(c, cx - 30, y - 78, 60, 62, 2, "#fff", 3.5); { const k = f.c || "#e23d4f"; oval(c, cx - 8, y - 48, 13, 13, k, 0); oval(c, cx + 11, y - 56, 8, 8, "#f5c518", 0); c.fillStyle = "#7bbf5a"; c.fillRect(cx - 27, y - 34, 54, 15); } box(c, cx - 34, y - 18, 68, 7, 2, WOOD, 2.5); return;
    case "bust": solid(c, x + 8, y + 20, w - 16, h - 24, 34, "#d9d2bf", "#a39b88", 4); oval(c, cx, y - 14, 20, 12, "#eeeae0", 3); oval(c, cx, y - 42, 17, 21, "#eeeae0", 3); line(c, [cx - 6, y - 44, cx - 4, y - 44], 3); line(c, [cx + 5, y - 44, cx + 7, y - 44], 3); line(c, [cx - 4, y - 32, cx + 4, y - 32], 2.5); return;
    case "piano": solid(c, x, y, w, h, 34, "#22282c", "#14181b", 10); c.fillStyle = "#fff"; c.fillRect(x + 12, b - 32, w - 24, 15); for (let i = 1; i < 11; i++) line(c, [x + 12 + (i * (w - 24)) / 11, b - 32, x + 12 + (i * (w - 24)) / 11, b - 17], 1.4); c.fillStyle = K; for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(x + 12 + ((i + 0.72) * (w - 24)) / 11, b - 32, 6, 9); openBook(c, cx, y - 14); oval(c, cx, b + 14, 20, 10, "#6b4a2e", 3); return;
    case "drums": shadow(c, cx, b - 6, w * 0.6, 24); oval(c, cx, y + h / 2 + 8, 32, 28, "#e23d4f", 4); oval(c, cx, y + h / 2 + 8, 23, 20, "#f2efe6", 3); [[-36, 10, "#3a5bc7"], [36, 10, "#3a5bc7"]].forEach(([dx, dy, k]) => { box(c, cx + (dx as number) - 18, y + (dy as number), 36, 26, 8, k as string, 3); oval(c, cx + (dx as number), y + (dy as number), 18, 8, "#fff", 3); }); [[-46, -26], [46, -30]].forEach(([dx, dy]) => { line(c, [cx + dx, y + dy, cx + dx, y + 30], 3, "#4a5359"); oval(c, cx + dx, y + dy, 22, 6, "#f5c518", 3); }); return;
    case "speakers": solid(c, x, y, w, h, 56, "#2b3236", "#1b2023", 5); oval(c, cx, b - 40, 11, 11, "#4a5359", 3); oval(c, cx, b - 16, 14, 13, "#4a5359", 3); oval(c, cx, b - 16, 5, 5, K, 0); return;
    case "stage": solid(c, x, y, w, h, 22, "#b98a5c", DARKWOOD, 4); for (let i = 1; i < 10; i++) line(c, [x + (w * i) / 10, y - 18, x + (w * i) / 10, b - 26], 1.4, "#8a5a3b"); for (let i = 0; i < 9; i++) { const s = i < 3 || i > 5; if (!s) continue; box(c, x + (i * w) / 9, y - 74, w / 9 + 2, 74, 7, hgrad(c, x + (i * w) / 9, x + ((i + 1) * w) / 9, "#e23d4f", "#7d1822"), 3); } box(c, x - 4, y - 92, w + 8, 26, 6, "#a5232f", 3.5); for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(x + ((i + 0.5) * w) / 12, y - 68, w / 26, 0, Math.PI); c.fillStyle = "#f5c518"; c.fill(); } return;
    /* ------------------------------------------------ science, medicine */
    case "skeleton": shadow(c, cx, b, 24, 9); line(c, [cx, b - 4, cx, y - 60], 3, "#4a5359"); { const k = "#f2efe6"; oval(c, cx, y - 78, 14, 16, k, 3); oval(c, cx - 5, y - 80, 3.4, 4, K, 0); oval(c, cx + 5, y - 80, 3.4, 4, K, 0); for (let i = 0; i < 4; i++) { c.lineWidth = 6; c.strokeStyle = K; c.beginPath(); c.arc(cx, y - 56 + i * 9, 13, 0.3, Math.PI - 0.3); c.stroke(); c.lineWidth = 3.4; c.strokeStyle = k; c.stroke(); } line(c, [cx - 7, y - 14, cx - 9, b - 8], 6, K); line(c, [cx + 7, y - 14, cx + 9, b - 8], 6, K); line(c, [cx - 7, y - 14, cx - 9, b - 8], 3.4, k); line(c, [cx + 7, y - 14, cx + 9, b - 8], 3.4, k); } return;
    case "globe": shadow(c, cx, b, 24, 10); line(c, [cx, b - 4, cx, y + 6], 6, DARKWOOD); oval(c, cx, b - 6, 18, 7, DARKWOOD, 3); oval(c, cx, y - 20, 28, 28, vgrad(c, y - 48, y + 8, "#7fd0f2", "#2a86b3"), 3.5); c.fillStyle = "#7bbf5a"; c.beginPath(); c.ellipse(cx - 9, y - 28, 11, 8, 0.4, 0, 7); c.fill(); c.beginPath(); c.ellipse(cx + 10, y - 12, 8, 11, 0.2, 0, 7); c.fill(); return;
    case "bedN": solid(c, x, y, w, h, 20, "#f2efe6", "#c3cbcf", 9); box(c, x + 12, y - 12, w - 24, 32, 8, "#fff", 2.5); box(c, x + 4, y + 34, w - 8, h - 62, 7, "#7fd0c4", 2.5); return;
    case "scale": solid(c, x, y, w, h, 10, "#c3cbcf", STEEL, 5); line(c, [cx, y - 4, cx, y - 44], 6, K); line(c, [cx, y - 4, cx, y - 44], 3, CREAM); oval(c, cx, y - 48, 13, 13, "#fff", 3); line(c, [cx, y - 48, cx + 6, y - 54], 2.5, "#e23d4f"); return;
    /* ------------------------------------------------ boards on the wall */
    case "board": box(c, x, y - 44, w, 52, 4, f.label && f.label.length < 20 ? "#2f5d46" : "#f2efe6", 4); box(c, x - 3, y + 4, w + 6, 8, 3, WOOD, 2.5); label(c, f.label || "", cx, y - 11, Math.min(24, (w * 1.5) / Math.max(6, (f.label || "").length)), "rgba(255,255,255,0.92)", { font: DISPLAY }); return;
    case "screen": box(c, x, y - 58, w, 62, 4, vgrad(c, y - 58, y, "#f7fbff", "#cfe0ea"), 4); label(c, "ENGLISH 101", cx - 40, y - 30, 20, "#3a5bc7"); line(c, [x + 30, y - 18, x + w * 0.6, y - 18], 3, "#9aa3ad"); oval(c, x + w - 44, y - 28, 18, 18, "#f5c518", 2.5); return;
    case "frames": for (let i = 0; i < Math.floor(h / 70); i++) { box(c, x, y - 40 + i * 70, w + 6, 54, 3, "#c9a227", 3); box(c, x + 6, y - 34 + i * 70, w - 6, 42, 1, CREAM, 1.5); } return;
    case "clock": box(c, x, y - 30, w, 38, 7, "#1b2023", 3.5); label(c, "00:45", cx, y - 3, 24, "#ff5a5a", { font: MONO }); return;
    case "ac": box(c, x, y - 26, w, 36, 7, "#eef0ec", 3.5); for (let i = 0; i < 3; i++) line(c, [x + 10, y - 6 + i * 5, x + w - 34, y - 6 + i * 5], 2, "#9aa39c"); label(c, "ERR", x + w - 22, y - 8, 14, "#e23d4f", { font: MONO }); return;
    /* ------------------------------------------------ water and washing */
    case "stalls": for (let i = 0; i < 3; i++) { const sy = y + (i * h) / 3; box(c, x, sy - 26, w, h / 3 - 4, 4, hgrad(c, x, x + w, "#9bc4d6", "#6fa3ba"), 4); oval(c, x + 13, sy + h / 6 - 16, 4, 4, "#c9a227", 1.5); label(c, ["1", "2", "3"][i], x + w / 2 + 4, sy + h / 6 - 8, 24, "rgba(14,17,19,0.55)"); } return;
    case "stallsH": solid(c, x, y, w, h, 60, "#b7d6e2", "#8bb6c8", 4); for (let i = 0; i < 3; i++) { box(c, x + 8 + (i * (w - 12)) / 3, b - 56, w / 3 - 12, 54, 3, "#a9cddb", 3); oval(c, x + (i * (w - 12)) / 3 + w / 3 - 14, b - 28, 3.6, 3.6, "#c9a227", 1.5); } return;
    case "sinks": box(c, x, y - 18, w, h + 14, 6, CREAM, 4); for (let i = 0; i < 3; i++) { const sy = y + (h * (i + 0.5)) / 3 - 12; oval(c, x + w / 2 + 2, sy, w * 0.34, 22, "#9bc4d6", 3); line(c, [x + 4, sy, x + 16, sy], 5, STEEL); } return;
    case "sinksH": solid(c, x, y, w, h, 28, CREAM, "#c3cbcf", 5); for (let i = 0; i < 3; i++) { const sx = x + (w * (i + 0.5)) / 3; oval(c, sx, y - 8, 22, 10, "#9bc4d6", 3); line(c, [sx, y - 26, sx, y - 14], 5, STEEL); } return;
    case "washers": { const n = Math.max(1, Math.round(w / 65)), sw = w / n; for (let i = 0; i < n; i++) { solid(c, x + i * sw, y, sw - 3, h, 52, "#eef0ec", "#dfe5e6", 5); oval(c, x + i * sw + sw / 2, b - 25, 17, 17, "#4a5359", 3); oval(c, x + i * sw + sw / 2, b - 25, 11, 11, "#7fd0f2", 2); oval(c, x + i * sw + 13, b - 49, 3, 3, "#e23d4f", 1.2); } return; }
    /* ------------------------------------------------ airport */
    case "barrier": shadow(c, cx, b, w / 2, 6); [x + 6, cx, x + w - 6].forEach((px) => { line(c, [px, b - 2, px, y - 30], 8, K); line(c, [px, b - 2, px, y - 30], 4, STEEL); oval(c, px, b - 1, 10, 5, "#2b3236", 2.5); }); line(c, [x + 6, y - 26, x + w - 6, y - 26], 10, K); line(c, [x + 6, y - 26, x + w - 6, y - 26], 6, "#3a5bc7"); return;
    case "xray": solid(c, x, y, w, h, 22, "#2b3236", "#1b2023", 5); for (let i = 1; i < 9; i++) line(c, [x + (i * w) / 9, y - 18, x + (i * w) / 9, b - 26], 2, "#4a5359"); solid(c, x + 40, y + 4, w - 80, h - 8, 54, "#c3cbcf", STEEL, 6); box(c, x + 48, b - 48, w - 96, 28, 3, "#1b2023", 2.5); screenArt(c, x + 56, y - 46, w - 112, 26, "#7bbf5a"); return;
    case "trolley": c.lineWidth = 5; c.strokeStyle = K; box(c, x, y - 4, w, h - 8, 5, "#a9b3b8", 3); solid(c, x + 8, y, w - 24, h - 20, 26, "#3a5bc7", "#253c8c", 6); line(c, [x + w - 6, y + 14, x + w - 2, y - 32, x + w - 22, y - 34], 5, "#4a5359"); oval(c, x + 12, b - 4, 6, 6, K, 0); oval(c, x + w - 12, b - 4, 6, 6, K, 0); return;
    case "carousel": c.fillStyle = "rgba(8,10,14,0.3)"; rr(c, x, y + 10, w + 6, h + 4, h / 2); c.fill(); box(c, x, y - 4, w, h + 4, h / 2, "#1b2023", 4); box(c, x, y - 16, w, h, h / 2, "#4a5359", 4); for (let i = 0; i < 40; i++) { const t = i / 40, L = w - h, P = 2 * L + Math.PI * h; let d = t * P; const r1 = h / 2 - 4, r2 = h / 2 - 36; let ax, ay, nx, ny; if (d < L) { ax = x + h / 2 + d; ay = y - 16 + h / 2; nx = 0; ny = -1; } else if ((d -= L) < (Math.PI * h) / 2) { const a = -Math.PI / 2 + d / (h / 2); ax = x + w - h / 2; ay = y - 16 + h / 2; nx = Math.cos(a); ny = Math.sin(a); } else if ((d -= (Math.PI * h) / 2) < L) { ax = x + w - h / 2 - d; ay = y - 16 + h / 2; nx = 0; ny = 1; } else { d -= L; const a = Math.PI / 2 + d / (h / 2); ax = x + h / 2; ay = y - 16 + h / 2; nx = Math.cos(a); ny = Math.sin(a); } line(c, [ax + nx * r2, ay + ny * r2, ax + nx * r1, ay + ny * r1], 2, "#2b3236"); } box(c, x + 38, y + 20, w - 76, h - 72, (h - 72) / 2, "#8b969c", 3.5); label(c, "BAGGAGE", cx, y + h / 2 - 6, 24, "#f5c518", { stroke: K, sw: 5 }); [[60, 2, "#e23d4f"], [170, 4, "#7bbf5a"], [290, 0, "#9b6bd3"], [390, 6, "#f5c518"]].forEach(([dx, dy, k]) => { box(c, x + (dx as number), y - 34 + (dy as number), 44, 34, 6, k as string, 3); line(c, [x + (dx as number) + 14, y - 34 + (dy as number), x + (dx as number) + 14, y - 41 + (dy as number), x + (dx as number) + 30, y - 41 + (dy as number), x + (dx as number) + 30, y - 34 + (dy as number)], 3); }); return;
    case "console": solid(c, x, y, w, h, 36, "#3b4349", "#22282c", 5); for (let i = 0; i < Math.floor(w / 60); i++) screenArt(c, x + 12 + i * 60, y - 66, 46, 32, ["#7bbf5a", "#3fa7d6", "#f5c518"][i % 3]); for (let i = 0; i < Math.floor(w / 16) - 1; i++) oval(c, x + 14 + i * 16, y + 2, 4, 4, ["#e23d4f", "#7bbf5a", "#f5c518", "#4fb7e8"][i % 4], 1.4); return;
    case "radar": solid(c, x, y + 20, w, h - 20, 26, "#3b4349", "#22282c", 8); oval(c, cx, y + 12, w / 2 - 8, w * 0.32, "#0d2a17", 4); [0.66, 0.33].forEach((k) => { c.lineWidth = 2; c.strokeStyle = "#7bbf5a"; c.beginPath(); c.ellipse(cx, y + 12, (w / 2 - 8) * k, w * 0.32 * k, 0, 0, 7); c.stroke(); }); line(c, [cx, y + 12, cx + 24, y - 4], 3, "#b8ff8f"); oval(c, cx - 14, y + 4, 3, 3, "#f5c518", 0); return;
    case "flag": line(c, [cx, b, cx, y - 92], 7, K); line(c, [cx, b, cx, y - 92], 3, "#c9a227"); oval(c, cx, b - 2, 14, 6, "#2b3236", 3); box(c, cx + 2, y - 90, 48, 32, 2, "#f5c518", 3); c.fillStyle = "#3a5bc7"; c.fillRect(cx + 4, y - 73, 45, 8); c.fillStyle = "#e23d4f"; c.fillRect(cx + 4, y - 65, 45, 6); return;
    case "engine": shadow(c, cx, b, w * 0.55, 22); solid(c, x + 30, b - 34, w - 60, 30, 14, "#f5c518", "#b8860b", 4); box(c, x, y - 40, w, h - 10, 50, vgrad(c, y - 40, b - 30, "#e6ebee", "#7d888e"), 4); oval(c, x + 44, y + h / 2 - 45, 40, h / 2 - 8, "#3b4349", 4); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; line(c, [x + 44, y + h / 2 - 45, x + 44 + Math.cos(a) * 32, y + h / 2 - 45 + Math.sin(a) * (h / 2 - 16)], 4, "#a9b3b8"); } oval(c, x + 44, y + h / 2 - 45, 9, 14, "#e23d4f", 3); line(c, [x + w * 0.55, y - 38, x + w * 0.55, b - 52], 3, "#5b666d"); line(c, [x + w * 0.8, y - 32, x + w * 0.8, b - 58], 3, "#5b666d"); return;
    case "wing": solid(c, x, y, w, h * 0.6, 34, "#dfe5e6", "#a9b3b8", 26); line(c, [x + 30, y - 10, x + w - 30, y - 10], 2.5, "#8b969c"); box(c, x + 26, b - 40, 16, 38, 3, "#f5c518", 3); box(c, x + w - 42, b - 40, 16, 38, 3, "#f5c518", 3); label(c, "EC-YR", cx, y + 8, 22, "#3a5bc7"); return;
    case "toolcart": solid(c, x, y, w, h, 40, "#e23d4f", "#a5232f", 5); for (let i = 0; i < 3; i++) { box(c, x + 8, b - 38 + i * 12, w - 16, 9, 2, "#c9cfc9", 1.8); } line(c, [x + 18, y - 34, x + 42, y - 22], 5, STEEL); oval(c, x + 60, y - 26, 8, 6, "#f5c518", 2); return;
    case "barrels": [0, 1].forEach((i) => { const bx = x + (i * w) / 2; box(c, bx, b - 44, w / 2 - 2, 44, 5, hgrad(c, bx, bx + w / 2, i ? "#4fb7e8" : "#f07a1a", i ? "#2a6f93" : "#a5520c"), 3); oval(c, bx + w / 4 - 1, b - 44, w / 4 - 2, 6, i ? "#7fd0f2" : "#ffa25a", 2.5); line(c, [bx + 2, b - 22, bx + w / 2 - 4, b - 22], 2.4); }); return;
    case "perfume": solid(c, x, y, w, h, 26, "#fff", "#e98fc0", 8); [["#ef8fc4", 0.25, 26], ["#4fb7e8", 0.5, 34], ["#c9a227", 0.75, 22]].forEach(([k, dx, hh]) => { box(c, x + w * (dx as number) - 9, y - 4 - (hh as number), 18, hh as number, 4, k as string, 2.5); box(c, x + w * (dx as number) - 4, y - 12 - (hh as number), 8, 9, 2, "#c9a227", 2); }); return;
    case "foosball": solid(c, x, y, w, h, 28, "#3f8f4a", DARKWOOD, 6); line(c, [cx, y - 24, cx, b - 32], 2, "#fff"); for (let i = 0; i < 4; i++) { const lx = x + 24 + (i * (w - 48)) / 3; line(c, [lx, y - 38, lx, b - 18], 3.4, "#c9cfc9"); for (let j = 0; j < 3; j++) oval(c, lx, y - 14 + j * 18, 5, 5, i % 2 ? "#3a5bc7" : "#e23d4f", 1.6); } return;
    case "npc": return;
    default: solid(c, x, y, w, h, 24, "#6d787e", "#4a5359", 5);
  }
}

function openBook(c: Ctx, x: number, y: number) { c.fillStyle = "#fff"; c.strokeStyle = K; c.lineWidth = 2.4; [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(x, y - 8); c.quadraticCurveTo(x + s * 10, y - 14, x + s * 21, y - 9); c.lineTo(x + s * 21, y + 9); c.quadraticCurveTo(x + s * 10, y + 4, x, y + 10); c.closePath(); c.fill(); c.stroke(); for (let i = 0; i < 3; i++) line(c, [x + s * 5, y - 5 + i * 4.4, x + s * 16, y - 6 + i * 4.4], 1.2, "#9aa3ad"); }); }
function lampSmall(c: Ctx, x: number, y: number) { line(c, [x, y, x, y - 22], 4, "#c9a227"); oval(c, x, y, 9, 4, "#c9a227", 2); c.beginPath(); c.moveTo(x - 8, y - 32); c.lineTo(x + 8, y - 32); c.lineTo(x + 14, y - 18); c.lineTo(x - 14, y - 18); c.closePath(); c.fillStyle = "#3f8f4a"; c.fill(); c.lineWidth = 2.5; c.strokeStyle = K; c.stroke(); }
function flask(c: Ctx, x: number, y: number, k: string, round: boolean) { c.lineWidth = 2.6; c.strokeStyle = K; c.beginPath(); if (round) { c.moveTo(x - 4, y - 28); c.lineTo(x - 4, y - 16); c.arc(x, y - 6, 11, -2, 5.1); c.lineTo(x + 4, y - 28); } else { c.moveTo(x - 4, y - 28); c.lineTo(x - 4, y - 16); c.lineTo(x - 13, y + 5); c.lineTo(x + 13, y + 5); c.lineTo(x + 4, y - 16); c.lineTo(x + 4, y - 28); } c.closePath(); c.fillStyle = "rgba(255,255,255,0.85)"; c.fill(); c.save(); c.clip(); c.fillStyle = k; c.fillRect(x - 16, y - 7, 32, 16); c.restore(); c.stroke(); }
function ball(c: Ctx, x: number, y: number, r: number, k: string) { oval(c, x, y, r, r, k, 3); c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); }
export function hazard(c: Ctx, x: number, y: number, w: number, h: number, s = 14) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = "#f5c518"; c.fillRect(x, y, w, h); c.fillStyle = K; for (let i = -h; i < w + h; i += s * 2) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + s, y + h); c.lineTo(x + i + s + h, y); c.lineTo(x + i + h, y); c.closePath(); c.fill(); } c.restore(); }
void mix;
