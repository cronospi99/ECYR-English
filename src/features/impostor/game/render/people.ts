/* The same "Lingo" mascot as Character.tsx, painted on canvas: the phone draws everybody in one go instead of
   keeping hundreds of SVG nodes alive. Feet at (0, 0), about 80 wide × 100 tall. */
import type { Look } from "../types";
import { COLORS } from "../Character";
import { K, label, line, oval, box, type Ctx } from "./draw";

const cache = new Map<string, Path2D>();
const P = (d: string) => { let p = cache.get(d); if (!p) { p = new Path2D(d); cache.set(d, p); } return p; };
function path(c: Ctx, d: string, fill?: string | null, stroke: string | null = K, w = 4) {
  const p = P(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
}
const BODY = "M -31 -10 C -35 -44 -29 -82 0 -83 C 29 -82 35 -44 31 -10 C 22 -3 -22 -3 -31 -10 Z";
const TEXT_EXTRAS = new Set(["hello", "lanyard", "pinEN", "pinES"]);
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h / 9973; };

function eyes(c: Ctx, face: string, blink: boolean, lx: number, ly: number, scared: boolean) {
  const px = 2.5 + lx;
  if (face === "stars") {
    for (const cx of [-12, 12]) path(c, `M ${cx} -62 L ${cx + 3} -55 L ${cx + 10} -54 L ${cx + 4.5} -49 L ${cx + 6} -42 L ${cx} -46 L ${cx - 6} -42 L ${cx - 4.5} -49 L ${cx - 10} -54 L ${cx - 3} -55 Z`, "#f5c518", K, 2.5);
    return;
  }
  if (face === "sleepy") return path(c, "M -19 -52 Q -12 -46 -5 -52 M 5 -52 Q 12 -46 19 -52", null, K, 3.5);
  if (blink) return path(c, "M -20 -52 Q -12 -49 -4 -52 M 4 -52 Q 12 -49 20 -52", null, K, 3.5);
  for (const s of [-12, 12]) {
    oval(c, s, -53, 8.5, scared ? 12 : 10.5, "#fff", 3);
    oval(c, s + px, -51 + ly, scared ? 2.6 : 4.2, scared ? 2.6 : 4.2, K, 0);
    oval(c, s + 1.5 + px, -53 + ly, 1.4, 1.4, "#fff", 0);
  }
}
function face(c: Ctx, f: string) {
  switch (f) {
    case "glasses": path(c, "M -23.5 -53 a 11.5 11.5 0 1 0 23 0 a 11.5 11.5 0 1 0 -23 0 M 0.5 -53 a 11.5 11.5 0 1 0 23 0 a 11.5 11.5 0 1 0 -23 0 M -23 -55 L -30 -58 M 23 -55 L 30 -58", null, K, 3); return;
    case "shades": path(c, "M -25 -60 L 25 -60 L 22 -47 Q 12 -42 3 -48 L 0 -52 L -3 -48 Q -12 -42 -22 -47 Z", "#141a1d", K, 3); line(c, [-18, -57, -12, -57], 2, "#6d787e"); return;
    case "monocle": path(c, "M 0 -53 a 12 12 0 1 0 24 0 a 12 12 0 1 0 -24 0", null, "#c9a227", 3); path(c, "M 22 -46 Q 26 -30 18 -20", null, "#c9a227", 2); return;
    case "freckles": for (const [x, y] of [[-20, -40], [-15, -37], [-22, -35], [20, -40], [15, -37], [22, -35]]) oval(c, x, y, 1.6, 1.6, "#9a4a2a", 0); return;
    case "mustache": path(c, "M -15 -33 Q -8 -40 0 -35 Q 8 -40 15 -33 Q 8 -30 0 -32 Q -8 -30 -15 -33 Z", "#3a2a1e", K, 2);
  }
}
function hat(c: Ctx, h: string) {
  switch (h) {
    case "hardhat": path(c, "M -30 -74 Q -30 -102 0 -103 Q 30 -102 30 -74 Z", "#f5c518"); path(c, "M -37 -74 L 37 -74 L 37 -68 L -37 -68 Z", "#f5c518"); path(c, "M -6 -102 L -6 -76 M 6 -102 L 6 -76", null, K, 2.5); return;
    case "gradcap": path(c, "M -20 -84 L -20 -74 Q 0 -66 20 -74 L 20 -84 Z", "#1b2023"); path(c, "M -40 -88 L 0 -102 L 40 -88 L 0 -76 Z", "#22282c"); path(c, "M 0 -89 L 30 -84 L 30 -66", null, "#f5c518", 2.5); oval(c, 30, -64, 3.5, 3.5, "#f5c518", 2); return;
    case "beanie": path(c, "M -29 -72 Q -30 -104 0 -104 Q 30 -104 29 -72 Z", "#e23d4f"); box(c, -31, -78, 62, 10, 4, "#eeeae0", 4); oval(c, 0, -108, 7, 7, "#eeeae0", 4); return;
    case "headphones": path(c, "M -32 -58 Q -36 -98 0 -98 Q 36 -98 32 -58", null, K, 6); box(c, -41, -66, 14, 22, 5, "#3fa7d6", 4); box(c, 27, -66, 14, 22, 5, "#3fa7d6", 4); return;
    case "cap": path(c, "M -28 -74 Q -28 -100 0 -100 Q 28 -100 28 -74 Z", "#3a5bc7"); path(c, "M 2 -76 L 46 -76 Q 44 -68 26 -69 L 2 -70 Z", "#3a5bc7"); oval(c, 0, -100, 3, 3, K, 0); return;
    case "crown": path(c, "M -22 -76 L -26 -104 L -12 -90 L 0 -108 L 12 -90 L 26 -104 L 22 -76 Z", "#f5c518"); oval(c, 0, -84, 3.5, 3.5, "#e23d4f", 2); return;
    case "beret": oval(c, -4, -82, 34, 12, "#b4441f", 4); line(c, [-2, -94, 0, -101], 3); return;
    case "tophat": box(c, -19, -118, 38, 40, 0, "#1b2023", 4); box(c, -19, -90, 38, 7, 0, "#b4441f", 3); box(c, -32, -82, 64, 8, 3, "#1b2023", 4); return;
    case "flower": for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.5708; oval(c, 18 + Math.cos(a) * 7, -78 + Math.sin(a) * 7, 7, 7, "#ef8fc4", 2.5); } oval(c, 18, -78, 5, 5, "#f5c518", 2.5); return;
    case "chef": path(c, "M -22 -76 L -22 -92 Q -36 -96 -28 -108 Q -20 -118 -8 -110 Q 0 -122 10 -110 Q 24 -118 30 -106 Q 36 -96 22 -92 L 22 -76 Z", "#fff"); line(c, [-22, -82, 22, -82], 2.5); return;
    default: path(c, "M -4 -82 Q -6 -96 6 -98 Q 0 -92 4 -84", null, K, 3.5);
  }
}
function extra(c: Ctx, e: string) {
  switch (e) {
    case "hello": path(c, "M 4 -30 h 22 a 4 4 0 0 1 4 4 v 10 a 4 4 0 0 1 -4 4 h -14 l -6 5 l 1 -5 h -3 a 4 4 0 0 1 -4 -4 v -10 a 4 4 0 0 1 4 -4 Z", "#fff", K, 2.5); label(c, "Hi!", 15.5, -18, 10, K); return;
    case "lanyard": path(c, "M -14 -42 L 0 -26 L 14 -42", null, "#3fa7d6", 3); box(c, -10, -27, 20, 16, 2, "#fff", 2.5); c.fillStyle = "#f5c518"; c.fillRect(-9, -26, 18, 5); label(c, "ECYR", 0, -14, 5.5, K); return;
    case "scarf": path(c, "M -29 -36 Q 0 -26 29 -36 L 30 -28 Q 0 -18 -30 -28 Z", "#e23d4f", K, 3); path(c, "M 14 -28 L 22 -8 L 12 -8 L 8 -26 Z", "#e23d4f", K, 3); path(c, "M -20 -32 L -20 -26 M -8 -29 L -8 -23 M 4 -29 L 4 -23", null, "#eeeae0", 2); return;
    case "bowtie": path(c, "M 0 -30 L -13 -37 L -13 -23 Z M 0 -30 L 13 -37 L 13 -23 Z", "#e23d4f", K, 2.5); oval(c, 0, -30, 3.5, 3.5, "#e23d4f", 2.5); return;
    case "tie": path(c, "M -5 -32 L 5 -32 L 3 -27 L -3 -27 Z M -3 -27 L 3 -27 L 7 -10 L 0 -5 L -7 -10 Z", "#3a5bc7", K, 2.5); return;
    case "book": c.save(); c.translate(32, -27); c.rotate(0.21); box(c, -10, -13, 20, 26, 2, "#b4441f", 2.5); line(c, [-6, -6, 5, -4], 2, "#f5c518"); c.restore(); return;
    case "pinEN": case "pinES": oval(c, -16, -24, 8, 8, e === "pinEN" ? "#3a5bc7" : "#e23d4f", 2.5); label(c, e.slice(3), -16, -21, 7, e === "pinEN" ? "#fff" : "#f5c518");
  }
}

export interface Pose { dir?: number; moving?: boolean; ghost?: boolean; dead?: boolean; t?: number; seed?: string; happy?: boolean; scared?: boolean }

export function drawLingo(c: Ctx, look: Look, { dir = 1, moving = false, ghost = false, dead = false, t = 0, seed = "", happy = false, scared = false }: Pose) {
  const col = COLORS[look.color] || COLORS[0];
  const tt = t + hash(seed || String(look.color) + look.hat) * 10;
  c.lineJoin = "round"; c.lineCap = "round";
  if (dead) {
    oval(c, 0, 0, 46, 9, "rgba(0,0,0,0.3)", 0);
    c.save(); c.translate(0, -14); c.rotate((-84 * Math.PI) / 180); c.translate(0, 40);
    path(c, BODY, col.c); path(c, "M 24 -18 C 28 -30 28 -50 22 -66", null, col.d, 6);
    path(c, "M -17 -58 L -7 -48 M -7 -58 L -17 -48 M 7 -58 L 17 -48 M 17 -58 L 7 -48", null, K, 3.5); path(c, "M -8 -34 Q 0 -30 8 -34", null, K, 3);
    c.restore();
    for (let i = 0; i < 3; i++) { const a = tt * 2.1 + i * 2.094, x = Math.cos(a) * 26, y = -46 + Math.sin(a) * 9; c.save(); c.translate(x, y); path(c, "M 0 -7 L 2 -2 L 7 0 L 2 2 L 0 7 L -2 2 L -7 0 L -2 -2 Z", "#f5c518", K, 2); c.restore(); }
    return;
  }
  const walk = moving ? tt * 13 : 0, step = Math.sin(walk);
  const bob = moving ? -Math.abs(step) * 7 : 0;
  const breathe = moving ? 0 : Math.sin(tt * 2.6) * 0.03, squash = moving ? Math.abs(Math.cos(walk)) * 0.07 : 0;
  const sx = 1 + squash * 0.6 - breathe * 0.6, sy = 1 - squash + breathe;
  const lean = moving ? dir * 7 + step * 2 : Math.sin(tt * 0.9) * 1.5;
  const arm = ((moving ? step * 14 : Math.sin(tt * 2.6) * 3) * Math.PI) / 180;
  const blink = !scared && tt % 3.9 < 0.13;
  const g = Math.sin(tt * 0.7), glance = moving ? 0 : g > 0.6 ? 2.5 : g < -0.7 ? -2.5 : 0;
  const up = !moving && Math.sin(tt * 0.45) > 0.85 ? -2 : 0;
  const tuft = Math.sin(tt * (moving ? 10 : 2)) * (moving ? 10 : 4);
  const wave = ghost ? Math.sin(tt * 5) * 3 : 0, flip = dir < 0 ? -1 : 1;
  c.save();
  if (ghost) c.globalAlpha *= 0.55;
  if (!ghost) oval(c, 3, 1, 32 - Math.abs(bob) * 0.8, 8, "rgba(6,8,12,0.34)", 0);
  c.translate(0, bob + (ghost ? Math.sin(tt * 2.2) * 6 - 10 : 0));
  if (!ghost) {
    const l = moving ? step * 7 : 0;
    oval(c, -13 + l, -5 - (moving ? Math.max(0, -step) * 5 : 0), 11, 7, col.d, 4);
    oval(c, 13 - l, -5 - (moving ? Math.max(0, step) * 5 : 0), 11, 7, col.d, 4);
  }
  c.translate(0, -10); c.rotate((lean * Math.PI) / 180); c.translate(0, 10); c.scale(sx, sy); c.translate(0, (1 - sy) * -10);
  c.save(); c.scale(flip, 1);
  const body = ghost ? `M -31 -10 C -35 -44 -29 -82 0 -83 C 29 -82 35 -44 31 -10 Q 24 ${(-2 + wave).toFixed(0)} 18 -10 Q 10 ${(-wave).toFixed(0)} 3 -10 Q -5 ${wave.toFixed(0)} -12 -10 Q -20 ${(-2 - wave).toFixed(0)} -31 -10 Z` : BODY;
  path(c, body, col.c, null);
  /* volume: a darker side and a soft highlight, clipped to the body */
  c.save(); c.clip(P(body));
  c.fillStyle = col.d; c.globalAlpha *= 0.55; c.beginPath(); c.ellipse(34, -34, 22, 58, 0.12, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, 0, 44, 15, 0, 0, 7); c.fill();
  c.restore();
  path(c, "M -21 -28 C -23 -44 -21 -62 -11 -71", null, "rgba(255,255,255,0.42)", 6);
  path(c, body, null, K, 4);
  for (const s of [-1, 1]) { c.save(); c.translate(33 * s, -42); c.rotate(-arm * s); oval(c, 2 * s, 9, 6, 9.5, col.c, 3.5); c.restore(); }
  oval(c, -21, -39, 4.5, 4.5, `rgba(255,143,143,${happy ? 0.9 : 0.55})`, 0); oval(c, 21, -39, 4.5, 4.5, `rgba(255,143,143,${happy ? 0.9 : 0.55})`, 0);
  eyes(c, look.face, blink, glance, up, scared);
  if (scared) oval(c, 0, -34, 4, 5, K, 0);
  else if (happy) path(c, "M -8 -38 Q 0 -27 8 -38 Z", K, null);
  else path(c, "M -6 -37 Q 0 -32 6 -37", null, K, 3);
  face(c, look.face);
  if (!TEXT_EXTRAS.has(look.extra)) extra(c, look.extra);
  c.save(); c.translate(0, -80); c.rotate(((look.hat === "none" ? tuft : tuft * 0.25) * Math.PI) / 180); c.translate(0, 80); hat(c, look.hat); c.restore();
  c.restore();
  if (TEXT_EXTRAS.has(look.extra)) { if (flip < 0 && look.extra.startsWith("pin")) c.translate(32, 0); extra(c, look.extra); }
  c.restore();
  if (ghost) { c.globalAlpha = 0.6 + Math.sin(tt * 4) * 0.35; c.lineWidth = 3; c.strokeStyle = "#f5c518"; c.beginPath(); c.ellipse(0, -124 + Math.sin(tt * 2.2) * 6, 16, 5, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
}

/* the watchman: cap, moustache, torch; turns to look at whoever is close */
export function drawGuard(c: Ctx, t: number, look: number, alert: boolean) {
  c.save(); c.lineJoin = "round"; c.lineCap = "round";
  oval(c, 3, 1, 34, 9, "rgba(6,8,12,0.34)", 0);
  const br = Math.sin(t * 2.2) * 1.2;
  c.scale(look < 0 ? -1 : 1, 1);
  oval(c, -13, -5, 13, 7, "#1b2023", 3.5); oval(c, 13, -5, 13, 7, "#1b2023", 3.5);
  box(c, -22, -40, 19, 32, 4, "#1c2848", 3.5); box(c, 3, -40, 19, 32, 4, "#1c2848", 3.5);
  c.translate(0, br);
  box(c, -40, -88, 13, 40, 6, "#22305a", 3.5); oval(c, -34, -46, 7, 7, "#c98f63", 3);
  box(c, -30, -92, 60, 58, 14, "#2b3d74", 4); box(c, -30, -46, 60, 9, 2, "#14181b", 2.5); box(c, -7, -48, 14, 12, 2, "#c9a227", 2);
  path(c, "M -16 -76 l 3 6 l 7 1 l -5 5 l 1 7 l -6 -3 l -6 3 l 1 -7 l -5 -5 l 7 -1 Z", "#f5c518", K, 2); box(c, 6, -76, 18, 7, 1, "#f2efe6", 1.5);
  box(c, -29, -92, 13, 6, 1, "#f5c518", 2); box(c, 16, -92, 13, 6, 1, "#f5c518", 2);
  c.save(); c.translate(33, -84); c.rotate(-0.5 + Math.sin(t * 1.1) * 0.08); box(c, -6, 0, 13, 36, 6, "#22305a", 3.5); oval(c, 0, 38, 7, 7, "#c98f63", 3); box(c, -5, 40, 11, 26, 3, "#1b2023", 3); box(c, -8, 62, 17, 10, 3, "#f5c518", 3); c.restore();
  oval(c, 0, -118, 29, 30, "#d9a273", 4); oval(c, 9, -112, 19, 23, "rgba(150,90,50,0.22)", 0); oval(c, -29, -114, 6, 7, "#d9a273", 3); oval(c, 29, -114, 6, 7, "#d9a273", 3);
  const bl = t % 4.2 < 0.13;
  if (bl) path(c, "M -14 -116 h 9 M 6 -116 h 9", null, K, 3); else { oval(c, -9, -116, 4, 5.4, K, 0); oval(c, 12, -116, 4, 5.4, K, 0); oval(c, -7.6, -118, 1.6, 1.6, "#fff", 0); oval(c, 13.4, -118, 1.6, 1.6, "#fff", 0); }
  path(c, "M -14 -101 Q -6 -109 2 -103 Q 10 -109 18 -101 Q 9 -96 2 -99 Q -6 -96 -14 -101 Z", "#2b1d14", K, 2);
  path(c, "M -31 -130 Q -32 -156 0 -157 Q 32 -156 31 -130 Z", "#22305a", K, 4); path(c, "M -33 -131 L 34 -131 L 30 -122 L -28 -122 Z", "#14181b", K, 3); path(c, "M -6 -150 l 7 -4 l 7 4 l -2 9 l -10 0 Z", "#f5c518", K, 2);
  c.restore();
  if (alert) label(c, "!", 0, -168 + Math.sin(t * 6) * 3, 40, "#f5c518", { stroke: K, sw: 7 });
}
