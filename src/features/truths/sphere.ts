/* Two Truths & a Lie — the sphere on the big screen.
   A ball of ~1400 glass hex tiles (three.js, one InstancedMesh). Every sentence a student sends claims
   a patch of tiles in their colour, which flies in and lands with a pulse. When the class is done the
   rest fills in, the sphere lights up (bloom), spins faster for ~6 s, wobbles, and breaks into a halo
   of shards behind the three sentences. Each round it pulls itself back together. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EdgePass } from '@/lib/gfx/edges';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type SphereMode = 'idle' | 'form' | 'spin' | 'halo' | 'show';

const R = 1.6;
const GHOST = new THREE.Color('#1a2150');
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOutCubic = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const easeOutBack = (x: number) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const now = () => performance.now() / 1000;

function glowTexture(inner: string, outer: string) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, inner); gr.addColorStop(0.35, outer); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A hex tile with a rounded top: two thin bevels that catch the light (a plain prism shows one hard line). */
function hexTile(s: number, h: number) {
  const rings: [number, number][] = [[0.86, 0], [1, 0.7], [0.97, 0.88], [0.89, 1]], p: number[] = [];
  const at = (k: number, i: number) => { const a = (i / 6) * Math.PI * 2; return [Math.sin(a) * rings[k]![0] * s, rings[k]![1] * h, Math.cos(a) * rings[k]![0] * s]; };
  for (let i = 0; i < 6; i++) {
    for (let k = 0; k < rings.length - 1; k++) { const a = at(k, i), b = at(k, i + 1), c = at(k + 1, i + 1), d = at(k + 1, i); p.push(...a, ...b, ...c, ...a, ...c, ...d); }
    if (i > 0 && i < 5) { p.push(...at(3, 0), ...at(3, i), ...at(3, i + 1)); p.push(...at(0, 0), ...at(0, i + 1), ...at(0, i)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

/** How much this device gives the sphere, best first; it steps down by itself when the frames get slow (see `pace`). */
const LOOKS = [
  { px: 2, samples: 4, shadow: true },
  { px: 1.5, samples: 4, shadow: false },
  { px: 1, samples: 2, shadow: false },
  { px: 1, samples: 0, shadow: false },
] as const;
const fixed = () => { try { return /[?&]sphere=fixed\b/.test(location.search); } catch { return false; } }; // (for pictures on slow test machines)

export class Sphere {
  ok = false;
  /** Called once if drawing fails later (the screen then shows the CSS sphere). */
  onFail: (() => void) | null = null;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  private ball = new THREE.Group();
  private mesh!: THREE.InstancedMesh;
  private mat!: THREE.MeshStandardMaterial;
  private glowU = { value: 0.2 };
  private core!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private halo!: THREE.Sprite;
  private flash!: THREE.Sprite;
  // atom: tilted electron orbits around the sphere (they spin up with it and blow apart at the burst)
  private atom = new THREE.Group();
  private orbits: { tilt: THREE.Group; plane: THREE.Group; ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; dots: THREE.Sprite[]; e: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; r: number; ph: number; base: number }[] = [];
  private shock!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private orbOp = 0.4;
  private orbSpin = 0.25;
  private stars!: THREE.Points;
  private nebulas: THREE.Sprite[] = [];
  private raf = 0;
  private ro: ResizeObserver | null = null;
  private disposed = false;
  private reduced: boolean;

  // tiles
  private N: number;
  private home: Float32Array;
  private baseQ: THREE.Quaternion[] = [];
  private col: THREE.Color[] = [];
  private claimed: Uint8Array;
  private landAt: Float64Array;
  private from: Float32Array;
  private fillAt: Float64Array;
  private shard: Float32Array;
  private axis: THREE.Vector3[] = [];
  private stagger: Float32Array;
  private used: string[] = [];
  private expected = 12;
  private nextSeed = 0;

  // motion
  private m: SphereMode = 'idle';
  private t0 = now();
  private spinMs = 6000;
  private angle = 0;
  private speed = 0.15;
  private explodedAt = 0;   // >0 while in pieces
  private reformAt = 0;     // >0 while pulling back together
  private last = now();

  private lite: boolean;
  private look = 0;
  private key!: THREE.DirectionalLight;
  constructor(private host: HTMLElement, opts: { reduced?: boolean; low?: boolean; lite?: boolean } = {}) {
    this.reduced = !!opts.reduced;
    this.lite = !!opts.lite;
    this.N = opts.lite ? 520 : opts.low ? 760 : 1400;
    const N = this.N;
    this.home = new Float32Array(N * 3); this.from = new Float32Array(N * 3); this.shard = new Float32Array(N * 3);
    this.claimed = new Uint8Array(N); this.landAt = new Float64Array(N); this.fillAt = new Float64Array(N); this.stagger = new Float32Array(N);
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: !!opts.lite, // (with the light effects the smooth edges are in their own picture, see setupPost)
        powerPreference: 'high-performance', alpha: false });
    } catch { return; }
    this.ok = true;
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; this.dispose(); this.onFail?.(); });
    const r = this.renderer;
    this.look = opts.low || opts.lite ? 1 : 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; // keeps tile colours true (ACES washed them to white)
    r.setClearColor('#0b0f0c');
    r.domElement.style.display = 'block'; r.domElement.style.width = '100%'; r.domElement.style.height = '100%';
    host.appendChild(r.domElement);
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.5;
    pmrem.dispose();
    this.scene.fog = new THREE.FogExp2('#0b0f0c', 0.02);
    this.camera.position.set(0, 0, 7.2);

    try {
      this.buildTiles();
      this.buildScene();
      if (!this.lite) this.setupPost();
      this.dress();
      this.resize();
    } catch (e) { console.error('[truths] sphere setup failed', e); this.ok = false; this.renderer.dispose(); this.renderer.domElement.remove(); return; }
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    const loop = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      this.pace();
      try { this.frame(); } catch (e) { console.error('[truths] sphere stopped', e); this.ok = false; this.dispose(); this.onFail?.(); }
    };
    loop();
  }

  private buildTiles() {
    const N = this.N, golden = Math.PI * (3 - Math.sqrt(5)), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * i;
      v.set(Math.cos(th) * rad, y, Math.sin(th) * rad).normalize();
      this.home.set([v.x, v.y, v.z], i * 3);
      this.baseQ.push(new THREE.Quaternion().setFromUnitVectors(up, v).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.random() * Math.PI)));
      this.col.push(GHOST.clone());
      this.axis.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
      this.stagger[i] = Math.random();
      this.rollShard(i);
    }
    const s = Math.sqrt((4 * Math.PI * R * R) / N / 2.598) * 0.9;
    const geo = hexTile(s, s * 0.46);
    // glazed ceramic: a coloured body under a clear coat (small and weak devices keep the plain one)
    this.mat = this.look ? new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.08, roughness: 0.34, envMapIntensity: 0.6 })
      : new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.06, roughness: 0.42, envMapIntensity: 0.7, clearcoat: 0.9, clearcoatRoughness: 0.14 });
    const glow = this.glowU;
    this.mat.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = glow;
      // vTile: place on the tile (sides of the hexagon at 1, height 0-1) and a number of its own
      sh.vertexShader = 'varying vec4 vTile;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n vTile = vec4(position.xz / ${s.toFixed(5)}, position.y / ${(s * 0.46).toFixed(5)}, fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453));`);
      sh.fragmentShader = 'uniform float uGlow; varying vec4 vTile;\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
 // each tile is its own piece: a slightly different tone, a body that deepens toward the middle, dark joints between tiles
 float hx = max(abs(vTile.x), max(abs(vTile.x * .5 + vTile.y * .866), abs(vTile.x * .5 - vTile.y * .866)));
 float joint = smoothstep(-.15, .8, vTile.z);
 diffuseColor.rgb *= (.9 + .2 * vTile.w) * mix(.86, 1.06, smoothstep(.1, .8, hx)) * mix(.16, 1., joint);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= .75 + .5 * fract(vTile.w * 7.3);')
        .replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n totalEmissiveRadiance += vColor.rgb * uGlow * mix(.55, 1.12, joint);\n#endif');
    };
    this.mesh = new THREE.InstancedMesh(geo, this.mat, N);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.ball.add(this.mesh);
  }
  private rollShard(i: number) {
    const h = this.home, d = 1.75 + Math.random() * 1.9;
    const x = h[i * 3]! + (Math.random() - 0.5) * 0.5, y = h[i * 3 + 1]! + (Math.random() - 0.5) * 0.5, z = h[i * 3 + 2]! + (Math.random() - 0.5) * 0.5;
    const l = Math.hypot(x, y, z) || 1;
    this.shard.set([(x / l) * R * d, (y / l) * R * d * 0.78, (z / l) * R * d - 1.2], i * 3);
  }

  private buildScene() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#dfe4ff', '#2a2050', 0.6));
    const key = new THREE.DirectionalLight('#ffffff', 1.3); key.position.set(3, 4, 5); s.add(key); this.key = key;
    // the pieces shade each other: while they land, on the ball, and as a cloud of shards
    const sc = key.shadow.camera; sc.left = sc.bottom = -4.2; sc.right = sc.top = 4.2; sc.near = 0.5; sc.far = 15; sc.updateProjectionMatrix();
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 2.5; key.shadow.normalBias = 0.012; key.shadow.intensity = 0.8;
    const fill = new THREE.DirectionalLight('#ffffff', 0.45); fill.position.set(-4, -1, 3); s.add(fill);
    const rim = new THREE.PointLight('#c77dff', 12, 20); rim.position.set(-4, -2, -3); s.add(rim);
    const rim2 = new THREE.PointLight('#4cc9ff', 10, 20); rim2.position.set(4, 1, -2); s.add(rim2);
    this.ball.rotation.x = 0.35;
    s.add(this.ball);
    this.core = new THREE.Mesh(new THREE.SphereGeometry(R * 0.955, 48, 32), new THREE.MeshBasicMaterial({ color: '#070a24' }));
    this.ball.add(this.core);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(170,120,255,.45)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.08 }));
    this.halo.scale.setScalar(R * 5.2); this.halo.position.z = -0.6; s.add(this.halo);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,240,220,.6)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    this.flash.position.z = 0.4; s.add(this.flash);
    const orbCols = ['#ffb627', '#4ef28b', '#3fd6cf', '#ff7a4d'];
    orbCols.forEach((c, i) => {
      const tilt = new THREE.Group(); tilt.rotation.z = (i * Math.PI) / orbCols.length + 0.2;
      const plane = new THREE.Group(); plane.rotation.x = 1.22; tilt.add(plane);
      const r = R * (1.42 + i * 0.07);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.016, 8, 200), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      plane.add(ring);
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 28, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.6), transparent: true, toneMapped: false }));
      plane.add(e);
      const dots: THREE.Sprite[] = [];
      const tex = glowTexture('rgba(255,255,255,1)', c);
      for (let k = 0; k < 4; k++) { // the electron's glow and its short comet tail
        const d = new THREE.Sprite(new THREE.SpriteMaterial({ map: k ? tex : tex.clone(), color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        d.scale.setScalar(k ? 0.32 - k * 0.06 : 0.55); plane.add(d); dots.push(d);
      }
      this.atom.add(tilt);
      this.orbits.push({ tilt, plane, ring, dots, e, r, ph: i * 1.7, base: tilt.rotation.z });
    });
    s.add(this.atom);
    this.shock = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 192), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shock.position.z = 0.5; s.add(this.shock);
    // stars (round and soft: without a picture a point is a square)
    const dot = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,.22)');
    const n = 1800, p = new Float32Array(n * 3), c = new Float32Array(n * 3), tint = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 14 + Math.random() * 30, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      p.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th), -Math.abs(r * Math.cos(ph)) - 4], i * 3);
      tint.setHSL(0.08 + Math.random() * 0.1, 0.45, 0.65 + Math.random() * 0.3); c.set([tint.r, tint.g, tint.b], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(p, 3)); sg.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, size: 0.17, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, sizeAttenuation: true }));
    s.add(this.stars);
    [['rgba(255,170,60,.40)', 'rgba(200,110,30,.14)', -6, 2.5, 16], ['rgba(40,200,170,.36)', 'rgba(20,120,100,.12)', 7, -3, 14], ['rgba(255,90,58,.30)', 'rgba(150,40,20,.10)', 4, 4.5, 11]].forEach(([a, b, x, y, sc]) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(a as string, b as string), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
      sp.position.set(x as number, y as number, -12); sp.scale.setScalar(sc as number); s.add(sp); this.nebulas.push(sp);
    });
  }

  private setupPost() {
    try {
      // the picture is drawn with samples on every edge; a target without them is what made the tiles look like saw teeth
      const c = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LOOKS[this.look]!.samples }));
      c.renderTarget1.samples = 0; // (only the first of the two receives the 3D scene)
      c.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.25, 0.4, 0.95); // only the brightest parts glow
      c.addPass(this.bloom);
      c.addPass(new OutputPass());
      c.addPass(new EdgePass());
      this.composer = c;
    } catch { this.composer = null; this.bloom = null; }
  }
  /** Puts on the look of this moment: how sharp, how many samples per edge, with shadows or not. */
  private dress() {
    const k = LOOKS[this.look]!, r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, k.px));
    if (this.key.castShadow !== k.shadow || r.shadowMap.enabled !== k.shadow) {
      r.shadowMap.enabled = this.key.castShadow = k.shadow; this.mat.needsUpdate = true;
      if (!k.shadow) { this.key.shadow.map?.dispose(); this.key.shadow.map = null; }
    }
    const c = this.composer;
    if (c && c.renderTarget2.samples !== k.samples) { c.renderTarget2.dispose(); c.renderTarget2.samples = k.samples; }
  }
  // 60 frames per second come first: if half of the last frames took longer than they should, twice in a row, one step down
  private beats: number[] = [];
  private beatAt = 0;
  private slow = 0;
  private pace() {
    const t = performance.now(), d = t - this.beatAt; this.beatAt = t;
    if (d > 250 || document.hidden) { this.beats.length = 0; return; } // (away, or the page was busy with something else)
    if (this.beats.push(d) < 75) return;
    const mid = this.beats.sort((a, b) => a - b)[37]!; this.beats.length = 0;
    this.slow = mid > 19.5 ? this.slow + 1 : 0;
    if (this.slow < 2 || this.look >= LOOKS.length - 1 || fixed()) return;
    this.slow = 0; this.look++; this.dress(); this.resize();
  }
  private resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    this.bloom?.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    // keep the sphere a good size on tall and wide screens
    this.camera.position.z = w / h < 1 ? 7.2 / Math.max(0.55, w / h) : 7.2;
    this.camera.updateProjectionMatrix();
  }

  /* ---------------------------------------------------------------- API */
  /** How many sentences the class should send, to size each patch. */
  setExpected(n: number) { this.expected = Math.max(1, n); }

  /** A sentence came in: a patch of tiles in this colour flies onto the sphere. */
  addPiece(hex: string, instant = false) {
    const color = new THREE.Color(hex);
    this.used.push(hex);
    const N = this.N, size = Math.max(5, Math.min(140, Math.round((N * 0.86) / Math.max(this.expected, this.used.length))));
    const free: number[] = [];
    for (let i = 0; i < N; i++) if (!this.claimed[i]) free.push(i);
    const pool = free.length >= size ? free : [...Array(N).keys()];
    // the seed walks around the ball so patches spread out
    const golden = 0.6180339887;
    this.nextSeed = (this.nextSeed + golden) % 1;
    const target = Math.floor(this.nextSeed * N);
    let seed = pool[0]!, best = Infinity;
    for (const i of pool) { const d = Math.abs(i - target); if (d < best) { best = d; seed = i; } }
    const h = this.home, sx = h[seed * 3]!, sy = h[seed * 3 + 1]!, sz = h[seed * 3 + 2]!;
    const pick = pool.map((i) => ({ i, d: -(h[i * 3]! * sx + h[i * 3 + 1]! * sy + h[i * 3 + 2]! * sz) })).sort((a, b) => a.d - b.d).slice(0, size);
    const t = now();
    pick.forEach(({ i }, k) => {
      this.claimed[i] = 1; this.col[i]!.copy(color);
      if (instant) { this.landAt[i] = 0; return; }
      this.landAt[i] = t + k * 0.012 + Math.random() * 0.08;
      const dir = new THREE.Vector3(h[i * 3]!, h[i * 3 + 1]!, h[i * 3 + 2]!).multiplyScalar(R * (3.5 + Math.random() * 2.5)).add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 3 + Math.random() * 3));
      this.from.set([dir.x, dir.y, dir.z], i * 3);
    });
  }
  /** Rebuild the sphere at once from colours (a game opened again). */
  seed(colors: string[]) { this.clear(); colors.forEach((c) => this.addPiece(c, true)); }
  /** Back to an empty lattice (a new game with the same class). */
  clear() { for (let i = 0; i < this.N; i++) { this.claimed[i] = 0; this.landAt[i] = 0; this.fillAt[i] = 0; this.col[i]!.copy(GHOST); } this.used = []; this.explodedAt = 0; this.reformAt = 0; }

  mode(m: SphereMode, ms = 6000) {
    if (m === this.m && m !== 'spin') return;
    const t = now();
    if (this.explodedAt && m !== 'halo') { this.explodedAt = 0; this.reformAt = t; }
    if (m === 'spin' || m === 'show') this.fillRest(t + (this.reformAt ? 0.6 : 0));
    if (m === 'halo' && !this.explodedAt) { this.explodedAt = t; this.reformAt = 0; for (let i = 0; i < this.N; i++) this.rollShard(i); }
    if (m === 'spin') this.spinMs = Math.max(1500, ms);
    this.m = m; this.t0 = t;
  }

  private fillRest(start: number) {
    const N = this.N, h = this.home, src = this.used.length ? this.used : ['#a66bff', '#4cc9ff', '#ff4d8d', '#3ddc97', '#ffb020'];
    // a wave that sweeps from the top of the sphere
    for (let i = 0; i < N; i++) {
      if (this.claimed[i]) continue;
      this.claimed[i] = 1;
      this.col[i]!.set(src[Math.floor(Math.random() * src.length)]!);
      this.fillAt[i] = start + (1 - h[i * 3 + 1]!) * 0.55 + Math.random() * 0.15;
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    if (!this.renderer) return;
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose?.();
      const mm = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach((x) => { (x as THREE.SpriteMaterial).map?.dispose(); x.dispose(); });
    });
    this.key?.shadow.map?.dispose();
    this.scene.environment?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  /* ---------------------------------------------------------------- frame */
  private mtx = new THREE.Matrix4();
  private pos = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private q2 = new THREE.Quaternion();
  private scl = new THREE.Vector3();
  private tmpC = new THREE.Color();

  private frame() {
    const t = now(), dt = Math.min(0.05, t - this.last); this.last = t;
    const el = t - this.t0, red = this.reduced;
    let glow = 0.06, bloom = 0.22, targetSpeed = 0.16, wob = 0, coreK = 0, ringK = 0.35, shake = 0, haloOp = 0.07, orbV = 0.35;
    let lift = 1; // tile brightness: ~15% more while the sphere fills up and charges

    if (this.m === 'idle') { glow = 0.05; bloom = 0.2; }
    else if (this.m === 'form') { glow = 0.1; bloom = 0.29; targetSpeed = 0.22; ringK = 0.52; orbV = 0.5; haloOp = 0.085; lift = 1.15; }
    else if (this.m === 'spin') {
      const p = clamp01(el / (this.spinMs / 1000));
      const e = p ** 2.2;
      glow = 0.1 + e * 1.3; bloom = 0.28 + e * 1.05; coreK = easeInOut(clamp01(p * 1.15)); ringK = 0.45 + 0.55 * clamp01((p - 0.05) * 1.6); orbV = 0.6 + e * (red ? 2 : 9);
      targetSpeed = 0.3 + e * (red ? 2.2 : 9.5);
      wob = p > 0.78 ? ((p - 0.78) / 0.22) ** 1.5 * (red ? 0.05 : 0.2) : 0;
      shake = !red && p > 0.82 ? (p - 0.82) * 0.25 : 0;
      haloOp = 0.09 + e * 0.4;
      lift = 1.15 - 0.15 * e; // the charge-up glow takes over near the burst
    } else if (this.m === 'halo') {
      const k = clamp01(el / 1.2);
      glow = 1.5 - easeOutCubic(k) * 1.42; bloom = 1.35 - easeOutCubic(k) * 1.15; targetSpeed = 0.08; haloOp = 0.4 - k * 0.34; ringK = 0; orbV = 0.3;
    } else if (this.m === 'show') { glow = 0.16; bloom = 0.4; targetSpeed = 0.45; coreK = 0; ringK = 0.6; haloOp = 0.12; orbV = 0.7; }

    // smooth the spin speed (the burst brakes hard)
    const sp = this.m === 'halo' ? 0.6 : 2.2;
    this.speed += (targetSpeed - this.speed) * Math.min(1, dt * sp);
    this.angle += this.speed * dt;
    this.ball.rotation.y = this.angle;
    this.ball.rotation.z = Math.sin(t * 0.21) * 0.05;
    this.glowU.value = glow;
    if (this.bloom) { this.bloom.strength = bloom; }
    // core: dark glass that heats up white before the burst
    this.tmpC.setRGB(0.027, 0.04, 0.14).lerp(this.tmpC.clone().setRGB(2.2, 1.9, 2.6), coreK);
    this.core.material.color.copy(this.tmpC);
    const coreScale = this.explodedAt ? Math.max(0.001, 1 - clamp01((t - this.explodedAt) / 0.35)) : this.reformAt ? clamp01((t - this.reformAt) / 0.6) : 1;
    this.core.scale.setScalar(coreScale);
    (this.halo.material as THREE.SpriteMaterial).opacity = haloOp;
    this.halo.scale.setScalar(R * (5 + Math.sin(t * 1.3) * 0.15));
    // atom orbits: ease toward the mode's brightness/speed; at the burst they fly outward and vanish
    const ex = this.explodedAt ? t - this.explodedAt : -1;
    this.orbOp += (ringK - this.orbOp) * Math.min(1, dt * (ringK > this.orbOp ? 1.6 : 6));
    this.orbSpin += (orbV - this.orbSpin) * Math.min(1, dt * 2);
    const blast = ex >= 0 ? easeOutCubic(clamp01(ex / 0.9)) : 0;
    const op = ex >= 0 ? (1 - blast) * Math.max(this.orbOp, 0.9) : this.orbOp;
    this.atom.rotation.z += dt * this.orbSpin * 0.35;
    this.atom.scale.setScalar(1 + blast * 2.4);
    this.orbits.forEach((o, i) => {
      o.plane.rotation.x = 1.22 + Math.sin(t * 0.5 + i * 1.3) * 0.18;
      o.plane.rotation.z += dt * this.orbSpin * (0.3 + i * 0.08);
      o.ph += dt * this.orbSpin * (2.2 + i * 0.35);
      o.ring.material.opacity = op * (0.62 - i * 0.06);
      const place = (obj: THREE.Object3D, ph: number) => obj.position.set(Math.cos(ph) * o.r, Math.sin(ph) * o.r, 0);
      place(o.e, o.ph); o.e.material.opacity = Math.min(1, op * 1.5);
      o.dots.forEach((d, k) => { place(d, o.ph - k * (0.09 + this.orbSpin * 0.012)); (d.material as THREE.SpriteMaterial).opacity = op * (k ? 0.5 - k * 0.11 : 0.85); });
    });
    // shockwave ring at the burst
    const sk = ex >= 0 ? clamp01(ex / 0.75) : 1;
    this.shock.material.opacity = sk < 1 ? (1 - sk) ** 1.4 * 0.9 : 0;
    this.shock.scale.setScalar(R * (1 + easeOutCubic(sk) * 4.5));
    // burst flash
    const fk = this.explodedAt ? clamp01((t - this.explodedAt) / 0.8) : 1;
    (this.flash.material as THREE.SpriteMaterial).opacity = fk < 1 ? (1 - fk) ** 1.6 : 0;
    this.flash.scale.setScalar(1 + easeOutCubic(fk) * 13);
    // camera breathing + shake
    this.camera.position.x = Math.sin(t * 0.17) * 0.18 + (shake ? (Math.random() - 0.5) * shake : 0);
    this.camera.position.y = Math.cos(t * 0.13) * 0.12 + (shake ? (Math.random() - 0.5) * shake : 0);
    this.camera.lookAt(0, 0, 0);
    this.stars.rotation.y += dt * 0.006;
    this.nebulas.forEach((n, i) => { (n.material as THREE.SpriteMaterial).opacity = 0.42 + Math.sin(t * 0.3 + i * 2) * 0.1; });

    // tiles
    const N = this.N, h = this.home, fr = this.from, sh = this.shard, colors = this.mesh.instanceColor!.array as Float32Array;
    const exT = this.explodedAt ? t - this.explodedAt : -1, reT = this.reformAt ? t - this.reformAt : -1;
    if (reT > 1.6) this.reformAt = 0;
    for (let i = 0; i < N; i++) {
      const hx = h[i * 3]!, hy = h[i * 3 + 1]!, hz = h[i * 3 + 2]!;
      let rr = R, s = 1, pulse = 1;
      if (wob) rr *= 1 + wob * Math.sin(hx * 5.1 + t * 7) * Math.cos(hy * 4.3 - t * 5.3) + wob * 0.4 * Math.sin(hz * 9 + t * 11);
      this.pos.set(hx * rr, hy * rr, hz * rr);
      this.q.copy(this.baseQ[i]!);
      // landing from far away
      const la = this.landAt[i]!;
      if (la) {
        const k = (t - la) / 0.75;
        if (k < 0) { s = 0; }
        else if (k < 1) { const e = easeOutBack(k); this.pos.lerpVectors(this.pos.clone().set(fr[i * 3]!, fr[i * 3 + 1]!, fr[i * 3 + 2]!), this.pos, Math.min(1, e)); this.pos.multiplyScalar(e > 1 ? 1 + (e - 1) * 0.15 : 1); s = 0.4 + 0.6 * Math.min(1, k * 1.6); pulse = 1.45; }
        else if (k < 2) { pulse = 1 + (2 - k) * 0.45; }
        else this.landAt[i] = 0;
      }
      // fill wave when the sphere lights up
      const fa = this.fillAt[i]!;
      if (fa) { const k = (t - fa) / 0.45; if (k < 0) { s = 0.82; pulse = -1; } else if (k < 1) { s = 0.82 + 0.18 * easeOutBack(k); pulse = 1 + (1 - k) * 0.5; } else this.fillAt[i] = 0; }
      // shatter and pull back together
      let e = 0;
      if (exT >= 0) e = easeOutCubic(clamp01((exT - this.stagger[i]! * 0.18) / 1.0));
      else if (reT >= 0) e = 1 - easeInOut(clamp01((reT - this.stagger[i]! * 0.35) / 0.9));
      if (e > 0) {
        const drift = exT >= 0 ? Math.sin(t * 0.6 + i) * 0.08 : 0;
        // the shards live in world space: undo the ball's turn so they float, not spin
        this.pos.lerp(this.tmpV(sh[i * 3]! + drift, sh[i * 3 + 1]! + drift, sh[i * 3 + 2]!).applyAxisAngle(this.yAxis, -this.angle), e);
        this.q2.setFromAxisAngle(this.axis[i]!, e * (2 + this.stagger[i]! * 4) + (exT >= 0 ? t * (0.2 + this.stagger[i]! * 0.6) : 0));
        this.q.multiply(this.q2);
        s *= 1 - e * 0.35;
      }
      this.scl.setScalar(this.claimed[i] ? s : s * 0.82);
      this.mtx.compose(this.pos, this.q, this.scl);
      this.mesh.setMatrixAt(i, this.mtx);
      const c = this.col[i]!;
      const m = pulse < 0 ? 0 : pulse; // a tile waiting for the wave stays a ghost
      if (pulse < 0) { colors[i * 3] = GHOST.r; colors[i * 3 + 1] = GHOST.g; colors[i * 3 + 2] = GHOST.b; }
      else { const b = m * (this.claimed[i] ? lift : 1); colors[i * 3] = c.r * b; colors[i * 3 + 1] = c.g * b; colors[i * 3 + 2] = c.b * b; }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
  private yAxis = new THREE.Vector3(0, 1, 0);
  private tv = new THREE.Vector3();
  private tmpV(x: number, y: number, z: number) { return this.tv.set(x, y, z); }
}

/** Can this device draw the sphere well? (small screens and few cores get the lighter one) */
export function lowEnd() {
  const n = navigator.hardwareConcurrency || 4;
  return n <= 4 || Math.min(screen.width, screen.height) < 500;
}
