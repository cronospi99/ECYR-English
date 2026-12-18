/**
 * Find Them! · mundo realista. Un solo renderer para todos los escenarios (parque, feria, parque de diversiones,
 * hospital y colegio): al cambiar de mapa se suelta la geometría del anterior y se arma la multitud nueva con los
 * 26 personajes Microsoft Rocketbox (repetidos con otro color de ropa cuando hacen falta más).
 *
 * Renderer: WebGPURenderer (three/webgpu) con caída automática a WebGL2. Calidad "lite" (móviles modestos o
 * calidad adaptativa): modelos LOD1 con texturas a 512, sin sombras dinámicas (sombra de contacto) y menos gente.
 * Cámara: arrastrar para mover, pellizcar o rueda para acercar, tocar para elegir a alguien.
 */
import * as T from 'three/webgpu';
import { float, mix, positionLocal, smoothstep, uniform } from 'three/tsl';
import { CharacterLibrary, ROCKETBOX_CATALOG, ROCKETBOX_CHARACTERS, cacheStats, type Character, type CharacterInfo } from '@/lib/characters';
import { ACTION_CLIP, Crowd, type Action, type Agent } from './crowd';
import { Kit } from './world/kit';
import { buildMap, type MapId } from './world/maps';
import * as TX from './world/tex';
import type { MapSpec } from './world/types';

export interface WorldOptions {
  lite: boolean;
  reducedMotion: boolean;
  forceWebGL?: boolean;
  /** false: no bajar la calidad aunque vaya lento (pruebas). */
  adaptive?: boolean;
  onProgress?: (f: number) => void;
}

export interface WorldStats {
  backend: 'WebGPU' | 'WebGL2';
  lite: boolean;
  adaptiveLite: boolean;
  map: string | null;
  people: number;
  fps: number;
  drawCalls: number;
  triangles: number;
  charDrawCalls: number;
  charTriangles: number;
  lods: { lod0: number; lod1: number; offScreen: number };
  memory: { geometries: number; textures: number; texturesSize: number };
  penetration: { agents: number; obstacles: number };
}

/** Colores de ropa para repetir un personaje sin que parezca el mismo. */
const TINTS = [0x2f5d8a, 0x8a2f3c, 0x3d7a4a, 0x6b4c8a, 0xb8862f, 0x2f7a7a, 0x8a5a2f, 0x4a4a52, 0xa0485e, 0x5a7a2f];

const SKY = {
  day: { top: 0x4f8fd0, mid: 0xa9cdea, horizon: 0xe9f1f6, fog: 0xd4e4ef, sun: 0xfff1dc, sunI: 2.5, sunPos: [9, 15, 10], hemiTop: 0xd8ecff, hemiBottom: 0x5d5040, hemiI: 0.95, exposure: 1.05 },
  golden: { top: 0x3d5f9a, mid: 0xe8a76a, horizon: 0xffd6a0, fog: 0xf0cfa8, sun: 0xffc48a, sunI: 2.3, sunPos: [-13, 8, 7], hemiTop: 0xffd9b0, hemiBottom: 0x5a4030, hemiI: 0.85, exposure: 1.0 },
} as const;

const STAND_ACTIONS: Action[] = ['phone', 'waiting', 'waving', 'lookingAround', 'laughing', 'clapping', 'stretching', 'photo', 'dancing'];

function shuffle<X>(a: X[], R: () => number): X[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Color hex (sRGB) a vector lineal para un uniform. */
const tmpC = new T.Color();
function setRGB(v: T.Vector3, hex: number) { tmpC.set(hex); v.set(tmpC.r, tmpC.g, tmpC.b); }

let created = 0, disposed = 0;
export const engineCounts = () => ({ created, disposed });
export { cacheStats };

interface Person { info: CharacterInfo; tint: number | null }

const DEG = Math.PI / 180;
/** Inclinación por defecto (vista de tres cuartos) y límites: de casi cenital a casi a pie de calle. */
const PITCH_DEF = 52 * DEG, PITCH_MIN = 12 * DEG, PITCH_MAX = 85 * DEG;
/** Vista baja: se ve la gente casi de frente y el horizonte. */
export const PITCH_LOW = 24 * DEG;
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class FindWorld {
  readonly renderer: T.WebGPURenderer;
  readonly backend: 'WebGPU' | 'WebGL2';
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(42, 1, 0.1, 400);
  readonly kit: Kit;
  private lib: CharacterLibrary | null = null;
  map: MapSpec | null = null;
  crowd: Crowd | null = null;
  private chars: Character[] = [];
  private envs = new Map<string, T.Texture>();
  private sky!: T.Mesh;
  private skyU = { top: uniform(new T.Vector3()), mid: uniform(new T.Vector3()), horizon: uniform(new T.Vector3()) };
  private owned: { geo: T.BufferGeometry[]; mat: T.Material[] } = { geo: [], mat: [] };
  private sun = new T.DirectionalLight(0xfff1dc, 2.4);
  private hemi = new T.HemisphereLight(0xd8ecff, 0x5d5040, 1.0);
  private ring!: T.Mesh;
  private ringPulse = uniform(0);
  private ringColor = uniform(new T.Vector3(1, 0.82, 0.25));
  private blobs: T.InstancedMesh | null = null;
  private frustum = new T.Frustum();
  private projView = new T.Matrix4();
  private clock = new T.Timer();
  private ro: ResizeObserver | null = null;
  private host: HTMLElement | null = null;
  private time = 0;
  private mark: { agent: Agent; until: number } | null = null;
  private frames = 0; private acc = 0; private fpsNow = 60;
  private slowWindows = 0;
  private adaptiveLite = false;
  private disposedFlag = false;
  // cámara orbital: x/z = punto mirado en el suelo, d = distancia, yaw = giro alrededor del punto,
  // pitch = inclinación (alta = vista aérea, baja = casi a la altura de la gente). g* = metas suavizadas.
  private cam = { x: 0, z: 0, d: 20, gx: 0, gz: 0, gd: 20, yaw: 0, gyaw: 0, pitch: PITCH_DEF, gpitch: PITCH_DEF, maxD: 20 };
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
  private dragged = false;
  /** Arrastre con botón derecho o central, Ctrl, Shift o Alt (o en modo girar): gira e inclina en vez de mover. */
  private orbitDrag = false;
  private downButton = 0;
  /** Qué hace arrastrar con un dedo o el botón izquierdo: mover el lugar o girarlo en cualquier dirección. */
  dragMode: 'pan' | 'orbit' = 'pan';
  // gesto de dos dedos: distancia, ángulo y punto medio anteriores; modo decidido tras unos píxeles
  private two = { d: 0, a: 0, mx: 0, my: 0, mode: 'none' as 'none' | 'pinch' | 'tilt', twist: 0, spread: 0, rise: 0, side: 0, rotating: false };
  /** Avisa a la página cuando cambia el giro (para la brújula). */
  onView: ((yawDeg: number, pitchDeg: number) => void) | null = null;
  private lastView = '';
  /** Toque sin arrastrar: la página decide qué hacer. */
  onTap: ((agent: Agent | null, x: number, y: number) => void) | null = null;
  lost = false;

  private constructor(r: T.WebGPURenderer, readonly opts: WorldOptions) {
    this.renderer = r;
    created++;
    this.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = !opts.lite;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.domElement.addEventListener('webglcontextlost', this.onLost, false);
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.kit = new Kit({ lite: opts.lite, tex: opts.lite ? 512 : coarse ? 768 : 1024, aniso: Math.min(opts.lite ? 4 : 8, r.getMaxAnisotropy?.() ?? 4), shadows: !opts.lite });
  }

  static async create(o: WorldOptions): Promise<FindWorld> {
    const r = new T.WebGPURenderer({ antialias: !o.lite, alpha: false, powerPreference: 'high-performance', forceWebGL: !!o.forceWebGL });
    try {
      await r.init();
    } catch (e) {
      r.dispose();
      throw e;
    }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.lite ? 1.25 : 2));
    const w = new FindWorld(r, o);
    w.buildGlobal();
    try {
      w.lib = await CharacterLibrary.load(r, [...ROCKETBOX_CHARACTERS], { lite: o.lite, onProgress: o.onProgress });
    } catch (e) {
      w.dispose();
      throw e;
    }
    if (w.disposedFlag) { w.lib.dispose(); throw new Error('cancelled'); }
    return w;
  }

  // ───────────────────────────── lo que no cambia entre mapas ─────────────────────────────
  private keep<G extends T.BufferGeometry>(g: G): G { this.owned.geo.push(g); return g; }
  private keepM<M extends T.Material>(m: M): M { this.owned.mat.push(m); return m; }

  private skyMaterial() {
    const m = new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false });
    const h = positionLocal.normalize().y;
    m.colorNode = mix(this.skyU.horizon, mix(this.skyU.mid, this.skyU.top, smoothstep(0.12, 0.85, h)), smoothstep(-0.02, 0.22, h));
    return m;
  }

  private buildGlobal() {
    const { scene } = this;
    this.sky = new T.Mesh(this.keep(new T.SphereGeometry(300, 32, 16)), this.keepM(this.skyMaterial()));
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    scene.add(this.sky, this.hemi, this.sun, this.sun.target);
    if (!this.opts.lite) {
      this.sun.castShadow = true;
      const sz = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
      this.sun.shadow.mapSize.set(sz, sz);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.03;
      this.sun.shadow.radius = 3;
    }
    // anillo para marcar a alguien (acierto o pista)
    const ringMat = this.keepM(new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));
    ringMat.colorNode = this.ringColor;
    ringMat.opacityNode = float(0.35).add(this.ringPulse.mul(0.55));
    this.ring = new T.Mesh(this.keep(new T.RingGeometry(0.5, 0.68, 48).rotateX(-Math.PI / 2)), ringMat);
    this.ring.visible = false;
    this.ring.renderOrder = 2;
    scene.add(this.ring);
  }

  private applySky(kind: 'day' | 'golden') {
    const s = SKY[kind];
    setRGB(this.skyU.top.value, s.top); setRGB(this.skyU.mid.value, s.mid); setRGB(this.skyU.horizon.value, s.horizon);
    this.scene.fog = new T.Fog(s.fog, 38, 150);
    this.sun.color.set(s.sun); this.sun.intensity = s.sunI;
    this.hemi.color.set(s.hemiTop); this.hemi.groundColor.set(s.hemiBottom); this.hemi.intensity = s.hemiI;
    this.renderer.toneMappingExposure = s.exposure;
    // reflejos: el mismo cielo prefiltrado (una vez por tipo de cielo)
    let env = this.envs.get(kind);
    if (!env) {
      const pm = new T.PMREMGenerator(this.renderer);
      const envScene = new T.Scene();
      const geo = new T.SphereGeometry(50, 32, 16);
      const mat = this.skyMaterial();
      envScene.add(new T.Mesh(geo, mat));
      // suelo oscuro para que la mitad de abajo no refleje cielo
      const floorMat = new T.MeshBasicMaterial({ color: kind === 'golden' ? 0x5a4a3a : 0x4f5a48, side: T.DoubleSide });
      const floorGeo = new T.CircleGeometry(49, 32).rotateX(-Math.PI / 2).translate(0, -1, 0);
      envScene.add(new T.Mesh(floorGeo, floorMat));
      env = pm.fromScene(envScene, 0.02).texture;
      this.envs.set(kind, env);
      pm.dispose(); geo.dispose(); mat.dispose(); floorGeo.dispose(); floorMat.dispose();
    }
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.6;
  }

  // ───────────────────────────── mapas ─────────────────────────────
  /** Arma un escenario y su multitud. `seed` decide quién está dónde. */
  setMap(id: MapId, seed: number): MapSpec {
    if (!this.lib) throw new Error('sin personajes');
    this.clearMap();
    const map = buildMap(id, this.kit);
    this.map = map;
    this.scene.add(map.root);
    this.applySky(map.sky);
    const s = SKY[map.sky];
    const [x0, x1, z0, z1] = map.view.bounds;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 + 3;
    this.sun.position.set(cx + s.sunPos[0], s.sunPos[1], cz + s.sunPos[2]);
    this.sun.target.position.set(cx, 0, cz);
    const sc = this.sun.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 60;
    sc.updateProjectionMatrix();
    this.populate(map, seed);
    this.resetCamera();
    return map;
  }

  private clearMap() {
    this.mark = null;
    this.ring.visible = false;
    for (const c of this.chars) c.dispose();
    this.chars = [];
    this.crowd = null;
    if (this.blobs) { this.scene.remove(this.blobs); this.blobs.geometry.dispose(); (this.blobs.material as T.Material).dispose(); this.blobs = null; }
    if (this.map) { this.scene.remove(this.map.root); this.map = null; }
    this.kit.disposeExtra();
  }

  /** Reparte la gente: conversaciones, sentados, personas de pie con su acción y caminantes. */
  private populate(map: MapSpec, seed: number) {
    const lib = this.lib!;
    const R = TX.rng(seed);
    const lite = this.opts.lite || this.adaptiveLite;
    const total = lite ? 34 : 56;
    const rm = this.opts.reducedMotion;
    const movers = rm ? 0 : lite ? 12 : 20;
    const runners = rm ? 0 : lite ? 2 : 4;
    // quién: los 26 una vez (barajados) y luego repeticiones con otro color de ropa (adultos sin oficio y algún niño),
    // así cada oficio aparece una sola vez y "the chef" siempre es una persona
    const order = shuffle([...ROCKETBOX_CATALOG] as CharacterInfo[], R).slice(0, total);
    const generic = ROCKETBOX_CATALOG.filter((c) => !c.role && !c.child) as readonly CharacterInfo[];
    const kids = ROCKETBOX_CATALOG.filter((c) => c.child) as readonly CharacterInfo[];
    let tintI = Math.floor(R() * TINTS.length);
    const people: Person[] = order.map((info) => ({ info, tint: null }));
    for (let i = people.length; i < total; i++) {
      const info = i % 6 === 0 ? kids[i % kids.length] : generic[Math.floor(R() * generic.length)];
      people.push({ info, tint: TINTS[tintI++ % TINTS.length] });
    }
    shuffle(people, R);
    const crowd = new Crowd(map.obstacles, map.area, R, rm);
    this.crowd = crowd;
    const make = (p: Person) => {
      const c = lib.create(p.info.id, { lodDistance: lite ? 11 : 16, forceLod1: this.adaptiveLite });
      if (p.tint !== null) c.setOutfitTint(p.tint);
      this.chars.push(c);
      this.scene.add(c.root);
      return c;
    };
    const queue = [...people];
    const take = (pred: (i: CharacterInfo) => boolean = () => true) => {
      const k = queue.findIndex((p) => pred(p.info));
      return k < 0 ? null : queue.splice(k, 1)[0];
    };
    // 1. conversaciones (parejas de adultos)
    for (const [a, b] of shuffle([...map.pairs], R).slice(0, lite ? 1 : 2)) {
      if (!crowd.free(a.x, a.z, 0.3, 0) || !crowd.free(b.x, b.z, 0.3, -0.2)) continue;
      const pa = take((i) => !i.child), pb = take((i) => !i.child);
      if (!pa || !pb) break;
      crowd.addStill(make(pa), pa.info, a.x, a.z, a.yaw, 'talking', a.place, pa.tint);
      crowd.addStill(make(pb), pb.info, b.x, b.z, b.yaw, 'listening', b.place, pb.tint);
    }
    // 2. sentados
    const seats = shuffle(map.spots.filter((s) => s.kind === 'seat'), R);
    let sat = 0;
    for (const s of seats) {
      if (sat >= (lite ? 6 : 9)) break;
      if (!crowd.free(s.x, s.z, 0.24, -0.05)) continue;
      // la bata del médico atraviesa el banco al sentarse: él va de pie
      const p = take((i) => i.id !== 'medical-male-01');
      if (!p) break;
      crowd.addStill(make(p), p.info, s.x, s.z, s.yaw, 'sitting', s.place, p.tint);
      sat++;
    }
    // 3. de pie en sitios con lugar (lo que más sirve a las preguntas)
    const stillLeft = total - movers - crowd.agents.length;
    let placed = 0;
    for (const s of shuffle(map.spots.filter((x) => x.kind === 'stand'), R)) {
      if (placed >= stillLeft) break;
      if (!crowd.free(s.x, s.z, 0.3, 0.02)) continue;
      const p = take();
      if (!p) break;
      const acts = s.actions?.length ? s.actions : STAND_ACTIONS;
      crowd.addStill(make(p), p.info, s.x, s.z, s.yaw, acts[Math.floor(R() * acts.length)], s.place, p.tint);
      placed++;
    }
    // 4. de pie en cualquier parte (sin lugar con nombre)
    let guard = 0;
    while (placed < stillLeft && queue.length && guard++ < 300) {
      const [x, z] = map.area.sample(R);
      if (!crowd.free(x, z, 0.3, 0.35)) continue;
      const p = take()!;
      crowd.addStill(make(p), p.info, x, z, R() * Math.PI * 2, STAND_ACTIONS[Math.floor(R() * STAND_ACTIONS.length)], null, p.tint);
      placed++;
    }
    // 5. caminantes y corredores (corren adultos; los niños solo caminan)
    let run = runners;
    while (queue.length) {
      const p = take()!;
      const running = run > 0 && !p.info.child;
      const c = make(p);
      if (!crowd.addMover(c, p.info, running, p.tint)) {
        // no cupo (mapa lleno): se descarta
        this.chars.pop();
        c.dispose();
        continue;
      }
      if (running) run--;
    }
    if (lite) this.makeBlobs(crowd.agents.length);
  }

  private makeBlobs(n: number) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const tex = this.kit.ownTex(new T.CanvasTexture(cv));
    this.blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), Math.max(1, n));
    this.blobs.position.y = 0.025;
    this.blobs.frustumCulled = false;
    this.scene.add(this.blobs);
  }

  get agents(): Agent[] { return this.crowd?.agents ?? []; }

  // ───────────────────────────── cámara ─────────────────────────────
  private overviewDistance(): number {
    const R = this.map ? this.map.view.radius : 14;
    const vf = (this.camera.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    return Math.max(R / Math.tan(hf / 2), (R * 0.8) / Math.tan(vf / 2)) * 1.02;
  }

  resetCamera() {
    const c = this.map?.view.center ?? [0, 0];
    this.cam.maxD = this.overviewDistance();
    this.cam.gx = this.cam.x = c[0];
    this.cam.gz = this.cam.z = c[1] + 1.2;
    this.cam.gd = this.cam.d = this.cam.maxD;
    this.cam.gyaw = this.cam.yaw = 0;
    this.cam.gpitch = this.cam.pitch = PITCH_DEF;
    this.applyCamera();
  }

  /** Lleva la cámara hacia una persona (pista). */
  focus(a: Agent, zoom = 0.55) {
    this.cam.gx = a.x;
    this.cam.gz = a.z;
    this.cam.gd = Math.max(7, this.cam.maxD * zoom);
    this.clampCamera();
  }

  private clampCamera() {
    const b = this.map?.view.bounds ?? [-15, 15, -15, 15];
    const c = this.cam;
    c.gpitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, c.gpitch));
    // mirando bajo, alejarse tanto solo mostraría horizonte: el tope baja con la inclinación
    const low = 1 - (PITCH_DEF - Math.min(PITCH_DEF, c.gpitch)) / (PITCH_DEF - PITCH_MIN);
    c.gd = Math.min(c.maxD * (0.55 + 0.53 * low), Math.max(5, c.gd));
    // el punto mirado no sale del lugar (en vista baja puede acercarse más al borde que mira)
    c.gx = Math.min(b[1], Math.max(b[0], c.gx));
    c.gz = Math.min(b[3] + 1.5, Math.max(b[2], c.gz));
  }

  /** Altura del punto al que se mira: en vista baja sube a la altura del pecho para ver caras. */
  private targetY() { return 0.6 + 0.5 * Math.max(0, (PITCH_DEF - this.cam.pitch) / (PITCH_DEF - PITCH_MIN)); }

  private applyCamera() {
    const { x, z, d, pitch, yaw } = this.cam;
    const ty = this.targetY();
    const h = Math.cos(pitch) * d;
    // nunca por debajo de ~1,9 m (no atraviesa el suelo ni queda dentro de la gente)
    const y = Math.max(1.9, ty + Math.sin(pitch) * d);
    this.camera.position.set(x + Math.sin(yaw) * h, y, z + Math.cos(yaw) * h);
    this.camera.lookAt(x, ty, z);
    this.camera.updateMatrixWorld();
    const key = `${Math.round(yaw / DEG)}|${Math.round(pitch / DEG)}`;
    if (key !== this.lastView) { this.lastView = key; this.onView?.(wrapPi(yaw) / DEG, pitch / DEG); }
  }

  /** Mueve el punto mirado según un arrastre en pantalla (px), relativo al giro actual. */
  private dragPan(dx: number, dy: number) {
    const w = this.worldPerPixel();
    const { gyaw } = this.cam;
    // derecha de la pantalla y "hacia adentro" sobre el suelo
    const rx = Math.cos(gyaw), rz = -Math.sin(gyaw), fx = -Math.sin(gyaw), fz = -Math.cos(gyaw);
    const depth = 1 / Math.max(0.42, Math.sin(this.cam.pitch));
    this.cam.gx += -rx * dx * w + fx * dy * w * depth;
    this.cam.gz += -rz * dx * w + fz * dy * w * depth;
    this.clampCamera();
  }

  private worldPerPixel() {
    const h = this.host?.clientHeight || 600;
    return (2 * this.cam.d * Math.tan((this.camera.fov * Math.PI) / 360)) / h;
  }

  private onPointerDown = (e: PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (this.pointers.size === 1) {
      this.dragged = false;
      this.downButton = e.button;
      const keys = e.pointerType === 'mouse' && (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey);
      const other = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2);
      // en modo girar, Ctrl/Shift con el botón izquierdo hacen lo contrario (mover), para tener los dos a mano
      this.orbitDrag = other || (this.dragMode === 'orbit' ? !keys : keys);
    }
    if (this.pointers.size === 2) {
      const g = this.twoInfo();
      Object.assign(this.two, { d: g.d, a: g.a, mx: g.mx, my: g.my, mode: 'none', twist: 0, spread: 0, rise: 0, side: 0, rotating: false });
      this.dragged = true;
    }
  };

  private twoInfo() {
    const [a, b] = [...this.pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, horiz: Math.abs(b.x - a.x) > Math.abs(b.y - a.y) * 0.8 };
  }

  /** Dos dedos: pellizcar acerca, girarlos rota la escena, deslizarlos juntos arriba/abajo inclina, y arrastrar mueve. */
  private onTwoFingers() {
    const g = this.twoInfo(), t = this.two;
    const da = wrapPi(g.a - t.a), dmx = g.mx - t.mx, dmy = g.my - t.my, ratio = t.d / g.d;
    t.a = g.a; t.mx = g.mx; t.my = g.my;
    t.twist += da; t.spread += Math.log(ratio); t.rise += dmy; t.side += dmx;
    if (t.mode === 'none') {
      // decide el gesto con un poco de recorrido para no mezclar inclinar con pellizcar o girar
      if (Math.abs(t.rise) > 22 && Math.abs(t.spread) < 0.08 && Math.abs(t.twist) < 0.12 && g.horiz) t.mode = 'tilt';
      else if (Math.abs(t.spread) > 0.06 || Math.abs(t.twist) > 0.12 || Math.hypot(t.side, t.rise) > 34) t.mode = 'pinch';
    }
    if (t.mode === 'tilt') {
      this.cam.gpitch += dmy * 0.0045;
    } else if (t.mode === 'pinch') {
      this.cam.gd *= ratio;
      if (!t.rotating && Math.abs(t.twist) > 0.12) t.rotating = true;
      if (t.rotating) this.cam.gyaw += da;
      this.dragPan(dmx, dmy);
    }
    t.d = g.d;
    this.clampCamera();
  }

  private onPointerMove = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size >= 2) { this.onTwoFingers(); return; }
    if (!this.dragged && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) this.dragged = true;
    if (this.dragged) {
      if (this.orbitDrag) {
        // girar con el ratón: horizontal rota, vertical inclina
        // media pantalla de arrastre ≈ media vuelta, también fácil con un dedo
        const sens = Math.PI / Math.max(320, this.host?.clientWidth ?? 800);
        this.cam.gyaw -= dx * sens * 1.6;
        this.cam.gpitch += dy * sens * 1.1;
        this.clampCamera();
      } else this.dragPan(dx, dy);
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    this.renderer.domElement.style.cursor = 'grab';
    if (!p || this.pointers.size > 0) return;
    if (!this.dragged && this.downButton === 0 && e.type === 'pointerup') this.onTap?.(this.pick(e.clientX, e.clientY), e.clientX, e.clientY);
    this.orbitDrag = false;
  };

  private onContextMenu = (e: Event) => e.preventDefault();

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.cam.gyaw += e.deltaY * 0.003; // Shift + rueda gira
    else if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5) this.cam.gyaw += e.deltaX * 0.003; // desplazamiento lateral del trackpad gira
    else this.cam.gd *= Math.exp(e.deltaY * (e.ctrlKey ? 0.006 : 0.0012)); // pellizco del trackpad llega con ctrl
    this.clampCamera();
  };

  /** Acercar o alejar con botones (accesible sin pellizcar). */
  zoom(f: number) { this.cam.gd *= f; this.clampCamera(); }
  /** Mover con flechas del teclado (metros, relativo a hacia dónde mira la cámara: derecha y adelante). */
  pan(right: number, forward: number) {
    const y = this.cam.gyaw;
    this.cam.gx += Math.cos(y) * right - Math.sin(y) * forward;
    this.cam.gz += -Math.sin(y) * right - Math.cos(y) * forward;
    this.clampCamera();
  }
  /** Girar la escena (radianes; positivo = la cámara rodea hacia la derecha). */
  rotate(da: number) { this.cam.gyaw += da; }
  /** Inclinar (radianes; positivo = más aérea). */
  tilt(dp: number) { this.cam.gpitch += dp; this.clampCamera(); }
  /** Alterna entre la vista aérea y la vista baja (casi a la altura de la gente). */
  toggleLowView(): boolean {
    const low = this.cam.gpitch > (PITCH_DEF + PITCH_LOW) / 2;
    this.cam.gpitch = low ? PITCH_LOW : PITCH_DEF;
    if (low) this.cam.gd = Math.min(this.cam.gd, Math.max(9, this.cam.maxD * 0.5));
    this.clampCamera();
    return low;
  }
  /** Vuelve a mirar hacia el norte (giro 0) por el camino corto. */
  north() { this.cam.gyaw = this.cam.yaw - wrapPi(this.cam.yaw); }
  get isLowView() { return this.cam.gpitch < (PITCH_DEF + PITCH_LOW) / 2; }
  overview() {
    this.cam.gpitch = PITCH_DEF;
    this.cam.gd = this.cam.maxD; const c = this.map?.view.center ?? [0, 0];
    // el centro se corre un poco hacia la cámara, en la dirección del giro actual
    this.cam.gx = c[0] + Math.sin(this.cam.gyaw) * 1.2; this.cam.gz = c[1] + Math.cos(this.cam.gyaw) * 1.2;
  }

  // ───────────────────────────── selección y reacciones ─────────────────────────────
  /** ¿A quién tocaste? Rayo contra una cápsula vertical por persona (barato, sin recorrer la malla animada). */
  pick(clientX: number, clientY: number): Agent | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let best: Agent | null = null, bestScore = Infinity;
    const a = new T.Vector3(), b = new T.Vector3(), pr = new T.Vector3(), ps = new T.Vector3();
    // de lejos la gente se ve chica: el radio de toque crece con la distancia
    const grow = Math.max(1, this.cam.d / 22);
    for (const ag of this.agents) {
      const sitting = ag.action === 'sitting';
      const h = ag.info.child ? 0.72 : 1;
      a.set(ag.c.root.position.x, 0, ag.c.root.position.z);
      b.copy(a);
      a.y += (sitting ? 0.35 : 0.12) * h;
      b.y += (sitting ? 1.3 : 1.72) * h;
      const d2 = ray.ray.distanceSqToSegment(a, b, pr, ps);
      const r = (sitting ? 0.48 : 0.38) * grow * (ag.info.child ? 0.85 : 1);
      if (d2 < r * r) {
        // lo más centrado primero; a igualdad, lo más cercano a la cámara
        const score = Math.sqrt(d2) / r + pr.distanceTo(ray.ray.origin) * 0.01;
        if (score < bestScore) { bestScore = score; best = ag; }
      }
    }
    return best;
  }

  /** Marca a alguien con el anillo: dorado al acertar, azul como pista. */
  highlight(a: Agent, kind: 'found' | 'hint', seconds = 2.6) {
    setRGB(this.ringColor.value, kind === 'found' ? 0xffd040 : 0x4fb3ff);
    this.mark = { agent: a, until: this.time + seconds };
  }

  /** Celebra un acierto: sonrisa y, si está de pie y quieto, un gesto de alegría. */
  celebrate(a: Agent) {
    const c = a.c;
    c.setExpression('smile', 1);
    c.setExpression('surprise', 0);
    window.setTimeout(() => { if (c.root.parent) c.setExpression('smile', 0); }, 2600);
    this.highlight(a, 'found');
    if (this.opts.reducedMotion || a.moving || a.action === 'sitting' || !c.has('cheer')) return;
    const back = ACTION_CLIP[a.action];
    c.gesture('cheer', () => { if (c.root.parent) c.play(back.repeat ? 'idle' : back.clip); });
  }

  /** Error: la persona tocada se sorprende. */
  surprise(a: Agent) {
    const c = a.c;
    c.setExpression('surprise', 0.9);
    window.setTimeout(() => { if (c.root.parent) c.setExpression('surprise', 0); }, 1200);
  }

  /** Posición en pantalla (px) de la cabeza de una persona: para pruebas y ayudas. */
  screenPoint(idx: number): { x: number; y: number; visible: boolean } | null {
    const a = this.agents[idx];
    if (!a) return null;
    const p = a.c.root.getWorldPosition(new T.Vector3());
    p.y += (a.action === 'sitting' ? 0.9 : 1.2) * (a.info.child ? 0.72 : 1);
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height, visible: Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1 };
  }

  // ───────────────────────────── ciclo de vida ─────────────────────────────
  attach(host: HTMLElement) {
    this.host = host;
    const el = this.renderer.domElement;
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.display = 'block';
    el.style.touchAction = 'none';
    el.style.cursor = 'grab';
    host.appendChild(el);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    el.addEventListener('contextmenu', this.onContextMenu);
    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(host);
    this.layout();
    this.clock.connect(document);
    this.renderer.setAnimationLoop(this.tick);
  }

  private layout() {
    const host = this.host;
    const w = host?.clientWidth || 800, h = host?.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 50 : 40;
    this.camera.updateProjectionMatrix();
    const atOverview = Math.abs(this.cam.gd - this.cam.maxD) < 0.01;
    this.cam.maxD = this.overviewDistance();
    if (atOverview) this.cam.gd = this.cam.maxD;
    this.clampCamera();
  }

  private tick = () => {
    if (this.disposedFlag) return;
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    // cámara suave hacia la meta (inmediata con "reducir movimiento")
    const k = this.opts.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    this.cam.x += (this.cam.gx - this.cam.x) * k;
    this.cam.z += (this.cam.gz - this.cam.z) * k;
    this.cam.d += (this.cam.gd - this.cam.d) * k;
    this.cam.yaw += (this.cam.gyaw - this.cam.yaw) * k;
    this.cam.pitch += (this.cam.gpitch - this.cam.pitch) * k;
    this.applyCamera();
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView, this.camera.coordinateSystem);
    if (this.map && !this.opts.reducedMotion) this.map.animate(dt, this.time);
    this.crowd?.update(dt);
    const m4 = new T.Matrix4();
    let i = 0;
    for (const a of this.agents) {
      a.c.update(dt, this.camera, this.frustum);
      if (this.blobs) { const s = a.info.child ? 0.75 : 1; m4.makeScale(s, 1, s).setPosition(a.c.root.position.x, 0, a.c.root.position.z); this.blobs.setMatrixAt(i++, m4); }
    }
    if (this.blobs) this.blobs.instanceMatrix.needsUpdate = true;
    if (this.mark && this.time < this.mark.until) {
      const p = this.mark.agent.c.root.position;
      this.ring.visible = true;
      this.ring.position.set(p.x, 0.03, p.z);
      this.ringPulse.value = 0.5 + 0.5 * Math.sin(this.time * 7);
    } else { this.ring.visible = false; this.mark = null; }
    this.renderer.render(this.scene, this.camera);
    this.measure(dt);
  };

  private measure(dt: number) {
    this.frames++; this.acc += dt;
    if (this.acc < 2) return;
    this.fpsNow = this.frames / this.acc;
    // calidad adaptativa: dos ventanas seguidas por debajo de ~28 fps → modelos LOD1, menos píxeles, sombras más chicas
    if (this.opts.adaptive !== false && !this.opts.lite && !this.adaptiveLite) {
      this.slowWindows = this.fpsNow < 28 ? this.slowWindows + 1 : 0;
      if (this.slowWindows >= 2) {
        this.adaptiveLite = true;
        for (const a of this.agents) a.c.setForceLod1(true);
        this.renderer.setPixelRatio(1);
        if (this.sun.castShadow) { this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
        this.layout();
      }
    }
    this.frames = 0; this.acc = 0;
  }

  stats(): WorldStats {
    const info = this.renderer.info;
    const passes = this.renderer.shadowMap.enabled && this.sun.castShadow ? 2 : 1;
    let calls = 0, tris = 0, lod0 = 0, lod1 = 0, off = 0;
    for (const a of this.agents) {
      const c = a.c;
      if (!c.onScreen) { off++; continue; }
      if (c.lod === 0) lod0++; else lod1++;
      for (const m of c.visibleMeshes()) {
        const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
        const p = m.castShadow ? passes : 1;
        calls += p; tris += n * p;
      }
    }
    return {
      backend: this.backend, lite: this.opts.lite, adaptiveLite: this.adaptiveLite, map: this.map?.id ?? null, people: this.agents.length,
      fps: Math.round(this.fpsNow * 10) / 10,
      drawCalls: info.render.drawCalls, triangles: info.render.triangles,
      charDrawCalls: calls, charTriangles: Math.round(tris), lods: { lod0, lod1, offScreen: off },
      memory: { geometries: info.memory.geometries, textures: info.memory.textures, texturesSize: info.memory.texturesSize },
      penetration: this.crowd?.maxPenetration() ?? { agents: 0, obstacles: 0 },
    };
  }

  /** Para pruebas: dibuja un fotograma sin personas y otro con ellas, y devuelve la diferencia real. */
  async measureCharacterCost(): Promise<{ drawCalls: number; triangles: number }> {
    this.renderer.setAnimationLoop(null);
    const frame = async (visible: boolean) => {
      for (const a of this.agents) { a.c.update(0, this.camera, this.frustum); a.c.root.visible = visible && a.c.onScreen; }
      this.renderer.render(this.scene, this.camera);
      await new Promise((r) => requestAnimationFrame(r));
      return { d: this.renderer.info.render.drawCalls, t: this.renderer.info.render.triangles };
    };
    const off = await frame(false);
    const on = await frame(true);
    this.renderer.setAnimationLoop(this.tick);
    return { drawCalls: on.d - off.d, triangles: on.t - off.t };
  }

  /** Para pruebas: recorre mapas y devuelve la memoria de la GPU tras cada uno (no debe crecer). */
  async cycleMaps(ids: MapId[]) {
    const out: { map: MapId; geometries: number; textures: number }[] = [];
    for (const [i, id] of ids.entries()) {
      this.setMap(id, 1000 + i);
      this.renderer.render(this.scene, this.camera);
      await new Promise((r) => requestAnimationFrame(r));
      const m = this.renderer.info.memory;
      out.push({ map: id, geometries: m.geometries, textures: m.textures });
    }
    return out;
  }

  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };

  dispose() {
    if (this.disposedFlag) return;
    this.disposedFlag = true;
    this.renderer.setAnimationLoop(null);
    this.ro?.disconnect();
    this.clock.dispose();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    el.removeEventListener('contextmenu', this.onContextMenu);
    this.clearMap();
    this.lib?.dispose();
    this.lib = null;
    this.kit.dispose();
    this.owned.geo.forEach((g) => g.dispose());
    this.owned.mat.forEach((m) => m.dispose());
    this.envs.forEach((t) => t.dispose());
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    el.removeEventListener('webglcontextlost', this.onLost);
    el.remove();
    this.renderer.dispose();
    disposed++;
  }
}
