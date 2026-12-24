/**
 * The cars in the street, all of them, in one draw call (ECYR, Dec 2026).
 *
 * A car used to be four or five meshes with their own materials and textures, and each one was
 * drawn again for its shadow: fifty cars, two hundred draws, seven thousand triangles apiece.
 * Here every model is baked once, after the pack loads:
 *
 *  - its parts become one geometry, with what each part is (paint, glass, tyre, lamp…) written
 *    on its vertices, and its pictures go into one atlas shared by the whole street;
 *  - meshoptimizer makes two lighter versions, and there is a third of seventy triangles for the
 *    far end of the street. They change at 26 and 52 units, so never close enough to notice;
 *  - one `BatchedMesh` draws them all, skipping by itself the ones out of view. In the sun's
 *    shadow pass only the near ones are drawn, in their light version.
 *
 * It is also where a car is kept visible at night. A dark one standing in its lane was a black
 * hole in the road, and it is an obstacle: the lamps and reflectors are lit at both ends, the
 * paint never goes under a minimum, and a thin rim of street light runs along its edges. All of
 * it is arithmetic in the one shader: no lights, no passes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { interiorUniforms } from './pbr';
import { carTemplates, type CarTemplate } from './carpack';

/** What a vertex belongs to (third component of `aCar`, plus 16 when it takes the car's paint). */
const KIND = { none: 0, glass: 1, head: 2, tail: 3, amber: 4, beaconRed: 5, beaconBlue: 6, sign: 7 } as const;
const PAINT = 16;
/** Lamps that are on, in `Fleet.lamps`. */
export const LAMP = { brake: 1, amber: 2, beacon: 4, beaconOther: 8 } as const;

export interface FleetModel { name: string; lods: THREE.BufferGeometry[]; length: number; width: number; height: number }

/** Past these distances (world units; 1.48 m each) a car is drawn lighter. */
const LOD_MID = 26, LOD_FAR = 52, SLACK = 2;

let detail: 'low' | 'medium' | 'high' = 'medium';
/** Before the pack loads: size of the atlas, weight of the near model, clear coat or not. */
export function setFleetDetail(d: 'low' | 'medium' | 'high'): void { detail = d; }

let simplifier = false;
export async function prepareFleet(): Promise<void> {
  try { await MeshoptSimplifier.ready; simplifier = MeshoptSimplifier.supported; } catch { simplifier = false; }
}

/* ------------------------------------------------------------------ *
 * The atlas                                                           *
 * ------------------------------------------------------------------ */

type Tile = { x: number; y: number; s: number };
/** 2048 units a side whatever its real size: body pictures take 512, wheels and lamps 256. */
class Atlas {
  readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly k: number;
  private big = 0;
  private small: Tile | null = null;
  private smallN = 0;
  private readonly tiles = new Map<CanvasImageSource, Tile>();
  private swatches: Tile;
  private swatchN = 0;

  constructor(size: number) {
    this.canvas.width = this.canvas.height = size;
    this.k = size / 2048;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.fillStyle = '#fff';
    this.ctx.fillRect(0, 0, size, size);
    this.swatches = this.next(256);
  }

  private next(s: 256 | 512): Tile {
    if (s === 512) { const n = this.big++; return { x: (n % 4) * 512, y: (n >> 2) * 512, s }; }
    if (!this.small || this.smallN === 4) { this.small = this.next(512); this.smallN = 0; }
    const n = this.smallN++;
    return { x: this.small.x + (n % 2) * 256, y: this.small.y + (n >> 1) * 256, s };
  }

  add(img: CanvasImageSource, s: 256 | 512): Tile {
    let t = this.tiles.get(img);
    if (!t) {
      this.tiles.set(img, (t = this.next(s)));
      if (this.big > 16) console.warn('[Da World] the car atlas is full');
      this.ctx.drawImage(img, t.x * this.k, t.y * this.k, s * this.k, s * this.k);
    }
    return t;
  }

  /** Where one flat colour lives: [u, v]. */
  private readonly flat = new Map<string, [number, number]>();
  swatch(color: string): [number, number] {
    let p = this.flat.get(color);
    if (!p) {
      const n = this.swatchN++, x = this.swatches.x + (n % 4) * 64, y = this.swatches.y + (n >> 2) * 64;
      this.ctx.fillStyle = color;
      this.ctx.fillRect(x * this.k, y * this.k, 64 * this.k, 64 * this.k);
      this.flat.set(color, (p = [(x + 32) / 2048, (y + 32) / 2048]));
    }
    return p;
  }
}

let atlas: Atlas | null = null;
let material: THREE.MeshStandardMaterial | null = null;

/* ------------------------------------------------------------------ *
 * Baking a model                                                      *
 * ------------------------------------------------------------------ */

/** Give a piece the attributes every piece has: position, normal, uv into the atlas, what it is. */
function dress(g: THREE.BufferGeometry, rough: number, metal: number, kind: number | ((z: number) => number), uv: Tile | [number, number]): THREE.BufferGeometry {
  const n = g.getAttribute('position').count, pos = g.getAttribute('position'), car = new Uint8Array(n * 4), out = new Float32Array(n * 2);
  const src = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  for (let i = 0; i < n; i++) {
    car[i * 4] = rough * 255; car[i * 4 + 1] = metal * 255;
    car[i * 4 + 2] = typeof kind === 'number' ? kind : kind(pos.getZ(i));
    if (Array.isArray(uv) || !src) { const f = Array.isArray(uv) ? uv : [0, 0]; out[i * 2] = f[0]; out[i * 2 + 1] = f[1]; continue; }
    // half a texel in from the edge of the tile, or the neighbour shows through the mipmaps
    const inset = 1.5 / uv.s, fit = (v: number) => Math.min(1 - inset, Math.max(inset, v >= 0 && v <= 1 ? v : v - Math.floor(v)));
    out[i * 2] = (uv.x + fit(src.getX(i)) * uv.s) / 2048;
    out[i * 2 + 1] = (uv.y + fit(src.getY(i)) * uv.s) / 2048;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(out, 2));
  g.setAttribute('aCar', new THREE.BufferAttribute(car, 4));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'aCar'].includes(k)) g.deleteAttribute(k);
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}

/** The same model with fewer triangles (or itself, when there is no simplifier). */
function lighter(g: THREE.BufferGeometry, triangles: number, error: number): THREE.BufferGeometry {
  const index = new Uint32Array(g.index!.array);
  if (!simplifier || index.length / 3 <= triangles * 1.1) return g;
  const pos = g.getAttribute('position').array as Float32Array, nor = g.getAttribute('normal').array as Float32Array, uv = g.getAttribute('uv').array as Float32Array;
  const n = pos.length / 3, extra = new Float32Array(n * 5);
  for (let i = 0; i < n; i++) { extra[i * 5] = nor[i * 3]; extra[i * 5 + 1] = nor[i * 3 + 1]; extra[i * 5 + 2] = nor[i * 3 + 2]; extra[i * 5 + 3] = uv[i * 2] * 8; extra[i * 5 + 4] = uv[i * 2 + 1] * 8; }
  const [small] = MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, extra, 5, [0.25, 0.25, 0.25, 0.5, 0.5], null, triangles * 3, error, ['Permissive', 'Prune']);
  // only the vertices that are left
  const map = new Int32Array(n).fill(-1), idx = new Uint16Array(small.length); let m = 0;
  for (let i = 0; i < small.length; i++) { const v = small[i]; if (map[v] < 0) map[v] = m++; idx[i] = map[v]; }
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'aCar']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute, k = a.itemSize, src = a.array as Float32Array, dst = new (src.constructor as Float32ArrayConstructor)(m * k);
    for (let v = 0; v < n; v++) if (map[v] >= 0) for (let c = 0; c < k; c++) dst[map[v] * k + c] = src[v * k + c];
    out.setAttribute(name, new THREE.BufferAttribute(dst, k));
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** The car at the far end of the street: a body, a cabin, four tyres and its lamps. */
function standIn(w: number, h: number, l: number, white: [number, number], dark: [number, number]): THREE.BufferGeometry {
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, kind: number, uv: [number, number], rough: number, ti = 0, tz = 0): THREE.BufferGeometry => {
    const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1], E = [x0 + ti, y1, z0 + tz], F = [x1 - ti, y1, z0 + tz], G = [x1 - ti, y1, z1 - tz], H = [x0 + ti, y1, z1 - tz], p: number[] = [];
    for (const [a, b, c, d] of [[D, C, G, H], [B, A, E, F], [C, B, F, G], [A, D, H, E], [H, G, F, E]]) for (const v of [a, b, c, a, c, d]) p.push(v[0] * w, v[1] * h, v[2] * l);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    return dress(g, rough, 0.2, kind, uv);
  };
  const lamp = (x: number, front: boolean): THREE.BufferGeometry => box(x - 0.09, x + 0.09, 0.42, 0.52, front ? 0.49 : -0.505, front ? 0.505 : -0.49, front ? KIND.head : KIND.tail, white, 0.3);
  const list = [
    box(-0.5, 0.5, 0.2, 0.62, -0.5, 0.5, PAINT, white, 0.35, 0.02, 0.04), box(-0.43, 0.43, 0.62, 0.97, -0.28, 0.18, KIND.glass, white, 0.1, 0.07, 0.09), box(-0.36, 0.36, 0.955, 0.985, -0.2, 0.1, PAINT, white, 0.35, 0.03, 0.03),
    lamp(-0.36, true), lamp(0.36, true), lamp(-0.36, false), lamp(0.36, false),
  ];
  for (const x of [-0.5, 0.42]) for (const z of [-0.36, 0.26]) list.push(box(x, x + 0.08, 0, 0.34, z, z + 0.14, KIND.none, dark, 0.9));
  return mergeGeometries(list, false)!;
}

const models = new Map<string, FleetModel>();
const NEAR_TRIS = { low: 1500, medium: 2600, high: 4600 }, MID_TRIS = { low: 420, medium: 700, high: 1100 };

function finish(name: string, full: THREE.BufferGeometry, length: number, width: number, height: number): FleetModel {
  const a = atlas!, near = lighter(full, NEAR_TRIS[detail], 0.012), mid = lighter(full, MID_TRIS[detail], 0.05);
  const m = { name, lods: [near, mid, standIn(width, height, length, a.swatch('#ffffff'), a.swatch('#0b0b0d'))], length, width, height };
  models.set(name, m);
  return m;
}

function theAtlas(): Atlas { return (atlas ??= new Atlas(detail === 'low' ? 1024 : 2048)); }

/** An everyday car of the pack; `sign` puts a lit taxi sign on its roof. */
export function packModel(t: CarTemplate, sign = false): FleetModel {
  const name = t.kind + (sign ? '+sign' : ''), had = models.get(name);
  if (had) return had;
  const a = theAtlas(), white = a.swatch('#ffffff'), pieces = t.parts.map((p) => {
    const g = p.geometry.clone();
    if (p.role === 'glass') return dress(g, 0.06, 0.25, KIND.glass, white);
    if (p.role === 'lights') return dress(g, 0.25, 0.05, (z) => (z > 0 ? KIND.head : KIND.tail), p.image ? a.add(p.image, 256) : white);
    if (p.role === 'wheels') return dress(g, 0.6, 0.15, KIND.none, p.image ? a.add(p.image, 256) : a.swatch('#0b0b0d'));
    return dress(g, 0.35, 0.3, PAINT, p.image ? a.add(p.image, 512) : white);
  });
  if (sign) pieces.push(dress(new THREE.BoxGeometry(0.5, 0.16, 0.22).translate(0, t.height + 0.06, -0.1), 0.4, 0, KIND.sign, a.swatch('#ffe8ad')));
  return finish(name, mergeGeometries(pieces, false)!, t.length, t.width, t.height);
}

/** A model that is one mesh with a palette picture (the working vehicles), plus its lamps. */
export function paletteModel(name: string, body: THREE.BufferGeometry, palette: CanvasImageSource, lamps: { geometry: THREE.BufferGeometry; kind: keyof typeof KIND }[], size: { length: number; width: number; height: number }): FleetModel {
  const had = models.get(name);
  if (had) return had;
  const a = theAtlas(), white = a.swatch('#ffffff');
  const list = [dress(body, 0.42, 0.12, KIND.none, a.add(palette, 512)), ...lamps.map((l) => dress(l.geometry, 0.25, 0, KIND[l.kind], white))];
  return finish(name, mergeGeometries(list, false)!, size.length, size.width, size.height);
}

export function packModels(): FleetModel[] { return carTemplates().map((t) => packModel(t)); }

/* ------------------------------------------------------------------ *
 * The one material                                                    *
 * ------------------------------------------------------------------ */

function theMaterial(): THREE.MeshStandardMaterial {
  if (material) return material;
  const map = new THREE.CanvasTexture(theAtlas().canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = detail === 'low' ? 1 : 4;
  const m = detail === 'high' ? new THREE.MeshPhysicalMaterial({ map, clearcoat: 0.7, clearcoatRoughness: 0.12 }) : new THREE.MeshStandardMaterial({ map });
  m.name = 'fleet'; m.envMapIntensity = 1.2;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uDwNight = interiorUniforms.uDwNight;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'attribute vec4 aCar;\nvarying vec4 vCar;\nvoid main() {')
      .replace('#include <color_vertex>', /* glsl */ `#include <color_vertex>
        float dwPaint = step( 15.5, aCar.z ), dwState = 0.0;
        #ifdef USE_BATCHING_COLOR
          dwState = floor( vColor.a * 255.0 + 0.5 );
          vColor = vec4( mix( vec3( 1.0 ), vColor.rgb, dwPaint ), 1.0 );
        #endif
        float dwKind = aCar.z - 16.0 * dwPaint, dwOn = 0.0;
        if ( dwKind > 2.5 && dwKind < 3.5 ) dwOn = mod( dwState, 2.0 );
        else if ( dwKind > 3.5 && dwKind < 4.5 ) dwOn = mod( floor( dwState / 2.0 ), 2.0 );
        else if ( dwKind > 4.5 && dwKind < 5.5 ) dwOn = mod( floor( dwState / 4.0 ), 2.0 );
        else if ( dwKind > 5.5 && dwKind < 6.5 ) dwOn = mod( floor( dwState / 8.0 ), 2.0 );
        vCar = vec4( aCar.xy / 255.0, dwKind, dwOn );`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uDwNight;\nvarying vec4 vCar;\nvoid main() {')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCar.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vCar.y;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        float dwKind = floor( vCar.z + 0.5 );
        if ( dwKind == 1.0 ) diffuseColor.rgb = vec3( 0.012, 0.02, 0.03 );
        else if ( dwKind == 4.0 ) diffuseColor.rgb = vec3( 0.32, 0.13, 0.015 );
        else if ( dwKind == 5.0 ) diffuseColor.rgb = vec3( 0.25, 0.02, 0.015 );
        else if ( dwKind == 6.0 ) diffuseColor.rgb = vec3( 0.015, 0.03, 0.2 );`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        float dwLit = smoothstep( 0.02, 0.35, uDwNight ); // lamps go on early
        if ( dwKind == 2.0 ) totalEmissiveRadiance += ( diffuseColor.rgb * ( 0.2 + 2.2 * dwLit ) + 0.55 * dwLit ) * vec3( 1.0, 0.9, 0.68 );
        else if ( dwKind == 3.0 ) totalEmissiveRadiance += vec3( 1.0, 0.045, 0.025 ) * ( ( 0.25 + max( diffuseColor.r, 0.2 ) ) * 1.3 * dwLit + 1.5 * vCar.w );
        else if ( dwKind == 4.0 ) totalEmissiveRadiance += vec3( 1.0, 0.42, 0.02 ) * 1.4 * vCar.w;
        else if ( dwKind == 5.0 ) totalEmissiveRadiance += vec3( 1.0, 0.04, 0.03 ) * 1.8 * vCar.w;
        else if ( dwKind == 6.0 ) totalEmissiveRadiance += vec3( 0.05, 0.2, 1.0 ) * 2.0 * vCar.w;
        else if ( dwKind == 7.0 ) totalEmissiveRadiance += vec3( 1.0, 0.66, 0.06 ) * 1.1 * uDwNight;`)
      .replace('#include <opaque_fragment>', /* glsl */ `
        // Dusk and night: the lamps of the street on bonnet and roof, a rim along the edges, and
        // never less than this on the paint. A black car is an obstacle before it is a black car.
        float dwDusk = smoothstep( 0.04, 0.5, uDwNight ), dwRim = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
        float dwUp = saturate( dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
        outgoingLight += dwDusk * ( ( diffuseColor.rgb + 0.05 ) * vec3( 0.16, 0.18, 0.22 ) + dwRim * dwRim * vec3( 0.13, 0.15, 0.19 ) + dwUp * dwUp * ( diffuseColor.rgb + 0.12 ) * vec3( 0.42, 0.36, 0.27 ) );
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fleet';
  return (material = m);
}

/* ------------------------------------------------------------------ *
 * The street's cars                                                   *
 * ------------------------------------------------------------------ */

const tint = new THREE.Vector4();

export class Fleet {
  readonly mesh: THREE.BatchedMesh;
  private readonly ids: Int32Array[] = [];
  private readonly lod: Uint8Array;
  private readonly shown: Uint8Array;
  private readonly casts: Uint8Array;
  private readonly lampsOn: Uint8Array;

  /** One entry per car, in the order they will be placed. */
  constructor(private readonly cars: readonly { model: FleetModel; color: THREE.ColorRepresentation }[]) {
    const used = [...new Set(cars.map((c) => c.model))], n = cars.length, at = new Map<FleetModel, Int32Array>();
    let v = 0, i = 0;
    for (const m of used) for (const g of m.lods) { v += g.getAttribute('position').count; i += g.index!.count; }
    const mesh = (this.mesh = new THREE.BatchedMesh(Math.max(1, n), Math.max(3, v), Math.max(3, i), theMaterial()));
    mesh.name = 'fleet'; mesh.sortObjects = false; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
    for (const m of used) at.set(m, Int32Array.from(m.lods, (g) => mesh.addGeometry(g)));
    this.lod = new Uint8Array(n); this.shown = new Uint8Array(n); this.casts = new Uint8Array(n); this.lampsOn = new Uint8Array(n);
    const c = new THREE.Color();
    cars.forEach((car, k) => {
      const g = at.get(car.model)!;
      this.ids.push(g);
      mesh.addInstance(g[0]);
      c.set(car.color); mesh.setColorAt(k, tint.set(c.r, c.g, c.b, 0));
      mesh.setVisibleAt(k, false);
    });
    // the sun sees only the near cars, and their light version
    const before = mesh.onBeforeShadow, state = this;
    mesh.onBeforeShadow = function (...a: Parameters<typeof before>) {
      for (let k = 0; k < n; k++) { if (!state.shown[k]) continue; if (state.casts[k]) mesh.setGeometryIdAt(k, state.ids[k][1]); else mesh.setVisibleAt(k, false); }
      before.apply(mesh, a);
    };
    mesh.onAfterShadow = () => { for (let k = 0; k < n; k++) { if (!state.shown[k]) continue; mesh.setGeometryIdAt(k, state.ids[k][state.lod[k]]); mesh.setVisibleAt(k, true); } };
  }

  /** Put car `k` where `matrix` says; `distance` is from the eye. `shadow`: near enough for the sun. */
  place(k: number, matrix: THREE.Matrix4, distance: number, shadow: boolean): void {
    const m = this.mesh, was = this.lod[k];
    m.setMatrixAt(k, matrix);
    const lod = distance > LOD_FAR + (was === 2 ? -SLACK : SLACK) ? 2 : distance > LOD_MID + (was >= 1 ? -SLACK : SLACK) ? 1 : 0;
    if (lod !== was) { this.lod[k] = lod; m.setGeometryIdAt(k, this.ids[k][lod]); }
    this.casts[k] = shadow ? 1 : 0;
    if (!this.shown[k]) { this.shown[k] = 1; m.setVisibleAt(k, true); }
  }

  hide(k: number): void { if (this.shown[k]) { this.shown[k] = 0; this.mesh.setVisibleAt(k, false); } }

  /** Which of its lamps are on (LAMP bits). */
  lamps(k: number, bits: number): void {
    if (this.lampsOn[k] === bits) return;
    this.lampsOn[k] = bits;
    this.mesh.getColorAt(k, tint); tint.w = bits / 255;
    this.mesh.setColorAt(k, tint);
  }

  get count(): number { return this.cars.length; }

  /** The buffers of this street (the baked models and their atlas stay for the next one). */
  dispose(): void { this.mesh.removeFromParent(); this.mesh.dispose(); }
}
