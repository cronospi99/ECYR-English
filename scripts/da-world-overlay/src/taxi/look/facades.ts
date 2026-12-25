/**
 * Taxi Rush — what the wet street sees (ECYR, Dec 2026).
 *
 * A real reflection draws the city twice. A phone cannot, but this city is a grid of blocks, so the
 * street's shader can work out by itself which wall a reflected ray runs into (street.ts); all it is
 * missing is what that wall looks like. Here every block gets a little portrait of its four sides,
 * 16 x 32 points each, painted from the very walls, windows, shops, signs and lamps the city is built
 * with, all in one picture. And the lamps' light is painted once more, from above (sky.ts reads it).
 */
import * as THREE from 'three';
import { HWY_Z0, J_MAX, J_MIN, K_MAX, K_MIN, MAX_X, MIN_X, PITCH_X, PITCH_Z, ROAD_W, SW, VX, HZ, hillAt } from '../grid';
import { LAMP_HILL, LAMP_MAP, lampMap, skyData } from './sky';

const TW = 16, TH = 32;
/** Height of a portrait (m). */
export const TALL = 24;
const NK = K_MAX - K_MIN + 2, NJ = J_MAX - J_MIN + 2, K0 = K_MIN - 1, J0 = J_MIN - 1;
export const STRIPS = { K0, J0, NK, NJ, inX: ROAD_W + SW, inZ: ROAD_W + SW, lx: PITCH_X - ROAD_W - 2 * SW, lz: PITCH_Z - ROAD_W - 2 * SW, ox: VX(0), oz: HZ(0) };

export type RGB3 = readonly [number, number, number];
const css = (c: RGB3, k = 1): string => { const f = (v: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v * k)), 1 / 2.2)); return `rgb(${f(c[0])},${f(c[1])},${f(c[2])})`; };

/** How brightly a window bay is lit: most are dark, a few very alive. The same place always gives the same. */
export function litAt(x: number, y: number, z: number): number {
  let h = Math.imul(Math.round(x * 13), 374761393) + Math.imul(Math.round(y * 17), 668265263) + Math.imul(Math.round(z * 19), 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245); h = (h ^ (h >>> 16)) >>> 0; const v = h / 4294967296;
  return v < 0.46 ? 0.04 : 0.45 + (v - 0.46) * 1.3;
}

const SLOPE = 256;
/** How the land leans, smoothed over a few metres: a reflection has to bend where the street does, not break. */
const slopeMap = new THREE.DataTexture(new Uint8Array(SLOPE * SLOPE * 4), SLOPE, SLOPE, THREE.RGBAFormat);
slopeMap.magFilter = slopeMap.minFilter = THREE.LinearFilter;

class Portraits {
  readonly slopes = slopeMap;
  private cv: HTMLCanvasElement | null = null;
  private c!: CanvasRenderingContext2D;
  private lampCv!: HTMLCanvasElement; private l!: CanvasRenderingContext2D;
  /** The atlas' picture of what shines (textures.ts lends it). */
  lit: HTMLCanvasElement | null = null;
  readonly texture = new THREE.Texture();
  private kx = 1; private kz = 1; private x0 = 0; private z0 = 0;

  begin(x0: number, x1: number, z0: number, z1: number): void {
    this.cv = document.createElement('canvas'); this.cv.width = NK * 4 * TW; this.cv.height = NJ * TH;
    this.c = this.cv.getContext('2d')!;
    this.lampCv = document.createElement('canvas'); this.lampCv.width = this.lampCv.height = LAMP_MAP;
    this.l = this.lampCv.getContext('2d', { willReadFrequently: true })!; this.l.fillStyle = '#000'; this.l.fillRect(0, 0, LAMP_MAP, LAMP_MAP); this.l.globalCompositeOperation = 'lighter';
    this.x0 = x0; this.z0 = z0; this.kx = LAMP_MAP / (x1 - x0); this.kz = LAMP_MAP / (z1 - z0);
    skyData.set([x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)], 20);
  }
  get open(): boolean { return !!this.cv; }

  /** Rectangle of a wall in the picture: null if it does not face a street. y from the pavement. */
  private rect(face: '+z' | '-z' | '+x' | '-x', x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): [number, number, number, number] | null {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, k = Math.floor((cx - VX(0)) / PITCH_X), j = Math.floor((cz - HZ(0)) / PITCH_Z);
    if (k < K0 || k > K_MAX || j < J0 || j > J_MAX) return null;
    const bx = VX(k) + STRIPS.inX, bz = HZ(j) + STRIPS.inZ, ex = bx + STRIPS.lx, ez = bz + STRIPS.lz, slack = 2.2;
    let side: number, a: number, b: number;
    if (face === '-x') { if (x0 - bx > slack) return null; side = 0; } else if (face === '+x') { if (ex - x1 > slack) return null; side = 1; }
    else if (face === '-z') { if (z0 - bz > slack) return null; side = 2; } else { if (ez - z1 > slack) return null; side = 3; }
    if (side < 2) { a = (z0 - bz) / STRIPS.lz; b = (z1 - bz) / STRIPS.lz; } else { a = (x0 - bx) / STRIPS.lx; b = (x1 - bx) / STRIPS.lx; }
    a = Math.max(0, a); b = Math.min(1, b); y1 = Math.min(TALL, y1); if (b <= a || y1 <= y0) return null;
    const px = ((k - K0) * 4 + side) * TW, py = (j - J0) * TH;
    return [px + a * TW, py + TH - (y1 / TALL) * TH, (b - a) * TW, ((y1 - y0) / TALL) * TH];
  }

  /** One bay of a wall: its paint in the dark, and its windows from the atlas (cell column and row, 128 px each). */
  wall(face: '+z' | '-z' | '+x' | '-x', x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, cell: readonly [number, number], tint: RGB3, lit: number): void {
    if (!this.cv) return;
    const r = this.rect(face, x0, x1, z0, z1, y0, y1); if (!r) return;
    const c = this.c; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = css(tint, 0.045); c.fillRect(r[0], r[1], r[2] + 0.02, r[3] + 0.02);
    if (!this.lit || lit < 0.1) return;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, lit);
    c.drawImage(this.lit, cell[0] * 128 + 3, cell[1] * 128 + 3, 122, 122, r[0], r[1], r[2], r[3]);
  }
  /** Something that shines on a wall or in front of it: a sign, a lamp. */
  shine(face: '+z' | '-z' | '+x' | '-x', x0: number, x1: number, z: number, y0: number, y1: number, colour: string): void {
    if (!this.cv) return;
    const across = face === '+x' || face === '-x';
    const r = across ? this.rect(face, z - 0.01, z + 0.01, x0, x1, y0, y1) : this.rect(face, x0, x1, z, z, y0, y1); if (!r) return;
    const c = this.c; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = colour;
    c.fillRect(r[0], r[1], Math.max(1, r[2]), Math.max(1, r[3]));
  }
  /** Light on the ground round (x, z). */
  light(x: number, z: number, radius: number, r: number, g: number, b: number): void {
    if (!this.cv) return;
    const px = (x - this.x0) * this.kx, pz = (z - this.z0) * this.kz, R = radius * Math.max(this.kx, this.kz);
    const gr = this.l.createRadialGradient(px, pz, 0, px, pz, R), at = (k: number) => css([r, g, b], k);
    gr.addColorStop(0, at(1)); gr.addColorStop(0.3, at(0.5)); gr.addColorStop(0.6, at(0.13)); gr.addColorStop(1, 'rgb(0,0,0)');
    this.l.fillStyle = gr; this.l.fillRect(px - R, pz - R, R * 2, R * 2);
  }

  finish(renderScale = 1): void {
    if (!this.cv) return;
    const t = this.texture; void renderScale;
    t.image = this.cv; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.premultiplyAlpha = false;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    const src = this.l.getImageData(0, 0, LAMP_MAP, LAMP_MAP).data, out = lampMap.image.data as unknown as Uint8Array;
    for (let j = 0; j < LAMP_MAP; j++) for (let i = 0; i < LAMP_MAP; i++) {
      const o = (j * LAMP_MAP + i) * 4;
      out[o] = src[o]; out[o + 1] = src[o + 1]; out[o + 2] = src[o + 2];
      out[o + 3] = Math.round(Math.min(1, Math.max(0, hillAt(this.x0 + (i + 0.5) / this.kx, this.z0 + (j + 0.5) / this.kz)) / LAMP_HILL) * 255);
    }
    lampMap.needsUpdate = true;
    const w = LAMP_MAP / this.kx, d = LAMP_MAP / this.kz, sl = slopeMap.image.data as unknown as Uint8Array, R = [2, 4, 6];
    for (let j = 0; j < SLOPE; j++) for (let i = 0; i < SLOPE; i++) {
      const x = this.x0 + ((i + 0.5) / SLOPE) * w, z = this.z0 + ((j + 0.5) / SLOPE) * d; let sx = 0, sz = 0;
      for (const r of R) { sx += (hillAt(x + r, z) - hillAt(x - r, z)) / (6 * r); sz += (hillAt(x, z + r) - hillAt(x, z - r)) / (6 * r); }
      const o = (j * SLOPE + i) * 4; sl[o] = Math.round(Math.max(0, Math.min(1, sx * 1.4 + 0.5)) * 255); sl[o + 1] = Math.round(Math.max(0, Math.min(1, sz * 1.4 + 0.5)) * 255); sl[o + 3] = 255;
    }
    slopeMap.needsUpdate = true;
    this.cv = null; this.lampCv.width = 1; // (the picture itself stays with the texture until it is on the card)
  }
}
export const portraits = new Portraits();
void MIN_X; void MAX_X; void HWY_Z0;
