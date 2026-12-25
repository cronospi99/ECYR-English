/**
 * Escenario 3D de Wear Them! realista: un personaje Rocketbox animado, iluminado como en un estudio de fotos,
 * con fondo transparente (se ve el paisaje de la estación detrás) y las prendas 3D de outfit3d.ts.
 *
 * - Las prendas nuevas aparecen "tejiéndose" (máscara de ruido) y las que se quitan se destejen en el mismo
 *   sitio al revés, así nunca se ven dos capas a la vez donde cambian.
 * - La cámara se acerca a la parte del cuerpo de la pregunta (cabeza, pies, manos…) y vuelve al cuerpo entero.
 * - Arrastrar gira a la persona; al soltar vuelve sola a tres cuartos.
 */
import * as T from 'three/webgpu';
import { attribute, float, floor, fract, mix, normalMap, positionView, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterLibrary, type Character } from '@/lib/characters';
import { indexBody, section, type BodyIndex } from '@/lib/characters/garments';
import type { Traits } from '../traits';
import { disposeBody, outfit, type Garment } from './outfit3d';
import { makeFabric, type FabricMaterial } from './fabrics';

export type Who = 'man' | 'woman';
/** Zona a la que mira la cámara. */
export type Focus = 'full' | 'head' | 'eyes' | 'ears' | 'neck' | 'top' | 'outer' | 'bottoms' | 'feet' | 'hands' | 'carry' | 'acc' | 'back' | 'watch' | 'bracelet';

/**
 * Cuerpos base casi sin ropa (deportistas en traje de baño): las prendas 3D van sobre la piel y el cuerpo que
 * tapan se oculta, así nunca asoma la ropa propia del personaje. Fuera de este juego no se usan.
 */
export const WEAR_CAST: Record<Who, string[]> = {
  woman: ['sports-female-01'],
  man: ['sports-male-01'],
};
export function castFor(who: Who, seed: number): string {
  const list = WEAR_CAST[who];
  return list[Math.abs(Math.imul(seed | 0, 2654435761) >>> 7) % list.length]!;
}

export interface StageOptions {
  container: HTMLElement;
  /** Personaje para cada género de esta partida. */
  cast: Record<Who, string>;
  lite?: boolean;
  forceWebGL?: boolean;
  reducedMotion?: boolean;
  onProgress?: (f: number) => void;
}

interface Worn {
  key: string;
  slot: string;
  meshes: (T.Mesh | T.SkinnedMesh)[];
  mats: FabricMaterial[];
  hang: boolean[];
  /** Vértices del cuerpo que tapa cada pieza. */
  covers: Uint32Array[];
  /** Pelo que la prenda recoge dentro (un gorro): posiciones nuevas de esos vértices. */
  squash: { idx: Uint32Array; raw: Float32Array }[];
  /** 1 = entrando, −1 = saliendo, 0 = quieta. */
  dir: number;
  t: number;
}

interface Person {
  who: Who;
  ch: Character;
  body: T.SkinnedMesh;
  index: BodyIndex;
  marks: { frontZ: number; hipY: number; neckY: number; waistY: number; toeZ: number; heelZ: number };
  skin: { map: T.Texture; uvs: [number, number][] } | null;
  hand: T.Bone | null;
  finger: T.Bone | null;
  /** Dedos de la mano derecha (0 = pulgar) y su giro de reposo, para cerrar la mano sobre un asa. */
  fingers: { b: T.Bone; rest: T.Quaternion }[];
  worn: Map<string, Worn>;
  /** 1 = vértice del cuerpo tapado por una prenda ya puesta (no se dibuja). */
  hide: T.BufferAttribute | null;
  /** Pelo propio de esta persona (posiciones originales para deshacer lo que recoge un gorro). */
  hair: { attr: T.BufferAttribute; orig: Float32Array } | null;
}

const FADE_IN = 0.75, FADE_OUT = 0.55;
const tmp = new T.Vector3(), tmp2 = new T.Vector3();
const gq = new T.Quaternion(), gv = new T.Vector3();
/** Agarre: eje (local del dedo) y ángulo con que se cierran los dedos y el pulgar. */
const GRIP = { ax: [0, 0, 1], a: 1.3, tax: [0, 0, 1], ta: 0.4, reach: 0.016 };
const UP = new T.Vector3(0, 1, 0);

export class WearStage {
  readonly renderer: T.WebGPURenderer;
  readonly backend: 'WebGPU' | 'WebGL2';
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(24, 1, 0.05, 30);
  private frustum = new T.Frustum();
  private projView = new T.Matrix4();
  private lib!: CharacterLibrary;
  private people = new Map<Who, Person>();
  private current: Person | null = null;
  private clock = new T.Timer();
  private ro: ResizeObserver | null = null;
  private disposed = false;
  private envRT: { texture: T.Texture; dispose(): void } | null = null;
  private owned: { dispose(): void }[] = [];
  private focus: Focus = 'full';
  private cam = { y: 1, d: 5, gy: 1, gd: 5, ty: 1, gty: 1 };
  private yaw = 0.32;
  private yawV = 0;
  private yawRest = 0.32;
  private idleT = 0;
  private dragging: { id: number; x: number; t: number } | null = null;
  private nextLook = 9;
  private visible = true;
  /** En espera: no dibuja (la pantalla de carga lo tapa y el procesador hace falta para las tarjetas). */
  held = false;
  /** Fotogramas dibujados (pruebas). */
  frames = 0;
  onLost: (() => void) | null = null;
  /** Se perdió la GPU: este escenario ya no dibuja. */
  lost = false;
  private gripped = new WeakSet<Person>();

  private constructor(r: T.WebGPURenderer, private o: StageOptions) {
    this.renderer = r;
    this.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2';
  }

  static async create(o: StageOptions): Promise<WearStage> {
    const r = new T.WebGPURenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', forceWebGL: !!o.forceWebGL });
    try { await r.init(); } catch (e) { r.dispose(); throw e; }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.lite ? 1.5 : 2));
    r.setClearColor(0x000000, 0);
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const s = new WearStage(r, o);
    s.build();
    try {
      s.lib = await CharacterLibrary.load(r, [...new Set([o.cast.man, o.cast.woman])], { onProgress: o.onProgress });
    } catch (e) {
      s.dispose();
      throw e;
    }
    if (s.disposed) { s.lib.dispose(); throw new Error('cancelled'); }
    for (const who of ['woman', 'man'] as const) s.people.set(who, s.makePerson(who, o.cast[who]));
    return s;
  }

  // ───────────────────────────── escena ─────────────────────────────
  private build() {
    const { scene, renderer: r, o } = this;
    o.container.appendChild(r.domElement);
    Object.assign(r.domElement.style, { width: '100%', height: '100%', display: 'block', touchAction: 'pan-y', cursor: 'grab' });
    r.domElement.dataset.testid = 'wt-canvas';
    // reflejos de estudio (caja de luz) prefiltrados
    const pm = new T.PMREMGenerator(r);
    const room = new RoomEnvironment();
    // se guarda el render target entero (no solo su textura): al salir se libera con su búfer
    this.envRT = pm.fromScene(room, 0.035);
    room.traverse((x) => { const m = x as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } });
    pm.dispose();
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = 0.5;

    // luz principal (cálida, arriba a la izquierda del personaje), relleno frío y contraluz para separar del fondo
    const key = new T.DirectionalLight(0xfff0dc, 2.3);
    key.position.set(1.7, 3.3, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(o.lite ? 1024 : 2048, o.lite ? 1024 : 2048);
    Object.assign(key.shadow.camera, { left: -1.1, right: 1.1, top: 2.2, bottom: -0.3, near: 0.5, far: 8 });
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.012;
    key.shadow.radius = 4;
    const fill = new T.DirectionalLight(0xdbe6ff, 0.55);
    fill.position.set(-2.4, 1.4, 1.8);
    const rim = new T.DirectionalLight(0xffffff, 1.7);
    rim.position.set(-1.2, 2.6, -2.8);
    const rim2 = new T.DirectionalLight(0xfff4e6, 0.9);
    rim2.position.set(1.8, 1.8, -2.2);
    const hemi = new T.HemisphereLight(0xeef3ff, 0x8a7a68, 0.35);
    scene.add(key, key.target, fill, rim, rim2, hemi);

    // suelo invisible que solo recibe la sombra, y una sombra de contacto suave bajo los pies
    const catcherGeo = new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2);
    const catcherMat = new T.ShadowNodeMaterial();
    catcherMat.opacity = 0.32;
    const catcher = new T.Mesh(catcherGeo, catcherMat);
    catcher.receiveShadow = true;
    const blobGeo = new T.CircleGeometry(0.62, 48).rotateX(-Math.PI / 2).translate(0, 0.002, 0);
    const blobMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const r0 = uv().sub(0.5).length().mul(2);
    blobMat.colorNode = vec3(0.05, 0.06, 0.1);
    blobMat.opacityNode = float(1).sub(smoothstep(float(0.15), float(1), r0)).pow(1.6).mul(0.42);
    const blob = new T.Mesh(blobGeo, blobMat);
    blob.scale.set(1, 1, 0.75);
    blob.renderOrder = -1;
    scene.add(catcher, blob);
    this.owned.push(catcherGeo, catcherMat, blobGeo, blobMat);

    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(o.container);
    const el = r.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onUp);
    // three avisa aquí tanto si se pierde el contexto WebGL como el dispositivo WebGPU
    (r as unknown as { onDeviceLost: (i: { api: string; message?: string }) => void }).onDeviceLost = this.deviceLost;
    document.addEventListener('visibilitychange', this.onVis);
    r.setAnimationLoop(this.tick);
  }

  private makePerson(who: Who, id: string): Person {
    const tpl = this.lib.template(id)!;
    const find = (root: T.Object3D, part: 'body' | 'hair') => {
      let out: T.SkinnedMesh | null = null;
      root.traverse((x) => {
        const m = x as T.SkinnedMesh;
        if (!out && m.isSkinnedMesh && /_LOD0/.test(m.name + (m.parent?.name ?? '')) && new RegExp(part).test((m.material as T.Material).name)) out = m;
      });
      return out as T.SkinnedMesh | null;
    };
    const tBody = find(tpl.scene, 'body')!;
    const index = indexBody(id, tBody, find(tpl.scene, 'hair'));
    const ch = this.lib.create(id, { lodDistance: 1e4 });
    ch.root.visible = false;
    this.scene.add(ch.root);
    const body = find(ch.model, 'body')!;
    ch.model.traverse((x) => { const m = x as T.SkinnedMesh; if (m.isSkinnedMesh) m.receiveShadow = true; });
    const m = index.marks;
    const chest = section(index, m.chestY, 0.03, false);
    const map = (body.material as T.MeshStandardMaterial).map;
    const bone = (short: string) => body.skeleton.bones.find((b) => b.name === `Bip01_${short}` || b.name === `Bip01 ${short.replace(/_/g, ' ')}`) ?? null;
    const hide = this.ownBody(body, index);
    const hairMesh = find(ch.model, 'hair');
    let hair: Person['hair'] = null;
    if (hairMesh) {
      const hg = hairMesh.geometry.clone();
      hairMesh.geometry = hg;
      this.owned.push(hg);
      const attr = hg.attributes.position as T.BufferAttribute;
      hair = { attr, orig: Float32Array.from(attr.array as Float32Array) };
    }
    return {
      who, ch, body, index,
      marks: { frontZ: chest.cz, hipY: m.hipY, neckY: m.neckY, waistY: m.waistY, toeZ: Math.max(m.leg.L[3]!.z, m.leg.R[3]!.z), heelZ: heelZ(index) },
      skin: map && index.skinUV.length ? { map, uvs: index.skinUV } : null,
      hand: bone('R_Hand'), finger: bone('R_Finger2'),
      fingers: [0, 1, 2, 3, 4].map((k) => bone(`R_Finger${k}`)).filter((b): b is T.Bone => !!b).map((b) => ({ b, rest: b.quaternion.clone() })),
      worn: new Map(),
      hide,
      hair,
    };
  }

  /**
   * Cuerpo propio de esta persona: copia de la geometría con un atributo `wearHide` (lo que tapan las prendas
   * no se dibuja: ni asoma por la tela ni se ve el traje de baño) y un material que pinta de piel lo poco del
   * traje de baño que queda a la vista (el tirante al cuello), según la máscara de ropa del ORM.
   */
  private ownBody(body: T.SkinnedMesh, index: BodyIndex): T.BufferAttribute | null {
    const src = body.material as T.MeshStandardMaterial;
    if (!src.map) return null;
    const g = body.geometry.clone();
    const hide = new T.BufferAttribute(new Float32Array(g.attributes.position!.count), 1);
    g.setAttribute('wearHide', hide);
    body.geometry = g;
    this.owned.push(g);
    const n = new T.MeshStandardNodeMaterial();
    n.name = `${src.name}#wear`;
    n.map = src.map; n.normalMap = src.normalMap; n.normalScale.copy(src.normalScale);
    n.roughnessMap = src.roughnessMap; n.metalnessMap = src.metalnessMap;
    n.roughness = src.roughness; n.metalness = src.metalness; n.side = src.side;
    const base = texture(src.map);
    if (src.metalnessMap && index.skinUV.length) {
      let skin = vec3(0, 0, 0);
      for (const [u, v] of index.skinUV) skin = skin.add(texture(src.map, vec2(u, v)).level(float(4)).rgb) as typeof skin;
      skin = skin.div(index.skinUV.length) as typeof skin;
      // máscara del traje de baño, algo ancha: el tirante del cuello no deja ni el borde
      const cloth = smoothstep(float(0.12), float(0.45), texture(src.metalnessMap).r);
      n.colorNode = mix(base.rgb, skin, cloth);
      n.metalnessNode = float(0);
      // donde había traje de baño, sin su relieve ni su brillo (si no, el tirante se seguía viendo como una raya)
      if (src.normalMap) {
        const nm = normalMap(texture(src.normalMap), vec2(src.normalScale.x, src.normalScale.y).mul(float(1).sub(cloth)));
        nm.normalMapType = src.normalMapType;
        // mapas de normales comprimidos de dos canales (KTX2 → EAC/RGTC): como hace three con `material.normalMap`
        const f = src.normalMap.format as number;
        if (f === T.RGFormat || f === T.RED_GREEN_RGTC2_Format || f === T.RG11_EAC_Format) nm.unpackNormalMode = T.NormalRGPacking;
        n.normalMap = null;
        n.normalNode = nm;
      }
      if (src.roughnessMap) n.roughnessNode = mix(texture(src.roughnessMap).g.mul(src.roughness), float(0.62), cloth);
    }
    n.maskNode = attribute('wearHide', 'float').lessThan(0.5);
    body.material = n;
    this.owned.push(n);
    return hide;
  }

  /** Oculta el cuerpo bajo las prendas que ya están puestas (no las que entran ni las que salen). */
  private syncHide(p: Person) {
    const h = p.hair;
    if (h) {
      const hp = h.attr.array as Float32Array;
      hp.set(h.orig);
      for (const w of p.worn.values()) {
        if (w.dir !== 0) continue;
        for (const s of w.squash) for (let i = 0; i < s.idx.length; i++) {
          const j = s.idx[i]! * 3;
          hp[j] = s.raw[i * 3]!; hp[j + 1] = s.raw[i * 3 + 1]!; hp[j + 2] = s.raw[i * 3 + 2]!;
        }
      }
      h.attr.needsUpdate = true;
    }
    // una bufanda puesta tapa el cuello alzado del abrigo
    let noCollar = false;
    for (const w of p.worn.values()) if (w.dir === 0 && w.meshes.some((m) => m.geometry.userData.hidesCollar)) noCollar = true;
    for (const w of p.worn.values()) for (const m of w.meshes) if (m.geometry.userData.collar) m.visible = !noCollar;
    const a = p.hide;
    if (!a) return;
    const arr = a.array as Float32Array;
    arr.fill(0);
    for (const w of p.worn.values()) {
      if (w.dir !== 0) continue;
      for (const c of w.covers) for (let i = 0; i < c.length; i++) arr[c[i]!] = 1;
    }
    a.needsUpdate = true;
  }

  // ───────────────────────────── vestir ─────────────────────────────
  /**
   * Viste a la persona con estos rasgos. Con `animate`, lo nuevo se teje y lo que sobra se desteje; sin él,
   * cambia al instante (al empezar una persona). Cambiar de persona la muestra en su sitio.
   */
  dress(who: Who, traits: Traits, o: { animate?: boolean } = {}) {
    const p = this.people.get(who);
    if (!p) return;
    if (this.current !== p) {
      if (this.current) { this.current.ch.root.visible = false; this.clearWorn(this.current); }
      this.current = p;
      p.ch.root.visible = true;
      p.ch.play('idle', { fade: 0 });
      this.yaw = this.yawRest; this.yawV = 0;
      this.snapCamera();
    }
    // la prenda se pone al instante: nada de fundidos (se veía como si la ropa se derritiera)
    const animate = false && !!o.animate;
    const want = outfit(p.index, traits);
    const keys = new Set(want.map((g) => wornKey(g)));
    for (const [k, w] of p.worn) {
      if (keys.has(k)) continue;
      if (!animate) { this.drop(p, w); continue; }
      if (w.dir !== -1) { w.t = 1 - visibleOf(w); w.dir = -1; }
    }
    for (const g of want) {
      const k = wornKey(g);
      const have = p.worn.get(k);
      if (have) { if (have.dir === -1) { have.t = visibleOf(have); have.dir = 1; } continue; }
      p.worn.set(k, this.wear(p, g, k, animate));
    }
    this.syncHide(p);
  }

  private wear(p: Person, g: Garment, key: string, animate: boolean): Worn {
    const w: Worn = { key, slot: g.slot, meshes: [], mats: [], hang: [], covers: [], squash: [], dir: animate ? 1 : 0, t: animate ? 0 : 1 };
    for (const part of g.parts) {
      const fm = makeFabric({ fabric: part.fabric, color: part.color, detail: part.detail, hang: part.hang, body: p.marks, skin: part.fabric === 'skin' ? p.skin : null });
      fm.progress.value = animate ? 0 : 1;
      let mesh: T.Mesh | T.SkinnedMesh;
      if (part.hang) {
        mesh = new T.Mesh(part.geo, fm.material);
        this.scene.add(mesh);
      } else {
        const sm = new T.SkinnedMesh(part.geo, fm.material);
        const b = p.body;
        sm.position.copy(b.position); sm.quaternion.copy(b.quaternion); sm.scale.copy(b.scale);
        b.parent!.add(sm);
        sm.bind(b.skeleton, b.bindMatrix);
        mesh = sm;
      }
      mesh.frustumCulled = false;
      mesh.castShadow = part.fabric !== 'glass' && part.fabric !== 'lens';
      mesh.receiveShadow = true;
      mesh.renderOrder = part.order ?? 0;
      w.meshes.push(mesh); w.mats.push(fm); w.hang.push(!!part.hang);
      const cover = part.geo.userData.cover as Uint32Array | undefined;
      if (cover?.length) w.covers.push(cover);
      const sq = part.geo.userData.hairSquash as Worn['squash'][number] | undefined;
      if (sq?.idx.length) w.squash.push(sq);
    }
    return w;
  }

  private drop(p: Person, w: Worn) {
    for (const m of w.meshes) m.removeFromParent();
    for (const m of w.mats) m.material.dispose();
    p.worn.delete(w.key);
  }

  private clearWorn(p: Person) { for (const w of [...p.worn.values()]) this.drop(p, w); }

  /**
   * Primer vestido: viste y compila los sombreadores antes de mostrarse (sin tirón en el primer fotograma).
   * Si la GPU rechaza algún sombreador, lanza un error y el juego sigue con la imagen de siempre.
   */
  async prepare(who: Who, traits: Traits) {
    this.dress(who, traits);
    this.frameCamera(true);
    const dev = (this.renderer.backend as unknown as { device?: { pushErrorScope(f: string): void; popErrorScope(): Promise<{ message: string } | null> } }).device;
    dev?.pushErrorScope('validation');
    await this.renderer.compileAsync(this.scene, this.camera);
    const err = dev ? await dev.popErrorScope() : null;
    if (err) throw new Error(`GPU: ${err.message}`);
  }

  /** Cuerpo de reposo de una persona (para los iconos de las tarjetas, hechos con su misma ropa). */
  bodyOf(who: Who): BodyIndex | null { return this.people.get(who)?.index ?? null; }

  /** Gesto de alegría (acierto) y sonrisa. */
  celebrate() {
    const c = this.current?.ch;
    if (!c) return;
    c.setExpression('smile', 1);
    c.gesture(Math.random() < 0.4 && c.has('clap') ? 'clap' : 'cheer', () => { c.play('idle', { fade: 0.4 }); c.setExpression('smile', 0.25); });
    this.idleT = 0;
  }

  /** Gesto pequeño al fallar. */
  shrug() {
    const c = this.current?.ch;
    if (!c) return;
    c.setExpression('surprise', 0.6);
    setTimeout(() => c.setExpression('surprise', 0), 700);
  }

  setFocus(f: Focus) {
    // la mochila se mira por detrás: el personaje se gira solo y luego vuelve a tres cuartos
    // el reloj va en la muñeca izquierda y la pulsera en la derecha: se gira para que la muñeca mire a la cámara
    const rest = f === 'back' ? Math.PI * 0.8 : f === 'watch' ? -0.62 : f === 'bracelet' ? 0.72 : 0.32;
    if (rest !== this.yawRest) { this.yawRest = rest; this.idleT = 3; }
    this.focus = f;
    this.frameCamera(false);
  }

  // ───────────────────────────── cámara ─────────────────────────────
  private frameCamera(snap: boolean) {
    const p = this.current;
    if (!p) return;
    const m = p.index.marks;
    const H = m.height;
    const fov = (this.camera.fov * Math.PI) / 180;
    const aspect = Math.max(0.35, this.camera.aspect);
    // alto visible que queremos (m) y centro
    const zones: Record<Focus, [number, number]> = {
      full: [H * 0.52, H * 1.14],
      head: [m.headTop - 0.13, 0.52], eyes: [m.eyeY, 0.42], ears: [m.earY + 0.02, 0.5],
      neck: [m.neckY - 0.03, 0.7], top: [(m.neckY + m.waistY) / 2, 1.0], outer: [(m.neckY + m.hipY) / 2 - 0.05, 1.25],
      bottoms: [m.hipY - 0.28, 1.25], feet: [0.2, 0.75], hands: [m.hipY - 0.04, 0.8], carry: [m.hipY - 0.22, 1.35],
      watch: [m.hipY - 0.02, 0.62], bracelet: [m.hipY - 0.02, 0.62],
      acc: [H * 0.52, H * 1.14], back: [(m.neckY + m.hipY) / 2, 1.05],
    };
    const [cy, h] = zones[this.focus];
    // en pantallas estrechas también hay que caber a lo ancho (brazos)
    const w = this.focus === 'full' ? 1.0 : h * 0.8;
    const dH = (h / 2) / Math.tan(fov / 2);
    const dW = (w / 2) / (Math.tan(fov / 2) * aspect);
    this.cam.gd = Math.max(dH, dW) + 0.2;
    this.cam.gy = cy + this.cam.gd * 0.06;
    this.cam.gty = cy;
    if (snap) { this.cam.d = this.cam.gd; this.cam.y = this.cam.gy; this.cam.ty = this.cam.gty; }
  }

  private snapCamera() { this.frameCamera(true); }

  private resize = () => {
    const { container } = this.o;
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frameCamera(false);
  };

  // ───────────────────────────── arrastrar para girar ─────────────────────────────
  private onDown = (e: PointerEvent) => {
    // otro dedo no roba el giro; un toque nuevo sí reemplaza a uno que el sistema cortó sin avisar
    if (this.dragging && !e.isPrimary) return;
    this.dragging = { id: e.pointerId, x: e.clientX, t: performance.now() };
    this.yawV = 0;
    this.renderer.domElement.style.cursor = 'grabbing';
  };
  private onMove = (e: PointerEvent) => {
    const d = this.dragging;
    if (!d || d.id !== e.pointerId) return;
    // el botón se soltó fuera del lienzo sin que llegara el aviso: se acabó el arrastre
    if (e.pointerType === 'mouse' && e.buttons === 0) { this.onUp(e); return; }
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 2 && !this.renderer.domElement.hasPointerCapture(e.pointerId)) {
      try { this.renderer.domElement.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    }
    const now = performance.now();
    const a = (dx / Math.max(200, this.o.container.clientWidth)) * Math.PI * 1.6;
    this.yaw += a;
    this.yawV = a / Math.max(0.008, (now - d.t) / 1000);
    d.x = e.clientX; d.t = now;
    this.idleT = 0;
  };
  private onUp = (e: PointerEvent) => {
    if (!this.dragging || this.dragging.id !== e.pointerId) return;
    this.dragging = null;
    this.renderer.domElement.style.cursor = 'grab';
  };

  // ───────────────────────────── bucle ─────────────────────────────
  private tick = () => {
    if (this.disposed || !this.visible || this.held) return;
    this.clock.update();
    const dt = this.frozen ? 0 : Math.min(0.05, this.clock.getDelta());
    const p = this.current;
    if (p) {
      // giro: inercia, y vuelta suave a tres cuartos tras un rato sin tocar
      this.idleT += dt;
      if (!this.dragging) {
        this.yaw += this.yawV * dt;
        this.yawV *= Math.exp(-dt * 4);
        if (this.idleT > 2.5) {
          const diff = ((this.yawRest - this.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
          this.yaw += diff * (1 - Math.exp(-dt * 1.6));
        }
      }
      p.ch.root.rotation.y = this.yaw;
      // de vez en cuando mira alrededor
      if ((this.nextLook -= dt) <= 0) {
        this.nextLook = 10 + Math.random() * 8;
        if (p.ch.state === 'idle' && p.ch.has('lookAround') && !this.o.reducedMotion) p.ch.gesture('lookAround');
      }
      // prendas que entran o salen
      for (const w of [...p.worn.values()]) {
        if (w.dir === 0) continue;
        w.t = Math.min(1, w.t + dt / (w.dir > 0 ? FADE_IN : FADE_OUT));
        const v = w.dir > 0 ? w.t : 1 - w.t;
        for (const m of w.mats) m.progress.value = easeInOut(v);
        if (w.t >= 1) { if (w.dir < 0) this.drop(p, w); else w.dir = 0; this.syncHide(p); }
      }
    }
    const k = 1 - Math.exp(-dt * 5);
    this.cam.d += (this.cam.gd - this.cam.d) * k;
    this.cam.y += (this.cam.gy - this.cam.y) * k;
    this.cam.ty += (this.cam.gty - this.cam.ty) * k;
    this.camera.position.set(0, this.cam.y, this.cam.d);
    this.camera.lookAt(0, this.cam.ty, 0);
    this.camera.updateMatrixWorld();
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    if (p) {
      p.ch.update(dt, this.camera, this.frustum);
      p.ch.root.visible = true;
      this.grip(p);
      p.ch.root.updateMatrixWorld(true);
      this.placeHanging(p);
    }
    this.renderer.render(this.scene, this.camera);
    this.frames++;
  };

  /**
   * Con bolso o paraguas la mano derecha se cierra en gancho sobre el asa (cada dedo de Rocketbox es un solo hueso:
   * gira entero hacia la palma; el pulgar se cierra menos). Sin nada en la mano, vuelve a su giro de reposo.
   */
  private grip(p: Person) {
    let holding = false;
    for (const w of p.worn.values()) if (w.dir >= 0 && w.hang.some(Boolean)) holding = true;
    if (!holding) {
      // solo al soltar (si no, taparía los dedos que muevan las animaciones)
      if (this.gripped.delete(p)) for (const { b, rest } of p.fingers) b.quaternion.copy(rest);
      return;
    }
    this.gripped.add(p);
    const G = (globalThis as { __wearGrip?: { ax: number[]; a: number; ta: number; tax: number[] } }).__wearGrip ?? GRIP;
    p.fingers.forEach(({ b, rest }, k) => {
      const ax = k === 0 ? G.tax : G.ax;
      gq.setFromAxisAngle(gv.set(ax[0]!, ax[1]!, ax[2]!).normalize(), k === 0 ? G.ta : G.a * (1 + 0.06 * (k - 1)));
      b.quaternion.copy(rest).multiply(gq);
    });
  }

  /** Bolso y paraguas: en la palma de la mano derecha, colgando en vertical. */
  private placeHanging(p: Person) {
    if (!p.hand) return;
    p.hand.getWorldPosition(tmp);
    let yaw = this.yaw + Math.PI / 2;
    if (p.finger) {
      p.finger.getWorldPosition(tmp2);
      if (this.gripped.has(p)) {
        // el asa pasa por dentro del puño: junto a los nudillos, hacia donde se cierran los dedos, y a lo largo
        // del eje sobre el que se cierran
        p.finger.getWorldQuaternion(gq);
        tmp.copy(tmp2).addScaledVector(gv.set(1, 0, 0).applyQuaternion(gq), GRIP.reach);
        gv.set(0, 0, 1).applyQuaternion(gq);
        if (Math.hypot(gv.x, gv.z) > 0.3) yaw = Math.atan2(gv.x, gv.z);
      } else tmp.lerp(tmp2, 0.55);
    }
    for (const w of p.worn.values()) w.meshes.forEach((m, i) => {
      if (!w.hang[i]) return;
      m.position.copy(tmp);
      m.quaternion.setFromAxisAngle(UP, yaw);
    });
  }

  private onVis = () => {
    this.visible = document.visibilityState !== 'hidden';
    if (this.visible) this.clock.reset?.();
  };
  private deviceLost = (info: { api: string; message?: string }) => {
    if (this.disposed || this.lost) return;
    this.lost = true;
    console.warn(`[wear] ${info.api} perdido: ${info.message ?? ''}`);
    this.renderer.setAnimationLoop(null);
    this.onLost?.();
  };

  // ───────────────────────────── pruebas (scripts/test-wear-them.mjs) ─────────────────────────────
  private frozen = false;
  private probeCanvas: HTMLCanvasElement | null = null;

  /** Pruebas: congela la animación, el giro y la cámara (capturas comparables). */
  freeze(on: boolean, o: { yaw?: number; focus?: Focus } = {}) {
    this.frozen = on;
    if (o.yaw !== undefined) { this.yaw = o.yaw; this.yawV = 0; this.idleT = 0; }
    if (o.focus) { this.focus = o.focus; this.frameCamera(true); }
  }

  /** Pruebas: espera a que estén compilados los sombreadores de lo que hay en escena (capturas sin piezas a medias). */
  async settle() {
    await this.renderer.compileAsync(this.scene, this.camera);
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  }

  /**
   * Pruebas: cuántos píxeles de la imagen aporta una ranura (se dibuja con y sin ella, en el mismo fotograma)
   * y su caja en el mundo. 0 píxeles = la prenda no se ve (dentro del cuerpo o tapada).
   */
  async probeSlot(slot: string): Promise<{ px: number; total: number; size: number[]; center: number[] } | null> {
    const p = this.current;
    if (!p) return null;
    // los sombreadores se compilan en paralelo: hasta que no están listos, la pieza no se dibuja
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.current !== p || this.disposed) return null;
    const ws = [...p.worn.values()].filter((w) => w.slot === slot);
    if (!ws.length) return null;
    const el = this.renderer.domElement;
    const W = 360, H = Math.max(1, Math.round((el.height / Math.max(1, el.width)) * W));
    const c = (this.probeCanvas ??= document.createElement('canvas'));
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    p.ch.root.updateMatrixWorld(true);
    this.placeHanging(p);
    const grab = () => {
      this.renderer.render(this.scene, this.camera);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(el, 0, 0, W, H);
      return ctx.getImageData(0, 0, W, H).data;
    };
    const a = grab();
    for (const w of ws) for (const m of w.meshes) m.visible = false;
    const b = grab();
    for (const w of ws) for (const m of w.meshes) m.visible = true;
    this.syncHide(p);
    let px = 0, total = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3]! > 20) total++;
      if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) + Math.abs(a[i + 3]! - b[i + 3]!) > 24) px++;
    }
    const box = new T.Box3();
    for (const w of ws) for (const m of w.meshes) {
      const sm = m as T.SkinnedMesh;
      if (sm.isSkinnedMesh) { sm.computeBoundingBox(); box.union(sm.boundingBox!.clone().applyMatrix4(sm.matrixWorld)); }
      else box.expandByObject(m, true);
    }
    const s = box.getSize(new T.Vector3()), ce = box.getCenter(new T.Vector3());
    return { px, total, size: s.toArray().map((x) => +x.toFixed(3)), center: ce.toArray().map((x) => +x.toFixed(3)) };
  }

  private depthMat: T.MeshBasicNodeMaterial | null = null;

  /**
   * Pruebas: píxeles donde una capa de dentro atraviesa a otra de fuera. Cuenta los píxeles en los que la capa de
   * dentro (`inner`: una ranura o 'body' para la piel) se ve en la imagen y, en ese mismo píxel, la capa de fuera
   * está justo detrás (a menos de `gap` m): la de dentro ha salido por encima de la tela. Las aberturas (escote,
   * puños) no cuentan: ahí lo que hay detrás de lo de dentro es el forro, lejos.
   */
  async probeLeak(inner: string, outers: string[], gap = 0.02): Promise<{ px: number; visible: number; box: number[] | null } | null> {
    const p = this.current;
    if (!p) return null;
    await this.renderer.compileAsync(this.scene, this.camera);
    if (this.current !== p || this.disposed) return null;
    const isInner = (o: T.Object3D) => (inner === 'body' ? o === p.body : [...p.worn.values()].some((w) => w.slot === inner && w.meshes.includes(o as T.Mesh)));
    const outerMeshes = [...p.worn.values()].filter((w) => outers.includes(w.slot)).flatMap((w) => w.meshes);
    const innerMeshes: T.Object3D[] = [];
    p.ch.root.traverse((o) => { if ((o as T.Mesh).isMesh && isInner(o)) innerMeshes.push(o); });
    if (!outerMeshes.length || !innerMeshes.length) return null;
    const el = this.renderer.domElement;
    const W = 360, H = Math.max(1, Math.round((el.height / Math.max(1, el.width)) * W));
    const c = (this.probeCanvas ??= document.createElement('canvas'));
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    p.ch.root.updateMatrixWorld(true);
    this.placeHanging(p);
    const grab = () => { this.renderer.render(this.scene, this.camera); ctx.clearRect(0, 0, W, H); ctx.drawImage(el, 0, 0, W, H); return ctx.getImageData(0, 0, W, H).data; };
    // visibilidad de la capa de dentro: con y sin ella
    const a = grab();
    for (const m of innerMeshes) m.visible = false;
    const b = grab();
    for (const m of innerMeshes) m.visible = true;
    // profundidad (vista, metros) de cada capa por separado, codificada en color sin tono ni gamma
    const dm = (this.depthMat ??= (() => {
      const m = new T.MeshBasicNodeMaterial();
      const d = positionView.z.negate().mul(50);
      m.colorNode = vec3(floor(d).div(255), fract(d), 1);
      m.toneMapped = false;
      m.side = T.DoubleSide;
      return m;
    })());
    const vis = new Map<T.Object3D, boolean>();
    this.scene.traverse((o) => vis.set(o, o.visible));
    const only = (keep: T.Object3D[]) => {
      const ks = new Set(keep);
      this.scene.traverse((o) => { if ((o as T.Mesh).isMesh || (o as T.Points).isPoints || (o as T.Sprite).isSprite) o.visible = ks.has(o); });
    };
    const bg = this.scene.background, tm = this.renderer.toneMapping, cs = this.renderer.outputColorSpace;
    this.scene.background = null; this.scene.overrideMaterial = dm;
    this.renderer.toneMapping = T.NoToneMapping; this.renderer.outputColorSpace = T.LinearSRGBColorSpace;
    let dIn: Uint8ClampedArray, dOut: Uint8ClampedArray;
    try {
      only(innerMeshes); dIn = grab();
      only(outerMeshes); dOut = grab();
    } finally {
      this.scene.overrideMaterial = null; this.scene.background = bg;
      this.renderer.toneMapping = tm; this.renderer.outputColorSpace = cs;
      for (const [o, v] of vis) o.visible = v;
      this.syncHide(p);
    }
    const depth = (d: Uint8ClampedArray, i: number) => (d[i + 3]! > 250 ? (d[i]! + d[i + 1]! / 255) / 50 : NaN);
    // la piel de las manos no va debajo de nada (cuelgan por delante del abrigo): fuera de la cuenta
    const zones: [number, number, number][] = [];
    if (inner === 'body') {
      const sk = p.body.skeleton;
      for (const n of ['L_Hand', 'R_Hand', 'L_Finger2', 'R_Finger2']) {
        const bn = sk.bones.find((x) => x.name === `Bip01_${n}`);
        if (!bn) continue;
        const w = bn.getWorldPosition(new T.Vector3()), e = w.clone().add(new T.Vector3(0.075, 0, 0));
        w.project(this.camera); e.project(this.camera);
        zones.push([(w.x * 0.5 + 0.5) * W, (0.5 - w.y * 0.5) * H, Math.abs(e.x - w.x) * 0.5 * W]);
      }
    }
    const leak = new Uint8Array(W * H);
    let visible = 0;
    for (let k = 0; k < W * H; k++) {
      const i = k * 4;
      const x = k % W, y = (k - x) / W;
      if (zones.some(([zx, zy, r]) => (x - zx) ** 2 + (y - zy) ** 2 < r * r)) continue;
      if (Math.abs(a[i]! - b[i]!) + Math.abs(a[i + 1]! - b[i + 1]!) + Math.abs(a[i + 2]! - b[i + 2]!) <= 24) continue;
      visible++;
      const di = depth(dIn, i), dO = depth(dOut, i);
      if (dO - di > -0.002 && dO - di < gap) leak[k] = 1;
    }
    let px = 0;
    const box = [W, H, 0, 0];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const k = y * W + x;
      // erosión: las líneas de 1–2 px (bordes de bocas y costuras, donde el forro queda cerca) no cuentan
      if (leak[k] && leak[k - 1]! + leak[k + 1]! + leak[k - W]! + leak[k + W]! >= 4) {
        px++;
        box[0] = Math.min(box[0]!, x); box[1] = Math.min(box[1]!, y); box[2] = Math.max(box[2]!, x); box[3] = Math.max(box[3]!, y);
      }
    }
    // caja de lo atravesado en fracciones de la imagen (para localizarlo)
    return { px, visible, box: px ? [box[0]! / W, box[1]! / H, box[2]! / W, box[3]! / H].map((v) => +v.toFixed(2)) : null };
  }

  stats() {
    const p = this.current;
    let parts = 0, tris = 0;
    if (p) for (const w of p.worn.values()) for (const m of w.meshes) { parts++; const g = m.geometry; tris += (g.index ? g.index.count : g.attributes.position!.count) / 3; }
    return { backend: this.backend, who: p?.who ?? null, id: p?.ch.id ?? null, garments: p ? [...p.worn.values()].map((w) => w.key) : [], parts, tris: Math.round(tris), frames: this.frames, focus: this.focus };
  }

  /**
   * Libera todo una sola vez. Cada paso va protegido: si uno falla (p. ej. el contexto ya se perdió), el resto se
   * libera igual y la salida del juego nunca lanza (antes un fallo aquí tumbaba la página con "Something went wrong").
   */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const step = (what: string, f: () => void) => { try { f(); } catch (e) { console.warn(`[wear] dispose: ${what}`, e); } };
    const el = this.renderer.domElement;
    step('bucle', () => this.renderer.setAnimationLoop(null));
    step('eventos', () => {
      this.ro?.disconnect();
      this.ro = null;
      document.removeEventListener('visibilitychange', this.onVis);
      el.removeEventListener('pointerdown', this.onDown);
      el.removeEventListener('pointermove', this.onMove);
      el.removeEventListener('pointerup', this.onUp);
      el.removeEventListener('pointercancel', this.onUp);
    });
    this.onLost = null;
    for (const p of this.people.values()) {
      step('ropa', () => this.clearWorn(p));
      step('geometrías de ropa', () => disposeBody(p.index));
    }
    this.people.clear();
    this.current = null;
    step('personajes', () => this.lib?.dispose());
    for (const x of new Set(this.owned)) step('recursos', () => x.dispose());
    this.owned.length = 0;
    step('luces', () => this.scene.traverse((o) => { const l = o as T.DirectionalLight; if (l.isLight) l.dispose(); }));
    this.scene.environment = null;
    step('entorno', () => this.envRT?.dispose());
    this.envRT = null;
    this.probeCanvas = null;
    // Renderer.dispose() es asíncrono en three r18x: su promesa también se vigila (sin rechazos sin atender)
    step('renderer', () => { void Promise.resolve(this.renderer.dispose() as unknown).catch((e) => console.warn('[wear] dispose: renderer', e)); });
    el.remove();
    const w = window as unknown as { __wearStage?: WearStage };
    if (w.__wearStage === this) delete w.__wearStage;
  }
}

/** z del talón (lo más atrás del pie en reposo). */
function heelZ(b: BodyIndex) {
  let z = Infinity;
  for (let i = 0; i < b.n; i++) if (b.legS[i]! >= 1.96 && b.pos[i * 3 + 1]! < 0.05) z = Math.min(z, b.pos[i * 3 + 2]!);
  return Number.isFinite(z) ? z : -0.1;
}
const wornKey = (g: Garment) => `${g.key}|${g.color}`;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
/** Fracción tejida de una prenda (0–1) según si entra, sale o está quieta. */
const visibleOf = (w: Worn) => (w.dir > 0 ? w.t : w.dir < 0 ? 1 - w.t : 1);
