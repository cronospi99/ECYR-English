import * as THREE from "three";
import { GRADE_GLSL, gradeUniform, installGrade, packGrade, picture, type GradeValues } from "./grade";

/**
 * How a frame reaches the screen (rewritten Dec 2026 for a tight budget; the look of the grade
 * is documented in `core/grade.ts`).
 *
 * The old chain drew into a multisampled half-float target and then ran eighteen full-screen
 * passes on every tier (UnrealBloom's twelve blurs, an output pass, a grade that read its input
 * up to seventeen times). On an integrated GPU that alone was more than the city. Now:
 *
 *  - **direct**: the scene is drawn straight into the canvas, with the browser's own MSAA. Every
 *    material finishes the picture itself (grade.ts). Zero passes, zero targets of ours.
 *  - **hdr**: the scene is drawn into a half-float target; a light bloom works on a sixteenth of
 *    the pixels (four steps down, three up) and one composite pass does everything else.
 *
 * What the lens effects of the old grade gave is now part of the world: the sun's flare lives in
 * the sky shader and the lamps have halos of their own (world/halos.ts), so both survive on a phone.
 */

export interface PostOptions {
  /** Straight to the canvas, no targets. */
  direct: boolean;
  samples: number;
  bloom: boolean;
}

export interface Post {
  /** The old composer's face: tests and tools ask it for a frame. */
  composer: { render(dt?: number): void };
  grade: { uniforms: GradeValues };
  readonly direct: boolean;
  /** Where the scene is being drawn: null is the canvas. */
  readonly target: THREE.WebGLRenderTarget | null;
  /** Draw one frame. */
  render(): void;
  configure(o: PostOptions): void;
  setSize(width: number, height: number): void;
  /** 0 = paper white, 1 = fully graded scene. */
  setTransition(value: number): void;
  /** 0 = broad daylight, 1 = deep night. */
  setMood(night: number): void;
  /** Switch the bloom off and on (hdr only; `ao` is kept for callers of the old signature). */
  setEffects(ao: boolean, bloom: boolean): void;
  /** Per frame, before rendering: hands the grade to the shaders. */
  prepare(dt: number): void;
  /** 0..1 radial speed blur (taxi turbo). Only where there is a composite pass to do it. */
  setSpeedBlur(amount: number): void;
  dispose(): void;
}

/** Where the sun is and how much of it there is; the environment keeps it current. */
export const sunState = { dir: new THREE.Vector3(0, 1, 0), strength: 0 };

/** The grade at noon and the grade at midnight; every hour is between them. */
const MOOD = {
  day: { lift: new THREE.Color("#3b3550"), gain: new THREE.Color("#fff3da"), overlay: 0.045, saturation: 1.02, contrast: 1.13, warmth: 0.05 },
  night: { lift: new THREE.Color("#131a33"), gain: new THREE.Color("#e8e2e6"), overlay: 0.012, saturation: 0.94, contrast: 1.2, warmth: -0.06 },
} as const;

const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** Bloom: down with four bilinear taps (the first one keeps only what is brighter than white),
 *  up with a tent; each level adds itself to the one above. */
const DOWN = /* glsl */ `
  uniform sampler2D tMap; uniform vec2 uTexel; uniform float uThreshold; uniform float uFirst; varying vec2 vUv;
  void main() {
    vec3 a = texture2D( tMap, vUv + uTexel * vec2( -1.0, -1.0 ) ).rgb, b = texture2D( tMap, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb;
    vec3 c = texture2D( tMap, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb, d = texture2D( tMap, vUv + uTexel * vec2( 1.0, 1.0 ) ).rgb;
    if ( uFirst > 0.5 ) {
      // each tap weighed by its own brightness: a single hot pixel must not flicker as it moves
      const vec3 L = vec3( 0.2126, 0.7152, 0.0722 );
      vec4 w = 1.0 / ( 1.0 + vec4( dot( a, L ), dot( b, L ), dot( c, L ), dot( d, L ) ) );
      vec3 col = ( a * w.x + b * w.y + c * w.z + d * w.w ) / ( w.x + w.y + w.z + w.w );
      float l = dot( col, L );
      gl_FragColor = vec4( min( col * smoothstep( uThreshold, uThreshold + 0.6, l ), vec3( 24.0 ) ), 1.0 );
    } else gl_FragColor = vec4( ( a + b + c + d ) * 0.25, 1.0 );
  }`;
const UP = /* glsl */ `
  uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
  void main() {
    vec3 c = texture2D( tMap, vUv ).rgb * 4.0;
    c += ( texture2D( tMap, vUv + vec2( uTexel.x, 0.0 ) ).rgb + texture2D( tMap, vUv - vec2( uTexel.x, 0.0 ) ).rgb
         + texture2D( tMap, vUv + vec2( 0.0, uTexel.y ) ).rgb + texture2D( tMap, vUv - vec2( 0.0, uTexel.y ) ).rgb ) * 2.0;
    c += texture2D( tMap, vUv + uTexel ).rgb + texture2D( tMap, vUv - uTexel ).rgb
       + texture2D( tMap, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb + texture2D( tMap, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb;
    gl_FragColor = vec4( c / 16.0, 1.0 );
  }`;
/** The one full-screen pass of the hdr path: bloom, speed blur, tone curve, sRGB, grade. */
const FINAL = /* glsl */ `
  uniform sampler2D tMap; uniform sampler2D tBloom; uniform float uBloom; uniform float uRadial; uniform float toneMappingExposure;
  varying vec2 vUv;
  ${GRADE_GLSL}
  float dwHash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  vec3 aces( vec3 color ) {
    const mat3 I = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 );
    const mat3 O = mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 );
    color = I * ( color * toneMappingExposure / 0.6 );
    vec3 a = color * ( color + 0.0245786 ) - 0.000090537, b = color * ( 0.983729 * color + 0.4329510 ) + 0.238081;
    return clamp( O * ( a / b ), 0.0, 1.0 );
  }
  void main() {
    vec3 c = texture2D( tMap, vUv ).rgb;
    if ( uRadial > 0.001 ) {
      vec2 dir = ( vUv - 0.5 ) * uRadial * 0.012; float j = dwHash( gl_FragCoord.xy );
      vec3 acc = c;
      for ( int i = 1; i < 6; i++ ) acc += texture2D( tMap, vUv - dir * ( float( i ) + j ) ).rgb;
      c = mix( c, acc / 6.0, smoothstep( 0.08, 0.5, length( vUv - 0.5 ) ) );
    }
    c += texture2D( tBloom, vUv ).rgb * uBloom;
    c = aces( c );
    c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
    c = dwGrade( c );
    gl_FragColor = vec4( c + ( dwHash( gl_FragCoord.xy ) - 0.5 ) / 255.0, 1.0 ); // half a step of dither: no bands in the sky
  }`;

const LEVELS = 4;

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, options: PostOptions): Post {
  installGrade();
  let opt = { ...options };
  let target: THREE.WebGLRenderTarget | null = null;
  let bloomAllowed = options.bloom, strength = 0.3;
  const levels: THREE.WebGLRenderTarget[] = [];
  const size = new THREE.Vector2();

  const values: GradeValues = {
    uLift: { value: new THREE.Color("#3b3550") }, uLiftAmount: { value: 0.04 }, uGain: { value: new THREE.Color("#fff3da") },
    uOverlayAmount: { value: 0.045 }, uSaturation: { value: 1.02 }, uContrast: { value: 1.13 }, uWarmth: { value: 0.05 },
    uTransition: { value: 1 }, uVignette: { value: 0.32 },
  };

  // one triangle over the screen: no seam down the middle, and a single draw
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  black.needsUpdate = true;
  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, additive = false) => {
    const m = new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, transparent: additive, blending: additive ? THREE.AdditiveBlending : THREE.NoBlending });
    const mesh = new THREE.Mesh(tri, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    return { mesh, u: m.uniforms, m };
  };
  const down = pass(DOWN, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.35 }, uFirst: { value: 0 } });
  const up = pass(UP, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, true);
  const final = pass(FINAL, { tMap: { value: null }, tBloom: { value: black }, uBloom: { value: 0 }, uRadial: { value: 0 }, toneMappingExposure: { value: 1 }, dwG: gradeUniform });

  const drop = () => { target?.dispose(); target = null; for (const l of levels) l.dispose(); levels.length = 0; };
  const build = () => {
    drop();
    picture.direct = opt.direct;
    if (opt.direct) return;
    renderer.getDrawingBufferSize(size);
    target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: opt.samples });
    for (let i = 0; i < LEVELS; i++) levels.push(new THREE.WebGLRenderTarget(Math.max(1, size.x >> (i + 2)), Math.max(1, size.y >> (i + 2)), { type: THREE.HalfFloatType, depthBuffer: false }));
  };
  build();

  const draw = (p: { mesh: THREE.Mesh }, to: THREE.WebGLRenderTarget | null) => { renderer.setRenderTarget(to); renderer.render(p.mesh, flat); };
  const runBloom = () => {
    const auto = renderer.autoClear; renderer.autoClear = false;
    let from = target!;
    for (let i = 0; i < LEVELS; i++) {
      down.u.tMap.value = from.texture; (down.u.uTexel.value as THREE.Vector2).set(1 / from.width, 1 / from.height); down.u.uFirst.value = i === 0 ? 1 : 0;
      draw(down, levels[i]); from = levels[i];
    }
    for (let i = LEVELS - 1; i > 0; i--) {
      up.u.tMap.value = levels[i].texture; (up.u.uTexel.value as THREE.Vector2).set(1 / levels[i].width, 1 / levels[i].height);
      draw(up, levels[i - 1]);
    }
    renderer.autoClear = auto;
  };

  const render = () => {
    if (!target) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    // the passes have nothing to do with the sun's map
    const live = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    if (bloomAllowed) runBloom();
    final.u.tMap.value = target.texture;
    final.u.tBloom.value = bloomAllowed ? levels[0].texture : black;
    final.u.uBloom.value = bloomAllowed ? strength : 0;
    final.u.toneMappingExposure.value = renderer.toneMappingExposure;
    draw(final, null);
    renderer.shadowMap.autoUpdate = live;
  };

  return {
    composer: { render },
    grade: { uniforms: values },
    get direct() { return !target; },
    get target() { return target; },
    render,
    configure(next) {
      const same = next.direct === opt.direct && next.samples === opt.samples;
      opt = { ...next }; bloomAllowed = next.bloom;
      if (!same) build();
    },
    setSize() {
      if (!target) return;
      renderer.getDrawingBufferSize(size);
      if (size.x === target.width && size.y === target.height) return;
      target.setSize(size.x, size.y);
      for (let i = 0; i < LEVELS; i++) levels[i].setSize(Math.max(1, size.x >> (i + 2)), Math.max(1, size.y >> (i + 2)));
    },
    setEffects(_ao, bloom) { bloomAllowed = bloom; },
    prepare() {
      renderer.getDrawingBufferSize(size);
      packGrade(values, (scene.fog as THREE.Fog | null)?.color ?? null, size.x, size.y);
    },
    setSpeedBlur(amount) { final.u.uRadial.value = THREE.MathUtils.clamp(amount, 0, 1); },
    setTransition(value) { values.uTransition.value = value; },
    setMood(night) {
      const t = THREE.MathUtils.clamp(night, 0, 1), lerp = THREE.MathUtils.lerp;
      values.uLift.value.copy(MOOD.day.lift).lerp(MOOD.night.lift, t);
      values.uGain.value.copy(MOOD.day.gain).lerp(MOOD.night.gain, t);
      values.uOverlayAmount.value = lerp(MOOD.day.overlay, MOOD.night.overlay, t);
      values.uSaturation.value = lerp(MOOD.day.saturation, MOOD.night.saturation, t);
      values.uContrast.value = lerp(MOOD.day.contrast, MOOD.night.contrast, t);
      values.uWarmth.value = lerp(MOOD.day.warmth, MOOD.night.warmth, t);
      // by day only what is far brighter than white blooms (the sun and its glints); by night the lamps too
      const glow = THREE.MathUtils.smoothstep(t, 0.35, 0.9);
      strength = 0.16 + 0.5 * glow;
      down.u.uThreshold.value = lerp(2.2, 0.85, glow);
    },
    dispose() { drop(); tri.dispose(); black.dispose(); down.m.dispose(); up.m.dispose(); final.m.dispose(); },
  };
}
