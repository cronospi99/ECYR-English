/**
 * "Where Is It?" 3D — motor (se carga perezosamente con import()). UN solo WebGPURenderer compartido
 * (WebGPU si existe; si no, su backend WebGL2) que se engancha al lienzo de la vista activa.
 *
 * Ciclo de vida: acquire()/release() por vista; sin vistas durante 4 s → dispose() completo (geometrías,
 * materiales, mapa de entorno, sombras, renderer). Cambiar de escena libera la anterior. Render bajo demanda:
 * el bucle solo corre mientras algo se mueve (caídas, arcos, arrastre, pulso, objetos flotando).
 * Pérdida del dispositivo / contexto: se avisa a las vistas y la escena se vuelve a montar sola (Scene.tsx, use3D).
 *
 * Calidad (quality.ts): low / medium / high / ultra fijan pixel ratio, MSAA, sombras, oclusión ambiental, sombreado
 * de superficies, mapa de entorno, densidad de geometría y sub-pasos de física. Se detecta al crear el motor, se
 * valida con una micro-prueba de ~1.5 s en la primera escena y un regulador la ajusta durante el juego (modo Auto).
 */
import * as T from 'three/webgpu';
import { builtinAOContext, convertToTexture, color, float, length, mix, mrt, normalLocal, normalView, pass, screenUV, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { denoise } from 'three/addons/tsl/display/DenoiseNode.js';
import type { ObjectDef, SceneDef } from '../engine';
import type { Box } from '../relations';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildWorld, floorAt, solve, type Hint, type Rest, type World } from './layout';
import { Builder } from './mesh';
import { anchorShadow, buildAnchor } from './anchors3d';
import { buildBackdrop, type Look } from './env3d';
import { DIMS, FLOATS, SIDEWAYS, buildObject, objType, type ObjType } from './objects3d';
import { arcTo, drop, hold, newBody, step, type Body } from './physics';
import { blobMaterial, ghostMaterial, glassMaterial, glowMaterial, haloMaterial, roomU, softShadowFilter, uberMaterial } from './materials';
import { fxParam, putThumb, reducedMotion, thumbKey } from './support';
import type { PeopleSpec, PeopleStage } from '../people/stage';
import {
  Governor, PROFILES, TIERS, detectTier, wantMsaa, deviceInfo, deviceKey, getQualityPref, loadAuto, onQualityPref, saveAuto, setGeo, urlTier,
  type DeviceInfo, type Profile, type QualityPref, type Tier,
} from './quality';

export interface ViewObj { def: ObjectDef; x: number; y: number; z: number; hidden?: boolean; selected?: boolean; glide?: boolean; hint?: Hint }
/** The object being dragged: its drop box (already snapped) and whether the pointer is over the scene. */
export interface HeldObj { def: ObjectDef; x: number; y: number; z: number; inside: boolean; hint?: Hint }

interface Obj {
  id: string; type: ObjType; def: ObjectDef;
  group: T.Group; body: Body; yaw: number;
  meshes: T.Mesh[]; ghost: T.Mesh; blob: T.Mesh; blobU: T.UniformNode<'float', number>;
  geos: T.BufferGeometry[]; solid: T.BufferGeometry;
  /** the outline's shell: the solid with welded, smoothed normals so the halo hugs the shape in one piece */
  hull: T.BufferGeometry | null;
  selected: boolean; phase: number; key: string; visible: boolean;
}
interface Front { mesh: T.Mesh; u: T.UniformNode<'float', number>; cur: number }
/** A container's doors and drawers: one mesh per part, turned on its hinge (or slid out, axis 'z') by `cur` (0 shut … 1 open).
 *  A part with a `band` (world y range) is a drawer or a shelf's door: it only opens for things at that height. */
interface DoorPart { mesh: T.Mesh; axis: 'x' | 'y' | 'z'; angle: number; base: number; band?: [number, number]; cur: number }
interface Doors { parts: DoorPart[]; cur: number }
const ease = (t: number) => t * t * (3 - 2 * t);
/** Same shape, vertices welded so every corner has one averaged normal: grown along it, the outline stays closed. */
function hullOf(g: T.BufferGeometry): T.BufferGeometry {
  const p = new T.BufferGeometry();
  p.setAttribute('position', g.getAttribute('position'));
  if (g.index) p.setIndex(g.index);
  const w = mergeVertices(p, 1e-3);
  w.computeVertexNormals();
  return w;
}

const KILL_MS = 4000;
let created = 0, disposed = 0;
/** the frame-time micro-test runs once per page session (the result is saved per device) */
let probed = false;

/** The tier to start with: `?wiiq=` (tests), then the pupil's choice, then what this device reached before, then detection. */
function startTier(d: DeviceInfo, pref: QualityPref): { tier: Tier; ceil: Tier; auto: boolean; why: string } {
  const forced = urlTier();
  if (forced) return { tier: forced, ceil: forced, auto: false, why: 'url' };
  if (fxParam() === 'lite') return { tier: 'medium', ceil: 'medium', auto: false, why: 'wiifx=lite' };
  if (pref !== 'auto') return { tier: pref, ceil: pref, auto: false, why: 'elegido' };
  const det = detectTier(d);
  const saved = loadAuto(deviceKey(d));
  if (saved) {
    const ceil = TIERS.indexOf(saved.ceil) > TIERS.indexOf(det.max) ? det.max : saved.ceil;
    const tier = TIERS.indexOf(saved.tier) > TIERS.indexOf(ceil) ? ceil : saved.tier;
    return { tier, ceil, auto: true, why: `guardado (${det.why})` };
  }
  return { tier: det.tier, ceil: det.max, auto: true, why: det.why };
}

function blobGeometry(items: [number, number, number, number, number][]): T.BufferGeometry {
  // x, z, width, depth, y
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  items.forEach(([x, z, w, d, y], i) => {
    pos.push(x - w / 2, y, z + d / 2, x + w / 2, y, z + d / 2, x + w / 2, y, z - d / 2, x - w / 2, y, z - d / 2);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class Engine {
  readonly renderer: T.WebGPURenderer;
  readonly canvas: HTMLCanvasElement;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(24, 1.6, 0.3, 500);
  /** current quality profile and the regulator that moves it (auto mode) */
  prof: Profile;
  private gov: Governor;
  private dev: DeviceInfo;
  private why: string;
  /** settings fixed when the renderer is created (MSAA, the soft-shadow filter): a manual change of them asks for a new renderer */
  private born: { msaa: boolean; taps: number };
  /** true when the pupil picked a tier whose creation-time settings differ: rebuilt the next time no view uses it */
  stale = false;
  private offPref: () => void;
  /** phones and the cheaper tiers: kept for the stats / tests */
  get lite() { return TIERS.indexOf(this.prof.tier) <= 1; }
  reduced = reducedMotion();
  backend = 'WebGPU';
  lost = false;
  onLost: (() => void) | null = null;
  /** debug: slow motion for captures (1 = real time) */
  timeScale = 1;

  private mats: { stat: T.Material; obj: T.Material; glow: T.Material; glass: T.Material; blob: T.Material; ghost: T.Material; halo: T.Material };
  /** shading grade the opaque materials were built with (see Profile.shading) */
  private shading = -1;
  /** strength of the soft shadows under the furniture (stronger when there is no shadow map) */
  private anchorBlobU = uniform(0.4);
  /** the scene's hemisphere intensity before the tier's correction */
  private hemiBase = 1;
  /** half size of the shadow camera (metres) */
  private shadowR = 10;
  /** normal bias follows the texel size: a bigger map keeps the contact tighter */
  private fitBias() { this.sun.shadow.normalBias = this.shadowR * 0.0015 * Math.min(1, Math.max(0.6, 2048 / Math.max(512, this.sun.shadow.mapSize.x))); }
  private haloU = { color: uniform(new T.Color(0xffd23f)), width: uniform(0.04), alpha: uniform(0) };
  private ghostU = uniform(new T.Color(0xffffff));
  private halo: T.Mesh;
  private sun = new T.DirectionalLight(0xffffff, 2.5);
  private hemi = new T.HemisphereLight(0xffffff, 0x888888, 1);
  private envTex: T.Texture | null = null;
  private envRT: { dispose(): void } | null = null;
  /** Materials made for one scene's own set of patterns (the yard), keyed by that set (rebuilt with the shading grade). */
  private detailMats = new Map<string, T.Material>();
  private envIntensity = 0.6;
  private envKey = '';
  private envColors: [number, number, number] = [0xf4f6fa, 0xdedad2, 0x8a7d6c];
  /** high / ultra: the frame goes through ambient occlusion (GTAO) and a soft vignette; lower tiers draw straight */
  private pipe: T.RenderPipeline | null = null;
  private pipeKey = '';
  /** the scene is indoors (the analytic corner occlusion is on) */
  private roomOn = false;
  /** the shadow map is never redrawn every frame: only when the furniture or (on 'live') the loose objects move */
  private doorsMoving = false;
  private objMovedLast = false;
  /** frame pacing for the regulator: time of the previous frame and whether this frame follows it directly */
  private prevFrame = 0;
  private chained = false;
  private root = new T.Group();
  private statics: T.Mesh[] = [];
  private fronts = new Map<string, Front>();
  private doors = new Map<string, Doors>();
  /** containers the player opened by tapping them */
  private opened = new Set<string>();
  /** the view the pupil turned by dragging: yaw / pitch offsets (radians) around the ground point at the screen centre,
   *  their velocities, and whether a finger is on it. Limits are soft: past them a spring pulls the view back. */
  private orb = { yaw: 0, pit: 0, rawY: 0, rawP: 0, vy: 0, vp: 0, drag: false, home: false, target: new T.Vector3(), R: 10, pitch: 0.4, lim: [0.35, -0.1, 0.42] as [number, number, number], turned: false };
  /** called when the view leaves / returns to its resting pose (the DOM layers hide while it is turned) */
  onOrbit: ((turned: boolean) => void) | null = null;
  private objs = new Map<string, Obj>();
  private world: World | null = null;
  private sceneKey = '';
  private host: HTMLElement | null = null;
  /** where the 16:10 room sits inside the canvas (CSS pixels); the canvas goes on past it and shows more wall and floor */
  private frame: [number, number, number, number] | null = null;
  private zoomWin: [number, number, number] = [1, 0, 0];
  /** the sky's gradient belongs to the room's rectangle, not to the canvas: v = y * scale + offset */
  private skyU = { k: uniform(1), o: uniform(0) };
  private ro: ResizeObserver | null = null;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private compiling = false;
  private frameCbs: (() => void)[] = [];
  /** people mode: the characters standing in the scene (see ../people/stage.ts) */
  private people: PeopleStage | null = null;
  stats = { drawCalls: 0, triangles: 0, frames: 0, ms: 0 };

  /** Runs once after the next frame is on screen (the loading curtain lifts then). */
  afterFrame(cb: () => void) { this.frameCbs.push(cb); this.invalidate(); }

  private constructor(r: T.WebGPURenderer, dev: DeviceInfo, start: { tier: Tier; ceil: Tier; auto: boolean; why: string }) {
    this.renderer = r;
    this.dev = dev;
    this.why = start.why;
    this.prof = PROFILES[start.tier];
    this.gov = new Governor(start.tier, start.ceil, start.auto);
    this.born = { msaa: r.samples > 0, taps: this.prof.shadowTaps };
    this.canvas = r.domElement;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.dataset.wii3d = '1';
    this.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1;
    // the shadow map is drawn only when something that casts moves (never just because the camera turns); 'low' has
    // none and relies on the soft contact shadows under the furniture and the objects
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFShadowMap;
    this.mats = {
      stat: uberMaterial({ scale: 1, bump: 1, room: true }),
      obj: uberMaterial({ scale: 6, bump: 0.6 }),
      glow: glowMaterial(),
      glass: glassMaterial(),
      blob: blobMaterial(this.anchorBlobU),
      ghost: ghostMaterial(this.ghostU as never),
      halo: haloMaterial(this.haloU.color as never, this.haloU.width, this.haloU.alpha),
    };
    this.halo = new T.Mesh(new T.BufferGeometry(), this.mats.halo);
    this.halo.visible = false;
    this.halo.renderOrder = 2;
    this.scene.add(this.root, this.sun, this.sun.target, this.hemi);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.autoUpdate = false;
    // soft penumbra on the tiers that start high (the filter is part of the compiled shaders: fixed per renderer)
    if (this.prof.shadowTaps > 5) (this.sun.shadow as unknown as { filterNode: unknown }).filterNode = softShadowFilter(this.prof.shadowTaps);
    const canvas = this.canvas;
    canvas.addEventListener('webglcontextlost', this.handleLost, false);
    r.onDeviceLost = () => this.handleLost();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.offPref = onQualityPref((p) => this.setPref(p));
    this.applyProfile(this.prof, true);
    created++;
  }

  static async create(): Promise<Engine> {
    const dev = deviceInfo();
    const start = startTier(dev, getQualityPref());
    // MSAA is decided here (part of the frame buffer). iOS: never MSAA on the half-float frame buffer (safe mode).
    // Android phones keep it: their tiled GPUs resolve it almost for free. 'low' goes without.
    const r = new T.WebGPURenderer({ antialias: wantMsaa(PROFILES[start.tier], dev), alpha: false, powerPreference: 'high-performance' });
    try {
      await r.init();
    } catch (e) {
      r.dispose();
      throw e;
    }
    // WebGPU: the adapter tells the GPU's name and its texture limit; a device that cannot hold a 4096 texture is weak
    const be = r.backend as unknown as { isWebGPUBackend?: boolean; device?: { adapterInfo?: { vendor?: string; architecture?: string; description?: string }; limits?: { maxTextureDimension2D?: number } } };
    if (be.isWebGPUBackend && be.device) {
      const ai = be.device.adapterInfo;
      const name = [ai?.vendor, ai?.architecture, ai?.description].filter(Boolean).join(' ');
      dev.backend = 'WebGPU';
      dev.maxTex = be.device.limits?.maxTextureDimension2D ?? dev.maxTex;
      if (!dev.gpu && name) dev.gpu = name;
    } else dev.backend = 'WebGL2';
    if (start.auto && dev.maxTex && dev.maxTex < 4096 && TIERS.indexOf(start.tier) > 1) { start.tier = 'medium'; start.ceil = 'medium'; start.why += ', textura máx. < 4096'; }
    return new Engine(r, dev, start);
  }

  // ------------------------------------------------------------------------------------------- quality
  /** Opaque materials for a shading grade: 0 cheap patterns, 1 full patterns, 2 patterns + bump relief. */
  private makeOpaque(shading: number) {
    if (shading === this.shading) return false;
    const old = { stat: this.mats.stat, obj: this.mats.obj };
    const cheap = shading === 0, bump = shading === 2;
    this.mats.stat = uberMaterial({ scale: 1, bump: bump ? 1 : 0, room: true, cheap });
    this.mats.obj = uberMaterial({ scale: 6, bump: bump ? 0.6 : 0, cheap });
    this.shading = shading;
    if (old.stat === this.mats.stat) return false;
    // the scenes' own pattern sets (the yard) follow the same grade
    const oldDetail = new Map<T.Material, T.Material>();
    for (const [key, m] of this.detailMats) {
      const next = this.detailUber(key.split(',').map(Number));
      oldDetail.set(m, next);
      this.detailMats.set(key, next);
    }
    const swap = (m: T.Mesh) => {
      if (m.material === old.stat) m.material = this.mats.stat;
      else if (m.material === old.obj) m.material = this.mats.obj;
      else { const d = oldDetail.get(m.material as T.Material); if (d) m.material = d; }
    };
    this.root.traverse((o) => { if ((o as T.Mesh).isMesh) swap(o as T.Mesh); });
    for (const f of this.fronts.values()) {
      const prev = f.mesh.material as T.Material;
      f.mesh.material = uberMaterial({ scale: 1, opacity: f.u, cheap });
      prev.dispose();
    }
    old.stat.dispose(); old.obj.dispose();
    for (const m of oldDetail.keys()) m.dispose();
    return true;
  }

  /** Pixel ratio for a canvas of w × h CSS pixels: the tier's cap, within its pixel budget, never under its floor (which gives way on a very large canvas). */
  private dprFor(w: number, h: number) {
    const p = this.prof, dev = window.devicePixelRatio || 1;
    const fits = (mp: number) => Math.sqrt((mp * 1e6) / Math.max(1, w * h)), budget = fits(p.maxMP);
    return Math.max(Math.min(p.dprMin, dev, p.floorMP ? fits(p.floorMP) : Infinity), Math.min(p.dpr, dev, budget));
  }

  /** Applies a profile in place: everything but MSAA and the soft-shadow filter (fixed per renderer). */
  private applyProfile(p: Profile, first = false) {
    this.prof = p;
    setGeo(p); // segments, grass and flowers: from the next scene built
    const sh = this.sun.shadow;
    const cast = p.shadow !== 'off';
    let recompile = this.makeOpaque(p.shading);
    if (this.sun.castShadow !== cast) { this.sun.castShadow = cast; recompile = true; }
    if (cast) {
      const size = Math.min(p.shadowSize, this.dev.maxTex ? this.dev.maxTex / 2 : p.shadowSize);
      if (sh.mapSize.x !== size) sh.mapSize.set(size, size);
      sh.radius = p.shadowRadius;
      this.fitBias();
      sh.needsUpdate = true;
    } // (turned off: three's shadow node frees its map when the materials rebuild without it)
    for (const o of this.objs.values()) for (const m of o.meshes) if (m.material === this.mats.obj) m.castShadow = p.objShadow && m.userData.solid === true;
    this.anchorBlobU.value = p.shadow === 'off' ? 0.55 : p.shadow === 'static' ? 0.45 : 0.4;
    // the prefiltered environment: none on 'low' (the hemisphere light fills in), 128 or 256 px faces above
    if (p.envSize > 0) this.makeEnvironment(this.envColors);
    else if (this.envTex) { this.envRT?.dispose(); this.envRT = null; this.envTex = null; this.envKey = ''; this.scene.environment = null; }
    this.scene.environmentIntensity = this.envBoost();
    this.hemi.intensity = this.hemiBase * (p.envSize === 0 ? 1.4 : p.envSize < 256 ? 1.15 : 1);
    // occlusion pass (not with people: it would draw every character twice more; the analytic corners stay)
    const want = p.ao && !this.people && fxParam() !== 'off' ? `${p.ao.scale}/${p.ao.samples}` : '';
    if (want !== this.pipeKey) {
      if (this.pipe) { this.pipe.dispose(); this.pipe = null; }
      this.pipeKey = '';
      if (want && p.ao) this.makePipeline(p.ao.scale, p.ao.samples);
    }
    roomU.on.value = this.roomOn ? (this.pipe ? 0.75 : 1) : 0;
    this.people?.quality(p.shadow === 'live');
    if (!first) {
      this.resize();
      if (recompile && this.world) {
        this.compiling = true;
        this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined).finally(() => { this.compiling = false; this.invalidate(); });
      }
      this.invalidate();
    }
  }

  /** The pupil changed the quality in the menu. */
  private setPref(pref: QualityPref) {
    const start = startTier(this.dev, pref);
    this.why = start.why;
    this.gov = new Governor(start.tier, start.ceil, start.auto);
    const p = PROFILES[start.tier];
    if (wantMsaa(p, this.dev) !== this.born.msaa || (p.shadowTaps > 5 ? p.shadowTaps : 5) !== (this.born.taps > 5 ? this.born.taps : 5)) this.stale = true;
    if (p !== this.prof) this.applyProfile(p);
  }

  /** The regulator moved the tier (auto mode). */
  private retier(t: Tier) {
    if (t === this.prof.tier) return;
    saveAuto({ key: deviceKey(this.dev), tier: t, ceil: this.gov.ceil });
    console.info(`[wii3d] calidad → ${t}`);
    this.applyProfile(PROFILES[t]);
  }

  private onVisibility = () => {
    if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; this.chained = false; }
    else this.invalidate();
  };

  private handleLost = (ev?: Event) => {
    ev?.preventDefault?.();
    if (this.lost) return;
    this.lost = true;
    cancelAnimationFrame(this.raf);
    this.onLost?.();
  };

  /** The scene's environment strength (its look's `envIntensity`), a touch richer on 'ultra'. */
  private envBoost() {
    return this.envIntensity * (this.prof.tier === 'ultra' ? 1.13 : 1);
  }

  /**
   * The light that bounces around the scene, prefiltered with PMREM for the PBR reflections and the soft fill: a dome
   * coloured like the place (ceiling/sky above, walls/horizon around, floor/grass below) and two soft light panels
   * (window / sky). Rebuilt when the scene's colours change, so a warm living room gets warm bounce light.
   */
  private makeEnvironment(c: [number, number, number]) {
    this.envColors = c;
    const size = this.prof.envSize;
    if (size <= 0) return;
    const key = `${c.join(',')}@${size}`;
    if (key === this.envKey) return;
    try {
      const lin = (h: number) => { const k = new T.Color(h); return vec3(k.r, k.g, k.b); };
      const env = new T.Scene();
      const dome = new T.MeshBasicNodeMaterial({ side: T.BackSide });
      const y = normalLocal.y;
      dome.colorNode = mix(mix(lin(c[2]).mul(0.55), lin(c[1]).mul(0.9), smoothstep(-0.45, 0.05, y)), lin(c[0]), smoothstep(0.1, 0.75, y));
      env.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), dome));
      const panel = new T.MeshBasicNodeMaterial();
      panel.colorNode = vec3(3, 3, 2.8);
      const p1 = new T.Mesh(new T.PlaneGeometry(10, 6), panel);
      p1.position.set(-8, 10, 6); p1.lookAt(0, 0, 0);
      const p2 = p1.clone(); p2.position.set(10, 8, -4); p2.lookAt(0, 0, 0);
      env.add(p1, p2);
      const pm = new T.PMREMGenerator(this.renderer);
      const rt = pm.fromScene(env, 0.04, 0.1, 100, { size });
      // the whole target: disposing only its texture left 4 MB behind with every new place
      this.envRT?.dispose();
      this.envRT = rt;
      this.envTex = rt.texture;
      this.envKey = key;
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = this.envBoost();
      pm.dispose();
      env.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } });
    } catch (e) {
      console.warn('[wii3d] sin mapa de entorno', e);
    }
  }

  /**
   * Computers: ambient occlusion (GTAO at half resolution, from a depth + normal pre-pass of the opaque scene) darkens
   * only the bounce light in creases, under furniture and where things touch; the colour pass keeps MSAA; a very soft
   * vignette frames the room. Lower tiers skip it (they get the analytic corner occlusion and the static shadow map).
   */
  private makePipeline(scale: number, samples: number) {
    try {
      const pre = pass(this.scene, this.camera);
      pre.transparent = false;
      pre.setMRT(mrt({ output: normalView }));
      const occ = ao(pre.getTextureNode('depth'), pre.getTextureNode(), this.camera);
      occ.resolutionScale = scale;
      occ.radius.value = 0.32;
      occ.thickness.value = 0.6;
      occ.samples.value = samples;
      // GTAO's per-pixel rotation leaves a fine grain (worse once upscaled from half resolution): an edge-aware denoise
      // (depth + normal), drawn once per frame at the AO's own resolution, smooths it without bleeding over silhouettes
      const dn = denoise(occ.getTextureNode(), pre.getTextureNode('depth'), pre.getTextureNode(), this.camera);
      dn.radius.value = 4;
      const aoTex = convertToTexture(dn, null, null, { resolutionScale: scale });
      const sp = pass(this.scene, this.camera, { samples: this.renderer.samples ? 4 : 0 });
      sp.contextNode = builtinAOContext((aoTex as unknown as { sample: (u: unknown) => { r: unknown } }).sample(screenUV).r as never);
      const d = length(screenUV.sub(0.5).mul(vec2(1.1, 1.0)).mul(2.0));
      const vig = mix(float(1), float(0.88), smoothstep(0.6, 1.45, d));
      const p = new T.RenderPipeline(this.renderer);
      p.outputNode = vec4(sp.rgb.mul(vig), sp.a);
      this.pipe = p;
      this.pipeKey = `${scale}/${samples}`;
    } catch (e) {
      console.warn('[wii3d] sin oclusión ambiental', e);
      this.pipe = null;
    }
  }
  /** Drops the occlusion pass (slow computer or an error): frames go straight to the screen from then on. */
  private dropPipeline(why: string) {
    if (!this.pipe) return;
    console.warn('[wii3d] oclusión ambiental desactivada:', why);
    this.pipe.dispose();
    this.pipe = null;
    this.pipeKey = 'dropped';
    if (roomU.on.value > 0) roomU.on.value = 1;
    this.invalidate();
  }

  // ------------------------------------------------------------------------------------------- host
  attach(host: HTMLElement) {
    if (this.host === host) return;
    this.detach();
    this.host = host;
    host.prepend(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }
  detach() {
    this.ro?.disconnect();
    this.ro = null;
    if (this.canvas.parentElement) this.canvas.remove();
    this.host = null;
    this.resetOrbit();
    this.frame = null; this.zoomWin = [1, 0, 0];
    this.camera.clearViewOffset();
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  private resize() {
    if (!this.host) return;
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    const dpr = this.dprFor(w, h);
    if (Math.abs(this.renderer.getPixelRatio() - dpr) > 1e-3) this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.fitView();
    this.invalidate();
  }
  /** The room's rectangle in the canvas (null: it fills it). */
  setFrame(x: number, y: number, w: number, h: number) {
    const f = this.frame;
    if (f && f[0] === x && f[1] === y && f[2] === w && f[3] === h) return;
    this.frame = w > 0 && h > 0 ? [x, y, w, h] : null;
    this.fitView();
    this.invalidate();
  }
  /**
   * Camera for the canvas: the field of view belongs to the room's rectangle (so the DOM layers and the drops keep
   * matching it) and a view offset adds what the canvas shows around it. In units of the room's height.
   */
  private fitView() {
    if (!this.host) return;
    const W = Math.max(1, this.host.clientWidth), H = Math.max(1, this.host.clientHeight), A = W / H;
    const [fx, fy, fw, fh] = this.frame ?? [0, 0, W, H], [z, zx, zy] = this.zoomWin, a = fw / fh;
    const u = 1 / (z * fh);
    this.skyU.k.value = H / fh; this.skyU.o.value = -fy / fh;
    // three takes the proportions from the full size given here: the canvas' own, with the room centred in it
    this.camera.setViewOffset(A, 1, (A - a) / 2 + zx * a - fx * u, zy - fy * u, W * u, H * u);
  }

  // ------------------------------------------------------------------------------------------- scene
  /**
   * A static material carrying only the patterns this scene's geometry uses (the yard's own lawn, stone, hedge…), so
   * its shader stays small. It follows the shading grade like the shared static material (relief only on high / ultra).
   */
  private detailMaterial(geos: [string, T.BufferGeometry][]): T.Material {
    const used = new Set<number>([0]);
    for (const [k, g] of geos) {
      const a = g.getAttribute('pbr');
      if (!a || k === 'glow' || k === 'glass') continue;
      for (let i = 0; i < a.count; i++) used.add(Math.round(a.getZ(i)));
    }
    const ids = [...used].sort((x, y) => x - y);
    const key = ids.join(',');
    let m = this.detailMats.get(key);
    if (!m) {
      m = this.detailUber(ids);
      this.detailMats.set(key, m);
    }
    return m;
  }
  /** The static material for a pattern set, at the current shading grade (cheap on 'low', relief on high / ultra). */
  private detailUber(ids: number[]) {
    const sh = Math.max(0, this.shading);
    return uberMaterial({ scale: 1, bump: sh === 2 ? 1 : 0, room: true, cheap: sh === 0, ids });
  }

  setScene(sc: SceneDef) {
    const key = `${sc.id}|${sc.anchors.length}${sc.world ? '|people' : ''}`;
    if (key === this.sceneKey) return;
    this.clearScene();
    this.sceneKey = key;
    setGeo(this.prof);
    const w = buildWorld(sc);
    this.world = w;
    const b = new Builder();
    const look = buildBackdrop(b, w, sc.id);
    w.frames.forEach((f, i) => {
      b.push({ x: (f.x0 + f.x1) / 2, y: f.y0, z: f.zf });
      buildAnchor(b, f, w.kind, f.word ?? sc.anchors[i]!.word);
      b.pop();
    });
    const geos: [string, T.BufferGeometry][] = [];
    for (const k of b.keys()) {
      const g = b.geometry(k);
      if (g) geos.push([k, g]);
    }
    const stat = look.detail ? this.detailMaterial(geos) : this.mats.stat;
    for (const [k, g] of geos) {
      if (k.startsWith('door:')) {
        const meta = b.doors.get(k.slice(5));
        if (!meta) { g.dispose(); continue; }
        g.translate(-meta.pivot[0], -meta.pivot[1], -meta.pivot[2]);
        const m = new T.Mesh(g, stat);
        m.position.set(...meta.pivot);
        m.castShadow = true; m.receiveShadow = true;
        const d = this.doors.get(meta.anchor) ?? { parts: [], cur: 0 };
        d.parts.push({ mesh: m, axis: meta.axis, angle: meta.angle, base: meta.pivot[2], band: meta.band, cur: 0 });
        this.doors.set(meta.anchor, d);
        this.root.add(m);
        continue;
      }
      if (k.startsWith('front:')) {
        const u = uniform(1);
        const m = new T.Mesh(g, uberMaterial({ scale: 1, opacity: u, cheap: this.prof.shading === 0 }));
        m.castShadow = false; m.receiveShadow = true;
        m.renderOrder = 1;
        this.fronts.set(k.slice(6), { mesh: m, u, cur: 1 });
        this.root.add(m);
        continue;
      }
      const mat = k === 'glow' ? this.mats.glow : k === 'glass' ? this.mats.glass : stat;
      const m = new T.Mesh(g, mat);
      m.castShadow = k === 'solid';
      m.receiveShadow = k === 'solid' || k === 'shell';
      if (k === 'glass') m.renderOrder = 1;
      this.statics.push(m);
      this.root.add(m);
    }
    const blobs = w.frames.map(anchorShadow).filter((x): x is [number, number, number, number] => !!x).map(([x, z, ww, d]) => [x, z, ww, d, 0.012] as [number, number, number, number, number]);
    if (blobs.length) {
      const m = new T.Mesh(blobGeometry(blobs), this.mats.blob);
      this.statics.push(m);
      this.root.add(m);
    }
    this.applyLook(look, w);
    // compile the pipelines off the main path (parallel shader compile when the browser has it)
    this.compiling = true;
    this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined).finally(() => {
      this.compiling = false;
      // the first scene of the session: the frame-time micro-test (auto mode) while it settles
      if (!probed && this.gov.auto) { probed = true; this.gov.settle(8); this.gov.startProbe(performance.now()); }
      this.invalidate();
    });
    this.invalidate();
  }

  private applyLook(look: Look, w: World) {
    const c = w.cam;
    this.camera.fov = c.fov;
    this.camera.near = w.kind === 'room' ? 0.3 : 1;
    this.camera.far = w.kind === 'room' ? 60 : 400;
    this.camera.position.set(0, c.h, 0);
    this.camera.rotation.set(-c.pitch * Math.PI / 180, 0, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    const pr = c.pitch * Math.PI / 180;
    this.orb.pitch = pr;
    this.orb.R = c.h / Math.sin(pr);
    this.orb.target.set(0, 0, -c.h / Math.tan(pr));
    this.orb.lim = w.kind === 'room' ? [0.42, -0.12, 0.5] : w.kind === 'street' ? [0.5, -0.15, 0.45] : [0.6, -0.08, 0.55];
    this.resetOrbit();
    this.sun.color.setHex(look.sun.color);
    this.sun.intensity = look.sun.intensity;
    this.hemi.color.setHex(look.hemi.sky);
    this.hemi.groundColor.setHex(look.hemi.ground);
    this.hemiBase = look.hemi.intensity;
    this.hemi.intensity = look.hemi.intensity * (this.prof.envSize === 0 ? 1.4 : this.prof.envSize < 256 ? 1.15 : 1);
    this.renderer.toneMappingExposure = look.exposure;
    this.envIntensity = look.envIntensity ?? 0.6;
    this.scene.environmentIntensity = this.envBoost();
    this.makeEnvironment(look.env);
    this.roomOn = !!look.room;
    roomU.on.value = look.room ? (this.pipe ? 0.75 : 1) : 0;
    if (look.room) { roomU.wallZ.value = look.room.wallZ; roomU.side.value = look.room.side; }
    // shadow camera fitted to the playable area
    const xs = w.frames.flatMap((f) => [f.x0, f.x1]), zs = w.frames.flatMap((f) => [f.zf, f.zb]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs, w.nearZ) + Math.max(...zs, w.nearZ)) / 2;
    const R = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs, w.nearZ) - Math.min(...zs)) * 0.75 + 1;
    const dir = new T.Vector3(...look.sun.dir).normalize();
    this.sun.target.position.set(cx, 0, cz);
    this.sun.position.set(cx + dir.x * R * 2, dir.y * R * 2, cz + dir.z * R * 2);
    const sc = this.sun.shadow.camera as T.OrthographicCamera;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.1; sc.far = R * 5;
    sc.updateProjectionMatrix();
    this.shadowR = R;
    this.fitBias();
    this.sun.target.updateMatrixWorld();
    this.sun.shadow.needsUpdate = true;
    if (w.kind === 'room') {
      this.scene.backgroundNode = null;
      this.scene.background = new T.Color(look.sky[1]);
      this.scene.fog = null;
    } else {
      this.scene.background = null;
      this.scene.backgroundNode = mix(color(look.sky[0]), color(look.sky[1]), smoothstep(float(0.0), float(0.6), screenUV.y.mul(this.skyU.k).add(this.skyU.o)));
      this.scene.fog = look.fog ? new T.Fog(look.fog.color, look.fog.near, look.fog.far) : null;
    }
  }

  // ------------------------------------------------------------------------------------------- people
  /**
   * People mode: downloads the characters of a round and stands them in the scene. They live until the next round, the
   * next scene or `dropPeople()`. The caller drives them with `syncPeople`.
   */
  async loadPeople(ids: string[], onProgress?: (f: number) => void): Promise<void> {
    const { PeopleStage } = await import('../people/stage');
    const st = await PeopleStage.load(this.renderer, ids, { lite: this.lite, reduced: this.reduced, onProgress });
    if (this.lost) { st.dispose(); throw new Error('contexto perdido'); }
    this.dropPeople();
    this.people = st;
    this.root.add(st.group);
    this.sun.shadow.camera.layers.enable(1); // the light models that only cast
    this.applyProfile(this.prof);
  }
  syncPeople(spec: PeopleSpec) {
    if (!this.people) return;
    const first = this.people.info().key === '';
    this.people.set(spec);
    if (first) this.people.update(0, this.camera);
    if (first && !this.compiling) {
      this.compiling = true;
      this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined).finally(() => { this.compiling = false; this.invalidate(); });
    }
    this.invalidate();
  }
  dropPeople() {
    if (!this.people) return;
    this.people.dispose();
    this.people = null;
    this.sun.shadow.camera.layers.disable(1);
    if (!this.lost) this.applyProfile(this.prof);
    this.sun.shadow.needsUpdate = true;
  }
  /** The person under a point of the canvas (0…1). */
  pickPerson(sx: number, sy: number): number | null {
    const c = this.canvas;
    return this.people?.pick(sx, sy, this.camera, c.clientWidth || 1, c.clientHeight || 1) ?? null;
  }
  hidePeople(v: boolean) { if (this.people) { this.people.group.visible = !v; this.people.shadowDirty = true; } }
  get hasPeople() { return !!this.people; }
  /** Debug / test. */
  peopleInfo() {
    if (!this.people) return null;
    // what each one covers, as shares of the room's rectangle
    const W = this.host?.clientWidth || 1, H = this.host?.clientHeight || 1, [fx, fy, fw, fh] = this.frame ?? [0, 0, W, H];
    const X = (v: number) => (v * W - fx) / fw, Y = (v: number) => (v * H - fy) / fh;
    return { ...this.people.info(), boxes: this.people.boxes(this.camera).map((b) => ({ ...b, x0: X(b.x0), x1: X(b.x1), y0: Y(b.y0), y1: Y(b.y1), toe: Y(b.toe) })) };
  }

  private clearScene() {
    this.dropPeople();
    for (const o of [...this.objs.keys()]) this.removeObj(o);
    for (const m of this.statics) { m.geometry.dispose(); this.root.remove(m); }
    this.statics = [];
    for (const f of this.fronts.values()) { f.mesh.geometry.dispose(); (f.mesh.material as T.Material).dispose(); this.root.remove(f.mesh); }
    this.fronts.clear();
    for (const d of this.doors.values()) for (const p of d.parts) { p.mesh.geometry.dispose(); this.root.remove(p.mesh); }
    this.doors.clear();
    this.opened.clear();
    this.world = null;
    this.sceneKey = '';
  }

  // ------------------------------------------------------------------------------------------- objects
  private makeObj(def: ObjectDef): Obj {
    const type = objType(def);
    const b = new Builder();
    buildObject(b, type);
    const geos: T.BufferGeometry[] = [];
    const meshes: T.Mesh[] = [];
    const group = new T.Group();
    let solid: T.BufferGeometry | null = null;
    for (const k of b.keys()) {
      const g = b.geometry(k);
      if (!g) continue;
      geos.push(g);
      const m = new T.Mesh(g, k === 'glow' ? this.mats.glow : k === 'glass' ? this.mats.glass : this.mats.obj);
      m.userData.solid = k === 'solid';
      m.castShadow = k === 'solid' && this.prof.objShadow;
      m.receiveShadow = k === 'solid' || k === 'shell';
      m.renderOrder = 2;
      if (k === 'solid') solid = g;
      meshes.push(m);
      group.add(m);
    }
    if (!solid) { solid = new T.BoxGeometry(0.5, 1, 0.5).translate(0, 0.5, 0); geos.push(solid); }
    const ghost = new T.Mesh(solid, this.mats.ghost);
    ghost.renderOrder = 1;
    group.add(ghost);
    const blobU = uniform(0.5);
    const blob = new T.Mesh(blobGeometry([[0, 0, 1, 1, 0]]), blobMaterial(blobU));
    geos.push(blob.geometry);
    blob.renderOrder = 1;
    this.root.add(group, blob);
    const sideways = SIDEWAYS.has(type);
    return {
      id: def.id, type, def, group, meshes, ghost, blob, blobU, geos, solid, hull: null,
      body: newBody({ x: 0, y: 0, z: 0, s: 1, support: 'floor' }), yaw: sideways ? -2.76 : -0.35,
      selected: false, phase: Math.random() * 6, key: '', visible: true,
    };
  }

  private removeObj(id: string) {
    const o = this.objs.get(id);
    if (!o) return;
    this.root.remove(o.group, o.blob);
    o.geos.forEach((g) => g.dispose());
    (o.blob.material as T.Material).dispose();
    if (this.halo.parent === o.group) { o.group.remove(this.halo); this.halo.visible = false; }
    this.objs.delete(id);
  }

  private restFor(def: ObjectDef, x: number, y: number, z: number, hint?: Hint): Rest {
    const box: Box = { x, y, w: def.w, h: def.h, z };
    const r = solve(this.world!, box, DIMS[objType(def)], hint);
    // a kite always flies
    if (FLOATS.has(objType(def)) && r.support === 'floor' && !hint) return { ...r, y: r.y + r.s * 0.4, support: 'air' };
    // standing on a rug: on its pile, not sunk into it
    if ((r.support === 'floor' || r.support === 'under') && r.y < 0.03) return { ...r, y: Math.max(r.y, floorAt(this.world!, r.x, r.z)) };
    return r;
  }

  sync(list: ViewObj[], held: HeldObj | null) {
    if (!this.world) return;
    if (held) this.home();
    const seen = new Set<string>();
    for (const v of list) {
      const isHeld = !!held && held.def.id === v.def.id;
      if (v.hidden && !isHeld) continue;
      seen.add(v.def.id);
      this.upsert(v, isHeld ? held : null);
    }
    if (held && !seen.has(held.def.id) && held.inside) {
      seen.add(held.def.id);
      this.upsert({ def: held.def, x: held.x, y: held.y, z: held.z }, held);
    }
    for (const id of [...this.objs.keys()]) if (!seen.has(id)) this.removeObj(id);
    this.invalidate();
  }

  private upsert(v: ViewObj, held: HeldObj | null) {
    let o = this.objs.get(v.def.id);
    const fresh = !o;
    if (!o) { o = this.makeObj(v.def); this.objs.set(v.def.id, o); }
    o.selected = !!v.selected;
    const sideways = SIDEWAYS.has(o.type);
    o.yaw = sideways ? -2.76 : -0.35;
    if (held) {
      o.visible = held.inside;
      if (!held.inside) return;
      const r = this.restFor(v.def, held.x, held.y, held.z, held.hint);
      const lift = r.s * 0.45;
      if (fresh) o.body = newBody(r, [r.x, r.y + lift, r.z]);
      o.body.target = r;
      hold(o.body, [r.x, r.y + lift, r.z]);
      o.key = 'held';
      return;
    }
    o.visible = true;
    const rest = this.restFor(v.def, v.x, v.y, v.z, v.hint);
    const key = `${rest.x.toFixed(3)},${rest.y.toFixed(3)},${rest.z.toFixed(3)},${rest.s.toFixed(3)}`;
    if (key === o.key) return;
    const wasHeld = o.key === 'held';
    o.key = key;
    if (fresh) {
      o.body = this.reduced ? newBody(rest) : newBody(rest, [rest.x, rest.y + rest.s * 0.9, rest.z]);
      if (!this.reduced) drop(o.body, rest);
    } else if (wasHeld || o.body.mode === 'held') drop(o.body, rest);
    else arcTo(o.body, rest, this.reduced);
  }

  // ------------------------------------------------------------------------------------------- frame
  invalidate() {
    if (!this.raf && this.host && !this.lost && !(typeof document !== 'undefined' && document.hidden)) {
      this.chained = false;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    }
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (!this.host || this.lost || !this.world || this.compiling) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)) * this.timeScale;
    this.last = now;
    this.clock += dt;
    let moving = false;
    let haloOn: Obj | null = null;
    const inside = new Set<string>();
    const hover = new Set<string>();
    /** heights of the things that are (or are about to go) inside each container, to pick the right drawer */
    const heights = new Map<string, number[]>();
    // physics sub-steps follow the tier (1/30 s on 'low' … 1/240 s on 'ultra'); the pose it settles on is the same
    const subs = Math.max(1, Math.min(8, Math.ceil(dt / this.prof.physDt - 1e-6)));
    let objMoving = false, bobbing = false;
    for (const o of this.objs.values()) {
      let mv = false;
      for (let i = 0; i < subs; i++) if (step(o.body, dt / subs, this.reduced)) mv = true;
      if (mv) { moving = true; objMoving = true; }
      const b = o.body, tg = b.target, s = tg.s;
      if (tg.support === 'in' && tg.anchor && b.mode !== 'held') inside.add(tg.anchor);
      if (tg.support === 'in' && tg.anchor && b.mode === 'held' && o.visible) hover.add(tg.anchor);
      if (tg.support === 'in' && tg.anchor && (b.mode !== 'held' || o.visible)) (heights.get(tg.anchor) ?? heights.set(tg.anchor, []).get(tg.anchor)!).push(tg.y);
      let y = b.p[1];
      const floating = tg.support === 'air' || tg.support === 'water';
      if (floating && !this.reduced && b.mode !== 'held') { y += Math.sin(this.clock * 2.2 + o.phase) * s * (tg.support === 'water' ? 0.02 : 0.035); moving = true; bobbing = true; }
      o.group.visible = o.visible;
      o.blob.visible = o.visible;
      o.group.position.set(b.p[0], y, b.p[2]);
      o.group.rotation.set(b.tx, o.yaw + (tg.support === 'water' && !this.reduced ? Math.sin(this.clock * 0.7 + o.phase) * 0.3 : 0), b.tz, 'YXZ');
      const sxz = s / Math.sqrt(Math.max(0.6, b.sq));
      o.group.scale.set(sxz, s * b.sq, sxz);
      // contact shadow on the support it will land on
      const dims = DIMS[o.type];
      const groundY = tg.support === 'air' ? 0.012 : tg.y + 0.012;
      const h = Math.max(0, y - tg.y);
      o.blob.position.set(b.p[0], groundY, b.p[2]);
      o.blob.scale.set(s * Math.max(dims.w, 0.5) * 1.15, 1, s * Math.max(dims.d, 0.45) * 1.3);
      o.blobU.value = (tg.support === 'air' ? 0.25 : 0.6) * Math.max(0.15, 1 - h / (s * 1.5)) * (this.prof.objShadow ? 0.75 : 1);
      if (o.selected) haloOn = o;
    }
    // halo around the selected object
    if (haloOn) {
      if (this.halo.parent !== haloOn.group) {
        this.halo.removeFromParent(); haloOn.group.add(this.halo);
        if (!haloOn.hull) { haloOn.hull = hullOf(haloOn.solid); haloOn.geos.push(haloOn.hull); }
        this.halo.geometry = haloOn.hull;
      }
      this.halo.visible = haloOn.visible;
      this.haloU.color.value.setHex(0x2f7df0);
      this.haloU.alpha.value = 0.85;
      this.haloU.width.value = 0.028;
    } else if (this.halo.visible) { this.halo.visible = false; this.halo.removeFromParent(); }
    // container fronts fade while something is inside
    for (const [id, f] of this.fronts) {
      const want = inside.has(id) ? 0.2 : 1;
      if (Math.abs(f.cur - want) > 0.005) { f.cur += (want - f.cur) * (this.reduced ? 1 : Math.min(1, dt * 7)); moving = true; }
      else f.cur = want;
      f.u.value = f.cur;
    }
    // doors open while something is (or is about to go) inside, or after a tap; they close again when it leaves
    let doorsMoved = false;
    for (const [id, d] of this.doors) {
      const busy = inside.has(id) || hover.has(id), tapped = this.opened.has(id);
      const ys = heights.get(id) ?? [];
      const inBand = (p: DoorPart) => !p.band || ys.some((y) => y >= p.band![0] && y <= p.band![1]);
      // nothing at a drawer's height (e.g. on the bottom board): open them all rather than none
      const anyBand = d.parts.some((p) => p.band && inBand(p));
      let sum = 0;
      for (const p of d.parts) {
        const want = tapped || (busy && (!p.band || anyBand ? inBand(p) : true)) ? 1 : 0;
        if (Math.abs(p.cur - want) > 0.002) { p.cur = this.reduced ? want : p.cur + Math.sign(want - p.cur) * Math.min(Math.abs(want - p.cur), dt * 2.6); moving = true; doorsMoved = true; }
        else p.cur = want;
        const k = ease(p.cur);
        if (p.axis === 'y') p.mesh.rotation.y = p.angle * k;
        else if (p.axis === 'x') p.mesh.rotation.x = p.angle * k;
        else p.mesh.position.z = p.base + p.angle * k;
        sum += p.cur;
      }
      d.cur = d.parts.length ? sum / d.parts.length : 0;
    }
    // shadow map: 'static' redraws it once the doors have settled (and every few frames while they swing); 'live' also
    // while a loose object that casts moves. Turning the view or zooming never redraws it.
    if (this.sun.castShadow) {
      const live = this.prof.shadow === 'live';
      if (doorsMoved ? (live || this.stats.frames % 6 === 0) : this.doorsMoving) this.sun.shadow.needsUpdate = true;
      // a kite or a duck just bobbing: its shadow barely moves, every 4th frame is enough
      if (live && this.prof.objShadow && (objMoving || this.objMovedLast || (bobbing && this.stats.frames % 4 === 0))) this.sun.shadow.needsUpdate = true;
    }
    this.objMovedLast = objMoving;
    this.doorsMoving = doorsMoved;
    if (this.people) {
      if (this.people.update(dt, this.camera)) moving = true;
      // their shadows follow at a third of the rate: nobody notices and the shadow pass costs a third
      if (this.sun.castShadow && (this.people.shadowDirty || (this.people.casts && !this.reduced && this.stats.frames % 3 === 0))) { this.sun.shadow.needsUpdate = true; this.people.shadowDirty = false; }
    }
    if (this.stepOrbit(dt)) moving = true;
    // quality regulator (auto): fed with the interval between consecutive frames of a continuous run
    if (this.chained && this.timeScale === 1 && !document.hidden) {
      const t = this.gov.frame(now - this.prevFrame, now);
      if (t) this.retier(t);
      else if (this.gov.measured) saveAuto({ key: deviceKey(this.dev), tier: this.prof.tier, ceil: this.gov.ceil });
      this.gov.measured = false;
    }
    if (this.gov.probing(now)) moving = true;
    this.prevFrame = now;
    const t0 = performance.now();
    this.renderer.info.reset();
    if (this.pipe) {
      try { this.pipe.render(); } catch (e) { this.dropPipeline(String(e)); this.renderer.render(this.scene, this.camera); }
    } else this.renderer.render(this.scene, this.camera);
    this.stats.ms = performance.now() - t0;
    this.stats.drawCalls = this.renderer.info.render.drawCalls;
    this.stats.triangles = this.renderer.info.render.triangles;
    this.stats.frames++;
    if (this.frameCbs.length) this.frameCbs.splice(0).forEach((f) => f());
    // a pipeline error or a tier change may have scheduled a frame already
    if (moving && !this.raf) this.raf = requestAnimationFrame(this.tick);
    this.chained = moving && !this.compiling;
  };

  /** Nothing left to settle (the gentle bob of floating things does not count). */
  get idle() {
    return !this.compiling && !this.gov.probing(performance.now()) && !this.thumbJobs && !this.frameCbs.length && this.stats.frames > 0 && [...this.objs.values()].every((o) => {
      const b = o.body, t = b.target;
      return b.mode === 'rest' || (b.mode === 'hover' && Math.hypot(b.p[0] - t.x, b.p[1] - t.y, b.p[2] - t.z) < t.s * 0.01);
    }) && [...this.fronts.values()].every((f) => f.cur === 1 || f.cur === 0.2) && [...this.doors.values()].every((d) => d.parts.every((p) => p.cur === 0 || p.cur === 1)) && !this.orb.drag && !this.orb.vy && !this.orb.vp && !this.orb.home;
  }

  /** Opens / shuts a container's doors on a tap. False when that anchor has no doors. */
  toggleDoor(anchor: string): boolean {
    if (!this.doors.has(anchor)) return false;
    if (this.opened.has(anchor)) this.opened.delete(anchor); else this.opened.add(anchor);
    this.invalidate();
    return true;
  }
  // ------------------------------------------------------------------------------------------- orbit
  private resetOrbit() {
    const o = this.orb;
    o.yaw = o.pit = o.vy = o.vp = 0; o.drag = false; o.home = false;
    this.placeCamera();
    this.setTurned(false);
  }
  private setTurned(t: boolean) {
    if (t === this.orb.turned) return;
    this.orb.turned = t;
    this.onOrbit?.(t);
  }
  private placeCamera() {
    const o = this.orb, p = o.pitch + o.pit;
    if (!o.yaw && !o.pit) {
      const c = this.world?.cam;
      if (c) { this.camera.position.set(0, c.h, 0); this.camera.rotation.set(-o.pitch, 0, 0); this.camera.updateMatrixWorld(); return; }
    }
    this.camera.position.set(o.target.x + o.R * Math.sin(o.yaw) * Math.cos(p), o.R * Math.sin(p), o.target.z + o.R * Math.cos(o.yaw) * Math.cos(p));
    this.camera.lookAt(o.target);
    this.camera.updateMatrixWorld();
  }
  /** Soft limit: inside it nothing, past it the excess is squashed (rubber band). */
  private static rubber(v: number, lo: number, hi: number) {
    if (v > hi) return hi + (v - hi) * 0.35;
    if (v < lo) return lo + (v - lo) * 0.35;
    return v;
  }
  /** Drag by (dx, dy) pixels of the host. */
  orbitBy(dx: number, dy: number) {
    if (!this.world || !this.host) return;
    const o = this.orb, k = 2.4 / Math.max(320, this.frame?.[2] ?? this.host.clientWidth);
    const [ly, lp0, lp1] = o.lim;
    if (!o.drag) { o.rawY = o.yaw; o.rawP = o.pit; }
    o.drag = true; o.home = false;
    o.rawY -= dx * k; o.rawP += dy * k;
    const ny = Engine.rubber(o.rawY, -ly, ly), np = Engine.rubber(o.rawP, lp0, lp1);
    o.vy = (ny - o.yaw) * 60; o.vp = (np - o.pit) * 60;
    o.yaw = ny; o.pit = np;
    this.placeCamera();
    this.setTurned(true);
    this.invalidate();
  }
  /** Finger lifted: keep the spin (inertia), `vx / vy` in pixels per second if known. */
  orbitRelease(vx?: number, vy?: number) {
    const o = this.orb;
    o.drag = false;
    if (vx !== undefined && vy !== undefined && this.host) {
      const k = 2.4 / Math.max(320, this.frame?.[2] ?? this.host.clientWidth);
      o.vy = -vx * k; o.vp = vy * k;
    }
    if (this.reduced) { o.vy = o.vp = 0; }
    this.invalidate();
  }
  /** Glide back to the resting view (instantly with reduced motion). */
  home() {
    const o = this.orb;
    if (!o.turned && !o.yaw && !o.pit) return;
    if (this.reduced) { this.resetOrbit(); this.invalidate(); return; }
    o.home = true; o.drag = false;
    this.invalidate();
  }
  get turned() { return this.orb.turned; }
  // ------------------------------------------------------------------------------------------- zoom
  /**
   * Zoom (1 = whole scene): the visible window is the part of the picture from (x, y) to (x + 1/z, y + 1/z), as
   * shares of the full frame. It crops the camera's picture (a view offset), so it renders sharp at every zoom and
   * matches the DOM layers that Scene.tsx scales with the same window.
   */
  setZoom(z: number, x: number, y: number) {
    this.zoomWin = z <= 1.0005 ? [1, 0, 0] : [z, x, y];
    this.fitView();
    this.invalidate();
  }
  private stepOrbit(dt: number): boolean {
    const o = this.orb;
    if (o.drag || !this.world) return false;
    if (!o.yaw && !o.pit && !o.vy && !o.vp) { o.home = false; this.setTurned(false); return false; }
    const [ly, lp0, lp1] = o.lim;
    const spring = (v: number, lo: number, hi: number) => (v > hi ? hi - v : v < lo ? lo - v : 0);
    if (o.home) {
      // critically damped return to 0
      const w = 9;
      o.vy += (-w * w * o.yaw - 2 * w * o.vy) * dt;
      o.vp += (-w * w * o.pit - 2 * w * o.vp) * dt;
    } else {
      const damp = Math.exp(-dt * 4.2);
      o.vy = o.vy * damp + spring(o.yaw, -ly, ly) * 70 * dt;
      o.vp = o.vp * damp + spring(o.pit, lp0, lp1) * 70 * dt;
      if (spring(o.yaw, -ly, ly)) o.vy *= Math.exp(-dt * 6);
      if (spring(o.pit, lp0, lp1)) o.vp *= Math.exp(-dt * 6);
    }
    o.yaw += o.vy * dt; o.pit += o.vp * dt;
    const rest = Math.abs(o.vy) < 0.002 && Math.abs(o.vp) < 0.002;
    if (rest && !spring(o.yaw, -ly, ly) && !spring(o.pit, lp0, lp1)) { o.vy = o.vp = 0; }
    if (o.home && Math.abs(o.yaw) < 0.002 && Math.abs(o.pit) < 0.002 && rest) { this.resetOrbit(); return true; }
    this.placeCamera();
    return !!(o.vy || o.vp || o.home);
  }
  /**
   * Tap at a point of the canvas (0…1): the container under it whose doors / drawers can open, nearest first. Works from any
   * angle the view was turned to.
   */
  pick(sx: number, sy: number): string | null {
    if (!this.world) return null;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(sx * 2 - 1, 1 - sy * 2), this.camera);
    let best: { id: string; d: number } | null = null;
    for (const [id, d] of this.doors) {
      for (const p of d.parts) {
        const hit = ray.intersectObject(p.mesh, false)[0];
        if (hit && (!best || hit.distance < best.d)) best = { id, d: hit.distance };
      }
    }
    const box = new T.Box3(), v = new T.Vector3();
    for (const f of this.world.frames) {
      if (!this.doors.has(f.id)) continue;
      box.min.set(f.x0, f.y0, Math.min(f.zb, f.zf)); box.max.set(f.x1, Math.max(f.y1, f.top), Math.max(f.zb, f.zf));
      if (ray.ray.intersectBox(box, v)) {
        const dd = v.distanceTo(ray.ray.origin);
        if (!best || dd < best.d) best = { id: f.id, d: dd };
      }
    }
    return best?.id ?? null;
  }

  /** Debug / test: the quality in use and why. */
  quality() {
    const p = this.prof;
    return {
      tier: p.tier, auto: this.gov.auto, ceil: this.gov.ceil, why: this.why, gpu: this.dev.gpu, msaa: this.renderer.samples, shadow: this.sun.castShadow ? `${p.shadow} ${this.sun.shadow.mapSize.x}` : 'off',
      ao: !!this.pipe, env: this.envTex ? p.envSize : 0, shading: this.shading, detail: p.detail, stale: this.stale,
    };
  }
  /** Debug / test: force a tier as the regulator would (keeps auto mode). */
  forceTier(t: Tier) { this.retier(t); }

  /** Debug / test: how open each container's doors are (0 … 1). */
  doorState(): Record<string, number> { return Object.fromEntries([...this.doors].map(([k, d]) => [k, +d.cur.toFixed(2)])); }

  /** Debug / test snapshot of the objects (screen box of each rest pose). */
  objects() {
    return [...this.objs.values()].map((o) => ({ id: o.id, type: o.type, support: o.body.target.support, anchor: o.body.target.anchor, mode: o.body.mode, p: o.body.p.map((v) => +v.toFixed(3)), target: [o.body.target.x, o.body.target.y, o.body.target.z].map((v) => +v.toFixed(3)), s: +o.body.target.s.toFixed(3) }));
  }

  // ------------------------------------------------------------------------------------------- thumbnails
  private thumbBusy: Promise<void> = Promise.resolve();
  private thumbJobs = 0;
  thumbs(defs: ObjectDef[]) {
    if (defs.every((d) => THUMBS.has(thumbKey(d)))) return;
    this.thumbJobs++;
    this.thumbBusy = this.thumbBusy.then(async () => {
      for (const d of defs) {
        const key = thumbKey(d);
        if (this.lost || THUMBS.has(key)) continue;
        try {
          const url = await this.renderThumb(d);
          THUMBS.add(key);
          putThumb(key, url);
        } catch (e) {
          console.warn('[wii3d] miniatura', e);
          return;
        }
      }
    }).finally(() => { this.thumbJobs--; });
  }
  private async renderThumb(def: ObjectDef): Promise<string> {
    const N = 128;
    const sc = new T.Scene();
    sc.environment = this.envTex;
    sc.environmentIntensity = 0.7;
    const l = new T.DirectionalLight(0xffffff, 2.6); l.position.set(-1, 2, 2.5);
    sc.add(l, new T.HemisphereLight(0xffffff, 0x8a7a6a, 1.3));
    const type = objType(def);
    const b = new Builder();
    buildObject(b, type);
    const g = new T.Group();
    const geos: T.BufferGeometry[] = [];
    for (const k of b.keys()) {
      const geo = b.geometry(k);
      if (!geo) continue;
      geos.push(geo);
      g.add(new T.Mesh(geo, k === 'glow' ? this.mats.glow : k === 'glass' ? this.mats.glass : this.mats.obj));
    }
    g.rotation.y = SIDEWAYS.has(type) ? -2.76 : -0.35;
    sc.add(g);
    const dims = DIMS[type];
    const size = Math.max(1, dims.w * 0.95);
    const cam = new T.PerspectiveCamera(24, 1, 0.1, 50);
    const dist = (size / 2 + 0.15) / Math.tan((12 * Math.PI) / 180);
    cam.position.set(0, 0.5 + dist * Math.sin(0.25), dist * Math.cos(0.25));
    cam.lookAt(0, 0.48, 0);
    const rt = new T.RenderTarget(N, N, { type: T.HalfFloatType, depthBuffer: true });
    const r = this.renderer;
    const prevTM = r.toneMapping;
    const clear = new T.Color(); r.getClearColor(clear); const alpha = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(rt);
    r.render(sc, cam);
    r.setRenderTarget(null);
    r.setClearColor(clear, alpha);
    r.toneMapping = prevTM;
    const px = await r.readRenderTargetPixelsAsync(rt, 0, 0, N, N) as unknown as Uint16Array;
    rt.dispose();
    geos.forEach((x) => x.dispose());
    const c = document.createElement('canvas');
    c.width = N; c.height = N;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(N, N);
    const flip = this.backend !== 'WebGPU';
    const enc = (v: number) => { const x = Math.max(0, v); const t = x / (1 + x * 0.15); return Math.round(255 * Math.min(1, t <= 0.0031308 ? 12.92 * t : 1.055 * Math.pow(t, 1 / 2.4) - 0.055)); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const si = ((flip ? N - 1 - y : y) * N + x) * 4, di = (y * N + x) * 4;
      const a = T.DataUtils.fromHalfFloat(px[si + 3]!);
      const un = a > 0.001 ? 1 / a : 0;
      img.data[di] = enc(T.DataUtils.fromHalfFloat(px[si]!) * un);
      img.data[di + 1] = enc(T.DataUtils.fromHalfFloat(px[si + 1]!) * un);
      img.data[di + 2] = enc(T.DataUtils.fromHalfFloat(px[si + 2]!) * un);
      img.data[di + 3] = Math.round(255 * Math.min(1, a));
    }
    ctx.putImageData(img, 0, 0);
    this.invalidate();
    // small things (glasses, a key) fill the picture too: crop it to what was drawn
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (img.data[(y * N + x) * 4 + 3]! > 24) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
    if (x1 <= x0) return c.toDataURL('image/png');
    const k = Math.min(N, Math.max(x1 - x0, y1 - y0) + 4), out = document.createElement('canvas');
    out.width = out.height = N;
    const o = out.getContext('2d')!;
    o.imageSmoothingQuality = 'high';
    o.drawImage(c, (x0 + x1 - k) / 2, (y0 + y1 - k) / 2, k, k, 0, 0, N, N);
    return out.toDataURL('image/png');
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.detach();
    this.clearScene();
    this.canvas.removeEventListener('webglcontextlost', this.handleLost);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.offPref();
    this.onLost = null;
    this.renderer.onDeviceLost = () => undefined;
    Object.values(this.mats).forEach((m) => m.dispose());
    for (const m of this.detailMats.values()) m.dispose();
    this.detailMats.clear();
    this.pipe?.dispose();
    this.pipe = null;
    this.halo.geometry = new T.BufferGeometry();
    this.halo.geometry.dispose();
    this.envRT?.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    this.renderer.dispose();
    disposed++;
  }
}

const THUMBS = new Set<string>();

// ------------------------------------------------------------------------------------------- shared instance
let eng: Engine | null = null;
let starting: Promise<Engine> | null = null;
let users = 0;
let killTimer: ReturnType<typeof setTimeout> | null = null;

export async function acquire(): Promise<Engine> {
  users++;
  if (killTimer) { clearTimeout(killTimer); killTimer = null; }
  // a manual quality change that needs a new renderer (MSAA / shadow filter) is applied when no other view uses it
  if (eng && eng.stale && users === 1 && !starting) { eng.dispose(); eng = null; }
  if (eng && !eng.lost) return eng;
  if (eng?.lost) { eng.dispose(); eng = null; }
  if (!starting) starting = Engine.create().then((e) => { eng = e; return e; }).finally(() => { starting = null; });
  try {
    return await starting;
  } catch (e) {
    users = Math.max(0, users - 1);
    throw e;
  }
}
export function release() {
  users = Math.max(0, users - 1);
  if (users === 0 && !killTimer) {
    killTimer = setTimeout(() => {
      killTimer = null;
      if (users === 0 && eng) { eng.dispose(); eng = null; }
    }, KILL_MS);
  }
}
export function setTimeScale(v: number) { if (eng) eng.timeScale = v; }
/** Tests: draws the scene without its people, to know what they cost. */
export function hidePeople(v: boolean) { eng?.hidePeople(v); }
export function forceTier(t: Tier) { eng?.forceTier(t); }
export function engineStats() {
  const r = eng?.renderer;
  const q = eng?.quality();
  return {
    alive: !!eng, users, created, disposed, renderers: created - disposed, backend: eng?.backend ?? null, lite: eng?.lite ?? null,
    quality: q?.tier ?? null, qualityInfo: q ?? null, dpr: r ? +r.getPixelRatio().toFixed(3) : null,
    texMB: r ? +((r.info.memory.texturesSize ?? 0) / 1048576).toFixed(2) : 0,
    geometries: r?.info.memory.geometries ?? 0, textures: r?.info.memory.textures ?? 0,
    drawCalls: eng?.stats.drawCalls ?? 0, triangles: eng?.stats.triangles ?? 0, frames: eng?.stats.frames ?? 0, ms: eng?.stats.ms ?? 0,
    idle: eng ? eng.idle : true, objects: eng?.objects() ?? [], doors: eng?.doorState() ?? {}, people: eng?.peopleInfo() ?? null,
  };
}
