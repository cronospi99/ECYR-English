/* English Racers — the shading shared by everything on the track. One patch over three's own
   materials (they keep their colours, maps and lights) that adds, in world space:
     · procedural noise: a tile chosen by what the surface is (plaster, grass, leaves, sand…),
       read close up and again very large so nothing repeats or looks flat;
     · normal and roughness mapping from the same tile;
     · ambient occlusion and distant sun shadows from the baked height map (bake.ts);
     · soft sun shadows: a disc of filtered taps, and on `high` a penumbra that opens with distance;
     · light through thin things: leaves and grass against the sun, skin, cloth and snow;
     · a fresnel rim in the track's sky colour;
     · caustics on whatever lies under water, and their shimmer on the walls above it;
     · mist that hugs the ground, drifts, and glows towards the sun.
   `kind` picks the parts each surface needs, so nothing pays for what it does not show. */
import * as THREE from 'three';
import { surfaceTile, waterTile } from './textures';
import type { Profile } from './quality';

export type Kind = 'ground' | 'road' | 'water' | 'kart' | 'plain';

/** Values shared by every patched material of a game (one object per RaceGame). */
export function makeUniforms() {
  return {
    rTime: { value: 0 },
    rTile: { value: surfaceTile() as THREE.Texture },
    rWater: { value: waterTile() as THREE.Texture },
    rBake: { value: null as THREE.Texture | null },
    /** Baked map: x0, z0, 1 / size, on (0/1). */
    rBakeRect: { value: new THREE.Vector4(0, 0, 0, 0) },
    rSunDir: { value: new THREE.Vector3(0, 1, 0) },
    rRim: { value: new THREE.Color(1, 1, 1) },
    rRimSun: { value: new THREE.Color(1, 1, 1) },
    /** Haze: near, far, how much the sun colours it, height of the mist's base. */
    rFog: { value: new THREE.Vector4(200, 1200, 0.5, 0) },
    rFogCol: { value: new THREE.Color() },
    rFogSun: { value: new THREE.Color() },
    /** Mist: density, 1 / height, most it can cover, drift of its noise. */
    rMist: { value: new THREE.Vector4(0, 0.2, 0.5, 1) },
    rWaterY: { value: -999 },
    rCaustic: { value: 0 },
    rTranslucent: { value: 1 },
    rRock: { value: 0 },
    /** Road: how wet, and how strong its mirror is. */
    rWet: { value: new THREE.Vector2(0, 0) },
    rMirror: { value: null as THREE.Texture | null },
    rMirrorM: { value: new THREE.Matrix4() },
    /** Mirror plane height, on (0/1), blur levels. */
    rMirrorP: { value: new THREE.Vector3(0, 0, 4) },
  };
}
export type Uniforms = ReturnType<typeof makeUniforms>;

const VERT_HEAD = `
varying vec3 vRW;
#ifdef R_KART
  varying vec3 vRL;
#endif
`;
const VERT_BODY = `
{
  vec4 rw_ = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    rw_ = instanceMatrix * rw_;
  #endif
  vRW = (modelMatrix * rw_).xyz;
  #ifdef R_KART
    vRL = position;
  #endif
}
`;

const FRAG_HEAD = `
varying vec3 vRW;
uniform float rTime, rWaterY, rCaustic, rTranslucent, rRock;
uniform highp sampler2DArray rTile;
uniform sampler2D rWater, rBake;
uniform vec4 rBakeRect, rFog, rMist;
uniform vec3 rSunDir, rRim, rRimSun, rFogCol, rFogSun;
float rShadow = 1.0;   // the sun that reaches this point (set by getShadow)
float rReal = 0.0;     // how much of it the live shadow map covers
float rFlat = 0.0, rAO = 1.0, rSunFar = 1.0, rLeaf = 0.0, rSnow = 0.0, rNearWater = 0.0;
#ifdef R_KART
  varying vec3 vRL;
#endif
#if defined(R_ROAD) || defined(R_WATER)
  uniform sampler2D rMirror; uniform mat4 rMirrorM; uniform vec3 rMirrorP; uniform vec2 rWet;
  float rPuddle = 0.0;
#endif
float rLum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/* the net of light under water at p, with the split of colours at its edges on the fine levels */
vec3 rNet(vec2 p){
  vec2 a = p * 0.13 + rTime * vec2(0.021, 0.015), b = p * 0.17 - rTime * vec2(0.017, 0.024);
  #ifdef R_FINE
    vec2 o = vec2(0.006, 0.004);
    return vec3(min(texture2D(rWater, a + o).a, texture2D(rWater, b + o).a), min(texture2D(rWater, a).a, texture2D(rWater, b).a), min(texture2D(rWater, a - o).a, texture2D(rWater, b - o).a));
  #else
    return vec3(min(texture2D(rWater, a).a, texture2D(rWater, b).a));
  #endif
}
/* haze with distance (as before) and, under it, a mist by height that thickens and thins as it drifts */
vec3 rAir(vec3 c){
  vec3 d = vRW - cameraPosition; float L = length(d); d /= max(L, 0.001);
  float far = smoothstep(rFog.x, rFog.y, L);
  float y0 = max(cameraPosition.y - rFog.w, -6.0), t = d.y * rMist.y * L;
  float m = rMist.x * exp(-y0 * rMist.y) * L * (abs(t) > 0.001 ? (1.0 - exp(-t)) / t : 1.0);
  #ifdef R_FINE
    float n = textureLod(rTile, vec3(vRW.xz * 0.0045 + rTime * vec2(0.004, 0.0016), 0.0), 1.0).r;
    #ifdef R_HIGH
      n += textureLod(rTile, vec3(vRW.zx * 0.0021 - rTime * 0.0013, 0.0), 1.0).r;
    #else
      n *= 2.0;
    #endif
    m *= mix(1.0, clamp(n * 1.9 - 0.9, 0.1, 2.2), rMist.w);
  #endif
  float s = pow(max(dot(d, rSunDir), 0.0), 7.0);
  float k = 1.0 - (1.0 - far) * (1.0 - (1.0 - exp(-m)) * rMist.z);
  return mix(c, mix(rFogCol, rFogSun, s * rFog.z), k);
}
`;

/** The sun's soft shadow. Replaces three's getShadow in the patched materials. */
const SHADOW = `
#ifdef USE_SHADOWMAP
  float rIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  vec2 rDisc(int i, float n, float phi){ float r = sqrt((float(i) + 0.5) / n), a = float(i) * 2.39996323 + phi; return vec2(cos(a), sin(a)) * r; }
  float rEdge(vec2 uv){ vec2 e = min(uv, 1.0 - uv); return smoothstep(0.0, 0.09, min(e.x, e.y)); }
  #if defined(SHADOWMAP_TYPE_PCF)
  float getShadow(sampler2DShadow m, vec2 size, float strength, float bias, float radius, vec4 q){
    vec3 p = q.xyz / q.w; p.z += bias;
    rReal = p.z <= 1.0 ? rEdge(p.xy) : 0.0;
    float s = 1.0;
    if (rReal > 0.0) {
      vec2 r = radius / size; float phi = rIGN(gl_FragCoord.xy) * 6.2831853; s = 0.0;
      #ifdef R_FINE
        for (int i = 0; i < 6; i++) s += texture(m, vec3(p.xy + rDisc(i, 6.0, phi) * r, p.z));
        s /= 6.0;
      #else
        for (int i = 0; i < 4; i++) s += texture(m, vec3(p.xy + rDisc(i, 4.0, phi) * r, p.z));
        s *= 0.25;
      #endif
    }
    rShadow = mix(1.0, s, rReal * strength);
    return rShadow;
  }
  #else
  // contact hardening: look for what blocks the light, then open the edge with its distance
  float getShadow(sampler2D m, vec2 size, float strength, float bias, float radius, vec4 q){
    vec3 p = q.xyz / q.w; p.z += bias;
    rReal = p.z <= 1.0 ? rEdge(p.xy) : 0.0;
    float s = 1.0;
    if (rReal > 0.0) {
      float phi = rIGN(gl_FragCoord.xy) * 6.2831853, z = 0.0, n = 0.0; vec2 tx = 1.0 / size;
      // the receiver's own slope in the map, so a wide disc does not shade a leaning floor with itself
      vec3 a = dFdx(p), b = dFdy(p); float det = a.x * b.y - a.y * b.x; vec2 g = abs(det) > 1e-12 ? vec2(b.y * a.z - a.y * b.z, a.x * b.z - b.x * a.z) / det : vec2(0.0);
      g = clamp(g, -0.55, 0.55);
      for (int i = 0; i < 9; i++) { vec2 o = rDisc(i, 9.0, phi) * tx * 16.0; float d = texture2D(m, p.xy + o).r; if (d < p.z + min(dot(o, g), 0.0) - 0.0009) { z += d; n += 1.0; } }
      if (n > 0.0) {
        float w = clamp((p.z - z / n) * radius, 1.3, 15.0); s = 0.0;
        for (int i = 0; i < 14; i++) {
          vec2 o = rDisc(i, 14.0, phi + 1.7) * tx * w, uv = (p.xy + o) * size - 0.5, f = fract(uv); ivec2 c = ivec2(floor(uv)); float pz = p.z + clamp(dot(o, g), -0.004, 0.0015) - 0.0004;
          vec4 d = vec4(texelFetch(m, c, 0).r, texelFetch(m, c + ivec2(1, 0), 0).r, texelFetch(m, c + ivec2(0, 1), 0).r, texelFetch(m, c + ivec2(1, 1), 0).r);
          vec4 k = step(vec4(pz), d); s += mix(mix(k.x, k.y, f.x), mix(k.z, k.w, f.x), f.y);
        }
        s /= 14.0;
      }
    }
    rShadow = mix(1.0, s, rReal * strength);
    return rShadow;
  }
  #endif
#endif
`;

/** Sea foam broken up into lace by the ripples, instead of flat patches. */
const FOAM = `
  #if defined(R_WATER) && defined(R_OCEAN)
  {
    float lace = texture2D(rWater, vRW.xz * 0.10 + rTime * 0.012).b * 0.55 + texture2D(rWater, vRW.zx * 0.31 - rTime * 0.02).b * 0.45;
    float net = texture2D(rWater, vRW.xz * 0.16 + rTime * 0.01).a;
    foam *= clamp(smoothstep(0.50, 0.72, lace + foam * 0.12) + net * 0.8 * foam, 0.0, 1.0) * 0.85 + 0.15 * step(0.92, foam);
    diffuseColor.rgb = mix(water, uFoam, foam);
    diffuseColor.a = mix(mix(0.45, 1.0, smoothstep(0.0, 2.8, vDepth)) * uOpacity, 1.0, foam * 0.8);
  }
  #endif
`;

/** What the surface is, its noise, its baked light. Runs right after the colour is known. */
const COLOR = `
  vec3 rGN = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  #ifdef DOUBLE_SIDED
    rGN *= gl_FrontFacing ? 1.0 : -1.0;
  #endif
  vec3 rT = vec3(0.0), rB = vec3(0.0); vec2 rBump = vec2(0.0); float rRough = 0.0;
  {
    #ifdef R_BAKED
      vec2 buv = (vRW.xz + rGN.xz * 0.9 - rBakeRect.xy) * rBakeRect.z;
      vec2 be = min(buv, 1.0 - buv); float bk = rBakeRect.w * smoothstep(0.0, 0.03, min(be.x, be.y));
      vec4 b = textureLod(rBake, buv, 0.0); float up = vRW.y - b.r;
      float ao = up > -0.6 ? mix(b.g, 1.0, clamp(up / 4.0, 0.0, 1.0)) : 0.62;
      rAO = mix(1.0, ao, bk);
      rSunFar = mix(1.0, up > -0.6 ? mix(b.b, 1.0, clamp(up / 7.0, 0.0, 1.0)) : 0.72, bk);
      if (rCaustic > 0.0) rNearWater = textureLod(rBake, buv, 3.0).a * bk;
    #endif
    #ifdef R_GROUND
      vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
      float green = smoothstep(0.02, 0.10, c.g - max(c.r, c.b)) * smoothstep(0.0, 0.25, (mx - mn) / max(mx, 0.01) - 0.2);
      float flatK = smoothstep(0.75, 0.93, rGN.y); rFlat = flatK;
      #ifdef R_LEAVES
        rLeaf = green; float layer = 2.0;
      #else
        #ifndef R_PLANTS
          green = 0.0;
        #endif
        rLeaf = green; float layer = green > 0.5 ? (flatK > 0.5 ? 1.0 : 2.0) : 0.0;
      #endif
      float warm = step(c.b, c.r * 0.8) * step(0.16, c.g);
      rSnow = smoothstep(0.72, 0.9, mn);
      if (green <= 0.5 && (warm * flatK > 0.5 || rSnow * flatK > 0.5 || rRock * step(c.b * 1.6, c.r) > 0.5)) layer = 3.0;
      // the plane the tile lies on: ground, or the wall's main axis
      vec3 an = abs(rGN), gx = dFdx(vRW), gy = dFdy(vRW); vec2 uv, dx, dy;
      if (an.y > 0.62) { uv = vRW.xz; dx = gx.xz; dy = gy.xz; rT = vec3(1, 0, 0); rB = vec3(0, 0, 1); }
      else if (an.x > an.z) { uv = vRW.zy; dx = gx.zy; dy = gy.zy; rT = vec3(0, 0, 1); rB = vec3(0, 1, 0); }
      else { uv = vRW.xy; dx = gx.xy; dy = gy.xy; rT = vec3(1, 0, 0); rB = vec3(0, 1, 0); }
      float sc = layer < 0.5 ? 0.34 : layer < 1.5 ? 0.42 : layer < 2.5 ? 0.27 : 0.2;
      #ifdef R_HIGH
        vec4 d0 = textureGrad(rTile, vec3(uv * sc, layer), dx * sc, dy * sc);
        vec4 d1 = textureGrad(rTile, vec3(uv.yx * 0.031 + 0.37, 0.0), dx.yx * 0.031, dy.yx * 0.031);
      #else // one level of detail by hand: cheaper, and with no seams where the plane changes
        float ld = log2(max(max(abs(dx.x) + abs(dx.y), abs(dy.x) + abs(dy.y)), 1e-5) * 256.0);
        vec4 d0 = textureLod(rTile, vec3(uv * sc, layer), max(0.0, ld + log2(sc) - 0.4));
        vec4 d1 = textureLod(rTile, vec3(uv.yx * 0.031 + 0.37, 0.0), max(1.0, ld - 5.0));
      #endif
      float amt = layer < 0.5 ? 0.5 : layer < 1.5 ? 0.95 : layer < 2.5 ? 1.0 : 0.55;
      float v = 1.0 + (d0.r - 0.5) * amt * R_GRAIN + (d1.r - 0.5) * (layer < 0.5 ? 0.35 : 0.6) * R_GRAIN;
      // big, slow changes of tone: drier and greener grass, damp and dry sand
      vec3 tint = mix(vec3(1.0), layer > 0.5 && layer < 2.5 ? vec3(1.08, 1.0, 0.8) : vec3(1.05, 1.0, 0.93), clamp((d1.r - 0.5) * 2.2, -0.5, 0.6) * R_GRAIN);
      if (rRock > 0.5 && layer > 2.5) { // bands of stone in the canyon's walls
        float s0 = textureLod(rTile, vec3(vRW.y * 0.021 + d1.r * 0.05, 0.37, 0.0), 0.0).r + textureLod(rTile, vec3(vRW.y * 0.083 + d1.r * 0.06, 0.71, 0.0), 1.0).r;
        v *= 1.0 + (s0 - 1.0) * 1.7 * (1.0 - flatK);
      }
      diffuseColor.rgb *= max(v, 0.15) * tint * mix(vec3(1.0), vec3(0.60, 0.67, 0.78) * (0.92 + 0.16 * flatK), rSnow); // snow keeps room for its shadows
      rBump = (d0.gb * 2.0 - 1.0) * (layer < 0.5 ? 0.45 : layer < 1.5 ? 0.9 : layer < 2.5 ? 1.0 : 0.6 + rSnow * 0.7) * R_GRAIN;
      rRough = (d0.a - 0.5) * 0.7;
    #endif
    #ifdef R_ROAD
      vec4 w0 = texture(rTile, vec3(vRW.xz * 0.027, 0.0)), w1 = texture(rTile, vec3(vRW.zx * 0.009 + 0.21, 0.0));
      diffuseColor.rgb *= 1.18 + (w0.r - 0.5) * 0.3 + (w1.r - 0.5) * 0.5;
      float level = w0.r * 0.55 + w1.r * 0.75, flatR = smoothstep(0.965, 0.995, rGN.y);
      rPuddle = smoothstep(0.05, 0.0, level - (0.40 + rWet.x * 0.34)) * flatR * step(0.01, rWet.x);
      float damp = max(rPuddle, rWet.x * 0.6 * smoothstep(0.2, 0.0, level - (0.40 + rWet.x * 0.34)));
      diffuseColor.rgb *= 1.0 - damp * 0.42;
      rRough = w0.a - 0.5;
    #endif
    #ifdef R_KART
      // close detail on the toys: woven cloth, grained rubber, flakes in the paint
      vec3 an2 = abs(vRL); float al = vColor.a;
      vec2 q = abs(rGN.y) > 0.6 ? vRL.xz : abs(rGN.x) > abs(rGN.z) ? vRL.zy : vRL.xy;
      vec4 k0 = texture(rTile, vec3(q * (al > 0.38 && al < 0.5 ? 9.0 : 5.0), 0.0));
      float cloth = al > 0.34 && al < 0.5 ? 1.0 : 0.0;
      diffuseColor.rgb *= 1.0 + (k0.r - 0.5) * cloth * 0.5;
      rBump = (k0.gb * 2.0 - 1.0) * (cloth * 0.42 + (al < 0.1 ? 0.018 : 0.03));
      rRough = (k0.a - 0.5) * (cloth * 0.35 + 0.10);
      rT = vec3(1, 0, 0); rB = vec3(0, 1, 0);
      if (abs(rGN.x) > 0.7) { rT = vec3(0, 0, 1); }
    #endif
  }
`;

const NORMAL = `
  #if defined(R_GROUND) || defined(R_KART)
    normal = normalize((viewMatrix * vec4(rGN + rT * rBump.x + rB * rBump.y, 0.0)).xyz);
  #endif
  #ifdef R_ROAD
    // a film of water smooths the grain of the tarmac
    normal = normalize(mix(normal, normalize((viewMatrix * vec4(rGN, 0.0)).xyz), min(rWet.x * 1.1, 0.7)));
    if (rPuddle > 0.0) {
      vec3 flatN = normalize((viewMatrix * vec4(rGN + vec3(texture2D(rWater, vRW.xz * 0.21 + rTime * 0.03).r - 0.5, 0.0, texture2D(rWater, vRW.xz * 0.21 + rTime * 0.03).g - 0.5) * 0.05, 0.0)).xyz);
      normal = normalize(mix(normal, flatN, rPuddle));
    }
  #endif
  #ifdef R_WATER
    vec2 rf = texture2D(rWater, vRW.xz * 0.045 + rTime * vec2(0.010, 0.006)).rg + texture2D(rWater, vRW.zx * 0.13 - rTime * vec2(0.021, 0.013)).rg
    #ifdef R_FINE
      + (texture2D(rWater, vRW.xz * 0.41 + rTime * vec2(-0.03, 0.05)).rg - 0.5) * 0.7
    #endif
      - 1.0;
    float calm = 1.0 / (1.0 + length(vRW - cameraPosition) * 0.012);
    vec3 rWN = normalize(rGN + vec3(rf.x, 0.0, rf.y) * R_CHOP * calm);
    normal = normalize((viewMatrix * vec4(rWN, 0.0)).xyz);
  #endif
`;

/** After three has added up its lights. */
const LIGHT = `
  {
    vec3 V = normalize(cameraPosition - vRW), N = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    // far from the kart there is no live shadow: the baked one takes over
    float sun = mix(rSunFar, 1.0, rReal); rShadow *= sun;
    reflectedLight.directDiffuse *= sun * mix(1.0, rAO, 0.25);
    #ifndef R_LAMBERT
      reflectedLight.directSpecular *= sun;
      reflectedLight.indirectSpecular *= mix(0.35, 1.0, rAO);
    #endif
    reflectedLight.indirectDiffuse *= rAO;
    #if NUM_DIR_LIGHTS > 0
      vec3 sunC = directionalLights[0].color, base = diffuseColor.rgb * 0.31831;
      float nl = dot(N, rSunDir), nv = clamp(dot(N, V), 0.0, 1.0);
      #ifdef R_GROUND
        // leaves and blades lit from behind: the sun comes through, yellower
        float through = rLeaf * (pow(clamp(dot(V, -normalize(rSunDir + N * 0.35)), 0.0, 1.0), 3.0) * 1.7 + clamp(-nl * 0.55 + 0.25, 0.0, 1.0) * 0.55);
        reflectedLight.directDiffuse += base * vec3(1.25, 1.35, 0.45) * sunC * through * 0.7 * mix(rShadow, 1.0, 0.25) * rTranslucent;
        // snow drinks the light and gives it back blue in the shade
        reflectedLight.directDiffuse += base * sunC * rSnow * (clamp(nl * 0.5 + 0.5, 0.0, 1.0) - clamp(nl, 0.0, 1.0)) * vec3(0.30, 0.42, 0.62) * rTranslucent;
        float under = rWaterY - vRW.y;
        if (rCaustic > 0.0 && rNearWater > 0.01) {
          if (under > 0.0) reflectedLight.directDiffuse += base * sunC * rNet(vRW.xz + rSunDir.xz * under) * rCaustic * 4.0 * exp(-under * 0.22) * smoothstep(0.0, 0.35, under) * rNearWater;
          else reflectedLight.indirectDiffuse += base * sunC * rNet(vRW.xz * 0.8 + vRW.y * 0.7) * rCaustic * 1.5 * smoothstep(3.6, 0.0, -under) * (1.0 - smoothstep(-0.2, 0.7, rGN.y)) * smoothstep(0.05, 0.5, rNearWater);
        }
      #endif
      #ifdef R_KART
        float al = vColor.a, skin = step(abs(al - 0.26), 0.012), wool = al > 0.34 && al < 0.5 ? 1.0 : 0.0;
        // skin: the light bleeds red past the edge of the shadow and glows through ears and fingers
        float wrap = clamp((nl + 0.45) / 1.45, 0.0, 1.0);
        reflectedLight.directDiffuse += base * sunC * skin * (max(wrap * wrap - max(nl, 0.0), 0.0) * vec3(1.0, 0.30, 0.16) * 1.5 + pow(clamp(dot(V, -normalize(rSunDir + N * 0.3)), 0.0, 1.0), 3.0) * vec3(1.0, 0.22, 0.10) * 0.9) * mix(rShadow, 1.0, 0.4) * rTranslucent;
        reflectedLight.directDiffuse += base * sunC * wool * pow(1.0 - nv, 2.5) * 0.7 * rShadow;
        // darker where the bodywork closes: under the wing, behind the seat, by the axles
        float cave = smoothstep(0.02, 0.42, vRL.y) * 0.45 + 0.55;
        reflectedLight.indirectDiffuse *= mix(cave, 1.0, 0.35);
      #endif
      #if defined(R_KART) || defined(R_GROUND)
        float fr = pow(1.0 - nv, R_KART_RIM);
        vec3 rim = mix(rRim, rRimSun, clamp(dot(N, normalize(vec3(rSunDir.x, 0.15, rSunDir.z))) * 0.7 + 0.3, 0.0, 1.0));
        #ifdef R_KART
          reflectedLight.indirectDiffuse += rim * fr * (0.30 + 0.70 * clamp(N.y * 0.6 + 0.5, 0.0, 1.0)) * 0.85;
        #else
          reflectedLight.indirectDiffuse += rim * fr * rAO * 0.2 * (1.0 - rFlat) * (rLeaf * 1.2 + 0.25) * clamp(N.y * 0.5 + 0.6, 0.0, 1.0);
        #endif
      #endif
    #endif
    #ifdef R_ROAD
      if (rWet.y > 0.0) {
        float F = mix(0.05, 1.0, pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0)), k = max(rPuddle, rWet.y > 1.0 ? 0.85 : 0.0);
        float g = max(k, rWet.x * 0.28);
        #ifdef R_MIRROR
          vec3 on = vec3(vRW.x, rMirrorP.x, vRW.z); vec4 mp = rMirrorM * vec4(on, 1.0); vec2 mu = mp.xy / mp.w + (N.xz - rGN.xz) * 0.12;
          float seen = rMirrorP.y * smoothstep(2.6, 0.5, abs(vRW.y - rMirrorP.x)) * smoothstep(120.0, 70.0, distance(vRW.xz, cameraPosition.xz));
          vec2 me = min(mu, 1.0 - mu); seen *= smoothstep(0.0, 0.05, min(me.x, me.y));
          vec3 mc = textureLod(rMirror, clamp(mu, 0.0, 1.0), mix(3.6, 0.4, k)).rgb;
          mc = min(mc, vec3(4.0));
          reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mc * F * g * 1.15, seen * g);
        #else
          if (rWet.y > 1.0) reflectedLight.indirectSpecular *= vec3(0.85, 0.32, 0.80);
        #endif
      }
    #endif
    #ifdef R_WATER
      float nvw = clamp(dot(N, V), 0.02, 1.0), F = 0.02 + 0.98 * pow(1.0 - nvw, 5.0);
      #ifdef R_OCEAN
        float calmF = 1.0 - foam, shal = shallowK;
      #else
        float calmF = 1.0, shal = 0.45;
      #endif
      reflectedLight.directDiffuse += diffuseColor.rgb * 0.31831 * directionalLights[0].color * rNet(vRW.xz * 0.9) * rCaustic * shal * calmF * 1.5 * rShadow;
      #ifdef R_MIRROR
        vec4 mp = rMirrorM * vec4(vRW.x, rMirrorP.x, vRW.z, 1.0); vec2 mu = mp.xy / mp.w + (N.xz - rGN.xz) * vec2(0.10, 0.16);
        vec2 me = min(mu, 1.0 - mu); float seen = rMirrorP.y * step(abs(vRW.y - rMirrorP.x), 1.6) * smoothstep(0.0, 0.04, min(me.x, me.y)) * calmF;
        vec3 mc = min(textureLod(rMirror, clamp(mu, 0.0, 1.0), 0.8).rgb, vec3(6.0));
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mc * F, seen);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= 1.0 - seen;
        #endif
      #endif
      diffuseColor.a = max(diffuseColor.a, F);
    #endif
  }
`;

export interface Opts { kind: Kind; /** Instanced plants: always read the leaf layer. */ leaves?: boolean; /** Painted things that happen to be green (flags, signs) are not grass. */ plants?: boolean; /** Strength of the close detail (1 = full). */ grain?: number; /** Water: size of the small waves. */ chop?: number; ocean?: boolean }
const DONE = new WeakSet<THREE.Material>();
/** Patched materials, to compile them again when the level changes. */
export type Registry = Set<THREE.Material>;

/** Add the look to a material (its own shader changes, if any, run first). */
export function shade(m: THREE.Material, U: Uniforms, P: () => Profile, o: Opts, reg?: Registry) {
  if (DONE.has(m)) return m;
  DONE.add(m); reg?.add(m);
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  const lit = o.kind !== 'plain', lambert = (m as THREE.MeshLambertMaterial).isMeshLambertMaterial;
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, U);
    const p = P(), def = [
      p.fine ? '#define R_FINE' : '', p.pcss ? '#define R_HIGH' : '', lambert ? '#define R_LAMBERT' : '', o.leaves ? '#define R_LEAVES' : '', o.plants ? '#define R_PLANTS' : '', o.ocean ? '#define R_OCEAN' : '', p.mirror > 0 ? '#define R_MIRROR' : '',
      { ground: '#define R_GROUND\n#define R_BAKED', road: '#define R_ROAD\n#define R_BAKED', water: '#define R_WATER', kart: '#define R_KART', plain: '' }[o.kind],
      `#define R_GRAIN ${(o.grain ?? 1).toFixed(2)}`, `#define R_CHOP ${(o.chop ?? 0.35).toFixed(2)}`, `#define R_KART_RIM ${o.kind === 'kart' ? '3.2' : '4.0'}`,
    ].join('\n') + '\n';
    sh.vertexShader = def + sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  #ifdef USE_FOG\n    gl_FragColor.rgb = rAir(gl_FragColor.rgb);\n  #endif')
      .replace('#include <fog_fragment>', '');
    if (lit) f = f
      .replace('#include <shadowmap_pars_fragment>', '#define getShadow rThreeShadow\n#include <shadowmap_pars_fragment>\n#undef getShadow\n' + SHADOW)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FOAM + COLOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL)
      // fine bumps far away: rougher instead of sparkling
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { vec3 dn = max(abs(dFdx(normal)), abs(dFdy(normal))); material.roughness = min(1.0, sqrt(material.roughness * material.roughness + min(dot(dn, dn) * 1.4, 0.36))); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + LIGHT)
      // (after any change the material made of its own roughness)
      .replace(/(#include <metalnessmap_fragment>|float metalnessFactor)/, `
        #if defined(R_ROAD)
          roughnessFactor = mix(clamp(roughnessFactor + rRough * 0.3 - rWet.x * 0.28, 0.08, 1.0), 0.035, max(rPuddle, rWet.y > 1.0 ? 0.5 : 0.0));
        #elif defined(R_GROUND) || defined(R_KART)
          roughnessFactor = clamp(roughnessFactor + rRough, 0.04, 1.0);
        #endif
        $1`);
    sh.fragmentShader = def + f;
  };
  m.customProgramCacheKey = () => `${prevKey()}|racers:${o.kind}${o.leaves ? 'L' : ''}${o.plants ? 'P' : ''}${o.ocean ? 'O' : ''}${o.grain ?? 1}/${o.chop ?? 0}|${P().fine ? 1 : 0}${P().pcss ? 1 : 0}${P().mirror > 0 ? 1 : 0}`;
  m.needsUpdate = true;
  return m;
}
