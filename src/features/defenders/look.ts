/* Shared rendering look of Language Defenders: image-based lighting painted in code, and the
   bloom that makes screens, neon and undead eyes glow. Used by the board and the portraits. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';

export interface EnvPalette { top: number; horizon: number; ground: number; key: number; rim: number; fill: number }

/** A small studio around the scene: gradient sky, a warm key panel, a neon rim strip and a cool fill. */
export function environment(renderer: THREE.WebGLRenderer, p: EnvPalette): THREE.Texture {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(p.top) }, hor: { value: new THREE.Color(p.horizon) }, gnd: { value: new THREE.Color(p.ground) } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; void main(){ float y = normalize(d).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.55)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  }));
  scene.add(sky);
  const panel = (color: number, gain: number, pos: [number, number, number], size: [number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(gain), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(p.key, 7, [7, 9, 6], [7, 7]);
  panel(p.rim, 5, [-9, 4, -7], [5, 9]);
  panel(p.fill, 2.2, [-6, 2, 9], [9, 5]);
  panel(p.rim, 3, [9, 1.5, -8], [3, 6]);
  const gen = new THREE.PMREMGenerator(renderer);
  const tex = gen.fromScene(scene, 0.035).texture;
  gen.dispose();
  scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  return tex;
}

/** Lamps that do not reach a pixel cost it nothing: the lighting of each one is skipped where its light is zero.
 *  The picture is identical; a screen with five lamps is lit about as fast as one with none. */
export function skipDarkLights(fragment: string): string {
  return fragment.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/\bRE_Direct\s*\(\s*directLight/g, 'if ( dot( directLight.color, vec3( 1.0 ) ) > 0.0008 ) $&'));
}
/** The same for a plain material. */
export function frugal<T extends THREE.Material>(m: T): T { m.onBeforeCompile = (sh) => { sh.fragmentShader = skipDarkLights(sh.fragmentShader); }; return m; }

const ACROSS = new THREE.Vector2(1, 0), DOWN = new THREE.Vector2(0, 1);
/** The glow of UnrealBloomPass, kept as a picture of its own instead of painted over the scene. The last step of the
 *  chain adds it, so the full-size picture is written once, and the glow can be reused for a frame or two. */
class Glow extends UnrealBloomPass {
  private quad = new FullScreenQuad();
  get texture(): THREE.Texture { return this.renderTargetsHorizontal[0]!.texture; }
  from(renderer: THREE.WebGLRenderer, source: THREE.Texture): void {
    const q = this.quad, paint = (m: THREE.Material, to: THREE.WebGLRenderTarget) => { q.material = m; renderer.setRenderTarget(to); q.render(renderer); };
    (this.highPassUniforms as Record<string, THREE.IUniform>).tDiffuse!.value = source;
    paint(this.materialHighPassFilter, this.renderTargetBright);
    let input = this.renderTargetBright;
    this.separableBlurMaterials.forEach((m, i) => {
      const u = m.uniforms, across = this.renderTargetsHorizontal[i]!, down = this.renderTargetsVertical[i]!;
      u.colorTexture!.value = input.texture; u.direction!.value = ACROSS; paint(m, across);
      u.colorTexture!.value = across.texture; u.direction!.value = DOWN; paint(m, down);
      input = down;
    });
    const c = this.compositeMaterial.uniforms;
    c.bloomStrength!.value = this.strength; c.bloomRadius!.value = this.radius;
    paint(this.compositeMaterial, this.renderTargetsHorizontal[0]!);
  }
  override dispose(): void { super.dispose(); this.quad.dispose(); }
}

const QUAD = 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/** What the screen shows of a point: the scene plus its glow, tone-mapped (READY: that is already done). */
const SEEN = `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse, tGlow; uniform float glow, t;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  vec3 seen(vec2 p){
    #ifdef READY
      return texture2D(tDiffuse, p).rgb;
    #else
      return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse, p).rgb + texture2D(tGlow, p).rgb * glow), 1.0)).rgb;
    #endif
  }`;
/** The final grade: a soft vignette, a hint of colour fringing at the edges and fine film grain. */
const GRADE = `float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
  void main(){
    vec2 d = vUv - 0.5; float r = dot(d, d);
    vec2 o = d * r * 0.006;
    vec3 c = vec3(seen(vUv + o).r, seen(vUv).g, seen(vUv - o).b);
    c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.12);       // a little more colour
    c = (c - 0.5) * 1.05 + 0.5;                                      // a little more contrast
    c *= 1.0 - smoothstep(0.18, 0.62, r) * 0.42;                     // vignette
    c += (h(vUv * 900.0) - 0.5) * 0.028;                             // grain
    gl_FragColor = vec4(c, 1.0);
  }`;

export interface Post {
  render(): void; setSize(w: number, h: number): void; dispose(): void; bloom: UnrealBloomPass;
  /** No glow and no grade: just the scene with clean edges. */
  plain: boolean;
  /** Work for slow devices to skip, never at the cost of the picture's size: how finely edges are smoothed (samples)
   *  and every how many frames the glow is worked out again. */
  ease(samples: number, glowEvery: number): void;
}

/** Bloom + tone mapping + grade, always at the full size of the screen.
 *  `light` (phones and tablets): no multisampled half-float targets, which cost about four
 *  times the memory and are what iOS drops first (the WebGL context is lost and the game turns
 *  black); a cheap FXAA pass smooths the edges instead. */
export function post(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, strength = 0.34, light = false): Post {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: light ? 0 : 4 });
  const bloom = new Glow(new THREE.Vector2(size.x, size.y), strength, 0.45, 1.0);
  const uniforms = { tDiffuse: { value: null as THREE.Texture | null }, tGlow: { value: bloom.texture }, glow: { value: 1 }, t: { value: 0 }, toneMappingExposure: { value: 1 } };
  const step = (fragmentShader: string, ready = false) => new THREE.RawShaderMaterial({ uniforms, defines: ready ? { READY: '' } : {}, vertexShader: QUAD, fragmentShader: SEEN + fragmentShader, depthTest: false, depthWrite: false });
  const full = step(GRADE), flat = step('void main(){ gl_FragColor = vec4(seen(vUv), 1.0); }'), graded = light ? step(GRADE, true) : null;
  const fxaa = light ? new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms), vertexShader: FXAAShader.vertexShader, fragmentShader: FXAAShader.fragmentShader, depthTest: false, depthWrite: false }) : null;
  const pages = light ? [0, 1].map(() => new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false })) : [];
  const quad = new FullScreenQuad();
  const paint = (m: THREE.Material, from: THREE.Texture, to: THREE.WebGLRenderTarget | null) => {
    (m as THREE.ShaderMaterial).uniforms.tDiffuse!.value = from;
    quad.material = m; renderer.setRenderTarget(to); quad.render(renderer);
  };
  let every = 1, tick = 0;
  const api: Post = {
    plain: false,
    bloom,
    render() {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
      uniforms.t.value = (performance.now() % 1000) / 1000;
      uniforms.glow.value = api.plain ? 0 : 1;
      if (!api.plain && tick++ % every === 0) bloom.from(renderer, target.texture);
      if (fxaa && graded) {
        paint(flat, target.texture, pages[0]!);
        paint(fxaa, pages[0]!.texture, api.plain ? null : pages[1]!);
        if (!api.plain) paint(graded, pages[1]!.texture, null);
      } else paint(api.plain ? flat : full, target.texture, null);
    },
    setSize() {
      renderer.getDrawingBufferSize(size);
      for (const p of [target, ...pages]) p.setSize(size.x, size.y);
      bloom.setSize(size.x, size.y);
      fxaa?.uniforms.resolution!.value.set(1 / Math.max(1, size.x), 1 / Math.max(1, size.y));
      tick = 0;
    },
    ease(samples, glowEvery) {
      every = Math.max(1, glowEvery); tick = 0;
      const n = light ? 0 : samples;
      if (target.samples !== n) { target.samples = n; target.dispose(); }
    },
    dispose() { for (const o of [target, bloom, full, flat, graded, fxaa, quad, ...pages]) o?.dispose(); },
  };
  api.setSize(size.x, size.y);
  return api;
}
