/**
 * "Where Is It?" 3D — modelos procedurales de las anclas (muebles, edificios, mobiliario urbano, parque).
 * Cada modelo se arma en su marco local: x ∈ [-W/2, W/2], y ∈ [0, H] (base en el suelo o en la pared),
 * z ∈ [-D, 0] (0 = cara frontal, hacia la cámara). Las piezas 'front' son el frente de un contenedor:
 * se desvanecen cuando hay algo dentro para que se vea.
 */
import type { Builder, Mat } from './mesh';
import { P } from './mesh';
import type { Frame, Kind } from './layout';
import { GEO } from './quality';
import { bathtub, bed, drawerChest, toyBox, fence, filing, kennel, mirror, nightstand, pool, printer, shed, shower, tent, toilet, washer } from './home3d';

// --------------------------------------------------------------------------------------------- palette
const wood = (c = 0xa8703f, r = 0.55): Mat => ({ c, r, p: P.wood });
const paint = (c: number, r = 0.7): Mat => ({ c, r });
const metal = (c = 0xa7afb7, r = 0.35): Mat => ({ c, r, m: 0.9, p: P.metal });
const fabric = (c: number): Mat => ({ c, r: 0.92, p: P.fabric });
const plastic = (c: number, r = 0.4): Mat => ({ c, r });
const glow = (c: number): Mat => ({ c, b: 'glow' });
const glass = (c = 0xcfe8ff): Mat => ({ c, b: 'glass' });
const front = (m: Mat): Mat => ({ ...m, b: 'front' });
const hinged = (m: Mat): Mat => ({ ...m, b: 'door' });
const leaves = (c: number): Mat => ({ c, r: 0.85, p: P.leaves });
const WHITE = 0xf4f1ea, DARK = 0x2a2d33, BLACK = 0x18191c;

/** Small deterministic RNG so the same scene always looks the same. */
export function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const BOOKS = [0x8c3b32, 0x2f4a66, 0x4d6b4f, 0xc9a35a, 0x5b4a6b, 0x3f6f6a, 0xa8603d, 0x2f3a45, 0xd8cfbf, 0x7a5a3a, 0xe6e0d4, 0x9a3f3f];

export type Ctx = { b: Builder; W: number; H: number; D: number; S: number; f: Frame; kind: Kind; r: () => number };

// --------------------------------------------------------------------------------------------- wall things
/** Colours that change from room to room (set by env3d.ts before the furniture is built). */
export const ACCENT = { curtain: 0xe4dac9 };
function window_({ b, W, H, D, kind }: Ctx) {
  const t = Math.min(W, H) * 0.07;
  const frameM = paint(WHITE, 0.45);
  b.box(W * 0.98, H * 0.98, 0.02, { y: H / 2, z: -D + 0.01 }, glow(kind === 'room' ? 0xbfe4ff : 0xd8efff));
  b.box(W * 0.9, H * 0.25, 0.01, { y: H * 0.18, z: -D + 0.025 }, glow(0x9fd8a8));
  b.box(W, t, D, { y: H - t / 2, z: -D / 2 }, frameM, 0.01);
  b.box(W, t, D, { y: t / 2, z: -D / 2 }, frameM, 0.01);
  b.box(t, H, D, { x: -W / 2 + t / 2, y: H / 2, z: -D / 2 }, frameM, 0.01);
  b.box(t, H, D, { x: W / 2 - t / 2, y: H / 2, z: -D / 2 }, frameM, 0.01);
  b.box(t * 0.6, H, D * 0.7, { y: H / 2, z: -D * 0.5 }, frameM);
  b.box(W, t * 0.6, D * 0.7, { y: H * 0.55, z: -D * 0.5 }, frameM);
  b.box(W * 0.98, H * 0.98, 0.01, { y: H / 2, z: -D * 0.45 }, glass(0xdaf0ff));
  b.box(W * 1.12, t * 0.9, D + 0.12, { y: -t * 0.3, z: -D / 2 + 0.06 }, paint(WHITE, 0.4), 0.01);
  if (kind === 'room') {
    // curtains with folds
    const cm = fabric(ACCENT.curtain);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) b.cyl(t * 0.9, t * 1.1, H * 1.12, { x: s * (W / 2 + t * 0.6 + i * t * 1.2), y: H / 2 + H * 0.02, z: 0.06, sz: 0.6 }, cm, 10);
    }
    b.cyl(0.015, 0.015, W + t * 14, { y: H * 1.09, z: 0.07, rz: Math.PI / 2 }, metal(0x3a3a3c), 8);
    for (const s of [-1, 1]) b.sphere(0.03, { x: s * (W / 2 + t * 7), y: H * 1.09, z: 0.07 }, metal(0x3a3a3c), 10, 8);
  }
}

function picture({ b, W, H, D }: Ctx) {
  const t = Math.min(W, H) * 0.045;
  const fr = { c: 0x222224, r: 0.45 };
  b.box(W, t, D, { y: H - t / 2, z: -D / 2 }, fr, 0.004);
  b.box(W, t, D, { y: t / 2, z: -D / 2 }, fr, 0.004);
  b.box(t, H, D, { x: -W / 2 + t / 2, y: H / 2, z: -D / 2 }, fr, 0.004);
  b.box(t, H, D, { x: W / 2 - t / 2, y: H / 2, z: -D / 2 }, fr, 0.004);
  const iw = W - 2 * t, ih = H - 2 * t, z = -D * 0.6;
  b.box(iw, ih, 0.01, { y: H / 2, z }, paint(0xf7f5ef, 0.9));
  // the print inside a wide mat: sky, two soft hills and a pale sun
  const pw = iw * 0.68, ph = ih * 0.66, py = H / 2, pz = z + 0.006;
  b.box(pw, ph, 0.004, { y: py, z: pz }, paint(0xc9d6d6, 0.92));
  b.box(pw, ph * 0.42, 0.005, { y: py - ph * 0.29, z: pz + 0.002 }, paint(0x8fa392, 0.92));
  b.sphere(ph * 0.42, { x: -pw * 0.18, y: py - ph * 0.12, z: pz + 0.003, sz: 0.02, sx: 1.7 }, paint(0x6f8a77, 0.92), 20, 8);
  b.sphere(ph * 0.34, { x: pw * 0.24, y: py - ph * 0.16, z: pz + 0.004, sz: 0.02, sx: 1.6 }, paint(0x58705f, 0.92), 20, 8);
  b.cyl(ph * 0.09, ph * 0.09, 0.004, { x: pw * 0.22, y: py + ph * 0.24, z: pz + 0.004, rx: Math.PI / 2 }, paint(0xead9b8, 0.9), 20);
}

function clock({ b, W, H, D }: Ctx) {
  const R = Math.min(W, H) / 2;
  b.cyl(R, R, D, { y: R, z: -D / 2, rx: Math.PI / 2 }, plastic(0x1f1f21, 0.45), 40);
  b.cyl(R * 0.9, R * 0.9, D * 0.3, { y: R, z: -D * 0.05, rx: Math.PI / 2 }, paint(0xfbfaf6, 0.35), 40);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box(R * (i % 3 ? 0.025 : 0.045), R * (i % 3 ? 0.09 : 0.16), 0.01, { x: Math.sin(a) * R * 0.74, y: R + Math.cos(a) * R * 0.74, z: 0.11 * D, rz: -a }, paint(0x2a2a2c));
  }
  b.box(R * 0.045, R * 0.5, 0.012, { x: R * 0.12, y: R + R * 0.2, z: D * 0.16, rz: -0.6 }, paint(BLACK));
  b.box(R * 0.03, R * 0.72, 0.012, { x: -R * 0.2, y: R + R * 0.25, z: D * 0.2, rz: 0.9 }, paint(BLACK));
  b.box(R * 0.012, R * 0.75, 0.012, { x: R * 0.3, y: R - R * 0.05, z: D * 0.24, rz: 2.4 }, paint(0xc0533b));
  b.cyl(R * 0.05, R * 0.05, 0.02, { y: R, z: D * 0.22, rx: Math.PI / 2 }, paint(0x1f1f21), 12);
}

function whiteboard({ b, W, H, D }: Ctx) {
  const t = Math.min(W, H) * 0.035;
  const al = metal(0xc4ccd3, 0.3);
  b.box(W, H, D * 0.5, { y: H / 2, z: -D * 0.75 }, al);
  b.box(W - 2 * t, H - 2 * t, D * 0.5, { y: H / 2, z: -D * 0.45 }, { c: 0xfbfcfd, r: 0.12 });
  b.box(W * 0.7, t * 1.4, D * 2.2, { y: t * 0.2, z: -D * 0.2 }, al);
  const pens = [0x2e86de, 0xc0392b, 0x27ae60];
  pens.forEach((c, i) => b.cyl(t * 0.35, t * 0.35, W * 0.07, { x: -W * 0.2 + i * W * 0.09, y: t * 1.0, z: D * 0.3, rz: Math.PI / 2 }, plastic(c), 8));
  const ink = paint(0x2a5bd7, 0.5);
  const lines = [[0.12, 0.78, 0.45], [0.12, 0.62, 0.6], [0.12, 0.46, 0.38], [0.12, 0.3, 0.5]];
  for (const [x, y, w] of lines) b.box(W * (w as number), H * 0.025, 0.01, { x: -W / 2 + W * (x as number) + (W * (w as number)) / 2, y: H * (y as number), z: -D * 0.18 }, ink);
  b.torus(H * 0.16, H * 0.012, { x: W * 0.3, y: H * 0.55, z: -D * 0.18 }, paint(0xd64541), Math.PI * 2, 6, 32);
}

function door({ b, W, H, D }: Ctx) {
  const t = W * 0.08;
  const casing = paint(WHITE, 0.45);
  b.box(t, H, D * 1.4, { x: -W / 2 + t / 2, y: H / 2, z: -D * 0.3 }, casing, 0.01);
  b.box(t, H, D * 1.4, { x: W / 2 - t / 2, y: H / 2, z: -D * 0.3 }, casing, 0.01);
  b.box(W, t, D * 1.4, { y: H - t / 2, z: -D * 0.3 }, casing, 0.01);
  const dw = W - 2 * t, dh = H - t;
  b.box(dw, dh, D * 0.7, { y: dh / 2, z: -D * 0.5 }, wood(0xb7773f), 0.01);
  for (const y of [0.25, 0.62]) b.box(dw * 0.7, dh * 0.26, D * 0.2, { y: dh * y, z: -D * 0.1 }, wood(0xa4683a), 0.01);
  b.box(dw * 0.5, dh * 0.12, 0.01, { y: dh * 0.86, z: -D * 0.12 }, glass(0xbfe2ff));
  b.sphere(W * 0.04, { x: dw * 0.36, y: dh * 0.48, z: D * 0.05 }, metal(0xd4af37, 0.25), 12, 8);
}

// --------------------------------------------------------------------------------------------- living room
function sofa({ b, W, H, D, S, f }: Ctx, single = false) {
  const col = single ? 0xe5a93c : 0x3f74c9;
  const fb = fabric(col), fb2 = fabric(single ? 0xd3952c : 0x3563b3);
  const leg = H * 0.1, arm = Math.min(W * 0.14, 0.24), back = Math.min(D * 0.3, 0.3);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(0.025, 0.018, leg, { x: x * (W / 2 - arm / 2), z: -D / 2 + z * (D / 2 - 0.08) }, wood(0x4a2d18), 8);
  const cushionH = Math.min(0.16, S * 0.22);
  b.boxB(W - arm * 1.6, S - cushionH - leg, D - back * 0.5, { y: leg, z: -D / 2 + back * 0.25 }, fb2, 0.04);
  const n = single ? 1 : W > 1.6 ? 3 : 2;
  const cw = (W - arm * 2) / n;
  for (let i = 0; i < n; i++) b.boxB(cw - 0.01, cushionH, D - back - 0.02, { x: -W / 2 + arm + cw * (i + 0.5), y: S - cushionH, z: -D / 2 + back / 2 + 0.01 }, fb, 0.05);
  const bt = Math.max(S + 0.28, H * 1.12);
  b.boxB(W - arm * 0.8, bt - leg, back, { y: leg, z: -D + back / 2 }, fb2, 0.06);
  for (let i = 0; i < n; i++) b.box(cw - 0.03, (bt - S) * 0.95, back * 0.7, { x: -W / 2 + arm + cw * (i + 0.5), y: S + (bt - S) * 0.45, z: -D + back + 0.02, rx: -0.12 }, fb, 0.06);
  for (const s of [-1, 1]) b.boxB(arm, S + 0.08 - leg, D, { x: s * (W / 2 - arm / 2), y: leg, z: -D / 2 }, fb2, 0.07);
  if (!single && !f.human) {
    b.box(0.3, 0.3, 0.1, { x: -W / 2 + arm + 0.22, y: S + 0.13, z: -D + back + 0.1, rz: 0.25, rx: -0.2 }, fabric(0xffc93f), 0.04);
    b.box(0.28, 0.28, 0.1, { x: W / 2 - arm - 0.22, y: S + 0.12, z: -D + back + 0.1, rz: -0.2, rx: -0.2 }, fabric(0xe2553f), 0.04);
  }
}

function table({ b, W, H, D }: Ctx) {
  const top = Math.max(0.04, H * 0.08);
  const coffee = H < 0.52;
  const tm = wood(coffee ? 0x8b5a33 : 0xc79a62, 0.45);
  b.boxB(W, top, D, { y: H - top, z: -D / 2 }, tm, 0.015);
  if (coffee) b.boxB(W * 0.9, 0.025, D * 0.85, { y: H * 0.22, z: -D / 2 }, tm);
  const lr = Math.min(W, D) * 0.05;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(lr, lr * 0.75, H - top, { x: x * (W / 2 - lr * 2), z: -D / 2 + z * (D / 2 - lr * 2) }, tm, 10);
  b.boxB(W - lr * 6, top * 0.8, 0.03, { y: H - top * 1.8, z: -lr * 2 }, tm);
  b.boxB(W - lr * 6, top * 0.8, 0.03, { y: H - top * 1.8, z: -D + lr * 2 }, tm);
}

function lamp({ b, W, H, D }: Ctx) {
  const r = Math.min(W, D) / 2;
  b.cylB(r * 0.55, r * 0.6, 0.03, { z: -D / 2 }, metal(0x3d3d3d), 20);
  b.cylB(0.015, 0.015, H * 0.78, { y: 0.03, z: -D / 2 }, metal(0x3d3d3d), 8);
  b.lathe([[r * 0.95, 0], [r * 0.5, H * 0.24], [r * 0.48, H * 0.24]], { y: H * 0.74, z: -D / 2 }, { c: 0xfff1cf, r: 0.9, p: P.fabric }, 24);
  b.sphere(r * 0.25, { y: H * 0.8, z: -D / 2 }, glow(0xfff4c2), 12, 8);
  b.cyl(r * 0.9, r * 0.9, 0.005, { y: H * 0.745, z: -D / 2 }, glow(0xffeab0), 24);
}

function tv({ b, W, H, D }: Ctx) {
  const st = H * 0.38;
  const wm = wood(0x7a4b2a, 0.5);
  b.boxB(W, st - 0.06, D, { y: 0.06, z: -D / 2 }, wm, 0.02);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(0.02, 0.02, 0.06, { x: x * (W / 2 - 0.05), z: -D / 2 + z * (D / 2 - 0.05) }, metal(0x2b2b2b), 8);
  b.box(W * 0.46, st * 0.6, 0.02, { x: -W * 0.24, y: st * 0.55, z: 0.005 }, wood(0x8d5a33, 0.5), 0.01);
  b.box(W * 0.46, st * 0.6, 0.02, { x: W * 0.24, y: st * 0.55, z: 0.005 }, wood(0x8d5a33, 0.5), 0.01);
  const tw = W * 0.9, th = H - st, td = D * 0.85;
  b.boxB(tw, th, td, { y: st, z: -D / 2 }, plastic(0x2c2f36, 0.35), 0.05);
  const sw = tw * 0.82, sh = th * 0.74, sz = -D / 2 + td / 2 + 0.002;
  b.box(sw, sh, 0.01, { y: st + th / 2, z: sz }, glow(0x2a63b8));
  b.box(sw, sh * 0.35, 0.012, { y: st + th / 2 - sh * 0.32, z: sz + 0.002 }, glow(0x52b34a));
  b.cyl(sh * 0.12, sh * 0.12, 0.012, { x: sw * 0.25, y: st + th / 2 + sh * 0.18, z: sz + 0.004, rx: Math.PI / 2 }, glow(0xffd84a), 16);
  b.box(sw * 0.18, sh * 0.2, 0.012, { x: -sw * 0.18, y: st + th / 2 - sh * 0.05, z: sz + 0.004 }, glow(0xff6b6b));
}

function plant({ b, W, H, D, r }: Ctx) {
  const R = Math.min(W, D) * 0.36, ph = H * 0.38;
  b.lathe([[R * 0.7, 0], [R, ph * 0.9], [R * 1.08, ph * 0.92], [R * 1.08, ph], [R * 0.95, ph]], { z: -D / 2 }, { c: 0xb8846a, r: 0.85 }, 24);
  b.cyl(R * 0.95, R * 0.95, 0.01, { y: ph * 0.94, z: -D / 2 }, { c: 0x4a3222, r: 1, p: P.soil }, 16);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5;
    const tilt = 0.35 + r() * 0.5;
    const len = (H - ph) * (0.55 + r() * 0.35);
    b.sphere(len * 0.5, { x: Math.cos(a) * len * 0.3 * tilt, y: ph + len * 0.5, z: -D / 2 + Math.sin(a) * len * 0.3 * tilt, ry: -a, rz: Math.cos(a) * tilt, rx: Math.sin(a) * tilt, sx: 0.28, sz: 0.08 }, leaves(i % 2 ? 0x3f9d4a : 0x2f8a3c), 10, 8);
  }
}

function box_({ b, W, H, D, f }: Ctx) {
  const k = { c: 0xc89a62, r: 0.9 }, t = Math.min(W, D) * 0.05;
  b.boxB(W, t, D, { z: -D / 2 }, k);
  b.boxB(t, H, D, { x: -W / 2 + t / 2, z: -D / 2 }, k);
  b.boxB(t, H, D, { x: W / 2 - t / 2, z: -D / 2 }, k);
  b.boxB(W, H, t, { z: -D + t / 2 }, k);
  b.frontKey = f.id;
  b.boxB(W, H, t, { z: -t / 2 }, front(k));
  b.boxB(W * 0.18, H * 0.9, 0.004, { y: H * 0.05, z: 0.003 }, front({ c: 0xdcc59a, r: 0.5 }));
  // open flaps
  b.box(W, 0.008, D * 0.45, { y: H + Math.sin(0.5) * D * 0.2, z: 0 + Math.cos(0.5) * D * 0.2 - 0.02, rx: 0.5 }, k);
  b.box(W, 0.008, D * 0.45, { y: H + Math.sin(0.5) * D * 0.2, z: -D - Math.cos(0.5) * D * 0.2 + 0.02, rx: -0.5 }, k);
  b.box(W * 0.45, 0.008, D, { x: -W / 2 - Math.cos(0.7) * W * 0.2, y: H + Math.sin(0.7) * W * 0.2, z: -D / 2, rz: -0.7 }, k);
  b.box(W * 0.45, 0.008, D, { x: W / 2 + Math.cos(0.7) * W * 0.2, y: H + Math.sin(0.7) * W * 0.2, z: -D / 2, rz: 0.7 }, k);
}

function bookshelf({ b, W, H, D, f, r }: Ctx) {
  const t = Math.min(0.035, W * 0.04);
  const wm = wood(0x9a6438, 0.55);
  b.boxB(t, H, D, { x: -W / 2 + t / 2, z: -D / 2 }, wm);
  b.boxB(t, H, D, { x: W / 2 - t / 2, z: -D / 2 }, wm);
  b.boxB(W, t, D, { y: H - t, z: -D / 2 }, wm);
  b.boxB(W, 0.01, D, { z: -D + 0.005 }, wood(0x7d4f2c));
  b.boxB(W, H, 0.01, { z: -D + 0.005 }, wood(0x7d4f2c, 0.7));
  const shelves = f.shelves.map((y) => y - f.y0);
  shelves.forEach((y, i) => {
    b.boxB(W - 2 * t, t, D - 0.01, { y: y - t, z: -D / 2 }, wm);
    const next = (shelves[i + 1] ?? H - t) - t;
    const room = next - y;
    // books fill one side of every shelf, so there is space left to put things
    const left = i % 2 === 0;
    let x = left ? -W / 2 + t : W / 2 - t;
    const end = left ? -W / 2 + W * 0.45 : W / 2 - W * 0.45;
    while (left ? x < end : x > end) {
      const bw = 0.03 + r() * 0.035, bh = room * (0.6 + r() * 0.3);
      const c = BOOKS[Math.floor(r() * BOOKS.length)] as number;
      b.boxB(bw, bh, D * 0.75, { x: x + (left ? bw / 2 : -bw / 2), y, z: -D / 2 + 0.02 }, { c, r: 0.7 });
      x += left ? bw + 0.004 : -bw - 0.004;
    }
  });
}

function chest(ctx: Ctx) {
  drawerChest(ctx, { body: 0xb0773f, front: 0xc8894a, top: 0x9a6235, legs: true });
}

// --------------------------------------------------------------------------------------------- kitchen
function cupboard({ b, W, H, D, f, r }: Ctx) {
  const wm = wood(0xd9b98c, 0.5), t = 0.025;
  const wallHung = f.mount === 'wall';
  b.boxB(t, H, D, { x: -W / 2 + t / 2, z: -D / 2 }, wm);
  b.boxB(t, H, D, { x: W / 2 - t / 2, z: -D / 2 }, wm);
  b.boxB(W, t, D, { y: H - t, z: -D / 2 }, wm);
  b.boxB(W, t, D, { z: -D / 2 }, wm);
  b.boxB(W, H, 0.01, { z: -D + 0.005 }, paint(0xf2ead8));
  const sh = f.shelves.map((y) => y - f.y0);
  sh.forEach((y, i) => {
    if (i > 0) b.boxB(W - 2 * t, t * 0.7, D - 0.02, { y: y - t * 0.7, z: -D / 2 }, wm);
    // a few dishes / jars to one side
    const n = 3;
    for (let k = 0; k < n; k++) {
      const x = W / 2 - t - 0.06 - k * 0.11;
      if (r() < 0.5) b.cylB(0.04, 0.04, 0.1, { x, y: y + 0.002, z: -D * 0.6 }, { c: [0x7fb3d5, 0xf5cba7, 0xa9dfbf][k] as number, r: 0.2 }, 12);
      else b.cylB(0.045, 0.035, 0.06, { x, y: y + 0.002, z: -D * 0.6 }, paint(WHITE, 0.25), 14);
    }
  });
  if (!wallHung) for (const x of [-1, 1]) b.cylB(0.02, 0.02, 0.06, { x: x * (W / 2 - 0.05), y: -0.06, z: -0.05 }, metal(0x555555), 6);
  // two doors on hinges at the outer edges: they swing open when something goes in (or on a tap)
  const dw = W / 2 - 0.006;
  for (const s of [-1, 1]) {
    const cx = (s * W) / 4;
    b.door(f.id, [s * (W / 2 - 0.003), 0, 0], 'y', s * 1.75);
    const fr = hinged(wood(0xe2c79e, 0.45));
    b.box(dw, 0.05, 0.022, { x: cx, y: H - 0.03, z: -0.011 }, fr, 0.004);
    b.box(dw, 0.05, 0.022, { x: cx, y: 0.03, z: -0.011 }, fr, 0.004);
    b.box(0.05, H, 0.022, { x: cx - dw / 2 + 0.025, y: H / 2, z: -0.011 }, fr, 0.004);
    b.box(0.05, H, 0.022, { x: cx + dw / 2 - 0.025, y: H / 2, z: -0.011 }, fr, 0.004);
    b.box(dw - 0.1, H - 0.1, 0.006, { x: cx, y: H / 2, z: -0.011 }, hinged({ c: 0xd6ecf5, r: 0.08, m: 0.1 }));
    b.box(0.015, Math.min(0.12, H * 0.25), 0.02, { x: cx - s * (dw / 2 - 0.05), y: wallHung ? H * 0.2 : H * 0.55, z: 0.012 }, hinged(metal(0x8d8d8d)), 0.004);
  }
}

function fridge({ b, W, H, D, f }: Ctx) {
  const shell = { c: 0xeef2f5, r: 0.22 }, t = 0.04;
  b.boxB(t, H - 0.04, D, { x: -W / 2 + t / 2, y: 0.04, z: -D / 2 }, shell, 0.015);
  b.boxB(t, H - 0.04, D, { x: W / 2 - t / 2, y: 0.04, z: -D / 2 }, shell, 0.015);
  b.boxB(W, t, D, { y: H - t, z: -D / 2 }, shell, 0.015);
  b.boxB(W, t, D, { y: 0.04, z: -D / 2 }, shell);
  b.boxB(W, H - 0.04, t, { y: 0.04, z: -D + t / 2 }, shell);
  b.boxB(W - 2 * t, H * 0.85, 0.01, { y: H * 0.07, z: -D + t + 0.006 }, glow(0xe8f6ff));
  const sh = f.shelves.map((y) => y - f.y0);
  for (const y of sh.slice(1)) b.boxB(W - 2 * t, 0.012, D - t, { y: y - 0.012, z: -D / 2 }, glass(0xe0f2ff));
  b.boxB(W - 2 * t, 0.02, D - t, { y: H * 0.7, z: -D / 2 }, shell);
  for (const x of [-1, 1]) b.boxB(0.05, 0.04, 0.05, { x: x * (W / 2 - 0.06), z: -0.06 }, paint(DARK));
  // freezer and main door, hinged on the right: they swing towards you when something goes in (or on a tap)
  const fz = 0.02, liner = { c: 0xf7f9fb, r: 0.3 };
  const doorBins = (y0: number, h: number) => {
    b.box(W - 0.1, h - 0.06, 0.012, { y: y0 + h / 2, z: fz - 0.056 }, hinged(liner));
    for (let k = 1; k <= Math.max(1, Math.floor(h / 0.38)); k++) {
      const y = y0 + (h * k) / (Math.floor(h / 0.38) + 1);
      b.boxB(W - 0.14, 0.012, 0.09, { y: y - 0.05, z: fz - 0.1 }, hinged(liner));
      b.box(W - 0.14, 0.07, 0.01, { y: y - 0.015, z: fz - 0.145 }, hinged({ c: 0xdff1ff, r: 0.1 }));
    }
  };
  b.door(f.id, [W / 2, 0, fz], 'y', 1.85);
  b.box(W, H * 0.29, 0.05, { y: H * 0.85, z: fz - 0.025 }, hinged(shell), 0.02);
  b.box(0.03, H * 0.12, 0.04, { x: -W / 2 + 0.08, y: H * 0.8, z: fz + 0.025 }, hinged(metal(0xb9c0c7, 0.25)), 0.01);
  doorBins(H * 0.71, H * 0.28);
  b.door(f.id, [W / 2, 0, fz], 'y', 1.85);
  b.box(W, H * 0.66, 0.05, { y: H * 0.37, z: fz - 0.025 }, hinged(shell), 0.02);
  b.box(0.03, H * 0.22, 0.04, { x: -W / 2 + 0.08, y: H * 0.55, z: fz + 0.025 }, hinged(metal(0xb9c0c7, 0.25)), 0.01);
  doorBins(H * 0.05, H * 0.64);
  const mags = [0xff6b6b, 0xffd23f, 0x2fd27a, 0x2f7df0];
  mags.forEach((c, i) => b.cyl(0.035, 0.035, 0.01, { x: W * (0.05 + (i % 2) * 0.2), y: H * (0.6 - Math.floor(i / 2) * 0.09), z: fz + 0.005, rx: Math.PI / 2 }, hinged(plastic(c)), 12));
}

function counter({ b, W, H, D }: Ctx, kindOf: 'counter' | 'oven' | 'sink', f: Frame) {
  const body = kindOf === 'oven' ? { c: 0xe9ecef, r: 0.25 } : paint(0x96a893, 0.5);
  const plinth = 0.08, topT = 0.04;
  b.boxB(W - 0.02, plinth, D - 0.06, { z: -D / 2 - 0.03 }, paint(DARK));
  b.boxB(W, H - plinth - topT, D, { y: plinth, z: -D / 2 }, body);
  const stone = { c: 0xe5e1d8, r: 0.3 };
  if (kindOf === 'sink') {
    const bw = W * 0.55, bd = D * 0.6, bz = -D / 2 + 0.02, basin = H - f.shelves[0]! + f.y0;
    b.boxB((W - bw) / 2, topT, D + 0.02, { x: -W / 2 + (W - bw) / 4, y: H - topT, z: -D / 2 + 0.01 }, stone);
    b.boxB((W - bw) / 2, topT, D + 0.02, { x: W / 2 - (W - bw) / 4, y: H - topT, z: -D / 2 + 0.01 }, stone);
    b.boxB(bw, topT, (D - bd) / 2 + 0.01, { y: H - topT, z: 0.01 - (D - bd) / 4 }, stone);
    b.boxB(bw, topT, (D - bd) / 2, { y: H - topT, z: -D + (D - bd) / 4 }, stone);
    const st = metal(0xc9d0d6, 0.25);
    b.boxB(bw, 0.01, bd, { y: H - basin, z: bz }, st);
    b.boxB(0.01, basin, bd, { x: -bw / 2, y: H - basin, z: bz }, st);
    b.boxB(0.01, basin, bd, { x: bw / 2, y: H - basin, z: bz }, st);
    b.boxB(bw, basin, 0.01, { y: H - basin, z: bz - bd / 2 }, st);
    b.boxB(bw, basin, 0.01, { y: H - basin, z: bz + bd / 2 }, st);
    b.cylB(0.02, 0.025, 0.25, { y: H, z: -D + 0.06 }, metal(0xd0d5da, 0.2), 10);
    b.torus(0.1, 0.018, { y: H + 0.25, z: -D + 0.16, ry: Math.PI / 2 }, metal(0xd0d5da, 0.2), Math.PI, 6, 14);
  } else {
    b.boxB(W + 0.02, topT, D + 0.03, { y: H - topT, z: -D / 2 + 0.015 }, stone, 0.008);
  }
  if (kindOf === 'oven') {
    b.box(W * 0.86, (H - plinth) * 0.5, 0.02, { y: plinth + (H - plinth) * 0.32, z: 0.01 }, { c: 0x22262b, r: 0.1, m: 0.3 }, 0.01);
    b.box(W * 0.6, (H - plinth) * 0.28, 0.005, { y: plinth + (H - plinth) * 0.32, z: 0.022 }, glow(0x6b2c10));
    b.cyl(0.012, 0.012, W * 0.7, { y: plinth + (H - plinth) * 0.62, z: 0.05, rz: Math.PI / 2 }, metal(0xb9c0c7, 0.25), 8);
    for (let i = 0; i < 4; i++) b.cyl(0.025, 0.025, 0.03, { x: -W * 0.3 + i * W * 0.2, y: H - topT - 0.07, z: 0.015, rx: Math.PI / 2 }, plastic(DARK), 12);
    for (const [x, z] of [[-0.22, -0.3], [0.22, -0.3], [-0.22, -0.7], [0.22, -0.7]]) {
      b.cyl(W * 0.13, W * 0.13, 0.012, { x: x * W, y: H + 0.004, z: z * D }, plastic(0x1f2226, 0.4), 20);
      b.torus(W * 0.09, 0.008, { x: x * W, y: H + 0.014, z: z * D, rx: Math.PI / 2 }, metal(0x3a3a3a, 0.5), Math.PI * 2, 6, 18);
    }
  } else {
    const n = Math.max(1, Math.round(W / 0.5));
    const dw = W / n;
    for (let i = 0; i < n; i++) {
      b.box(dw - 0.015, H - plinth - topT - 0.03, 0.02, { x: -W / 2 + dw * (i + 0.5), y: plinth + (H - plinth - topT) / 2, z: 0.01 }, paint(0xa3b5a0, 0.42), 0.008);
      b.box(0.1, 0.015, 0.02, { x: -W / 2 + dw * (i + 0.5), y: H - topT - 0.08, z: 0.03 }, metal(0xb9c0c7, 0.25));
    }
  }
}

function chair({ b, W, H, D, S, f }: Ctx) {
  const tchair = /teacher/i.test(f.id) || f.id === 'tchair';
  const sm = tchair ? fabric(0x2f4f7f) : wood(0xb07a45, 0.5);
  const lm = tchair ? metal(0x4b5560) : wood(0x9a6438, 0.5);
  const seatT = 0.05, lr = 0.022;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(lr, lr, S - seatT, { x: x * (W * 0.38), z: -D / 2 + z * (D * 0.38) }, lm, 8);
  b.boxB(W * 0.86, seatT, D * 0.9, { y: S - seatT, z: -D / 2 }, sm, 0.02);
  const bt = S + Math.max(0.3, H * 0.45);
  for (const x of [-1, 1]) b.cylB(lr, lr, bt - S, { x: x * W * 0.38, y: S, z: -D / 2 - D * 0.38 }, lm, 8);
  b.box(W * 0.8, (bt - S) * 0.45, 0.04, { y: bt - (bt - S) * 0.25, z: -D / 2 - D * 0.4 }, sm, 0.015);
  b.box(W * 0.76, 0.03, 0.03, { y: S + (bt - S) * 0.3, z: -D / 2 - D * 0.4 }, sm);
}

function desk({ b, W, H, D, f }: Ctx) {
  const teacher = /t/.test(f.id[0] ?? '') && f.id.startsWith('t');
  const top = 0.04;
  b.boxB(W, top, D, { y: H - top, z: -D / 2 }, wood(teacher ? 0x8b5a33 : 0xd9b27c, 0.45), 0.012);
  const lm = metal(teacher ? 0x3c3c3c : 0x5d7fa3, 0.4);
  if (teacher) {
    b.boxB(W * 0.36, H - top, D * 0.95, { x: W * 0.3, z: -D / 2 }, wood(0x7d4f2c, 0.5));
    for (let i = 0; i < 3; i++) {
      b.box(W * 0.33, (H - top) * 0.3, 0.015, { x: W * 0.3, y: (H - top) * (0.18 + i * 0.32), z: 0.008 }, wood(0x9a6235, 0.45), 0.006);
      b.box(0.06, 0.012, 0.02, { x: W * 0.3, y: (H - top) * (0.25 + i * 0.32), z: 0.02 }, metal(0xc0c0c0));
    }
    for (const z of [-1, 1]) b.cylB(0.02, 0.02, H - top, { x: -W / 2 + 0.05, z: -D / 2 + z * (D / 2 - 0.05) }, lm, 8);
    b.boxB(W * 0.6, (H - top) * 0.45, 0.015, { x: -W * 0.15, y: (H - top) * 0.5, z: -D + 0.03 }, wood(0x7d4f2c, 0.5));
  } else {
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylB(0.018, 0.018, H - top, { x: x * (W / 2 - 0.04), z: -D / 2 + z * (D / 2 - 0.04) }, lm, 8);
    b.boxB(W - 0.1, 0.1, D * 0.75, { y: H - top - 0.12, z: -D / 2 - D * 0.08 }, metal(0x5d7fa3, 0.5));
    b.box(W * 0.3, 0.02, D * 0.35, { x: -W * 0.2, y: H + 0.01, z: -D * 0.45, ry: 0.2 }, { c: 0xfffdf5, r: 0.9 });
  }
}

function bin({ b, W, H, D, f, kind }: Ctx) {
  const R = Math.min(W, D) * 0.42;
  const outdoor = kind !== 'room';
  const body: Mat = outdoor ? { c: 0x2f7d4a, r: 0.45, m: 0.3 } : kind === 'room' && f.box.y > 0.8 && /bin/.test(f.id) ? plastic(0x3e7bd6, 0.4) : metal(0xb9c0c7, 0.3);
  const sh = (f.shelves[0] ?? H * 0.3) - f.y0;
  b.cylB(R * 0.92, R * 0.92, 0.02, { z: -D / 2 }, body, 20);
  b.lathe([[R * 0.85, sh * 0.2], [R * 0.75, sh], [R * 0.4, sh + 0.04], [0.001, sh + 0.05]], { z: -D / 2 }, { c: 0x8a8070, r: 0.9 }, 12);
  for (let i = 0; i < 4; i++) b.blob(R * 0.22, { x: (i - 1.5) * R * 0.35, y: sh + R * 0.1, z: -D / 2 + (i % 2 ? 0.2 : -0.2) * R }, paint(i % 2 ? 0xf6f1e3 : 0xe8d9b5, 0.9), 0);
  b.frontKey = f.id;
  b.lathe([[R * 0.85, 0], [R, H * 0.96], [R * 1.05, H], [R * 0.98, H], [R * 0.94, H * 0.96], [R * 0.8, 0.02]], { z: -D / 2 }, front(body), 28);
  if (outdoor) for (let i = 0; i < 6; i++) b.box(R * 0.12, H * 0.7, 0.01, { x: Math.cos(i) * R * 0.98, y: H * 0.5, z: -D / 2 + Math.sin(i) * R * 0.98, ry: -i + Math.PI / 2 }, front(paint(0x24633a, 0.5)));
  if (!outdoor && body.m) b.box(R * 0.4, 0.02, R * 0.3, { y: 0.03, z: -D / 2 + R * 1.05 }, metal(0x777777));
}

// --------------------------------------------------------------------------------------------- street
interface BStyle { wall: number; trim: number; awning?: [number, number]; sign: number; emblem: 'coin' | 'bread' | 'cart' | 'letter' | 'star' | 'book' | 'cup' | 'bell' | 'none'; brick?: boolean; columns?: boolean }
const STYLES: Record<string, BStyle> = {
  bank: { wall: 0xe3dccb, trim: 0xb8ad94, sign: 0x2c5f8a, emblem: 'coin', columns: true },
  bakery: { wall: 0xf4c2b5, trim: 0xffffff, awning: [0xd64541, 0xffffff], sign: 0x8b4a2b, emblem: 'bread' },
  supermarket: { wall: 0xf1f3f1, trim: 0x2f9e55, awning: [0x2f9e55, 0xffffff], sign: 0x2f9e55, emblem: 'cart' },
  post: { wall: 0xe8604c, trim: 0xf6c343, sign: 0xf6c343, emblem: 'letter' },
  hotel: { wall: 0x6b8fd6, trim: 0xe9eef8, sign: 0x26355e, emblem: 'star' },
  library: { wall: 0xb5523b, trim: 0xefe4cf, sign: 0x5a2c1d, emblem: 'book', brick: true, columns: true },
  cafe: { wall: 0xf3e3c3, trim: 0x2f8f6f, awning: [0x2f8f6f, 0xf3e3c3], sign: 0x2f8f6f, emblem: 'cup' },
  school: { wall: 0xf2c14e, trim: 0xffffff, sign: 0xc0392b, emblem: 'bell', brick: false },
};
function styleFor(word: string): BStyle {
  const w = word.toLowerCase();
  for (const [k, v] of Object.entries(STYLES)) if (w.includes(k)) return v;
  if (/coffee|caf/.test(w)) return STYLES.cafe as BStyle;
  return { wall: 0xd8d2c4, trim: 0xffffff, sign: 0x555555, emblem: 'none' };
}

function building({ b, W, H, D, f }: Ctx, word: string) {
  const st = styleFor(word);
  const wallM: Mat = { c: st.wall, r: 0.85, p: st.brick ? P.brick : P.plain };
  const trimM = paint(st.trim, 0.6);
  const t = 0.25;
  // shell: back, sides, floors and roof (the facade is the fading front)
  b.boxB(W, H, t, { z: -D + t / 2 }, wallM);
  b.boxB(t, H, D, { x: -W / 2 + t / 2, z: -D / 2 }, wallM);
  b.boxB(t, H, D, { x: W / 2 - t / 2, z: -D / 2 }, wallM);
  b.boxB(W + 0.3, 0.3, D + 0.3, { y: H - 0.3, z: -D / 2 }, trimM, 0.04);
  roof(b, W, H, D, st);
  const floors = f.shelves.map((y) => y - f.y0);
  const fh = H / Math.max(1, floors.length);
  for (const y of floors) b.boxB(W - 2 * t, 0.08, D - t, { y: y - 0.08, z: -D / 2 - t / 2 }, wood(0xb98b5e, 0.6));
  b.boxB(W - 2 * t, H - 0.3, 0.05, { y: 0, z: -D + t + 0.03 }, paint(0xfff2d6, 0.9));
  // facade with window openings
  b.frontKey = f.id;
  const fm = front(wallM), tm = front(trimM);
  const ft = 0.18;
  floors.forEach((y0, i) => {
    const ground = i === 0;
    const h = fh;
    const cols = Math.max(2, Math.round(W / 1.6));
    const cw = W / cols;
    const winW = cw * (ground ? 0.72 : 0.55), winH = h * (ground ? 0.58 : 0.5);
    const sill = y0 + (ground ? h * 0.12 : h * 0.28);
    // horizontal bands
    b.boxB(W, sill - y0, ft, { y: y0, z: -ft / 2 }, fm);
    b.boxB(W, y0 + h - (sill + winH), ft, { y: sill + winH, z: -ft / 2 }, fm);
    for (let c = 0; c <= cols; c++) {
      const pw = c === 0 || c === cols ? (cw - winW) / 2 : cw - winW;
      const x = -W / 2 + c * cw - (c === 0 ? -pw / 2 : c === cols ? pw / 2 : 0);
      b.boxB(pw, winH, ft, { x, y: sill, z: -ft / 2 }, fm);
    }
    for (let c = 0; c < cols; c++) {
      const x = -W / 2 + cw * (c + 0.5);
      b.box(winW, winH, 0.04, { x, y: sill + winH / 2, z: -ft / 2 }, glass(ground ? 0xd5ecff : 0xbfdcf5));
      b.box(winW + 0.12, 0.1, 0.25, { x, y: sill - 0.03, z: 0.02 }, tm);
      if (!ground) b.box(0.06, winH, 0.06, { x, y: sill + winH / 2, z: -0.02 }, tm);
    }
    if (ground) {
      const dx = -W / 2 + cw * (Math.floor(cols / 2) + 0.5);
      b.box(winW * 0.45, winH * 1.05, 0.05, { x: dx, y: sill + winH * 0.5 - h * 0.02, z: 0.0 }, front(wood(0x5a3a22, 0.5)));
      b.sphere(0.07, { x: dx + winW * 0.15, y: sill + winH * 0.45, z: 0.05 }, front(metal(0xd4af37, 0.3)), 8, 6);
    }
  });
  // cornice and sign (above the ground floor)
  const g = floors[0] ?? 0;
  const signY = g + fh * 0.84;
  b.box(W * 0.78, fh * 0.2, 0.12, { y: signY, z: 0.08 }, front(paint(st.sign, 0.5)), 0.03);
  emblem(b, st.emblem, 0, signY, 0.16, fh * 0.14);
  if (st.awning) {
    const n = Math.max(6, Math.round(W / 0.5));
    const aw = W * 0.9 / n;
    for (let i = 0; i < n; i++) b.box(aw, 0.04, 1.1, { x: -W * 0.45 + aw * (i + 0.5), y: g + fh * 0.7, z: 0.5, rx: 0.42 }, front(fabric(i % 2 ? st.awning[1] : st.awning[0])));
  }
  if (st.columns) for (const x of [-0.42, -0.14, 0.14, 0.42]) b.cylB(0.16, 0.18, fh * 0.75, { x: x * W, y: g, z: 0.25 }, tm, 14);
  if (st.emblem === 'letter') {
    b.boxB(0.5, 0.9, 0.45, { x: W * 0.38, z: 0.6 }, paint(0xd63a2a, 0.4), 0.08);
    b.box(0.3, 0.05, 0.05, { x: W * 0.38, y: 0.7, z: 0.84 }, paint(BLACK));
  }
  if (st.emblem === 'bell' && floors.length) {
    b.cyl(0.4, 0.4, 0.1, { y: H - 0.6, z: 0.1, rx: Math.PI / 2 }, front(paint(WHITE, 0.3)), 20);
    b.box(0.04, 0.3, 0.02, { y: H - 0.5, z: 0.17 }, front(paint(BLACK)));
    b.cylB(0.04, 0.04, 2.2, { x: -W / 2 + 0.3, y: H, z: -0.3 }, metal(0xcccccc), 8);
    b.box(0.9, 0.55, 0.02, { x: -W / 2 + 0.78, y: H + 1.85, z: -0.3 }, fabric(0x2f7df0));
  }
}

/**
 * A flat city roof as the high camera sees it (the front row is seen from above): a low parapet in the trim colour
 * with a coping, a grey membrane with a drain, and the usual roof furniture — an air-conditioning unit with its fan
 * grille, a skylight and a vent pipe — instead of a bare slab.
 */
function roof(b: Builder, W: number, H: number, D: number, st: BStyle) {
  const pt = 0.14, ph = 0.32, z0 = -D / 2;
  const deck: Mat = { c: 0x8e939a, r: 0.93, p: P.asphalt };
  const cap = paint(st.trim === 0xffffff ? 0xe9e6df : st.trim, 0.5);
  b.boxB(W + 0.1, 0.05, D + 0.1, { y: H, z: z0 }, deck);
  // parapet + coping
  for (const s of [-1, 1]) {
    b.boxB(W + 0.3, ph, pt, { y: H, z: z0 + s * (D / 2 + 0.15 - pt / 2) }, cap);
    b.boxB(pt, ph, D + 0.3, { x: s * (W / 2 + 0.15 - pt / 2), y: H, z: z0 }, cap);
  }
  b.boxB(W + 0.36, 0.05, pt + 0.06, { y: H + ph, z: 0.15 - pt / 2 }, paint(0xf2f0ea, 0.45));
  // drain and a seam line on the membrane
  b.cylB(0.07, 0.07, 0.012, { x: -W * 0.38, y: H + 0.05, z: z0 + D * 0.3 }, paint(0x3a3d42, 0.6), 10);
  b.box(W * 0.9, 0.006, 0.03, { y: H + 0.053, z: z0 }, { c: 0x7c8087, r: 0.9 });
  // air-conditioning unit: casing, fan grille, fan hub, two pipes into the roof
  const ax = W * 0.22, az = z0 - D * 0.12, aw = Math.min(1.0, W * 0.24), ad = Math.min(0.8, D * 0.26);
  b.boxB(aw, 0.5, ad, { x: ax, y: H + 0.05, z: az }, metal(0xd4d8dc, 0.45), 0.03);
  b.cyl(ad * 0.36, ad * 0.36, 0.02, { x: ax, y: H + 0.56, z: az }, paint(0x30343a, 0.7), 16);
  b.torus(ad * 0.36, 0.015, { x: ax, y: H + 0.57, z: az, rx: Math.PI / 2 }, metal(0xb8bec4, 0.4), Math.PI * 2, 6, 20);
  for (let i = 0; i < 3; i++) b.box(ad * 0.7, 0.01, 0.012, { x: ax, y: H + 0.575, z: az, ry: (i * Math.PI) / 3 }, metal(0xb8bec4, 0.4));
  b.cyl(0.05, 0.05, 0.03, { x: ax, y: H + 0.58, z: az }, metal(0x8a9096, 0.4), 10);
  b.rod([ax - aw / 2, H + 0.12, az + ad * 0.2], [ax - aw / 2 - 0.25, H + 0.12, az + ad * 0.2], 0.025, metal(0x9aa1a8, 0.4));
  // skylight: a raised frame with a pitched glass top
  const sx = -W * 0.18, sz = z0 + D * 0.08, sw = Math.min(1.2, W * 0.26), sd = Math.min(0.9, D * 0.3);
  b.boxB(sw, 0.16, sd, { x: sx, y: H + 0.05, z: sz }, cap, 0.02);
  b.box(sw * 0.92, 0.03, sd * 0.92, { x: sx, y: H + 0.25, z: sz, rx: -0.12 }, glass(0xbfe0f5));
  // vent pipe with a rain cap
  b.cylB(0.06, 0.06, 0.45, { x: W * 0.38, y: H + 0.05, z: z0 + D * 0.25 }, metal(0xaab0b6, 0.35), 10);
  b.cyl(0.1, 0.1, 0.03, { x: W * 0.38, y: H + 0.53, z: z0 + D * 0.25 }, metal(0xaab0b6, 0.35), 10);
}

function emblem(b: Builder, e: BStyle['emblem'], x: number, y: number, z: number, s: number) {
  const m = (c: number): Mat => front({ c, r: 0.4 });
  switch (e) {
    case 'coin': b.cyl(s * 0.45, s * 0.45, 0.06, { x, y, z, rx: Math.PI / 2 }, front({ c: 0xf4c542, r: 0.3, m: 0.8 }), 20); break;
    case 'bread': b.sphere(s * 0.5, { x, y, z, sx: 1.6, sy: 0.7, sz: 0.25 }, m(0xc98a3d), 14, 8); break;
    case 'cart': b.box(s * 0.8, s * 0.5, 0.05, { x, y: y + s * 0.05, z }, m(0xffffff)); b.cyl(s * 0.1, s * 0.1, 0.05, { x: x - s * 0.25, y: y - s * 0.3, z, rx: Math.PI / 2 }, m(0xffffff), 10); b.cyl(s * 0.1, s * 0.1, 0.05, { x: x + s * 0.25, y: y - s * 0.3, z, rx: Math.PI / 2 }, m(0xffffff), 10); break;
    case 'letter': b.box(s * 0.9, s * 0.6, 0.05, { x, y, z }, m(0xffffff)); b.box(s * 0.65, 0.04, 0.06, { x: x - s * 0.18, y: y + s * 0.1, z, rz: -0.55 }, m(0xd64541)); b.box(s * 0.65, 0.04, 0.06, { x: x + s * 0.18, y: y + s * 0.1, z, rz: 0.55 }, m(0xd64541)); break;
    case 'star': for (let i = 0; i < 5; i++) b.cyl(s * 0.12, s * 0.12, 0.05, { x: x + (i - 2) * s * 0.35, y, z, rx: Math.PI / 2 }, m(0xf4c542), 5); break;
    case 'book': b.box(s * 0.45, s * 0.6, 0.05, { x: x - s * 0.24, y, z, ry: 0.3 }, m(0xffffff)); b.box(s * 0.45, s * 0.6, 0.05, { x: x + s * 0.24, y, z, ry: -0.3 }, m(0xffffff)); break;
    case 'cup': b.cylB(s * 0.3, s * 0.24, s * 0.55, { x, y: y - s * 0.3, z }, m(0xffffff), 14); b.torus(s * 0.14, s * 0.04, { x: x + s * 0.33, y: y - s * 0.05, z }, m(0xffffff), Math.PI * 2, 6, 12); break;
    case 'bell': b.sphere(s * 0.35, { x, y, z, sz: 0.3 }, m(0xf4c542), 12, 8); break;
    default: break;
  }
}

function busstop({ b, W, H, D, f }: Ctx) {
  const sh = f.human ? 0.4 : H * 0.3; // underside of its bench: people really sit on it in people mode
  const pm = metal(0x3b4b5c, 0.4);
  for (const x of [-1, 1]) for (const z of [0, 1]) b.cylB(0.06, 0.06, H * 0.9, { x: x * (W / 2 - 0.15), z: -0.15 - z * (D - 0.3) }, pm, 8);
  b.boxB(W, 0.1, D + 0.2, { y: H * 0.9, z: -D / 2 }, paint(0x2c3e50, 0.5), 0.03);
  b.boxB(W - 0.3, H * 0.65, 0.04, { y: H * 0.15, z: -D + 0.15 }, glass(0xd7ecf7));
  b.boxB(W * 0.12, H * 0.7, D * 0.8, { x: W / 2 - W * 0.06, y: 0.1, z: -D / 2 }, glow(0xfff0c8));
  b.boxB(W * 0.6, 0.06, 0.4, { y: sh, z: -D + 0.45 }, wood(0xb07a45));
  for (const x of [-1, 1]) b.boxB(0.05, sh, 0.3, { x: x * W * 0.25, z: -D + 0.45 }, pm);
  b.cylB(0.05, 0.05, H * 1.05, { x: -W / 2 - 0.2, z: -0.1 }, pm, 8);
  b.cyl(0.32, 0.32, 0.06, { x: -W / 2 - 0.2, y: H * 1.05, z: -0.1, rx: Math.PI / 2 }, paint(0x2f7df0, 0.4), 20);
  b.box(0.3, 0.2, 0.07, { x: -W / 2 - 0.2, y: H * 1.05, z: -0.1 }, paint(WHITE, 0.4));
}

function streetlight({ b, W, H, D }: Ctx) {
  const pm = metal(0x2f3b44, 0.45);
  const x0 = -W * 0.2;
  b.cylB(0.18, 0.22, 0.4, { x: x0, z: -D / 2 }, pm, 12);
  b.cylB(0.07, 0.1, H * 0.92, { x: x0, z: -D / 2 }, pm, 10);
  b.torus(W * 0.25, 0.06, { x: x0 + W * 0.25, y: H * 0.92, z: -D / 2 }, pm, Math.PI, 6, 14);
  b.box(0.6, 0.18, 0.35, { x: x0 + W * 0.5, y: H * 0.9, z: -D / 2 }, pm, 0.05);
  b.box(0.48, 0.03, 0.26, { x: x0 + W * 0.5, y: H * 0.8, z: -D / 2 }, glow(0xfff3c4));
}

function trafficlight({ b, W, H, D }: Ctx) {
  const pm = metal(0x2b2f33, 0.45);
  b.cylB(0.07, 0.09, H * 0.62, { z: -D / 2 }, pm, 10);
  const hy = H * 0.62, hh = H * 0.38;
  b.boxB(W * 0.32, hh, 0.35, { y: hy, z: -D / 2 }, paint(0x1d2024, 0.4), 0.06);
  const c = [0x3a1010, 0x3a3010, 0x2fd27a];
  c.forEach((col, i) => {
    const y = hy + hh * (0.8 - i * 0.3);
    if (i === 2) b.cyl(hh * 0.11, hh * 0.11, 0.03, { y, z: -D / 2 + 0.18, rx: Math.PI / 2 }, glow(col), 16);
    else b.cyl(hh * 0.11, hh * 0.11, 0.03, { y, z: -D / 2 + 0.18, rx: Math.PI / 2 }, { c: i === 0 ? 0x8a2020 : 0x8a7020, r: 0.2 }, 16);
    b.box(hh * 0.26, 0.03, 0.14, { y: y + hh * 0.12, z: -D / 2 + 0.24 }, paint(0x1d2024));
  });
  b.box(0.3, 0.3, 0.05, { y: H * 0.45, z: -D / 2 + 0.1 }, paint(0xf2c14e, 0.5));
}

function crosswalk({ b, W, D }: Ctx) {
  const n = 7, sw = W / (n * 2 - 1);
  for (let i = 0; i < n; i++) b.boxB(sw, 0.012, D * 0.94, { x: -W / 2 + sw * (2 * i + 0.5), z: -D / 2 }, paint(0xf7f7f2, 0.6));
}

// --------------------------------------------------------------------------------------------- park
function tree({ b, W, H, D, r }: Ctx) {
  const tr = Math.min(W, D) * 0.09, th = H * 0.45;
  const bark = { c: 0x7a5233, r: 0.92, p: P.wood };
  b.cylB(tr * 0.7, tr * 1.1, th * 1.1, { z: -D / 2 }, bark, 12);
  b.cylB(tr * 1.05, tr * 1.7, th * 0.12, { z: -D / 2 }, bark, 12);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    b.rod([0, th * 0.06, -D / 2], [Math.cos(a) * tr * 2.4, 0, -D / 2 + Math.sin(a) * tr * 2.4], tr * 0.28, bark, 6);
  }
  b.rod([0, th * 0.8, -D / 2], [-W * 0.2, th * 1.15, -D / 2 + 0.1], tr * 0.35, bark);
  b.rod([0, th * 0.9, -D / 2], [W * 0.22, th * 1.2, -D / 2 - 0.1], tr * 0.3, bark);
  b.rod([0, th * 1.0, -D / 2], [W * 0.05, th * 1.35, -D / 2 + 0.15], tr * 0.25, bark);
  // canopy: dark core clusters, then lighter sunlit ones on top and to the sun side, for depth
  const cr = (H - th) * 0.42;
  const core: [number, number, number, number][] = [[0, th + cr * 1.0, -0.1, 1.02], [-W * 0.18, th + cr * 0.8, -0.15, 0.8], [W * 0.18, th + cr * 0.85, -0.2, 0.8]];
  core.forEach(([x, y, z, s]) => b.blob(cr * s, { x, y, z: -D / 2 + z, sx: (W / 2 / cr) * 0.8, sz: 0.85, ry: r() * 3 }, leaves(0x2f7330), 2));
  const cols = [0x3f8f3c, 0x4fa64a, 0x5bb453, 0x469c40, 0x66bf5a];
  const pts: [number, number, number, number][] = [
    [0, th + cr * 1.05, 0.05, 0.95], [-W * 0.22, th + cr * 0.75, 0.12, 0.72], [W * 0.22, th + cr * 0.8, 0, 0.75], [0, th + cr * 1.55, -0.05, 0.7],
    [-W * 0.1, th + cr * 0.6, D * 0.22, 0.66], [W * 0.1, th + cr * 0.95, -D * 0.25, 0.78], [-W * 0.14, th + cr * 1.35, 0.1, 0.55], [W * 0.15, th + cr * 1.3, 0.15, 0.55],
  ];
  pts.forEach(([x, y, z, s], i) => b.blob(cr * s, { x, y, z: -D / 2 + z, sx: (W / 2 / cr) * 0.82, sz: 0.9, ry: r() * 3 }, leaves(cols[i % cols.length] as number), 2));
}

function kiosk({ b, W, H, D, f }: Ctx) {
  const wm = paint(0xfff3df, 0.8), t = 0.1;
  const counter = (f.shelves[0] ?? H * 0.38) - f.y0;
  b.boxB(W, H * 0.8, t, { z: -D + t / 2 }, wm);
  b.boxB(t, H * 0.8, D, { x: -W / 2 + t / 2, z: -D / 2 }, wm);
  b.boxB(t, H * 0.8, D, { x: W / 2 - t / 2, z: -D / 2 }, wm);
  b.boxB(W - 2 * t, 0.06, D - t, { y: counter - 0.06, z: -D / 2 - t / 2 }, wood(0xb07a45));
  for (let i = 0; i < 4; i++) b.cylB(0.09, 0.09, 0.3, { x: -W * 0.3 + i * W * 0.18, y: counter + 0.4, z: -D + 0.3 }, plastic([0xff6b6b, 0x2f7df0, 0xffd23f, 0x2fd27a][i] as number), 10);
  b.boxB(W - 2 * t, 0.05, D - t, { y: counter + 0.3, z: -D + 0.35 }, wood(0xb07a45));
  b.frontKey = f.id;
  b.boxB(W, counter, t, { z: -t / 2 }, front(paint(0x2f9e8f, 0.6)));
  b.boxB(W * 1.02, 0.08, 0.5, { y: counter, z: 0.1 }, front(wood(0xc8894a)));
  const n = 8, aw = W / n;
  for (let i = 0; i < n; i++) b.box(aw, 0.05, 1.0, { x: -W / 2 + aw * (i + 0.5), y: H * 0.76, z: 0.3, rx: 0.45 }, fabric(i % 2 ? 0xffffff : 0xd64541));
  b.boxB(W + 0.3, 0.15, D + 0.5, { y: H * 0.8, z: -D / 2 }, paint(0xd64541, 0.5));
  b.extrude([[-W / 2 - 0.15, 0], [W / 2 + 0.15, 0], [0, H * 0.2]], D + 0.5, { y: H * 0.8 + 0.15, z: -D / 2 }, paint(0xb83a2c, 0.6));
  b.box(W * 0.5, H * 0.12, 0.06, { y: H * 0.92, z: 0.26 }, paint(0xffd23f, 0.5));
}

function bench({ b, W, H, D, S }: Ctx) {
  const im = metal(0x2b2f33, 0.5), wm = wood(0xc07a3d, 0.6);
  for (const x of [-1, 1]) {
    const lx = x * (W / 2 - 0.15);
    b.boxB(0.07, S - 0.06, 0.07, { x: lx, z: -0.1 }, im);
    b.boxB(0.07, S + 0.4, 0.07, { x: lx, z: -D + 0.1 }, im);
    b.box(0.07, 0.06, D * 0.9, { x: lx, y: S - 0.06, z: -D / 2 }, im);
    b.box(0.06, 0.06, D * 0.7, { x: lx, y: S + 0.2, z: -D / 2 + 0.05 }, im);
  }
  for (let i = 0; i < 4; i++) b.box(W, 0.05, D * 0.2, { y: S - 0.03, z: -0.08 - i * D * 0.22 }, wm, 0.012);
  const bt = S + Math.max(0.35, H * 0.4);
  for (let i = 0; i < 3; i++) b.box(W, 0.11, 0.04, { y: S + 0.12 + i * (bt - S - 0.12) / 3, z: -D + 0.06 - i * 0.01, rx: -0.12 }, wm, 0.012);
}

function flowerbed({ b, W, H, D, r }: Ctx) {
  const ph = H * 0.4, wm = wood(0x8a5a2b, 0.7);
  b.boxB(W, ph, 0.08, { z: -0.04 }, wm);
  b.boxB(W, ph, 0.08, { z: -D + 0.04 }, wm);
  b.boxB(0.08, ph, D, { x: -W / 2 + 0.04, z: -D / 2 }, wm);
  b.boxB(0.08, ph, D, { x: W / 2 - 0.04, z: -D / 2 }, wm);
  b.boxB(W - 0.16, ph * 0.9, D - 0.16, { z: -D / 2 }, { c: 0x5a3a22, r: 1, p: P.soil });
  const cols = [0xff6b9d, 0xffd23f, 0xff8a3d, 0xc77dff, 0xff5a5a, 0xffffff];
  const nx = Math.max(3, Math.round(W / 0.35)), nz = Math.max(2, Math.round(D / 0.45));
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    if ((i + k) % 2 && r() < 0.3) continue;
    const x = -W / 2 + 0.2 + (i + 0.5) * ((W - 0.4) / nx) + (r() - 0.5) * 0.08;
    const z = -0.15 - (k + 0.5) * ((D - 0.3) / nz);
    const sh = ph + (H - ph) * (0.55 + r() * 0.35);
    b.cylB(0.012, 0.012, sh - ph * 0.9, { x, y: ph * 0.9, z }, { c: 0x3f9d4a, r: 0.8 }, 5, true);
    const c = cols[Math.floor(r() * cols.length)] as number;
    // the bed holds ~100 flowers: their heads follow the quality tier (5 petals · one rounded head · a single disc)
    if (GEO.flowers > 0) b.blob(0.05, { x: x + 0.04, y: ph + (sh - ph) * 0.5, z, sx: 1.6, sy: 0.5 }, leaves(0x4cb056), 0);
    if (GEO.flowers >= 2) {
      const ws = GEO.detail > 1 ? 7 : 6, hs = GEO.detail > 1 ? 4 : 3;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        b.sphere(0.045, { x: x + Math.cos(a) * 0.05, y: sh, z: z + Math.sin(a) * 0.05, sy: 0.45 }, { c, r: 0.7 }, ws, hs);
      }
      b.sphere(0.03, { x, y: sh + 0.01, z }, { c: 0xffe066, r: 0.6 }, ws, hs);
    } else {
      b.sphere(0.085, { x, y: sh, z, sy: 0.42 }, { c, r: 0.7 }, 6, 3);
      if (GEO.flowers === 1) b.sphere(0.032, { x, y: sh + 0.02, z }, { c: 0xffe066, r: 0.6 }, 5, 3);
    }
  }
}

function swings({ b, W, H, D }: Ctx) {
  const fm = metal(0xd64541, 0.4);
  for (const x of [-1, 1]) {
    const tx = x * (W / 2 - 0.08);
    b.rod([tx - x * 0.15, 0, -0.1], [tx, H, -D / 2], 0.05, fm);
    b.rod([tx - x * 0.15, 0, -D + 0.1], [tx, H, -D / 2], 0.05, fm);
  }
  b.cyl(0.06, 0.06, W, { y: H, z: -D / 2, rz: Math.PI / 2 }, fm, 10);
  const seats = [-W * 0.2, W * 0.2];
  for (const sx of seats) {
    for (const k of [-1, 1]) b.rod([sx + k * 0.18, H, -D / 2], [sx + k * 0.18, H * 0.25, -D / 2], 0.012, metal(0x8a8f96, 0.3), 5);
    b.box(0.46, 0.05, 0.22, { x: sx, y: H * 0.24, z: -D / 2 }, plastic(0xffd23f, 0.45), 0.015);
  }
}

function pond({ b, W, D, r }: Ctx) {
  const rx = W / 2, rz = D / 2;
  b.cyl(1, 1, 0.01, { y: -0.002, z: -rz, sx: rx * 1.08, sz: rz * 1.1 }, { c: 0x5b4a33, r: 0.75, p: P.soil }, 40);
  b.cyl(1, 1, 0.04, { y: 0.0, z: -rz, sx: rx * 0.98, sz: rz * 0.98 }, { c: 0x3c8fd0, r: 0.08, p: P.water }, 40);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = 0.16 + r() * 0.1;
    b.blob(s, { x: Math.cos(a) * rx, y: 0.02, z: -rz + Math.sin(a) * rz, sx: 1.4, sy: 0.6, ry: a }, { c: [0xb7ab95, 0x9e9482, 0xc9bfa9][i % 3] as number, r: 0.9 }, 1);
  }
  for (const [x, z, s] of [[0.45, -0.1, 0.2], [0.3, 0.35, 0.15], [-0.4, -0.3, 0.17]]) {
    b.cyl((s as number), (s as number), 0.01, { x: (x as number) * rx, y: 0.03, z: -rz + (z as number) * rz }, leaves(0x3f9d4a), 14);
  }
  b.sphere(0.06, { x: 0.45 * rx, y: 0.07, z: -rz - 0.1 * rz, sy: 0.6 }, { c: 0xff9ec4, r: 0.6 }, 10, 6);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const h = 0.5 + r() * 0.3, x = side * (rx * 0.85 - i * 0.07), z = -rz * (side < 0 ? 0.5 : 1.45) - i * 0.05;
    b.cylB(0.006, 0.014, h, { x, z, rz: (r() - 0.5) * 0.25 }, { c: 0x6d8f3a, r: 0.8 }, 4);
    if (i % 2 === 0) b.cylB(0.022, 0.022, 0.12, { x, y: h * 0.72, z }, { c: 0x6b4a2f, r: 0.85, p: P.fur }, 6);
  }
}

function picnic({ b, W, H, D }: Ctx) {
  const wm = wood(0xb8844f, 0.7);
  const n = 5, pw = D * 0.5 / n;
  for (let i = 0; i < n; i++) b.boxB(W, 0.05, pw - 0.01, { y: H - 0.05, z: -D / 2 + D * 0.25 - pw * (i + 0.5) }, wm, 0.01);
  for (const s of [-1, 1]) b.boxB(W, 0.05, D * 0.16, { y: H * 0.52, z: -D / 2 + s * D * 0.4 }, wm, 0.01);
  for (const x of [-1, 1]) {
    const lx = x * (W / 2 - 0.25);
    b.rod([lx, 0, -D / 2 + D * 0.45], [lx, H - 0.05, -D / 2 + D * 0.05], 0.04, wm, 6);
    b.rod([lx, 0, -D / 2 - D * 0.45], [lx, H - 0.05, -D / 2 - D * 0.05], 0.04, wm, 6);
    b.box(0.06, 0.06, D * 0.95, { x: lx, y: H * 0.5, z: -D / 2 }, wm);
  }
}

function slide({ b, W, H, D }: Ctx) {
  const fm = metal(0xd64541, 0.4), x0 = -W / 2 + 0.25;
  for (const z of [-0.12, -D + 0.12]) {
    b.cylB(0.05, 0.05, H * 1.15, { x: x0, z }, fm, 8);
    b.cylB(0.05, 0.05, H * 1.15, { x: x0 + 0.5, z }, fm, 8);
  }
  for (let i = 1; i < 6; i++) b.cyl(0.025, 0.025, D - 0.24, { x: x0 - 0.02, y: (H * i) / 6, z: -D / 2, rx: Math.PI / 2 }, metal(0xb0b6bd, 0.3), 6);
  b.boxB(0.6, 0.06, D, { x: x0 + 0.25, y: H - 0.06, z: -D / 2 }, plastic(0x2f7df0, 0.4));
  const len = Math.hypot(W - 0.8, H);
  const ang = Math.atan2(H - 0.12, W - 0.8);
  b.box(len, 0.05, D * 0.6, { x: x0 + 0.55 + (W - 0.8) / 2, y: (H + 0.1) / 2, z: -D / 2, rz: -ang }, plastic(0x2fa0f0, 0.25));
  for (const z of [-D * 0.2, -D * 0.8]) b.box(len, 0.12, 0.04, { x: x0 + 0.55 + (W - 0.8) / 2, y: (H + 0.1) / 2 + 0.06, z, rz: -ang }, plastic(0xffd23f, 0.4));
}

function block({ b, W, H, D }: Ctx) {
  b.boxB(W, H, D, { z: -D / 2 }, plastic(0x8b7cf6, 0.5), Math.min(W, H, D) * 0.12);
}

/** Builds one anchor into `b` (already translated to its frame origin). */
export function buildAnchor(b: Builder, f: Frame, kind: Kind, word: string) {
  const ctx: Ctx = { b, W: f.x1 - f.x0, H: f.y1 - f.y0, D: f.zf - f.zb, S: f.top - f.y0, f, kind, r: rng(f.id + word) };
  b.frontKey = f.id;
  switch (f.type) {
    case 'window': return window_(ctx);
    case 'picture': return picture(ctx);
    case 'clock': return clock(ctx);
    case 'whiteboard': return whiteboard(ctx);
    case 'door': return door(ctx);
    case 'sofa': return sofa(ctx);
    case 'armchair': return sofa(ctx, true);
    case 'table': return table(ctx);
    case 'lamp': return lamp(ctx);
    case 'tv': return tv(ctx);
    case 'plant': return plant(ctx);
    case 'box': return /toy/i.test(word) ? toyBox(ctx) : box_(ctx);
    case 'bookshelf': return bookshelf(ctx);
    case 'chest': return chest(ctx);
    case 'cupboard': return cupboard(ctx);
    case 'fridge': return fridge(ctx);
    case 'counter': case 'oven': case 'sink': return counter(ctx, f.type, f);
    case 'chair': return chair(ctx);
    case 'desk': return desk(ctx);
    case 'bin': return bin(ctx);
    case 'building': return building(ctx, word);
    case 'busstop': return busstop(ctx);
    case 'streetlight': return streetlight(ctx);
    case 'trafficlight': return trafficlight(ctx);
    case 'crosswalk': return crosswalk(ctx);
    case 'tree': return tree(ctx);
    case 'kiosk': return kiosk(ctx);
    case 'bench': return bench(ctx);
    case 'flowerbed': return flowerbed(ctx);
    case 'swings': return swings(ctx);
    case 'pond': return pond(ctx);
    case 'picnic': return picnic(ctx);
    case 'slide': return slide(ctx);
    case 'mirror': return mirror(ctx);
    case 'bathtub': return bathtub(ctx);
    case 'toilet': return toilet(ctx);
    case 'washer': return washer(ctx);
    case 'shower': return shower(ctx);
    case 'bed': return bed(ctx);
    case 'nightstand': return nightstand(ctx);
    case 'filing': return filing(ctx);
    case 'printer': return printer(ctx);
    case 'fence': return fence(ctx);
    case 'shed': return shed(ctx);
    case 'kennel': return kennel(ctx);
    case 'tent': return tent(ctx);
    case 'pool': return pool(ctx);
    default: return block(ctx);
  }
}

/** Footprint of the soft contact shadow under an anchor (x, z centre, width, depth) or null. */
export function anchorShadow(f: Frame): [number, number, number, number] | null {
  if (f.mount !== 'floor') return null;
  const W = f.x1 - f.x0, D = f.zf - f.zb;
  if (f.type === 'fence') return null;
  const k = f.type === 'tree' ? 0.75 : f.type === 'streetlight' || f.type === 'trafficlight' || f.type === 'lamp' ? 0.4 : 1.05;
  return [(f.x0 + f.x1) / 2, (f.zf + f.zb) / 2, W * k + 0.15, D * k + 0.15];
}
