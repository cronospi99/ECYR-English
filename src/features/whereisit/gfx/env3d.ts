/**
 * "Where Is It?" 3D — decorado de cada tipo de escena (suelo, paredes, calle, parque, horizonte) y su luz.
 * Todo va al mismo Builder que las anclas, así que comparte sus draw calls.
 */
import type { Builder, Mat } from './mesh';
import { P } from './mesh';
import { hitY, type World } from './layout';
import { rng } from './anchors3d';
import { isMobile } from './support';

export interface Look {
  sun: { dir: [number, number, number]; color: number; intensity: number };
  hemi: { sky: number; ground: number; intensity: number };
  /** sky gradient (top, horizon) when the backdrop leaves gaps; fog for outdoor depth */
  sky: [number, number];
  fog?: { color: number; near: number; far: number };
  exposure: number;
}

const roomStyle = (id: string) =>
  /kitchen/.test(id) ? 'kitchen' : /class|school/.test(id) ? 'classroom' : 'living';

export function buildBackdrop(b: Builder, w: World, sceneId: string): Look {
  if (w.kind === 'room') return room(b, w, roomStyle(sceneId));
  if (w.kind === 'street') return street(b, w);
  return park(b, w);
}

function room(b: Builder, w: World, style: 'living' | 'kitchen' | 'classroom'): Look {
  const z0 = w.wallZ, zN = 2;
  const floor: Mat = style === 'living' ? { c: 0xc8925a, r: 0.55, p: P.planks } : style === 'kitchen' ? { c: 0xf1ece2, r: 0.35, p: P.checker } : { c: 0xc7d2c8, r: 0.5, p: P.pavers };
  b.quad(36, zN - z0, { y: 0, z: (z0 + zN) / 2 }, floor);
  const wallC = style === 'living' ? 0xf7e3bb : style === 'kitchen' ? 0xf5f0e3 : 0xe8f0e2;
  b.box(36, 8, 0.2, { y: 4, z: z0 - 0.1 }, { c: wallC, r: 0.9, p: style === 'living' ? P.stripes : P.plain });
  b.box(36, 0.12, 0.03, { y: 0.06, z: z0 + 0.015 }, { c: 0xffffff, r: 0.5 });
  if (style === 'kitchen') {
    b.box(36, 0.75, 0.02, { y: 1.12, z: z0 + 0.01 }, { c: 0xdcebf0, r: 0.3, p: P.tiles });
  }
  if (style === 'classroom') {
    b.box(36, 1.0, 0.02, { y: 0.5, z: z0 + 0.01 }, { c: 0x9fc29a, r: 0.85 });
    b.box(36, 0.06, 0.05, { y: 1.02, z: z0 + 0.025 }, { c: 0xb07a45, r: 0.5, p: P.wood });
    // a strip of coloured alphabet cards high on the wall
    const r = rng('abc');
    for (let i = -12; i < 12; i++) b.box(0.32, 0.36, 0.01, { x: i * 0.45, y: 2.5, z: z0 + 0.01 }, { c: [0xff6b6b, 0xffd23f, 0x2fd27a, 0x2f7df0, 0xc77dff][Math.floor(r() * 5)] as number, r: 0.8 });
  }
  if (style === 'living') {
    const t = w.frames.find((f) => f.type === 'table');
    if (t) {
      const cx = (t.x0 + t.x1) / 2, cz = (t.zf + t.zb) / 2 - 0.2;
      const W = (t.x1 - t.x0) * 2.1, D = (t.zf - t.zb) * 3.2;
      b.quad(W, D, { x: cx, y: 0.004, z: cz }, { c: 0xb8453a, r: 0.95, p: P.fabric });
      b.quad(W * 0.86, D * 0.8, { x: cx, y: 0.006, z: cz }, { c: 0xe8c99a, r: 0.95, p: P.fabric });
      b.quad(W * 0.72, D * 0.6, { x: cx, y: 0.008, z: cz }, { c: 0xc75b48, r: 0.95, p: P.fabric });
    }
  }
  return {
    sun: { dir: [-0.55, 1, 0.75], color: 0xfff0d8, intensity: 2.4 },
    hemi: { sky: 0xfff6e8, ground: 0x9a7a5a, intensity: 1.15 },
    sky: [0xf7e3bb, 0xf7e3bb], exposure: 1.0,
  };
}

function street(b: Builder, w: World): Look {
  const cw = w.frames.find((f) => f.type === 'crosswalk');
  const rb = cw ? cw.zb - 0.4 : (hitY(w.cam, 0.5, 0.55, 0)?.[2] ?? w.wallZ + 6);
  const rf = cw ? cw.zf + 0.6 : (hitY(w.cam, 0.5, 0.72, 0)?.[2] ?? rb + 6);
  const back = w.wallZ - 16, near = 4;
  const pav: Mat = { c: 0xcdc9c0, r: 0.8, p: P.pavers };
  b.quad(140, rb - back, { y: 0, z: (back + rb) / 2 }, pav);
  b.quad(140, rf - rb, { y: -0.01, z: (rb + rf) / 2 }, { c: 0x4d525a, r: 0.85, p: P.asphalt });
  b.quad(140, near - rf, { y: 0, z: (rf + near) / 2 }, pav);
  for (const z of [rb, rf]) b.box(140, 0.14, 0.3, { y: 0.03, z }, { c: 0xb9b5ab, r: 0.8 });
  const mid = (rb + rf) / 2;
  const cx0 = cw ? cw.x0 - 0.5 : 0, cx1 = cw ? cw.x1 + 0.5 : 0;
  for (let x = -60; x < 60; x += 3.2) if (x + 1.6 < cx0 || x > cx1) b.box(1.6, 0.012, 0.16, { x: x + 0.8, y: 0.0, z: mid }, { c: 0xf5f1e6, r: 0.6 });
  // distant skyline closes the view behind the street
  const r = rng('skyline');
  const sz = w.wallZ - 9;
  for (let x = -70; x < 70;) {
    const bw = 4 + r() * 6, bh = 8 + r() * 16;
    const c = [0x9fb2c8, 0xaebfd2, 0x8ea3bb, 0xb8c6d6][Math.floor(r() * 4)] as number;
    b.boxB(bw, bh, 6, { x: x + bw / 2, z: sz - r() * 5 }, { c, r: 0.9 });
    for (let k = 1; k < bh / 3; k++) b.box(bw * 0.8, 0.5, 0.05, { x: x + bw / 2, y: k * 3, z: sz + 3.02 }, { c: 0xdce7f2, r: 0.3 });
    x += bw + 0.4;
  }
  return {
    sun: { dir: [0.45, 1, 0.65], color: 0xfff2dc, intensity: 2.7 },
    hemi: { sky: 0xd5ebff, ground: 0x8c8a82, intensity: 1.2 },
    sky: [0x6fb8ee, 0xd9eefc], fog: { color: 0xd9eefc, near: 45, far: 130 }, exposure: 1.0,
  };
}

/**
 * Grass tufts and a few wild flowers over the visible lawn (fewer on phones). They stay off the path and out of every
 * anchor's footprint, and are short enough never to hide an object the pupil places on the grass.
 */
function meadow(b: Builder, w: World, path: [number, number][]) {
  const r = rng('meadow');
  const n = isMobile() ? 160 : 650;
  const greens = [0x5aa83f, 0x6bb84a, 0x4e9a38, 0x7cc455];
  const petals = [0xffffff, 0xffd23f, 0xff9ec4, 0xb59cff];
  const nearPath = (x: number, z: number) => path.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.95);
  const inFoot = (x: number, z: number) => w.frames.some((f) => x > f.x0 - 0.25 && x < f.x1 + 0.25 && z < Math.max(f.zf, f.zb) + 0.25 && z > Math.min(f.zf, f.zb) - 0.25);
  let placed = 0;
  for (let i = 0; i < n * 3 && placed < n; i++) {
    const p = hitY(w.cam, -0.08 + r() * 1.16, 0.58 + r() * 0.46, 0);
    if (!p) continue;
    const [x, , z] = p;
    if (z > w.nearZ + 1 || nearPath(x, z) || inFoot(x, z)) continue;
    placed++;
    const h = 0.07 + r() * 0.09, col = { c: greens[Math.floor(r() * greens.length)] as number, r: 0.9 };
    for (let k = 0; k < 3; k++) {
      const a = r() * Math.PI * 2, t = 0.15 + r() * 0.35;
      b.cylB(0, 0.012, h * (0.7 + r() * 0.5), { x: x + Math.cos(a) * 0.03, z: z + Math.sin(a) * 0.03, rx: Math.sin(a) * t, rz: -Math.cos(a) * t }, col, 3);
    }
    if (r() < 0.14) {
      const fh = h * 1.3;
      b.cylB(0.004, 0.004, fh, { x, z }, { c: 0x4e8a32, r: 0.9 }, 3);
      b.sphere(0.022, { x, y: fh, z, sy: 0.55 }, { c: petals[Math.floor(r() * petals.length)] as number, r: 0.7 }, 6, 4);
      b.sphere(0.009, { x, y: fh + 0.008, z }, { c: 0xffb000, r: 0.6 }, 4, 3);
    }
  }
}

function park(b: Builder, w: World): Look {
  const far = -120, near = 5;
  b.quad(260, near - far, { y: 0, z: (far + near) / 2 }, { c: 0x79c25a, r: 0.95, p: P.grass });
  // sandy path along the middle of the park and a branch to the kiosk
  const pts: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const sx = -0.1 + i * 0.075, sy = 0.655 + Math.sin(i * 0.5) * 0.012;
    const p = hitY(w.cam, sx, sy, 0);
    if (p) pts.push([p[0], p[2]]);
  }
  const path: Mat = { c: 0xe2cf9c, r: 0.95, p: P.soil };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i]!, [x1, z1] = pts[i + 1]!;
    const len = Math.hypot(x1 - x0, z1 - z0);
    b.quad(len + 0.05, 1.5, { x: (x0 + x1) / 2, y: 0.006, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0) }, path);
  }
  const k = w.frames.find((f) => f.type === 'kiosk');
  const a = hitY(w.cam, 0.43, 0.66, 0);
  if (k && a) {
    const bx = (k.x0 + k.x1) / 2 - (k.x1 - k.x0) * 0.25, bz = k.zf + 0.3;
    const len = Math.hypot(a[0] - bx, a[2] - bz);
    b.quad(1.3, len, { x: (a[0] + bx) / 2, y: 0.005, z: (a[2] + bz) / 2, ry: Math.atan2(a[0] - bx, a[2] - bz) }, path);
  }
  meadow(b, w, pts);
  // hills and a line of trees on the horizon
  const r = rng('hills');
  for (let i = -6; i <= 6; i++) b.sphere(22 + r() * 10, { x: i * 22 + r() * 8, y: -10, z: far + 18 + r() * 10, sy: 0.55 }, { c: [0x6cae52, 0x5fa148, 0x7bbb5e][(i + 6) % 3] as number, r: 0.95, p: P.grass }, 20, 10);
  const tz = w.wallZ - 38;
  for (let x = -70; x < 70; x += 3.4 + r() * 2) {
    const h = 3.5 + r() * 3;
    b.cylB(0.18, 0.25, h * 0.4, { x, z: tz - r() * 8 }, { c: 0x6b4a2f, r: 0.9 }, 6);
    b.blob(h * 0.38, { x, y: h * 0.62, z: tz - r() * 8, sy: 1.2 }, { c: [0x3f8f3c, 0x4fa64a, 0x367f34][Math.floor(r() * 3)] as number, r: 0.9, p: P.leaves }, 1);
  }
  return {
    sun: { dir: [-0.45, 1, 0.6], color: 0xfff3d6, intensity: 2.8 },
    hemi: { sky: 0xd8efff, ground: 0x6d8f4d, intensity: 1.15 },
    sky: [0x6fbcef, 0xe3f3fd], fog: { color: 0xe3f3fd, near: 35, far: 120 }, exposure: 1.0,
  };
}
