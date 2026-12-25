/**
 * Everything that stands still in Da World on foot, in a couple of dozen draws (ECYR, Dec 2026).
 *
 * The city used to be one mesh per colour and per palette picture, each of them as big as the
 * city: sixty-odd materials, every triangle of it drawn from everywhere, and drawn again for the
 * shadows. The kits never needed their pictures (a face reads a few texels of a flat ramp), so
 * all they say is written on the vertices when the city is built:
 *
 *   color   the colour of the ramp there (sRGB, in bytes); alpha, how bright a pane is lit
 *   aTown   roughness, metalness, real surface (surfaces.ts, +1) and what it is (`KIND`)
 *
 * and with that one material draws houses, trees, lamps, parks and ground: the same shading as
 * before (pbr.ts: rooms behind the glass, weathering, darker feet; surfaces.ts: real stone), with
 * three texture reads fewer per pixel and without the `discard` that stopped the graphics card from
 * skipping hidden pixels. The geometry is cut by city block, so what is out of view is not drawn.
 * Each block has two indices over the same vertices, one after the other: everything, and what is
 * enough from a street away (houses and trees with fewer triangles, no benches or bins).
 */
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { kitPixels, model, placementMatrix, type KitName, type Placement } from './kits';
import { X_BANDS, Y_BANDS, GW, GH } from './layout';
import type { MatOptions } from './palette';
import { classify, INTERIOR_GLSL, interiorUniforms, NOISE_GLSL } from './pbr';
import { injectSurface, SURFACE } from './surfaces';

const KIND = { plain: 0, prop: 1, building: 2, glass: 3, lamp: 4, sign: 5, window: 6 } as const;
/** From these distances on a block is drawn lighter, and lighter still, in units (1.48 m) from its nearest corner. */
const FAR = { low: [22, 46], medium: [32, 64], high: [60, 110] } as const;
/** How far each light model may stray from the real one, as a share of its size: always about a pixel. */
const STRAY = [0.012, 0.03];
let detail: keyof typeof FAR = 'medium';
/** Any time (the city looks it up as it goes). */
export function setTownDetail(d: keyof typeof FAR): void { detail = d; }

/** A thing ready to be put in the city: every vertex once, and two ways of joining them. */
interface Piece { pos: Float32Array; nor: Int8Array; col: Uint8Array; dat: Uint8Array; idx: Uint32Array; far: Uint32Array[] }
interface Placed { piece: Piece; pos: Float32Array; nor: Int8Array }

const toByte = (linear: number): number => Math.round(255 * Math.min(1, linear <= 0.0031308 ? linear * 12.92 : 1.055 * Math.pow(linear, 1 / 2.4) - 0.055));
const toLinear = (s: number): number => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));

/** Collects corners and gives back each different vertex once. */
class Welder {
  private n = 0;
  private readonly f = new Float32Array(3);
  private readonly bits = new Int32Array(this.f.buffer);
  private readonly pos: number[] = []; private readonly nor: number[] = []; private readonly col: number[] = []; private readonly dat: number[] = [];
  private readonly idx: number[] = [];
  private readonly table = new Map<number, number[]>();
  corner(x: number, y: number, z: number, n: readonly number[], c: readonly number[], d: readonly number[]): void {
    this.f[0] = x; this.f[1] = y; this.f[2] = z;
    const b = this.bits, N = (n[0] & 255) | ((n[1] & 255) << 8) | ((n[2] & 255) << 16), C = c[0] | (c[1] << 8) | (c[2] << 16) | (c[3] << 24), D = d[0] | (d[1] << 8) | (d[2] << 16) | (d[3] << 24);
    let h = Math.imul(b[0], 73856093) ^ Math.imul(b[1], 19349663) ^ Math.imul(b[2], 83492791) ^ Math.imul(N, 2654435) ^ Math.imul(C, 40503) ^ Math.imul(D, 9973);
    h ^= h >>> 15;
    let list = this.table.get(h);
    if (!list) this.table.set(h, (list = []));
    for (const v of list) if (this.pos[v * 3] === this.f[0] && this.pos[v * 3 + 1] === this.f[1] && this.pos[v * 3 + 2] === this.f[2] && this.nor[v] === N && this.col[v] === C && this.dat[v] === D) { this.idx.push(v); return; }
    list.push(this.n); this.idx.push(this.n++);
    this.pos.push(this.f[0], this.f[1], this.f[2]); this.nor.push(N); this.col.push(C); this.dat.push(D);
  }
  done(): Piece {
    const bytes = (a: number[]) => new Uint8Array(Int32Array.from(a).buffer);
    const idx = Uint32Array.from(this.idx);
    return { pos: Float32Array.from(this.pos), nor: new Int8Array(Int32Array.from(this.nor).buffer), col: bytes(this.col), dat: bytes(this.dat), idx, far: [idx, idx] };
  }
}

/** The same model for the end of the street: fewer triangles over the same vertices. */
function lighten(p: Piece): void {
  if (!MeshoptSimplifier.supported || p.idx.length < 60) return;
  const n = p.pos.length / 3, extra = new Float32Array(n * 7);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { extra[i * 7 + k] = p.nor[i * 4 + k] / 127; extra[i * 7 + 3 + k] = p.col[i * 4 + k] / 255; }
    extra[i * 7 + 6] = p.dat[i * 4 + 3]; // (glass stays glass)
  }
  try { p.far = STRAY.map((k) => MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, extra, 7, [0.3, 0.3, 0.3, 0.6, 0.6, 0.6, 1], null, 0, k, ['Permissive', 'Prune'])[0]); } catch { /* the whole one, then */ }
}

const baked = new Map<string, Piece>();
/** What the bake had to round off, for the tests: share of the area whose ramp is not straight. */
export const bakeStats = { area: 0, bent: 0, models: {} as Record<string, number[]> };

/** A model of a kit with its palette on the vertices, standing on y = 0 round its anchor. */
function bakeKit(kit: KitName, name: string, variation: number, lit: boolean, origin: boolean): Piece {
  const key = `${kit}|${name}|${variation}|${lit}|${origin}`, had = baked.get(key);
  if (had) return had;
  const m = model(kit, name), px = kitPixels(kit, variation), g = m.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv');
  const n = P.count, count = g.index ? g.index.count : n, at = (i: number): number => (g.index ? g.index.getX(i) : i);
  const ox = origin ? 0 : -m.base.x, oy = -m.min.y, oz = origin ? 0 : -m.base.z;
  const texel = (u: number, v: number, out: number[]): void => {
    const x = Math.min(px.width - 1, Math.floor((u - Math.floor(u)) * px.width)), y = Math.min(px.height - 1, Math.floor((v - Math.floor(v)) * px.height)), o = (y * px.width + x) * 4;
    out[0] = px.data[o]; out[1] = px.data[o + 1]; out[2] = px.data[o + 2];
  };
  // faces of one piece (they share corners) are of one thing: the colour that covers most of it says which
  const root = Int32Array.from({ length: n }, (_, i) => i), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let t = 0; t < count; t += 3) { const a = find(at(t)); root[find(at(t + 1))] = a; root[find(at(t + 2))] = a; }
  const sum = new Float64Array(n * 4), c: number[] = [0, 0, 0], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const area = (a: number, b: number, d: number): number => { A.fromBufferAttribute(P, a); B.fromBufferAttribute(P, b).sub(A); C.fromBufferAttribute(P, d).sub(A); return B.cross(C).length() / 2; };
  for (let t = 0; t < count; t += 3) {
    const a = at(t), b = at(t + 1), d = at(t + 2), k = area(a, b, d), r = find(a) * 4;
    texel((U.getX(a) + U.getX(b) + U.getX(d)) / 3, (U.getY(a) + U.getY(b) + U.getY(d)) / 3, c);
    sum[r] += c[0] * k; sum[r + 1] += c[1] * k; sum[r + 2] += c[2] * k; sum[r + 3] += k;
  }
  const kind = kit === 'roads' ? 'prop' : 'building', what = { rough: 0, metal: 0, layer: 0 }, w = new Welder(), col = [0, 0, 0, 255], dat = [0, 0, 0, 0], nor = [0, 0, 0];
  for (let t = 0; t < count; t += 3) {
    const tri = [at(t), at(t + 1), at(t + 2)], r = find(tri[0]) * 4, k = sum[r + 3] || 1;
    const R = sum[r] / k, G = sum[r + 1] / k, Bl = sum[r + 2] / k;
    classify(R, G, Bl, kind, what);
    const ny = (N.getY(tri[0]) + N.getY(tri[1]) + N.getY(tri[2])) / 3;
    let layer = what.layer;
    // flat tops are a roof membrane, pitched faces roof tiles
    if (kind === 'building' && (layer === SURFACE.plaster || layer === SURFACE.brick || layer === SURFACE.concrete)) layer = ny > 0.92 ? SURFACE.concrete : ny > 0.3 ? SURFACE.roof : layer;
    const glass = kind === 'building' && what.rough < 0.06 && Math.abs(ny) < 0.4;
    dat[0] = Math.round(what.rough * 255); dat[1] = Math.round(what.metal * 255); dat[2] = layer + 1;
    dat[3] = glass ? KIND.glass : kind === 'prop' ? KIND.prop : KIND.building;
    // a pane is as bright at night as the ramp is there
    col[3] = 0;
    if (glass && lit && Bl > R + 55 && Bl > G + 30) col[3] = Math.round(255 * toLinear(0.55 + 0.45 * Math.min(1, Math.max(0, (Bl / 255 - 0.85) / 0.13))));
    const cu = (U.getX(tri[0]) + U.getX(tri[1]) + U.getX(tri[2])) / 3, cv = (U.getY(tri[0]) + U.getY(tri[1]) + U.getY(tri[2])) / 3;
    let mean = 0;
    for (const v of tri) {
      texel(U.getX(v) + (cu - U.getX(v)) * 0.04, U.getY(v) + (cv - U.getY(v)) * 0.04, c);
      col[0] = c[0]; col[1] = c[1]; col[2] = c[2]; mean += (c[0] + c[1] + c[2]) / 9;
      nor[0] = Math.round(N.getX(v) * 127); nor[1] = Math.round(N.getY(v) * 127); nor[2] = Math.round(N.getZ(v) * 127);
      w.corner(P.getX(v) + ox, P.getY(v) + oy, P.getZ(v) + oz, nor, col, dat);
    }
    texel(cu, cv, c); const S = area(tri[0], tri[1], tri[2]);
    bakeStats.area += S; if (Math.abs((c[0] + c[1] + c[2]) / 3 - mean) > 10) bakeStats.bent += S;
  }
  const piece = w.done();
  lighten(piece);
  baked.set(key, piece);
  return piece;
}

const M = new THREE.Matrix4(), NM = new THREE.Matrix3(), V = new THREE.Vector3(), tint = new THREE.Color();

/** Which cell of the city a place belongs to: half a block (its houses look at one street), or a stretch of the woods. */
function cellOf(x: number, z: number): string {
  if (x < -1 || z < -1 || x > GW + 1 || z > GH + 1) return `w${Math.floor(x / 34)},${Math.floor(z / 34)}`;
  const near = (list: readonly { a: number; b: number }[], v: number): number => { let best = 0, bd = 1e9; list.forEach((q, i) => { const d = v < q.a ? q.a - v : v > q.b + 1 ? v - q.b - 1 : 0; if (d < bd) { bd = d; best = i; } }); return best; };
  const j = near(Y_BANDS, z), band = Y_BANDS[j];
  return `${near(X_BANDS, x)},${j}${z < (band.a + band.b + 1) / 2 ? 'n' : 's'}`;
}

interface Cell { big: Placed[]; small: Placed[] }

export class TownBuilder {
  private readonly cells = new Map<string, Cell>();
  private readonly ground: Placed[] = [];
  /** What is added now goes on the ground, which casts no shadow and is always there. */
  onGround = false;
  /** What is added now is small: not drawn far away. */
  small = false;

  /** A coloured box of the city's own (city.ts `box`), already in its place. */
  add(color: string, opts: MatOptions, g: THREE.BufferGeometry): void {
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), S = opts.vertexColors ? g.getAttribute('color') : null, w = new Welder(), dat = [0, 0, 0, 0], col = [0, 0, 0, 0], nor = [0, 0, 0];
    tint.set(color);
    const reddish = tint.r > tint.g * 1.35 && tint.r > tint.b * 1.5;
    const layer = !opts.map ? -1 : opts.map === 'wall' ? (reddish ? SURFACE.brick : SURFACE.plaster) : SURFACE[opts.map];
    dat[0] = Math.round((opts.roughness ?? 0.9) * 255); dat[1] = Math.round((opts.metalness ?? 0) * 255); dat[2] = layer + 1;
    dat[3] = opts.glow === 'lamp' ? KIND.lamp : opts.glow === 'sign' ? KIND.sign : opts.glow === 'window' ? KIND.window : KIND.plain;
    const n = g.index ? g.index.count : P.count;
    for (let i = 0; i < n; i++) {
      const v = g.index ? g.index.getX(i) : i;
      col[0] = toByte(tint.r * (S ? S.getX(v) : 1)); col[1] = toByte(tint.g * (S ? S.getY(v) : 1)); col[2] = toByte(tint.b * (S ? S.getZ(v) : 1));
      nor[0] = Math.round(N.getX(v) * 127); nor[1] = Math.round(N.getY(v) * 127); nor[2] = Math.round(N.getZ(v) * 127);
      w.corner(P.getX(v), P.getY(v), P.getZ(v), nor, col, dat);
    }
    g.dispose();
    const piece = w.done();
    this.put({ piece, pos: piece.pos, nor: piece.nor });
  }

  /** A model of one of the kits; `lit`: its windows light up at night. */
  kit(kit: KitName, name: string, p: Placement, variation = 0, lit = false): void {
    const piece = bakeKit(kit, name, variation, lit, p.anchor === 'origin'), n = piece.pos.length / 3, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4);
    placementMatrix(p, M); NM.getNormalMatrix(M);
    for (let i = 0; i < n; i++) {
      V.fromArray(piece.pos, i * 3).applyMatrix4(M).toArray(pos, i * 3);
      V.set(piece.nor[i * 4], piece.nor[i * 4 + 1], piece.nor[i * 4 + 2]).applyMatrix3(NM).normalize();
      nor[i * 4] = Math.round(V.x * 127); nor[i * 4 + 1] = Math.round(V.y * 127); nor[i * 4 + 2] = Math.round(V.z * 127);
    }
    const had = (bakeStats.models[name] ??= [0, piece.idx.length / 3, piece.far[0].length / 3, piece.far[1].length / 3]); had[0]++;
    this.put({ piece, pos, nor });
  }

  private put(q: Placed): void {
    if (this.onGround) { this.ground.push(q); return; }
    const b = boxOf(q.pos), key = cellOf((b[0] + b[3]) / 2, (b[2] + b[5]) / 2);
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = { big: [], small: [] }));
    (this.small ? cell.small : cell.big).push(q);
  }

  finish(parent: THREE.Object3D): Town { return new Town(parent, this.ground, this.cells); }
}

function boxOf(pos: Float32Array): number[] {
  const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < b[k]) b[k] = pos[i]; if (pos[i] > b[k + 3]) b[k + 3] = pos[i]; }
  return b;
}

/** One geometry: the index of everything big, of everything small, and the two light ones of the big. */
function join(big: Placed[], small: Placed[], light: boolean): THREE.BufferGeometry {
  const list = [...big, ...small];
  let v = 0, t = 0;
  for (const q of list) { v += q.pos.length / 3; t += q.piece.idx.length; }
  if (light) for (const q of big) t += q.piece.far[0].length + q.piece.far[1].length;
  const pos = new Float32Array(v * 3), nor = new Int8Array(v * 4), col = new Uint8Array(v * 4), dat = new Uint8Array(v * 4), idx = v > 65535 ? new Uint32Array(t) : new Uint16Array(t), at: number[] = [];
  v = 0; t = 0;
  for (const q of list) {
    pos.set(q.pos, v * 3); nor.set(q.nor, v * 4); col.set(q.piece.col, v * 4); dat.set(q.piece.dat, v * 4);
    for (const i of q.piece.idx) idx[t++] = i + v;
    at.push(v); v += q.pos.length / 3;
  }
  if (light) for (let f = 0; f < 2; f++) big.forEach((q, k) => { for (const i of q.piece.far[f]) idx[t++] = i + at[k]; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aTown', new THREE.BufferAttribute(dat, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

export class Town {
  /** One mesh per half block. They do not cast: `casters` do, for the shadow cache (world/shadowcache.ts). */
  readonly cells: THREE.Mesh[] = [];
  /** The same blocks in their light version, benches included: what the sun draws. */
  readonly casters: THREE.BufferGeometry[] = [];
  readonly stats = bakeStats;
  /** Per cell: where each of its three versions starts in the index, where the last one ends, and which is in use. */
  private readonly starts: number[][] = [];
  private readonly level: number[] = [];

  constructor(parent: THREE.Object3D, ground: Placed[], cells: Map<string, Cell>) {
    const material = townMaterial(), add = (g: THREE.BufferGeometry, name: string): THREE.Mesh => {
      const m = new THREE.Mesh(g, material);
      m.name = name; m.receiveShadow = true; m.matrixAutoUpdate = false; parent.add(m);
      return m;
    };
    add(join(ground, [], false), 'ground');
    for (const [key, c] of cells) {
      const g = join(c.big, c.small, true), sum = (list: Placed[], f: (p: Piece) => Uint32Array): number => list.reduce((n, q) => n + f(q.piece).length, 0);
      const big = sum(c.big, (p) => p.idx), near = big + sum(c.small, (p) => p.idx), far = near + sum(c.big, (p) => p.far[0]);
      const shade = new THREE.BufferGeometry();
      for (const k of ['position', 'normal']) shade.setAttribute(k, g.getAttribute(k));
      shade.setIndex(g.index); shade.boundingSphere = g.boundingSphere; shade.boundingBox = g.boundingBox;
      shade.setDrawRange(big, far - big);
      this.casters.push(shade);
      g.setDrawRange(0, near);
      this.cells.push(add(g, `cell ${key}`));
      this.starts.push([0, near, far, g.index!.count]); this.level.push(0);
    }
  }

  /** Before each frame, with the camera already in its place: the blocks further off go light. */
  /** `reach`: the governor's share of the distances. Never nearer than 25 m: closer the change would show. */
  update(eye: THREE.Vector3, reach = 1): void {
    const f0 = Math.max(17.5, FAR[detail][0] * reach), f1 = Math.max(f0 + 8, FAR[detail][1] * reach);
    for (let i = 0; i < this.cells.length; i++) {
      const g = this.cells[i].geometry, d = g.boundingBox!.distanceToPoint(eye), was = this.level[i], s = this.starts[i];
      const now = d > f1 - (was === 2 ? 2 : 0) ? 2 : d > f0 - (was >= 1 ? 0.5 : 0) ? 1 : 0;
      if (now === was) continue;
      this.level[i] = now;
      g.setDrawRange(s[now], s[now + 1] - s[now]);
    }
  }
}

/* ------------------------------------------------------------------ *
 * The one material                                                    *
 * ------------------------------------------------------------------ */

let shared: THREE.MeshStandardMaterial | null = null;

function townMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const m = (shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  m.name = 'town';
  m.onBeforeCompile = (s) => {
    injectSurface(s, 'dwLayer', 'dwK == 1.0 ? 0.9 : 1.0');
    s.uniforms.uDwNight = interiorUniforms.uDwNight;
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute vec4 aTown;\nvarying vec4 vTown;\nvoid main() {')
      .replace('#include <color_vertex>', /* glsl */ `#include <color_vertex>
        vColor.rgb = mix( pow( ( color.rgb + 0.055 ) / 1.055, vec3( 2.4 ) ), color.rgb / 12.92, step( color.rgb, vec3( 0.04045 ) ) );
        vTown = aTown;`);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', /* glsl */ `varying vec4 vTown;
        float dwK, dwLayer, dwBlot;
        ${NOISE_GLSL}
        ${INTERIOR_GLSL}
        void main() {
        dwK = floor( vTown.w * 255.0 + 0.5 ); dwLayer = floor( vTown.z * 255.0 + 0.5 ) - 1.0; dwBlot = 0.54;`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        if ( dwK > 0.5 && dwK < 3.5 ) {
          // weathering, and a darker foot where a wall meets the ground
          float n1 = dwNoise( vDwSW * 0.42 ), n2 = dwNoise( vDwSW * 1.45 ), prop = step( dwK, 1.5 );
          dwBlot = n1 * 0.65 + n2 * 0.35;
          diffuseColor.rgb *= 1.0 - mix( 0.14, 0.05, prop ) * ( n1 * 0.6 + n2 * 0.4 - 0.35 );
          diffuseColor.rgb *= mix( 1.0 - mix( 0.28, 0.12, prop ), 1.0, smoothstep( 0.0, 1.4, vDwSW.y ) );
          if ( dwK == 3.0 ) { dwGlass = 1.0; diffuseColor.rgb = dwInterior( vDwSW, normalize( vDwSN ) ); }
        }`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `float roughnessFactor = vTown.x;
        if ( dwK > 0.5 && dwK < 3.5 ) roughnessFactor = clamp( roughnessFactor * mix( 0.86, 1.12, dwBlot ), 0.04, 1.0 );`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = dwK == 3.0 ? 0.12 : vTown.y;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        if ( dwK == 3.0 ) totalEmissiveRadiance = ( vec3( 1.0, 0.347, 0.0525 ) * vColor.a * 1.25 * mix( 0.06, 1.35, dwRoomLit ) + diffuseColor.rgb * dwRoomLit * 0.9 ) * dwRoomTint * uDwNight;
        else if ( dwK == 4.0 ) totalEmissiveRadiance = vec3( 1.0, 0.723, 0.352 ) * 2.2 * uDwNight;
        else if ( dwK == 5.0 ) totalEmissiveRadiance = vec3( 1.0, 0.658, 0.063 ) * 1.1 * uDwNight;
        else if ( dwK == 6.0 ) totalEmissiveRadiance = vec3( 1.0, 0.624, 0.254 ) * 1.25 * uDwNight;`);
  };
  m.customProgramCacheKey = () => 'town';
  return m;
}
