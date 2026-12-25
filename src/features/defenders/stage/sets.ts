/* Language Defenders — the five sets, composed from the kit. Each scenario is its own place: the
   ruined school at the last bell, an old graveyard under a huge moon, a neon back street, a
   chemistry plant that leaks and the broken arches of downtown at sunset. `near` holds what stands
   close to the board (it casts shadows); `far` holds the skyline behind the fence. */
import * as THREE from 'three';
import type { Bank, Fire, Puff, SkyLook } from './air';
import { K, SetGeo, block, bus, car, column, drum, lamp, loft, mat, pane, rng, rubble, skull, tank, tomb, tree, tuft, type Kind, type Rnd, type V } from './kit';

export interface Sign { text: string; color: number; p: V; w: number; yaw?: number; tilt?: number; flick?: number }
export interface Built { near: SetGeo; far: SetGeo; fires: Fire[]; puffs: Puff[]; banks: Bank[]; signs: Sign[]; door: V }
export interface Paint { wall: number; wall2: number; trim: number; roof: number; stone: number; bark: number; grass: number; lit: number; neon: number; moss: number; mossK: number; haze: number; hazeK: number; paving: number }

export const PAINTS: Record<string, Paint> = {
  dusk: { wall: 0x7a4f8e, wall2: 0x8a3f52, trim: 0x4a3468, roof: 0x4a2a6a, stone: 0x8a78a8, bark: 0x2e1a34, grass: 0x5a2f6a, lit: 0xffb648, neon: 0x39e6ff, moss: 0x3fae9a, mossK: 0.42, haze: 0x5e1a74, hazeK: 0.58, paving: 0x6a5a86 },
  grave: { wall: 0x5f7c8c, wall2: 0x4c6474, trim: 0x36485c, roof: 0x2c3e58, stone: 0x7896a2, bark: 0x1c2430, grass: 0x2f5a5c, lit: 0xffc060, neon: 0x39e6ff, moss: 0x57c890, mossK: 0.62, haze: 0x1b5266, hazeK: 0.66, paving: 0x4c6272 },
  neon: { wall: 0x4a4a78, wall2: 0x6a3654, trim: 0x2a3358, roof: 0x232a4a, stone: 0x58648e, bark: 0x181c34, grass: 0x26406a, lit: 0xffd08a, neon: 0xff3fd0, moss: 0x2a7a9a, mossK: 0.2, haze: 0x1a2468, hazeK: 0.6, paving: 0x38426c },
  toxic: { wall: 0x7a6a9c, wall2: 0x5c4c84, trim: 0x3c2f64, roof: 0x33255c, stone: 0x7a689e, bark: 0x22162e, grass: 0x4e7a2a, lit: 0xc8ff5a, neon: 0xb6ff3d, moss: 0x6a9a3a, mossK: 0.34, haze: 0x4c1f8c, hazeK: 0.62, paving: 0x54447c },
  ruins2: { wall: 0xb08a86, wall2: 0x9a6470, trim: 0x6a4a5c, roof: 0x5a3a58, stone: 0xb89a94, bark: 0x361c30, grass: 0x8a6a34, lit: 0xffa040, neon: 0xff5a8a, moss: 0xb88a3a, mossK: 0.34, haze: 0xc85a34, hazeK: 0.56, paving: 0x7c5f70 },
};

/** The scenarios the game has a set for. */
export const hasSet = (id: string): boolean => id in PAINTS;

export const SKIES: Record<string, SkyLook> = {
  dusk: { top: 0x1c0a40, mid: 0x8a1c78, hor: 0xff5a7a, cloud: 0x4a1466, lit: 0xff6a9a, moon: 0xff9ad0, moonAt: [0.42, 0.5], moonR: 1.85, stars: 0.5, clouds: 0.5 },
  grave: { top: 0x070a26, mid: 0x123a5c, hor: 0x2f9aa0, cloud: 0x0e1c40, lit: 0x4fb0c0, moon: 0xa8f4ec, moonAt: [0.36, 0.5], moonR: 2.2, stars: 0.8, clouds: 0.42 },
  neon: { top: 0x04061a, mid: 0x14185a, hor: 0x5a2a9a, cloud: 0x10143e, lit: 0x6a4ad0, moon: 0xbfd4ff, moonAt: [0.5, 0.66], moonR: 0.95, stars: 1, clouds: 0.3 },
  toxic: { top: 0x16062e, mid: 0x4a1a92, hor: 0x9ad03a, cloud: 0x2c1060, lit: 0x9ae04a, moon: 0xd8ff9a, moonAt: [-0.3, 0.58], moonR: 1.35, stars: 0.35, clouds: 0.66 },
  ruins2: { top: 0x5a1f72, mid: 0xf0603a, hor: 0xffd05a, cloud: 0x9a2a6a, lit: 0xffb45a, moon: 0xffe08a, moonAt: [0.38, 0.36], moonR: 2.1, stars: 0, clouds: 0.46, sun: true },
};

const NORTH = -3.35;
const rz = Math.PI / 2;

/** Curved paving kerb, tufts and loose stones: what makes the board sit in the ground instead of floating on it. */
function surround(g: SetGeo, r: Rnd, k: Paint): void {
  const kerb = (x: number, z: number, len: number, yaw: number) => { const c = new THREE.Color(k.paving).multiplyScalar(0.75 + r() * 0.5); g.box(len, 0.17 + r() * 0.05, 0.22, c, K.concrete, [x + (r() - 0.5) * 0.03, 0.03, z + (r() - 0.5) * 0.04], [(r() - 0.5) * 0.06, yaw + (r() - 0.5) * 0.07, (r() - 0.5) * 0.05]); };
  for (let x = -5.2; x < 4.4; x += 0.5) if (r() > 0.05) kerb(x, 3.42, 0.47, 0);
  for (let z = -3.1; z < 3.4; z += 0.5) if (r() > 0.05) kerb(-5.42, z, 0.47, rz);
  for (let x = 4.5; x < 7.0; x += 0.5) kerb(x, 3.72, 0.47, 0);
  for (let z = -3.4; z < 3.7; z += 0.5) if (Math.abs(z - 0.45) > 1.1) kerb(6.94, z, 0.47, rz);
  // a hairline of light around the play field
  for (const z of [-2.53, 2.53]) g.box(9.12, 0.03, 0.035, k.neon, K.plain, [0, 0.04, z], [0, 0, 0], 0.75);
  for (const x of [-4.545, 4.545]) g.box(0.035, 0.03, 5.06, k.neon, K.plain, [x, 0.04, 0], [0, 0, 0], 0.75);
  for (let i = 0; i < 90; i++) {
    const south = r() < 0.6, x = south ? -8 + r() * 17 : (r() < 0.3 ? -5.8 - r() * 0.8 : 7.3 + r() * 3), z = south ? 3.75 + Math.pow(r(), 1.5) * 4.5 : -3 + r() * 6.5;
    tuft(g, r, [x, -0.02, z], 0.22 + r() * 0.24, new THREE.Color(k.grass).multiplyScalar(0.6 + r() * 0.8).getHex());
  }
  for (let i = 0; i < 16; i++) { const x = -8 + r() * 17, z = 3.9 + r() * 3.6, s = 0.09 + r() * 0.16; const o = new THREE.DodecahedronGeometry(s, 0); g.add(o, new THREE.Color(k.stone).multiplyScalar(0.7), K.concrete, [x, s * 0.25, z], [r() * 3, r() * 3, r()], [1.3, 0.7, 1]); }
}

/** The pile of course books and the gamepad of the cover, one in each front corner. */
function keepsakes(g: SetGeo, signs: Sign[]): void {
  const spines: [string, number][] = [['C1', 0x7a2ad0], ['B2', 0x9a2a6a], ['B1', 0xb87a2a], ['A2', 0x2a5a9a], ['A1', 0x2a3a8a]];
  spines.forEach(([t, c], i) => {
    const y = 0.13 + i * 0.235, yaw = [0.12, -0.05, 0.2, 0.02, 0.26][i], w = [1.12, 1.06, 1.1, 0.98, 1.0][i];
    g.at([-5.05, y, 4.5], [0, yaw, 0], 1, () => {
      g.box(w, 0.03, 0.78, c, K.plain, [0, 0.1, 0]).box(w, 0.03, 0.78, c, K.plain, [0, -0.1, 0]).box(w, 0.23, 0.045, c, K.plain, [0, 0, 0.39]);
      g.box(w - 0.07, 0.17, 0.7, 0xf0dcb4, K.boards, [0, 0, -0.03]);
      for (const x of [-1, 1]) g.box(0.03, 0.235, 0.05, 0xf2c14a, K.plain, [x * w * 0.4, 0, 0.392]);
    });
    signs.push({ text: t, color: 0xffffff, p: [-5.05 + Math.sin(yaw) * 0.42, y, 4.5 + Math.cos(yaw) * 0.42], w: 0.34, yaw, flick: -1 });
  });
  g.at([5.35, 0.24, 4.45], [0.42, -0.35, 0.05], 0.95, () => {
    const D = 0x1b1430;
    const body: [number, number][] = [[-0.62, 0.22], [-0.3, 0.27], [0.3, 0.27], [0.62, 0.22], [0.78, -0.06], [0.76, -0.36], [0.62, -0.42], [0.42, -0.2], [-0.42, -0.2], [-0.62, -0.42], [-0.76, -0.36], [-0.78, -0.06]];
    g.slab(body, 0.2, D, K.plain, [0, 0, 0], [-rz, 0, 0], 0.05);
    g.slab(body.map(([x, y]) => [x * 1.045, y * 1.05]), 0.03, 0xff3fd0, K.plain, [0, -0.01, 0], [-rz, 0, 0], 0.008, [], 1.6);
    g.box(0.3, 0.05, 0.1, 0xff7ae0, K.plain, [-0.42, 0.14, -0.04], [0, 0, 0], 1.3).box(0.1, 0.05, 0.3, 0xff7ae0, K.plain, [-0.42, 0.14, -0.04], [0, 0, 0], 1.3);
    for (const [x, z, c] of [[0.42, -0.15, 0xffc93a], [0.54, -0.03, 0x39e6ff], [0.42, 0.09, 0x6dff8a], [0.3, -0.03, 0xff5a7a]] as [number, number, number][]) g.cyl(0.052, 0.052, 0.06, c, K.plain, [x, 0.14, z], [0, 0, 0], 12, 1.1);
    for (const x of [-0.17, 0.17]) g.cyl(0.1, 0.12, 0.05, 0x0c0818, K.plain, [x, 0.13, 0.08]).ball(0.09, 0x2c2248, K.plain, [x, 0.18, 0.08], [1, 0.5, 1]);
    const wire = [[0, 0.02, -0.28], [0.12, 0, -0.6], [0.5, -0.12, -0.75], [1.0, -0.2, -0.55], [1.7, -0.22, -0.7]].map((p) => new THREE.Vector3(...(p as V)));
    g.add(loft(new THREE.CatmullRomCurve3(wire).getPoints(16), Array(17).fill(0.03), 6), 0x0e0a18, K.plain);
  });
}

/** A gable roof with its triangular walls. Ridge along z. */
function gable(g: SetGeo, w: number, h: number, d: number, y: number, roof: number, wall: number, kind: Kind, over = 0.16): void {
  g.slab([[-w / 2, 0], [w / 2, 0], [0, h]], d - 0.04, wall, kind, [0, y, 0], [0, 0, 0], 0);
  const len = Math.hypot(w / 2, h) + over, a = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) {
    g.box(len, 0.07, d + over * 2, roof, K.shingle, [s * (w / 4 + Math.cos(a) * over * 0.5), y + h / 2 - Math.sin(a) * over * 0.5 + 0.03, 0], [0, 0, -s * a]);
    g.box(len, 0.1, 0.05, wall, K.plain, [s * (w / 4 + Math.cos(a) * over * 0.5), y + h / 2 - Math.sin(a) * over * 0.5, d / 2 + over], [0, 0, -s * a]);
  }
  g.box(0.12, 0.09, d + over * 2 + 0.04, roof, K.metal, [0, y + h + 0.06, 0]);
}
const spire = (g: SetGeo, w: number, h: number, y: number, c: number, lean = 0, kind: Kind = K.shingle) => { const o = new THREE.ConeGeometry(w * 0.7071, h, 4, 5); const p = o.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getY(i) + h / 2) / h; const k = 1 - 0.32 * Math.sin(u * Math.PI); p.setX(i, p.getX(i) * k + lean * u * u); p.setZ(i, p.getZ(i) * k); } o.computeVertexNormals(); g.add(o, c, kind, [0, y + h / 2, 0], [0, Math.PI / 4, 0]); };
/** A door with its frame, facing +z. */
function door(g: SetGeo, x: number, z: number, w: number, h: number, k: Paint, light = 1.5): void {
  g.add(new THREE.PlaneGeometry(w, h), k.lit, K.lit, [x, h / 2 + 0.02, z + 0.015], [0, 0, 0], 1, light);
  for (const s of [-1, 1]) g.box(0.07, h + 0.05, 0.08, k.trim, K.plain, [x + s * (w / 2 + 0.03), h / 2, z + 0.03]);
  g.box(w + 0.2, 0.08, 0.1, k.trim, K.plain, [x, h + 0.05, z + 0.03]);
}
/** Runs `draw` facing each side wall of a w×d building (front, right, back, left) so windows can be hung on it. */
const sides = (g: SetGeo, w: number, d: number, which: number[], draw: (side: number, width: number) => void) => { for (const s of which) g.at([s === 1 ? w / 2 : s === 3 ? -w / 2 : 0, 0, s === 0 ? d / 2 : s === 2 ? -d / 2 : 0], [0, s * rz, 0], 1, () => draw(s, s % 2 ? d : w)); };

/* ------------------------------------------------------------------ what the player defends */

function homestead(id: string, g: SetGeo, r: Rnd, k: Paint, b: Built): void {
  const at: V = [-8.15, 0, -1.9], yaw = 0.92;
  const world = (x: number, y: number, z: number): V => { const v = new THREE.Vector3(x, y, z).applyMatrix4(mat(at, [0, yaw, 0])); return [v.x, v.y, v.z]; };
  b.door = world(0.5, 1.0, 1.9);
  g.at(at, [0, yaw, 0], 1, () => {
    if (id === 'grave') {                                                    // an old chapel
      const w = 2.3, h = 1.9, d = 2.9;
      g.box(w, h, d, k.wall, K.stone, [0, h / 2, 0]).box(w + 0.18, 0.2, d + 0.18, k.trim, K.stone, [0, 0.1, 0]);
      gable(g, w, 1.75, d, h, k.roof, k.wall, K.stone, 0.12);
      for (const s of [-1, 1]) for (const z of [-0.9, 0.05, 1.0]) { g.box(0.26, 1.35, 0.24, k.wall, K.stone, [s * (w / 2 + 0.1), 0.67, z]).box(0.3, 0.09, 0.28, k.trim, K.stone, [s * (w / 2 + 0.1), 1.38, z], [0, 0, -s * 0.5]); }
      const lancet = (x: number, y: number, z: number, ww: number, hh: number, glow: number) => {
        const pt = (q: number): [number, number][] => [[-ww * q, 0], [ww * q, 0], [ww * q, hh * 0.6], [ww * q * 0.62, hh * 0.83], [0, hh * (q > 0.5 ? 1.06 : 1)], [-ww * q * 0.62, hh * 0.83], [-ww * q, hh * 0.6]];
        const o = new THREE.ShapeGeometry(new THREE.Shape(pt(0.5).map(([a, c]) => new THREE.Vector2(a, c)))), uv = o.attributes.uv, p = o.attributes.position;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ww + 0.5, p.getY(i) / hh);
        g.add(o, k.lit, K.lit, [x, y, z + 0.02], [0, 0, 0], 1, glow);
        g.slab(pt(0.66), 0.07, k.trim, K.concrete, [x, y, z + 0.03], [0, 0, 0], 0.01, [pt(0.5).reverse()]);
      };
      sides(g, w, d, [3, 1], (_s, ww) => { for (const x of [-0.43, 0.52]) lancet(x * (ww / 2.9) * 1.1, 0.55, 0, 0.34, 0.98, 1.5); });
      sides(g, w, d, [0], () => {
        g.slab([[-0.5, 0], [0.5, 0], [0.5, 0.95], [0.3, 1.3], [0, 1.48], [-0.3, 1.3], [-0.5, 0.95]], 0.16, k.trim, K.stone, [0, 0, 0.06], [0, 0, 0], 0.02, [[[-0.33, 0.02], [-0.33, 0.9], [-0.18, 1.14], [0, 1.26], [0.18, 1.14], [0.33, 0.9], [0.33, 0.02]]]);
        g.box(0.64, 1.12, 0.05, 0x4a2c20, K.boards, [0, 0.56, 0.03]);
        const rose = new THREE.CircleGeometry(0.33, 20); g.add(rose, k.lit, K.lit, [0, 2.32, 0.03], [0, 0, 0], 1, 1.9).add(new THREE.TorusGeometry(0.35, 0.05, 6, 24), k.trim, K.concrete, [0, 2.32, 0.03]);
        for (let i = 0; i < 4; i++) g.bar([Math.cos(i * 0.785) * 0.33, 2.32 + Math.sin(i * 0.785) * 0.33, 0.05], [-Math.cos(i * 0.785) * 0.33, 2.32 - Math.sin(i * 0.785) * 0.33, 0.05], 0.016, k.trim, K.plain, 4);
        for (let i = 0; i < 3; i++) g.box(1.5 - i * 0.2, 0.1, 0.7 - i * 0.2, k.stone, K.stone, [0, 0.05 + i * 0.09, 0.32 - i * 0.05]);
      });
      g.at([-w / 2 + 0.1, 0, d / 2 - 0.3], [0, 0, -0.02], 1, () => {         // bell tower
        g.box(1.0, 3.1, 1.0, k.wall, K.stone, [0, 1.55, 0]).box(1.14, 0.12, 1.14, k.trim, K.stone, [0, 3.1, 0]).box(1.12, 0.1, 1.12, k.trim, K.stone, [0, 1.95, 0]);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.2, 0.72, 0.2, k.wall, K.stone, [x * 0.38, 3.5, z * 0.38]);
        g.add(new THREE.LatheGeometry([[0.25, -0.05], [0.2, -0.02], [0.15, 0.12], [0.1, 0.28], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xc08a3a, K.metal, [0, 3.45, 0]);
        g.box(1.1, 0.1, 1.1, k.trim, K.stone, [0, 3.9, 0]); spire(g, 1.12, 1.5, 3.93, k.roof, 0.1);
        g.box(0.05, 0.5, 0.05, 0x1a1a24, K.metal, [0.1, 5.55, 0]).box(0.28, 0.05, 0.05, 0x1a1a24, K.metal, [0.1, 5.62, 0]);
        sides(g, 1, 1, [0, 3], () => lancet(0, 2.25, 0, 0.24, 0.62, 1.3));
      });
      return;
    }
    if (id === 'neon') {                                                     // the corner building where class is on
      const w = 2.9, h = 3.3, d = 2.6;
      g.box(w, h, d, k.wall2, K.brick, [0, h / 2, 0]).box(w + 0.16, 0.14, d + 0.16, k.trim, K.concrete, [0, h, 0]).box(w + 0.06, 0.22, d + 0.06, k.wall2, K.brick, [0, h + 0.16, 0]).box(w + 0.1, 0.12, d + 0.1, k.trim, K.concrete, [0, 1.22, 0]);
      sides(g, w, d, [0, 3], (s, ww) => {
        for (const y of [1.78, 2.62]) for (let i = 0; i < 3; i++) pane(g, (i - 1) * ww * 0.31, y, 0, 0.44, 0.58, (i + s + (y > 2 ? 1 : 0)) % 3 ? k.lit : null, k.trim, 1.5);
        for (let i = 0; i <= 3; i++) g.box(0.14, h, 0.07, k.wall2, K.brick, [(i / 3 - 0.5) * (ww - 0.14), h / 2, 0.03]);
        // shop front with a striped awning
        if (s === 0) { door(g, 0.75, 0.02, 0.5, 0.95, k, 1.7); pane(g, -0.4, 0.62, 0.02, 1.35, 0.78, 0x7af0ff, 0x1a1c34, 1.2); }
        else pane(g, 0, 0.62, 0.02, 1.7, 0.78, 0x7af0ff, 0x1a1c34, 1.1);
        for (let i = 0; i < 8; i++) g.box(ww / 8 - 0.005, 0.035, 0.56, i % 2 ? 0xf0e6ff : 0xc02a7a, K.cloth, [(i - 3.5) * ww / 8, 1.16, 0.3], [0.5, 0, 0]);
      });
      const f = world(-0.1, 2.24, d / 2 + 0.16); b.signs.push({ text: 'CLASS IS ON', color: 0x39d9ff, p: f, w: 2.3, yaw });
      const l = world(-w / 2 - 0.18, 2.22, 0); b.signs.push({ text: 'ABC', color: 0xb6ff3d, p: l, w: 1.15, yaw: yaw - rz });
      tank(g, r, [0.5, h + 0.24, -0.4], 0.62);
      g.box(0.5, 0.32, 0.4, 0x5a6078, K.metal, [-0.8, h + 0.42, 0.3]); g.cyl(0.05, 0.05, 1.0, 0x3a3f58, K.metal, [-1.1, h + 0.7, -0.6]);
      return;
    }
    if (id === 'toxic') {                                                    // the laboratory
      const w = 2.9, h = 1.75, d = 2.5;
      g.box(w, h, d, k.wall, K.concrete, [0, h / 2, 0]).box(w + 0.2, 0.16, d + 0.2, k.trim, K.concrete, [0, h, 0]).box(w + 0.14, 0.26, d + 0.14, k.trim, K.concrete, [0, 0.13, 0]);
      for (let i = 0; i < 9; i++) for (const s of [0, 3]) sides(g, w, d, [s], (_q, ww) => g.box(ww / 18, 0.12, 0.02, 0xf2c81a, K.paint, [(i - 4) * ww / 9, 0.36, 0.005], [0, 0, 0.5]));
      sides(g, w, d, [0, 3], (s, ww) => {
        for (let i = 0; i < 2; i++) { const x = s ? (i - 0.5) * ww * 0.5 : (i - 1) * 0.72 - 0.12; g.add(new THREE.CircleGeometry(0.25, 22), k.lit, K.lit, [x, 1.12, 0.03], [0, 0, 0], 1, 1.9).add(new THREE.TorusGeometry(0.28, 0.055, 7, 24), 0x8a8aa0, K.metal, [x, 1.12, 0.03]); for (let q = 0; q < 8; q++) g.ball(0.02, 0xb0b0c0, K.metal, [x + Math.cos(q * 0.785) * 0.285, 1.12 + Math.sin(q * 0.785) * 0.285, 0.08], 1, 0, 6); }
        if (!s) { door(g, 0.85, 0.02, 0.62, 1.1, k, 1.6); g.box(0.8, 0.05, 0.4, k.trim, K.metal, [0.85, 1.3, 0.2]); }
      });
      // glass dome full of something that should not glow
      g.cyl(0.92, 0.98, 0.2, 0x8a8aa0, K.metal, [-0.15, h + 0.17, 0.1], [0, 0, 0], 26);
      g.add(new THREE.SphereGeometry(0.82, 26, 12, 0, 6.29, 0, rz), 0x8aea3a, K.plain, [-0.15, h + 0.26, 0.1], [0, 0, 0], [1, 1.12, 1], 0.34);
      for (let i = 0; i < 8; i++) { const a = i * 0.785, pts = Array.from({ length: 7 }, (_, q) => { const u = q / 6 * rz; return new THREE.Vector3(Math.cos(a) * Math.cos(u) * 0.86 - 0.15, h + 0.26 + Math.sin(u) * 0.96, Math.sin(a) * Math.cos(u) * 0.86 + 0.1); }); g.add(loft(pts, Array(7).fill(0.028), 5), 0x6a6a84, K.metal); }
      g.ball(0.11, 0x8a8aa0, K.metal, [-0.15, h + 1.26, 0.1]).cyl(0.015, 0.02, 0.7, 0x6a6a84, K.metal, [-0.15, h + 1.6, 0.1]).ball(0.05, 0xff3a5a, K.plain, [-0.15, h + 1.96, 0.1], 1, 2.4, 8);
      for (const [x, z, hh] of [[1.12, -0.7, 2.6], [1.12, -0.1, 2.1]]) { g.cyl(0.17, 0.19, hh, 0x7a7090, K.metal, [x, h + hh / 2, z], [0, 0, 0], 14); g.add(new THREE.TorusGeometry(0.18, 0.035, 6, 16), 0x4a4060, K.metal, [x, h + hh, z], [rz, 0, 0]); const t = world(x, h + hh + 0.1, z); b.puffs.push({ p: t, k: 0.42, rise: 3.2, op: 0.4, n: 5, c: new THREE.Color(0x8ad03a) }); }
      const pipe = new THREE.CatmullRomCurve3([[-1.45, 0.75, 0.6], [-1.75, 0.8, 0.6], [-1.85, 1.0, 0.6], [-1.85, 1.9, 0.6], [-1.7, 2.1, 0.55], [-0.95, 2.12, 0.45]].map((p) => new THREE.Vector3(...(p as V)))).getPoints(20);
      g.add(loft(pipe, pipe.map(() => 0.1), 10), 0x9a8ab0, K.metal);
      return;
    }
    if (id === 'ruins2') {                                                   // the last portico standing
      const w = 3.0, h = 1.95, d = 2.3;
      g.box(w, h, d, k.wall, K.stone, [0, h / 2, -0.2]);
      for (let i = 0; i < 3; i++) g.box(w + 0.7 - i * 0.22, 0.12, 1.5 - i * 0.24, k.stone, K.stone, [0, 0.06 + i * 0.11, d / 2 + 0.32 - i * 0.06]);
      for (let i = 0; i < 4; i++) g.at([(i - 1.5) * 0.86, 0.33, d / 2 + 0.42], [0, 0, 0], 1, () => column(g, r, [0, 0, 0], 1.25, 0.125, k.stone));
      g.box(w + 0.36, 0.28, 0.95, k.stone, K.stone, [0, h + 0.2, d / 2 + 0.2]).box(w + 0.5, 0.1, 1.1, k.trim, K.stone, [0, h + 0.39, d / 2 + 0.2]);
      g.slab([[-w / 2 - 0.2, 0], [w / 2 - 0.35, 0], [w / 2 - 0.55, 0.32], [w / 2 - 0.95, 0.42], [0.1, 0.92], [-0.12, 0.92]], 0.6, k.stone, K.stone, [0, h + 0.44, d / 2 + 0.2], [0, 0, 0], 0.03);
      g.add(new THREE.CircleGeometry(0.2, 18), k.lit, K.lit, [-0.12, h + 0.8, d / 2 + 0.54], [0, 0, 0], 1, 1.8).add(new THREE.TorusGeometry(0.22, 0.04, 6, 20), k.trim, K.concrete, [-0.12, h + 0.8, d / 2 + 0.53]);
      sides(g, w, d, [0], () => { g.at([0, 0.33, -0.2], [0, 0, 0], 1, () => door(g, 0, 0, 0.6, 1.2, k, 1.9)); for (const x of [-0.95, 0.95]) pane(g, x, 1.1, -0.2, 0.36, 0.7, k.lit, k.trim, 1.4); });
      sides(g, w, d, [3], (_s, ww) => { for (let i = 0; i < 3; i++) pane(g, (i - 1) * ww * 0.3 - 0.2, 1.15, 0, 0.36, 0.78, i === 1 ? null : k.lit, k.trim, 1.5); });
      for (let i = 0; i < 7; i++) g.box(0.5, 0.3 + r() * 0.75, 0.3, k.wall, K.stone, [(i - 3) * 0.44, h + 0.2, -d / 2 - 0.1]);
      g.at([-w / 2 - 0.4, 0, 0.8], [0, 0, 0], 1, () => rubble(g, r, [0, 0, 0], 0.9, k.stone, K.stone, 10));
      const t = world(0.9, h + 0.6, -0.4); b.fires.push({ p: t, k: 0.75 }); b.puffs.push({ p: [t[0], t[1] + 0.5, t[2] - 0.1], k: 0.55, rise: 3, op: 0.4, n: 4, c: new THREE.Color(0x3a1a2a) });
      return;
    }
    /* dusk: the crooked schoolhouse of the cover */
    const w = 2.7, h = 1.85, d = 2.3;
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 1]]) g.box(0.26, 0.3, 0.26, k.stone, K.stone, [x * (w / 2 - 0.1), 0.12, z * (d / 2 - 0.1)]);
    g.at([0, 0.22, 0], [0, 0, 0.022], 1, () => {
      g.box(w, h, d, k.wall, K.boards, [0, h / 2, 0]).box(w + 0.12, 0.12, d + 0.12, k.trim, K.plain, [0, 0.02, 0]);
      for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.12, h, 0.12, k.trim, K.plain, [x * w / 2, h / 2, z * d / 2]);
      gable(g, w, 1.75, d, h, k.roof, k.wall, K.boards, 0.2);
      sides(g, w, d, [0], () => {
        door(g, 0.62, 0, 0.52, 1.05, k, 1.5); pane(g, -0.55, 0.98, 0, 0.62, 0.74, k.lit, k.trim, 1.9);
        pane(g, 0, h + 0.62, 0, 0.5, 0.6, k.lit, k.trim, 2.1); g.box(0.62, 0.05, 0.12, k.trim, K.plain, [0, h + 1.0, 0.06], [0, 0, 0.05]);
        for (const s of [-1, 1]) { g.box(0.2, 0.7, 0.04, 0x3a2650, K.boards, [-0.55 + s * 0.45, 0.96 - (s > 0 ? 0.05 : 0), 0.05], [0, 0, s > 0 ? 0.16 : 0.02]); }
        // porch: posts, a sagging roof, two steps
        g.box(1.5, 0.12, 0.8, k.trim, K.boards, [0.62, 0.0, 0.42]).box(1.1, 0.1, 0.3, k.trim, K.boards, [0.62, -0.12, 0.92]);
        for (const x of [-0.05, 1.3]) { g.box(0.09, 1.25, 0.09, k.trim, K.plain, [x, 0.62, 0.74], [0, 0, x > 1 ? 0.05 : -0.03]); }
        g.box(1.75, 0.07, 1.0, k.roof, K.shingle, [0.62, 1.36, 0.46], [0.3, 0, -0.04]);
      });
      sides(g, w, d, [3], (_s, ww) => { pane(g, -ww * 0.22, 0.98, 0, 0.5, 0.74, k.lit, k.trim, 1.7); pane(g, ww * 0.25, 0.98, 0, 0.5, 0.74, null, k.trim); for (const a of [0.4, -0.35]) g.box(0.8, 0.11, 0.035, 0x6a4a5c, K.boards, [ww * 0.25, 0.98 + a * 0.3, 0.06], [0, 0, a]); });
      // chimney and bell tower, neither quite straight
      g.box(0.34, 1.5, 0.34, k.wall2, K.brick, [0.85, h + 1.05, -0.5], [0, 0, -0.07]).box(0.44, 0.1, 0.44, k.trim, K.concrete, [0.9, h + 1.82, -0.5], [0, 0, -0.07]);
      g.at([-0.72, h + 0.55, 0.1], [0, 0, 0.07], 1, () => {
        g.box(0.92, 1.15, 0.92, k.wall, K.boards, [0, 0.55, 0]).box(1.04, 0.08, 1.04, k.trim, K.plain, [0, 1.14, 0]);
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.box(0.1, 0.66, 0.1, k.trim, K.plain, [x * 0.38, 1.48, z * 0.38]);
        g.add(new THREE.LatheGeometry([[0.26, -0.08], [0.21, -0.04], [0.15, 0.12], [0.1, 0.28], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0xd09a3a, K.metal, [0, 1.42, 0], [0, 0, 0.18]);
        g.box(1.04, 0.08, 1.04, k.trim, K.plain, [0, 1.82, 0]); spire(g, 1.16, 1.35, 1.85, k.roof, 0.2);
        g.cyl(0.012, 0.016, 0.42, 0x1a1424, K.metal, [0.2, 3.35, 0]); g.slab([[-0.2, 0], [0.06, 0.05], [0.06, 0.09], [0.24, 0], [0.06, -0.09], [0.06, -0.05]], 0.02, 0x1a1424, K.metal, [0.2, 3.42, 0], [0, 0.5, 0], 0);
        sides(g, 0.92, 0.92, [0, 3], () => { g.add(new THREE.CircleGeometry(0.25, 22), 0xfff0c8, K.plain, [0, 0.62, 0.03], [0, 0, 0], 1, 1.1).add(new THREE.TorusGeometry(0.27, 0.04, 6, 22), k.trim, K.plain, [0, 0.62, 0.03]); g.box(0.03, 0.17, 0.01, 0x140a1e, K.plain, [0.03, 0.69, 0.045], [0, 0, -0.35]).box(0.03, 0.12, 0.01, 0x140a1e, K.plain, [-0.05, 0.6, 0.045], [0, 0, 1.1]); });
      });
    });
    const c = world(0.95, 4.2, -0.5); b.puffs.push({ p: c, k: 0.35, rise: 2.4, op: 0.32, n: 4, c: new THREE.Color(0x4a2050) });
  });
}

/* ------------------------------------------------------------------ the skylines */

/** Height allowed at x: tall at the sides, low where the moon hangs. */
const dip = (x: number, at: number, w: number, low: number) => low + (1 - low) * THREE.MathUtils.smoothstep(Math.abs(x - at), w * 0.45, w);
function street(g: SetGeo, r: Rnd, k: Paint, z: number, hMin: number, hMax: number, span: number, at: number, w: number, low: number, kinds: Kind[], ruin: number, litK: number, detail: boolean, gap = 0.5): void {
  let x = -span;
  while (x < span) {
    const bw = 1.1 + r() * 1.5, kind = kinds[(r() * kinds.length) | 0], cx = x + bw / 2;
    const h = (hMin + r() * (hMax - hMin)) * dip(cx, at, w, low);
    if (h > 0.4) block(g, r, { x: cx, z: z - r() * 0.7, w: bw, h, d: 1.1 + r() * 0.5, wall: kind === K.brick ? k.wall2 : k.wall, trim: k.trim, lit: k.lit, kind, litK, ruin: r() < ruin * 1.3 ? ruin : 0, detail });
    x += bw + r() * gap;
  }
}


/** What lies past both ends of the skyline: it only comes into view when the player turns the yard. */
function wings(id: string, g: SetGeo, k: Paint, b: Built, mist: THREE.Color): void {
  const r = rng(404);
  for (const s of [-1, 1]) {
    if (id === 'grave') {
      for (let i = 0; i < 5; i++) g.add(new THREE.SphereGeometry(2.4, 12, 7), k.wall2, K.cloth, [s * (17.5 + i * 3.4 + r()), -1.5, -11.0 - r()], [0, 0, 0], [1.5, 0.8 + r() * 0.3, 0.7]);
      for (let i = 0; i < 12; i++) tomb(g, r, [s * (12.5 + r() * 15), -0.05, -4.8 - r() * 4.5], (r() * 5) | 0, k.stone, k.neon, 0, 0.9 + r() * 0.35);
      tree(g, r, [s * 14.5, 0, -6.4], 3.6, k.bark, s * 0.2); tree(g, r, [s * 21, 0, -7.6], 4.2, k.bark, -s * 0.2);
    } else {
      for (const [z, lo, hi, detail] of [[-7.8, 1.0, 1.9, true], [-10.4, 1.8, 3.2, false]] as [number, number, number, boolean][]) {
        for (let x = 15.4; x < 32;) {
          const w = 1.3 + r() * 1.7, brick = r() < 0.5;
          block(g, r, { x: s * (x + w / 2), z: z - r() * 0.7, w, h: lo + r() * (hi - lo), d: 1.2, wall: brick ? k.wall2 : k.wall, trim: k.trim, lit: k.lit, kind: brick && id !== 'toxic' ? K.brick : K.concrete, litK: 0.34, ruin: id !== 'neon' && r() < 0.5 ? 0.4 : 0, detail });
          x += w + r() * 0.5;
        }
      }
      tree(g, r, [s * 15.5, 0, -5.2], 3.4, k.bark, s * 0.2);
    }
    for (let i = 0; i < 3; i++) b.banks.push({ p: [s * (19 + i * 5), 0.6, -6.6 - i * 1.1], w: 9, h: 1.7, v: s * 0.12, op: 0.42, c: mist });
  }
}

export function compose(id: string, r: Rnd, ground: number): Built {
  const near = new SetGeo(), far = new SetGeo(), k = PAINTS[id];
  const b: Built = { near, far, fires: [], puffs: [], banks: [], signs: [], door: [-6.2, 1, 0] };
  const hz = new THREE.Color(k.haze), smoke = new THREE.Color(0x0e0914).lerp(hz, 0.3);
  surround(near, r, k); keepsakes(near, b.signs); homestead(id, near, r, k, b); far.box(90, 0.04, 8.6, ground, K.concrete, [0, -0.06, -8.3]);     // up to the sky and no further
  const burn = (x: number, z: number, s: number) => {                        // a drum set alight among the rubble
    const y = 0.62 * s; far.at([x, 0, z], [0, r() * 6, 0], s * 1.25, () => drum(far, [0, 0, 0], 0x5a3a34)); rubble(far, r, [x, 0, z + 0.15], 0.8 * s, k.trim, K.concrete, 7);
    b.fires.push({ p: [x, y, z], k: s }); b.puffs.push({ p: [x, y + 0.6 * s, z - 0.1], k: 0.75 * s, rise: 4.4, op: 0.5, n: 5, c: smoke });
  };
  const barrelFire = (x: number, z: number, s = 0.8) => { near.at([x, 0, z], [0, r() * 6, 0], 1, () => drum(near, [0, 0, 0], 0x5a3a34)); b.fires.push({ p: [x, 0.5, z], k: s }); b.puffs.push({ p: [x, 1.0, z - 0.1], k: 0.5 * s, rise: 3.4, op: 0.4, n: 4, c: smoke }); };
  const graves = (list: [number, number, number][]) => { for (const [x, z, kind] of list) tomb(near, r, [x, -0.05, z], kind, k.stone, k.neon, x > 7 ? -0.6 : 0, 0.92); };

  // the sides of the yard are the same everywhere: graves, a lamp and dead trees framing the board
  graves([[8.9, -2.1, 5], [9.2, 2.5, 2], [8.15, 3.9, 1]]);
  graves([[-8.7, 4.4, 0], [7.9, 6.2, 4], [-3.2, 6.9, 1], [2.8, 7.4, 2]]);           // only tall phones see these
  lamp(near, [4.62, 0, -3.62], 1.85, -1, 0xffe0a0, 0.03); lamp(near, [-5.35, 0, -3.55], 1.8, 1, 0xffe0a0, -0.05);

  if (id === 'dusk') {
    graves([[-3.9, NORTH - 0.6, 0], [-2.7, NORTH - 0.75, 2], [0.4, NORTH - 0.6, 5], [1.5, NORTH - 0.85, 1], [3.3, NORTH - 0.65, 0], [7.4, NORTH - 0.6, 2], [9.4, NORTH - 0.8, 1]]);
    tree(near, r, [-1.3, 0, NORTH - 1.1], 2.9, k.bark, 0.18); tree(near, r, [8.4, 0, NORTH - 0.9], 4.2, k.bark, -0.25); tree(near, r, [-10.6, 0, NORTH - 0.6], 4.6, k.bark, 0.3);
    bus(far, [5.7, 0.1, -5.25], [0, -0.42, 0.1], k.lit); car(far, r, [1.6, 0, -5.1], 0.5, 0x9a2f3a, 0, 1.4); car(far, r, [-3.1, 0, -5.3], 2.7, 0x2f6a8a, 0.06); car(far, r, [10.4, 0, -5.6], 0.2, 0x7a7486, 0);
    // the big school, half gone, its clock stopped at the last bell
    far.at([-4.1, 0, -8.3], [0, 0.1, 0], 1, () => {
      block(far, r, { x: 1.9, z: 0, w: 2.9, h: 1.75, d: 1.3, wall: k.wall2, trim: k.trim, lit: k.lit, kind: K.brick, litK: 0.55, ruin: 0.35, yaw: 0, detail: true, cell: 0.46 });
      block(far, r, { x: -1.9, z: 0, w: 2.6, h: 1.95, d: 1.3, wall: k.wall2, trim: k.trim, lit: k.lit, kind: K.brick, litK: 0.6, ruin: 0, yaw: 0, detail: true, cell: 0.46 });
      far.box(1.0, 3.0, 1.0, k.wall2, K.brick, [0, 1.5, 0.35]).box(1.14, 0.1, 1.14, k.trim, K.concrete, [0, 2.0, 0.35]).box(1.18, 0.12, 1.18, k.trim, K.concrete, [0, 3.0, 0.35]);
      far.add(new THREE.CircleGeometry(0.34, 26), 0xfff0c0, K.plain, [0, 2.5, 0.87], [0, 0, 0], 1, 1.5).add(new THREE.TorusGeometry(0.36, 0.05, 6, 26), k.trim, K.plain, [0, 2.5, 0.87]);
      far.box(0.035, 0.24, 0.01, 0x12081c, K.plain, [0.05, 2.59, 0.885], [0, 0, -0.5]).box(0.035, 0.17, 0.01, 0x12081c, K.plain, [-0.07, 2.47, 0.885], [0, 0, 1.2]);
      far.at([0, 0, 0.35], [0, 0, 0], 1, () => spire(far, 1.2, 1.15, 3.05, k.roof, 0.1));
      pane(far, 0, 1.45, 0.85, 0.42, 0.62, k.lit, k.trim, 1.6); door(far, 0, 0.85, 0.5, 0.85, k, 1.3);
    });
    street(far, r, k, -7.4, 0.8, 1.7, 15, 3.2, 6.2, 0.45, [K.brick, K.boards], 0.45, 0.3, true, 0.9);
    street(far, r, k, -9.8, 1.6, 2.9, 17, 4.4, 5.5, 0.35, [K.concrete, K.brick], 0.4, 0.34, false, 0.5);
    burn(3.2, -5.0, 0.85); burn(-6.5, -5.3, 0.9); burn(9.2, -6.0, 1.1); barrelFire(6.0, NORTH - 0.75);
  } else if (id === 'grave') {
    graves([[-4.2, NORTH - 0.55, 2], [-3.1, NORTH - 0.7, 0], [-1.7, NORTH - 0.6, 5], [-0.5, NORTH - 0.8, 3], [0.8, NORTH - 0.6, 1], [2.1, NORTH - 0.75, 0], [3.4, NORTH - 0.6, 2], [5.6, NORTH - 0.7, 5], [7.0, NORTH - 0.6, 3], [8.6, NORTH - 0.8, 0]]);
    for (let i = 0; i < 46; i++) { const z = -5.0 - Math.pow(r(), 0.8) * 5.2; tomb(far, r, [(-12 + r() * 24) * (1 + (-z - 5) * 0.05), -0.05, z], (r() * 5) | 0, k.stone, k.neon, 0, 0.85 + r() * 0.35); }
    tree(near, r, [-2.4, 0, NORTH - 1.4], 3.2, k.bark, -0.2); tree(near, r, [8.9, 0, NORTH - 0.7], 4.6, k.bark, -0.3); tree(near, r, [-10.6, 0, NORTH - 0.6], 4.8, k.bark, 0.3); tree(far, r, [6.4, 0, -8.6], 3.3, k.bark, 0.2); tree(far, r, [-7.4, 0, -8.8], 3.6, k.bark, 0.1);
    const crypt = (x: number, z: number, s: number, yaw: number) => far.at([x, 0, z], [0, yaw, 0], s, () => {
      far.box(1.9, 1.15, 1.6, k.stone, K.stone, [0, 0.57, 0]).box(2.15, 0.14, 1.85, k.trim, K.stone, [0, 0.07, 0]).box(2.1, 0.13, 1.8, k.trim, K.stone, [0, 1.2, 0]);
      far.slab([[-1.05, 0], [1.05, 0], [0, 0.62]], 1.75, k.stone, K.stone, [0, 1.27, 0], [0, 0, 0], 0.03);
      for (const q of [-1, 1]) for (const w of [0.42, 0.8]) column(far, r, [q * w, 0.1, 0.92], 0.72, 0.075, k.stone);
      far.box(0.52, 0.86, 0.04, 0x10161e, K.metal, [0, 0.5, 0.81]); for (let i = 0; i < 5; i++) far.bar([-0.2 + i * 0.1, 0.1, 0.85], [-0.2 + i * 0.1, 0.9, 0.85], 0.012, 0x2a3440, K.metal, 4);
      skull(far, [0, 1.48, 0.9], 0.3, k.stone, k.neon, 1.6);
    });
    crypt(3.9, -6.2, 1.05, -0.12); crypt(-4.8, -6.6, 1.1, 0.16); crypt(9.8, -7.2, 1.2, -0.3);
    // the angel that watches the middle path
    far.at([0.5, 0, -6.4], [0, 0, 0], 1.0, () => {
      far.box(0.9, 0.5, 0.9, k.stone, K.stone, [0, 0.25, 0]).box(1.05, 0.12, 1.05, k.trim, K.stone, [0, 0.52, 0]);
      far.add(new THREE.LatheGeometry([[0.34, 0], [0.27, 0.25], [0.16, 0.7], [0.17, 0.95], [0.09, 1.08], [0, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)), 14), k.stone, K.concrete, [0, 0.56, 0]).ball(0.13, k.stone, K.concrete, [0, 1.76, 0.03]);
      for (const s of [-1, 1]) {
        far.slab([[0.04, 0], [0.32, 0.34], [0.62, 0.5], [0.74, 0.38], [0.62, 0.02], [0.44, -0.34], [0.2, -0.5], [0.06, -0.3]].map(([x, y]) => [x * s, y] as [number, number]), 0.08, k.stone, K.concrete, [0, 1.4, -0.12], [0.1, s * 0.35, 0], 0.015);
        far.bar([s * 0.15, 1.45, 0.05], [s * 0.05, 1.28, 0.24], 0.055, k.stone, K.concrete, 6);
      }
      far.add(new THREE.TorusGeometry(0.17, 0.018, 6, 20), k.neon, K.plain, [0, 1.98, 0], [1.35, 0, 0], 1, 1.8);
    });
    // chapel on the hill, far off
    far.at([-2.9, 0, -10.2], [0, 0.2, 0], 1, () => { far.box(1.7, 1.2, 1.2, k.wall, K.stone, [0, 0.6, 0]); gable(far, 1.7, 0.85, 1.2, 1.2, k.roof, k.wall, K.stone, 0.08); far.box(0.62, 2.1, 0.62, k.wall, K.stone, [-0.95, 1.05, 0.2]); far.at([-0.95, 0, 0.2], [0, 0, 0], 1, () => spire(far, 0.72, 1.25, 2.1, k.roof)); pane(far, -0.95, 1.6, 0.52, 0.2, 0.36, k.lit, k.trim, 0.8, false); pane(far, 0.2, 0.7, 0.6, 0.3, 0.55, k.lit, k.trim, 0.8, false); });
    for (let i = 0; i < 9; i++) { const x = -14 + i * 3.5 + r(); far.add(new THREE.SphereGeometry(2.4, 14, 8), k.wall2, K.cloth, [x, -1.5, -11.2 - r()], [0, 0, 0], [1.5, 0.75 + r() * 0.25, 0.7]); }
    for (const [x, z] of [[-0.9, NORTH - 0.35], [2.7, NORTH - 0.35], [6.3, NORTH - 0.4]]) { near.cyl(0.05, 0.06, 0.16, 0xf0e0c0, K.plain, [x, 0.08, z], [0, 0, 0], 8, 0.4); b.fires.push({ p: [x, 0.12, z], k: 0.2 }); }
  } else if (id === 'neon') {
    graves([[-3.6, NORTH - 0.6, 5], [2.3, NORTH - 0.65, 2], [7.6, NORTH - 0.6, 0]]);
    tree(near, r, [9.4, 0, NORTH - 0.5], 3.8, k.bark, -0.2);
    car(far, r, [-1.9, 0, -4.9], 0.12, 0xd02a7a, 0, 1.9); car(far, r, [6.6, 0, -5.0], 3.0, 0x2a7ad0, 0, 1.9); bus(far, [2.1, 0.02, -5.2], [0, Math.PI - 0.14, 0], 0x8af0ff);
    street(far, r, k, -7.4, 1.9, 3.2, 14, 6.4, 4.0, 0.42, [K.brick, K.brick, K.concrete], 0, 0.42, true, 0.25);
    street(far, r, k, -10.2, 2.6, 4.2, 17, 6.8, 4.6, 0.4, [K.concrete], 0, 0.5, false, 0.2);
    b.signs.push({ text: 'NO PHONES', color: 0x39d9ff, p: [-3.9, 1.95, -6.55], w: 2.6, tilt: -0.03, flick: 0.4 }, { text: 'OPEN LATE', color: 0xff3d9a, p: [0.6, 1.35, -6.4], w: 1.9, tilt: 0.03 }, { text: 'A1 · C1', color: 0xff3d9a, p: [3.5, 1.9, -6.5], w: 1.7, tilt: 0.02, flick: 0.7 }, { text: 'ABC', color: 0xb6ff3d, p: [9.0, 1.5, -6.3], w: 1.4, tilt: -0.05 });
    // power poles with sagging wires
    const poles: V[] = [[-7.0, 0, -5.6], [-0.2, 0, -5.9], [7.4, 0, -5.8]];
    for (const p of poles) { far.cyl(0.05, 0.07, 2.7, 0x2c2030, K.boards, [p[0], 1.35, p[2]], [0, 0, 0.02], 8).box(0.95, 0.07, 0.07, 0x2c2030, K.boards, [p[0], 2.5, p[2]]).cyl(0.11, 0.11, 0.3, 0x5a5a70, K.metal, [p[0] + 0.17, 2.15, p[2]]); }
    for (let i = 0; i < 2; i++) for (const o of [-0.4, 0.4]) { const A = poles[i], B = poles[i + 1], pts = Array.from({ length: 13 }, (_, q) => { const u = q / 12; return new THREE.Vector3(A[0] + (B[0] - A[0]) * u + o, 2.54 - Math.sin(u * Math.PI) * 0.5, A[2] + (B[2] - A[2]) * u); }); far.add(loft(pts, pts.map(() => 0.012), 4), 0x0a0a14, K.plain); }
    for (const [x, z] of [[-5.9, -4.6], [4.5, -4.7]]) { near.box(0.62, 0.5, 0.44, 0x2c6a5a, K.paint, [x, 0.25, z], [0, 0.2, 0]).box(0.66, 0.05, 0.48, 0x24584a, K.paint, [x, 0.53, z], [0.12, 0.2, 0]); }
    barrelFire(-0.6, NORTH - 0.7, 0.7);
    b.puffs.push({ p: [4.2, 0, -5.6], k: 0.7, rise: 2.6, op: 0.35, n: 6, c: new THREE.Color(0x6a6ab0) });
  } else if (id === 'toxic') {
    graves([[-3.4, NORTH - 0.6, 5], [3.9, NORTH - 0.65, 1], [8.9, NORTH - 0.7, 2]]);
    tree(near, r, [-10.4, 0, NORTH - 0.6], 4.2, k.bark, 0.3); tree(near, r, [9.6, 0, NORTH - 0.6], 4.0, k.bark, -0.25);
    const goo = 0x9aff2a;
    for (const [x, z, t] of [[-1.9, NORTH - 0.55, 0], [-1.45, NORTH - 0.8, 0], [-1.0, NORTH - 0.5, 1.45], [1.7, NORTH - 0.6, 0], [2.2, NORTH - 0.75, 0], [6.3, NORTH - 0.6, 0], [6.8, NORTH - 0.75, 1.5], [7.2, NORTH - 0.5, 0], [7.9, 1.8, 0], [8.3, 1.5, 0]] as [number, number, number][]) near.at([x, 0, z], [0, r() * 6, 0], 0.95, () => { if (t) drum(near, [0, -0.2, 0], 0xc8a01e, 0, t); else drum(near, [0, -0.4, 0], r() < 0.5 ? 0xc8a01e : 0x6a5a8a, goo); });
    for (const [x, z, s] of [[-0.6, NORTH - 0.45, 0.6], [7.0, NORTH - 0.3, 0.5], [8.0, 1.3, 0.55], [-6.4, 4.9, 0.7]]) near.add(new THREE.CircleGeometry(s, 20), goo, K.plain, [x, 0.012, z], [-rz, 0, 0], [1.2, 0.6, 1], 0.4);
    const vessel = (x: number, z: number, rad: number, h: number, lit: number) => far.at([x, 0, z], [0, r() * 6, 0], 1, () => {
      far.cyl(rad, rad, h, 0x9a90b4, K.metal, [0, h / 2 + 0.2, 0], [0, 0, 0], 22).add(new THREE.SphereGeometry(rad, 22, 8, 0, 6.29, 0, rz), 0x9a90b4, K.metal, [0, h + 0.2, 0], [0, 0, 0], [1, 0.45, 1]);
      for (let i = 0; i < 3; i++) far.add(new THREE.TorusGeometry(rad + 0.01, 0.035, 5, 26), 0x5a4a7a, K.metal, [0, 0.3 + i * h * 0.42, 0], [rz, 0, 0]);
      if (lit) far.cyl(rad + 0.012, rad + 0.012, 0.16, goo, K.plain, [0, h * 0.72, 0], [0, 0, 0], 22, lit);
      for (let i = 0; i < 9; i++) far.box(0.24, 0.02, 0.03, 0x3a2f54, K.metal, [0, 0.3 + i * h / 9, rad + 0.05]); for (const s of [-0.12, 0.12]) far.bar([s, 0.2, rad + 0.05], [s, h + 0.2, rad + 0.05], 0.014, 0x3a2f54, K.metal, 4);
    });
    vessel(-4.6, -5.9, 0.72, 1.6, 1.4); vessel(-2.9, -6.3, 0.6, 1.1, 0); vessel(4.6, -6.1, 0.8, 1.35, 1.4); vessel(6.6, -6.5, 0.66, 1.9, 0); vessel(9.4, -6.2, 0.9, 1.5, 1.4);
    // pipe bridge
    for (const y of [1.15, 1.42]) { const c = new THREE.CatmullRomCurve3([[-8, y, -6.9], [-6, y, -6.9], [-1.8, y, -7.0], [-1.4, y - 0.05, -6.7], [-1.35, 0.4, -6.6], [-1.3, 0.2, -6.5], [0.8, 0.2, -6.5], [0.95, 0.4, -6.5], [1.0, y - 0.05, -6.6], [1.4, y, -6.9], [9, y, -7.1]].map((p) => new THREE.Vector3(...(p as V))), false, 'catmullrom', 0.2).getPoints(60); far.add(loft(c, c.map(() => 0.1), 9), y > 1.2 ? 0x8a5ac0 : 0xb0a4c8, K.metal); }
    for (const x of [-6.5, -3.6, 2.6, 5.4, 8.2]) far.box(0.1, 1.5, 0.1, 0x4a3a6a, K.metal, [x, 0.75, -7]).box(0.5, 0.06, 0.4, 0x4a3a6a, K.metal, [x, 1.02, -7]);
    // cooling towers and striped chimneys
    const tower = (x: number, z: number, s: number) => { far.add(new THREE.LatheGeometry([[1.0, 0], [0.82, 0.7], [0.68, 1.5], [0.66, 2.0], [0.74, 2.6], [0.7, 2.6], [0.62, 2.0]].map(([a, y]) => new THREE.Vector2(a, y)), 30), k.wall, K.concrete, [x, 0, z], [0, 0, 0], s); far.cyl(0.6 * s, 0.6 * s, 0.05, goo, K.plain, [x, 2.45 * s, z], [0, 0, 0], 24, 1.2); b.puffs.push({ p: [x, 2.5 * s, z], k: 1.0 * s, rise: 4.2, op: 0.55, n: 7, c: new THREE.Color(0x86c83a) }); };
    tower(0.6, -9.6, 1.0); tower(3.0, -10.2, 1.12); tower(-7.4, -9.6, 1.2);
    for (const [x, h] of [[7.6, 3.6], [8.6, 3.1]]) { for (let i = 0; i < 6; i++) far.cyl(0.2 - i * 0.012, 0.212 - i * 0.012, h / 6, i % 2 ? 0xe0d8ea : 0xc03a5a, K.paint, [x, h / 12 + i * h / 6, -9.4], [0, 0, 0], 14); b.puffs.push({ p: [x, h + 0.1, -9.4], k: 0.6, rise: 3.4, op: 0.5, n: 5, c: new THREE.Color(0x7a4ab0) }); }
    street(far, r, k, -8.6, 0.8, 1.5, 15, -3.5, 4.4, 0.6, [K.concrete, K.metal], 0.25, 0.34, true, 1.4);
    street(far, r, k, -11, 1.3, 2.3, 17, -3.6, 5, 0.45, [K.concrete], 0.3, 0.3, false, 0.8);
    b.fires.push({ p: [-1.0, 0.1, NORTH - 0.5], k: 0.5 }, { p: [5.6, 0.1, -5.2], k: 0.9 });
  } else {
    graves([[-3.6, NORTH - 0.65, 4], [3.6, NORTH - 0.7, 3], [8.8, NORTH - 0.6, 0]]);
    tree(near, r, [-10.6, 0, NORTH - 0.6], 4.4, k.bark, 0.3); tree(near, r, [9.3, 0, NORTH - 0.7], 4.2, k.bark, -0.3);
    for (const [x, z, h, br] of [[-2.3, -4.7, 1.3, 1], [-1.0, -4.85, 0.7, 1], [0.6, -4.8, 1.0, 1], [2.0, -4.7, 0.45, 1], [6.0, -4.6, 1.5, 1], [7.2, -4.8, 0.8, 1]] as [number, number, number, number][]) column(near, r, [x, 0, z], h, 0.17, k.stone, !!br);
    near.at([4.6, 0.16, -4.8], [0, 0.3, rz], 1, () => { for (let i = 0; i < 3; i++) near.cyl(0.155, 0.165, 0.42, k.stone, K.concrete, [(r() - 0.5) * 0.04, -0.5 + i * 0.47, (r() - 0.5) * 0.05], [0, r(), 0.05 * i], 12); });
    for (const [x, z, s] of [[-4.6, -4.7, 0.8], [1.3, -5.1, 0.7], [3.2, -5.0, 0.9], [8.4, -5.0, 1.1], [-7.4, -5.6, 1.2]]) rubble(far, r, [x, 0, z], s, k.stone, K.concrete, 10);
    // an aqueduct that lost its middle
    const arch = (x: number, z: number, s: number, y0: number, whole: number) => far.at([x, y0, z], [0, 0, 0], s, () => {
      const hole: [number, number][] = [[-0.55, 0], ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI - i / 10 * Math.PI; return [Math.cos(a) * 0.55, 0.85 + Math.sin(a) * 0.55] as [number, number]; }), [0.55, 0]];
      if (whole > 0.9) far.slab([[0.9, 0], [0.9, 1.75], [-0.9, 1.75], [-0.9, 0], ...hole], 0.55, k.stone, K.stone, [0, 0, 0], [0, 0, 0], 0.02);
      else far.slab([[-0.9, 0], [-0.55, 0], [-0.55, 0.85], [-0.45, 1.16], [-0.2, 1.36], [-0.12, 1.62], [-0.3, 1.5], [-0.55, 1.78], [-0.9, 1.7]], 0.55, k.stone, K.stone, [0, 0, 0], [0, 0, 0], 0.02);
      if (whole > 0.9) far.box(1.95, 0.12, 0.7, k.trim, K.stone, [0, 1.8, 0]);
    });
    for (let i = 0; i < 4; i++) arch(-8.6 + i * 1.98, -7.4, 1.1, 0, 1); arch(-0.66, -7.4, 1.1, 0, 0.5);
    for (let i = 0; i < 3; i++) arch(-8.6 + i * 1.98, -7.4, 1.1, 2.06, i === 2 ? 0.5 : 1);
    for (let i = 0; i < 3; i++) arch(7.9 + i * 1.98, -7.6, 1.1, 0, 1);
    // the flyover: deck, guard rail, piers, a car about to fall
    far.at([4.2, 0, -8.8], [0, 0.16, 0], 1, () => { far.box(5.2, 0.24, 1.3, k.wall, K.concrete, [2.8, 1.75, 0]).box(5.2, 0.16, 0.07, k.trim, K.concrete, [2.8, 1.94, 0.62]).box(1.5, 0.24, 1.3, k.wall, K.concrete, [-0.35, 1.45, 0], [0, 0, 0.42]); for (const x of [1.2, 4.6]) far.box(0.42, 1.65, 0.8, k.wall, K.concrete, [x, 0.82, 0]).box(0.75, 0.2, 1.2, k.wall, K.concrete, [x, 1.55, 0]); for (let i = 0; i < 6; i++) far.bar([-0.95 + r() * 0.1, 1.15, -0.5 + i * 0.2], [-1.35 - r() * 0.25, 0.95 + r() * 0.2, -0.5 + i * 0.2], 0.014, 0x5a2a24, K.metal, 4); car(far, r, [0.2, 1.66, 0.2], 3.4, 0x2f8a9a, 0.3); });
    street(far, r, k, -10.4, 1.4, 2.7, 17, 4.6, 5.2, 0.5, [K.concrete, K.brick], 0.8, 0.16, false, 0.7);
    car(far, r, [-0.4, 0, -5.9], 0.4, 0xb04a3a, 0.02); car(far, r, [9.9, 0, -5.4], 2.4, 0x6a6a7a, 0);
    burn(-3.4, -6.1, 1.0); burn(2.4, -5.9, 0.9); burn(9.0, -6.3, 1.15); barrelFire(5.2, NORTH - 0.75);
  }

  // breath of the ground: banks of mist between the layers, and low wisps round the yard
  const mist = new THREE.Color(k.haze).lerp(new THREE.Color(k.neon), 0.18), v = () => (0.1 + r() * 0.2) * (r() < 0.5 ? -1 : 1);
  for (let i = 0; i < 7; i++) b.banks.push({ p: [-15 + i * 5 + r(), 0.35, -4.4 - r() * 0.8], w: 6 + r() * 4, h: 1.0 + r() * 0.7, v: v(), op: 0.3, c: mist });
  for (let i = 0; i < 8; i++) b.banks.push({ p: [-15 + i * 4.4 + r(), 0.6, -6.7 - r()], w: 8 + r() * 4, h: 1.5 + r(), v: v(), op: 0.42, c: mist });
  for (let i = 0; i < 6; i++) b.banks.push({ p: [-15 + i * 6, 0.8, -9.2], w: 11, h: 2.1, v: v(), op: 0.45, c: mist });
  for (let i = 0; i < 5; i++) b.banks.push({ p: [-13 + i * 6.5, 0.2, 5.2 + r() * 2.2], w: 6 + r() * 3, h: 0.9, v: v(), op: 0.16, c: mist });
  wings(id, far, k, b, mist);
  return b;
}

/** The coffin the horde climbs out of: a stone frame on three steps with a skull for a keystone. */
export const GATE: [number, number][] = [[-0.52, 3.2], [0.52, 3.2], [1.0, 2.4], [0.58, 0.1], [-0.58, 0.1], [-1.0, 2.4]];
export function gateStone(g: SetGeo, r: Rnd, k: Paint): void {
  const grow = (o: number): [number, number][] => { const w = 1 + o; return GATE.map(([x, y]) => [x * w + Math.sign(x) * o * 0.35, 1.65 + (y - 1.65) * (1 + o * 0.62)] as [number, number]); };
  g.slab(grow(0.36), 0.5, k.stone, K.stone, [0, 0, 0], [0, 0, 0], 0.04, [grow(0.06)]);
  g.slab(grow(0.46), 0.16, k.trim, K.concrete, [0, 0, -0.1], [0, 0, 0], 0.03, [grow(0.2)]);
  for (let i = 0; i < 3; i++) g.box(2.9 - i * 0.34, 0.12, 1.5 - i * 0.3, k.stone, K.stone, [0, 0.02 + i * 0.09, 0.12]);
  skull(g, [0, 3.52, 0.24], 0.52, k.stone, k.neon, 2.2);
  for (const s of [-1, 1]) {
    g.box(0.34, 0.7, 0.34, k.stone, K.stone, [s * 1.42, 0.45, 0.3]).box(0.44, 0.08, 0.44, k.trim, K.stone, [s * 1.42, 0.82, 0.3]).cyl(0.2, 0.1, 0.16, 0x1c1624, K.metal, [s * 1.42, 0.94, 0.3], [0, 0, 0], 10);
    rubble(g, r, [s * 1.7, 0, 0.7], 0.4, k.stone, K.stone, 5);
  }
  GATE.forEach((p, i) => { const q = GATE[(i + 1) % GATE.length]; g.bar([p[0], p[1], 0.27], [q[0], q[1], 0.27], 0.036, k.neon, K.plain, 8, 2.6); g.ball(0.037, k.neon, K.plain, [p[0], p[1], 0.27], 1, 2.6, 8); g.box(0.1, 0.13, 0.1, 0x1c1624, K.metal, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.26], [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])]); });
}
