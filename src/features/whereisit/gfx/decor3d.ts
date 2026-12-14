/**
 * "Where Is It?" 3D — objetos de ambientación de cada habitación (repisas con jarrones, toallas, tablero de corcho,
 * dispensador de agua...). Solo decoran: no son anclas ni entran en el juego, y nunca repiten una palabra del
 * vocabulario de la habitación (en la sala no hay otra planta ni otro cuadro), para no confundir a los estudiantes.
 * Cada pieza busca un hueco libre de la pared o del suelo junto a la pared, lejos de ventanas, muebles y de las demás.
 */
import type { Builder, Mat } from './mesh';
import { P } from './mesh';
import { project, type World } from './layout';
import { rng } from './anchors3d';

export type RoomStyle = 'living' | 'kitchen' | 'classroom' | 'bathroom' | 'bedroom' | 'office';
type Span = [number, number, number, number]; // x0, x1, y0, y1 on the back wall

const wood = (c = 0xa8703f, r = 0.55): Mat => ({ c, r, p: P.wood });
const paint = (c: number, r = 0.7): Mat => ({ c, r });
const metal = (c = 0xa7afb7, r = 0.35): Mat => ({ c, r, m: 0.9, p: P.metal });
const fabric = (c: number): Mat => ({ c, r: 0.92, p: P.fabric });
const ceramic = (c: number): Mat => ({ c, r: 0.28 });

/** Free spots on the back wall and on the floor along it. */
function planner(w: World, z0: number, sx: number) {
  const used: Span[] = [];
  const blocked = (x0: number, x1: number, y0: number, y1: number, floorDepth = 0) => w.frames.some((f) => {
    const hung = f.mount === 'wall';
    if (!hung && f.zb > z0 + 0.9 + floorDepth) return false;
    const m = hung ? (f.type === 'window' ? 0.45 : 0.18) : 0.12;
    return f.x0 - m < x1 && f.x1 + m > x0 && f.y0 - m < y1 && Math.max(f.y1, f.top) + (hung ? m : 0.3) > y0;
  });
  const visible = (x0: number, x1: number, y1: number) =>
    Math.max(Math.abs(x0), Math.abs(x1)) < sx - 0.3 && project(w.cam, [(x0 + x1) / 2, y1, z0]).sy > 0.05;
  const clear = (s: Span) => !used.some((u) => u[0] < s[1] + 0.18 && u[1] > s[0] - 0.18 && u[2] < s[3] + 0.12 && u[3] > s[2] - 0.12);
  /** a free x for something W wide between heights y0…y1, as near the preferred x as possible (null when none) */
  const spot = (W: number, y0: number, y1: number, prefer: number[], floorDepth = 0): number | null => {
    for (const p of prefer) for (let k = 0; k <= 24; k++) {
      const x = p + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.12;
      const s: Span = [x - W / 2, x + W / 2, y0, y1];
      if (visible(s[0], s[1], y1) && !blocked(s[0], s[1], y0, y1, floorDepth) && clear(s)) { used.push(s); return x; }
    }
    return null;
  };
  return { spot };
}

// ------------------------------------------------------------------------------------------- pieces
/** a floating oak shelf with vases, a candle and a small sculpture */
function shelf(b: Builder, x: number, y: number, z0: number, W: number, seed: string, tones: number[]) {
  b.box(W, 0.035, 0.2, { x, y, z: z0 + 0.1 }, wood(0xb48a5e, 0.5), 0.006);
  const r = rng(seed);
  let cx = x - W / 2 + 0.1;
  while (cx < x + W / 2 - 0.08) {
    const k = Math.floor(r() * 3), c = tones[Math.floor(r() * tones.length)] as number;
    if (k === 0) { // bud vase
      const h = 0.14 + r() * 0.08;
      b.lathe([[0, 0], [0.04, 0.005], [0.05, h * 0.4], [0.02, h * 0.85], [0.022, h]], { x: cx, y: y + 0.018, z: z0 + 0.1 }, ceramic(c), 14);
      b.rod([cx, y + 0.018 + h, z0 + 0.1], [cx + 0.03, y + 0.018 + h + 0.12, z0 + 0.09], 0.003, paint(0x6f7d55, 0.8), 4);
      cx += 0.13;
    } else if (k === 1) { // candle in a glass
      b.cylB(0.035, 0.035, 0.07, { x: cx, y: y + 0.018, z: z0 + 0.1 }, ceramic(0xf3ede2), 12);
      b.sphere(0.008, { x: cx, y: y + 0.098, z: z0 + 0.1, sy: 1.8 }, { c: 0xffd68a, b: 'glow' }, 6, 4);
      cx += 0.1;
    } else { // round pot
      b.sphere(0.055, { x: cx, y: y + 0.07, z: z0 + 0.1, sy: 0.9 }, ceramic(c), 14, 10);
      cx += 0.14;
    }
  }
}
/** framed print (not a "picture" anchor: used only where "picture" is not a word of the room) */
function print(b: Builder, x: number, y: number, z0: number, W: number, H: number, seed: string) {
  b.box(W, H, 0.025, { x, y, z: z0 + 0.013 }, paint(0x26262a, 0.5), 0.004);
  b.box(W - 0.05, H - 0.05, 0.004, { x, y, z: z0 + 0.027 }, paint(0xf6f4ee, 0.85));
  const r = rng(seed);
  const cs = [0x8aa3a8, 0xc9a27e, 0x5f7a73, 0xd9b8a0, 0x7b8fb3, 0xb5c4a8];
  for (let i = 0; i < 3; i++) b.box((W - 0.16) * (0.4 + r() * 0.6), (H - 0.16) * (0.2 + r() * 0.25), 0.003, { x: x + (r() - 0.5) * W * 0.2, y: y + (i - 1) * (H - 0.16) * 0.3, z: z0 + 0.03 }, paint(cs[Math.floor(r() * cs.length)] as number, 0.85));
}
function corkBoard(b: Builder, x: number, y: number, z0: number, W: number, H: number, seed: string) {
  b.box(W, H, 0.03, { x, y, z: z0 + 0.015 }, wood(0xc49a6c, 0.5), 0.005);
  b.box(W - 0.06, H - 0.06, 0.006, { x, y, z: z0 + 0.031 }, { c: 0xb98a5a, r: 0.95, p: P.fabric });
  const r = rng(seed);
  const cs = [0xfff3a6, 0xffc4d6, 0xbfe3ff, 0xc9f2c7, 0xffffff];
  for (let i = 0; i < 6; i++) {
    const px = x + (r() - 0.5) * (W - 0.25), py = y + (r() - 0.5) * (H - 0.25);
    b.box(0.13 + r() * 0.06, 0.12 + r() * 0.08, 0.003, { x: px, y: py, z: z0 + 0.036, rz: (r() - 0.5) * 0.2 }, paint(cs[i % cs.length] as number, 0.9));
    b.sphere(0.01, { x: px, y: py + 0.05, z: z0 + 0.042 }, plasticPin(i), 6, 4);
  }
}
const plasticPin = (i: number): Mat => ({ c: [0xe74c3c, 0x2f7df0, 0x27ae60, 0xf1c40f][i % 4] as number, r: 0.35 });
function calendar(b: Builder, x: number, y: number, z0: number) {
  b.box(0.34, 0.46, 0.01, { x, y, z: z0 + 0.006 }, paint(0xfbfbf8, 0.85));
  b.box(0.34, 0.16, 0.012, { x, y: y + 0.15, z: z0 + 0.008 }, paint(0x5e8fb8, 0.8));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) b.box(0.035, 0.03, 0.002, { x: x - 0.12 + c * 0.048, y: y + 0.02 - r * 0.05, z: z0 + 0.012 }, paint(r === 1 && c === 3 ? 0xe74c3c : 0xd7dbe0, 0.9));
}
function roundMirror(b: Builder, x: number, y: number, z0: number, R: number) {
  b.torus(R, 0.02, { x, y, z: z0 + 0.03 }, metal(0xb08a4a, 0.3), Math.PI * 2, 8, 40);
  b.cyl(R, R, 0.01, { x, y, z: z0 + 0.02, rx: Math.PI / 2 }, { c: 0xdfe8ee, r: 0.04, m: 1 }, 40);
}
function towelRail(b: Builder, x: number, y: number, z0: number, W: number) {
  b.cyl(0.012, 0.012, W, { x, y, z: z0 + 0.08, rz: Math.PI / 2 }, metal(0xd5d9dd, 0.15), 10);
  for (const s of [-1, 1]) b.box(0.02, 0.05, 0.08, { x: x + s * W / 2, y, z: z0 + 0.04 }, metal(0xd5d9dd, 0.15));
  const cs = [0xf2efe8, 0x9fb7b3];
  [-1, 1].forEach((s, i) => b.box(W * 0.42, 0.5, 0.035, { x: x + s * W * 0.22, y: y - 0.23, z: z0 + 0.085 }, fabric(cs[i] as number)));
}
function sconce(b: Builder, x: number, y: number, z0: number) {
  b.box(0.08, 0.14, 0.02, { x, y, z: z0 + 0.01 }, metal(0x2f2f31, 0.4), 0.004);
  b.lathe([[0.07, 0], [0.05, 0.14], [0.045, 0.14]], { x, y: y + 0.02, z: z0 + 0.1 }, { c: 0xf3ead8, r: 0.9, p: P.fabric }, 18);
  b.sphere(0.03, { x, y: y + 0.06, z: z0 + 0.1 }, { c: 0xfff2cc, b: 'glow' }, 8, 6);
}
/** woven basket on the floor with a folded throw */
function basket(b: Builder, x: number, z: number) {
  b.lathe([[0, 0], [0.2, 0.005], [0.23, 0.32], [0.215, 0.32]], { x, z }, { c: 0xc8a676, r: 0.9, p: P.fabric }, 20);
  b.box(0.3, 0.1, 0.22, { x, y: 0.33, z, rz: 0.12 }, fabric(0x9c8169), 0.04);
}
/** big floor plant in a ribbed pot (only in rooms where "plant" is not a word of the game) */
function floorPlant(b: Builder, x: number, z: number, seed: string) {
  b.lathe([[0, 0], [0.16, 0.01], [0.19, 0.38], [0.2, 0.4], [0.17, 0.4]], { x, z }, ceramic(0xe8e2d6), 20);
  const r = rng(seed);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.4, h = 0.6 + r() * 0.55, lean = 0.12 + r() * 0.18;
    b.rod([x, 0.36, z], [x + Math.cos(a) * lean, 0.36 + h, z + Math.sin(a) * lean], 0.008, paint(0x4f6b3a, 0.8), 4);
    b.sphere(0.11, { x: x + Math.cos(a) * lean * 1.1, y: 0.36 + h, z: z + Math.sin(a) * lean * 1.1, sx: 0.55, sz: 0.25, ry: -a, rz: 0.5 }, { c: [0x4e7d3a, 0x5d8f45, 0x3f6b30][i % 3] as number, r: 0.6, p: P.leaves }, 8, 6);
  }
}
function waterCooler(b: Builder, x: number, z: number) {
  b.boxB(0.32, 0.95, 0.32, { x, z }, paint(0xf2f3f5, 0.4), 0.03);
  b.box(0.2, 0.12, 0.02, { x, y: 0.75, z: z + 0.17 }, paint(0x9aa3ab, 0.5));
  for (const s of [-1, 1]) b.box(0.03, 0.03, 0.04, { x: x + s * 0.05, y: 0.78, z: z + 0.19 }, plasticPin(s < 0 ? 1 : 0));
  b.cylB(0.15, 0.15, 0.42, { x, y: 0.95, z }, { c: 0x9fd0ff, b: 'glass' }, 20);
  b.cylB(0.06, 0.15, 0.06, { x, y: 1.37, z }, { c: 0x9fd0ff, b: 'glass' }, 20);
}
function coatStand(b: Builder, x: number, z: number) {
  const m = wood(0x5a3a22, 0.5);
  b.cylB(0.025, 0.03, 1.75, { x, z }, m, 10);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; b.rod([x, 0.02, z], [x + Math.cos(a) * 0.28, 0, z + Math.sin(a) * 0.28], 0.018, m, 6); }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; b.rod([x, 1.62, z], [x + Math.cos(a) * 0.14, 1.72, z + Math.sin(a) * 0.14], 0.012, m, 6); }
  b.box(0.36, 0.7, 0.12, { x: x + 0.06, y: 1.28, z: z + 0.06, rz: 0.06 }, fabric(0x2f3e52), 0.05); // a coat
}
function globe(b: Builder, x: number, z: number) {
  b.cylB(0.13, 0.15, 0.03, { x, z }, wood(0x5a3a22), 18);
  b.cylB(0.02, 0.02, 0.62, { x, y: 0.03, z }, wood(0x5a3a22), 8);
  b.sphere(0.17, { x, y: 0.82, z }, { c: 0x4a90d9, r: 0.35 }, 24, 16);
  const r = rng('globe');
  for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, e = (r() - 0.5) * 1.6; b.sphere(0.07, { x: x + Math.cos(a) * Math.cos(e) * 0.155, y: 0.82 + Math.sin(e) * 0.155, z: z + Math.sin(a) * Math.cos(e) * 0.155, sx: 0.9, sy: 0.7, sz: 0.3, ry: -a + Math.PI / 2 }, { c: 0x6fbf73, r: 0.5 }, 8, 6); }
  b.torus(0.2, 0.008, { x, y: 0.82, z, ry: Math.PI / 2, rz: 0.4 }, metal(0xb08a4a, 0.3), Math.PI * 1.3, 6, 24);
}
function hood(b: Builder, x: number, y: number, z0: number, W: number) {
  b.lathe([[W * 0.55, 0], [W * 0.18, 0.3]], { x, y, z: z0 + 0.28, sz: 0.55 }, metal(0xc9ced3, 0.25), 4);
  b.boxB(W * 0.3, 1.2, 0.26, { x, y: y + 0.28, z: z0 + 0.14 }, metal(0xc9ced3, 0.25));
  b.box(W * 0.75, 0.04, 0.5, { x, y, z: z0 + 0.25 }, metal(0x8d9399, 0.3));
}
function jarShelf(b: Builder, x: number, y: number, z0: number, W: number) {
  b.box(W, 0.035, 0.22, { x, y, z: z0 + 0.11 }, wood(0xb48a5e, 0.5), 0.006);
  const r = rng('jars');
  const fills = [0xe8d6a8, 0x9c6b3e, 0xf1ede4, 0xd9a441, 0x7a4a2a];
  for (let cx = x - W / 2 + 0.09; cx < x + W / 2 - 0.06; cx += 0.13) {
    const h = 0.14 + r() * 0.08;
    b.cylB(0.045, 0.045, h, { x: cx, y: y + 0.018, z: z0 + 0.11 }, { c: 0xe3f1ff, b: 'glass' }, 14);
    b.cylB(0.04, 0.04, h * 0.7, { x: cx, y: y + 0.02, z: z0 + 0.11 }, paint(fills[Math.floor(r() * fills.length)] as number, 0.8), 12);
    b.cylB(0.047, 0.047, 0.025, { x: cx, y: y + 0.018 + h, z: z0 + 0.11 }, wood(0x9a7650), 14);
  }
}
function herbPots(b: Builder, x: number, y: number, z0: number) {
  for (let i = -1; i <= 1; i++) {
    b.lathe([[0, 0], [0.05, 0], [0.06, 0.09]], { x: x + i * 0.14, y, z: z0 + 0.12 }, ceramic(0xc77a52), 12);
    b.sphere(0.065, { x: x + i * 0.14, y: y + 0.14, z: z0 + 0.12, sy: 0.8 }, { c: [0x5a8f3e, 0x6ea24a, 0x4b7d36][i + 1] as number, r: 0.65, p: P.leaves }, 10, 8);
  }
}
function hooksWithBag(b: Builder, x: number, y: number, z0: number) {
  b.box(0.6, 0.06, 0.025, { x, y, z: z0 + 0.012 }, wood(0xb48a5e, 0.5), 0.004);
  for (const dx of [-0.2, 0, 0.2]) b.rod([x + dx, y - 0.01, z0 + 0.025], [x + dx, y + 0.02, z0 + 0.08], 0.008, metal(0x2f2f31, 0.4), 5);
  b.box(0.3, 0.55, 0.05, { x: x - 0.2, y: y - 0.3, z: z0 + 0.06 }, fabric(0xece6da), 0.03); // a robe / tote
}

/** Fill the room with real-life decor that is not part of the game. */
export function roomDecor(b: Builder, w: World, style: RoomStyle, z0: number, sx: number) {
  const { spot } = planner(w, z0, sx);
  const at = (W: number, y0: number, y1: number, prefer: number[], fn: (x: number) => void, floorDepth = 0) => { const x = spot(W, y0, y1, prefer, floorDepth); if (x !== null) fn(x); };
  const fz = z0 + 0.32; // floor pieces stand against the wall
  const L = -sx + 0.9, R = sx - 0.9;
  if (style === 'living') {
    at(1.1, 1.55, 1.85, [0, -1.5, 1.5], (x) => shelf(b, x, 1.6, z0, 1.1, 'lv1', [0xe7e0d3, 0xb86b4b, 0x7c8f86, 0x2f2f31]));
    at(0.7, 1.2, 1.95, [2, -2, 0], (x) => roundMirror(b, x, 1.58, z0, 0.33));
    for (const p of [-1.2, 1.2]) at(0.2, 1.5, 1.8, [p, p * 2], (x) => sconce(b, x, 1.6, z0));
    at(0.5, 0, 0.5, [R, L], (x) => basket(b, x, fz), 0.4);
  }
  if (style === 'bedroom') {
    at(1, 1.6, 1.9, [0, 1.5, -1.5], (x) => shelf(b, x, 1.65, z0, 1, 'bd1', [0xe9e2d6, 0x9fb2a0, 0xc9a27e]));
    at(0.7, 1.25, 1.95, [-1.8, 1.8], (x) => roundMirror(b, x, 1.6, z0, 0.3));
    at(0.7, 1.3, 1.95, [1.2, -1.2, 2.4], (x) => corkBoard(b, x, 1.62, z0, 0.7, 0.55, 'bd3'));
    at(0.5, 0, 1.4, [L, R], (x) => floorPlant(b, x, fz, 'bdp'), 0.4);
  }
  if (style === 'bathroom') {
    at(0.8, 1.0, 1.4, [0, 1.5, -1.5], (x) => towelRail(b, x, 1.38, z0, 0.8));
    at(0.8, 1.55, 1.85, [1.2, -1.2, 0], (x) => shelf(b, x, 1.6, z0, 0.8, 'ba1', [0xf4f1ea, 0x9fb7b3, 0xd9cbb8]));
    at(0.6, 1.0, 1.7, [-2, 2], (x) => hooksWithBag(b, x, 1.6, z0));
    // a bath mat in front of the bathtub (or the shower): flat, so things just lie on it
    const t = w.frames.find((f) => f.type === 'bathtub') ?? w.frames.find((f) => f.type === 'shower');
    if (t) {
      const cx = (t.x0 + t.x1) / 2, cz = t.zf + 0.32, W = Math.min(0.95, (t.x1 - t.x0) * 0.6), D = 0.5;
      b.box(W, 0.01, D, { x: cx, y: 0.005, z: cz }, fabric(0x9fb7b3), 0.004);
      b.quad(W - 0.08, D - 0.08, { x: cx, y: 0.0105, z: cz }, fabric(0xb4c9c5));
      (w.rugs ??= []).push([cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2, 0.011]);
    }
  }
  if (style === 'kitchen') {
    const c = w.frames.find((f) => f.type === 'oven');
    if (c) { const W = c.x1 - c.x0; at(W * 0.8, c.top + 0.65, c.top + 1.6, [(c.x0 + c.x1) / 2], (x) => hood(b, x, c.top + 0.72, z0, W)); }
    at(1, 1.5, 1.85, [-1.5, 1.5, 0], (x) => jarShelf(b, x, 1.55, z0, 1));
    at(0.7, 1.25, 1.95, [2, -2], (x) => print(b, x, 1.6, z0, 0.5, 0.65, 'kt1'));
    const win = w.frames.find((f) => f.type === 'window');
    if (win) herbPots(b, (win.x0 + win.x1) / 2, win.y0 + 0.01, z0 + 0.02);
    // pendant lamp over the table
    const tb = w.frames.find((f) => f.type === 'table');
    if (tb) {
      const x = (tb.x0 + tb.x1) / 2, z = (tb.zf + tb.zb) / 2;
      b.cyl(0.004, 0.004, 1.3, { x, y: 3.35, z }, paint(0x222222, 0.5), 4);
      b.lathe([[0.02, 0.22], [0.08, 0.2], [0.22, 0.02], [0.23, 0]], { x, y: 2.48, z }, metal(0x2f3b33, 0.45), 24);
      b.sphere(0.06, { x, y: 2.5, z }, { c: 0xfff2cc, b: 'glow' }, 10, 8);
    }
  }
  if (style === 'classroom') {
    at(1.3, 1.25, 2.1, [-1.8, 1.8, 0], (x) => corkBoard(b, x, 1.68, z0, 1.3, 0.85, 'cl1'));
    at(0.7, 1.3, 2.05, [1.8, -1.8, 2.6], (x) => print(b, x, 1.7, z0, 0.55, 0.75, 'cl2'));
    at(0.5, 0, 1.05, [R, L], (x) => globe(b, x, fz), 0.4);
    at(0.5, 0, 1.4, [L, R], (x) => floorPlant(b, x, fz, 'clp'), 0.4);
  }
  if (style === 'office') {
    at(0.75, 1.3, 2.05, [1.6, -1.6, 0], (x) => print(b, x, 1.7, z0, 0.6, 0.78, 'of1'));
    at(0.5, 1.35, 2.0, [-1.2, 1.2, 2.4], (x) => print(b, x, 1.68, z0, 0.42, 0.55, 'of2'));
    at(0.4, 1.35, 1.95, [0.4, -0.4, 2], (x) => calendar(b, x, 1.65, z0));
    at(0.4, 0, 1.45, [L, R], (x) => waterCooler(b, x, z0 + 0.25), 0.4);
    at(0.5, 0, 1.8, [R, L], (x) => coatStand(b, x, fz), 0.4);
  }
}
