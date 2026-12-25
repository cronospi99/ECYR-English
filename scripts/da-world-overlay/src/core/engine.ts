import * as THREE from "three";
import { CAMERA_FAR, CAMERA_NEAR } from "../world/environment";
import { createPost, type Post } from "./post";
import { isIOS, pixelRatioFor, QUALITY, type QualityName, type QualityTier } from "./quality";

export type UpdateFn = (dt: number, elapsed: number) => void;

/**
 * Owns the renderer, scene, camera and the render loop.
 * Everything else in the game registers an update callback here.
 */
export class Engine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly canvas: HTMLCanvasElement;
  readonly post: Post;

  private readonly clock = new THREE.Clock();
  private readonly updates: UpdateFn[] = [];
  private running = false;
  private tier: QualityTier;
  /** The canvas has its own MSAA (fixed when the context is made). */
  private readonly canvasAA: boolean;
  /** Dec 2026: what `?perf=1` hangs from the loop (core/perf.ts); null costs nothing. */
  meter: { begin(now: number): void; end(): void; render(draw: () => void): void } | null = null;
  /** What changed the picture and when (tier, resolution, the governor): read by `?perf=1`. */
  readonly log: { t: number; what: string }[] = [];

  constructor(container: HTMLElement, quality: QualityName) {
    this.tier = QUALITY[quality];
    // Dec 2026: on low and medium the scene is drawn straight into the canvas, so the canvas is
    // what needs the samples; the other tiers draw into a target of their own (core/post.ts).
    // (a phone's tiled GPU antialiases almost for free: there even low gets it)
    this.canvasAA = this.tier.direct && (this.tier.samples > 0 || navigator.maxTouchPoints > 0);
    this.renderer = new THREE.WebGLRenderer({ antialias: this.canvasAA, stencil: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Applied once, at the end: by every material when it draws into the canvas, by the
    // composite pass otherwise (core/grade.ts).
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.shadowMap.enabled = this.tier.shadowMap > 0;
    // PCFSoftShadowMap is deprecated in this three.js; PCF with a radius is the soft one now.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.canvas = this.renderer.domElement;
    this.canvas.classList.add("webgl");
    container.appendChild(this.canvas);

    this.scene = new THREE.Scene();

    // A short far plane is part of the look: distance dissolves into haze
    // rather than staying legible all the way to the horizon.
    this.camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      CAMERA_NEAR,
      CAMERA_FAR,
    );
    this.camera.position.set(0, 12, 20);

    this.post = createPost(this.renderer, this.scene, this.camera, this.wanted());
    this.note(`start ${quality}`);

    window.addEventListener("resize", this.onResize);
  }

  /** Keep the last changes, newest at the end. */
  note(what: string): void {
    this.log.push({ t: performance.now(), what });
    if (this.log.length > 60) this.log.shift();
  }

  /** How this tier reaches the screen. A canvas made without samples (the page started on a higher
   *  tier) keeps the off-screen path, without the bloom: one pass, and no jagged edges. */
  private wanted(): { direct: boolean; samples: number; bloom: boolean } {
    const t = this.tier, direct = t.direct && (this.canvasAA || t.samples === 0);
    // iOS safe mode: no MSAA on a half-float target (WebKit drops or breaks it)
    return { direct, samples: direct || isIOS() ? 0 : t.samples, bloom: t.bloom };
  }

  private ratio(): number {
    return pixelRatioFor(this.tier, window.innerWidth, window.innerHeight, window.devicePixelRatio) * this.pixelScale;
  }

  /** ECYR perf: the frame-rate governor's extra resolution scale on top of the tier's pixel ratio. */
  pixelScale = 1;

  setPixelScale(k: number): void {
    if (k === this.pixelScale) return;
    this.pixelScale = k;
    this.onResize();
  }

  /**
   * Build every shader `root` will need, now, without waiting for its first frame on screen
   * (Dec 2026: a program linked in the middle of a drive is a stutter). The frame's own
   * target is bound meanwhile: what a program writes depends on where it draws to. Things
   * that are hidden or out of view are prepared too.
   */
  precompile(root: THREE.Object3D = this.scene): Promise<unknown> {
    const r = this.renderer, before = r.getRenderTarget();
    r.setRenderTarget(this.post.target);
    let left = new Set<THREE.Material>();
    try { left = r.compile(root, this.camera, this.scene) as unknown as Set<THREE.Material>; } catch { /* the first frame will do it */ }
    if (r.shadowMap.enabled) this.compileShadows(root, left);
    r.setRenderTarget(before);
    // the same wait as three's `compileAsync`, which throws if a material is let go meanwhile (a
    // passenger who leaves, a lost context): here that one simply stops counting
    return new Promise((done) => {
      const look = (): void => {
        left.forEach((m) => { const p = (r.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram; if (!p || p.isReady()) left.delete(m); });
        if (left.size) setTimeout(look, 10); else done(undefined);
      };
      setTimeout(look, 0);
    });
  }

  /**
   * The same for what they cast on the sun's map, which `compile` knows nothing about: somebody with
   * a face that moves is a program of its own there too. Each caster wears for a moment the material
   * the shadow pass would give it (three's `getDepthMaterial`), one of each kind, and gets its own back.
   */
  private compileShadows(root: THREE.Object3D, left: Set<THREE.Material>): void {
    const r = this.renderer, kinds = new Set<string>(), worn: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    const side = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide } as Record<number, THREE.Side>;
    root.traverse((o) => {
      const mesh = o as THREE.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean; isBatchedMesh?: boolean; instanceColor?: unknown };
      if (!mesh.isMesh || !mesh.castShadow || Array.isArray(mesh.material)) return;
      const m = mesh.material as THREE.MeshStandardMaterial, own = mesh.customDepthMaterial as THREE.MeshDepthMaterial | undefined, s = m.shadowSide ?? side[m.side];
      const kind = [own?.uuid ?? '', s, !!m.map, m.alphaTest > 0, mesh.isSkinnedMesh, mesh.isInstancedMesh, mesh.isBatchedMesh, !!mesh.instanceColor, Object.keys(mesh.geometry.morphAttributes).join(), mesh.geometry.morphAttributes.position?.length ?? 0, mesh.geometry.hasAttribute('normal'), mesh.geometry.hasAttribute('uv1')].join();
      if (kinds.has(kind)) return;
      kinds.add(kind);
      const d = own ?? this.shades.get(kind) ?? new THREE.MeshDepthMaterial();
      d.side = s; d.map = m.map; d.alphaTest = m.alphaTest;
      if (!own) this.shades.set(kind, d); // (kept: its program goes with it)
      worn.push([mesh, m]); mesh.material = d;
    });
    if (!worn.length) return;
    r.setRenderTarget((this.blank ??= new THREE.WebGLRenderTarget(1, 1)));
    // only the casters: everything else already has its programs, for another target; and with no
    // fog, as the shadow pass goes (it is part of what tells two programs apart)
    const fog = this.scene.fog; this.scene.fog = null;
    try { for (const [mesh] of worn) { const kids = mesh.children; mesh.children = []; try { (r.compile(mesh, this.camera, this.scene) as unknown as Set<THREE.Material>).forEach((m) => left.add(m)); } finally { mesh.children = kids; } } } catch { /* the first frame will do it */ }
    this.scene.fog = fog;
    for (const [mesh, m] of worn) mesh.material = m;
  }
  private readonly shades = new Map<string, THREE.MeshDepthMaterial>();
  private blank: THREE.WebGLRenderTarget | null = null;

  /**
   * The same for somebody who may be gone before the next of their kind arrives (Dec 2026): three.js
   * throws a program away with the last material that used it, and it would be built again later, in
   * the middle of the game. Those of `root` stay for good; they are a handful, and shared.
   */
  async precompileForGood(root: THREE.Object3D = this.scene): Promise<void> {
    await this.precompile(root);
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const x of m ? [m].flat() : []) {
        const own = (this.renderer.properties.get(x) as { programs?: Map<string, { usedTimes: number }> }).programs;
        own?.forEach((p) => { if (!this.held.has(p)) { this.held.add(p); p.usedTimes++; } });
      }
    });
  }
  private readonly held = new WeakSet<object>();

  /** The graphics settings in force. */
  get quality(): QualityTier {
    return this.tier;
  }

  /**
   * Switch quality tier at runtime.
   *
   * Everything here is cheap to change except the shadow map, which the light
   * owns; whoever holds the environment applies that half — see `main.ts`.
   */
  setQuality(name: QualityName): void {
    this.tier = QUALITY[name];
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.shadowMap.enabled = this.tier.shadowMap > 0;
    this.post.configure(this.wanted());
    this.note(`quality ${name}`);
    this.onResize();
  }

  onUpdate(fn: UpdateFn): void {
    this.updates.push(fn);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.clock.start();
    this.renderer.setAnimationLoop(this.tick);
  }

  stop(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
  }

  private tick = (): void => {
    // Clamped so a backgrounded tab does not teleport the player on return.
    const dt = Math.min(this.clock.getDelta(), 1 / 20);
    const elapsed = this.clock.getElapsedTime();
    const m = this.meter;
    if (m) m.begin(performance.now());
    for (const fn of this.updates) fn(dt, elapsed);
    this.post.prepare(dt);
    if (m) { m.render(this.post.render); m.end(); } else this.post.render();
  };

  private onResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(w, h);
    this.post.setSize(w, h);
  };
}
