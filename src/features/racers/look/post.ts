/* English Racers — the picture's finish: HDR target with smooth edges, then
     · `high`: screen-space ambient occlusion and light shafts through the shadow map (half size,
       smoothed following the depth);
     · emissive bloom: only what is brighter than white, spread over five shrinking copies;
     · the speed blur at the edges, a light grade per track, ACES filmic tone mapping, a soft
       vignette and a trace of noise so skies do not band. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Profile } from './quality';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra }));
const u = (q: FullScreenQuad) => (q.material as THREE.ShaderMaterial).uniforms;

/** Grade and tone curve, also used by the level without a post chain (through three's own ACES). */
export interface Finish { exposure: number; bloom: [number, number]; saturation: number; warmth: THREE.Color; shade: THREE.Color; shafts: number; shaftCol: THREE.Color; vignette: number }

export class Post {
  readonly scene: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private half: THREE.WebGLRenderTarget | null = null; private half2: THREE.WebGLRenderTarget | null = null;
  private down: FullScreenQuad; private up: FullScreenQuad; private last: FullScreenQuad;
  private ao: FullScreenQuad | null = null; private smooth: FullScreenQuad | null = null;
  /** Speed blur (0 = none). */
  speed = 0;
  private t = 0;

  constructor(p: Profile) {
    this.scene = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: p.msaa });
    if (p.ssao) { this.scene.depthTexture = new THREE.DepthTexture(8, 8, THREE.UnsignedIntType); }
    for (let i = 0; i < 5; i++) this.mips.push(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first, knee; varying vec2 vUv;
      vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.0)); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(knee * 0.82, knee * 1.5, l); c /= 1.0 + l * 0.12; } return c; }
      void main(){ gl_FragColor = vec4(g(vec2(0.0)) * 0.28 + (g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0))) * 0.18, 1.0); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 }, knee: { value: 1 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
        c += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
        c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb;
        gl_FragColor = vec4(c / 16.0 * k, 1.0); }`,
    { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    if (p.ssao) {
      this.half = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false, type: THREE.HalfFloatType }); this.half2 = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false, type: THREE.HalfFloatType });
      this.ao = pass(`uniform highp sampler2D tD; uniform highp sampler2D tS; uniform mat4 iP, iV, sM; uniform vec2 px; uniform vec3 eye, sun; uniform float t, near, far, shafts; varying vec2 vUv;
                float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        vec3 at(vec2 uv){ uv = (floor(uv / px) + 0.5) * px; vec4 p = iP * vec4(vec3(uv, texture2D(tD, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
        void main(){
          vec2 uv0 = (floor(vUv / px + 0.25) + 0.5) * px; float d = texture2D(tD, uv0).r; vec3 P = at(uv0); float n = ign(gl_FragCoord.xy), ao = 0.0, sh = 0.0;
          if (d < 0.99999 && -P.z < 90.0) {
            vec3 r = at(uv0 + vec2(px.x, 0.0)) - P, l = P - at(uv0 - vec2(px.x, 0.0)), u = at(uv0 + vec2(0.0, px.y)) - P, b = P - at(uv0 - vec2(0.0, px.y));
            vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
            float R = clamp(-P.z * 0.10, 0.28, 1.6), s = R / (-P.z) * 0.85;
            for (int i = 0; i < 10; i++) {
              float a = (float(i) + n) * 2.39996, q = (float(i) + 0.6) / 10.0; vec2 o = vec2(cos(a), sin(a)) * q * s * vec2(px.x / px.y, 1.0);
              vec2 w = uv0 + o; if (w.x < 0.0 || w.y < 0.0 || w.x > 1.0 || w.y > 1.0) continue; vec3 v = at(w) - P; float dd = dot(v, v), k = max(0.0, dot(v, N) - 0.012 * -P.z * 0.12 - 0.012);
              ao += k / sqrt(dd + 0.001) * smoothstep(R * 1.9, R * 0.4, sqrt(dd));
            }
            ao = clamp(ao / 10.0 * 2.1, 0.0, 1.0) * smoothstep(90.0, 50.0, -P.z);
          }
          if (shafts > 0.0) { // steps from the eye through the air: lit or in shadow
            vec3 W = (iV * vec4(P, 1.0)).xyz, D = W - eye; float L = length(D); D /= L; L = min(L, 42.0);
            for (int i = 0; i < 10; i++) {
              vec4 q = sM * vec4(eye + D * L * (float(i) + n) / 10.0, 1.0); vec3 c = q.xyz / q.w; vec2 e = min(c.xy, 1.0 - c.xy);
              sh += min(e.x, e.y) > 0.0 && texture2D(tS, c.xy).r < c.z - 0.0006 ? 0.0 : 1.0;
            }
            sh = sh / 10.0 * L / 42.0 * (0.05 + pow(max(dot(D, sun), 0.0), 5.0));
          }
          gl_FragColor = vec4(1.0 - ao, sh, log2(max(-P.z, 0.1)), 1.0);
        }`,
      { tD: { value: null }, tS: { value: null }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, sM: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, eye: { value: new THREE.Vector3() }, sun: { value: new THREE.Vector3() }, t: { value: 0 }, near: { value: 0.1 }, far: { value: 100 }, shafts: { value: 0 } });
      this.smooth = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main(){ vec4 c = texture2D(t, vUv); vec2 s = vec2(0.0); float w = 0.0;
          for (int y = -2; y <= 1; y++) for (int x = -2; x <= 1; x++) { vec4 q = texture2D(t, vUv + (vec2(x, y) + 0.5) * px); float k = 1.0 / (0.03 + abs(q.b - c.b)); s += q.rg * k; w += k; }
          gl_FragColor = vec4(s / w, c.b, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    }
    this.last = pass(`#include <common>
      uniform sampler2D t, tB; uniform vec2 px; uniform float speed, bloom, sat, vig, time, shafts; uniform vec3 warm, shade, shaftCol; varying vec2 vUv;
      ${p.ssao ? 'uniform sampler2D tA;' : ''}
      vec3 fit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      // ACES filmic: the film curve of the cinema standard (Stephen Hill's fit, as three uses)
      vec3 aces(vec3 c){
        const mat3 A = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 B = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        return clamp(B * fit(A * (c * toneMappingExposure / 0.6)), 0.0, 1.0);
      }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      void main(){
        vec2 d = vUv - vec2(0.5, 0.56); float r = length(d), m = smoothstep(0.12, 0.62, r);
        vec3 c = texture2D(t, vUv).rgb;
        if (speed > 0.0) { vec3 a = c; float w = 1.0; for (int i = 1; i <= 7; i++) { float k = float(i) / 7.0, wi = 1.0 - k * 0.6; a += texture2D(t, vUv - d * speed * m * k * 9.0).rgb * wi; w += wi; } c = mix(c, a / w, m); }
        ${p.ssao ? 'vec2 A = texture2D(tA, vUv).rg; float lum0 = max(c.r, max(c.g, c.b)); c *= mix(A.r, 1.0, smoothstep(1.1, 2.4, lum0)); c += shaftCol * A.g * shafts;' : ''}
        c += texture2D(tB, vUv).rgb * bloom;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(mix(vec3(l), c, sat), 0.0) * mix(shade, warm, smoothstep(0.02, 0.7, l));
        c = 0.18 * pow(c / 0.18, vec3(1.12));
        c *= 1.0 - vig * smoothstep(0.35, 0.95, r);
        c = aces(c);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (hash(vUv * 917.0) - 0.5) / 255.0;
      }`,
    { t: { value: null }, tB: { value: null }, tA: { value: null }, px: { value: new THREE.Vector2() }, speed: { value: 0 }, bloom: { value: 0.4 }, sat: { value: 1 }, vig: { value: 0.2 }, time: { value: 0 }, shafts: { value: 0 }, warm: { value: new THREE.Color(1, 1, 1) }, shade: { value: new THREE.Color(1, 1, 1) }, shaftCol: { value: new THREE.Color() }, toneMappingExposure: { value: 1 } }, { toneMapped: false });
    (this.last.material as THREE.ShaderMaterial).fragmentShader = 'uniform float toneMappingExposure;\n' + (this.last.material as THREE.ShaderMaterial).fragmentShader;
  }

  /** Size in device pixels. */
  size(w: number, h: number) {
    this.scene.setSize(w, h);
    let a = w >> 1, b = h >> 1;
    this.half?.setSize(Math.max(2, a), Math.max(2, b)); this.half2?.setSize(Math.max(2, a), Math.max(2, b));
    // (the first copy is a quarter of the screen: the glow is wide, nobody sees its pixels)
    a >>= 1; b >>= 1;
    for (const m of this.mips) { m.setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }
  }

  finish(f: Finish) {
    const v = u(this.last);
    v.toneMappingExposure.value = f.exposure; v.bloom.value = f.bloom[0]; u(this.down).knee.value = f.bloom[1]; v.sat.value = f.saturation; v.vig.value = f.vignette;
    v.warm.value.copy(f.warmth); v.shade.value.copy(f.shade); v.shafts.value = f.shafts; v.shaftCol.value.copy(f.shaftCol);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, sun: THREE.DirectionalLight, dt: number) {
    this.t += dt;
    const auto = r.autoClear; r.autoClear = true;
    r.setRenderTarget(this.scene); r.render(scene, cam);
    const W = this.scene.width, H = this.scene.height;
    if (this.ao && this.half && this.half2 && this.smooth) {
      const v = u(this.ao), map = sun.castShadow ? sun.shadow.map?.depthTexture ?? null : null;
      v.tD.value = this.scene.depthTexture; v.tS.value = map; v.iP.value.copy(cam.projectionMatrixInverse); v.iV.value.copy(cam.matrixWorld); v.sM.value.copy(sun.shadow.matrix);
      v.px.value.set(1 / W, 1 / H); v.eye.value.copy(cam.position); v.sun.value.copy(sun.position).sub(sun.target.position).normalize(); v.shafts.value = map ? u(this.last).shafts.value : 0;
      r.setRenderTarget(this.half); this.ao.render(r);
      const s = u(this.smooth); s.t.value = this.half.texture; s.px.value.set(1 / this.half.width, 1 / this.half.height);
      r.setRenderTarget(this.half2); this.smooth.render(r);
      u(this.last).tA.value = this.half2.texture;
    }
    let src: THREE.WebGLRenderTarget = this.scene;
    const d = u(this.down);
    for (let i = 0; i < this.mips.length; i++) { d.t.value = src.texture; d.px.value.set((i ? 1 : 1.5) / src.width, (i ? 1 : 1.5) / src.height); d.first.value = i ? 0 : 1; r.setRenderTarget(this.mips[i]); this.down.render(r); src = this.mips[i]; }
    const k = u(this.up);
    r.autoClear = false;
    for (let i = this.mips.length - 1; i > 0; i--) { k.t.value = this.mips[i].texture; k.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); k.k.value = 0.95; r.setRenderTarget(this.mips[i - 1]); this.up.render(r); }
    r.autoClear = auto;
    const v = u(this.last);
    v.t.value = this.scene.texture; v.tB.value = this.mips[0].texture; v.px.value.set(1 / W, 1 / H); v.speed.value = this.speed > 0.0004 ? this.speed : 0; v.time.value = this.t % 7;
    r.setRenderTarget(null); this.last.render(r);
  }

  dispose() {
    this.scene.depthTexture?.dispose(); this.scene.dispose(); this.mips.forEach((m) => m.dispose()); this.half?.dispose(); this.half2?.dispose();
    for (const q of [this.down, this.up, this.last, this.ao, this.smooth]) if (q) { (q.material as THREE.Material).dispose(); q.dispose(); }
  }
}
