/**
 * "Find Them!" 3D — motor offscreen: UN solo WebGLRenderer reutilizado que convierte personas en
 * sprites (<img> con blob URL), cacheados por firma de rasgos (deterministas: mismos rasgos = misma
 * imagen en host y móviles). También lo usa scenes3d.ts para hornear los fondos.
 *
 * Ciclo de vida: acquire()/release() por componente; sin usuarios durante 4 s → dispose() completo
 * (renderer, programas, geometrías, materiales y texturas) y forceContextLoss(). Pérdida de contexto:
 * se pausa la cola y se reanuda al restaurarse (o se recrea el motor si no vuelve).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOTTOM_COLORS, CLOTH_COLORS, mulberry32, normalizeTraits, TRAIT_VALUES, type Traits,
} from '../traits';
import { BOTTOM_ALBEDO, BOTTOM_TARGET, CLOTH_ALBEDO, CLOTH_TARGET, hexToLinear, linearToHex } from './palette';
import { clothMat, disposeMaterials, hairLight, materialCount } from './materials';
import { buildPerson, disposeSharedGeometry, traitsSignature } from './person';
import { disposeTextures, textureBytes, textureCount } from './textures';

export type SpriteRes = 'sm' | 'std' | 'hi';
export const SPRITE_SIZE: Record<SpriteRes, { w: number; h: number }> = {
  sm: { w: 112, h: 264 },
  std: { w: 170, h: 400 },
  hi: { w: 272, h: 640 },
};

/**
 * Resolución de sprite según el tamaño máximo en pantalla: alto en mundo × zoom máximo × DPR,
 * con hasta un 18 % de reescalado. En móvil se limita a 'std' (memoria y tiempo).
 */
export function spriteResFor(worldH: number, maxZoom = 1.6): SpriteRes {
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const need = worldH * maxZoom * dpr * 0.85;
  const r: SpriteRes = need <= SPRITE_SIZE.sm.h ? 'sm' : need <= SPRITE_SIZE.std.h ? 'std' : 'hi';
  return isMobile() && r === 'hi' ? 'std' : r;
}
/** Encuadre del sprite en unidades de mundo (= viewBox 100×236 del SVG). */
const FRAME_W = 1.0, FRAME_H = 2.36, PITCH = (7 * Math.PI) / 180, YAW = 0.2;

const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

interface Job { sig: string; traits: Traits; res: SpriteRes; resolve: (url: string) => void; reject: (e: unknown) => void }
interface CacheEntry { url: string; bytes: number; w: number; h: number }

export interface EngineStats {
  alive: boolean; failed: boolean; users: number; sprites: number; cached: number; queue: number;
  msTotal: number; msPerSprite: number; spriteDecodedMB: number; spriteBlobKB: number;
  textures: number; textureMB: number; materials: number; contextLost: boolean;
  info: { calls: number; triangles: number; geometries: number; textures: number; programs: number } | null;
  phaseMs: { build: number; render: number; compose: number; encode: number };
}

class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly scene = new THREE.Scene();
  readonly cam: THREE.OrthographicCamera;
  readonly env: THREE.Texture;
  readonly ss: number;
  lost = false;
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };
  private onRestored = () => { this.lost = false; this.rebuildEnv(); pump(); };
  envRT: THREE.WebGLRenderTarget | null = null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 800;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    const r = this.renderer;
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(0x000000, 0);
    this.canvas.addEventListener('webglcontextlost', this.onLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.onRestored, false);
    this.ss = isMobile() ? 1.5 : 2;

    // IBL neutro + rig de 3 luces (principal cálida, relleno frío, contraluz) + hemisférica.
    const pm = new THREE.PMREMGenerator(r);
    this.envRT = pm.fromScene(new RoomEnvironment(), 0.04);
    this.env = this.envRT.texture;
    pm.dispose();
    const s = this.scene;
    s.environment = this.env;
    s.environmentIntensity = 0.55;
    const target = new THREE.Object3D();
    target.position.set(0, 1.0, 0);
    s.add(target);
    const key = new THREE.DirectionalLight('#fff1e0', 2.5);
    key.position.set(-1.5, 2.6, 2.6);
    key.target = target;
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = -1.3; sc.right = 1.3; sc.top = 1.5; sc.bottom = -1.5; sc.near = 0.5; sc.far = 8;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 3;
    const fill = new THREE.DirectionalLight('#d4e4ff', 0.75);
    fill.position.set(2.2, 1.0, 1.6);
    fill.target = target;
    const rim = new THREE.DirectionalLight('#ffffff', 1.7);
    rim.position.set(1.4, 2.2, -2.6);
    rim.target = target;
    const hemi = new THREE.HemisphereLight('#e4eeff', '#7a6a58', 0.45);
    s.add(key, fill, rim, hemi);

    const hh = FRAME_H / 2;
    this.cam = new THREE.OrthographicCamera(-FRAME_W / 2, FRAME_W / 2, hh, -hh, 0.1, 30);
    const ty = (hh - 0.04) / Math.cos(PITCH);
    const T = new THREE.Vector3(0, ty, 0);
    this.cam.position.copy(T).add(new THREE.Vector3(0, Math.sin(PITCH), Math.cos(PITCH)).multiplyScalar(10));
    this.cam.lookAt(T);
    this.cam.updateMatrixWorld();
    // dirección de la luz principal en espacio de vista (bandas de brillo del pelo)
    const L = key.position.clone().sub(target.position).normalize().transformDirection(this.cam.matrixWorldInverse);
    hairLight.value.copy(L);
  }
  private rebuildEnv() { /* three re-sube recursos al restaurar; el PMREM vive en un render target */ }

  /** Renderiza hasta N personas en columnas del lienzo y devuelve los lienzos 2D finales. */
  renderBatch(jobs: Job[]): HTMLCanvasElement[] {
    const r = this.renderer;
    const res = SPRITE_SIZE[(jobs[0] as Job).res];
    const ss = Math.min(this.ss, 800 / res.h);
    const cw = Math.round(res.w * ss), ch = Math.round(res.h * ss);
    const cols = jobs.length;
    if (this.canvas.width !== cw * cols || this.canvas.height !== ch) r.setSize(cw * cols, ch, false);
    r.setScissorTest(true);
    const outs: HTMLCanvasElement[] = [];
    const tb = performance.now();
    const models = jobs.map((j) => buildPerson(j.traits));
    const tr = performance.now();
    phase.build += tr - tb;
    models.forEach((m, i) => {
      m.root.rotation.y = YAW;
      this.scene.add(m.root);
      r.setViewport(i * cw, 0, cw, ch);
      r.setScissor(i * cw, 0, cw, ch);
      r.clear();
      r.render(this.scene, this.cam);
      this.scene.remove(m.root);
    });
    r.setScissorTest(false);
    // sincroniza con la GPU (para medir render y codificación por separado)
    const gl = r.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPx);
    phase.render += performance.now() - tr;
    lastInfo = {
      calls: r.info.render.calls, triangles: r.info.render.triangles, geometries: r.info.memory.geometries,
      textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0,
    };
    const tc = performance.now();
    models.forEach((m, i) => {
      outs.push(composeSprite(this.canvas, i * cw, cw, ch, res.w, res.h));
      m.dispose();
    });
    phase.compose += performance.now() - tc;
    return outs;
  }

  dispose() {
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.envRT?.dispose();
    this.scene.traverse((o) => { if ((o as THREE.Light).isLight) (o as THREE.Light).dispose(); });
    disposeMaterials();
    disposeTextures();
    disposeSharedGeometry();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

/** Reduce el render supermuestreado y añade un contorno oscuro suave (legibilidad en multitud). */
function composeSprite(src: HTMLCanvasElement, sx: number, sw: number, sh: number, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const g = out.getContext('2d') as CanvasRenderingContext2D;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, 0, sw, sh, 0, 0, w, h);
  const sil = document.createElement('canvas');
  sil.width = w;
  sil.height = h;
  const s = sil.getContext('2d') as CanvasRenderingContext2D;
  s.drawImage(out, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#2a1d16';
  s.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-over';
  g.globalAlpha = 0.5;
  const o = w > 200 ? 1.6 : w > 140 ? 1.2 : 0.9;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    g.drawImage(sil, Math.cos(a) * o, Math.sin(a) * o);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  return out;
}

// ───────────────────────── singleton, cola y caché ─────────────────────────

let eng: Engine | null = null;
let failed = false;
let users = 0;
let killTimer: ReturnType<typeof setTimeout> | null = null;
let lastInfo: EngineStats['info'] = null;
/** Tiempo acumulado por fase (ms): construcción JS, render GPU (+ lectura), composición 2D, codificación. */
const phase = { build: 0, render: 0, compose: 0, encode: 0 };
const syncPx = new Uint8Array(4);
const cache = new Map<string, CacheEntry>();
const pending = new Map<string, Promise<string>>();
const queue: Job[] = [];
let pumping = false;
let spritesRendered = 0, msTotal = 0;
const MAX_CACHE = 600;

function engine(): Engine | null {
  if (eng) return eng;
  if (failed || typeof document === 'undefined') return null;
  try {
    eng = new Engine();
  } catch (e) {
    console.warn('[findthem3d] WebGL no disponible, se usa el SVG', e);
    failed = true;
    eng = null;
  }
  return eng;
}

/** ¿Se pueden generar sprites 3D en este dispositivo? (si no, se usa el SVG de render.ts). */
let probed: boolean | null = null;
export function canRender3D(): boolean {
  if (failed) return false;
  if (eng) return true;
  if (probed !== null) return probed;
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    probed = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    probed = false;
  }
  if (!probed) failed = true;
  return probed;
}

export function acquire(): void {
  users++;
  if (killTimer) { clearTimeout(killTimer); killTimer = null; }
}
export function release(): void {
  users = Math.max(0, users - 1);
  if (users === 0 && !killTimer) {
    killTimer = setTimeout(() => {
      killTimer = null;
      if (users === 0 && !pumping) destroyEngine();
    }, 4000);
  }
}
export function destroyEngine(): void {
  if (!eng) return;
  warmed = null;
  eng.dispose();
  eng = null;
  lastInfo = null;
}
let warmed: Promise<void> | null = null;
/**
 * Precalienta el motor (programas de shader con KHR_parallel_shader_compile vía compileAsync,
 * PMREM, texturas base) con personas que cubren todos los tipos de material. Se llama en reposo
 * desde el menú para que la primera multitud no pague la compilación.
 */
export function warmup(): Promise<void> {
  if (warmed) return warmed;
  const e = engine();
  if (!e) return Promise.resolve();
  acquire();
  const samples = [1, 2, 3, 4].map((k) => uniformTraits(424242 + k));
  samples[0] = normalizeTraits({ ...(samples[0] as Traits), glasses: 'round', facialHair: 'beard', beardColor: 'brown', gender: 'male', age: 'adult', hat: 'cap', hatColor: 'red', topPattern: 'stripes', accessories: ['scarf', 'umbrella'], shoes: 'boots', watch: true, earrings: true });
  samples[1] = normalizeTraits({ ...(samples[1] as Traits), glasses: 'sun', facialHair: 'stubble', beardColor: 'black', gender: 'male', age: 'adult', top: 'tshirt', tattoo: true, hat: 'sunhat', hatColor: 'blue', accessories: ['backpack'], shoes: 'sandals', freckles: true, scar: true });
  samples[2] = normalizeTraits({ ...(samples[2] as Traits), glasses: 'square', gender: 'female', top: 'dress', hat: 'beanie', hatColor: 'green', shoes: 'sneakers', hairStyle: 'long' });
  const models = samples.map((t) => buildPerson(t));
  models.forEach((m, i) => { m.root.position.x = (i - 1.5) * 0.3; e.scene.add(m.root); });
  const parallel = e.renderer.extensions.has('KHR_parallel_shader_compile');
  const job: Promise<unknown> = parallel
    ? e.renderer.compileAsync(e.scene, e.cam)
    : new Promise<void>((res) => setTimeout(() => { e.renderer.compile(e.scene, e.cam); res(); }, 0));
  warmed = job
    .catch(() => {})
    .then(() => {
      models.forEach((m) => { e.scene.remove(m.root); m.dispose(); });
      release();
    });
  return warmed;
}

/** Acceso para scenes3d.ts (mismo renderer). */
export function withEngine<T>(fn: (r: THREE.WebGLRenderer, canvas: HTMLCanvasElement) => T): T | null {
  const e = engine();
  if (!e || e.lost) return null;
  return fn(e.renderer, e.canvas);
}

const key = (sig: string, res: SpriteRes) => `${res}#${sig}`;

export function peekSprite(t: Traits, res: SpriteRes = 'std'): string | undefined {
  const k = key(traitsSignature(t), res);
  const hit = cache.get(k);
  if (hit) { cache.delete(k); cache.set(k, hit); }
  return hit?.url;
}

export function requestSprite(t: Traits, res: SpriteRes = 'std'): Promise<string> {
  const sig = traitsSignature(t);
  const k = key(sig, res);
  const hit = cache.get(k);
  if (hit) return Promise.resolve(hit.url);
  const p = pending.get(k);
  if (p) return p;
  const pr = new Promise<string>((resolve, reject) => {
    queue.push({ sig, traits: t, res, resolve, reject });
  });
  pending.set(k, pr);
  void pump();
  return pr;
}

const nextTick = () => new Promise<void>((r) => setTimeout(r, 0));
function toBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/webp', 0.9));
}

async function pump(): Promise<void> {
  if (pumping) return;
  pumping = true;
  try {
    while (queue.length) {
      const e = engine();
      if (!e) {
        // sin WebGL: rechaza todo (los componentes caen al SVG)
        queue.splice(0).forEach((j) => { pending.delete(key(j.sig, j.res)); j.reject(new Error('no-webgl')); });
        break;
      }
      if (e.lost) {
        const t0 = performance.now();
        while (e.lost && performance.now() - t0 < 2500) await new Promise((r) => setTimeout(r, 100));
        if (e.lost) { e.dispose(); eng = null; }
        continue;
      }
      const res = (queue[0] as Job).res;
      const per = Math.max(1, Math.floor(1024 / Math.round(SPRITE_SIZE[res].w * Math.min(e.ss, 800 / SPRITE_SIZE[res].h))));
      const batch: Job[] = [];
      for (let i = 0; i < queue.length && batch.length < per;) {
        if ((queue[i] as Job).res === res) batch.push(queue.splice(i, 1)[0] as Job);
        else i++;
      }
      const t0 = performance.now();
      let outs: HTMLCanvasElement[] = [];
      try {
        outs = e.renderBatch(batch);
      } catch (err) {
        console.error('[findthem3d] fallo al renderizar', err);
        batch.forEach((j) => { pending.delete(key(j.sig, j.res)); j.reject(err); });
        continue;
      }
      const te = performance.now();
      const blobs = await Promise.all(outs.map(toBlob));
      phase.encode += performance.now() - te;
      batch.forEach((j, i) => {
        const b = blobs[i] as Blob;
        const url = URL.createObjectURL(b);
        const k = key(j.sig, j.res);
        cache.set(k, { url, bytes: b.size, w: SPRITE_SIZE[j.res].w, h: SPRITE_SIZE[j.res].h });
        pending.delete(k);
        j.resolve(url);
      });
      spritesRendered += batch.length;
      msTotal += performance.now() - t0;
      while (cache.size > MAX_CACHE) {
        const [k0, v0] = cache.entries().next().value as [string, CacheEntry];
        URL.revokeObjectURL(v0.url);
        cache.delete(k0);
      }
      await nextTick();
    }
  } finally {
    pumping = false;
    if (users === 0 && !killTimer && eng) release();
  }
}

export function engineStats(): EngineStats {
  let dec = 0, blob = 0;
  cache.forEach((c) => { dec += c.w * c.h * 4; blob += c.bytes; });
  return {
    alive: !!eng, failed, users, sprites: spritesRendered, cached: cache.size, queue: queue.length,
    msTotal: Math.round(msTotal), msPerSprite: spritesRendered ? Math.round((msTotal / spritesRendered) * 10) / 10 : 0,
    spriteDecodedMB: Math.round((dec / 1048576) * 10) / 10, spriteBlobKB: Math.round(blob / 1024),
    textures: textureCount(), textureMB: Math.round((textureBytes() / 1048576) * 100) / 100, materials: materialCount(),
    contextLost: !!eng?.lost, info: lastInfo,
    phaseMs: { build: Math.round(phase.build), render: Math.round(phase.render), compose: Math.round(phase.compose), encode: Math.round(phase.encode) },
  };
}

/** Vacía la caché de sprites (para medir tiempos en frío). */
export function clearSpriteCache(): void {
  phase.build = phase.render = phase.compose = phase.encode = 0;
  spritesRendered = 0;
  msTotal = 0;
  cache.forEach((c) => URL.revokeObjectURL(c.url));
  cache.clear();
}

// ───────────────────────── utilidades de QA ─────────────────────────

/** Rasgos uniformes por ranura (cubre combinaciones raras que randomTraits apenas produce). */
export function uniformTraits(seed: number): Traits {
  const r = mulberry32(seed);
  const p = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)] as T;
  const V = TRAIT_VALUES;
  const accessories = V.accessories.filter(() => r() < 0.35);
  return normalizeTraits({
    gender: p(V.gender), age: p(V.age), height: p(V.height), build: p(V.build), skin: p(V.skin),
    hairStyle: p(V.hairStyle), hairColor: p(V.hairColor), facialHair: p(['none', 'beard', 'moustache', 'stubble'] as const),
    beardColor: p(V.hairColor), glasses: p(['none', 'round', 'square', 'sun'] as const), hat: p(['none', 'cap', 'beanie', 'sunhat'] as const),
    hatColor: p(CLOTH_COLORS), top: p(V.top), topColor: p(CLOTH_COLORS), topPattern: p(V.topPattern),
    bottoms: p(V.bottoms), bottomsColor: p(BOTTOM_COLORS), shoes: p(V.shoes), accessories,
    accessoryColor: p(CLOTH_COLORS), accessoryPattern: r() < 0.5 ? 'stripes' : 'plain',
    freckles: r() < 0.4, scar: r() < 0.4, tattoo: r() < 0.5, earrings: r() < 0.4, watch: r() < 0.4,
  });
}

/** Barrido: renderiza n combinaciones uniformes; cuenta excepciones y sprites vacíos. */
async function sweep(n = 300, seed = 1): Promise<{ n: number; ok: number; errors: string[]; blank: number; ms: number }> {
  const errors: string[] = [];
  let ok = 0, blank = 0;
  const t0 = performance.now();
  acquire();
  try {
    const e = engine();
    if (!e) return { n, ok: 0, errors: ['no-webgl'], blank: 0, ms: 0 };
    for (let i = 0; i < n; i += 3) {
      const jobs: Job[] = [];
      for (let k = i; k < Math.min(n, i + 3); k++) {
        const t = uniformTraits(seed * 100003 + k);
        jobs.push({ sig: traitsSignature(t), traits: t, res: 'std', resolve: () => {}, reject: () => {} });
      }
      try {
        const outs = e.renderBatch(jobs);
        for (const c of outs) {
          const d = (c.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, c.width, c.height).data;
          let a = 0;
          for (let j = 3; j < d.length; j += 16) if ((d[j] as number) > 20) a++;
          if (a / (d.length / 16) < 0.02) blank++;
          else ok++;
        }
      } catch (err) {
        errors.push(`${i}: ${String(err)}`);
      }
      await nextTick();
    }
  } finally {
    release();
  }
  return { n, ok, errors, blank, ms: Math.round(performance.now() - t0) };
}

/** Mide el tiempo de generar n sprites nuevos (caché vacía). */
async function timeSprites(n: number, seed = 7): Promise<{ n: number; ms: number; msPerSprite: number }> {
  clearSpriteCache();
  acquire();
  const t0 = performance.now();
  try {
    await Promise.all(Array.from({ length: n }, (_, i) => requestSprite(uniformTraits(seed * 7919 + i))));
  } finally {
    release();
  }
  const ms = performance.now() - t0;
  return { n, ms: Math.round(ms), msPerSprite: Math.round((ms / n) * 10) / 10 };
}

/**
 * Calibración de albedo: renderiza una tela lisa iluminada de frente con el rig real y ajusta el
 * albedo (en lineal) hasta que el color en pantalla (tras ACES) coincide con el objetivo.
 */
async function calibrate(iterations = 6): Promise<{ cloth: Record<string, string>; bottoms: Record<string, string>; err: Record<string, number> }> {
  acquire();
  const e = engine();
  if (!e) { release(); throw new Error('no-webgl'); }
  const r = e.renderer;
  const plane = new THREE.PlaneGeometry(0.9, 0.9);
  const read = (): [number, number, number] => {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(e.canvas, 0, 0, e.canvas.width, e.canvas.height, 0, 0, 16, 16);
    const d = g.getImageData(6, 6, 4, 4).data;
    let R = 0, G = 0, B = 0;
    for (let i = 0; i < d.length; i += 4) { R += d[i] as number; G += d[i + 1] as number; B += d[i + 2] as number; }
    const n = d.length / 4;
    return [R / n / 255, G / n / 255, B / n / 255];
  };
  const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const err: Record<string, number> = {};
  const run = (table: Record<string, string>, targets: Record<string, string>, bottom: boolean) => {
    for (const name of Object.keys(targets)) {
      const tgt = hexToLinear(targets[name] as string);
      for (let it = 0; it < iterations; it++) {
        disposeMaterials();
        const m = new THREE.Mesh(plane, clothMat({ fabric: bottom ? 'twill' : 'cotton', color: name as never, bottom }));
        m.position.set(0, 1.1, 0.3);
        m.rotation.x = -PITCH;
        e.scene.add(m);
        r.setSize(64, 64, false);
        r.setViewport(0, 0, 64, 64);
        r.clear();
        r.render(e.scene, e.cam);
        e.scene.remove(m);
        const got = read().map(toLin);
        const cur = hexToLinear(table[name] as string);
        const nxt = cur.map((v, i) => Math.min(0.95, Math.max(0.0006, v * Math.pow((tgt[i] as number) / Math.max(0.002, got[i] as number), 0.85))));
        table[name] = linearToHex(nxt);
        err[name] = Math.round(Math.max(...got.map((g, i) => Math.abs(Math.pow(g, 1 / 2.2) - Math.pow(tgt[i] as number, 1 / 2.2)))) * 255);
      }
    }
  };
  run(CLOTH_ALBEDO as Record<string, string>, CLOTH_TARGET, false);
  run(BOTTOM_ALBEDO as Record<string, string>, BOTTOM_TARGET, true);
  disposeMaterials();
  plane.dispose();
  release();
  return { cloth: { ...CLOTH_ALBEDO }, bottoms: { ...BOTTOM_ALBEDO }, err };
}

if (typeof window !== 'undefined') {
  (window as unknown as { __ft3d: unknown }).__ft3d = {
    stats: engineStats, sweep, time: timeSprites, calibrate, clear: clearSpriteCache, destroy: destroyEngine, warmup,
    memory: () => (eng ? { ...eng.renderer.info.memory, programs: eng.renderer.info.programs?.length ?? 0 } : null),
    sprite: requestSprite, uniform: uniformTraits, normalize: normalizeTraits,
  };
}
