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
import { buildPerson, disposeSharedGeometry, gaitOf, isSitting, traitsSignature, type PersonModel, type PoseOpts, type WearLayer } from './person';
import { buildProp, propFrame, type PropKind } from './decor';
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
/** Encuadre del personaje grande de Wear Them! (unidades de mundo). */
export const HERO_W = 1.36, HERO_H = 2.5;

const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

// ───────────────────────── celebración 3D ─────────────────────────

/** Hoja de fotogramas de la celebración y su caja relativa al sprite (fracciones de ancho/alto). */
export interface Celebration {
  sheet: HTMLCanvasElement; frames: number; cols: number; fw: number; fh: number; durMs: number;
  box: { x: number; y: number; w: number; h: number };
  stats: { ms: number; callsPerFrame: number; trianglesPerFrame: number; bytes: number };
}
const CELEB = { frames: 22, durMs: 1100, padX: 0.6, padTop: 1.0 };
/** Poses de brazos construidas (0 reposo … 1 brazos arriba). */
const CHEER_LEVELS = [0, 0.45, 0.82, 1] as const;
const sm01 = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Pose del cuerpo entero en el instante s (segundos): modelo de brazos, salto, giro y squash. */
function celebPose(s: number, jumpK = 1): { model: number; y: number; sx: number; sy: number; yaw: number; lean: number } {
  const T_UP = 0.14, T_LAND = 0.58, H = 0.36 * jumpK;
  if (s < 0.1) { const e = sm01(0, 0.1, s); return { model: 0, y: 0, sx: 1 + 0.05 * e, sy: 1 - 0.09 * e, yaw: 0, lean: 0 }; }
  if (s < T_UP) return { model: 1, y: 0.02, sx: 0.96, sy: 1.07, yaw: 0, lean: 0 };
  if (s < T_LAND) {
    const u = (s - T_UP) / (T_LAND - T_UP);
    const st = 1 + 0.05 * Math.max(0, 1 - u * 3);
    return { model: 3, y: H * 4 * u * (1 - u), sx: 2 - st, sy: st, yaw: Math.PI * 2 * sm01(0.05, 0.92, u), lean: 0 };
  }
  if (s < 0.68) { const e = Math.sin(((s - T_LAND) / 0.1) * Math.PI); return { model: 2, y: 0, sx: 1 + 0.05 * e, sy: 1 - 0.08 * e, yaw: 0, lean: 0 }; }
  if (s < 0.92) { const w = Math.floor((s - 0.68) / 0.06) % 2; return { model: w ? 2 : 3, y: 0, sx: 1, sy: 1, yaw: 0, lean: (w ? -1 : 1) * 0.035 }; }
  if (s < 1.02) return { model: 1, y: 0, sx: 1, sy: 1, yaw: 0, lean: 0 };
  return { model: 0, y: 0, sx: 1, sy: 1, yaw: 0, lean: 0 };
}

/** Confeti 3D: papelitos instanciados (1 draw call) con caída frenada, aleteo y giro. */
function confetti(t: Traits): { mesh: THREE.InstancedMesh; at: (s: number, jumpY: number) => void; dispose: () => void } {
  const rnd = mulberry32(0xc0ffee ^ traitsSignature(t).length);
  const N = 64;
  const geo = new THREE.PlaneGeometry(0.045, 0.075);
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.42, metalness: 0.25, envMapIntensity: 1.2 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  const COLS = ['#ffd23f', '#ff5c8a', '#3ec1f3', '#7ddc5a', '#ffffff', '#ff9b3d', '#b07cff'];
  const P = Array.from({ length: N }, (_, i) => {
    mesh.setColorAt(i, new THREE.Color(COLS[i % COLS.length] as string));
    const a = rnd() * Math.PI * 2, sp = 0.6 + rnd() * 1.3;
    return {
      t0: 0.16 + rnd() * 0.12, x: (rnd() - 0.5) * 0.3, z: (rnd() - 0.5) * 0.2,
      vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.4 + 0.25, vy: 1.4 + rnd() * 1.4,
      ax: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), w: 9 + rnd() * 10, ph: rnd() * 6,
    };
  });
  const top = t.age === 'child' ? 1.35 : 1.95;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const k = 2.4, g = 4.2;
  return {
    mesh,
    at(s: number, jumpY: number) {
      P.forEach((p, i) => {
        const tau = s - p.t0;
        if (tau <= 0) { m.makeScale(0, 0, 0); mesh.setMatrixAt(i, m); return; }
        const f = (1 - Math.exp(-k * tau)) / k;
        pos.set(
          p.x + p.vx * f + 0.06 * Math.sin(tau * 7 + p.ph),
          top + jumpY * 0.6 + p.vy * f - (g / k) * (tau - f),
          p.z + p.vz * f,
        );
        const life = 1 - sm01(0.75, 0.95, tau);
        sc.setScalar(Math.min(1, tau * 12) * life);
        q.setFromAxisAngle(p.ax, p.w * tau);
        m.compose(pos, q, sc);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.dispose(); geo.dispose(); mat.dispose(); },
  };
}

interface Job { sig: string; traits: Traits; res: SpriteRes; resolve: (url: string) => void; reject: (e: unknown) => void }
/** Pase de render: rasgos, resolución y (opcional) pose y giro distintos del sprite estático. */
type RenderJob = { traits: Traits; res: SpriteRes; pose?: PoseOpts; yaw?: number; frameW?: number };
interface CacheEntry { url: string; bytes: number; w: number; h: number }

export interface EngineStats {
  alive: boolean; failed: boolean; users: number; sprites: number; cached: number; queue: number;
  msTotal: number; msPerSprite: number; spriteDecodedMB: number; spriteBlobKB: number;
  textures: number; textureMB: number; materials: number; contextLost: boolean;
  info: { calls: number; triangles: number; geometries: number; textures: number; programs: number } | null;
  phaseMs: { build: number; render: number; compose: number; encode: number };
  celebrations: number; celebrationMB: number; lastCelebration: Celebration['stats'] | null;
  walks: number; walkMB: number; walkBlobKB: number; walkMsAvg: number; lastWalk: WalkSheet['stats'] | null; walkQueue: number;
  anchors: number; anchorKB: number; lastAnchor: { type: PropKind; ms: number; calls: number; triangles: number; meshes: number; w: number; h: number } | null; portraits: number;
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
  key!: THREE.DirectionalLight;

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
    this.key = key;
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
  renderBatch(jobs: RenderJob[]): HTMLCanvasElement[] {
    const r = this.renderer;
    const res = SPRITE_SIZE[(jobs[0] as RenderJob).res];
    const ss = Math.min(this.ss, 800 / res.h);
    // encuadre más ancho (caminata: la zancada y los brazos no se salen); misma escala vertical
    const wk = (jobs[0] as RenderJob).frameW ?? 1;
    const ow = Math.round(res.w * wk);
    const cw = Math.round(ow * ss), ch = Math.round(res.h * ss);
    let cam = this.cam;
    if (wk !== 1) {
      cam = this.cam.clone();
      cam.left = (-FRAME_W / 2) * wk; cam.right = (FRAME_W / 2) * wk;
      cam.updateProjectionMatrix();
    }
    const cols = jobs.length;
    if (this.canvas.width !== cw * cols || this.canvas.height !== ch) r.setSize(cw * cols, ch, false);
    r.setScissorTest(true);
    const outs: HTMLCanvasElement[] = [];
    const tb = performance.now();
    const models = jobs.map((j) => buildPerson(j.traits, j.pose));
    const tr = performance.now();
    phase.build += tr - tb;
    models.forEach((m, i) => {
      m.root.rotation.y = jobs[i]?.yaw ?? YAW;
      this.scene.add(m.root);
      r.setViewport(i * cw, 0, cw, ch);
      r.setScissor(i * cw, 0, cw, ch);
      r.clear();
      r.shadowMap.needsUpdate = true; // por si un horneado en curso desactivó autoUpdate
      r.render(this.scene, cam);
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
      outs.push(composeSprite(this.canvas, i * cw, cw, ch, ow, res.h));
      m.dispose();
    });
    phase.compose += performance.now() - tc;
    return outs;
  }

  /**
   * Celebración 3D: la persona encontrada se agacha, salta girando con los brazos arriba, saluda y
   * vuelve a la pose del sprite, con confeti 3D. Se renderiza como hoja de fotogramas en el MISMO
   * renderer (sin contextos nuevos); el último fotograma coincide con el sprite estático.
   */
  renderCelebration(t: Traits, density: number): Celebration {
    const r = this.renderer;
    const t0 = performance.now();
    const N = CELEB.frames;
    const fw = Math.round((FRAME_W + 2 * CELEB.padX) * density), fh = Math.round((FRAME_H + CELEB.padTop) * density);
    const rows = Math.ceil(N / Math.max(1, Math.min(N, Math.floor(2048 / fw)))), cols = Math.ceil(N / rows); // sin huecos sobrantes
    const models = CHEER_LEVELS.map((c) => buildPerson(t, { cheer: c }));
    const sitting = isSitting(t);
    const hh = FRAME_H / 2;
    const cam = this.cam.clone();
    cam.left = -FRAME_W / 2 - CELEB.padX; cam.right = FRAME_W / 2 + CELEB.padX; cam.top = hh + CELEB.padTop; cam.bottom = -hh;
    cam.updateProjectionMatrix();
    const conf = confetti(t);
    this.scene.add(conf.mesh);
    let calls = 0, tris = 0;
    try {
      r.setSize(cols * fw, rows * fh, false);
      r.setScissorTest(true);
      for (let k = 0; k < N; k++) {
        const s = (k / (N - 1)) * (CELEB.durMs / 1000);
        const p = celebPose(s, sitting ? 0 : t.age === 'senior' ? 0.55 : t.age === 'child' ? 1.1 : 1);
        if (sitting) { p.yaw = 0; p.y = 0; } // sentado en la banca: brazos arriba y balanceo, sin salto ni giro
        const m = models[p.model] as PersonModel;
        m.root.position.set(0, p.y, 0);
        m.root.scale.set(p.sx, p.sy, p.sx);
        m.root.rotation.set(0, YAW + p.yaw, p.lean);
        conf.at(s, p.y);
        this.scene.add(m.root);
        const x = (k % cols) * fw, y = (rows - 1 - Math.floor(k / cols)) * fh; // fila 0 arriba
        r.setViewport(x, y, fw, fh);
        r.setScissor(x, y, fw, fh);
        r.clear();
        r.shadowMap.needsUpdate = true;
        r.render(this.scene, cam);
        calls += r.info.render.calls;
        tris += r.info.render.triangles;
        this.scene.remove(m.root);
      }
    } finally {
      r.setScissorTest(false);
      this.scene.remove(conf.mesh);
      conf.dispose();
      models.forEach((m) => m.dispose());
    }
    const sheet = document.createElement('canvas');
    sheet.width = cols * fw;
    sheet.height = rows * fh;
    const g = sheet.getContext('2d') as CanvasRenderingContext2D;
    for (let k = 0; k < N; k++) {
      const x = (k % cols) * fw, y = Math.floor(k / cols) * fh;
      g.drawImage(composeSprite(this.canvas, x, fw, fh, fw, fh, y), x, y);
    }
    return {
      sheet, frames: N, cols, fw, fh, durMs: CELEB.durMs,
      box: { x: -CELEB.padX / FRAME_W, y: -CELEB.padTop / FRAME_H, w: (FRAME_W + 2 * CELEB.padX) / FRAME_W, h: (FRAME_H + CELEB.padTop) / FRAME_H },
      stats: { ms: Math.round(performance.now() - t0), callsPerFrame: Math.round(calls / N), trianglesPerFrame: Math.round(tris / N), bytes: sheet.width * sheet.height * 4 },
    };
  }

  /** Cámara ortográfica con la misma inclinación que los sprites, encuadre w×h y suelo a `m` del borde inferior. */
  private frameCam(w: number, h: number, m: number, pitch = PITCH, cy?: number): THREE.OrthographicCamera {
    const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 40);
    const ty = cy ?? (h / 2 - m) / Math.cos(pitch);
    const T = new THREE.Vector3(0, ty, 0);
    cam.position.copy(T).add(new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(14));
    cam.lookAt(T);
    cam.updateMatrixWorld();
    return cam;
  }

  /** Ajusta temporalmente la cámara de sombras de la luz principal a una caja (y la restaura después). */
  private withShadowBox<T>(half: number, fn: () => T): T {
    const sc = this.key.shadow.camera;
    const old = [sc.left, sc.right, sc.top, sc.bottom, sc.far];
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.far = 12;
    sc.updateProjectionMatrix();
    try { return fn(); } finally {
      [sc.left, sc.right, sc.top, sc.bottom, sc.far] = old as [number, number, number, number, number];
      sc.updateProjectionMatrix();
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  /**
   * Objeto de escena (ancla) como sprite: misma luz, inclinación y giro que las personas para que quien se
   * sienta en la banca encaje en el asiento. `density` = px por unidad (como el ancho del sprite de persona).
   */
  renderAnchor(type: PropKind, density: number): { canvas: HTMLCanvasElement; calls: number; triangles: number; meshes: number } {
    const r = this.renderer;
    const fr = propFrame(type);
    const pw = Math.round(fr.w * density), ph = Math.round(fr.h * density);
    const ss = Math.min(this.ss, 2048 / Math.max(pw, ph));
    const cw = Math.round(pw * ss), ch = Math.round(ph * ss);
    const model = buildProp(type);
    model.root.rotation.y = YAW;
    const cam = this.frameCam(fr.w, fr.h, fr.m);
    let calls = 0, triangles = 0;
    try {
      this.withShadowBox(Math.max(fr.w, fr.h) * 0.62 + 0.4, () => {
        r.setSize(cw, ch, false);
        r.setViewport(0, 0, cw, ch);
        r.clear();
        this.scene.add(model.root);
        r.shadowMap.needsUpdate = true;
        r.render(this.scene, cam);
        calls = r.info.render.calls;
        triangles = r.info.render.triangles;
        this.scene.remove(model.root);
      });
      return { canvas: composeSprite(this.canvas, 0, cw, ch, pw, ph), calls, triangles, meshes: model.meshes };
    } finally {
      this.scene.remove(model.root);
      model.dispose();
    }
  }

  /**
   * Primer plano (cabeza y hombros) para "Look closer": cámara casi a la altura de los ojos, iris de color
   * (brown/blue/green) con pupila. Devuelve un lienzo cuadrado de `px` píxeles.
   */
  renderPortrait(t: Traits, px: number): HTMLCanvasElement {
    const r = this.renderer;
    const model = buildPerson(t, { portrait: true });
    model.root.rotation.y = 0.12;
    const half = model.head.h * 0.98;
    const cy = model.head.y - model.head.h * 0.24;
    const cam = this.frameCam(half * 2, half * 2, 0, (3 * Math.PI) / 180, cy);
    const ss = Math.min(this.ss, 1400 / px);
    const cw = Math.round(px * ss);
    try {
      r.setSize(cw, cw, false);
      r.setViewport(0, 0, cw, cw);
      r.clear();
      this.scene.add(model.root);
      r.shadowMap.needsUpdate = true;
      r.render(this.scene, cam);
      this.scene.remove(model.root);
      const out = document.createElement('canvas');
      out.width = out.height = px;
      const g = out.getContext('2d') as CanvasRenderingContext2D;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.canvas, 0, 0, cw, cw, 0, 0, px, px);
      return out;
    } finally {
      this.scene.remove(model.root);
      model.dispose();
    }
  }

  /**
   * Wear Them!: personaje de cuerpo entero a gran tamaño (protagonista de la pantalla, no multitud):
   * encuadre algo más ancho que el sprite (paraguas, abrigo acolchado), sin contorno oscuro y con
   * supermuestreo propio. Devuelve un lienzo de `h` px de alto (ancho según HERO_W/HERO_H).
   */
  renderHero(t: Traits, h: number): HTMLCanvasElement {
    const r = this.renderer;
    const model = buildPerson(t, { hq: true });
    model.root.rotation.y = YAW;
    const cam = this.frameCam(HERO_W, HERO_H, 0.05);
    const w = Math.round((h * HERO_W) / HERO_H);
    const ss = Math.min(this.ss, 2000 / h);
    const cw = Math.round(w * ss), ch = Math.round(h * ss);
    try {
      this.withShadowBox(1.6, () => {
        r.setSize(cw, ch, false);
        r.setViewport(0, 0, cw, ch);
        r.clear();
        this.scene.add(model.root);
        r.shadowMap.needsUpdate = true;
        r.render(this.scene, cam);
        this.scene.remove(model.root);
      });
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const g = out.getContext('2d') as CanvasRenderingContext2D;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.canvas, 0, 0, cw, ch, 0, 0, w, h);
      return out;
    } finally {
      this.scene.remove(model.root);
      model.dispose();
    }
  }

  /**
   * Wear Them!: una sola prenda del personaje, como foto de producto "maniquí invisible" (se modela solo
   * esa capa, con la misma luz y materiales). Encuadre ajustado a la prenda, lienzo cuadrado de `px`.
   */
  renderGarment(t: Traits, layer: WearLayer, px: number): HTMLCanvasElement {
    const r = this.renderer;
    const model = buildPerson(t, { isolate: layer, hq: true });
    model.root.rotation.y = layer === 'shoes' ? 0.55 : layer === 'hands' ? 0.25 : 0.18;
    model.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.root);
    const pitch = layer === 'shoes' ? (24 * Math.PI) / 180 : (6 * Math.PI) / 180;
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const half = Math.max(size.x, size.y * Math.cos(pitch) + size.z * Math.sin(pitch), 0.05) * 0.56;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 40);
    cam.position.copy(c).add(new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch)).multiplyScalar(14));
    cam.lookAt(c);
    cam.updateMatrixWorld();
    const ss = Math.min(this.ss, 1400 / px);
    const cw = Math.round(px * ss);
    try {
      this.withShadowBox(Math.max(size.x, size.y, size.z) * 0.8 + 0.3, () => {
        r.setSize(cw, cw, false);
        r.setViewport(0, 0, cw, cw);
        r.clear();
        this.scene.add(model.root);
        r.shadowMap.needsUpdate = true;
        r.render(this.scene, cam);
        this.scene.remove(model.root);
      });
      const out = document.createElement('canvas');
      out.width = out.height = px;
      const g = out.getContext('2d') as CanvasRenderingContext2D;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(this.canvas, 0, 0, cw, cw, 0, 0, px, px);
      return out;
    } finally {
      this.scene.remove(model.root);
      model.dispose();
    }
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
function composeSprite(src: HTMLCanvasElement, sx: number, sw: number, sh: number, w: number, h: number, sy = 0): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const g = out.getContext('2d') as CanvasRenderingContext2D;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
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
  dropCelebrations();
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

/** Caché pequeña de celebraciones (hojas de fotogramas en 2D; máx. 2 → ≤ ~15 MB). */
const celebs = new Map<string, Celebration>();
const MAX_CELEBS = 2;
const celebKey = (t: Traits) => traitsSignature(t);
/** Densidad (px por unidad de mundo) según el tamaño en pantalla; móvil más bajo. */
function celebDensity(res: SpriteRes): number {
  return Math.min(isMobile() ? 90 : 112, SPRITE_SIZE[res].w * 0.9);
}
export function peekCelebration(t: Traits): Celebration | undefined {
  return celebs.get(celebKey(t));
}
/** Genera (o devuelve) la celebración 3D de una persona. Rechaza sin WebGL o con el contexto perdido. */
export function prepareCelebration(t: Traits, res: SpriteRes = 'std'): Promise<Celebration> {
  const k = celebKey(t);
  const hit = celebs.get(k);
  if (hit) return Promise.resolve(hit);
  const e = engine();
  if (!e || e.lost) return Promise.reject(new Error('no-webgl'));
  acquire();
  try {
    const c = e.renderCelebration(t, celebDensity(res));
    celebs.set(k, c);
    while (celebs.size > MAX_CELEBS) {
      const [k0, v0] = celebs.entries().next().value as [string, Celebration];
      v0.sheet.width = v0.sheet.height = 0;
      celebs.delete(k0);
    }
    lastCeleb = c.stats;
    return Promise.resolve(c);
  } catch (err) {
    return Promise.reject(err);
  } finally {
    release();
  }
}
/** Libera todas las hojas de celebración (al salir de la partida). */
export function dropCelebrations(): void {
  celebs.forEach((c) => { c.sheet.width = c.sheet.height = 0; });
  celebs.clear();
}
let lastCeleb: Celebration['stats'] | null = null;

// ───────────────────────── caminata (hojas de fotogramas) ─────────────────────────

/**
 * Hoja de caminata de una persona: `frames` fotogramas de un ciclo (dos pasos) en 3/4 mirando a la derecha
 * (a la izquierda se refleja) + 1 fotograma de pie en 3/4 (para girarse al parar/arrancar). Mismo encuadre y
 * cámara que el sprite estático. `stride` = avance por ciclo en unidades de mundo (2,36 = alto del encuadre).
 */
export interface WalkSheet {
  url: string; frames: number; fw: number; fh: number; periodMs: number; stride: number; yaw: number;
  stats: { ms: number; callsPerFrame: number; bytes: number; blobKB: number };
}
export const WALK_YAW = 0.9;
/** Ancho del encuadre de caminata respecto al del sprite (la zancada en 3/4 no cabe en 1 unidad). */
const WALK_W = 1.3;
export const WALK_FRAME_H = FRAME_H;
const walkFrames = () => (isMobile() ? 8 : 10);
const MAX_WALKS = () => (isMobile() ? 16 : 40);
const walks = new Map<string, WalkSheet>();
const walkPending = new Map<string, Promise<WalkSheet>>();
const walkQ: { k: string; t: Traits; res: SpriteRes; resolve: (w: WalkSheet) => void; reject: (e: unknown) => void }[] = [];
let walkBusy = false;
let lastWalk: WalkSheet['stats'] | null = null;
let walkMsTotal = 0, walksRendered = 0;

export function peekWalk(t: Traits, res: SpriteRes = 'std'): WalkSheet | undefined {
  const k = key(traitsSignature(t), res);
  const hit = walks.get(k);
  if (hit) { walks.delete(k); walks.set(k, hit); } // LRU
  return hit;
}
/** Pide la hoja de caminata (baja prioridad: espera a que no haya sprites en cola). */
export function requestWalk(t: Traits, res: SpriteRes = 'std'): Promise<WalkSheet> {
  const k = key(traitsSignature(t), res);
  const hit = peekWalk(t, res);
  if (hit) return Promise.resolve(hit);
  const p = walkPending.get(k);
  if (p) return p;
  const pr = new Promise<WalkSheet>((resolve, reject) => walkQ.push({ k, t, res, resolve, reject }));
  walkPending.set(k, pr);
  void walkPump();
  return pr;
}
/** Descarta las peticiones de caminata aún no empezadas (al cambiar de ronda). */
export function cancelWalks(): void {
  walkQ.splice(0).forEach((j) => { walkPending.delete(j.k); j.reject(new Error('cancelled')); });
}
async function walkPump(): Promise<void> {
  if (walkBusy) return;
  walkBusy = true;
  try {
    while (walkQ.length) {
      if (queue.length || pumping) { await new Promise((r) => setTimeout(r, 60)); continue; }
      const e = engine();
      if (!e) { walkQ.splice(0).forEach((j) => { walkPending.delete(j.k); j.reject(new Error('no-webgl')); }); break; }
      if (e.lost) { await new Promise((r) => setTimeout(r, 120)); continue; }
      const j = walkQ.shift() as (typeof walkQ)[number];
      acquire();
      try {
        const t0 = performance.now();
        const n = walkFrames();
        const size = SPRITE_SIZE[j.res];
        const jobs: RenderJob[] = [];
        for (let k = 0; k < n; k++) jobs.push({ traits: j.t, res: j.res, pose: { walk: k / n }, yaw: WALK_YAW, frameW: WALK_W });
        jobs.push({ traits: j.t, res: j.res, yaw: WALK_YAW, frameW: WALK_W });
        const fw = Math.round(size.w * WALK_W);
        const sheet = document.createElement('canvas');
        sheet.width = fw * (n + 1);
        sheet.height = size.h;
        const g = sheet.getContext('2d') as CanvasRenderingContext2D;
        const per = Math.max(1, Math.floor(1024 / Math.round(fw * Math.min(e.ss, 800 / size.h))));
        let calls = 0;
        for (let i = 0; i < jobs.length; i += per) {
          const outs = e.renderBatch(jobs.slice(i, i + per));
          calls += lastInfo?.calls ?? 0;
          outs.forEach((c, q) => { g.drawImage(c, (i + q) * fw, 0); c.width = c.height = 0; });
          await nextTick(); // no bloquea la interfaz durante toda la hoja
          if (e.lost || eng !== e) throw new Error('context-lost');
        }
        const b = await toBlob(sheet);
        sheet.width = sheet.height = 0;
        const gt = gaitOf(j.t);
        const w: WalkSheet = {
          url: URL.createObjectURL(b), frames: n, fw, fh: size.h, periodMs: gt.periodMs, stride: gt.stride, yaw: WALK_YAW,
          stats: { ms: Math.round(performance.now() - t0), callsPerFrame: Math.round(calls / jobs.length), bytes: fw * (n + 1) * size.h * 4, blobKB: Math.round(b.size / 1024) },
        };
        walks.set(j.k, w);
        while (walks.size > MAX_WALKS()) {
          const [k0, v0] = walks.entries().next().value as [string, WalkSheet];
          URL.revokeObjectURL(v0.url);
          walks.delete(k0);
        }
        lastWalk = w.stats;
        walkMsTotal += w.stats.ms;
        walksRendered++;
        walkPending.delete(j.k);
        j.resolve(w);
      } catch (err) {
        walkPending.delete(j.k);
        j.reject(err);
      } finally {
        release();
      }
      await nextTick();
    }
  } finally {
    walkBusy = false;
  }
}
/** Libera todas las hojas de caminata. */
export function dropWalks(): void {
  cancelWalks();
  walks.forEach((w) => URL.revokeObjectURL(w.url));
  walks.clear();
}

// ───────────────────────── objetos de escena (anclas) y retratos ─────────────────────────

interface ObjEntry { url: string; bytes: number; w: number; h: number }
/** Sprites de anclas por tipo y resolución (≤ 14 tipos × 3 resoluciones; se revocan al vaciar). */
const objects = new Map<string, ObjEntry>();
const objPending = new Map<string, Promise<string>>();
let lastAnchor: { type: PropKind; ms: number; calls: number; triangles: number; meshes: number; w: number; h: number } | null = null;
const anchorKey = (type: PropKind, res: SpriteRes) => `${type}@${res}`;

export function peekAnchor(type: PropKind, res: SpriteRes = 'std'): string | undefined {
  return objects.get(anchorKey(type, res))?.url;
}
/** Sprite 3D de un objeto ancla. Rechaza sin WebGL (el componente usa el icono SVG). */
export function requestAnchor(type: PropKind, res: SpriteRes = 'std'): Promise<string> {
  const k = anchorKey(type, res);
  const hit = objects.get(k);
  if (hit) return Promise.resolve(hit.url);
  const pend = objPending.get(k);
  if (pend) return pend;
  const pr = (async () => {
    await nextTick(); // deja respirar a la cola de personas
    const e = engine();
    if (!e || e.lost) throw new Error('no-webgl');
    acquire();
    try {
      const t0 = performance.now();
      const o = e.renderAnchor(type, SPRITE_SIZE[res].w);
      lastAnchor = { type, ms: Math.round(performance.now() - t0), calls: o.calls, triangles: o.triangles, meshes: o.meshes, w: o.canvas.width, h: o.canvas.height };
      const b = await toBlob(o.canvas);
      const url = URL.createObjectURL(b);
      objects.set(k, { url, bytes: b.size, w: o.canvas.width, h: o.canvas.height });
      return url;
    } finally {
      objPending.delete(k);
      release();
    }
  })();
  objPending.set(k, pr);
  return pr;
}

/** Retratos "Look closer" (pocos: se piden de uno en uno). La clave incluye el color de ojos. */
const portraits = new Map<string, string>();
const MAX_PORTRAITS = 6;
const portraitKey = (t: Traits, px: number) => `${traitsSignature(t)}|eyes=${t.eyes ?? '-'}|${px}`;
export function peekPortrait(t: Traits, px = 512): string | undefined {
  return portraits.get(portraitKey(t, px));
}
export async function requestPortrait(t: Traits, px = 512): Promise<string> {
  const k = portraitKey(t, px);
  const hit = portraits.get(k);
  if (hit) return hit;
  const e = engine();
  if (!e || e.lost) throw new Error('no-webgl');
  acquire();
  try {
    const c = e.renderPortrait(t, px);
    const url = URL.createObjectURL(await toBlob(c));
    c.width = c.height = 0;
    portraits.set(k, url);
    while (portraits.size > MAX_PORTRAITS) {
      const [k0, u0] = portraits.entries().next().value as [string, string];
      URL.revokeObjectURL(u0);
      portraits.delete(k0);
    }
    return url;
  } finally {
    release();
  }
}

/** Personajes grandes de Wear Them! (uno por prenda puesta: se vuelven a pedir al ir vistiéndolo). */
const heroes = new Map<string, string>();
const heroPending = new Map<string, Promise<string>>();
const MAX_HEROES = 24;
const heroKey = (t: Traits, h: number) => `${traitsSignature(t)}|${h}`;
export function peekHero(t: Traits, h: number): string | undefined {
  return heroes.get(heroKey(t, h));
}
export function requestHero(t: Traits, h: number): Promise<string> {
  const k = heroKey(t, h);
  const hit = heroes.get(k);
  if (hit) return Promise.resolve(hit);
  const pend = heroPending.get(k);
  if (pend) return pend;
  const pr = (async () => {
    await nextTick();
    const e = engine();
    if (!e || e.lost) throw new Error('no-webgl');
    acquire();
    try {
      const c = e.renderHero(t, h);
      const url = URL.createObjectURL(await toBlob(c));
      c.width = c.height = 0;
      heroes.set(k, url);
      while (heroes.size > MAX_HEROES) {
        const [k0, u0] = heroes.entries().next().value as [string, string];
        URL.revokeObjectURL(u0);
        heroes.delete(k0);
      }
      return url;
    } finally {
      release();
      heroPending.delete(k);
    }
  })();
  heroPending.set(k, pr);
  return pr;
}

/** Iconos de prenda de Wear Them! (caché pequeña; una ronda pide ~6). */
const garments = new Map<string, string>();
const garmentPending = new Map<string, Promise<string>>();
const MAX_GARMENTS = 48;
const garmentKey = (t: Traits, layer: WearLayer, px: number) => `${layer}|${traitsSignature(t)}|${px}`;
export function peekGarment(t: Traits, layer: WearLayer, px = 256): string | undefined {
  return garments.get(garmentKey(t, layer, px));
}
export function requestGarment(t: Traits, layer: WearLayer, px = 256): Promise<string> {
  const k = garmentKey(t, layer, px);
  const hit = garments.get(k);
  if (hit) return Promise.resolve(hit);
  const pend = garmentPending.get(k);
  if (pend) return pend;
  const pr = (async () => {
    await nextTick();
    const e = engine();
    if (!e || e.lost) throw new Error('no-webgl');
    acquire();
    try {
      const c = e.renderGarment(t, layer, px);
      const url = URL.createObjectURL(await toBlob(c));
      c.width = c.height = 0;
      garments.set(k, url);
      while (garments.size > MAX_GARMENTS) {
        const [k0, u0] = garments.entries().next().value as [string, string];
        URL.revokeObjectURL(u0);
        garments.delete(k0);
      }
      return url;
    } finally {
      release();
      garmentPending.delete(k);
    }
  })();
  garmentPending.set(k, pr);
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
    celebrations: celebs.size, celebrationMB: Math.round(([...celebs.values()].reduce((a, c) => a + c.stats.bytes, 0) / 1048576) * 10) / 10,
    lastCelebration: lastCeleb,
    walks: walks.size, walkMB: Math.round(([...walks.values()].reduce((a, w) => a + w.stats.bytes, 0) / 1048576) * 10) / 10,
    walkBlobKB: [...walks.values()].reduce((a, w) => a + w.stats.blobKB, 0), walkMsAvg: walksRendered ? Math.round(walkMsTotal / walksRendered) : 0, lastWalk, walkQueue: walkQ.length,
    anchors: objects.size, anchorKB: Math.round([...objects.values()].reduce((a, o) => a + o.bytes, 0) / 1024), lastAnchor, portraits: portraits.size,
  };
}

/** Vacía la caché de sprites (para medir tiempos en frío). */
export function clearSpriteCache(): void {
  phase.build = phase.render = phase.compose = phase.encode = 0;
  spritesRendered = 0;
  msTotal = 0;
  cache.forEach((c) => URL.revokeObjectURL(c.url));
  cache.clear();
  objects.forEach((o) => URL.revokeObjectURL(o.url));
  objects.clear();
  portraits.forEach((u) => URL.revokeObjectURL(u));
  portraits.clear();
  dropWalks();
  walkMsTotal = 0; walksRendered = 0;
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
    /** Coste de las manos: mallas fusionadas (≈ draw calls por pase) con y sin manos, y dedos. */
    anatomy: (t: Traits) => {
      const a = buildPerson(t), b = buildPerson(t, { hands: false });
      const r = { meshes: a.meshes, meshesNoHands: b.meshes, fingers: a.fingers, parts: a.parts, hairVariant: a.hairVariant };
      a.dispose(); b.dispose();
      return r;
    },
    /** Huella de píxeles de un sprite renderizado ahora (para comprobar que el bloom del fondo no lo toca). */
    spriteHash: (t: Traits) => {
      const e = engine();
      if (!e) return null;
      const [c] = e.renderBatch([{ traits: t, res: 'std' }]);
      const d = ((c as HTMLCanvasElement).getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, (c as HTMLCanvasElement).width, (c as HTMLCanvasElement).height).data;
      let h = 2166136261, sum = 0;
      for (let i = 0; i < d.length; i++) { h = Math.imul(h ^ (d[i] as number), 16777619); sum += d[i] as number; }
      const r = e.renderer;
      return { hash: h >>> 0, mean: Math.round(sum / d.length * 100) / 100, toneMapping: r.toneMapping, exposure: r.toneMappingExposure, rt: r.getRenderTarget() === null, autoShadow: r.shadowMap.autoUpdate };
    },
    celebrate: (t: Traits, res: SpriteRes = 'std', withUrl = true) => prepareCelebration(t, res).then((c) => ({ ...c.stats, frames: c.frames, fw: c.fw, fh: c.fh, cols: c.cols, durMs: c.durMs, url: withUrl ? c.sheet.toDataURL('image/png') : null })),
    dropCelebrations,
    /** Hoja de caminata (con caché LRU) y su tiempo de preparación. */
    walk: (t: Traits, res: SpriteRes = 'std') => requestWalk(t, res).then((w) => ({ ...w.stats, url: w.url, frames: w.frames, fw: w.fw, fh: w.fh, periodMs: w.periodMs, stride: w.stride, yaw: w.yaw })),
    dropWalks,
    gait: (t: Traits) => gaitOf(t),
    anchor: (type: PropKind, res: SpriteRes = 'std') => requestAnchor(type, res),
    /** Render de ancla en frío (sin caché) con métricas: tiempo, draw calls, triángulos, mallas y PNG. */
    anchorRaw: (type: PropKind, res: SpriteRes = 'std') => {
      const e = engine();
      if (!e) return null;
      const t0 = performance.now();
      const o = e.renderAnchor(type, SPRITE_SIZE[res].w);
      return { ms: Math.round(performance.now() - t0), calls: o.calls, triangles: o.triangles, meshes: o.meshes, w: o.canvas.width, h: o.canvas.height, url: o.canvas.toDataURL('image/png') };
    },
    portrait: (t: Traits, px = 512) => requestPortrait(t, px),
    garment: (t: Traits, layer: WearLayer, px = 256) => requestGarment(t, layer, px),
    hero: (t: Traits, h = 900) => requestHero(t, h),
  };
}
