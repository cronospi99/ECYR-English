/**
 * Taxi Rush — what the look adds to the town while it is being built (world.ts calls it): the blades
 * beside the doors, the wall lamps of the avenues, the wires over the streets, and the paint of every
 * light in the portraits and on the ground (facades.ts).
 */
import * as THREE from 'three';
import { Mesher, rgb, type Layer } from '../city';
import { HWY_Z0, hillAt } from '../grid';
import { portraits, STRIPS } from './facades';
import { bladeWord, neonOf } from './signs';

/** The lamps' colour: warmer and softer than the taxi's amber. */
export const SODIUM = [1.0, 0.56, 0.27] as const;

export interface SignSpot { name: string; type?: string; hue: number; x: number; y: number; z: number; rotY: number; w: number }
export interface Blade { word: string; hue: number; x: number; y: number; z: number; out: 1 | -1; h: number }

const LAMP = rgb('#fff0c8'), IRON = rgb('#3a4046');

/**
 * One blade for a door that has a word of its own, on its own wall, beside the board. Never two near
 * each other on one pavement (they would cover one another from the cab), nor over a board
 * that belongs to somebody else.
 */
export function planBlades(signs: readonly SignSpot[]): Blade[] {
  const out: Blade[] = [];
  for (const [i, s] of signs.entries()) {
    if (!s.type || s.z < -85 || Math.abs(Math.sin(s.rotY)) > 0.1) continue; // (the shops of the beach have signs of their own)
    const word = bladeWord(s.type), o: 1 | -1 = Math.cos(s.rotY) > 0 ? 1 : -1, h = Math.min(3.6, 0.5 + 0.42 * [...word].length);
    if (word.length > 9 || !word || word === 'PLACE') continue;
    const z = s.z + o * 0.62, at = [s.w / 2 - 0.35, -(s.w / 2 - 0.35), 0].map((d) => s.x + d);
    // the lamps of the kerb stand every seven metres: not right behind one. Of the rest, the first that is well
    // away from the next shop's board (it would seem to be theirs), or else the farthest from it
    const free = (q: number): number => signs.reduce((m, t) => (t !== s && Math.abs(t.z - s.z) < 2 && Math.cos(t.rotY) * o > 0.5 ? Math.min(m, Math.abs(t.x - q) - t.w / 2) : m), 9);
    const open = at.filter((q) => { const lx = ((q - STRIPS.ox - 11) % 22 + 22) % 22; return Math.min(Math.abs(lx), Math.abs(lx - 7), Math.abs(lx - 22)) > 0.7; });
    const x = open.find((q) => free(q) > 1.6) ?? (open.length ? open : at).reduce((a, q) => (free(q) > free(a) + 0.05 ? q : a));
    // over somebody else's board it would name the wrong shop
    if (signs.some((t) => t !== s && Math.abs(t.z - s.z) < 2 && Math.abs(t.x - x) < t.w / 2 + 0.7)) continue;
    if (out.some((b) => b.out === o && Math.abs(b.z - z) < 1.5 && Math.abs(b.x - x) < 4.6)) continue;
    out.push({ word, hue: (s.hue + 60 * (1 + (i % 4))) % 360, x, y: s.y + 0.75 + h / 2, z, out: o, h });
  }
  return out;
}

/** Both faces of a blade, reading its lying cell from top to bottom. `u0..v1`: its cell. */
export function bladeQuads(b: Blade, u0: number, u1: number, v0: number, v1: number, ratio: number): THREE.BufferGeometry[] {
  const w = b.h * ratio; // across the street's line of sight
  return [1, -1].map((s) => {
    const g = new THREE.PlaneGeometry(w, b.h), uv = g.getAttribute('uv');
    // the word runs along the cell's u from its right end down: see neonBlade
    for (let i = 0; i < uv.count; i++) { const a = uv.getX(i), t = uv.getY(i); uv.setXY(i, u0 + (u1 - u0) * (1 - t), v0 + (v1 - v0) * a); }
    g.rotateY((s * Math.PI) / 2); g.translate(b.x + s * 0.045, b.y, b.z);
    return g;
  });
}

/** Two lamps on each blind wall of a block, over the avenues' pavements. */
export function wallLamps(m: Mesher, b: { bx0: number; bx1: number; bz0: number; bz1: number }, inset: number): void {
  for (const [x, o] of [[b.bx0 + inset, -1], [b.bx1 - inset, 1]] as const) for (const z of [b.bz0 + inset + 1.6, b.bz1 - inset - 1.6]) {
    m.pin(x + o * 0.4, z);
    m.box(Math.min(x, x + o * 0.75), Math.max(x, x + o * 0.75), 4.02, 4.08, z - 0.03, z + 0.03, IRON);
    m.box(x + o * 0.72 - 0.16, x + o * 0.72 + 0.16, 3.86, 3.98, z - 0.16, z + 0.16, LAMP, 'lamp');
    m.unpin();
  }
}

/** Wires from kerb to kerb and along the lamps: lines, one draw for the whole town. */
export function wires(blocks: readonly { bx0: number; bx1: number; bz0: number; bz1: number }[]): THREE.LineSegments {
  const p: number[] = [];
  const hang = (x0: number, z0: number, x1: number, z1: number, h: number, sag: number): void => {
    const y0 = hillAt(x0, z0) + h, y1 = hillAt(x1, z1) + h, n = 7; let px = x0, py = y0, pz = z0;
    for (let i = 1; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t - sag * 4 * t * (1 - t); p.push(px, py, pz, x, y, z); px = x; py = y; pz = z; }
  };
  blocks.forEach((b, i) => {
    for (const h of [6.2, 6.5, 7.4]) hang(b.bx0 + 1.4, b.bz1 - 2.2, b.bx1 - 1.4, b.bz1 - 2.2, h, 0.35 + 0.1 * (i % 3));
    if (b.bz1 + 9 < HWY_Z0) for (const o of i % 2 ? [3.4] : [2.6, 8.8]) hang(b.bx0 + o, b.bz1 - 2.2, b.bx0 + o + ((i * 7) % 5) - 2, b.bz1 + 11.2, 6.4, 0.7);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#05070a', transparent: true, opacity: 0.75 }));
  l.name = 'wires'; l.frustumCulled = false; l.matrixAutoUpdate = false; l.renderOrder = 1;
  return l;
}

/** Every light of the town on the portraits and on the ground. Returns the signs' glow, eight numbers each. */
export function paintLights(lamps: readonly number[], signs: readonly SignSpot[], blades: readonly Blade[]): number[] {
  const glow: number[] = [];
  for (let i = 0; i < lamps.length; i += 4) {
    const x = lamps[i], y = lamps[i + 1], z = lamps[i + 2], h = y - hillAt(x, z);
    if (h < 2 || h > 9) continue;
    const sea = z < -88 || x > 222, k = sea ? 1.25 : 1; portraits.light(x, z, sea ? 18 : 8, 0.95 * k, 0.53 * k, 0.27 * k); // (Ocean Drive is wide, with lamps on one side)
    glow.push(x, y, z, 2.6, 2.4, SODIUM[0] * 1.15, SODIUM[1] * 1.15, SODIUM[2] * 1.15);
    // in front of the wall behind it, whichever of the four that is
    portraits.shine('-z', x - 0.3, x + 0.3, z + STRIPS.inZ * 0.12, h - 0.35, h + 0.45, '#ffd9a0'); portraits.shine('+z', x - 0.3, x + 0.3, z - STRIPS.inZ * 0.12, h - 0.35, h + 0.45, '#ffd9a0');
  }
  for (const s of signs) {
    const n = neonOf(s.hue), o = Math.cos(s.rotY) > 0.5 ? 1 : Math.cos(s.rotY) < -0.5 ? -1 : 0, h = s.y - hillAt(s.x, s.z);
    portraits.light(s.x, s.z + o * 1.5, 4.6, n[2] * 0.26, n[3] * 0.26, n[4] * 0.26);
    if (s.type) portraits.light(s.x, s.z + o * 1.2, 4.6, 0.62, 0.42, 0.22); // the shop's own window
    if (o) portraits.shine(o > 0 ? '+z' : '-z', s.x - s.w / 2, s.x + s.w / 2, s.z, h - 0.35, h + 0.45, n[0]);
    glow.push(s.x, s.y, s.z + o * 0.1, s.w * 0.85, 1.35, n[2], n[3], n[4]);
  }
  for (const b of blades) {
    const n = neonOf(b.hue), h = b.y - hillAt(b.x, b.z);
    portraits.shine(b.out > 0 ? '+z' : '-z', b.x - 0.35, b.x + 0.35, b.z, h - b.h / 2, h + b.h / 2, n[0]);
    portraits.light(b.x, b.z + b.out, 3.4, n[2] * 0.2, n[3] * 0.2, n[4] * 0.2);
    glow.push(b.x, b.y, b.z, 0.95, b.h * 0.72, n[2], n[3], n[4]);
  }
  return glow;
}
export type { Layer };
