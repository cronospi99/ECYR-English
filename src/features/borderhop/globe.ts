/**
 * Border Hop — el planeta 3D, vectorial.
 *
 * Los países ya no son una textura: son mallas trianguladas sobre la esfera (globeMesh.ts) y las fronteras
 * y costas son líneas 3D, así que se ven nítidos en un proyector 4K y con el máximo acercamiento.
 * - Mapa: primero el 110m que ya cargó el juego (al instante) y, en cuanto llega, el world-atlas 50m
 *   (/vendor/countries-50m.json, ~230 KB gz), que se procesa en un Web Worker (globe.worker.ts).
 *   El grafo del juego sigue saliendo del 110m (graph.ts): aquí solo cambia el dibujo.
 * - Colores de estado por vértice (un solo draw call para todos los países); al cambiar la ruta solo se
 *   reescribe ese búfer. Los países en juego llevan un contorno blanco (más grueso el último).
 * - Océano con degradado, plataforma costera, brillo especular y halo de atmósfera (fresnel); luz de
 *   estudio fija respecto a la cámara para que la cara visible siempre se lea bien.
 *
 * Se carga perezosamente (import('./globe')). Render bajo demanda: el bucle solo corre mientras algo se
 * mueve (giro, inercia, enfoque, pulso del último país). dispose() libera todo.
 */
import * as THREE from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { geoEquirectangular, geoGraticule10, geoPath } from 'd3-geo';
import type { Position } from 'geojson';
import { playableCode, type World } from './graph';
import { SHAPE_CODE } from './data/links';
import type { Mark } from './game';
import { ringsOf, segments, tessellate } from './globeMesh';
import type { PlanetData } from './globeData';

export const MARK_COLOR: Record<Mark, string> = {
  start: '#3b82f6',
  end: '#f43f5e',
  green: '#22c55e',
  yellow: '#facc15',
  gray: '#94a3b8',
};

/** Pinta el mapa plano (equirectangular) con los colores de la ruta. Lo usa la vista 2D (sin WebGL). */
export function paintMap(canvas: HTMLCanvasElement, world: World, marks: ReadonlyMap<string, Mark>, focus?: string | null) {
  const W = canvas.width, H = canvas.height, k = W / 2048;
  const ctx = canvas.getContext('2d')!;
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#070c17'); sea.addColorStop(0.5, '#0b1529'); sea.addColorStop(1, '#070c17');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
  const proj = geoEquirectangular().fitSize([W, H], { type: 'Sphere' });
  const path = geoPath(proj, ctx);

  ctx.beginPath(); path(geoGraticule10());
  ctx.strokeStyle = 'rgba(90,125,185,0.09)'; ctx.lineWidth = 1 * k; ctx.stroke();

  for (const s of world.shapes) {
    ctx.beginPath(); path(s.feature);
    const m = s.code ? marks.get(s.code) : undefined;
    ctx.fillStyle = m ? MARK_COLOR[m] : s.code ? '#1d2c4a' : '#141d31';
    ctx.fill();
  }
  ctx.beginPath();
  for (const s of world.shapes) path(s.feature);
  ctx.strokeStyle = 'rgba(130,175,255,0.5)'; ctx.lineWidth = 0.9 * k; ctx.stroke();
  // countries with no shape on this map (Singapore): a dot at their marker
  for (const [code, m] of marks) {
    if (world.shapes.some((s) => s.code === code)) continue;
    const a = world.anchor.get(code);
    if (!a) continue;
    const [x, y] = proj(a)!;
    ctx.beginPath(); ctx.arc(x, y, 6 * k, 0, Math.PI * 2);
    ctx.fillStyle = MARK_COLOR[m]; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * k; ctx.stroke();
  }
  // white outline on the countries in play, thicker on the newest one
  for (const s of world.shapes) {
    if (!s.code || !marks.has(s.code)) continue;
    ctx.beginPath(); path(s.feature);
    ctx.strokeStyle = s.code === focus ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = (s.code === focus ? 3 : 1.4) * k;
    ctx.stroke();
  }
}

/** lat/lng → punto en la esfera (misma convención que globeMesh.toXYZ y la textura del océano). */
function latLng(lat: number, lng: number, r: number) {
  const phi = ((90 - lat) * Math.PI) / 180, theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(-(r * Math.sin(phi) * Math.cos(theta)), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

/** Hasta dónde se inclina la vista hacia un polo (más allá el mapa se vería de cabeza). */
const MAX_LAT = 78;
const wrapLng = (l: number) => ((((l + 180) % 360) + 360) % 360) - 180;

/** Giro del planeta que pone (lat, lng) de frente a la cámara con el norte arriba. */
function facing(lat: number, lng: number) {
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-(lng + 90) * Math.PI) / 180);
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (lat * Math.PI) / 180);
  return qx.multiply(qy);
}

// ------------------------------------------------------------------------------------ planet data

const HI_RES_URL = '/vendor/countries-50m.json';

/** Mapa listo para dibujar: los búferes y, por forma, el país jugable al que pertenece. */
interface Planet {
  data: PlanetData;
  codes: (string | null)[];
  byCode: Map<string, number[]>;
  hi: boolean;
}

function planetOf(data: PlanetData, codes: (string | null)[], hi: boolean): Planet {
  const byCode = new Map<string, number[]>();
  codes.forEach((c, i) => { if (c) byCode.set(c, [...(byCode.get(c) ?? []), i]); });
  return { data, codes, byCode, hi };
}

/** El mapa 110m del juego, convertido en el hilo principal (pocos ms): se ve mientras llega el 50m. */
const lowCache = new WeakMap<World, Planet>();
function lowRes(world: World): Planet {
  let p = lowCache.get(world);
  if (p) return p;
  const geoms = world.shapes.map((s) => s.feature.geometry);
  const land = tessellate(geoms);
  const parts = geoms.map((g) => segments(ringsOf(g), 1));
  const outlineRanges = new Int32Array(geoms.length * 2);
  let at = 0;
  parts.forEach((s, i) => { outlineRanges[i * 2] = at; outlineRanges[i * 2 + 1] = s.length; at += s.length; });
  const outlines = new Float32Array(at);
  parts.forEach((s, i) => outlines.set(s, outlineRanges[i * 2]));
  const data: PlanetData = {
    names: [], ids: [], position: land.position, index: land.index, ranges: land.ranges,
    borders: new Float32Array(0), coasts: outlines, outlines, outlineRanges,
  };
  p = planetOf(data, world.shapes.map((s) => s.code), false);
  lowCache.set(world, p);
  return p;
}

/** El mapa 50m: se descarga y triangula una sola vez por sesión (en un worker si se puede). */
let hiRes: Promise<Planet> | null = null;
function loadHiRes(): Promise<Planet> {
  hiRes ??= new Promise<PlanetData>((resolve, reject) => {
    const w = new Worker(new URL('./globe.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ ok: boolean; data: PlanetData; error: string }>) => {
      w.terminate();
      if (e.data.ok) resolve(e.data.data); else reject(new Error(e.data.error));
    };
    w.onerror = (e) => { w.terminate(); reject(new Error(e.message || 'worker failed')); };
    w.postMessage({ url: HI_RES_URL, merge: SHAPE_CODE });
  })
    // no worker (or it failed): same work on the main thread
    .catch(async () => {
      const [{ buildPlanet }, topo] = await Promise.all([
        import('./globeData'),
        fetch(HI_RES_URL).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }),
      ]);
      return buildPlanet(topo, SHAPE_CODE);
    })
    .then((d) => planetOf(d, d.names.map((n, i) => playableCode(n, d.ids[i])), true))
    .catch((e) => { hiRes = null; throw e; });
  return hiRes;
}

// ------------------------------------------------------------------------------------ look

const R_LAND = 1.0008, R_GRID = 1.0003, R_LINE = 1.0016, R_OUTLINE = 1.0024;
/** Luz de estudio en coordenadas de cámara (arriba a la izquierda, delante). */
const LIGHT = new THREE.Vector3(-0.55, 0.5, 0.67).normalize();
const LAND = new THREE.Color('#25406e'), OTHER = new THREE.Color('#1a2944');
const MARK_LINEAR = Object.fromEntries(Object.entries(MARK_COLOR).map(([k, v]) => [k, new THREE.Color(v)])) as Record<Mark, THREE.Color>;

/** Relief for the land and the sea floor: a few octaves of ridged noise fixed to the planet, drawn once into a small cube
 *  map, so while the globe turns it costs one or two texture reads. Phones and weak PCs go without it. */
const RELIEF_VS = 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const RELIEF_FS = /* glsl */ `
varying vec3 vP;
float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); i += 200.;
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 p = normalize(vP); float h = 0., a = .55, k = 7.;
  for (int o = 0; o < 4; o++) { h += a * (1. - abs(2. * vnoise(p * k + float(o) * 11.3) - 1.)); a *= .5; k *= 2.17; }
  gl_FragColor = vec4(h, 0., 0., 1.);
}`;
function bakeRelief(renderer: THREE.WebGLRenderer): THREE.WebGLCubeRenderTarget {
  const rt = new THREE.WebGLCubeRenderTarget(640, { type: THREE.HalfFloatType, format: THREE.RedFormat, colorSpace: THREE.NoColorSpace, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const geo = new THREE.BoxGeometry(2, 2, 2), mat = new THREE.ShaderMaterial({ vertexShader: RELIEF_VS, fragmentShader: RELIEF_FS, side: THREE.BackSide, depthTest: false, depthWrite: false });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(geo, mat));
  new THREE.CubeCamera(0.1, 10, rt).update(renderer, scene);
  geo.dispose(); mat.dispose();
  return rt;
}
const LAND_VS = /* glsl */ `
attribute vec4 tint;
varying vec4 vT; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vL;
uniform vec3 uLight;
void main() {
  vT = tint; vP = position;
  vL = normalize(uLight * mat3(modelViewMatrix)); // the light as the planet sees it, for the slopes
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * position);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const LAND_FS = /* glsl */ `
uniform vec3 uLight;
varying vec4 vT; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vL;
#ifdef RELIEF
uniform samplerCube uRelief;
#endif
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  float nl = max(dot(n, uLight), 0.0);
  // countries in play keep their state colour almost flat (legible); the rest get studio shading
  float shade = mix(0.5 + 0.62 * nl, 0.86 + 0.2 * nl, vT.a);
  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  float hill = 1.0;
#ifdef RELIEF
  // mountains: how much the ground rises toward the light, and valleys a little deeper in tone
  float h0 = textureCube(uRelief, vP).r, h1 = textureCube(uRelief, vP + vL * 0.006).r;
  hill = clamp(1.0 + (h0 - h1) * 8.0 * mix(1.0, 0.3, vT.a), 0.55, 1.7) * mix(0.72 + 0.66 * h0, 1.0, vT.a * 0.8);
#endif
  vec3 c = vT.rgb * shade * hill + vec3(0.10, 0.22, 0.55) * fr * (0.55 - 0.4 * vT.a);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const SEA_VS = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vUv = uv; vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const SEA_FS = /* glsl */ `
uniform sampler2D map; uniform vec3 uLight;
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
#ifdef RELIEF
uniform samplerCube uRelief;
#endif
void main() {
  vec3 n = normalize(vN), v = normalize(vV);
  vec3 base = texture2D(map, vUv).rgb;
  float nl = max(dot(n, uLight), 0.0);
#ifdef RELIEF
  base *= 0.72 + 0.5 * textureCube(uRelief, vP.zxy, 2.0).r; // the sea floor: ridges and basins, barely there
#endif
  // broad, faint sheen toward the light (a tight glint reads as a smudge on a map) and a thin blue limb
  float spec = pow(max(dot(n, normalize(uLight + v)), 0.0), 14.0);
  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  vec3 c = base * (0.45 + 0.8 * nl) + vec3(0.16, 0.3, 0.6) * spec * 0.1 + vec3(0.12, 0.28, 0.75) * fr * 0.38;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const HALO_VS = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const HALO_FS = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main() {
  // back faces: 0 at the rim of the halo, ~0.5 where it meets the planet's limb
  float d = clamp(-dot(normalize(vN), normalize(vV)) * 2.1, 0.0, 1.0);
  float i = pow(d, 2.8) * 0.75;
  // alpha = intensity: the canvas is transparent, so the page background must show through the faint part
  gl_FragColor = vec4(vec3(0.30, 0.55, 1.0) * i, i);
}`;

/**
 * Océano equirectangular: degradado de profundidad + plataforma costera (baja frecuencia: 1–2K basta).
 * Las costas llegan como segmentos xyz (los mismos de las líneas 3D), así coinciden con el mapa que se ve.
 */
function paintOcean(canvas: HTMLCanvasElement, coasts: Float32Array) {
  const W = canvas.width, H = canvas.height, k = W / 2048;
  const ctx = canvas.getContext('2d')!;
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#050a16'); sea.addColorStop(0.22, '#0a1730'); sea.addColorStop(0.5, '#0d1d3c');
  sea.addColorStop(0.78, '#0a1730'); sea.addColorStop(1, '#050a16');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
  // xyz (latLng convention) → canvas pixel
  const px = (i: number): [number, number] => {
    const x = coasts[i], y = coasts[i + 1], z = coasts[i + 2];
    let lng = (Math.atan2(z, -x) * 180) / Math.PI - 180;
    if (lng < -180) lng += 360;
    const lat = 90 - (Math.acos(Math.max(-1, Math.min(1, y))) * 180) / Math.PI;
    return [((lng + 180) / 360) * W, ((90 - lat) / 180) * H];
  };
  const path = new Path2D();
  for (let i = 0; i < coasts.length; i += 6) {
    const [ax, ay] = px(i), [bx, by] = px(i + 3);
    if (Math.abs(ax - bx) > W / 2) continue; // crosses the antimeridian
    path.moveTo(ax, ay); path.lineTo(bx, by);
  }
  // what is wide and soft goes on a small canvas and is stretched (a wide brush over every coast at full size freezes slow PCs)
  const small = document.createElement('canvas'); small.width = W / 4; small.height = H / 4;
  const c4 = small.getContext('2d')!;
  ctx.lineJoin = ctx.lineCap = c4.lineJoin = c4.lineCap = 'round';
  // the land casts a soft shadow on the water (away from the light), so it reads as a raised piece and not as a print
  c4.setTransform(0.25, 0, 0, 0.25, 1.3 * k, 1.3 * k);
  for (const [w, a] of [[16, 0.14], [7, 0.26]] as const) { c4.strokeStyle = `rgba(1,4,12,${a})`; c4.lineWidth = w * k; c4.stroke(path); }
  // shallow water around the coasts: wide, faint strokes, then narrower and brighter
  c4.setTransform(0.25, 0, 0, 0.25, 0, 0);
  const shallow = (g: CanvasRenderingContext2D, w: number, a: number) => { g.strokeStyle = `rgba(52,112,196,${a})`; g.lineWidth = w * k; g.stroke(path); };
  shallow(c4, 36, 0.06); shallow(c4, 18, 0.08);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, W, H);
  shallow(ctx, 8, 0.11); shallow(ctx, 3, 0.15);
}

export interface GlobeOptions { lite: boolean; reduced: boolean }

/** Dónde se ve un país en pantalla (px dentro del host). front = está en la cara visible del planeta. */
export interface PinPos { x: number; y: number; front: boolean }
/** Conexión dibujada entre dos países en juego; sea = se cruza por mar (arco más alto y azul claro). */
export type GlobeLink = readonly [string, string, boolean?];

type Lines = THREE.LineSegments | LineSegments2;

export class Globe {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(40, 1, 0.2, 200);
  private earth = new THREE.Group();
  private sea: THREE.CanvasTexture;
  private glowTex: THREE.CanvasTexture;
  private relief: THREE.WebGLCubeRenderTarget | null = null;
  private uRelief: { value: THREE.CubeTexture | null } = { value: null };
  private landMat: THREE.ShaderMaterial;
  private borderMat: LineMaterial;
  private coastMat: LineMaterial | THREE.LineBasicMaterial;
  private outlineMat: LineMaterial;
  private focusMat: LineMaterial;
  private lineMats: LineMaterial[];
  private planet: Planet | null = null;
  private land: THREE.Mesh | null = null;
  private tint: THREE.BufferAttribute | null = null;
  private borders: Lines | null = null;
  private coasts: Lines | null = null;
  private outlines = new THREE.Group();
  private markers = new THREE.Group();
  private arcs = new THREE.Group();
  private marks: ReadonlyMap<string, Mark> = new Map();
  private newestCode: string | null = null;
  private disposables: { dispose(): void }[] = [];
  private raf = 0;
  private last = 0;
  // the view is a longitude and a latitude, so north always stays up (like Google Earth): no tumbling upside down
  private lat = 10;
  private lng = -40;
  private aim: { lat: number; lng: number } | null = null;
  private zoomTarget: number | null = null;
  private vel = { x: 0, y: 0 };
  private pulseUntil = 0;
  private newest: THREE.Sprite | null = null;
  private ro: ResizeObserver;
  private off: (() => void)[] = [];
  private dead = false;
  private pin: { code: string; cb: (p: PinPos | null) => void } | null = null;

  constructor(private host: HTMLElement, private world: World, private opts: GlobeOptions) {
    // MSAA on the default framebuffer (no half-float targets here), also on phones: the borders are vectors
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const el = this.renderer.domElement;
    el.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    el.setAttribute('aria-hidden', 'true');
    host.appendChild(el);

    this.camera.position.set(0, 0, 3);
    this.scene.add(this.earth);

    if (!opts.lite) this.relief = bakeRelief(this.renderer);
    const defines: Record<string, string> = this.relief ? { RELIEF: '1' } : {}, uRelief = this.uRelief;
    uRelief.value = this.relief?.texture ?? null;
    // ocean
    const sc = document.createElement('canvas');
    sc.width = opts.lite ? 1024 : 2048; sc.height = sc.width / 2;
    this.sea = new THREE.CanvasTexture(sc);
    this.sea.colorSpace = THREE.SRGBColorSpace;
    this.sea.anisotropy = Math.min(opts.lite ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy());
    const seaGeo = new THREE.SphereGeometry(1, opts.lite ? 96 : 144, opts.lite ? 64 : 96);
    const seaMat = new THREE.ShaderMaterial({ defines, vertexShader: SEA_VS, fragmentShader: SEA_FS, uniforms: { map: { value: this.sea }, uLight: { value: LIGHT }, uRelief } });
    this.earth.add(new THREE.Mesh(seaGeo, seaMat));

    // graticule, under the land
    const grid: Position[][] = [];
    for (let lng = -180; lng < 180; lng += 15) grid.push([[lng, -80], [lng, 80]]);
    for (let lat = -75; lat <= 75; lat += 15) grid.push([[-180, lat], [-90, lat], [0, lat], [90, lat], [180, lat]]);
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.BufferAttribute(segments(grid, 2), 3));
    const gridMat = new THREE.LineBasicMaterial({ color: 0x5a7db9, transparent: true, opacity: 0.16, depthWrite: false });
    const gridLines = new THREE.LineSegments(gridGeo, gridMat);
    gridLines.scale.setScalar(R_GRID);
    this.earth.add(gridLines);

    // land + lines (materials shared by the low- and high-detail maps)
    this.landMat = new THREE.ShaderMaterial({ defines, vertexShader: LAND_VS, fragmentShader: LAND_FS, uniforms: { uLight: { value: LIGHT }, uRelief } });
    this.borderMat = new LineMaterial({ color: 0x7c9fe0, linewidth: 1.15 });
    this.coastMat = opts.lite ? new THREE.LineBasicMaterial({ color: 0x86aef0 }) : new LineMaterial({ color: 0x86aef0, linewidth: 1.05 });
    this.outlineMat = new LineMaterial({ color: 0xeef3ff, linewidth: 2 });
    this.focusMat = new LineMaterial({ color: 0xffffff, linewidth: 3.6 });
    this.lineMats = [this.borderMat, this.outlineMat, this.focusMat, ...(this.coastMat instanceof LineMaterial ? [this.coastMat] : [])];
    this.earth.add(this.outlines, this.markers, this.arcs);

    // atmosphere halo
    const haloGeo = new THREE.SphereGeometry(1.15, 64, 48);
    const haloMat = new THREE.ShaderMaterial({ vertexShader: HALO_VS, fragmentShader: HALO_FS, blending: THREE.AdditiveBlending, side: THREE.BackSide, transparent: true, depthWrite: false });
    this.scene.add(new THREE.Mesh(haloGeo, haloMat));

    // stars, with a little variety in brightness and tint
    const sp: number[] = [], scol: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < (opts.lite ? 1200 : 2600); i++) {
      const r = 22 + Math.random() * 45, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      sp.push(r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), r * Math.cos(ph));
      const b = 0.35 + Math.random() ** 3 * 0.65;
      c.setHSL(Math.random() < 0.3 ? 0.6 : 0.12, 0.35, b);
      scol.push(c.r, c.g, c.b);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    starGeo.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3));
    const starMat = new THREE.PointsMaterial({ size: 0.19, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false });
    this.scene.add(new THREE.Points(starGeo, starMat));

    // marker glow
    const gc = document.createElement('canvas');
    gc.width = gc.height = 128;
    const gx = gc.getContext('2d')!;
    const grd = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.85)');
    grd.addColorStop(0.6, 'rgba(255,255,255,0.25)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    gx.fillStyle = grd; gx.fillRect(0, 0, 128, 128);
    this.glowTex = new THREE.CanvasTexture(gc);
    starMat.map = this.glowTex; // round, soft stars

    if (this.relief) this.disposables.push(this.relief);
    this.disposables.push(this.sea, seaGeo, seaMat, gridGeo, gridMat, this.landMat, ...this.lineMats, ...(this.coastMat instanceof LineMaterial ? [] : [this.coastMat]), haloGeo, haloMat, starGeo, starMat, this.glowTex);
    this.applyView();

    this.setPlanet(lowRes(world));
    loadHiRes().then((p) => { if (!this.dead) { this.setPlanet(p); this.kick(); } }).catch(() => { /* keep the 110m map */ });

    this.bindInput(el);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  /** Pinta los países con los colores de la ruta y pone marcadores, contornos y arcos. */
  setMarks(marks: ReadonlyMap<string, Mark>, newest: string | null, links: readonly GlobeLink[]) {
    if (this.dead) return;
    this.marks = new Map(marks);
    this.newestCode = newest;
    this.paintLand();
    this.buildOutlines();

    this.clearGroup(this.markers);
    this.newest = null;
    for (const [code, m] of marks) {
      const a = this.world.anchor.get(code);
      if (!a) continue;
      const smat = new THREE.SpriteMaterial({ map: this.glowTex, color: new THREE.Color(MARK_COLOR[m]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(smat);
      const big = m === 'start' || m === 'end';
      s.userData.base = big ? 0.11 : 0.075;
      s.position.copy(latLng(a[1], a[0], 1.012));
      this.markers.add(s);
      if (code === newest) this.newest = s;
    }

    this.clearGroup(this.arcs);
    for (const [x, y, sea] of links) {
      const a = this.world.anchor.get(x), b = this.world.anchor.get(y);
      if (!a || !b) continue;
      const va = latLng(a[1], a[0], 1), vb = latLng(b[1], b[0], 1);
      const angle = va.angleTo(vb);
      const pts: THREE.Vector3[] = [];
      // a sea crossing flies a little higher, so it reads as "over the water", not along a border
      const lift = sea ? Math.min(0.2, 0.03 + angle * 0.3) : Math.min(0.12, angle * 0.18);
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const p = va.clone().lerp(vb, t).normalize();
        pts.push(p.multiplyScalar(1.006 + Math.sin(Math.PI * t) * lift));
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, sea ? 0.0034 : 0.0042, 6, false);
      const mat = new THREE.MeshBasicMaterial({ color: sea ? 0x7dd3fc : 0xffffff, transparent: true, opacity: sea ? 0.75 : 0.9 });
      this.arcs.add(new THREE.Mesh(geo, mat));
    }
    if (newest && !this.opts.reduced) this.pulseUntil = performance.now() + 2600;
    this.kick();
  }

  /** Gira el planeta para ver estos países (y ajusta la distancia según lo separados que estén). */
  focus(codes: string[]) {
    const vs = codes.map((c) => this.world.anchor.get(c)).filter((a): a is [number, number] => !!a).map((a) => latLng(a[1], a[0], 1));
    if (!vs.length) return;
    const mid = vs.reduce((s, v) => s.add(v), new THREE.Vector3()).normalize();
    if (mid.lengthSq() < 0.5) mid.copy(vs[0]);
    const spread = Math.max(...vs.map((v) => v.angleTo(mid)));
    // back from vector to lat/lng (inverse of latLng)
    const lat = 90 - (Math.acos(THREE.MathUtils.clamp(mid.y, -1, 1)) * 180) / Math.PI;
    let lng = (Math.atan2(mid.z, -mid.x) * 180) / Math.PI - 180;
    if (lng < -180) lng += 360;
    const aim = { lat: THREE.MathUtils.clamp(lat, -MAX_LAT, MAX_LAT), lng };
    const z = THREE.MathUtils.clamp(2 + spread * 1.8, 2.1, 3.6);
    this.vel.x = this.vel.y = 0;
    if (this.opts.reduced) { this.lat = aim.lat; this.lng = aim.lng; this.applyView(); this.camera.position.z = z; this.aim = null; this.zoomTarget = null; }
    else { this.aim = aim; this.zoomTarget = z; }
    this.kick();
  }

  /**
   * Sigue un país en pantalla: `cb` recibe dónde se ve cada vez que el planeta se dibuja (al girar, acercar o
   * cambiar de tamaño), o null si el país no tiene marcador. Con `code` null deja de seguir.
   */
  track(code: string | null, cb?: (p: PinPos | null) => void) {
    this.pin = code && cb ? { code, cb } : null;
    this.emitPin();
  }

  /** Dónde se ve un país ahora mismo (px dentro del host), o null si no tiene marcador. */
  project(code: string): PinPos | null {
    const a = this.world.anchor.get(code);
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!a || !w || !h || this.dead) return null;
    this.earth.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    const p = latLng(a[1], a[0], 1.012).applyMatrix4(this.earth.matrixWorld);
    const toCam = this.camera.position.clone().sub(p).normalize();
    // a little margin: a country right on the rim is as good as hidden
    const front = p.clone().normalize().dot(toCam) > 0.15;
    const v = p.project(this.camera);
    return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h, front };
  }

  private emitPin() {
    const pin = this.pin;
    if (!pin || this.dead) return;
    pin.cb(this.project(pin.code));
  }

  /** [lon, lat] del punto del planeta bajo el cursor (coordenadas de pantalla), o null si ahí se ve el espacio o el borde. */
  lngLatAt(clientX: number, clientY: number): [number, number] | null {
    if (this.dead) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    this.earth.updateMatrixWorld();
    const hit = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
    if (!hit) return null;
    // back to the planet's own frame (inverse of latLng)
    const v = this.earth.worldToLocal(hit).normalize();
    const lat = 90 - (Math.acos(THREE.MathUtils.clamp(v.y, -1, 1)) * 180) / Math.PI;
    let lng = (Math.atan2(v.z, -v.x) * 180) / Math.PI - 180;
    if (lng < -180) lng += 360;
    return [lng, lat];
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    this.pin = null;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.off.forEach((f) => f());
    this.clearGroup(this.markers);
    this.clearGroup(this.arcs);
    this.clearGroup(this.outlines);
    this.dropPlanet();
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ------------------------------------------------------------------------------------ internals

  /** Cambia el mapa (110m → 50m): rehace relleno y líneas con los mismos materiales y colores. */
  private setPlanet(p: Planet) {
    this.dropPlanet();
    this.planet = p;
    const { data } = p;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
    this.tint = new THREE.BufferAttribute(new Float32Array((data.position.length / 3) * 4), 4);
    geo.setAttribute('tint', this.tint);
    geo.setIndex(new THREE.BufferAttribute(data.index, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    this.land = new THREE.Mesh(geo, this.landMat);
    this.land.scale.setScalar(R_LAND);
    this.earth.add(this.land);

    if (data.borders.length) this.borders = this.lines(data.borders, this.borderMat);
    this.coasts = this.lines(data.coasts, this.coastMat);
    paintOcean(this.sea.image as HTMLCanvasElement, data.coasts);
    this.sea.needsUpdate = true;
    this.paintLand();
    this.buildOutlines();
  }

  private lines(pos: Float32Array, mat: LineMaterial | THREE.LineBasicMaterial): Lines {
    let o: Lines;
    if (mat instanceof LineMaterial) {
      const g = new LineSegmentsGeometry().setPositions(pos);
      // 1 px lines need no round caps: keep only the body quad (2 triangles per segment instead of 6)
      g.setIndex([2, 4, 3, 4, 5, 3]);
      o = new LineSegments2(g, mat);
    } else {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      o = new THREE.LineSegments(g, mat);
    }
    o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    o.scale.setScalar(R_LINE);
    this.earth.add(o);
    return o;
  }

  private dropPlanet() {
    for (const o of [this.land, this.borders, this.coasts]) if (o) { this.earth.remove(o); o.geometry.dispose(); }
    this.land = this.borders = this.coasts = null;
    this.tint = null;
  }

  /** Color de estado por vértice (rgb lineal + "en juego" en a). */
  private paintLand() {
    const p = this.planet, tint = this.tint;
    if (!p || !tint) return;
    const arr = tint.array as Float32Array, r = p.data.ranges;
    p.codes.forEach((code, i) => {
      const m = code ? this.marks.get(code) : undefined;
      const col = m ? MARK_LINEAR[m] : code ? LAND : OTHER;
      const lift = m ? 1 : 0;
      for (let v = r[i * 2], end = v + r[i * 2 + 1]; v < end; v++) {
        arr[v * 4] = col.r; arr[v * 4 + 1] = col.g; arr[v * 4 + 2] = col.b; arr[v * 4 + 3] = lift;
      }
    });
    tint.needsUpdate = true;
  }

  /** Contorno blanco de los países en juego (más grueso el último que se dijo). */
  private buildOutlines() {
    this.clearGroup(this.outlines);
    const p = this.planet;
    if (!p) return;
    const { outlines, outlineRanges } = p.data;
    const collect = (codes: string[]) => {
      const parts: Float32Array[] = [];
      for (const c of codes) for (const i of p.byCode.get(c) ?? []) parts.push(outlines.subarray(outlineRanges[i * 2], outlineRanges[i * 2] + outlineRanges[i * 2 + 1]));
      const out = new Float32Array(parts.reduce((s, a) => s + a.length, 0));
      let at = 0;
      for (const a of parts) { out.set(a, at); at += a.length; }
      return out;
    };
    const rest = [...this.marks.keys()].filter((c) => c !== this.newestCode);
    const add = (pos: Float32Array, mat: LineMaterial, r: number) => {
      if (!pos.length) return;
      const o = new LineSegments2(new LineSegmentsGeometry().setPositions(pos), mat);
      o.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
      o.scale.setScalar(r);
      this.outlines.add(o);
    };
    add(collect(rest), this.outlineMat, R_OUTLINE);
    if (this.newestCode && this.marks.has(this.newestCode)) add(collect([this.newestCode]), this.focusMat, R_OUTLINE + 0.0004);
  }

  private clearGroup(g: THREE.Group) {
    for (const o of [...g.children]) {
      g.remove(o);
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      else if (o instanceof THREE.Sprite) o.material.dispose();
      else if (o instanceof LineSegments2) o.geometry.dispose(); // shared material
    }
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    // keep the whole planet visible on narrow (portrait) screens
    this.camera.fov = w < h ? 40 + (h / w - 1) * 22 : 40;
    this.camera.updateProjectionMatrix();
    // sharp on retina phones and 4K projectors, but never more than ~4K worth of pixels (or ~3 MP on phones)
    const budget = this.opts.lite ? 3.2e6 : 8.3e6;
    this.renderer.setPixelRatio(Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h)))));
    this.renderer.setSize(w, h, false);
    for (const m of this.lineMats) m.resolution.set(w, h);
    this.kick();
  }

  /** Mueve la vista en grados: dLng gira alrededor del eje de la Tierra, dLat sube o baja sin pasar de los polos. */
  private rotate(dLng: number, dLat: number) {
    this.lng = wrapLng(this.lng + dLng);
    this.lat = THREE.MathUtils.clamp(this.lat + dLat, -MAX_LAT, MAX_LAT);
    this.applyView();
  }

  private applyView() {
    this.earth.quaternion.copy(facing(this.lat, this.lng));
  }

  private bindInput(el: HTMLCanvasElement) {
    const pts = new Map<number, { x: number; y: number }>();
    let last = 0, pinch = 0;
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      el.addEventListener(t, f as EventListener, o);
      this.off.push(() => el.removeEventListener(t, f as EventListener));
    };
    on('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.aim = null; this.zoomTarget = null; this.vel.x = this.vel.y = 0; last = performance.now();
      el.style.cursor = 'grabbing';
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    });
    on('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoom((pinch - d) * 0.006);
        pinch = d;
        return;
      }
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // slower when close to the surface, so a small country does not fly away
      const s = THREE.MathUtils.radToDeg(0.0045 * ((this.camera.position.z - 1) / 2));
      // dragging right brings the west into view; dragging down brings the north
      this.rotate(-dx * s, dy * s);
      const now = performance.now(), dt = Math.max(16, now - last);
      this.vel.x = -dx * s * (16 / dt); this.vel.y = dy * s * (16 / dt);
      last = now;
      this.render();
    });
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      el.style.cursor = 'grab';
      if (performance.now() - last > 80) this.vel.x = this.vel.y = 0;
      this.kick();
    };
    on('pointerup', up);
    on('pointercancel', up);
    on('wheel', (e) => { e.preventDefault(); this.zoomTarget = null; this.zoom(e.deltaY * 0.0015); }, { passive: false });
    // context loss (GPU reset, tab in background on iOS): three restores the resources (not what was drawn into the relief map), we only redraw
    const lost = () => { cancelAnimationFrame(this.raf); this.raf = 0; };
    const restored = () => { if (this.relief) { this.relief = bakeRelief(this.renderer); this.uRelief.value = this.relief.texture; this.disposables.push(this.relief); } this.paintLand(); this.kick(); };
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);
    this.off.push(() => { el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', restored); });
  }

  /** Acercar/alejar proporcional a la altura sobre la superficie (fino de cerca, rápido de lejos). */
  private zoom(dz: number) {
    const h = (this.camera.position.z - 1) * Math.exp(dz / 1.4);
    this.camera.position.z = THREE.MathUtils.clamp(1 + h, 1.32, 4.4);
    this.render();
  }

  private render() {
    if (this.dead) return;
    // marker glows shrink as we get close, so they never hide a small country
    const f = THREE.MathUtils.clamp((this.camera.position.z - 1) / 1.5, 0.28, 1);
    const now = performance.now();
    for (const s of this.markers.children as THREE.Sprite[]) {
      let k = (s.userData.base as number) * f;
      if (s === this.newest) k *= now < this.pulseUntil ? 1.25 + Math.sin(now / 140) * 0.35 : 1.25;
      s.scale.setScalar(k);
    }
    this.renderer.render(this.scene, this.camera);
    this.emitPin();
  }

  /** Arranca el bucle si no está corriendo; se detiene solo cuando nada se mueve. */
  private kick() {
    if (this.raf || this.dead) return;
    this.last = performance.now();
    const loop = () => {
      this.raf = 0;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      // frame-rate independent easing (same feel as 0.08 per frame at 60 fps)
      const ease = 1 - Math.exp(-dt * 5);
      let moving = false;
      if (this.aim) {
        // shortest way round in longitude, so it never spins the long way
        const dLng = wrapLng(this.aim.lng - this.lng), dLat = this.aim.lat - this.lat;
        if (Math.abs(dLng) < 0.05 && Math.abs(dLat) < 0.05) { this.lat = this.aim.lat; this.lng = this.aim.lng; this.applyView(); this.aim = null; }
        else { this.rotate(dLng * ease, dLat * ease); moving = true; }
      } else if (Math.abs(this.vel.x) > 0.01 || Math.abs(this.vel.y) > 0.01) {
        this.rotate(this.vel.x, this.vel.y);
        this.vel.x *= 0.94; this.vel.y *= 0.94;
        moving = true;
      }
      if (this.zoomTarget != null) {
        const z = this.camera.position.z;
        this.camera.position.z = z + (this.zoomTarget - z) * ease;
        if (Math.abs(this.zoomTarget - z) < 0.003) this.zoomTarget = null; else moving = true;
      }
      if (this.newest && now < this.pulseUntil) moving = true;
      this.render();
      if (moving) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
}
