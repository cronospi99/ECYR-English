/* English Racers — light baked once when a track loads. The still scenery is drawn from above into a
   height map; from it, for every spot of the map: how much sky it sees (ambient occlusion: darker at
   the foot of walls, under trees and stands) and whether the sun reaches it (soft shadows at any
   distance, where the live shadow map does not arrive). Water goes into a mask, so the ripples of
   light only play near it. One texture read per pixel at run time, on every quality level. */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Track } from '../track';

export interface Baked { texture: THREE.Texture; rect: THREE.Vector4; dispose(): void }

const heightMat = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  vertexShader: `varying float vY; void main(){ vec4 p = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
    #endif
    p = modelMatrix * p; vY = p.y; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: 'varying float vY; void main(){ gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }',
});

/** Everything that stays put: no water, sky, sprites, glass sheets or things that move. */
function still(o: THREE.Object3D, movers: Set<THREE.Object3D>) {
  const m = o as THREE.Mesh;
  if (!m.isMesh) return false;
  const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material & { fog?: boolean };
  return !movers.has(o) && !mat.transparent && mat.fog !== false && !m.geometry.getAttribute('aDepth');
}

/** What moves when the scenery's clock runs: compared before and after a tick. */
export function findMovers(group: THREE.Object3D, tick: (t: number) => void) {
  const snap = () => { const s = new Map<THREE.Object3D, string>(); group.updateMatrixWorld(true); group.traverse((o) => { const m = o as THREE.InstancedMesh; if (!m.isMesh) return; const e = o.matrixWorld.elements; s.set(o, [e[0], e[2], e[5], e[12], e[13], e[14]].map((x) => x.toFixed(3)).join() + (m.isInstancedMesh ? ':' + m.instanceMatrix.version : '')); }); return s; };
  tick(0.01);
  const a = snap(); tick(3.7);
  const b = snap(), out = new Set<THREE.Object3D>();
  for (const [o, k] of a) if (b.get(o) !== k) out.add(o);
  return out;
}

export function bakeTrack(r: THREE.WebGLRenderer, scene: THREE.Scene, statics: THREE.Object3D[], track: Track, sun: THREE.Vector3, movers: Set<THREE.Object3D>, N: number, waterY: number): Baked {
  const b = track.box, M = 120, size = Math.min(1700, Math.max(b.x1 - b.x0, b.z1 - b.z0) + M * 2), x0 = (b.x0 + b.x1) / 2 - size / 2, z0 = (b.z0 + b.z1) / 2 - size / 2;
  const opt = { type: THREE.HalfFloatType, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping } as const;
  const H = new THREE.WebGLRenderTarget(N, N, { ...opt, format: THREE.RedFormat }), W = new THREE.WebGLRenderTarget(N >> 1, N >> 1, { ...opt, format: THREE.RedFormat });
  const out = new THREE.WebGLRenderTarget(N, N, { ...opt, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const top = 400;
  // looking straight down, with x to the right and z down the texture's rows (v grows with z)
  const cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 1, 900);
  cam.position.set(x0 + size / 2, top, z0 + size / 2);
  cam.up.set(0, 0, 1); cam.lookAt(x0 + size / 2, 0, z0 + size / 2); cam.updateMatrixWorld();

  const hidden: THREE.Object3D[] = [], set = new Set(statics);
  const hide = (o: THREE.Object3D) => { if (o.visible) { o.visible = false; hidden.push(o); } };
  for (const c of scene.children) if (!set.has(c)) hide(c);
  const waters: THREE.Object3D[] = [], solids: THREE.Object3D[] = [];
  for (const g of statics) g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!(m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite)) return;
    if (m.isMesh && m.userData.water) waters.push(o);
    else if (still(o, movers)) solids.push(o);
    else hide(o);
  });
  const mat = heightMat(), keep = { rt: r.getRenderTarget(), auto: r.shadowMap.autoUpdate, need: r.shadowMap.needsUpdate, bg: scene.background, env: scene.environment, fog: scene.fog, a: r.getClearAlpha() }, clear = new THREE.Color();
  r.getClearColor(clear);
  scene.overrideMaterial = mat; scene.background = null; scene.fog = null; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
  const draw = (rt: THREE.WebGLRenderTarget, on: THREE.Object3D[], off: THREE.Object3D[]) => {
    const was = [...on, ...off].map((o) => o.visible);
    off.forEach((o) => { o.visible = false; });
    r.setRenderTarget(rt); r.setClearColor(new THREE.Color(-60, 0, 0), 1); r.clear();
    if (on.length) r.render(scene, cam);
    [...on, ...off].forEach((o, i) => { o.visible = was[i]; });
  };
  draw(H, solids, waters);
  draw(W, waters, solids);
  scene.overrideMaterial = null; scene.background = keep.bg; scene.fog = keep.fog;
  for (const o of hidden) o.visible = true;

  const q = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tH: { value: H.texture }, tW: { value: W.texture }, uSize: { value: size }, uSun: { value: sun.clone().normalize() }, uBase: { value: waterY } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tH, tW; uniform float uSize, uBase; uniform vec3 uSun; varying vec2 vUv;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float h = texture2D(tH, vUv).r, ao = 0.0, a0 = hh(vUv * 913.0) * 0.5236;
        // the sky each spot sees: the highest thing in twelve directions, near and further out
        for (int i = 0; i < 12; i++) {
          vec2 d = vec2(cos(a0 + float(i) * 0.5236), sin(a0 + float(i) * 0.5236)); float s = 0.0;
          for (int j = 1; j <= 6; j++) { float r = 0.55 * pow(1.85, float(j)) ; float e = texture2D(tH, vUv + d * r / uSize).r - h - 0.12; s = max(s, e / sqrt(e * e + r * r) * (1.0 - float(j) * 0.09)); }
          ao += clamp(s, 0.0, 1.0);
        }
        ao = pow(1.0 - ao / 12.0, 1.35);
        // the way to the sun, with an edge that softens with the distance to what blocks it
        vec2 sd = normalize(uSun.xz + 1e-4); float up = uSun.y / max(0.05, length(uSun.xz)), lit = 1.0, t = 0.9 + hh(vUv * 417.0) * 0.6;
        for (int i = 0; i < 46; i++) { float e = h + 0.15 + t * up - texture2D(tH, vUv + sd * t / uSize).r; lit = min(lit, 0.5 + e * 7.0 / t); t *= 1.085; t += 0.32; if (lit <= 0.0) break; }
        float w = texture2D(tW, vUv).r;
        gl_FragColor = vec4(h, clamp(ao, 0.0, 1.0), smoothstep(0.0, 1.0, clamp(lit, 0.0, 1.0)), step(h, w) * step(-50.0, w));
      }`,
    depthTest: false, depthWrite: false,
  }));
  r.setRenderTarget(out);
  q.render(r);
  (q.material as THREE.Material).dispose(); q.dispose();
  r.setRenderTarget(keep.rt); r.setClearColor(clear, keep.a); r.shadowMap.autoUpdate = keep.auto; r.shadowMap.needsUpdate = true;
  H.dispose(); W.dispose(); mat.dispose();
  return { texture: out.texture, rect: new THREE.Vector4(x0, z0, 1 / size, 1), dispose: () => out.dispose() };
}
