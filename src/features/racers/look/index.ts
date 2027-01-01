/* English Racers — the look: one object per game that dresses every material of a track, bakes its
   light, keeps the shadow map still, draws the mirror and the finish, and steps the quality down
   when the device needs it. The race itself (engine.ts) never depends on it. */
import * as THREE from 'three';
import { ownTexture } from '@/lib/gfx/free';
import { makeToonMaterial, toonMaterial, type ToonActor } from '@/features/toons3d/runtime';
import type { Track } from '../track';
import type { TrackInfo } from '../tracks';
import { bakeTrack, findMovers, type Baked } from './bake';
import { Mirror } from './mirror';
import { MOODS, type Mood } from './moods';
import { Post, type Finish } from './post';
import { LADDER, START, firstTier, learnStep, learntStep, tierPref, urlTier, type Profile, type Tier } from './quality';
import { makeUniforms, shade, type Opts, type Registry } from './surface';

/* Straight to the screen, each surface goes through the same finish as the post chain: a little more
   colour, the contrast curve and the ACES film curve. (three keeps CustomToneMapping free for this.) */
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { float l = dot(color, vec3(0.2126, 0.7152, 0.0722)); color = max(mix(vec3(l), color, 1.22), 0.0); return ACESFilmicToneMapping(0.18 * pow(color / 0.18, vec3(1.12))); }');

const LEAFY = /^(oak|palm|fir|bush|shrub|saguaro)Geo/;

export class Look {
  readonly U = makeUniforms();
  readonly gpu: string;
  private step: number;
  private reg: Registry = new Set();
  private post: Post | null = null;
  private mirror: Mirror | null = null;
  private baked: Baked | null = null;
  private mood: Mood = MOODS.campus;
  private exposure = 1;
  private waters: THREE.Object3D[] = []; private roads: THREE.Object3D[] = []; private trees: THREE.Object3D[] = []; private noMirror: THREE.Object3D[] = [];
  private halos: THREE.Points | null = null;
  private toon: THREE.MeshPhysicalMaterial;
  private spheres: { o: THREE.Mesh; s: THREE.Sphere | null }[] = [];
  private mirrorY = 0; private turn = 0; private roadY = NaN;
  private w = 1; private h = 1; private want = 1;
  private v = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private sunOff = new THREE.Vector3();
  private frames: number[] = []; private at = 0;
  onChange: (() => void) | null = null;
  /** The karts change to (and back from) the plainer shapes that cast their shadows. */
  shade: ((on: boolean) => void) | null = null;

  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private sun: THREE.DirectionalLight, private fill: THREE.HemisphereLight) {
    const gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    this.gpu = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
    this.step = this.first();
    // three.js lists what the camera sees first and asks each light for its shadow after: the picture keeps the real shapes
    const go = sun.shadow.updateMatrices.bind(sun.shadow);
    sun.shadow.updateMatrices = (l) => { this.shade?.(true); go(l); };
    this.toon = makeToonMaterial();
    shade(this.toon, this.U, this.prof, { kind: 'kart' }, this.reg);
    r.shadowMap.enabled = true;
    r.toneMapping = THREE.CustomToneMapping;
    this.setup();
  }

  private prof = () => LADDER[this.step];
  get profile(): Profile { return LADDER[this.step]; }
  get tier(): Tier { return this.profile.tier; }

  /** Pick a level by hand (the menu) or go back to the one this device starts with. */
  setTier(t: Tier | null) { learnStep(this.gpu, null); this.go(START[t ?? firstTier(this.gpu)]); }
  private first() { const s = START[firstTier(this.gpu)]; return urlTier() || tierPref() !== 'auto' ? s : Math.max(s, learntStep(this.gpu)); }
  private go(step: number) {
    if (step === this.step) return;
    const was = this.profile;
    this.step = step;
    const p = this.profile;
    this.setup();
    if (was.fine !== p.fine || was.pcss !== p.pcss || was.mirror > 0 !== p.mirror > 0) for (const m of this.reg) m.needsUpdate = true;
    this.frames = [];
    if (this.onChange) this.onChange(); else this.resize(this.w, this.h, this.want);
  }

  /** What a level needs: shadow map, post chain, mirror. */
  private setup() {
    const p = this.profile, sh = this.sun.shadow;
    const type = p.pcss ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (this.r.shadowMap.type !== type) { this.r.shadowMap.type = type; sh.map?.dispose(); sh.map = null; }
    this.sun.castShadow = p.shadow > 0;
    if (p.shadow && sh.mapSize.x !== p.shadow) { sh.mapSize.set(p.shadow, p.shadow); sh.map?.dispose(); sh.map = null; }
    const R = p.reach;
    Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 240 });
    sh.camera.updateProjectionMatrix();
    sh.bias = p.pcss ? -0.0006 : -0.0005; sh.normalBias = p.shadow < 2048 ? 0.07 : 0.045;
    sh.radius = p.pcss ? 190 : p.fine ? 2.6 : 1.8;
    this.post?.dispose(); this.post = p.post ? new Post(p) : null;
    if (p.mirror > 0) this.mirror ??= new Mirror(this.U); else { this.mirror?.dispose(); this.mirror = null; this.U.rMirrorP.value.y = 0; this.U.rMirror.value = null; }
    for (const t of this.trees) t.castShadow = p.pcss;
    if (this.halos) this.halos.visible = !p.post;
    this.finish();
  }

  private finish() {
    const M = this.mood, f: Finish = { exposure: this.exposure * M.expo, bloom: M.bloom, saturation: M.sat, warmth: new THREE.Color(M.warm), shade: new THREE.Color(M.shade), shafts: M.shafts, shaftCol: new THREE.Color(M.glow), vignette: M.vig };
    this.post?.finish(f);
    this.r.toneMappingExposure = f.exposure;
  }

  resize(w: number, h: number, want: number) {
    this.w = w; this.h = h; this.want = want;
    const p = this.profile, dpr = Math.min(want, p.dpr, Math.sqrt((p.maxMP * 1e6) / Math.max(1, w * h)));
    this.r.setPixelRatio(Math.max(0.5, dpr));
    this.r.setSize(w, h);
    const c = this.r.domElement;
    this.post?.size(c.width, c.height);
    this.mirror?.size(c.width * p.mirror, c.height * p.mirror);
    return dpr;
  }

  /* ------------------------------------------------------------ dressing */
  private sh(m: THREE.Material, o: Opts) { shade(m, this.U, this.prof, o, this.reg); m.addEventListener('dispose', () => this.reg.delete(m)); }
  private patch(o: THREE.Object3D) {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshPhysicalMaterial[]) {
      if ((mat as unknown as THREE.ShaderMaterial).isShaderMaterial || mat.wireframe) continue;
      const lit = mat.isMeshStandardMaterial || (mat as unknown as THREE.MeshLambertMaterial).isMeshLambertMaterial;
      const flat = mat.isMeshPhysicalMaterial && mat.roughness <= 0.1 && !mat.vertexColors;
      if (m.geometry.getAttribute('aDepth')) { m.userData.water = true; this.sh(mat, { kind: 'water', ocean: true, chop: 0.5 }); }
      else if (flat) { m.userData.water = true; mat.normalMap?.dispose(); const ice = !mat.normalMap; mat.normalMap = null; this.sh(mat, { kind: 'water', chop: ice ? 0.03 : 0.28 }); }
      else if (m.userData.road) this.sh(mat, { kind: 'road' });
      else if (lit && mat.fog !== false) this.sh(mat, { kind: 'ground', plants: mat.roughness === undefined ? !mat.map : mat.roughness > 0.8 && !mat.map, leaves: LEAFY.test(m.name), grain: m.name === 'crowd' ? 0.25 : mat.map ? 0.35 : mat.roughness !== undefined && mat.roughness < 0.45 ? 0.3 : 1 });
      else if (!lit && mat.fog !== false) this.sh(mat, { kind: 'plain' });
    }
    if (m.userData.water) this.waters.push(m);
    if (m.userData.road) this.roads.push(m);
    if (LEAFY.test(m.name)) this.trees.push(m);
    if (m.name === 'crowd') this.noMirror.push(m);
    this.spheres.push({ o: m, s: null });
  }
  /** The sky dome gets thin, high clouds that drift: layered noise from the same tile as the ground. */
  sky(dome: THREE.Mesh, night: boolean) {
    const m = dome.material as THREE.ShaderMaterial;
    m.uniforms.rTile = this.U.rTile; m.uniforms.rTime = this.U.rTime; m.uniforms.rCloud = { value: night ? 0.10 : 0.55 };
    m.fragmentShader = 'uniform highp sampler2DArray rTile; uniform float rTime, rCloud;\n' + m.fragmentShader.replace('gl_FragColor = vec4(c, 1.0);', `
        // the film curve lightens and greys a plain blue: a deeper one to start from
        c = max(mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 1.28), 0.0) * mix(1.0, 0.80, smoothstep(0.0, 0.5, vD.y));
        ${night ? 'c *= mix(vec3(1.0), vec3(1.30, 0.74, 1.02), clamp(pow(s, 7.0) * 1.3, 0.0, 1.0) * smoothstep(1.1, 0.5, c.g));' : ''}
        if (vD.y > 0.02) {
          vec2 q = vD.xz / (vD.y + 0.16);
          float n = texture(rTile, vec3(q * 0.045 + rTime * 0.00035, 0.0)).r * 0.6 + texture(rTile, vec3(q.yx * vec2(0.11, 0.17) + 0.3 + rTime * 0.0006, 0.0)).r * 0.4;
          float k = smoothstep(0.52, 0.80, n) * smoothstep(0.02, 0.22, vD.y) * rCloud;
          c = mix(c, mix(hor, vec3(1.0), 0.45) * (1.05 + s * 0.35), k);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>`);
    m.needsUpdate = true;
  }

  /** The driver, in this game's own copy of the toon material (the shared one belongs to other screens too). */
  actor(a: ToonActor | null) { const base = toonMaterial(); a?.object.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material === base) m.material = this.toon; }); return a; }
  /** A kart's body: its own material, with the same shading. */
  kart(root: THREE.Object3D) {
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.MeshPhysicalMaterial; if (mat.isMeshPhysicalMaterial && mat.vertexColors && mat !== this.toon) this.sh(mat, { kind: 'kart' }); });
  }

  /** A new track is up: dress it, bake its light and set its mood. `tick` runs the scenery's clock. */
  track(info: TrackInfo, track: Track, statics: THREE.Object3D[], extras: THREE.Object3D[], tick: (t: number) => void) {
    const L = info.look, M = (this.mood = MOODS[info.id]), U = this.U, s = this.scene;
    this.waters = []; this.roads = []; this.trees = []; this.noMirror = []; this.spheres = [];
    for (const g of [...statics, ...extras]) g.traverse((o) => this.patch(o));
    const sunDir = this.sunOff.set(...L.sunOffset).normalize();
    U.rSunDir.value.copy(sunDir);
    U.rRim.value.setHex(M.rim).multiplyScalar(M.rimK * 0.55); U.rRimSun.value.setHex(M.rimSun).multiplyScalar(M.rimK * 0.9);
    U.rFog.value.set(L.fogNear, L.fogFar, M.glowK, Math.min(...track.frames.map((f) => f.p.y)) + M.base);
    U.rFogCol.value.setHex(L.sky.fog); U.rFogSun.value.setHex(M.glow).multiplyScalar(1.12);
    U.rMist.value.set(M.mist[0], 1 / M.mist[1], M.mist[2], M.mist[3]);
    // the widest water is the one that ripples light and mirrors
    let area = 0, wy = -999;
    for (const w of this.waters) { const b = new THREE.Box3().setFromObject(w), k = (b.max.x - b.min.x) * (b.max.z - b.min.z); if (k > area) { area = k; wy = b.max.y; } }
    U.rWaterY.value = wy; U.rCaustic.value = wy > -900 ? M.caustic : 0; U.rTranslucent.value = M.translucent; U.rRock.value = M.rock ?? 0;
    U.rWet.value.set(M.wet, M.gloss);
    this.mirrorY = wy; this.roadY = NaN;
    this.exposure = L.exposure;
    // more sun and less fill: shapes read better under the film curve
    this.sun.intensity = L.sunI * M.sun; this.fill.intensity = L.hemiI * M.amb; s.environmentIntensity = L.envI * M.env;
    const movers = new Set<THREE.Object3D>(); for (const g of statics) findMovers(g, tick).forEach((o) => movers.add(o));
    this.baked?.dispose();
    this.baked = bakeTrack(this.r, s, statics, track, sunDir, movers, this.profile.bake, wy);
    U.rBake.value = this.baked.texture; U.rBakeRect.value.copy(this.baked.rect);
    for (const t of this.trees) t.castShadow = this.profile.pcss;
    this.glows(statics);
    this.finish();
  }

  /** Without a post chain the lamps still glow: a soft halo on each (drawn once, one call). */
  private glows(statics: THREE.Object3D[]) {
    if (this.halos) { this.halos.removeFromParent(); this.halos.geometry.dispose(); (this.halos.material as THREE.Material).dispose(); this.halos = null; }
    const pos: number[] = [], col: number[] = [], siz: number[] = [];
    for (const g of statics) g.traverse((o) => { const l = o.userData.lamps as number[][] | undefined; if (l) for (const [x, y, z, r, cr, cg, cb] of l) { pos.push(x, y, z); siz.push(r); col.push(cr, cg, cb); } });
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(siz, 1));
    this.halos = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uH: { value: 600 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      vertexShader: 'attribute float aSize; uniform float uH; varying vec3 vC; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(aSize * uH / max(1.0, -p.z), 160.0); vC = color * smoothstep(220.0, 60.0, -p.z); }',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0, k = max(0.0, 1.0 - d); gl_FragColor = vec4(vC * k * k * k * 0.55, 1.0); }',
    }));
    this.halos.frustumCulled = false; this.halos.visible = !this.profile.post;
    this.halos.onBeforeRender = (r) => { ((this.halos!.material as THREE.ShaderMaterial).uniforms.uH.value = r.domElement.height * 0.9); };
    this.scene.add(this.halos);
  }

  /** The surroundings as every shiny thing reflects them: the real scene around the start, not just the sky. */
  surroundings(at: THREE.Vector3, hide: THREE.Object3D[]): THREE.Texture | null {
    if (!this.profile.post) return null; // drawn off screen it would need every shader a second time: too much for a phone
    const was = hide.map((o) => o.visible), auto = this.r.shadowMap.autoUpdate, tm = this.r.toneMapping;
    hide.forEach((o) => { o.visible = false; });
    this.r.shadowMap.autoUpdate = false;
    const pm = new THREE.PMREMGenerator(this.r);
    const t = ownTexture(pm.fromScene(this.scene, 0, 0.5, 2600, { position: at }));
    pm.dispose();
    this.r.toneMapping = tm; this.r.shadowMap.autoUpdate = auto; this.r.shadowMap.needsUpdate = true;
    hide.forEach((o, i) => { o.visible = was[i]; });
    return t;
  }

  /** The sun follows the race; the shadow map moves in whole texels so its edges do not crawl. */
  follow(p: THREE.Vector3, ahead: THREE.Vector3 | null) {
    const pr = this.profile, off = this.v.copy(this.sunOff).multiplyScalar(110), T = this.sun.target.position.copy(p);
    if (ahead) T.addScaledVector(ahead, pr.reach * 0.5);
    if (pr.shadow) {
      const tx = (pr.reach * 2) / pr.shadow, x = this.a.crossVectors(this.b.set(0, 1, 0), this.sunOff).normalize(), y = this.b.crossVectors(this.sunOff, x);
      const u = T.dot(x), v = T.dot(y);
      T.addScaledVector(x, Math.round(u / tx) * tx - u).addScaledVector(y, Math.round(v / tx) * tx - v);
    }
    this.sun.position.copy(T).add(off);
  }

  /** What is too far from the camera to be worth drawing in the mirror. */
  private far(limit: number) {
    const out: THREE.Object3D[] = [], p = this.cam.position;
    for (const e of this.spheres) {
      if (!e.s) {
        const m = e.o as THREE.InstancedMesh, g = m.geometry;
        if (!m.frustumCulled) { e.s = new THREE.Sphere(new THREE.Vector3(), Infinity); continue; } // (traffic: anywhere on the map)
        if (m.isInstancedMesh) { if (!m.boundingSphere) m.computeBoundingSphere(); } else if (!g.boundingSphere) g.computeBoundingSphere();
        e.s = (m.isInstancedMesh ? m.boundingSphere! : g.boundingSphere!).clone().applyMatrix4(m.matrixWorld);
      }
      if (e.s.center.distanceTo(p) - e.s.radius > limit) out.push(e.o);
    }
    return out;
  }

  /* ------------------------------------------------------------ frame */
  render(dt: number, time: number, speed: number, roadY: number, hide: THREE.Object3D[]) {
    const U = this.U, r = this.r;
    U.rTime.value = time % 1000;
    if (this.mirror && this.mood.mirror) {
      const road = this.mood.mirror === 'road';
      if (road) this.roadY = Number.isFinite(this.roadY) && Math.abs(this.roadY - roadY) < 6 ? this.roadY + (roadY - this.roadY) * Math.min(1, dt * 14) : roadY;
      const y = road ? this.roadY : this.mirrorY;
      this.cam.updateMatrixWorld();
      // (the mirror uses the shadow map of the frame before: none yet right after a change of level)
      if (y > -900 && Number.isFinite(y) && (!this.sun.castShadow || this.sun.shadow.map) && (this.turn++ % this.profile.mirrorEvery === 0 || Math.abs(y - U.rMirrorP.value.x) > 0.6)) { this.shade?.(true); this.mirror.render(r, this.scene, this.cam, y, [...hide, ...this.noMirror, ...this.waters, ...(road ? this.roads : []), ...this.far(this.profile.mirrorFar)]); this.shade?.(false); } // (rippled and at half the size: the plainer karts will do)
    } else U.rMirrorP.value.y = 0;
    if (this.post) { this.post.speed = speed; this.post.render(r, this.scene, this.cam, this.sun, dt); }
    else r.render(this.scene, this.cam);
    this.shade?.(false);
  }

  /** Step down while frames are slow (never up during a visit: a level that comes and goes is worse). */
  govern(dt: number, tm: number, idle: boolean) {
    this.frames.push(dt);
    if (this.frames.length > 90) this.frames.shift();
    if (idle || tm - this.at < 2500 || this.frames.length < 60) return;
    this.at = tm;
    const s = [...this.frames].sort((a, b) => a - b), mid = s[s.length >> 1];
    // a phone that saves battery holds a steady 30: a lower level would change nothing
    if (mid > 0.031 && mid < 0.0355 && s[(s.length * 0.9) | 0] - s[(s.length * 0.1) | 0] < 0.003) return;
    if (mid > 0.024 && this.step < LADDER.length - 1) { this.go(this.step + (mid > 0.045 && this.step < START.light - 1 ? 2 : 1)); this.at = tm + 1200; if (!urlTier()) learnStep(this.gpu, this.step); }
  }

  dispose() { this.post?.dispose(); this.mirror?.dispose(); this.baked?.dispose(); this.toon.dispose(); if (this.halos) { this.halos.geometry.dispose(); (this.halos.material as THREE.Material).dispose(); } }
}
