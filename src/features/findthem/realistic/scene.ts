/**
 * Find Them! · mundo realista. Un solo renderer para todos los escenarios (parque, feria, parque de diversiones,
 * hospital, colegio y la sala de la fiesta): al cambiar de mapa se suelta la geometría del anterior y se arma la multitud nueva con los
 * 26 personajes Microsoft Rocketbox (repetidos con otro color de ropa cuando hacen falta más).
 *
 * Renderer: WebGPURenderer (three/webgpu) con caída automática a WebGL2. Calidad "lite" (móviles modestos o
 * calidad adaptativa): modelos LOD1 con texturas a 512, sin sombras dinámicas (sombra de contacto) y menos gente.
 * Cámara: arrastrar para mover, pellizcar o rueda para acercar, tocar para elegir a alguien.
 */
import * as T from 'three/webgpu';
import { float, max, mix, mx_fractal_noise_float, positionLocal, smoothstep, uniform, vec3 } from 'three/tsl';
import { CharacterLibrary, ROCKETBOX_CHARACTERS, cacheStats, type Character } from '@/lib/characters';
import { ACTION_CLIP, type Agent, type Crowd } from './crowd';
import { bodyHit } from './pick';
import { HandProps, IK_ACTIONS } from './handProps';
import { populate } from './populate';
import { LookWear } from './wear';
import { BASE_LOOKS, classifyBody, fitScale } from './looks';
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

const SKY = {
  // más luz de relleno (cielo) y exposición: se ven mejor caras, ropa y detalles de la gente
  day: { top: 0x4f8fd0, mid: 0xa9cdea, horizon: 0xe9f1f6, fog: 0xd4e4ef, sun: 0xfff1dc, sunI: 2.7, sunPos: [9, 15, 10], hemiTop: 0xe4f1ff, hemiBottom: 0x8a7a66, hemiI: 1.3, exposure: 1.14 },
  golden: { top: 0x3d5f9a, mid: 0xe8a76a, horizon: 0xffd6a0, fog: 0xf0cfa8, sun: 0xffc48a, sunI: 2.5, sunPos: [-13, 8, 7], hemiTop: 0xffe2c0, hemiBottom: 0x7a604a, hemiI: 1.15, exposure: 1.1 },
} as const;

/** Color hex (sRGB) a vector lineal para un uniform. */
const tmpC = new T.Color();
function setRGB(v: T.Vector3, hex: number) { tmpC.set(hex); v.set(tmpC.r, tmpC.g, tmpC.b); }

let created = 0, disposed = 0;
export const engineCounts = () => ({ created, disposed });
export { cacheStats };

const DEG = Math.PI / 180;
/** Inclinación por defecto (vista de tres cuartos) y límites: de casi cenital a casi a pie de calle. */
const PITCH_DEF = 52 * DEG, PITCH_MIN = 12 * DEG, PITCH_MAX = 85 * DEG;
/** Vista baja: se ve la gente casi de frente y el horizonte. */
export const PITCH_LOW = 24 * DEG;
const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** ¿Se dibuja? (Raycaster también encuentra lo que está oculto). */
const shown = (o: T.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

/** Lo que cubre la yema del dedo alrededor del punto de toque (px); con el ratón casi no hay error. */
const FINGER_PX = 14, MOUSE_PX = 4;
const slackOf = (e: PointerEvent) => (e.pointerType === 'mouse' ? MOUSE_PX : FINGER_PX);
/** Alto en pantalla (px) por debajo del cual una persona es demasiado pequeña para acertarle con el dedo. */
const SMALL_PX = 90;

/** Un toque sobre la escena. */
export interface Tap {
  /** A quién se tocó: la persona cuyo cuerpo está bajo el dedo o, si el toque cayó al lado, la más centrada. */
  hit: Agent;
  /** El toque dio en el cuerpo de `hit` (no solo cerca). */
  exact: boolean;
  /** Todas las personas que tapa la yema del dedo, `hit` incluida. */
  near: Agent[];
  /** Se ven tan pequeñas que el dedo tapa a varias: no se puede saber a cuál quería tocar. */
  small: boolean;
}

export class FindWorld {
  readonly renderer: T.WebGPURenderer;
  readonly backend: 'WebGPU' | 'WebGL2';
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(42, 1, 0.1, 400);
  readonly kit: Kit;
  private lib: CharacterLibrary | null = null;
  map: MapSpec | null = null;
  crowd: Crowd | null = null;
  private seatFits: { a: Agent; edge: number; top: number; base: number; knees: T.Object3D[]; ankles: T.Object3D[]; df: number; dy: number; n: number; next: number }[] = [];
  private v3 = new T.Vector3();
  private chars: Character[] = [];
  private envs = new Map<string, T.Texture>();
  private sky!: T.Mesh;
  private skyU = { top: uniform(new T.Vector3()), mid: uniform(new T.Vector3()), horizon: uniform(new T.Vector3()), sun: uniform(new T.Vector3()), sunDir: uniform(new T.Vector3(0, 1, 0)) };
  private owned: { geo: T.BufferGeometry[]; mat: T.Material[] } = { geo: [], mat: [] };
  private sun = new T.DirectionalLight(0xfff1dc, 2.4);
  private hemi = new T.HemisphereLight(0xd8ecff, 0x5d5040, 1.0);
  private ring!: T.Mesh;
  private ringPulse = uniform(0);
  private ringColor = uniform(new T.Vector3(1, 0.82, 0.25));
  private blobs: T.InstancedMesh | null = null;
  /** Objetos en la mano (cámara, celular, café, helado, paraguas, libro, globos). */
  private props: HandProps;
  /** Modo apariencia: gorros y gafas de Wear Them! (null en el modo de acciones). */
  private wear: LookWear | null = null;
  /** ¿El mapa actual es del modo apariencia? */
  looks = false;
  /** Por persona: ¿su mezclador actualizó la pose en este fotograma? (para no reaplicar el IK sobre sí mismo) */
  private animated = new Uint8Array(64);
  private m4 = new T.Matrix4();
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
  private cam = { x: 0, z: 0, d: 20, gx: 0, gz: 0, gd: 20, yaw: 0, gyaw: 0, pitch: PITCH_DEF, gpitch: PITCH_DEF, maxD: 20, homeD: 20 };
  private pointers = new Map<number, { x: number; y: number; sx: number; sy: number }>();
  private inset = 0;
  private dragged = false;
  private downTap: Tap | null = null;
  private downAt = 0;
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
  /** Toque sin arrastrar sobre alguien: la página decide qué hacer. */
  /** `at`: cuándo se levantó el dedo; `down`: cuándo se apoyó (ms, como performance.now()). */
  onTap: ((tap: Tap, x: number, y: number, at: number, down: number) => void) | null = null;
  /** El navegador quitó la GPU (celular en segundo plano, controlador reiniciado): hay que montar la escena otra vez. */
  onLost: (() => void) | null = null;
  lost = false;

  private constructor(r: T.WebGPURenderer, readonly opts: WorldOptions) {
    this.renderer = r;
    created++;
    this.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = !opts.lite;
    r.shadowMap.type = T.PCFSoftShadowMap;
    // three avisa aquí tanto si se pierde el contexto WebGL como el dispositivo WebGPU
    (r as unknown as { onDeviceLost: (i: { api: string; message?: string }) => void }).onDeviceLost = this.deviceLost;
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this.kit = new Kit({ lite: opts.lite, tex: opts.lite ? 512 : coarse ? 768 : 1024, aniso: Math.min(opts.lite ? 4 : 8, r.getMaxAnisotropy?.() ?? 4), shadows: !opts.lite });
    this.props = new HandProps(!opts.lite);
  }

  static async create(o: WorldOptions): Promise<FindWorld> {
    const r = new T.WebGPURenderer({ antialias: !o.lite, alpha: false, powerPreference: 'high-performance', forceWebGL: !!o.forceWebGL });
    try {
      await r.init();
    } catch (e) {
      // ojo: dispose() espera a init() y volvería a rechazar (promesa sin capturar); no queda nada que liberar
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
    const dir = positionLocal.normalize(), h = dir.y;
    const air = mix(this.skyU.horizon, mix(this.skyU.mid, this.skyU.top, smoothstep(0.12, 0.85, h)), smoothstep(-0.02, 0.22, h));
    // el sol: un resplandor ancho y un disco suave
    const near = max(dir.dot(this.skyU.sunDir), 0);
    const glow = this.skyU.sun.mul(near.pow(220).mul(0.9).add(near.pow(14).mul(0.16)));
    if (this.opts.lite) { m.colorNode = air.add(glow); return m; }
    // nubes: ruido por octavas en un techo plano, con el lado que mira al sol más claro; se deshacen hacia el horizonte
    const at = dir.xz.div(max(h, 0).add(0.2)).mul(1.15);
    const puff = mx_fractal_noise_float(vec3(at.x, at.y, 3.7), 4), lit = mx_fractal_noise_float(vec3(at.x.add(this.skyU.sunDir.x.mul(0.16)), at.y.add(this.skyU.sunDir.z.mul(0.16)), 3.7), 3);
    const cover = smoothstep(0.02, 0.5, puff).mul(smoothstep(0.02, 0.26, h)).mul(0.86);
    const cloud = mix(this.skyU.mid, vec3(1), 0.62).mul(puff.sub(lit).mul(0.55).add(1.02).clamp(0.78, 1.16));
    m.colorNode = mix(air, cloud, cover).add(glow.mul(float(1).sub(cover.mul(0.6))));
    return m;
  }

  private buildGlobal() {
    const { scene } = this;
    this.sky = new T.Mesh(this.keep(new T.SphereGeometry(300, 32, 16)), this.keepM(this.skyMaterial()));
    this.sky.renderOrder = 10; // de último entre lo opaco: así las nubes solo se calculan donde se ve cielo, no debajo de todo el parque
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
    setRGB(this.skyU.top.value, s.top); setRGB(this.skyU.mid.value, s.mid); setRGB(this.skyU.horizon.value, s.horizon); setRGB(this.skyU.sun.value, s.sun);
    this.skyU.sunDir.value.set(s.sunPos[0], s.sunPos[1], s.sunPos[2]).normalize();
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
    this.scene.environmentIntensity = 0.85;
  }

  // ───────────────────────────── mapas ─────────────────────────────
  /** Arma un escenario y su multitud. `seed` decide quién está dónde. */
  setMap(id: MapId, seed: number, o: { looks?: boolean } = {}): MapSpec {
    this.looks = !!o.looks;
    if (!this.lib) throw new Error('sin personajes');
    this.clearMap();
    const map = buildMap(id, this.kit);
    this.map = map;
    this.scene.add(map.root);
    this.applySky(map.sky);
    if (map.light?.hemi) this.hemi.intensity *= map.light.hemi;
    const s = SKY[map.sky];
    const [x0, x1, z0, z1] = map.view.bounds;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 + 3;
    const sp = map.light?.sunPos ?? s.sunPos;
    this.sun.position.set(cx + sp[0], sp[1], cz + sp[2]);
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
    this.props.clear();
    for (const c of this.chars) c.dispose();
    this.chars = [];
    this.wear?.clear();
    this.crowd = null;
    this.seatFits = [];
    if (this.blobs) { this.scene.remove(this.blobs); this.blobs.geometry.dispose(); (this.blobs.material as T.Material).dispose(); this.blobs = null; }
    if (this.map) { this.scene.remove(this.map.root); this.map = null; }
    this.kit.disposeExtra();
  }

  /** Reparte la gente (ver populate.ts) y le da a cada quien el objeto de su acción. */
  private populate(map: MapSpec, seed: number) {
    const lib = this.lib!;
    const lite = this.opts.lite || this.adaptiveLite;
    const crowd = populate(map, TX.rng(seed), {
      lite,
      reducedMotion: this.opts.reducedMotion,
      make: (p) => {
        const c = lib.create(p.info.id, { lodDistance: lite ? 11 : 16, forceLod1: this.adaptiveLite });
        if (p.tint !== null) c.setOutfitTint(p.tint, undefined, BASE_LOOKS[p.info.id]?.light ? undefined : 5);
        if (p.look) {
          const wear = (this.wear ??= new LookWear(lib));
          const look = p.look;
          const base = wear.baseMeasure(c.id), med = wear.median(p.info.gender);
          if (base && med && !p.info.child) {
            if (look.height && look.build) {
              // gente común: talla ajustada para que se vea alta, baja, delgada o robusta (o claramente media)
              const f = fitScale(base, med, look);
              c.setBodyScale(f.h, f.w);
              look.heightScale = f.h; look.widthScale = f.w;
              Object.assign(look, classifyBody({ height: base.height * f.h, width: base.width * f.w }, med));
            } else Object.assign(look, classifyBody(base, med)); // oficios: como son
          }
          wear.apply(c, look);
        }
        this.chars.push(c);
        this.scene.add(c.root);
        return c;
      },
      discard: (c) => { this.chars.splice(this.chars.indexOf(c), 1); c.dispose(); },
      looks: this.looks,
    });
    this.crowd = crowd;
    for (const a of crowd.agents) this.props.attach(a);
    // sofá y sillones: cada quien se acomoda a la altura y el borde del cojín (ver fitSeats)
    this.seatFits = [];
    for (const a of crowd.agents) {
      const fit = a.action === 'sitting' && a.place ? map.seatFit?.[a.place] : undefined;
      if (!fit) continue;
      const bone = (side: string, name: string) => a.c.root.getObjectByName(`Bip01_${side}_${name}`) ?? a.c.root.getObjectByName(`Bip01 ${side} ${name}`);
      const knees = [bone('L', 'Calf'), bone('R', 'Calf')].filter((o): o is T.Object3D => !!o);
      const ankles = [bone('L', 'Foot'), bone('R', 'Foot')].filter((o): o is T.Object3D => !!o);
      if (knees.length) this.seatFits.push({ a, ...fit, knees, ankles, df: 0, dy: 0, n: 0, next: 0 });
    }
    if (this.animated.length < crowd.agents.length) this.animated = new Uint8Array(crowd.agents.length);
    this.makeBlobs(crowd.agents.length, lite ? 0.55 : 0.3); // con sombras de sol, la de contacto solo asienta los pies
  }

  private makeBlobs(n: number, dark: number) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, `rgba(0,0,0,${dark})`); grd.addColorStop(0.45, `rgba(0,0,0,${dark * 0.5})`); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    const tex = this.kit.ownTex(new T.CanvasTexture(cv));
    this.blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), Math.max(1, n));
    this.blobs.position.y = 0.025;
    this.blobs.frustumCulled = false;
    this.scene.add(this.blobs);
  }

  get agents(): Agent[] { return this.crowd?.agents ?? []; }

  // ───────────────────────────── cámara ─────────────────────────────
  /**
   * `maxD`: la distancia desde la que cabe el lugar entero («Ver todo»). `homeD`: desde donde se empieza. En celular
   * vertical, para que quepa todo a lo ancho, la gente quedaba diminuta entre mucho pasto: se empieza a medio camino
   * entre caber a lo ancho y llenar el alto. En horizontal las dos son la misma.
   */
  private fitView() {
    const R = this.map ? this.map.view.radius : 14;
    const vf = (this.camera.fov * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    // alto libre: el boleto con la frase tapa la franja de arriba
    const H = this.host?.clientHeight || 600, free = H / (H - this.inset);
    const wide = (R / Math.tan(hf / 2)) * 1.02, tall = ((R * 0.8) / Math.tan(vf / 2)) * free * 1.02;
    this.cam.maxD = Math.max(wide, tall);
    this.cam.homeD = wide > tall ? Math.sqrt(wide * tall) : tall;
  }

  /** Franja de arriba (px) que tapa el boleto: la escena se centra en lo que queda libre debajo. */
  setInset(px: number) {
    const H = this.host?.clientHeight || 600, next = Math.round(Math.min(Math.max(0, px), H * 0.3));
    if (next === this.inset) return;
    this.inset = next;
    this.layout();
  }

  resetCamera() {
    const c = this.map?.view.center ?? [0, 0];
    this.fitView();
    this.clearAir();
    this.cam.gx = this.cam.x = c[0];
    this.cam.gz = this.cam.z = c[1] + 1.2;
    this.cam.gd = this.cam.d = this.cam.homeD;
    this.cam.gyaw = this.cam.yaw = 0;
    this.cam.gpitch = this.cam.pitch = PITCH_DEF;
    this.applyCamera();
  }

  /** Lleva la cámara hacia una persona (pista); si algo la tapa desde aquí, la rodea hasta que se vea. */
  focus(a: Agent, zoom = 0.55) {
    const c = this.cam;
    c.gx = a.x;
    c.gz = a.z;
    c.gd = Math.max(7, Math.min(c.maxD * zoom, 16));
    this.clampCamera();
    // primero el giro más corto; si ninguno sirve (muy raro), con la vista un poco más alta
    for (const pitch of [c.gpitch, Math.max(c.gpitch, 62 * DEG)]) for (const turn of [0, 45, -45, 90, -90, 135, -135, 180]) {
      if (!this.sees(a, c.gyaw + turn * DEG, pitch, c.gd)) continue;
      c.gyaw += turn * DEG;
      c.gpitch = pitch;
      return;
    }
  }

  /** ¿Se vería a esta persona (cabeza y pecho) con la cámara mirándola desde ese giro, inclinación y distancia? */
  sees(a: Agent, yaw: number, pitch: number, d: number): boolean {
    const map = this.map;
    if (!map) return true;
    const h = Math.cos(pitch) * d, root = a.c.root.position;
    const from = new T.Vector3(a.x + Math.sin(yaw) * h, Math.max(1.9, 0.6 + Math.sin(pitch) * d), a.z + Math.cos(yaw) * h);
    // las paredes de la sala se bajan según desde dónde se mira
    const now = this.camera.position;
    map.onView?.(from.x, from.y, from.z);
    const size = (a.info.child ? 0.72 : 1) * a.c.heightScale, sit = a.action === 'sitting';
    const to = new T.Vector3(), dir = new T.Vector3(), ray = new T.Raycaster();
    let ok = true;
    for (const y of sit ? [1.15, 0.8] : [1.6, 1.15]) {
      to.set(root.x, root.y + y * size, root.z);
      dir.subVectors(to, from);
      const len = dir.length();
      ray.set(from, dir.divideScalar(len));
      ray.near = 0; ray.far = len - 0.35;
      if (this.agents.some((b) => b !== a && this.bodyInWay(b, from, dir, len - 0.35)) || ray.intersectObject(map.root, true).some((x) => shown(x.object))) { ok = false; break; }
    }
    map.onView?.(now.x, now.y, now.z);
    return ok;
  }

  private bodyInWay(b: Agent, from: T.Vector3, dir: T.Vector3, far: number): boolean {
    const p = b.c.root.position, base = new T.Vector3(p.x, 0.1, p.z), top = new T.Vector3(p.x, (b.action === 'sitting' ? 1.3 : 1.7) * (b.info.child ? 0.72 : 1) * b.c.heightScale, p.z), at = new T.Vector3();
    return new T.Ray(from, dir).distanceSqToSegment(base, top, at) < 0.22 * 0.22 && at.distanceTo(from) < far;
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
    try { (e.target as Element).setPointerCapture?.(e.pointerId); } catch { /* el puntero ya se soltó */ }
    // primer dedo de un gesto nuevo: si quedó alguno anotado de un gesto que el sistema cortó sin avisar, sobra
    // (con un dedo fantasma, cada toque contaba como "dos dedos" y ya no se podía elegir a nadie)
    if (e.isPrimary) this.pointers.clear();
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (this.pointers.size === 1) {
      this.dragged = false;
      // a quién se apuntó: se mira al apoyar el dedo, porque quien corre ya avanzó unos 30 cm al levantarlo
      this.downTap = e.button === 0 ? this.pick(e.clientX, e.clientY, slackOf(e)) : null;
      this.downButton = e.button;
      this.downAt = e.timeStamp;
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
    if (!this.dragged && this.downButton === 0 && e.type === 'pointerup') {
      const tap = this.downTap ?? this.pick(e.clientX, e.clientY, slackOf(e));
      if (tap) this.onTap?.(tap, e.clientX, e.clientY, e.timeStamp, this.downAt);
    }
    this.downTap = null;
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
  /**
   * ¿A quién tocaste? Primero se buscan candidatos con una cápsula por persona (barato) y entre ellos manda el
   * cuerpo que de verdad está bajo el dedo, con la pose del último fotograma dibujado (ver pick.ts): quien está
   * detrás o al lado no le gana a quien se ve. Si el toque no dio en ningún cuerpo, la persona más centrada.
   */
  pick(clientX: number, clientY: number, slack = MOUSE_PX): Tap | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const { origin, direction } = ray.ray;
    const a = new T.Vector3(), b = new T.Vector3(), pr = new T.Vector3(), ps = new T.Vector3();
    // metros que mide un píxel a un metro de la cámara
    const mpp = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / Math.max(1, rect.height);
    // de lejos la gente se ve chica: el radio de toque crece con la distancia
    const grow = Math.max(1, this.cam.d / 22);
    let soft: Agent | null = null, softScore = Infinity, body: Agent | null = null, bodyDist = Infinity;
    const near: Agent[] = [];
    for (const ag of this.agents) {
      if (!ag.c.onScreen) continue;
      const sitting = ag.action === 'sitting', root = ag.c.root.position;
      const h = (ag.info.child ? 0.72 : 1) * ag.c.heightScale;
      a.set(root.x, root.y + (sitting ? 0.35 : 0.12) * h, root.z);
      b.set(root.x, root.y + (sitting ? 1.3 : 1.72) * h, root.z);
      // ojo: si el toque cae justo en el eje de la persona, el redondeo da un cuadrado apenas negativo; sin el
      // max, la raíz era NaN y se descartaba a quien mejor se había tocado ("No" a la persona correcta)
      const d = Math.sqrt(Math.max(0, ray.ray.distanceSqToSegment(a, b, pr, ps)));
      const depth = pr.distanceTo(origin);
      // a quien va andando es más difícil acertarle: un poco más de margen
      const r = (sitting ? 0.48 : ag.moving ? 0.52 : 0.38) * grow * (ag.info.child ? 0.85 : 1);
      if (d < r) {
        const score = d / r + depth * 0.01;
        if (score < softScore) { softScore = score; soft = ag; }
      }
      // brazos abiertos, gorro o mochila: el cuerpo puede salirse de la cápsula
      if (d < 1.1) {
        const t = bodyHit(ag.c, origin, direction);
        if (t !== null && t < bodyDist) { bodyDist = t; body = ag; }
      }
      // medio ancho del cuerpo (0,2 m) más la yema del dedo
      if (d < (ag.moving ? 0.34 : 0.2) * h + slack * mpp * depth) near.push(ag);
    }
    const hit = body ?? soft;
    if (!hit) return null;
    if (!near.includes(hit)) near.push(hit);
    const tall = 1.7 / (mpp * hit.c.root.position.distanceTo(origin));
    return { hit, exact: !!body, near, small: slack > MOUSE_PX && tall < SMALL_PX };
  }

  /** Acerca la cámara al punto tocado, para elegir con calma entre gente que se veía muy junta. */
  zoomTo(who: Agent[]) {
    if (!who.length) return;
    this.cam.gx = who.reduce((s, a) => s + a.x, 0) / who.length;
    this.cam.gz = who.reduce((s, a) => s + a.z, 0) / who.length;
    this.cam.gd = Math.max(7, Math.min(this.cam.gd * 0.5, 14));
    this.clampCamera();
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
    // con el brazo puesto por IK (café, paraguas, libro…) el gesto de celebrar soltaría el objeto: solo sonríe
    if (this.opts.reducedMotion || a.moving || a.action === 'sitting' || IK_ACTIONS.has(a.action) || !c.has('cheer')) return;
    const back = ACTION_CLIP[a.action];
    c.gesture('cheer', () => { if (c.root.parent) c.play(back.repeat ? 'idle' : back.clip); });
  }

  /** Error: la persona tocada se sorprende. */
  surprise(a: Agent) {
    const c = a.c;
    c.setExpression('surprise', 0.9);
    window.setTimeout(() => { if (c.root.parent) c.setExpression('surprise', 0); }, 1200);
  }

  /** Piezas de Wear Them! puestas en este mapa (modo apariencia; pruebas). */
  wearPieces(): number { return this.wear?.pieces ?? 0; }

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
    // corre el centro de la imagen media franja hacia abajo (vale igual para la pista y para acercarse)
    if (this.inset) this.camera.setViewOffset(w, h, 0, -this.inset / 2, w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    const atOverview = Math.abs(this.cam.gd - this.cam.maxD) < 0.01, atHome = Math.abs(this.cam.gd - this.cam.homeD) < 0.01;
    this.fitView();
    this.clearAir();
    if (atHome) this.cam.gd = this.cam.homeD; else if (atOverview) this.cam.gd = this.cam.maxD;
    this.clampCamera();
  }

  /** La bruma empieza detrás del lugar: en celular vertical la cámara se aleja tanto que lavaba los colores de todo. */
  private clearAir() {
    const fog = this.scene.fog as T.Fog | null;
    if (!fog) return;
    fog.near = Math.max(38, this.cam.maxD * 1.2);
    fog.far = fog.near + 112;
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
    if (this.map?.onView) { const p = this.camera.position; this.map.onView(p.x, p.y, p.z); }
    this.crowd?.update(dt);
    const m4 = this.m4;
    let i = 0;
    for (const a of this.agents) {
      const t0 = a.c.mixer.time;
      a.c.update(dt, this.camera, this.frustum);
      this.animated[a.idx] = a.c.mixer.time !== t0 || dt === 0 ? 1 : 0;
      if (this.blobs) { const s = a.info.child ? 0.75 : 1; m4.makeScale(s, 1, s).setPosition(a.c.root.position.x, 0, a.c.root.position.z); this.blobs.setMatrixAt(i++, m4); }
    }
    if (this.blobs) this.blobs.instanceMatrix.needsUpdate = true;
    if (this.seatFits.length) this.fitSeats();
    this.props.update(this.time, this.isAnimated);
    if (this.mark && this.time < this.mark.until) {
      const p = this.mark.agent.c.root.position;
      this.ring.visible = true;
      this.ring.position.set(p.x, 0.03, p.z);
      this.ringPulse.value = 0.5 + 0.5 * Math.sin(this.time * 7);
    } else { this.ring.visible = false; this.mark = null; }
    this.renderer.render(this.scene, this.camera);
    this.measure(dt);
  };

  /**
   * En un sofá la base es gruesa (no como las tablas de una banca): con la pose de sentado de algunos personajes
   * (niños, gente baja, o quien recoge los pies) los muslos quedaban bajo el cojín y los pies dentro del mueble.
   * Durante los primeros segundos se mide la pose real (rodillas y tobillos) y la persona se corre hacia delante
   * o sube lo justo: rodillas por fuera del borde y encima del cojín, tobillos delante de la base.
   */
  private fitSeats() {
    for (const f of this.seatFits) {
      if (f.n >= 24) continue;
      const { a } = f;
      if (this.time < f.next || a.c.mixer.time < 0.2 || !this.animated[a.idx]) continue;
      f.next = this.time + 0.25;
      f.n++;
      const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), v = this.v3;
      let kneeF = Infinity, kneeY = Infinity, ankleF = Infinity;
      for (const o of f.knees) { o.getWorldPosition(v); kneeF = Math.min(kneeF, (v.x - a.x) * fx + (v.z - a.z) * fz); kneeY = Math.min(kneeY, v.y); }
      for (const o of f.ankles) { o.getWorldPosition(v); ankleF = Math.min(ankleF, (v.x - a.x) * fx + (v.z - a.z) * fz); }
      const needF = Math.max(0, f.edge + 0.1 - kneeF, f.base + 0.05 - ankleF);
      const needY = Math.max(0, f.top - 0.03 - kneeY);
      if (needF < 0.005 && needY < 0.005) continue;
      f.df = Math.min(0.2, f.df + needF);
      f.dy = Math.min(0.16, f.dy + needY);
      a.c.root.position.set(a.x + fx * f.df, f.dy, a.z + fz * f.df);
    }
  }

  /** Cuánto se corrió y subió cada persona sentada en un asiento blando (para las pruebas). */
  seatFitInfo() { return this.seatFits.map((f) => ({ idx: f.a.idx, place: f.a.place, df: +f.df.toFixed(3), dy: +f.dy.toFixed(3), n: f.n })); }

  private measure(dt: number) {
    this.frames++; this.acc += dt;
    if (this.acc < 2) return;
    this.fpsNow = this.frames / this.acc;
    // calidad adaptativa, para sostener 60: con dos ventanas seguidas lentas baja primero la nitidez, poco a poco, y si ya
    // está en 1 y sigue lento → modelos LOD1, hojas simples y sombras más chicas
    if (this.opts.adaptive !== false && !this.opts.lite && !this.adaptiveLite && !document.hidden) {
      const px = this.renderer.getPixelRatio();
      this.slowWindows = this.fpsNow < (px > 1 ? 54 : 50) ? this.slowWindows + 1 : 0;
      if (this.slowWindows >= 2 && px > 1) {
        this.slowWindows = 0;
        this.renderer.setPixelRatio(Math.max(1, px * 0.8));
        this.layout();
      } else if (this.slowWindows >= 2) {
        this.adaptiveLite = true;
        for (const a of this.agents) a.c.setForceLod1(true);
        this.kit.simplifyLeaves();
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
      const R = this.renderer.info.render, d = R.drawCalls, t = R.triangles;
      this.renderer.render(this.scene, this.camera);
      // se lee ya: el motor pone los contadores en cero en el siguiente fotograma (leídos después daban siempre 0)
      const cost = { d: R.drawCalls - d, t: R.triangles - t };
      await new Promise((r) => requestAnimationFrame(r));
      return cost;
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
      this.setMap(id, 1000 + i, { looks: this.looks });
      this.renderer.render(this.scene, this.camera);
      await new Promise((r) => requestAnimationFrame(r));
      const m = this.renderer.info.memory;
      out.push({ map: id, geometries: m.geometries, textures: m.textures });
    }
    return out;
  }

  private isAnimated = (a: Agent) => this.animated[a.idx] === 1;

  private deviceLost = (info: { api: string; message?: string }) => {
    if (this.disposedFlag || this.lost) return;
    this.lost = true;
    console.warn(`[rocketbox] ${info.api} perdido: ${info.message ?? ''}`);
    this.renderer.setAnimationLoop(null);
    this.onLost?.();
  };

  dispose() {
    if (this.disposedFlag) return;
    this.disposedFlag = true;
    this.onTap = this.onLost = this.onView = null;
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
    this.props.dispose();
    this.wear?.dispose();
    this.wear = null;
    this.owned.geo.forEach((g) => g.dispose());
    this.owned.mat.forEach((m) => m.dispose());
    this.envs.forEach((t) => t.dispose());
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    el.remove();
    // dispose() del renderer es asíncrono: un fallo al liberar no debe quedar como promesa sin capturar
    void Promise.resolve().then(() => this.renderer.dispose()).catch((e) => console.warn('[rocketbox] dispose', e));
    disposed++;
  }
}
