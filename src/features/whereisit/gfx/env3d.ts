/**
 * "Where Is It?" 3D — decorado de cada tipo de escena (suelo, paredes, calle, parque, horizonte) y su luz.
 * Todo va al mismo Builder que las anclas, así que comparte sus draw calls.
 */
import type { Builder, Mat } from './mesh';
import { P } from './mesh';
import { hitY, type World } from './layout';
import { rng } from './anchors3d';
import { roomDecor } from './decor3d';
import { GEO } from './quality';

export interface Look {
  sun: { dir: [number, number, number]; color: number; intensity: number };
  hemi: { sky: number; ground: number; intensity: number };
  /** sky gradient (top, horizon) when the backdrop leaves gaps; fog for outdoor depth */
  sky: [number, number];
  fog?: { color: number; near: number; far: number };
  exposure: number;
  /** colours of the light that bounces around the scene (top, horizon, ground): tints the reflections and the soft fill */
  env: [number, number, number];
  /** indoors: where the back wall stands and how far the side walls are, for the soft occlusion in the corners */
  room?: { wallZ: number; side: number };
  /** how strongly the bounce light (environment) lights and reflects in the scene (default 0.6) */
  envIntensity?: number;
  /** phones too get the patterned surfaces (lawn, stone, leaves...) in this scene, not just flat colours */
  detail?: boolean;
}

type RoomStyle = 'living' | 'kitchen' | 'classroom' | 'bathroom' | 'bedroom' | 'office';
const roomStyle = (id: string): RoomStyle =>
  /kitchen/.test(id) ? 'kitchen' : /class|school/.test(id) ? 'classroom' : /bath/.test(id) ? 'bathroom' : /bed/.test(id) ? 'bedroom' : /office/.test(id) ? 'office' : 'living';

export function buildBackdrop(b: Builder, w: World, sceneId: string): Look {
  if (w.kind === 'room') return room(b, w, roomStyle(sceneId));
  if (w.kind === 'street') return street(b, w);
  if (/yard/.test(sceneId)) return yard(b, w);
  return park(b, w);
}

// real-life finishes: oak boards, porcelain tiles, carpet tiles, vinyl; matte painted walls
const FLOOR: Record<RoomStyle, Mat> = {
  living: { c: 0xb98b5d, r: 0.5, p: P.planks },
  kitchen: { c: 0xdcd6cc, r: 0.32, p: P.porcelain },
  classroom: { c: 0xd2d6cf, r: 0.45, p: P.pavers },
  bathroom: { c: 0xd3d5d4, r: 0.25, p: P.porcelain },
  bedroom: { c: 0xc29a6e, r: 0.55, p: P.planks },
  office: { c: 0x7f868d, r: 0.92, p: P.fabric },
};
const WALL: Record<RoomStyle, Mat> = {
  living: { c: 0xebe2d4, r: 0.92 },
  kitchen: { c: 0xf1eee7, r: 0.9 },
  classroom: { c: 0xf1f0ea, r: 0.92 },
  bathroom: { c: 0xeef1ef, r: 0.85 },
  bedroom: { c: 0xd9e0e3, r: 0.92 },
  office: { c: 0xe7e6e2, r: 0.92 },
};
const TRIM: Mat = { c: 0xf7f5f0, r: 0.45 };

/** Where the floor meets the back wall at the screen's left / right edge (the side walls stand just outside). */
function sideX(w: World): number {
  if (w.side) return w.side;
  const p = hitY(w.cam, -0.02, w.backLine, 0);
  return p ? Math.abs(p[0]) + 0.05 : 5;
}

function room(b: Builder, w: World, style: RoomStyle): Look {
  const z0 = w.wallZ, zN = 2;
  b.quad(36, zN - z0, { y: 0, z: (z0 + zN) / 2 }, FLOOR[style]);
  const wall = WALL[style];
  b.box(36, 8, 0.2, { y: 4, z: z0 - 0.1 }, wall);
  b.box(36, 0.13, 0.022, { y: 0.065, z: z0 + 0.011 }, TRIM);
  b.box(36, 0.014, 0.03, { y: 0.135, z: z0 + 0.015 }, TRIM, 0.005);
  // side walls (one-sided, facing in): out of the resting view, they close the room when the pupil turns it
  const sx = sideX(w), len = zN - z0;
  const shell: Mat = { ...wall, b: 'shell' };
  for (const s of [-1, 1]) {
    b.quad(8, len, { x: s * sx, y: 4, z: (z0 + zN) / 2, rz: s * Math.PI / 2 }, shell);
    b.quad(0.13, len, { x: s * (sx - 0.02), y: 0.065, z: (z0 + zN) / 2, rz: s * Math.PI / 2 }, { ...TRIM, b: 'shell' });
    // a framed print on each side so turning shows something: thin black frame, white mat, muted art (not in people
    // mode, where the side walls are in view and "the picture" must be one thing)
    if (w.side) continue;
    const pz = z0 + len * 0.3;
    b.quad(0.9, 1.2, { x: s * (sx - 0.015), y: 2.1, z: pz, rz: s * Math.PI / 2 }, { c: 0x26262a, r: 0.5, b: 'shell' });
    b.quad(0.84, 1.14, { x: s * (sx - 0.02), y: 2.1, z: pz, rz: s * Math.PI / 2 }, { c: 0xf6f4ee, r: 0.85, b: 'shell' });
    b.quad(0.56, 0.8, { x: s * (sx - 0.025), y: 2.1, z: pz, rz: s * Math.PI / 2 }, { c: [0x8aa3a8, 0xc9a27e][(s + 1) / 2] as number, r: 0.85, b: 'shell' });
    b.quad(0.56, 0.3, { x: s * (sx - 0.028), y: 1.95, z: pz, rz: s * Math.PI / 2 }, { c: [0x5f7a73, 0xa7745a][(s + 1) / 2] as number, r: 0.85, b: 'shell' });
  }
  const freeWall = (x0: number, x1: number, y0: number, y1: number) =>
    !w.frames.some((f) => (f.mount === 'wall' || f.zb < z0 + 0.8) && f.x0 < x1 && f.x1 > x0 && f.y0 < y1 && Math.max(f.y1, f.top) > y0);
  /** only things hung on the wall (window, picture, clock...) block wall trim; furniture just stands in front of it */
  const noHung = (x0: number, x1: number, y0: number, y1: number) =>
    !w.frames.some((f) => f.mount === 'wall' && f.x0 - 0.06 < x1 && f.x1 + 0.06 > x0 && f.y0 - 0.06 < y1 && f.y1 + 0.06 > y0);
  const fz = z0 + 0.012;
  if (style === 'living') {
    // picture-frame wainscoting under a chair rail, like a classic living room
    b.box(36, 0.04, 0.03, { y: 0.92, z: z0 + 0.015 }, TRIM, 0.006);
    const m: Mat = { c: 0xf3efe7, r: 0.5 };
    for (let x = -9; x < 9; x += 1.05) {
      const x0 = x + 0.12, x1 = x + 0.93, y0 = 0.25, y1 = 0.8;
      if (!noHung(x0, x1, y0, y1)) continue;
      b.box(x1 - x0, 0.022, 0.016, { x: (x0 + x1) / 2, y: y1, z: fz }, m);
      b.box(x1 - x0, 0.022, 0.016, { x: (x0 + x1) / 2, y: y0, z: fz }, m);
      b.box(0.022, y1 - y0, 0.016, { x: x0, y: (y0 + y1) / 2, z: fz }, m);
      b.box(0.022, y1 - y0, 0.016, { x: x1, y: (y0 + y1) / 2, z: fz }, m);
    }
  }
  if (style === 'bedroom') {
    // board-and-batten on the lower wall, painted a shade lighter than the wall above
    b.box(36, 1.08, 0.012, { y: 0.66, z: z0 + 0.006 }, { c: 0xeef0ee, r: 0.6 });
    b.box(36, 0.05, 0.035, { y: 1.22, z: z0 + 0.018 }, TRIM, 0.006);
    for (let x = -9; x < 9; x += 0.42) if (noHung(x - 0.03, x + 0.03, 0.13, 1.2)) b.box(0.05, 1.06, 0.018, { x, y: 0.67, z: fz }, { c: 0xf3f4f1, r: 0.55 });
  }
  // power outlets and a light switch, where the wall is free
  for (const x of [-2.3, 0.85, 2.7]) if (noHung(x - 0.05, x + 0.05, 0.2, 0.4)) {
    b.box(0.075, 0.115, 0.008, { x, y: 0.3, z: z0 + 0.004 }, { c: 0xf8f8f6, r: 0.35 }, 0.004);
    for (const dy of [-0.022, 0.022]) b.box(0.03, 0.012, 0.004, { x, y: 0.3 + dy, z: z0 + 0.009 }, { c: 0x6b6b6b, r: 0.6 });
  }
  if (noHung(-2.95, -2.85, 1.0, 1.25)) {
    b.box(0.08, 0.12, 0.008, { x: -2.9, y: 1.12, z: z0 + 0.004 }, { c: 0xf8f8f6, r: 0.35 }, 0.004);
    b.box(0.022, 0.045, 0.01, { x: -2.9, y: 1.12, z: z0 + 0.009 }, { c: 0xeeeeea, r: 0.3 }, 0.003);
  }
  if (style === 'kitchen') {
    // a rail of hanging utensils above the worktop where the wall is free
    const c = w.frames.find((f) => f.type === 'counter');
    if (c) {
      const y = c.top + 0.75, x0 = c.x0 + 0.1, x1 = c.x1 - 0.1;
      if (freeWall(x0, x1, y - 0.4, y + 0.1)) {
        b.cyl(0.02, 0.02, x1 - x0, { x: (x0 + x1) / 2, y, z: z0 + 0.07, rz: Math.PI / 2 }, { c: 0xc8ced4, r: 0.15, m: 1 }, 8);
        const n = Math.max(3, Math.floor((x1 - x0) / 0.22));
        for (let i = 0; i < n; i++) {
          const x = x0 + (i + 0.5) * ((x1 - x0) / n);
          b.cyl(0.008, 0.008, 0.28, { x, y: y - 0.16, z: z0 + 0.08 }, { c: 0xc8ced4, r: 0.15, m: 1 }, 6);
          if (i % 2) b.sphere(0.05, { x, y: y - 0.32, z: z0 + 0.09, sz: 0.3 }, { c: 0xc8ced4, r: 0.15, m: 1 }, 10, 6);
          else b.box(0.08, 0.1, 0.01, { x, y: y - 0.34, z: z0 + 0.09 }, { c: 0x5b4a3a, r: 0.6, p: P.wood });
        }
      }
    }
  }
  if (style === 'classroom') {
    // a world map on the left side wall
    const sxm = sideX(w), pz = w.side ? z0 + 2.2 : z0 + (2 - z0) * 0.55;
    b.quad(1.3, 2.0, { x: -(sxm - 0.012), y: 2.1, z: pz, rz: -Math.PI / 2 }, { c: 0x5dade2, r: 0.7, b: 'shell' });
    for (const [dy, dz, r] of [[0.2, -0.5, 0.25], [-0.1, 0.1, 0.32], [0.3, 0.55, 0.22], [-0.35, 0.6, 0.15]] as const) b.cyl(r, r, 0.01, { x: -(sxm - 0.02), y: 2.1 + dy, z: pz + dz, rz: -Math.PI / 2, sx: 1, sz: 1.4 }, { c: 0x58d68d, r: 0.8, b: 'shell' }, 10);
  }
  if (style === 'bathroom') {
    b.box(36, 1.3, 0.02, { y: 0.65, z: z0 + 0.01 }, { c: 0xf3f4f2, r: 0.3, p: P.subway });
    b.box(36, 0.035, 0.035, { y: 1.31, z: z0 + 0.018 }, { c: 0xf6f7f5, r: 0.2 }, 0.012);
    for (const s of [-1, 1]) b.quad(1.3, len, { x: s * (sx - 0.01), y: 0.65, z: (z0 + zN) / 2, rz: s * Math.PI / 2 }, { c: 0xf3f4f2, r: 0.3, p: P.subway, b: 'shell' });
    // a towel rail with two towels between the furniture
    const t = w.frames.find((f) => f.type === 'mirror');
    if (t) {
      const x = t.x1 + 0.45;
      b.box(0.9, 0.03, 0.03, { x, y: 1.6, z: z0 + 0.08 }, { c: 0xdfe5ea, r: 0.12, m: 1 });
      b.box(0.36, 0.7, 0.04, { x: x - 0.2, y: 1.27, z: z0 + 0.1 }, { c: 0xeee9df, r: 0.95, p: P.fabric });
      b.box(0.36, 0.6, 0.04, { x: x + 0.2, y: 1.32, z: z0 + 0.1 }, { c: 0x9fb2a0, r: 0.95, p: P.fabric });
    }
  }
  if (style === 'bedroom') {
    // warm-white string lights along the top of the wall and a wool rug at the foot of the bed
    for (let x = -10; x < 10; x += 0.35) b.sphere(0.03, { x, y: 3.2 + Math.sin(x * 1.3) * 0.08, z: z0 + 0.05 }, { c: 0xfff1c9, b: 'glow' }, 6, 4);
    const bed = w.frames.find((f) => f.type === 'bed');
    if (bed) {
      const cx = (bed.x0 + bed.x1) / 2, cz = bed.zf + 0.35, W = (bed.x1 - bed.x0) * 1.15, D = 0.95;
      b.box(W, 0.012, D, { x: cx, y: 0.006, z: cz }, { c: 0x9c8e7a, r: 0.95, p: P.fabric }, 0.004);
      (w.rugs ??= []).push([cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2, 0.0145]);
      b.quad(W - 0.1, D - 0.1, { x: cx, y: 0.0125, z: cz }, { c: 0xe2dbcf, r: 0.97, p: P.fabric });
      b.quad(W - 0.22, D - 0.22, { x: cx, y: 0.0135, z: cz }, { c: 0xb7aa96, r: 0.97, p: P.fabric });
      b.quad(W - 0.26, D - 0.26, { x: cx, y: 0.0145, z: cz }, { c: 0xe2dbcf, r: 0.97, p: P.fabric });
    }
  }
  if (style === 'office') {
    b.box(36, 0.06, 0.03, { y: 0.9, z: z0 + 0.015 }, { c: 0xc9ccd0, r: 0.4 }, 0.008);
    // ceiling-lamp glow strip
    b.box(4, 0.06, 0.4, { y: 4.6, z: z0 + 1.2 }, { c: 0xfffbe8, b: 'glow' });
  }
  if (style === 'kitchen') {
    b.box(36, 0.75, 0.02, { y: 1.12, z: z0 + 0.01 }, { c: 0xf5f4f0, r: 0.3, p: P.subway });
  }
  if (style === 'classroom') {
    b.box(36, 1.0, 0.02, { y: 0.5, z: z0 + 0.01 }, { c: 0xb4c7b9, r: 0.88 });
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
      b.box(W, 0.014, D, { x: cx, y: 0.007, z: cz }, { c: 0x8f7d68, r: 0.97, p: P.fabric }, 0.004);
      (w.rugs ??= []).push([cx - W / 2, cz - D / 2, cx + W / 2, cz + D / 2, 0.0165]);
      b.quad(W - 0.12, D - 0.12, { x: cx, y: 0.0145, z: cz }, { c: 0xd8cdbb, r: 0.97, p: P.fabric });
      b.quad(W - 0.3, D - 0.3, { x: cx, y: 0.0155, z: cz }, { c: 0xa99780, r: 0.97, p: P.fabric });
      b.quad(W - 0.36, D - 0.36, { x: cx, y: 0.0165, z: cz }, { c: 0xdcd2c1, r: 0.97, p: P.fabric });
    }
  }
  roomDecor(b, w, style, z0, sideX(w));
  return {
    sun: { dir: [-0.55, 1, 0.75], color: 0xfff0d8, intensity: 2.4 },
    hemi: { sky: 0xfff6e8, ground: 0x9a7a5a, intensity: 1.15 },
    sky: [0xf7e3bb, 0xf7e3bb], exposure: 1.0,
    env: [0xfbf8f2, WALL[style].c, FLOOR[style].c],
    room: { wallZ: z0, side: sideX(w) },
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
    env: [0x6fb8ee, 0xd9eefc, 0xa9a59c],
  };
}

/**
 * Grass tufts and a few wild flowers over the visible lawn (how many depends on the quality tier; none on 'low', where
 * the lawn's own pattern carries it). They stay off the path and out of every anchor's footprint, and are short
 * enough never to hide an object the pupil places on the grass.
 */
function meadow(b: Builder, w: World, path: [number, number][]) {
  const r = rng('meadow');
  const n = GEO.meadow;
  if (n <= 0) return;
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
      b.cylB(0, 0.012, h * (0.7 + r() * 0.5), { x: x + Math.cos(a) * 0.03, z: z + Math.sin(a) * 0.03, rx: Math.sin(a) * t, rz: -Math.cos(a) * t }, col, 3, true);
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
  // flowering bushes at both edges of the view
  const rb = rng('bushes');
  for (const sx0 of [-0.04, 0.02, 0.98, 1.04]) for (const sy0 of [0.62, 0.78]) {
    const p = hitY(w.cam, sx0, sy0, 0);
    if (!p || w.frames.some((f) => p[0] > f.x0 - 0.6 && p[0] < f.x1 + 0.6 && p[2] < f.zf + 0.6 && p[2] > f.zb - 0.6)) continue;
    const r0 = 0.45 + rb() * 0.25;
    b.blob(r0, { x: p[0], y: r0 * 0.7, z: p[2], sy: 0.85 }, { c: 0x3f8f3c, r: 0.9, p: P.leaves }, 1);
    for (let k = 0; k < 5; k++) b.sphere(0.06, { x: p[0] + (rb() - 0.5) * r0 * 1.4, y: r0 * (0.9 + rb() * 0.5), z: p[2] + r0 * 0.6 }, { c: [0xff9ec4, 0xffffff, 0xffd23f][k % 3] as number, r: 0.7 }, 6, 4);
  }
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
    env: [0x6fbcef, 0xe3f3fd, 0x6aa84c],
  };
}

/** Irregular flagstone outline (x, y) around the origin, radius about `r`. */
function stoneOutline(r: () => number, rad: number): [number, number][] {
  const n = 9 + Math.floor(r() * 3), pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.35;
    const k = rad * (0.82 + r() * 0.3);
    pts.push([Math.cos(a) * k * 1.12, Math.sin(a) * k * 0.86]);
  }
  return pts;
}

/**
 * Real grass blades over the visible lawn, spread evenly on the SCREEN (so the far lawn is as dense as the near one
 * and no blade is wasted where it would be a sub-pixel speck). Each clump is 2–4 tapered, bent blades shaded from a
 * dark root to a sunlit tip; together with the lawn's own pattern and relief this reads as a real lawn. They stay out
 * of every anchor's footprint and off the stones, and are short enough never to hide an object placed on the grass.
 */
function lawnBlades(b: Builder, w: World, avoid: (x: number, z: number) => boolean) {
  const r = rng('blades');
  // blade count follows the quality tier (GEO.meadow: 0 low · 160 medium · 650 high · 1000 ultra)
  const lite = GEO.meadow < 400;
  const n = GEO.meadow <= 0 ? 1200 : lite ? 2600 : 8500;
  const roots = [0x2f5a1f, 0x355f22, 0x3b6a26, 0x2c5320];
  const tips = [0x8cc456, 0x9ccc62, 0x7fb84c, 0xa8c866, 0x93c25a];
  const inFoot = (x: number, z: number) => w.frames.some((f) => f.type !== 'fence' && x > f.x0 - 0.18 && x < f.x1 + 0.18 && z < Math.max(f.zf, f.zb) + 0.18 && z > Math.min(f.zf, f.zb) - 0.18);
  let placed = 0;
  for (let i = 0; i < n * 3 && placed < n; i++) {
    const p = hitY(w.cam, -0.1 + r() * 1.2, 0.5 + r() * 0.58, 0);
    if (!p) continue;
    const [x, , z] = p;
    if (z > w.nearZ + 1.2 || inFoot(x, z) || avoid(x, z)) continue;
    placed++;
    const k = lite ? 2 : 2 + Math.floor(r() * 3);
    const dry = r() < 0.12;
    for (let j = 0; j < k; j++) {
      const a = r() * Math.PI * 2, d = r() * 0.035;
      const h = 0.05 + r() * 0.08;
      const tip = dry ? 0xb9b86a : tips[Math.floor(r() * tips.length)] as number;
      b.blade(x + Math.cos(a) * d, z + Math.sin(a) * d, h, 0.011 + r() * 0.01, (r() - 0.5) * 2.0, (r() - 0.35) * 0.9, roots[Math.floor(r() * roots.length)] as number, tip, 0.8, lite ? 2 : 3, 'shell');
    }
    // a few daisies and clover flowers
    if (r() < 0.05) {
      const fh = 0.1 + r() * 0.05;
      b.cylB(0.003, 0.004, fh, { x, z }, { c: 0x4e8a32, r: 0.9 }, 4);
      const yellow = r() < 0.3;
      // petals as one thin 8-sided disc and a domed heart: a few dozen triangles per flower
      b.cyl(0.019, 0.017, 0.003, { x, y: fh, z }, { c: yellow ? 0xffd23f : 0xfbfaf4, r: 0.6 }, 8);
      b.sphere(0.006, { x, y: fh + 0.003, z, sy: 0.6 }, { c: 0xf0b020, r: 0.6 }, 6, 3);
    }
  }
}

/** A clipped hedge from x0 to x1 along z: rounded blocks of leaves, slightly uneven, on a shaded base. */
function hedgeRow(b: Builder, x0: number, x1: number, z: number, h: number, r: () => number) {
  const leaf: Mat = { c: 0x3f7d33, r: 0.88, p: P.hedge };
  for (let x = x0; x < x1;) {
    const len = 2.2 + r() * 1.2, hh = h * (0.94 + r() * 0.1), d = 0.9 + r() * 0.15;
    b.box(len + 0.3, hh, d, { x: x + len / 2, y: hh / 2, z: z + (r() - 0.5) * 0.08 }, leaf, 0.26);
    x += len;
  }
}

/** A neighbour's house: clapboard walls, a tiled roof with eaves, framed windows that reflect the sky, door, chimney. */
function house(b: Builder, x: number, z: number, hw: number, hh: number, r: () => number) {
  const wallC = [0xf2e6cf, 0xdfe6ec, 0xe9d2b8, 0xd8e3d2, 0xf1dada][Math.floor(r() * 5)] as number;
  const roofC = [0x8c3d2c, 0x5b4636, 0x46505e][Math.floor(r() * 3)] as number;
  const trim: Mat = { c: 0xf7f5ef, r: 0.5 };
  const dd = 4.5;
  b.boxB(hw + 0.1, 0.35, dd + 0.1, { x, z }, { c: 0x9b9890, r: 0.9, p: P.asphalt });
  b.boxB(hw, hh, dd, { x, y: 0.3, z }, { c: wallC, r: 0.82, p: P.siding });
  for (const s of [-1, 1]) b.box(0.12, hh, 0.12, { x: x + s * (hw / 2 - 0.02), y: 0.3 + hh / 2, z: z + dd / 2 - 0.02 }, trim);
  b.box(hw + 0.1, 0.16, 0.14, { x, y: 0.3 + hh, z: z + dd / 2 }, trim);
  // gable roof: two tiled slopes with eaves, gable faces filled with siding
  const g = Math.min(hw * 0.32, 2.2), slope = Math.atan2(g, hw / 2), len = Math.hypot(hw / 2, g) + 0.45;
  b.extrude([[-hw / 2, 0], [hw / 2, 0], [0, g]], dd, { x, y: 0.3 + hh, z }, { c: wallC, r: 0.82, p: P.siding });
  for (const s of [-1, 1]) b.box(len, 0.12, dd + 0.6, { x: x + (s * hw) / 4 + s * 0.18, y: 0.3 + hh + g / 2 + 0.04, z, rz: -s * slope }, { c: roofC, r: 0.72, p: P.tiles });
  b.box(0.3, 0.14, dd + 0.62, { x, y: 0.3 + hh + g + 0.04, z }, { c: roofC, r: 0.7 });
  if (r() < 0.7) b.boxB(0.55, g + 0.8, 0.55, { x: x + hw * 0.22, y: 0.3 + hh + g * 0.3, z: z - 0.4 }, { c: 0xa0533c, r: 0.85, p: P.brick });
  // windows (and a door on some): white frame, sill, sky-reflecting glass split by mullions
  const glass: Mat = { c: 0x3a4b5c, r: 0.06, m: 0.15 };
  const zf = z + dd / 2;
  const nw = hw > 6 ? 3 : 2;
  const door = r() < 0.6 ? Math.floor(r() * nw) : -1;
  for (let i = 0; i < nw; i++) {
    const wx = x - hw / 2 + (hw * (i + 0.5)) / nw;
    if (i === door) {
      b.box(1.05, 2.15, 0.08, { x: wx, y: 0.3 + 1.075, z: zf + 0.02 }, trim);
      b.box(0.9, 2.05, 0.06, { x: wx, y: 0.3 + 1.03, z: zf + 0.05 }, { c: [0x2d4f6c, 0x7a2e2a, 0x35573f][Math.floor(r() * 3)] as number, r: 0.4 }, 0.01);
      continue;
    }
    const wy = 0.3 + hh * 0.56, ww = 1.05, wh = 1.25;
    b.box(ww + 0.14, wh + 0.14, 0.08, { x: wx, y: wy, z: zf + 0.02 }, trim);
    b.box(ww, wh, 0.04, { x: wx, y: wy, z: zf + 0.05 }, glass);
    b.box(0.05, wh, 0.03, { x: wx, y: wy, z: zf + 0.08 }, trim);
    b.box(ww, 0.05, 0.03, { x: wx, y: wy + wh * 0.1, z: zf + 0.08 }, trim);
    b.box(ww + 0.3, 0.06, 0.16, { x: wx, y: wy - wh / 2 - 0.08, z: zf + 0.07 }, trim);
    for (const s of [-1, 1]) b.box(0.4, wh + 0.1, 0.04, { x: wx + s * (ww / 2 + 0.3), y: wy, z: zf + 0.04 }, { c: roofC, r: 0.6, p: P.wood });
  }
}

/** A garden tree seen from afar: bark trunk and a crown of a few leafy masses, darker inside. */
function farTree(b: Builder, x: number, z: number, h: number, r: () => number) {
  b.cylB(0.18, 0.3, h * 0.45, { x, z }, { c: 0x5e4630, r: 0.95, p: P.bark }, 8);
  const cr = h * 0.3;
  const greens = [0x3c7a32, 0x4a8c3a, 0x356d2d, 0x56963f];
  b.blob(cr * 1.05, { x, y: h * 0.62, z: z - 0.2, sy: 1.1, ry: r() * 3 }, { c: 0x2c5a26, r: 0.9, p: P.hedge }, 2);
  for (let k = 0; k < 5; k++) {
    const a = r() * Math.PI * 2;
    b.blob(cr * (0.55 + r() * 0.25), { x: x + Math.cos(a) * cr * 0.6, y: h * (0.6 + r() * 0.25), z: z + Math.sin(a) * cr * 0.4 + 0.2, ry: r() * 3 }, { c: greens[Math.floor(r() * greens.length)] as number, r: 0.9, p: P.hedge }, 2);
  }
}

/**
 * The back yard: a mown lawn with real grass blades, a flagstone path to the shed, a clipped hedge behind the fence and
 * the neighbours' houses and gardens beyond. Late-afternoon sun (warm, long soft shadows) and a clear sky.
 */
function yard(b: Builder, w: World): Look {
  const far = -90, near = 5;
  b.quad(200, near - far, { y: 0, z: (far + near) / 2 }, { c: 0x5f9a3c, r: 0.9, p: P.lawn });
  // flagstone path from the front of the yard to the shed, each stone set in a ring of bare soil
  const pts: [number, number][] = [];
  for (let i = 0; i <= 9; i++) {
    const p = hitY(w.cam, 0.5 - i * 0.04, 1.0 - i * 0.045, 0);
    if (p) pts.push([p[0], p[2]]);
  }
  const r = rng('yard');
  const stones: [number, number, number][] = [];
  const stoneTones = [0xa89d8a, 0x9a8f7c, 0xb2a690, 0x8f8778];
  for (const [x0, z] of pts) {
    if (w.frames.some((f) => x0 > f.x0 - 0.3 && x0 < f.x1 + 0.3 && z < f.zf + 0.3 && z > f.zb - 0.3)) continue;
    const x = x0 + (r() - 0.5) * 0.2, rad = 0.38 + r() * 0.08, ry = (r() - 0.5) * 0.8;
    stones.push([x, z, rad]);
    b.cyl(rad * 1.18, rad * 1.22, 0.004, { x, y: 0.002, z, sz: 0.82, ry }, { c: 0x5b4630, r: 1, p: P.soil }, 14);
    b.extrude(stoneOutline(r, rad), 0.03, { x, y: 0.012, z, rx: -Math.PI / 2, rz: ry }, { c: stoneTones[Math.floor(r() * stoneTones.length)] as number, r: 0.78, p: P.stone }, 0.012);
  }
  lawnBlades(b, w, (x, z) => stones.some(([sx, sz, sr]) => Math.hypot((x - sx) / 1.12, (z - sz) / 0.9) < sr * 1.25));
  // a clipped hedge along the back and the neighbours' houses beyond
  const fz = (w.frames.find((f) => f.type === 'fence')?.zb ?? w.wallZ) - 0.75;
  hedgeRow(b, -42, 42, fz, 1.55, r);
  const hz = fz - 7.5;
  for (let x = -42; x < 42;) {
    const hw = 5.5 + r() * 3, hh = 3 + r() * 1.6;
    house(b, x + hw / 2, hz - r() * 3, hw, hh, r);
    x += hw + 2 + r() * 2.5;
  }
  // garden trees between and behind the houses
  for (let x = -60; x < 60; x += 4 + r() * 3) farTree(b, x, hz - 6 - r() * 8, 5 + r() * 3.5, r);
  return {
    sun: { dir: [-0.62, 0.78, 0.5], color: 0xffe4bd, intensity: 3.1 },
    hemi: { sky: 0xcfe5ff, ground: 0x5a7a3c, intensity: 0.85 },
    sky: [0x5ea9e8, 0xe4eff6], fog: { color: 0xdde9f1, near: 26, far: 105 }, exposure: 1.02,
    env: [0x7fbcec, 0xe6eef2, 0x55823a], envIntensity: 0.8, detail: true,
  };
}
