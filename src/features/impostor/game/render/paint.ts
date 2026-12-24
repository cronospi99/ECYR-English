/* Paints a whole map in layers: what lies outside, walls, floors with their materials, light and contact shadows,
   floor art and furniture. It only needs a rectangle of the world, so the game can bake it tile by tile. */
import { CELL, CLEAR, FLOOR, HEDGE, WATER, type Decal, type Floor, type Furniture, type GameMap, type Rect } from "../map";
import { K, MONO, alpha, box, hgrad, label, line, makeCanvas, mix, oval, rng, rr, shade, vgrad, type Ctx } from "./draw";
import { drawPiece, hazard, spill, tall } from "./pieces";

export const WALL = 70; // height of the wall face above a room
const CAP = 30; // width of the wall seen from above

/* ------------------------------------------------ materials (seamless tiles, drawn at 2× and scaled down) */
const pats = new Map<string, HTMLCanvasElement>();
const SIZE: Record<Floor, number> = { wood: 240, tile: 120, carpet: 80, check: 100, lab: 120, marble: 240, hall: 112, rug: 120, grass: 260, path: 150, plaza: 200, parquet: 160, court: 240, terrazzo: 200, concrete: 220, soil: 120, deck: 160, steel: 120 };
function material(f: Floor): HTMLCanvasElement {
  const hit = pats.get(f);
  if (hit) return hit;
  const S = SIZE[f], cv = makeCanvas(S * 2, S * 2), c = cv.getContext("2d")!, R = rng(S * 31 + f.length * 77);
  c.scale(2, 2);
  const fill = (k: string) => { c.fillStyle = k; c.fillRect(0, 0, S, S); };
  const speck = (n: number, cols: string[], r0: number, r1: number) => { for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, r = r0 + R() * r1; c.fillStyle = cols[Math.floor(R() * cols.length)]; for (const ox of [0, -S, S]) for (const oy of [0, -S, S]) if (x + ox > -r && x + ox < S + r && y + oy > -r && y + oy < S + r) { c.beginPath(); c.ellipse(x + ox, y + oy, r, r * 0.8, R() * 3, 0, 7); c.fill(); } } };
  const planks = (h: number, len: number, base: string, dark: string) => { fill(dark); for (let j = 0; j < S / h; j++) { const off = (j * len * 0.37) % len; for (let x = -off; x < S; x += len) { const k = shade(base, 0.93 + ((j * 7 + Math.round((x + off) / len) * 3) % 5) * 0.03); c.fillStyle = k; c.fillRect(x + 1, j * h + 1, len - 2, h - 2); c.fillStyle = "rgba(255,255,255,0.09)"; c.fillRect(x + 1, j * h + 1, len - 2, 2); c.strokeStyle = "rgba(60,30,10,0.13)"; c.lineWidth = 1; for (let g = 0; g < 2; g++) { const gy = j * h + 6 + g * (h / 2.4); c.beginPath(); c.moveTo(x + 8, gy); c.bezierCurveTo(x + len * 0.3, gy - 3, x + len * 0.6, gy + 3, x + len - 8, gy); c.stroke(); } } } };
  const slabs = (n: number, base: string, gap: string, vary: number) => { const s = S / n; fill(gap); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = shade(base, 1 - vary / 2 + R() * vary); c.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); c.fillStyle = "rgba(255,255,255,0.16)"; c.fillRect(i * s + 1, j * s + 1, s - 2, 1.6); c.fillRect(i * s + 1, j * s + 1, 1.6, s - 2); } };
  switch (f) {
    case "wood": planks(24, 120, "#b07f50", "#7d5432"); break;
    case "deck": planks(20, 160, "#9a7650", "#4d3420"); break;
    case "court": planks(16, 80, "#d9a463", "#b98545"); break;
    case "parquet": fill("#8a5a34"); for (let i = -1; i < 9; i++) for (let j = -1; j < 5; j++) { const v = (i + j) % 2 === 0; const x = i * 20, y = j * 40; c.save(); c.translate(x + 10, y + 20 + (i % 2 ? 20 : 0)); c.rotate(v ? Math.PI / 4 : -Math.PI / 4); c.fillStyle = shade("#b98a5c", 0.86 + ((i * 3 + j * 5 + 20) % 5) * 0.05); c.fillRect(-9, -19, 18, 38); c.strokeStyle = "rgba(60,30,10,0.35)"; c.lineWidth = 1; c.strokeRect(-9, -19, 18, 38); c.restore(); } break;
    case "tile": slabs(2, "#cdd6d2", "#98a5a0", 0.05); break;
    case "check": { const s = 50; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const d = (i + j) % 2; c.fillStyle = d ? "#39434a" : "#efeae0"; c.fillRect(i * s, j * s, s, s); c.fillStyle = d ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.6)"; c.beginPath(); c.moveTo(i * s + 4, j * s + 4); c.lineTo(i * s + 26, j * s + 4); c.lineTo(i * s + 4, j * s + 26); c.fill(); } break; }
    case "lab": slabs(2, "#33667f", "#234a5e", 0.06); c.fillStyle = "rgba(127,208,242,0.5)"; for (const p of [30, 90]) for (const q of [30, 90]) c.fillRect(p - 1.5, q - 1.5, 3, 3); break;
    case "marble": slabs(2, "#ebe6d9", "#c0b8a4", 0.03); c.strokeStyle = "rgba(160,148,120,0.35)"; for (let i = 0; i < 7; i++) { c.lineWidth = 0.8 + R(); const x = R() * 200, y = R() * 220; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 20, y - 10, x + 24, y + 26, x + 50 * R() + 16, y + 14); c.stroke(); } break;
    case "hall": slabs(2, "#66727a", "#4c565d", 0.05); c.fillStyle = "rgba(255,255,255,0.05)"; for (let i = 0; i < 4; i++) c.fillRect(8 + (i % 2) * 56, 8 + Math.floor(i / 2) * 56, 24, 3); break;
    case "carpet": fill("#7a3f39"); speck(260, ["#87493f", "#6d3630", "#925247"], 0.7, 1); break;
    case "rug": fill("#4b9a57"); c.fillStyle = "#54a861"; c.fillRect(0, 0, 60, 60); c.fillRect(60, 60, 60, 60); speck(160, ["#5fb36c", "#438c4e"], 0.6, 1); break;
    case "grass": fill("#6fae4a"); speck(26, ["rgba(120,186,82,0.55)", "rgba(92,152,60,0.4)"], 16, 26); for (let i = 0; i < 190; i++) { const x = 4 + R() * (S - 8), y = 8 + R() * (S - 10); c.strokeStyle = R() < 0.5 ? "rgba(62,118,42,0.6)" : "rgba(160,214,104,0.6)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 1.5, y - 5); c.moveTo(x + 2, y); c.lineTo(x + 3.5, y - 4); c.stroke(); } break;
    case "path": fill("#b7ab92"); for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) { const w = 30, x = i * w + (j % 2 ? 15 : 0), y = j * 25; for (const ox of [0, -S]) { rr(c, x + ox + 1.5, y + 1.5, w - 3, 22, 6); c.fillStyle = shade("#d3c8ae", 0.9 + ((i * 5 + j * 3) % 6) * 0.03); c.fill(); c.fillStyle = "rgba(255,255,255,0.25)"; c.fillRect(x + ox + 6, y + 3, w - 12, 2); } } break;
    case "plaza": slabs(4, "#d9ccb2", "#b5a789", 0.09); speck(60, ["rgba(140,120,90,0.22)"], 0.8, 1); break;
    case "terrazzo": fill("#d6dbdd"); speck(210, ["#b4bcc0", "#eef2f3", "#9fb0ba", "#d9b98f", "#c4cdd1"], 1, 2.6); c.strokeStyle = "rgba(120,134,142,0.5)"; c.lineWidth = 1.6; c.strokeRect(0, 0, S, S); break;
    case "concrete": fill("#a7aba8"); speck(26, ["rgba(140,146,142,0.35)", "rgba(196,200,196,0.35)"], 10, 22); speck(90, ["rgba(80,86,84,0.35)"], 0.5, 0.8); c.strokeStyle = "rgba(90,96,94,0.5)"; c.lineWidth = 2; c.strokeRect(0, 0, S, S); break;
    case "soil": fill("#6b4a2e"); speck(90, ["#5e3b25", "#7d5432"], 1, 2); break;
    case "steel": fill("#77838a"); c.strokeStyle = "rgba(255,255,255,0.2)"; c.lineWidth = 3; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = i * 20 + 10, y = j * 20 + 10, d = (i + j) % 2 ? 5 : -5; c.beginPath(); c.moveTo(x - 5, y - d); c.lineTo(x + 5, y + d); c.stroke(); } c.strokeStyle = "rgba(20,26,30,0.4)"; c.strokeRect(0, 0, S, S); break;
  }
  pats.set(f, cv);
  return cv;
}
function fillFloor(c: Ctx, f: Floor, r: Rect, clip: Rect) {
  const p = c.createPattern(material(f), "repeat");
  if (!p) return;
  const x = Math.max(r.x, clip.x), y = Math.max(r.y, clip.y), x1 = Math.min(r.x + r.w, clip.x + clip.w), y1 = Math.min(r.y + r.h, clip.y + clip.h);
  if (x1 <= x || y1 <= y) return;
  c.save(); c.beginPath(); c.rect(x, y, x1 - x, y1 - y); c.clip(); c.scale(0.5, 0.5); c.fillStyle = p; c.fillRect(x * 2, y * 2, (x1 - x) * 2, (y1 - y) * 2); c.restore();
}

/* ------------------------------------------------ geometry derived from the grid, once per map */
interface Run { a: number; b: number; at: number; out: boolean; room: string }
interface Baked { top: Run[]; bottom: Run[]; left: Run[]; right: Run[]; pieces: Furniture[] }
const baked = new WeakMap<GameMap, Baked>();
export function bake(m: GameMap): Baked {
  const hit = baked.get(m);
  if (hit) return hit;
  const { gw, gh, grid, spec } = m;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= gw || y >= gh ? 0 : grid[y * gw + x]);
  const isFloor = (v: number) => (v & (FLOOR | WATER)) !== 0;
  const isWall = (v: number) => (v & (FLOOR | WATER | HEDGE | CLEAR)) === 0;
  const outdoors = (x: number, y: number) => spec.theme === "campus" && !spec.rooms.some((r) => r.floor !== "grass" && r.floor !== "plaza" && x >= r.r.x && x < r.r.x + r.r.w && y >= r.r.y && y < r.r.y + r.r.h) && !spec.doors.some((d) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h);
  const runs = (horizontal: boolean, side: -1 | 1): Run[] => {
    const out: Run[] = [];
    const A = horizontal ? gh : gw, B = horizontal ? gw : gh;
    for (let i = 0; i < A; i++) {
      let open: Run | null = null;
      for (let j = 0; j <= B; j++) {
        const [x, y] = horizontal ? [j, i] : [i, j];
        const wx = x * CELL + 5, wy = y * CELL + 5;
        /* the edge of the lawn is a line of trees, not a wall */
        const solidWall = spec.theme !== "campus" || !spec.blocks || spec.blocks.some((q) => wx > q.x - 12 && wx < q.x + q.w + 12 && wy > q.y - 12 && wy < q.y + q.h + 12);
        const on = j < B && solidWall && isFloor(at(x, y)) && !(at(x, y) & WATER) && (horizontal ? isWall(at(x, y + side)) : isWall(at(x + side, y)));
        const rm = on ? m.roomAt(wx, wy)?.id || "hall" : "", o = on && outdoors(wx, wy);
        if (open && (!on || open.room !== rm || open.out !== o)) { open.b = j * CELL; out.push(open); open = null; }
        if (on && !open) open = { a: j * CELL, b: 0, at: (i + (side > 0 ? 1 : 0)) * CELL, out: o, room: rm };
      }
    }
    return out;
  };
  const pieces: Furniture[] = [...spec.furniture, ...(spec.hedges || []).map((h) => ({ ...h, kind: "hedge" }))].sort((a, b) => a.y + a.h - (b.y + b.h));
  const b = { top: runs(true, -1), bottom: runs(true, 1), left: runs(false, -1), right: runs(false, 1), pieces };
  baked.set(m, b);
  return b;
}
const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const pieceBounds = (f: Furniture): Rect => { const s = spill(f), z = tall(f) + 12; return { x: f.x - s, y: f.y - z, w: f.w + s * 2, h: f.h + z + 24 }; };

/* ------------------------------------------------ the painter */
export function paintMap(c: Ctx, m: GameMap, clip: Rect, opts: { names?: boolean; pieces?: boolean } = {}) {
  const { spec } = m, B = bake(m), campus = spec.theme === "campus";
  c.save();
  c.beginPath(); c.rect(clip.x, clip.y, clip.w, clip.h); c.clip();
  c.lineJoin = "round"; c.lineCap = "butt";
  backdrop(c, m, clip);

  /* walls seen from above */
  const capCol = campus ? "#c9b79a" : "#4a5660";
  if (campus) for (const b of spec.blocks || []) { if (!hits({ x: b.x - 20, y: b.y - 90, w: b.w + 60, h: b.h + 130 }, clip)) continue; c.fillStyle = "rgba(10,20,8,0.28)"; c.fillRect(b.x + 14, b.y + 20, b.w + 14, b.h + 16); box(c, b.x, b.y, b.w, b.h, 4, capCol, 5); box(c, b.x + 9, b.y + 9, b.w - 18, b.h - 18, 2, shade(capCol, 0.9), 0); }
  else {
    const solids: Rect[] = [...spec.rooms.map((r) => r.r), ...spec.areas, ...spec.doors];
    const pass = (grow: number, k: string) => { c.fillStyle = k; for (const r of solids) { const q = { x: r.x - CAP - grow, y: r.y - WALL - CAP - grow, w: r.w + (CAP + grow) * 2, h: r.h + WALL + (CAP + grow) * 2 }; if (hits(q, clip)) { rr(c, q.x, q.y, q.w, q.h, 10); c.fill(); } } };
    pass(5, K); pass(0, capCol); pass(-9, shade(capCol, 0.86));
  }

  /* floors */
  for (const a of spec.areas) if (hits(a, clip)) fillFloor(c, a.floor, a, clip);
  if (campus) { for (const a of spec.areas) if (a.floor === "path" && hits(a, clip)) curb(c, a); for (const a of spec.areas) if (a.floor === "path" && hits(a, clip)) fillFloor(c, "path", a, clip); for (const b of spec.blocks || []) if (hits(b, clip)) { box(c, b.x, b.y, b.w, b.h, 4, capCol, 5); box(c, b.x + 9, b.y + 9, b.w - 18, b.h - 18, 2, shade(capCol, 0.9), 0); } }
  for (const w of spec.water || []) if (hits({ x: w.x - 30, y: w.y - 30, w: w.w + 60, h: w.h + 60 }, clip)) water(c, w);
  for (const b of spec.bridges || []) if (hits({ x: b.x - 20, y: b.y - 30, w: b.w + 40, h: b.h + 60 }, clip)) bridge(c, b, clip);
  for (const d of spec.doors) if (hits(d, clip)) { fillFloor(c, campus ? "tile" : "hall", d, clip); mat(c, d); }
  for (const r of spec.rooms) if (hits(r.r, clip)) { fillFloor(c, r.floor, r.r, clip); }
  for (const o of spec.offices || []) if (hits(o.r, clip)) { c.globalAlpha = 0.85; fillFloor(c, "carpet", o.r, clip); c.globalAlpha = 1; }
  for (const a of spec.areas) if (a.label && hits(a, clip)) { c.save(); c.globalAlpha = 0.16; label(c, a.label, a.x + a.w / 2, a.y + a.h / 2 + 14, 40, K); c.restore(); }

  /* light: a warm pool in the middle of each room, tinted with its own colour near the walls */
  for (const r of spec.rooms) {
    if (!hits(r.r, clip)) continue;
    const { x, y, w, h } = r.r, open = r.floor === "grass" || r.floor === "plaza";
    if (open) continue;
    const g = c.createRadialGradient(x + w / 2, y + h * 0.42, 20, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.58);
    g.addColorStop(0, "rgba(255,244,204,0.26)"); g.addColorStop(0.55, "rgba(255,240,200,0.04)"); g.addColorStop(1, alpha(mix(r.accent, "#101418", 0.62), 0.34));
    c.fillStyle = g; c.fillRect(x, y, w, h);
  }
  if (spec.theme === "airport") for (const a of spec.areas) if (hits(a, clip)) { c.fillStyle = vgrad(c, a.y, a.y + a.h, "rgba(20,34,52,0.24)", "rgba(20,34,52,0.02)"); c.fillRect(a.x, a.y, a.w, a.h); }
  for (const b of spec.belts || []) if (hits(b, clip)) belt(c, b);
  for (const d of spec.decals || []) if (hits({ x: d.x - 20, y: d.y - 20, w: d.w + 40, h: d.h + 40 }, clip)) decal(c, d);

  /* contact shadows along the walls, then the wall faces */
  for (const r of B.top) if (hits({ x: r.a, y: r.at, w: r.b - r.a, h: 34 }, clip)) { c.fillStyle = vgrad(c, r.at, r.at + 32, "rgba(8,10,16,0.42)", "rgba(8,10,16,0)"); c.fillRect(r.a, r.at, r.b - r.a, 32); }
  for (const r of B.left) if (hits({ x: r.at, y: r.a, w: 20, h: r.b - r.a }, clip)) { c.fillStyle = hgrad(c, r.at, r.at + 18, "rgba(8,10,16,0.3)", "rgba(8,10,16,0)"); c.fillRect(r.at, r.a, 18, r.b - r.a); }
  for (const r of B.right) if (hits({ x: r.at - 20, y: r.a, w: 20, h: r.b - r.a }, clip)) { c.fillStyle = hgrad(c, r.at - 14, r.at, "rgba(8,10,16,0)", "rgba(8,10,16,0.22)"); c.fillRect(r.at - 14, r.a, 14, r.b - r.a); }
  for (const r of B.top) if (hits({ x: r.a, y: r.at - WALL - 4, w: r.b - r.a, h: WALL + 8 }, clip)) face(c, m, r);
  c.strokeStyle = K; c.lineWidth = 4; c.lineCap = "square"; c.beginPath();
  for (const r of B.bottom) { c.moveTo(r.a, r.at); c.lineTo(r.b, r.at); }
  for (const r of B.top) { c.moveTo(r.a, r.at - WALL); c.lineTo(r.b, r.at - WALL); }
  for (const r of [...B.left, ...B.right]) { c.moveTo(r.at, r.a); c.lineTo(r.at, r.b); }
  c.stroke(); c.lineCap = "butt";

  fixtures(c, m, clip);
  if (opts.pieces !== false) for (const f of B.pieces) if (hits(pieceBounds(f), clip)) drawPiece(c, f);
  for (const g of spec.glass || []) if (hits({ x: g.x, y: g.y - 40, w: g.w, h: g.h + 40 }, clip)) { box(c, g.x, g.y - 38, g.w, g.h + 38, 2, "rgba(170,220,240,0.42)", 3); line(c, [g.x + 3, g.y - 34, g.x + g.w - 3, g.y - 34], 2, "rgba(255,255,255,0.7)"); }
  if (opts.names !== false) signs(c, m, clip);
  c.restore();
}

function face(c: Ctx, m: GameMap, r: Run) {
  const w = r.b - r.a, y0 = r.at - WALL, y1 = r.at, x = r.a;
  if (r.out) {
    /* brick facade with windows */
    c.fillStyle = "#b5694a"; c.fillRect(x, y0, w, WALL);
    c.strokeStyle = "rgba(94,44,28,0.5)"; c.lineWidth = 1.4; c.beginPath();
    for (let j = 1; j < 7; j++) { c.moveTo(x, y0 + j * 10); c.lineTo(x + w, y0 + j * 10); }
    for (let j = 0; j < 7; j++) for (let i = (j % 2) * 13; i < w; i += 26) { c.moveTo(x + i, y0 + j * 10); c.lineTo(x + i, y0 + j * 10 + 10); }
    c.stroke();
    c.fillStyle = vgrad(c, y0, y1, "rgba(255,230,200,0.2)", "rgba(30,10,10,0.28)"); c.fillRect(x, y0, w, WALL);
    const n = Math.floor((w - 40) / 110);
    for (let i = 0; i < n; i++) { const wx = x + (w * (i + 0.5)) / n - 27; box(c, wx, y0 + 12, 54, 40, 3, vgrad(c, y0 + 12, y0 + 52, "#fff1b8", "#f0b84a"), 3.5); line(c, [wx + 27, y0 + 13, wx + 27, y0 + 51], 3); line(c, [wx + 2, y0 + 32, wx + 52, y0 + 32], 3); box(c, wx - 5, y0 + 52, 64, 7, 1, "#e5e0d2", 2.5); }
    c.fillStyle = "#7d766a"; c.fillRect(x, y1 - 8, w, 8); line(c, [x, y1 - 8, x + w, y1 - 8], 2);
    return;
  }
  const rm = m.rooms.find((q) => q.id === r.room), acc = rm?.accent || (m.spec.theme === "airport" ? "#5f7f9a" : "#8b969c");
  const wall = mix(acc, "#efe8d8", 0.7), low = mix(acc, "#3a3f48", 0.42);
  c.fillStyle = vgrad(c, y0, y1, shade(wall, 0.82), wall); c.fillRect(x, y0, w, WALL);
  c.fillStyle = vgrad(c, y1 - 26, y1, low, shade(low, 0.78)); c.fillRect(x, y1 - 26, w, 26);
  c.fillStyle = shade(wall, 1.3); c.fillRect(x, y1 - 29, w, 4);
  c.fillStyle = "rgba(14,17,19,0.55)"; c.fillRect(x, y1 - 5, w, 5);
  if (rm && w > 40) { c.strokeStyle = "rgba(14,17,19,0.16)"; c.lineWidth = 1.6; c.beginPath(); for (let i = 40; i < w; i += 40) { c.moveTo(x + i, y1 - 24); c.lineTo(x + i, y1 - 6); } c.stroke(); }
}

function curb(c: Ctx, a: Rect) { c.fillStyle = "#8f866f"; c.fillRect(a.x - 7, a.y - 7, a.w + 14, a.h + 14); }
function mat(c: Ctx, d: Rect & { v: boolean }) {
  if (d.v) { c.fillStyle = "rgba(14,17,19,0.16)"; c.fillRect(d.x + 12, d.y + d.h / 2 - 16, d.w - 24, 32); for (const s of [0, 1]) box(c, s ? d.x + d.w - 5 : d.x - 5, d.y + d.h / 2 - 12, 10, 24, 2, "#f5c518", 2.5); }
  else { c.fillStyle = "rgba(14,17,19,0.16)"; c.fillRect(d.x + d.w / 2 - 16, d.y + 12, 32, d.h - 24); box(c, d.x + d.w / 2 - 12, d.y + d.h - 5, 24, 10, 2, "#f5c518", 2.5); }
}
function water(c: Ctx, w: Rect) {
  c.fillStyle = "#8f866f"; c.fillRect(w.x - 14, w.y, w.w + 28, w.h); c.strokeStyle = K; c.lineWidth = 3; c.strokeRect(w.x - 14, w.y, w.w + 28, w.h);
  c.fillStyle = "#5e5848"; c.fillRect(w.x, w.y, w.w, w.h);
  c.fillStyle = hgrad(c, w.x, w.x + w.w, "#2a7fa8", "#4fb7e0"); c.fillRect(w.x + 8, w.y, w.w - 12, w.h); c.strokeRect(w.x + 8, w.y, w.w - 12, w.h);
  const R = rng(9); c.lineCap = "round";
  for (let y = w.y + 20; y < w.y + w.h; y += 26) { const x = w.x + 24 + R() * (w.w - 90), l = 18 + R() * 34; line(c, [x, y, x + l * 0.4, y - 4, x + l, y], 3, R() < 0.6 ? "rgba(255,255,255,0.38)" : "rgba(14,60,90,0.35)"); }
  for (let i = 0; i < w.h / 420; i++) { const x = w.x + 40 + R() * (w.w - 80), y = w.y + 160 + i * 420 + R() * 100; oval(c, x, y, 17, 11, "#4f9a3c", 2.5); oval(c, x + 22, y + 10, 12, 8, "#69aa42", 2.5); oval(c, x + 2, y - 4, 6, 5, "#ef8fc4", 2); }
  c.lineCap = "butt";
}
function bridge(c: Ctx, b: Rect & { floor: Floor }, clip: Rect) {
  c.fillStyle = "rgba(8,30,44,0.4)"; c.fillRect(b.x, b.y + b.h, b.w, 26);
  fillFloor(c, b.floor, b, clip); c.fillStyle = vgrad(c, b.y, b.y + b.h, "rgba(255,255,255,0.12)", "rgba(0,0,0,0.12)"); c.fillRect(b.x, b.y, b.w, b.h);
  for (const y of [b.y - 12, b.y + b.h - 6]) { for (let i = 0; i <= 4; i++) box(c, b.x + (i * (b.w - 12)) / 4, y - 22, 12, 34, 2, "#a8774a", 3); box(c, b.x - 4, y - 24, b.w + 8, 11, 3, "#c79a63", 3); }
}
function belt(c: Ctx, b: Rect & { vx: number }) {
  box(c, b.x - 10, b.y - 12, b.w + 20, b.h + 24, 10, "#8b969c", 4); box(c, b.x, b.y, b.w, b.h, 3, "#2b3236", 3);
  c.strokeStyle = "#3d474d"; c.lineWidth = 3; c.beginPath(); for (let x = b.x + 12; x < b.x + b.w; x += 14) { c.moveTo(x, b.y + 3); c.lineTo(x, b.y + b.h - 3); } c.stroke();
  hazard(c, b.x + 2, b.y + 2, 18, b.h - 4, 10); hazard(c, b.x + b.w - 20, b.y + 2, 18, b.h - 4, 10);
}

function decal(c: Ctx, d: Decal) {
  const { x, y, w, h } = d, cx = x + w / 2, cy = y + h / 2;
  switch (d.kind) {
    case "rug": { const k = d.c || "#7d2f16"; box(c, x, y, w, h, 10, k, 3); box(c, x + 10, y + 10, w - 20, h - 20, 6, shade(k, 1.18), 0); c.strokeStyle = "#f5c518"; c.lineWidth = 3; c.setLineDash([10, 8]); c.strokeRect(x + 18, y + 18, w - 36, h - 36); c.setLineDash([]); return; }
    case "courtlines": c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 6; c.strokeRect(x, y, w, h); c.beginPath(); c.moveTo(x, cy); c.lineTo(x + w, cy); c.stroke(); c.beginPath(); c.arc(cx, cy, 80, 0, 7); c.stroke(); c.fillStyle = "rgba(208,85,42,0.45)"; c.fillRect(cx - 90, y, 180, 170); c.strokeRect(cx - 90, y, 180, 170); c.beginPath(); c.arc(cx, y + 170, 90, 0, Math.PI); c.stroke(); c.fillRect(cx - 90, y + h - 170, 180, 170); c.strokeRect(cx - 90, y + h - 170, 180, 170); return;
    case "splat": { const R = rng(x + y); c.fillStyle = alpha(d.c || "#e23d4f", 0.8); for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(cx + (R() - 0.5) * w, cy + (R() - 0.5) * h, 5 + R() * 15, 0, 7); c.fill(); } return; }
    case "rosette": { c.save(); c.globalAlpha = 0.9; [[0.5, "#c0ae8c"], [0.44, "#e7dcc4"], [0.36, "#c0ae8c"], [0.33, "#d9ccb2"]].forEach(([k, col]) => { c.beginPath(); c.ellipse(cx, cy, w * (k as number), h * (k as number) * 0.92, 0, 0, 7); c.fillStyle = col as string; c.fill(); }); c.fillStyle = "#b4694a"; for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832; c.beginPath(); c.moveTo(cx + Math.cos(a) * w * 0.2, cy + Math.sin(a) * h * 0.184); c.lineTo(cx + Math.cos(a - 0.1) * w * 0.3, cy + Math.sin(a - 0.1) * h * 0.276); c.lineTo(cx + Math.cos(a) * w * 0.43, cy + Math.sin(a) * h * 0.395); c.lineTo(cx + Math.cos(a + 0.1) * w * 0.3, cy + Math.sin(a + 0.1) * h * 0.276); c.closePath(); c.fill(); } c.restore(); return; }
    case "flowers": { const R = rng(x * 3 + y); for (let i = 0; i < (w * h) / 420; i++) { const px = x + R() * w, py = y + R() * h, k = ["#fff", "#f5c518", "#ef8fc4", "#e23d4f"][Math.floor(R() * 4)]; line(c, [px, py + 7, px, py], 2, "#3f7a2c"); for (let j = 0; j < 5; j++) oval(c, px + Math.cos(j * 1.256) * 3.4, py + Math.sin(j * 1.256) * 3.4, 2.7, 2.7, k, 0); oval(c, px, py, 1.9, 1.9, "#c9a227", 0); } return; }
    case "yellowline": c.fillStyle = "#f5c518"; c.fillRect(x, y, w, h); return;
    case "letter": box(c, x, y, w, h, 18, "rgba(14,17,19,0.28)", 0); label(c, d.label || "", cx, y + h - 26, h * 0.86, "rgba(245,197,24,0.75)"); return;
    case "hazardbox": hazard(c, x, y, w, 14); hazard(c, x, y + h - 14, w, 14); hazard(c, x, y, 14, h); hazard(c, x + w - 14, y, 14, h); return;
    case "arrow": c.fillStyle = "rgba(245,197,24,0.8)"; c.beginPath(); c.moveTo(cx - 20, y); c.lineTo(cx + 20, y); c.lineTo(cx + 20, y + h - 44); c.lineTo(cx + 46, y + h - 44); c.lineTo(cx, y + h); c.lineTo(cx - 46, y + h - 44); c.lineTo(cx - 20, y + h - 44); c.closePath(); c.fill();
  }
}

/* things that belong to the rules: stations, vents, repair points, scanner arch */
function fixtures(c: Ctx, m: GameMap, clip: Rect) {
  const { spec } = m, near = (p: { x: number; y: number }, r = 120) => hits({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2 }, clip);
  for (const s of m.stations) if (near(s)) { oval(c, s.x, s.y + 3, 27, 17, "rgba(8,10,14,0.35)", 0); oval(c, s.x, s.y, 26, 16, "#2b3236", 4); oval(c, s.x, s.y, 16, 9.5, "#1b2023", 2.5, "#8b969c"); }
  for (const v of m.vents) if (near(v)) drawVent(c, v.x, v.y, 0);
  if (near(spec.fuse)) wallBox(c, spec.fuse.x, spec.fuse.y - 46, "#4a5660", "FUSES", "#f5c518", (x, y) => { hazard(c, x - 24, y - 12, 48, 9, 8); for (const dx of [-17, -6, 6, 17]) box(c, x + dx - 3.5, y + 3, 7, 16, 2, "#1b2023", 1.8); });
  for (const p of spec.panels) if (near(p)) wallBox(c, p.x, p.y - 46, "#b4441f", `ALARM ${p.id}`, "#ff9a6a", (x, y) => { oval(c, x, y + 4, 14, 14, "#fff", 3); oval(c, x, y + 4, 9, 9, "#e23d4f", 2.5); });
  if (near(spec.router)) wallBox(c, spec.router.x, spec.router.y - 46, "#253c8c", "WI-FI", "#7fd0f2", (x, y) => { c.lineCap = "round"; for (const r of [6, 13, 20]) { c.lineWidth = 4; c.strokeStyle = "#7fd0f2"; c.beginPath(); c.arc(x, y + 15, r, -2.4, -0.74); c.stroke(); } oval(c, x, y + 16, 3, 3, "#fff", 0); c.lineCap = "butt"; });
  if (spec.board && near(spec.board)) wallBox(c, spec.board.x, spec.board.y - 46, "#2f5d46", "ATTENDANCE", "#8fd14f", (x, y) => { for (let i = 0; i < 6; i++) { oval(c, x - 16 + (i % 3) * 16, y - 4 + Math.floor(i / 3) * 15, 4.6, 4.6, ["#f5c518", "#4fb7e8", "#e23d4f", "#fff", "#8fd14f", "#ef8fc4"][i], 1.6); } });
  if (spec.scanner && near(spec.scanner, 260)) {
    const s = spec.scanner, v = s.h > s.w;
    if (v) { for (const y of [s.y - 6, s.y + s.h - 12]) box(c, s.x + s.w / 2 - 12, y - 70, 24, 88, 4, "#a9b3b8", 3.5); }
    else { for (const x of [s.x - 8, s.x + s.w - 10]) box(c, x, s.y - 66, 18, 104, 4, "#a9b3b8", 3.5); box(c, s.x - 8, s.y - 92, s.w + 16, 30, 5, "#2b3236", 3.5); label(c, "SECURITY SCAN", s.x + s.w / 2, s.y - 71, Math.min(18, s.w / 9), "#8fd14f", { font: MONO }); }
  }
}
function wallBox(c: Ctx, x: number, y: number, k: string, text: string, tk: string, art: (x: number, y: number) => void) {
  c.fillStyle = "rgba(8,10,14,0.3)"; rr(c, x - 34, y + 18, 74, 22, 8); c.fill();
  box(c, x - 34, y - 20, 68, 48, 6, vgrad(c, y - 20, y + 28, shade(k, 1.18), shade(k, 0.82)), 4); art(x, y);
  const w = text.length * 8 + 16; box(c, x - w / 2, y - 42, w, 19, 4, "#14181b", 2.5); label(c, text, x, y - 28, 12.5, tk, { font: MONO });
}
export function drawVent(c: Ctx, x: number, y: number, open: number) {
  oval(c, x, y + 5, 36, 14, "rgba(8,10,14,0.35)", 0);
  box(c, x - 32, y - 15, 64, 30, 5, "#0b0e10", 4);
  c.save(); c.translate(x, y - open * 20); c.rotate(-open * 0.22);
  box(c, -32, -15, 64, 30, 5, vgrad(c, -15, 15, "#a9b3b8", "#76828a"), 4);
  for (const gx of [-19, -6.5, 6.5, 19]) box(c, gx - 3.4, -9, 6.8, 18, 2.5, "#2b3236", 0);
  c.restore();
}

/* room plaques on the wall */
function signs(c: Ctx, m: GameMap, clip: Rect) {
  for (const r of m.rooms) {
    const x = r.r.x + r.r.w / 2, open = r.floor === "grass" || r.floor === "plaza", y = r.r.y - (open ? 0 : 100);
    const w = Math.min(r.r.w - 10, Math.max(r.en.length * 15.5, r.es.length * 9) + 40);
    if (!hits({ x: x - w / 2 - 6, y: y - 10, w: w + 12, h: 64 }, clip)) continue;
    box(c, x - w / 2, y, w, 46, 6, "#1b2023", 4); box(c, x - w / 2, y, 11, 46, 4, r.accent, 3);
    c.save(); c.beginPath(); c.rect(x - w / 2, y, w, 46); c.clip();
    label(c, r.en.toUpperCase(), x + 5, y + 23, Math.min(21, ((w - 34) / r.en.length) * 1.32), "#f2efe6"); label(c, r.es.toUpperCase(), x + 5, y + 38, 12, r.accent, { font: MONO });
    c.restore();
  }
  for (const o of m.spec.offices || []) { const x = o.r.x + o.r.w / 2, y = o.r.y < m.spec.bell.y - 100 ? o.r.y + o.r.h - 44 : o.r.y + 16; if (hits({ x: x - 80, y, w: 160, h: 30 }, clip)) { box(c, x - 76, y, 152, 26, 4, "#f5c518", 3); label(c, o.en.toUpperCase(), x, y + 18, 13, K, { font: MONO }); } }
}

/* what lies beyond the walls */
function backdrop(c: Ctx, m: GameMap, clip: Rect) {
  const { spec } = m;
  if (spec.theme === "campus") {
    fillFloor(c, "grass", { x: -600, y: -600, w: m.w + 1200, h: m.h + 1200 }, clip);
    c.fillStyle = "rgba(16,44,14,0.42)"; c.fillRect(clip.x, clip.y, clip.w, clip.h);
    const R = rng(4); const row = (x: number, y: number) => { if (hits({ x: x - 90, y: y - 200, w: 180, h: 260 }, clip)) drawPiece(c, { kind: "tree", x: x - 20, y, w: 40, h: 30 }); };
    for (let x = -500; x < m.w + 500; x += 120) { row(x + R() * 30, 20 + R() * 30); }
    for (let y = 60; y < m.h + 500; y += 130) { row(-30 + R() * 20, y); row(m.w + 20 + R() * 20, y); }
    for (let x = -500; x < m.w + 500; x += 120) row(x + R() * 30, m.h + 90 + R() * 30);
    return;
  }
  if (spec.theme === "airport") {
    c.fillStyle = "#1a222b"; c.fillRect(clip.x, clip.y, clip.w, clip.h);
    const R = rng(12); for (let i = 0; i < 260; i++) { c.fillStyle = R() < 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.12)"; c.beginPath(); c.arc(R() * m.w, R() * m.h, 20 + R() * 60, 0, 7); c.fill(); }
    c.strokeStyle = "#f5c518"; c.lineWidth = 8; c.setLineDash([60, 44]); c.beginPath(); c.moveTo(0, 3080); c.lineTo(m.w, 3080); c.stroke(); c.setLineDash([]);
    [2050, 2770, 3490].forEach((x, i) => plane(c, x, 2850, ["#e23d4f", "#3f8f4a", "#f5c518"][i]));
    for (let x = 100; x < m.w; x += 260) { oval(c, x, 3000, 9, 6, "#4fb7e8", 0); c.fillStyle = "rgba(79,183,232,0.14)"; c.beginPath(); c.arc(x, 3000, 34, 0, 7); c.fill(); }
    return;
  }
  c.fillStyle = "#1c2529"; c.fillRect(clip.x, clip.y, clip.w, clip.h);
  c.strokeStyle = "rgba(255,255,255,0.035)"; c.lineWidth = 2; c.beginPath();
  for (let x = Math.floor(clip.x / 80) * 80; x < clip.x + clip.w; x += 80) { c.moveTo(x, clip.y); c.lineTo(x, clip.y + clip.h); }
  for (let y = Math.floor(clip.y / 80) * 80; y < clip.y + clip.h; y += 80) { c.moveTo(clip.x, y); c.lineTo(clip.x + clip.w, y); }
  c.stroke();
}
function plane(c: Ctx, x: number, y: number, k: string) {
  c.fillStyle = "rgba(0,0,0,0.35)"; c.beginPath(); c.ellipse(x + 26, y + 210, 330, 70, 0, 0, 7); c.fill();
  c.lineJoin = "round"; c.beginPath(); c.moveTo(x - 60, y + 110); c.lineTo(x - 330, y + 240); c.lineTo(x - 330, y + 280); c.lineTo(x - 40, y + 230); c.lineTo(x + 40, y + 230); c.lineTo(x + 330, y + 280); c.lineTo(x + 330, y + 240); c.lineTo(x + 60, y + 110); c.closePath(); c.fillStyle = "#c3cdd4"; c.fill(); c.lineWidth = 6; c.strokeStyle = K; c.stroke();
  for (const s of [-1, 1]) { box(c, x + s * 175 - 26, y + 150, 52, 92, 22, k, 5); oval(c, x + s * 175, y + 156, 22, 9, "#1b2023", 4); }
  c.beginPath(); c.moveTo(x - 62, y + 420); c.lineTo(x - 62, y + 40); c.quadraticCurveTo(x - 56, y - 50, x, y - 62); c.quadraticCurveTo(x + 56, y - 50, x + 62, y + 40); c.lineTo(x + 62, y + 420); c.closePath(); c.fillStyle = hgrad(c, x - 62, x + 62, "#f7fafc", "#a9b7c2"); c.fill(); c.stroke();
  c.fillStyle = k; c.fillRect(x - 60, y + 66, 120, 26); c.beginPath(); c.moveTo(x - 40, y - 18); c.quadraticCurveTo(x, y - 48, x + 40, y - 18); c.lineTo(x + 34, y + 8); c.quadraticCurveTo(x, y - 14, x - 34, y + 8); c.closePath(); c.fillStyle = "#1f3a55"; c.fill(); c.lineWidth = 4; c.stroke();
}
