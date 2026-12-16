/**
 * Find Them! · personajes realistas (prueba de concepto). Escena 3D en tiempo real: una plaza con 4 personajes
 * Microsoft Rocketbox animados (policía que camina alrededor de la fuente, doctora que habla, mujer que saluda,
 * hombre que se sienta en la banca). Se carga perezosamente (import()) al entrar al juego.
 *
 * Renderer: WebGPURenderer (three/webgpu) con caída automática a WebGL2. Calidad "lite" (móviles modestos o
 * calidad adaptativa): modelos LOD1 con texturas a 512, sin sombras dinámicas (sombra de contacto) y menos píxeles.
 */
import * as T from 'three/webgpu';
import { color, float, mix, positionLocal, smoothstep, uniform, vec3 } from 'three/tsl';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CharacterLibrary, cacheStats, type Character, type RocketboxId } from '@/lib/characters';

export type Who = RocketboxId;
export const WHO: readonly Who[] = ['police-male-01', 'medical-female-01', 'female-adult-01', 'male-adult-01'];

export interface PlazaOptions {
  lite: boolean;
  reducedMotion: boolean;
  forceWebGL?: boolean;
  /** false: no bajar la calidad aunque vaya lento (pruebas). */
  adaptive?: boolean;
  onProgress?: (f: number) => void;
}

export interface PlazaStats {
  backend: 'WebGPU' | 'WebGL2';
  lite: boolean;
  adaptiveLite: boolean;
  fps: number;
  drawCalls: number;
  triangles: number;
  /** Mallas de personajes visibles × pasadas (color + sombra). */
  charDrawCalls: number;
  charTriangles: number;
  lods: Record<string, number>;
  onScreen: Record<string, boolean>;
  memory: { geometries: number; textures: number; texturesSize: number };
  states: Record<string, string>;
}

const FOUNTAIN = new T.Vector3(0, 0, -4.2);
const PATH = { rx: 6.2, rz: 3.4 };
const BENCH = { pos: new T.Vector3(-3.6, 0, -0.9), rotY: 0.35 };

let created = 0, disposed = 0;
export const engineCounts = () => ({ created, disposed });
export { cacheStats };

export class PlazaScene {
  readonly renderer: T.WebGPURenderer;
  readonly backend: 'WebGPU' | 'WebGL2';
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(40, 1, 0.1, 200);
  private lib: CharacterLibrary | null = null;
  readonly chars = new Map<Who, Character>();
  private env: T.Texture | null = null;
  private owned: { geo: T.BufferGeometry[]; mat: T.Material[]; tex: T.Texture[] } = { geo: [], mat: [], tex: [] };
  private sun = new T.DirectionalLight(0xfff1dc, 2.2);
  private hemi = new T.HemisphereLight(0xd8ecff, 0x5d5040, 1.0);
  private ring!: T.Mesh;
  private ringPulse = uniform(0);
  private blobs: T.InstancedMesh | null = null;
  private frustum = new T.Frustum();
  private projView = new T.Matrix4();
  private clock = new T.Timer();
  private ro: ResizeObserver | null = null;
  private host: HTMLElement | null = null;
  private time = 0;
  private walkT = 0;
  private policeBusy = false;
  private timers = new Map<Who, number>();
  private highlight: { who: Who; until: number } | null = null;
  private frames = 0; private acc = 0; private fpsNow = 60;
  private slowWindows = 0;
  private adaptiveLite = false;
  private disposedFlag = false;
  private camBase = new T.Vector3();
  private camLook = new T.Vector3(0, 1.0, -2.2);
  lost = false;

  private constructor(r: T.WebGPURenderer, readonly opts: PlazaOptions) {
    this.renderer = r;
    created++;
    this.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL2';
    r.toneMapping = T.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = !opts.lite;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.domElement.addEventListener('webglcontextlost', this.onLost, false);
  }

  static async create(o: PlazaOptions): Promise<PlazaScene> {
    const r = new T.WebGPURenderer({ antialias: !o.lite, alpha: false, powerPreference: 'high-performance', forceWebGL: !!o.forceWebGL });
    try {
      await r.init();
    } catch (e) {
      r.dispose();
      throw e;
    }
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.lite ? 1.25 : 2));
    const s = new PlazaScene(r, o);
    s.buildWorld();
    try {
      s.lib = await CharacterLibrary.load(r, [...WHO], { lite: o.lite, onProgress: o.onProgress });
    } catch (e) {
      s.dispose();
      throw e;
    }
    if (s.disposedFlag) { s.lib.dispose(); throw new Error('cancelled'); }
    s.placeCharacters();
    return s;
  }

  // ───────────────────────────── mundo ─────────────────────────────
  private keep<G extends T.BufferGeometry>(g: G): G { this.owned.geo.push(g); return g; }
  private keepM<M extends T.Material>(m: M): M { this.owned.mat.push(m); return m; }

  private buildWorld() {
    const { scene, renderer } = this;
    scene.fog = new T.Fog(0xcfe0ee, 28, 70);
    // cielo: degradado en nodos TSL (sin textura)
    const skyMat = this.keepM(new T.MeshBasicNodeMaterial({ side: T.BackSide, depthWrite: false, fog: false }));
    const h = positionLocal.normalize().y;
    skyMat.colorNode = mix(color(0xe9f1f6), mix(color(0xa9cdea), color(0x5b9bd6), smoothstep(0.15, 0.9, h)), smoothstep(-0.02, 0.2, h));
    const sky = new T.Mesh(this.keep(new T.SphereGeometry(90, 32, 16)), skyMat);
    sky.renderOrder = -1;
    scene.add(sky);
    // entorno para los reflejos PBR (se prefiltra una vez)
    const pm = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    this.env = pm.fromScene(room, 0.04).texture;
    scene.environment = this.env;
    scene.environmentIntensity = 0.55;
    pm.dispose();
    room.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as T.Material).dispose(); } });

    scene.add(this.hemi);
    this.sun.position.set(7, 13, 8);
    this.sun.target.position.set(0, 0, -2);
    scene.add(this.sun, this.sun.target);
    if (!this.opts.lite) {
      this.sun.castShadow = true;
      const sz = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
      this.sun.shadow.mapSize.set(sz, sz);
      const c = this.sun.shadow.camera;
      c.left = -11; c.right = 11; c.top = 11; c.bottom = -11; c.near = 2; c.far = 40;
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.025;
      this.sun.shadow.radius = 3;
    }

    // suelo: césped + plaza de adoquines (texturas de canvas con mipmaps y anisotropía)
    const aniso = Math.min(8, renderer.getMaxAnisotropy?.() ?? 4);
    const grassTex = this.canvasTex(256, (g, n) => {
      g.fillStyle = '#6c8a46'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < 2600; i++) {
        const v = 70 + Math.random() * 60;
        g.fillStyle = `rgba(${v * 0.62 | 0},${v | 0},${v * 0.42 | 0},0.35)`;
        g.fillRect(Math.random() * n, Math.random() * n, 1.5, 3);
      }
    }, 14, aniso, true);
    const grass = new T.Mesh(this.keep(new T.CircleGeometry(60, 48)), this.keepM(new T.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })));
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    scene.add(grass);
    const paveTex = this.canvasTex(512, (g, n) => {
      g.fillStyle = '#8d8478'; g.fillRect(0, 0, n, n);
      const rows = 8, cols = 6, bh = n / rows, bw = n / cols;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols + 1; c++) {
        const x = c * bw - (r % 2) * bw / 2, y = r * bh;
        const t = 0.82 + Math.random() * 0.22, warm = Math.random() * 14;
        g.fillStyle = `rgb(${(196 + warm) * t | 0},${(184 + warm * 0.6) * t | 0},${168 * t | 0})`;
        g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.05)';
        for (let k = 0; k < 18; k++) g.fillRect(x + 6 + Math.random() * (bw - 12), y + 6 + Math.random() * (bh - 12), 2, 2);
      }
    }, 7, aniso, true);
    const plaza = new T.Mesh(this.keep(new T.CircleGeometry(11.5, 64)), this.keepM(new T.MeshStandardMaterial({ map: paveTex, roughness: 0.82 })));
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.005;
    plaza.receiveShadow = true;
    scene.add(plaza);

    // fuente
    const stone = this.keepM(new T.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.7 }));
    const rimGeo = this.keep(mergeGeometries([
      new T.CylinderGeometry(1.9, 2.0, 0.55, 48, 1, true).translate(0, 0.275, 0),
      new T.TorusGeometry(1.92, 0.12, 10, 48).rotateX(Math.PI / 2).translate(0, 0.56, 0),
      new T.CylinderGeometry(0.22, 0.32, 1.5, 16).translate(0, 0.75, 0),
      new T.CylinderGeometry(0.75, 0.6, 0.18, 32).translate(0, 1.5, 0),
    ].map((g) => g.toNonIndexed())));
    const rim = new T.Mesh(rimGeo, stone);
    rim.position.copy(FOUNTAIN);
    rim.castShadow = !this.opts.lite;
    rim.receiveShadow = true;
    const water = new T.Mesh(this.keep(new T.CircleGeometry(1.85, 48)), this.keepM(new T.MeshStandardMaterial({ color: 0x3f7fa8, roughness: 0.08, metalness: 0.1 })));
    water.rotation.x = -Math.PI / 2;
    water.position.copy(FOUNTAIN).setY(0.42);
    scene.add(rim, water);

    // banca (madera + hierro)
    const wood = this.keepM(new T.MeshStandardMaterial({ color: 0x9a6a3f, roughness: 0.6 }));
    const iron = this.keepM(new T.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.45, metalness: 0.8 }));
    const slats: T.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) slats.push(new T.BoxGeometry(1.8, 0.04, 0.11).translate(0, 0.48, -0.2 + i * 0.13));
    for (let i = 0; i < 3; i++) slats.push(new T.BoxGeometry(1.8, 0.11, 0.035).rotateX(-0.22).translate(0, 0.655 + i * 0.14, -0.3 - i * 0.03));
    const legs: T.BufferGeometry[] = [];
    for (const x of [-0.8, 0.8]) {
      legs.push(new T.BoxGeometry(0.05, 0.48, 0.05).translate(x, 0.24, 0.15));
      legs.push(new T.BoxGeometry(0.05, 0.95, 0.05).rotateX(-0.12).translate(x, 0.47, -0.28));
      legs.push(new T.BoxGeometry(0.05, 0.04, 0.55).translate(x, 0.455, -0.05));
    }
    const bench = new T.Group();
    const b1 = new T.Mesh(this.keep(mergeGeometries(slats)), wood);
    const b2 = new T.Mesh(this.keep(mergeGeometries(legs)), iron);
    for (const m of [b1, b2]) { m.castShadow = !this.opts.lite; m.receiveShadow = true; bench.add(m); }
    bench.position.copy(BENCH.pos);
    bench.rotation.y = BENCH.rotY;
    scene.add(bench);
    slats.forEach((g) => g.dispose()); legs.forEach((g) => g.dispose());

    // árboles y farolas (instancias: 2 draw calls cada grupo)
    const trees = [[-8.5, -6], [8.8, -5.5], [-10, 1.5], [10.5, 2], [-5.5, -10.5], [5.8, -10.8], [0.5, -13]];
    const trunk = new T.InstancedMesh(this.keep(new T.CylinderGeometry(0.16, 0.24, 2.4, 10).translate(0, 1.2, 0)), this.keepM(new T.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.9 })), trees.length);
    const crown = new T.InstancedMesh(this.keep(new T.IcosahedronGeometry(1.5, 2)), this.keepM(new T.MeshStandardMaterial({ color: 0x4f7d39, roughness: 0.85, flatShading: true })), trees.length);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    trees.forEach(([x, z], i) => {
      const s = 0.85 + ((i * 37) % 10) / 25;
      trunk.setMatrixAt(i, m4.compose(new T.Vector3(x, 0, z), q, sc.set(s, s, s)));
      crown.setMatrixAt(i, m4.compose(new T.Vector3(x, 2.4 * s + 1.1 * s, z), q.setFromEuler(new T.Euler(0, i, 0)), sc.set(s * 1.1, s, s * 1.1)));
      q.identity();
    });
    for (const m of [trunk, crown]) { m.castShadow = !this.opts.lite; m.receiveShadow = true; scene.add(m); }
    const lamps = [[-6.8, 3.2], [6.8, 3.2], [-6.2, -9], [6.2, -9]];
    const pole = new T.InstancedMesh(this.keep(new T.CylinderGeometry(0.05, 0.08, 3.4, 8).translate(0, 1.7, 0)), iron, lamps.length);
    const bulb = new T.InstancedMesh(this.keep(new T.SphereGeometry(0.2, 12, 8).translate(0, 3.5, 0)), this.keepM(new T.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe9b0, emissiveIntensity: 0.6 })), lamps.length);
    lamps.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); pole.setMatrixAt(i, m4); bulb.setMatrixAt(i, m4); });
    scene.add(pole, bulb);

    // anillo para marcar a quien encontraste
    const ringMat = this.keepM(new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));
    ringMat.colorNode = vec3(1.0, 0.82, 0.25);
    ringMat.opacityNode = float(0.35).add(this.ringPulse.mul(0.55));
    this.ring = new T.Mesh(this.keep(new T.RingGeometry(0.5, 0.66, 48).rotateX(-Math.PI / 2)), ringMat);
    this.ring.position.y = 0.02;
    this.ring.visible = false;
    scene.add(this.ring);

    // sombra de contacto (solo en "lite", donde no hay sombras dinámicas): 1 draw call para todos
    if (this.opts.lite) {
      const blobTex = this.canvasTex(64, (g, n) => {
        const grd = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2);
        grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.fillRect(0, 0, n, n);
      }, 1, 1, false);
      this.blobs = new T.InstancedMesh(this.keep(new T.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2)),
        this.keepM(new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })), WHO.length);
      this.blobs.position.y = 0.012;
      scene.add(this.blobs);
    }
  }

  private canvasTex(n: number, draw: (g: CanvasRenderingContext2D, n: number) => void, repeat: number, aniso: number, srgb: boolean): T.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    draw(c.getContext('2d')!, n);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    this.owned.tex.push(t);
    return t;
  }

  // ───────────────────────────── personajes ─────────────────────────────
  private placeCharacters() {
    const lib = this.lib!;
    const rm = this.opts.reducedMotion;
    for (const id of WHO) {
      const c = lib.create(id);
      this.chars.set(id, c);
      this.scene.add(c.root);
    }
    const woman = this.chars.get('female-adult-01')!;
    woman.root.position.set(2.7, 0, 0.6);
    woman.root.rotation.y = -0.55;
    this.timers.set('female-adult-01', rm ? 9 : 1.5);

    const doctor = this.chars.get('medical-female-01')!;
    doctor.root.position.set(4.3, 0, -1.6);
    doctor.root.rotation.y = -1.25;
    doctor.play('talk', { fade: 0 });
    this.timers.set('medical-female-01', 7);

    const man = this.chars.get('male-adult-01')!;
    man.root.rotation.y = BENCH.rotY;
    const seat = BENCH.pos.clone().add(new T.Vector3(0, 0, 0.05).applyAxisAngle(new T.Vector3(0, 1, 0), BENCH.rotY));
    if (rm) {
      man.root.position.copy(seat);
      man.play('sit', { fade: 0 });
    } else {
      // empieza de pie delante de la banca y se sienta (sitDown lleva la cadera hacia atrás hasta el asiento)
      const clip = man.template.clips.get('sitDown');
      const v = clip?.tracks.find((t) => t.name === 'Bip01.position')?.values;
      const back = v ? -(v[v.length - 1] - v[2]) : 0.45;
      man.root.position.copy(seat).add(new T.Vector3(0, 0, back).applyAxisAngle(new T.Vector3(0, 1, 0), BENCH.rotY));
      man.play('idle', { fade: 0 });
      this.timers.set('male-adult-01', 1.2);
    }

    const police = this.chars.get('police-male-01')!;
    this.walkT = 0.6;
    this.placeOnPath(police, this.walkT);
    if (rm) police.play('idle', { fade: 0 }); else police.play('walk', { fade: 0 });
    this.timers.set('police-male-01', 12);
    this.layoutCamera();
  }

  private placeOnPath(c: Character, t: number) {
    const x = FOUNTAIN.x + Math.cos(t) * PATH.rx, z = FOUNTAIN.z + Math.sin(t) * PATH.rz;
    const dx = -Math.sin(t) * PATH.rx, dz = Math.cos(t) * PATH.rz; // tangente (sentido de t creciente)
    c.root.position.set(x, 0, z);
    c.root.rotation.y = Math.atan2(dx, dz);
  }

  /** Comportamiento de cada personaje (gestos y paseo). */
  private behave(dt: number) {
    const rm = this.opts.reducedMotion;
    const police = this.chars.get('police-male-01')!;
    if (!rm && !this.policeBusy && police.state === 'walk') {
      // avanza exactamente a la velocidad del clip: los pies no patinan
      const v = police.speedOf('walk');
      const t = this.walkT;
      const dl = Math.hypot(Math.sin(t) * PATH.rx, Math.cos(t) * PATH.rz);
      this.walkT += (v * dt) / dl;
      this.placeOnPath(police, this.walkT);
    }
    for (const [who, left] of this.timers) {
      const next = left - dt;
      if (next > 0) { this.timers.set(who, next); continue; }
      const c = this.chars.get(who)!;
      switch (who) {
        case 'female-adult-01':
          c.gesture(Math.random() < (rm ? 0 : 0.7) ? 'wave' : 'lookAround');
          this.timers.set(who, rm ? 14 : 7 + Math.random() * 3);
          break;
        case 'medical-female-01':
          if (!rm) c.gesture('point', () => c.play('talk'));
          this.timers.set(who, 12 + Math.random() * 5);
          break;
        case 'male-adult-01':
          if (c.state !== 'sit' && c.state !== 'sitDown') c.sitDown();
          this.timers.delete(who);
          break;
        case 'police-male-01':
          if (!rm && !this.policeBusy) {
            this.policeBusy = true;
            c.play('lookAround', { once: true, onEnd: () => { this.policeBusy = false; c.play('walk'); } });
          }
          this.timers.set(who, 14 + Math.random() * 6);
          break;
      }
    }
  }

  /** Celebra un acierto: sonrisa y gesto, y un anillo bajo el personaje. */
  celebrate(who: Who) {
    const c = this.chars.get(who);
    if (!c) return;
    c.setExpression('smile', 1);
    c.setExpression('surprise', 0);
    window.setTimeout(() => c.setExpression('smile', 0), 2600);
    this.highlight = { who, until: this.time + 2.6 };
    if (this.opts.reducedMotion) return;
    if (who === 'male-adult-01') return; // sentado: solo sonríe
    if (who === 'police-male-01') {
      this.policeBusy = true;
      c.play('cheer', { once: true, onEnd: () => { this.policeBusy = false; c.play('walk'); } });
      return;
    }
    if (who === 'medical-female-01') { c.gesture('cheer', () => c.play('talk')); return; }
    c.gesture('cheer');
  }

  /** Error: el personaje tocado se sorprende. */
  surprise(who: Who) {
    const c = this.chars.get(who);
    if (!c) return;
    c.setExpression('surprise', 0.9);
    window.setTimeout(() => c.setExpression('surprise', 0), 1200);
  }

  /** ¿A quién tocaste? Rayo contra una cápsula vertical por personaje (barato, sin recorrer la malla animada). */
  pick(clientX: number, clientY: number): Who | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let best: Who | null = null, bestT = Infinity;
    const a = new T.Vector3(), b = new T.Vector3(), pr = new T.Vector3(), ps = new T.Vector3();
    for (const [who, c] of this.chars) {
      if (!c.onScreen) continue;
      const sitting = c.state === 'sit' || c.state === 'sitDown';
      c.root.getWorldPosition(a);
      b.copy(a);
      a.y += sitting ? 0.35 : 0.15;
      b.y += sitting ? 1.3 : 1.72;
      const d2 = ray.ray.distanceSqToSegment(a, b, pr, ps);
      const r = sitting ? 0.5 : 0.42;
      if (d2 < r * r) {
        const t = pr.distanceTo(ray.ray.origin);
        if (t < bestT) { bestT = t; best = who; }
      }
    }
    return best;
  }

  /** Posición en pantalla (px, relativa al canvas) de la cabeza de un personaje: para pruebas y ayudas. */
  screenPoint(who: Who): { x: number; y: number } | null {
    const c = this.chars.get(who);
    if (!c) return null;
    const p = c.root.getWorldPosition(new T.Vector3());
    const sitting = c.state === 'sit' || c.state === 'sitDown';
    p.y += sitting ? 0.9 : 1.2;
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((p.x + 1) / 2) * rect.width, y: rect.top + ((1 - p.y) / 2) * rect.height };
  }

  // ───────────────────────────── ciclo de vida ─────────────────────────────
  attach(host: HTMLElement) {
    this.host = host;
    const el = this.renderer.domElement;
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.display = 'block';
    el.style.touchAction = 'manipulation';
    host.appendChild(el);
    this.ro = new ResizeObserver(() => this.layoutCamera());
    this.ro.observe(host);
    this.layoutCamera();
    this.clock.connect(document);
    this.renderer.setAnimationLoop(this.tick);
  }

  private layoutCamera() {
    const host = this.host;
    const w = host?.clientWidth || 800, h = host?.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;
    const portrait = aspect < 0.9;
    this.camera.fov = portrait ? 56 : 40;
    this.camBase.set(portrait ? 0.2 : 0, portrait ? 6.2 : 4.4, portrait ? 13.8 : 11.2);
    this.camLook.set(portrait ? 0.2 : 0, portrait ? 0.7 : 1.0, -2.2);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camLook);
    this.camera.updateProjectionMatrix();
  }

  private tick = () => {
    if (this.disposedFlag) return;
    this.clock.update();
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    if (!this.opts.reducedMotion) {
      // vaivén lento de la cámara (sin movimiento con "reducir movimiento")
      this.camera.position.set(this.camBase.x + Math.sin(this.time * 0.12) * 0.6, this.camBase.y + Math.sin(this.time * 0.17) * 0.12, this.camBase.z);
      this.camera.lookAt(this.camLook);
    }
    this.camera.updateMatrixWorld();
    this.projView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView, this.camera.coordinateSystem);
    this.behave(dt);
    let i = 0;
    const m4 = new T.Matrix4();
    for (const c of this.chars.values()) {
      c.update(dt, this.camera, this.frustum);
      if (this.blobs) { m4.makeTranslation(c.root.position.x, 0, c.root.position.z); this.blobs.setMatrixAt(i++, m4); }
    }
    if (this.blobs) this.blobs.instanceMatrix.needsUpdate = true;
    if (this.highlight && this.time < this.highlight.until) {
      const c = this.chars.get(this.highlight.who)!;
      this.ring.visible = true;
      this.ring.position.set(c.root.position.x, 0.02, c.root.position.z);
      this.ringPulse.value = 0.5 + 0.5 * Math.sin(this.time * 7);
    } else { this.ring.visible = false; this.highlight = null; }
    this.renderer.render(this.scene, this.camera);
    this.measure(dt);
  };

  private measure(dt: number) {
    this.frames++; this.acc += dt;
    if (this.acc < 2) return;
    this.fpsNow = this.frames / this.acc;
    // calidad adaptativa: dos ventanas seguidas por debajo de ~28 fps → modelos LOD1 y menos píxeles
    if (this.opts.adaptive !== false && !this.opts.lite && !this.adaptiveLite) {
      this.slowWindows = this.fpsNow < 28 ? this.slowWindows + 1 : 0;
      if (this.slowWindows >= 2) {
        this.adaptiveLite = true;
        for (const c of this.chars.values()) c.setForceLod1(true);
        this.renderer.setPixelRatio(1);
        this.layoutCamera();
      }
    }
    this.frames = 0; this.acc = 0;
  }

  stats(): PlazaStats {
    const info = this.renderer.info;
    const passes = this.renderer.shadowMap.enabled && this.sun.castShadow ? 2 : 1;
    let calls = 0, tris = 0;
    const lods: Record<string, number> = {}, onScreen: Record<string, boolean> = {}, states: Record<string, string> = {};
    for (const [who, c] of this.chars) {
      for (const m of c.visibleMeshes()) {
        const n = (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
        const p = m.castShadow ? passes : 1;
        calls += p; tris += n * p;
      }
      lods[who] = c.lod; onScreen[who] = c.onScreen; states[who] = c.state;
    }
    return {
      backend: this.backend, lite: this.opts.lite, adaptiveLite: this.adaptiveLite, fps: Math.round(this.fpsNow * 10) / 10,
      drawCalls: info.render.drawCalls, triangles: info.render.triangles,
      charDrawCalls: calls, charTriangles: Math.round(tris),
      lods, onScreen, states,
      memory: { geometries: info.memory.geometries, textures: info.memory.textures, texturesSize: info.memory.texturesSize },
    };
  }

  /** Para pruebas: dibuja un fotograma sin personajes y otro con ellos, y devuelve la diferencia real. */
  async measureCharacterCost(): Promise<{ drawCalls: number; triangles: number }> {
    this.renderer.setAnimationLoop(null);
    const frame = async (visible: boolean) => {
      for (const c of this.chars.values()) { c.update(0, this.camera, this.frustum); c.root.visible = visible && c.onScreen; }
      this.renderer.render(this.scene, this.camera);
      await new Promise((r) => requestAnimationFrame(r));
      return { d: this.renderer.info.render.drawCalls, t: this.renderer.info.render.triangles };
    };
    const off = await frame(false);
    const on = await frame(true);
    this.renderer.setAnimationLoop(this.tick);
    return { drawCalls: on.d - off.d, triangles: on.t - off.t };
  }

  /** Para pruebas: suelta y vuelve a cargar los personajes n veces con el mismo renderer; memoria tras cada vuelta. */
  async cycleCharacters(n: number) {
    const out: { geometries: number; textures: number; cache: ReturnType<typeof cacheStats> }[] = [];
    for (let i = 0; i < n; i++) {
      this.releaseCharacters();
      this.renderer.render(this.scene, this.camera);
      this.lib = await CharacterLibrary.load(this.renderer, [...WHO], { lite: this.opts.lite });
      this.placeCharacters();
      this.renderer.render(this.scene, this.camera);
      await new Promise((r) => requestAnimationFrame(r));
      const m = this.renderer.info.memory;
      out.push({ geometries: m.geometries, textures: m.textures, cache: cacheStats() });
    }
    return out;
  }

  private releaseCharacters() {
    for (const c of this.chars.values()) c.dispose();
    this.chars.clear();
    this.timers.clear();
    this.policeBusy = false;
    this.lib?.dispose();
    this.lib = null;
  }

  private onLost = (e: Event) => { e.preventDefault(); this.lost = true; };

  dispose() {
    if (this.disposedFlag) return;
    this.disposedFlag = true;
    this.renderer.setAnimationLoop(null);
    this.ro?.disconnect();
    this.clock.dispose();
    this.releaseCharacters();
    this.owned.geo.forEach((g) => g.dispose());
    this.owned.mat.forEach((m) => m.dispose());
    this.owned.tex.forEach((t) => t.dispose());
    this.env?.dispose();
    this.sun.shadow.map?.dispose();
    this.sun.dispose();
    this.hemi.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onLost);
    this.renderer.domElement.remove();
    this.renderer.dispose();
    disposed++;
  }
}
