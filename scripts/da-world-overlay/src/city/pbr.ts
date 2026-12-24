/**
 * Physically based finish for the Kenney kits (ECYR rebuild).
 *
 * The kits ship one colour atlas and nothing else: no roughness, no metalness,
 * no normals beyond the flat faces. Everything here is derived, so the art and
 * the draw calls stay exactly what they were:
 *
 *  1. A "surface atlas" is painted from the colour atlas on a canvas. Each texel
 *     is classified — glass, dark metal (frames, rails, AC units), foliage,
 *     brick and tile, plain wall — and given a roughness (G) and a metalness (B).
 *     Windows become smooth and mirror the sky through the environment map; walls
 *     stay matte; frames get a dull sheen. One extra texture per atlas.
 *  2. A world-space detail pass, injected into the standard shader: a fine grain
 *     and soft weathering blotches perturb the normal and the roughness, and the
 *     foot of every wall darkens a little where it meets the ground (cheap contact
 *     occlusion). It is computed from the world position, so no UVs are needed,
 *     and it fades out with distance so far facades never shimmer.
 */
import {
  CanvasTexture,
  NearestFilter,
  MeshStandardMaterial,
  NoColorSpace,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { injectSurface, SURFACE } from './surfaces';

export type SurfaceKind = 'building' | 'car' | 'prop';

/**
 * Rooms behind the glass (ECYR rebuild).
 *
 * "Interior mapping": every window of every building looks into a real room —
 * floor, ceiling, side walls and a back wall in perspective, with its own
 * wallpaper, a parquet floor, blinds half down in some, a desk or a sofa
 * against the back wall — without a single extra triangle. The city is cut
 * into a grid of rooms in world space; for each glass pixel the view ray is
 * continued into its room and the first wall it meets is shaded. The glass
 * itself stays glass: at a glance you see the room, at a grazing angle the
 * street reflected in it (Fresnel). After dark a share of the rooms have the
 * lights on, each its own warm or cool tint.
 */
export const interiorUniforms = { uDwNight: { value: 0 } };

export const INTERIOR_GLSL = /* glsl */ `
  uniform float uDwNight;
  float dwGlass = 0.0;
  float dwRoomLit = 0.0;
  vec3 dwRoomTint = vec3(1.0);
  float dwH1(vec3 c) { return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  vec3 dwInterior(vec3 p, vec3 n) {
    vec3 S = vec3(1.6, 1.15, 1.6);
    vec3 rd = normalize(p - cameraPosition);
    vec3 q = p - n * 0.003;
    vec3 cell = floor(q / S);
    vec3 lo = cell * S, hi = lo + S;
    vec3 t1 = (lo - q) / rd, t2 = (hi - q) / rd;
    vec3 tf = max(t1, t2);
    float t = min(min(tf.x, tf.y), tf.z);
    vec3 h = q + rd * t;
    vec3 u = clamp((h - lo) / S, 0.0, 1.0);
    float r = dwH1(cell), r2 = fract(r * 7.31), r3 = fract(r * 13.7);
    vec3 paper = mix(vec3(0.86, 0.82, 0.74), vec3(0.62, 0.7, 0.78), r2);
    paper = mix(paper, vec3(0.83, 0.66, 0.58), step(0.72, r3));
    vec3 col;
    bool horiz = tf.y <= tf.x && tf.y <= tf.z;
    if (horiz && rd.y < 0.0) {
      // parquet
      float plank = fract((abs(n.x) > 0.5 ? u.z : u.x) * 9.0);
      col = mix(vec3(0.42, 0.29, 0.19), vec3(0.52, 0.37, 0.24), step(0.5, fract(floor((abs(n.x) > 0.5 ? u.z : u.x) * 9.0) * 0.37))) * (0.9 + 0.1 * smoothstep(0.0, 0.08, plank));
    } else if (horiz) {
      col = vec3(0.93, 0.92, 0.9);
      // a ceiling lamp in the middle of the room
      col += vec3(1.0, 0.85, 0.6) * smoothstep(0.12, 0.0, length(u.xz - 0.5)) * 0.6;
    } else {
      col = paper;
      // the back wall: a picture, or a desk / sofa block along the floor
      bool back = (abs(n.x) > 0.5) ? (tf.x <= tf.z) : (tf.z <= tf.x);
      if (back) {
        vec2 w = abs(n.x) > 0.5 ? vec2(u.z, u.y) : vec2(u.x, u.y);
        if (r3 < 0.5) col = mix(col, mix(vec3(0.25, 0.32, 0.45), vec3(0.6, 0.3, 0.25), r2), step(abs(w.x - 0.5), 0.33) * step(w.y, 0.36) * step(0.08, w.y));
        else col = mix(col, vec3(0.2, 0.22, 0.26), step(abs(w.x - 0.4), 0.18) * step(abs(w.y - 0.6), 0.14));
      }
    }
    // light falls off towards the back of the room
    col *= mix(1.0, 0.5, clamp(t / (S.x * 1.4), 0.0, 1.0));
    // blinds: half the rooms have them partly down
    float fy = fract(q.y / S.y);
    float cover = step(0.5, r2) * (0.25 + 0.5 * r3);
    if (fy > 1.0 - cover) {
      float slat = 0.85 + 0.15 * step(0.5, fract(fy * 38.0));
      col = vec3(0.86, 0.84, 0.78) * slat;
    }
    dwRoomLit = step(0.42, fract(r * 3.7));
    dwRoomTint = mix(vec3(1.0, 0.78, 0.5), vec3(0.85, 0.92, 1.0), step(0.75, r2));
    return col;
  }
`;

function injectInteriors(shader: WebGLProgramParametersWithUniforms): void {
  Object.assign(shader.uniforms, interiorUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', INTERIOR_GLSL + '\nvoid main() {')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       #ifdef USE_ROUGHNESSMAP
         {
           vec3 nW = normalize(vDwSN) * (gl_FrontFacing ? 1.0 : -1.0);
           float gl = 1.0 - step(0.06, texture2D(roughnessMap, vRoughnessMapUv).g);
           dwGlass = gl * (1.0 - step(0.4, abs(nW.y)));
           if (dwGlass > 0.5) diffuseColor.rgb = dwInterior(vDwSW, nW);
         }
       #endif`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `#include <metalnessmap_fragment>
       if (dwGlass > 0.5) metalnessFactor = 0.12;`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       if (dwGlass > 0.5) {
         totalEmissiveRadiance *= mix(0.06, 1.35, dwRoomLit) * dwRoomTint;
         totalEmissiveRadiance += diffuseColor.rgb * dwRoomTint * dwRoomLit * uDwNight * 0.9;
       }`,
    );
}

const surfaceAtlases = new Map<string, CanvasTexture>();

/** What a palette colour is made of: roughness, metalness and its real surface (surfaces.ts, or -1). */
export function classify(r: number, g: number, b: number, kind: SurfaceKind, out: { rough: number; metal: number; layer: number }): void {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const sat = max ? (max - min) / max : 0;
  let rough = 0.82, metal = 0;
  // ECYR rebuild: which real surface the texel is (surfaces.ts), +1; 0 is none.
  let layer: number = kind === 'building' ? (sat < 0.14 && lum > 0.25 && lum < 0.7 ? SURFACE.concrete : SURFACE.plaster) : -1;
  const darkGlass = kind === 'building' && b > r + 12 && b > g + 8 && lum < 0.4 && lum > 0.22;
  if ((b > r + 55 && b > g + 30) || darkGlass) {
    // glass: smooth, and a little metallic so it takes the sky's colour
    rough = 0.035; metal = kind === 'car' ? 0.25 : 0.8;
    layer = -1;
  } else if (g > r + 18 && g > b + 10) {
    rough = 0.95; // foliage, grass
    layer = kind === 'prop' ? SURFACE.grass : SURFACE.leaf;
  } else if (sat < 0.14 && lum < 0.3) {
    rough = 0.42; metal = 0.55; // frames, rails, vents, dark trims
    layer = kind === 'prop' ? SURFACE.asphalt : SURFACE.metal;
  } else if (sat < 0.12 && lum > 0.82) {
    rough = kind === 'car' ? 0.3 : 0.7; // white paint, trims
    layer = kind === 'building' ? SURFACE.plaster : -1;
  } else if (r > g + 30 && r > b + 30 && lum < 0.6) {
    rough = 0.9; // brick, terracotta tiles
    layer = kind === 'building' ? SURFACE.brick : -1;
  } else if (kind === 'prop' && sat < 0.14) {
    layer = lum < 0.45 ? SURFACE.asphalt : SURFACE.paving;
  }
  if (kind === 'car') layer = -1;
  if (kind === 'car' && !(b > r + 55 && b > g + 30)) {
    // car paint: a lacquer; tyres and plastics stay matte
    rough = lum < 0.16 ? 0.85 : sat > 0.25 ? 0.24 : Math.min(rough, 0.4);
    metal = lum < 0.16 ? 0 : sat > 0.25 ? 0.35 : metal;
  }
  out.rough = rough; out.metal = metal; out.layer = layer;
}

/** Roughness (G) and metalness (B) for one atlas, derived from its colours. */
function surfaceAtlas(tex: Texture, kind: SurfaceKind): CanvasTexture | null {
  const key = tex.uuid + kind;
  const cached = surfaceAtlases.get(key);
  if (cached) return cached;
  const img = tex.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!img?.width) return null;
  const w = img.width, h = img.height;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  const what = { rough: 0, metal: 0, layer: 0 };
  for (let i = 0; i < d.length; i += 4) {
    classify(d[i], d[i + 1], d[i + 2], kind, what);
    d[i] = what.layer + 1;
    d[i + 1] = Math.round(what.rough * 255);
    d[i + 2] = Math.round(what.metal * 255);
    d[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const out = new CanvasTexture(cv);
  out.colorSpace = NoColorSpace;
  out.flipY = false;
  out.generateMipmaps = false;
  // Nearest: the red channel is a surface id, and blending two ids is a third.
  out.minFilter = NearestFilter;
  out.magFilter = NearestFilter;
  surfaceAtlases.set(key, out);
  return out;
}

export const NOISE_GLSL = /* glsl */ `
  float dwHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dwNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dwHash(i + vec3(0, 0, 0)), dwHash(i + vec3(1, 0, 0)), f.x), mix(dwHash(i + vec3(0, 1, 0)), dwHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(dwHash(i + vec3(0, 0, 1)), dwHash(i + vec3(1, 0, 1)), f.x), mix(dwHash(i + vec3(0, 1, 1)), dwHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
`;

const DETAIL_PARS = NOISE_GLSL + /* glsl */ `
  varying vec3 vDwWorld;
  uniform float uDwBump;
  uniform float uDwGrime;
  uniform float uDwContact;
  vec3 dwPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
    vec3 vSigmaX = normalize(dFdx(surf_pos.xyz));
    vec3 vSigmaY = normalize(dFdy(surf_pos.xyz));
    vec3 vN = surf_norm;
    vec3 R1 = cross(vSigmaY, vN);
    vec3 R2 = cross(vN, vSigmaX);
    float fDet = dot(vSigmaX, R1) * faceDir;
    vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
    return normalize(abs(fDet) * surf_norm - vGrad);
  }
`;

/**
 * Upgrades a kit material in place. Composes with any shader patch the material
 * already has (the see-through cut-out), and keys the program cache on both.
 */
export function pbrKit(m: MeshStandardMaterial, atlas: Texture, kind: SurfaceKind): void {
  const surface = surfaceAtlas(atlas, kind);
  if (surface) {
    m.roughnessMap = surface;
    m.metalnessMap = surface;
    m.roughness = 1;
    m.metalness = 1;
  }
  m.envMapIntensity = kind === 'car' ? 1.25 : 1.1;
  const bump = kind === 'building' ? 1.0 : kind === 'prop' ? 0.25 : 0.0; // (kept for the cache key)
  const grime = kind === 'building' ? 0.14 : kind === 'prop' ? 0.05 : 0.0;
  const contact = kind === 'building' ? 0.28 : kind === 'prop' ? 0.12 : 0.0;
  if (kind === 'car') return;

  const before = m.onBeforeCompile;
  const beforeKey = m.customProgramCacheKey?.bind(m);
  m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
    before?.call(m, shader, renderer);
    shader.uniforms.uDwBump = { value: bump };
    shader.uniforms.uDwGrime = { value: grime };
    shader.uniforms.uDwContact = { value: contact };
    // Real surfaces: the layer is in the atlas's red channel; flat tops become a
    // roof membrane and pitched faces roof tile.
    injectSurface(
      shader,
      `dwKitLayer()`,
      (kind === 'prop' ? 0.9 : 1.0).toFixed(2),
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `float dwKitLayer() {
         #ifdef USE_ROUGHNESSMAP
           float l = floor(texture2D(roughnessMap, vRoughnessMapUv).r * 255.0 + 0.5) - 1.0;
         #else
           float l = -1.0;
         #endif
         float ny = normalize(vDwSN).y;
         if (${kind === 'building' ? 'true' : 'false'} && (l == 3.0 || l == 4.0 || l == 5.0)) {
           if (ny > 0.92) l = 5.0; else if (ny > 0.3) l = 6.0;
         }
         return l;
       }
       void main() {`,
    );
    if (kind === 'building') injectInteriors(shader);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vDwWorld;\nvoid main() {')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vec4 dwWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           dwWp = instanceMatrix * dwWp;
         #endif
         vDwWorld = (modelMatrix * dwWp).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', DETAIL_PARS + '\nvoid main() {')
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         float dwBlot = dwNoise(vDwWorld * 0.55) * 0.65 + dwNoise(vDwWorld * 1.7) * 0.35;
         roughnessFactor = clamp(roughnessFactor * mix(0.86, 1.12, dwBlot), 0.04, 1.0);`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         {
           float g = dwNoise(vDwWorld * 0.35) * 0.6 + dwNoise(vDwWorld * 1.3) * 0.4;
           diffuseColor.rgb *= 1.0 - uDwGrime * (g - 0.35);
           float foot = smoothstep(0.0, 1.4, vDwWorld.y);
           diffuseColor.rgb *= mix(1.0 - uDwContact, 1.0, foot);
         }`,
      );
  };
  m.customProgramCacheKey = () => (beforeKey ? beforeKey() : '') + '|pbr-' + kind;
  m.needsUpdate = true;
}
