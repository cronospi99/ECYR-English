/**
 * The shadows of what does not move, drawn once (ECYR, Dec 2026).
 *
 * The sun's shadow map was drawn whole every frame, and nearly all of it was the city, which is
 * always the same. Here the houses, trees and lamps go into a depth map of their own, and each
 * frame that map is copied to the sun's before the people and the cars are drawn over it: the
 * shaders still read a single shadow map, and none is compiled again.
 *
 * The light can only move in steps, then: it stays put until the player has walked `STEP` units
 * or the sun has turned `TURN` radians. The next map is drawn over several frames, a few blocks in
 * each, and only when it is finished does the light jump to it, so there is never an expensive
 * frame. After a big change (another street, another hour, the first frame) it is drawn at once.
 */
import * as THREE from 'three';

const STEP = 6, TURN = 0.004, FRAMES = 8, FAR_STEP = 14, FAR_TURN = 0.05;

interface Aim { at: THREE.Vector3; dir: THREE.Vector3 }

export class ShadowCache {
  private readonly stage = new THREE.Scene();
  private readonly cam: THREE.OrthographicCamera;
  private readonly casters: THREE.Mesh[];
  private readonly queue: THREE.Mesh[] = [];
  /** First in the sun's pass: draws nothing, and before that copies the map (see `onBeforeShadow`). */
  private readonly marker: THREE.Mesh;
  private maps: THREE.WebGLRenderTarget[] = [];
  private ready = false;
  private readonly live: Aim = { at: new THREE.Vector3(1e9, 0, 0), dir: new THREE.Vector3() };
  private readonly next: Aim = { at: new THREE.Vector3(), dir: new THREE.Vector3() };
  private readonly frustum = new THREE.Frustum(); private readonly proj = new THREE.Matrix4(); private readonly ball = new THREE.Sphere(); private readonly clear = new THREE.Color();
  private readonly lost = () => { this.ready = false; };
  /** Maps finished so far (for the tests). */
  builds = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly sun: THREE.DirectionalLight, scene: THREE.Scene, still: THREE.BufferGeometry[], private readonly place: (at: THREE.Vector3, dir: THREE.Vector3) => void) {
    this.cam = sun.shadow.camera.clone() as THREE.OrthographicCamera;
    // (back faces, as three.js draws them for the front-faced materials of the city)
    const depth = new THREE.MeshDepthMaterial({ side: THREE.BackSide, colorWrite: false });
    this.casters = still.map((g) => { const m = new THREE.Mesh(g, depth); m.matrixAutoUpdate = false; m.visible = false; m.frustumCulled = false; this.stage.add(m); return m; });
    this.stage.matrixWorldAutoUpdate = false;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 0);
    this.marker = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    this.marker.name = 'shadow cache'; this.marker.castShadow = true; this.marker.frustumCulled = false; this.marker.visible = false;
    this.marker.onBeforeShadow = () => this.copy();
    scene.add(this.marker);
    scene.children.unshift(scene.children.pop()!); // before every other caster
    renderer.domElement.addEventListener('webglcontextrestored', this.lost);
  }

  private rest(): void { this.marker.visible = false; this.ready = false; this.queue.length = 0; }

  /** Once per frame, before drawing. */
  aim(at: THREE.Vector3, dir: THREE.Vector3): void {
    const shadow = this.sun.shadow, size = shadow.mapSize.x;
    if (!this.renderer.shadowMap.enabled || !this.sun.castShadow) { this.place(at, dir); this.rest(); return; }
    // the governor has stopped the shadows: the light only has to shine from the right side
    if (!shadow.autoUpdate && !shadow.needsUpdate) { this.place(at, dir); this.rest(); return; }
    if (this.maps[0]?.width !== size) {
      for (const m of this.maps) m.dispose();
      this.maps = [0, 1].map(() => {
        // one byte of colour nobody writes: a framebuffer has to have some
        const t = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, generateMipmaps: false }), d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
        d.format = THREE.DepthFormat; d.minFilter = d.magFilter = THREE.NearestFilter; t.depthTexture = d;
        return t;
      });
      this.ready = false;
    }
    const moved = Math.hypot(at.x - this.live.at.x, at.z - this.live.at.z), turned = this.live.dir.angleTo(dir);
    if (!this.ready || moved > FAR_STEP || turned > FAR_TURN) { this.begin(at, dir); this.draw(1e9); this.swap(); }
    else if (this.queue.length) { this.draw(Math.ceil(this.casters.length / FRAMES)); if (!this.queue.length) this.swap(); }
    else if (moved > STEP || turned > TURN) this.begin(at, dir);
    this.marker.visible = true;
  }

  private begin(at: THREE.Vector3, dir: THREE.Vector3): void {
    this.next.at.copy(at); this.next.dir.copy(dir);
    // the very camera the sun will have when it gets there
    this.place(at, dir);
    const s = this.sun.shadow.camera, c = this.cam;
    c.left = s.left; c.right = s.right; c.top = s.top; c.bottom = s.bottom; c.near = s.near; c.far = s.far; c.updateProjectionMatrix();
    c.position.copy(this.sun.position); c.lookAt(this.sun.target.position); c.updateMatrixWorld(true);
    if (this.ready) this.place(this.live.at, this.live.dir);
    this.frustum.setFromProjectionMatrix(this.proj.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem);
    this.queue.length = 0;
    for (const m of this.casters) if (this.frustum.intersectsSphere(this.ball.copy(m.geometry.boundingSphere!))) this.queue.push(m);
    this.fresh = true;
  }

  private fresh = false;
  private draw(most: number): void {
    const r = this.renderer, before = r.getRenderTarget(), auto = r.autoClear, shadows = r.shadowMap.autoUpdate, alpha = r.getClearAlpha();
    r.getClearColor(this.clear);
    r.autoClear = false; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.maps[1]);
    if (this.fresh) { r.clear(true, true, false); this.fresh = false; }
    const part = this.queue.splice(0, most);
    for (const m of part) m.visible = true;
    r.render(this.stage, this.cam);
    for (const m of part) m.visible = false;
    r.setRenderTarget(before);
    r.autoClear = auto; r.shadowMap.autoUpdate = shadows; r.setClearColor(this.clear, alpha);
  }

  private swap(): void {
    this.maps.reverse();
    this.live.at.copy(this.next.at); this.live.dir.copy(this.next.dir);
    this.place(this.live.at, this.live.dir);
    this.ready = true; this.builds++;
  }

  /** In the sun's own pass, its map just cleared and bound: the city goes in first. */
  private copy(): void {
    const map = this.sun.shadow.map, from = this.maps[0];
    if (!this.ready || !map || map.width !== from.width) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext, own = (t: THREE.RenderTarget) => (this.renderer.properties.get(t) as { __webglFramebuffer?: WebGLFramebuffer }).__webglFramebuffer ?? null;
    const a = own(from), b = own(map);
    if (!a || !b) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a);
    gl.blitFramebuffer(0, 0, from.width, from.width, 0, 0, map.width, map.width, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, b);
  }

  dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.lost);
    for (const m of this.maps) { m.depthTexture?.dispose(); m.dispose(); }
    this.maps = []; this.marker.removeFromParent();
  }
}
