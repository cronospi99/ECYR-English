/* Language Defenders — construction kit of the sets. Every building, tree, grave, car or lamp is
   put together here from shaped pieces and merged into ONE mesh per depth layer. The surface
   detail (brick courses, boards, shingles, stone blocks, bark, rust, stained concrete, glazed
   windows) is computed by the shader from each piece's kind, so it stays sharp at any distance,
   weighs nothing to download and costs one draw call for a whole street. */
import * as THREE from 'three';
import { skipDarkLights } from '../look';

export type V = [number, number, number];
export type Rnd = () => number;

/** Surface kinds understood by the shader. */
export const K = { plain: 0, brick: 1, boards: 2, shingle: 3, metal: 4, stone: 5, bark: 6, concrete: 7, paint: 8, lit: 9, glass: 10, cloth: 11 } as const;
export type Kind = (typeof K)[keyof typeof K];

export function rng(seed: number): Rnd { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
export const mat = (p: V = [0, 0, 0], r: V = [0, 0, 0], s: V | number = 1): THREE.Matrix4 =>
  new THREE.Matrix4().compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), typeof s === 'number' ? _s.setScalar(s) : _s.set(...s));

/** Collects pieces and turns them into one geometry. `at()` moves the origin for a group of pieces. */
export class SetGeo {
  private P: number[] = []; private N: number[] = []; private C: number[] = []; private D: number[] = []; private U: number[] = [];
  private stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  get empty() { return !this.P.length; }

  at(p: V, r: V, s: V | number, draw: () => void): void {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(mat(p, r, s)));
    draw();
    this.stack.pop();
  }

  /** Adds any geometry. `glow` > 0 makes it shine (its colour times glow); it is disposed afterwards. */
  add(g: THREE.BufferGeometry, color: number | THREE.Color, kind: Kind, p: V = [0, 0, 0], r: V = [0, 0, 0], s: V | number = 1, glow = 0): this {
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), typeof s === 'number' ? _s.setScalar(s) : _s.set(...s)).premultiply(this.stack[this.stack.length - 1]);
    _n.getNormalMatrix(_m);
    _c.set(color as number);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, ix = g.index, n = ix ? ix.count : pos.count;
    const flip = _m.determinant() < 0, seed = (this.P.length * 0.618) % 1;
    for (let k = 0; k < n; k++) {
      let j = k;
      if (flip) { const t = k % 3; j = k - t + (t === 0 ? 0 : 3 - t); }
      const i = ix ? ix.getX(j) : j;
      _p.fromBufferAttribute(pos, i).applyMatrix4(_m); this.P.push(_p.x, _p.y, _p.z);
      _p.fromBufferAttribute(nor, i).applyMatrix3(_n).normalize(); this.N.push(_p.x, _p.y, _p.z);
      this.C.push(_c.r, _c.g, _c.b);
      this.D.push(kind, glow, seed);
      this.U.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    g.dispose();
    return this;
  }

  box(w: number, h: number, d: number, color: number | THREE.Color, kind: Kind, p: V = [0, 0, 0], r: V = [0, 0, 0], glow = 0): this { return this.add(new THREE.BoxGeometry(w, h, d), color, kind, p, r, 1, glow); }
  cyl(r0: number, r1: number, h: number, color: number | THREE.Color, kind: Kind, p: V = [0, 0, 0], r: V = [0, 0, 0], n = 10, glow = 0): this { return this.add(new THREE.CylinderGeometry(r0, r1, h, n), color, kind, p, r, 1, glow); }
  ball(rad: number, color: number | THREE.Color, kind: Kind, p: V = [0, 0, 0], s: V | number = 1, glow = 0, n = 12): this { return this.add(new THREE.SphereGeometry(rad, n, Math.max(6, n * 0.7 | 0)), color, kind, p, [0, 0, 0], s, glow); }
  /** A bar from a to b. */
  bar(a: V, b: V, rad: number, color: number | THREE.Color, kind: Kind, n = 5, glow = 0): this {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(rad, rad, len, n, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    A.add(B).multiplyScalar(0.5);
    return this.add(g, color, kind, [A.x, A.y, A.z], [0, 0, 0], 1, glow);
  }
  /** A flat outline given a thickness, bevelled edges included. */
  slab(pts: [number, number][], depth: number, color: number | THREE.Color, kind: Kind, p: V = [0, 0, 0], r: V = [0, 0, 0], bevel = 0.02, holes: [number, number][][] = [], glow = 0): this {
    const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 });
    g.translate(0, 0, -depth / 2 + bevel);
    return this.add(g, color, kind, p, r, 1, glow);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('data', new THREE.Float32BufferAttribute(this.D, 3));   // kind, glow, seed
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    this.P = []; this.N = []; this.C = []; this.D = []; this.U = [];
    return g;
  }
}

let _noise: THREE.DataTexture | null = null;
/** Tileable noise read by every shader of the sets: r = one octave (32 cells), g = fbm (16 cells), b = coarse fbm (6 cells). */
export function noiseTexture(): THREE.DataTexture {
  if (_noise) return _noise;
  const S = 256, d = new Uint8Array(S * S * 4), sum = new Float32Array(S * S);
  const layer = (P: number, seed: number, amp: number, out: Float32Array) => {
    const r = rng(seed), lat = Float32Array.from({ length: P * P }, () => r()), k = P / S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const fx = x * k, fy = y * k, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, wx = tx * tx * (3 - 2 * tx), wy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
      const a = lat[y0 * P + x0] + (lat[y0 * P + x1] - lat[y0 * P + x0]) * wx, b = lat[y1 * P + x0] + (lat[y1 * P + x1] - lat[y1 * P + x0]) * wx;
      out[y * S + x] += (a + (b - a) * wy) * amp;
    }
  };
  const put = (c: number, octaves: [number, number][], seed: number) => { sum.fill(0); octaves.forEach(([P, a], i) => layer(P, seed + i * 31, a, sum)); for (let i = 0; i < sum.length; i++) d[i * 4 + c] = sum[i] * 255; };
  put(0, [[32, 1]], 5); put(1, [[16, 0.55], [32, 0.3], [64, 0.15]], 71); put(2, [[6, 0.5], [12, 0.27], [24, 0.14], [48, 0.09]], 133);
  for (let i = 0; i < S * S; i++) d[i * 4 + 3] = 255;
  _noise = new THREE.DataTexture(d, S, S);
  _noise.wrapS = _noise.wrapT = THREE.RepeatWrapping; _noise.magFilter = THREE.LinearFilter; _noise.minFilter = THREE.LinearMipmapLinearFilter; _noise.generateMipmaps = true;
  _noise.userData.shared = true; _noise.needsUpdate = true;
  return _noise;
}

/** Uniforms shared by every set material of a scenario. */
export interface Air { t: { value: number }; haze: { value: THREE.Color }; hazeK: { value: number }; moss: { value: THREE.Color }; mossK: { value: number }; glowK: { value: number }; tall: { value: number } }
export const makeAir = (): Air => ({ t: { value: 0 }, haze: { value: new THREE.Color() }, hazeK: { value: 0.8 }, moss: { value: new THREE.Color() }, mossK: { value: 0.4 }, glowK: { value: 1 }, tall: { value: 1 } });

const PARS = /* glsl */ `
varying vec3 vW; varying vec3 vWN; varying vec3 vD; varying vec2 vU;
uniform float airT, airK, mossK, glowK; uniform vec3 airC, mossC;
uniform sampler2D noiseT;
float sH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sN(vec2 p){ return texture2D(noiseT, p / 32.0).r; }     // one octave, one cell per unit
float sF(vec2 p){ return texture2D(noiseT, p / 16.0).g; }     // three octaves already summed
float sHeight = 0.0; float sRough = 0.8; float sMetal = 0.0; vec3 sEmit = vec3(0.0);
vec3 sBump(vec3 pos, vec3 n, float h){
  vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g);
}
/** Courses of bricks or blocks: x = mortar mask (1 on the face), y = tone of this brick. */
vec2 courses(vec2 q, vec2 size, float gap, float soft){
  float row = floor(q.y / size.y); q.x += (mod(row, 2.0) * 0.5 + sH(vec2(row, 3.0)) * 0.12) * size.x;
  vec2 id = vec2(floor(q.x / size.x), row), f = fract(q / size) * size;
  vec2 e = min(f, size - f); float m = smoothstep(gap, gap + soft, min(e.x, e.y));
  return vec2(m, sH(id + 7.0));
}`;

const SURFACE = /* glsl */ `
{
  int kind = int(vD.x + 0.5); vec3 an = abs(vWN); vec3 alb = diffuseColor.rgb;
  vec2 q = an.y > 0.72 ? vW.xz : (an.x > an.z ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y));
  q += vD.z * 5.0;
  float far = smoothstep(0.004, 0.03, fwidth(q.x) + fwidth(q.y));          // detail fades out before it can shimmer
  float grime = sF(q * vec2(1.7, 0.9)), fine = sF(q * 9.0);
  if (kind == 1) {
    vec2 b = courses(q, vec2(0.21, 0.085), 0.006, 0.012);
    float gone = step(0.93, b.y) * 0.5;
    alb *= mix(vec3(0.5), vec3(0.72 + 0.5 * b.y), mix(b.x, 0.8, far)) * (0.8 + 0.4 * fine);
    sHeight = (b.x * (1.0 - gone) + fine * 0.3) * 0.012 * (1.0 - far); sRough = 0.92;
  } else if (kind == 2) {
    float row = floor(q.y / 0.13), f = fract(q.y / 0.13), tone = sH(vec2(row, floor(q.x / 1.1 + sH(vec2(row, 1.0)))));
    float grain = sN(vec2(q.x * 3.0, q.y * 60.0 + row * 9.0));
    float edge = smoothstep(0.0, 0.14, f);
    alb *= mix(0.32, 1.0, mix(edge, 0.85, far)) * (0.68 + 0.4 * tone) * (0.84 + 0.3 * grain);
    alb *= 1.0 - 0.45 * smoothstep(0.62, 0.8, sF(vec2(q.x * 5.0, q.y * 0.8)));      // paint worn away in streaks
    sHeight = (edge * (1.0 - f * 0.55) + grain * 0.12) * 0.018 * (1.0 - far); sRough = 0.86;
  } else if (kind == 3) {
    float row = floor(q.y / 0.12); float x = q.x / 0.15 + mod(row, 2.0) * 0.5; float id = floor(x); vec2 f = vec2(fract(x), fract(q.y / 0.12));
    float tone = sH(vec2(id, row)), lip = f.y + 0.28 * pow(abs(f.x - 0.5) * 2.0, 3.0);
    float side = smoothstep(0.0, 0.09, min(f.x, 1.0 - f.x)) * smoothstep(0.02, 0.2, lip);
    alb *= mix(0.35, 1.0, mix(side, 0.8, far)) * (0.6 + 0.55 * tone) * (0.85 + 0.25 * fine);
    sHeight = side * (1.0 - f.y * 0.7) * 0.02 * (1.0 - far); sRough = 0.8;
  } else if (kind == 4) {
    float rust = smoothstep(0.46, 0.7, sF(q * 2.6 + 1.3) + (1.0 - smoothstep(0.0, 0.5, vW.y)) * 0.16);
    alb = mix(alb * (0.8 + 0.25 * fine), vec3(0.27, 0.105, 0.045) * (0.6 + 0.8 * fine), rust * 0.8);
    sHeight = fine * rust * 0.006; sRough = mix(0.36, 0.92, rust); sMetal = 0.75 * (1.0 - rust);
  } else if (kind == 5) {
    vec2 b = courses(q, vec2(0.42, 0.24), 0.008, 0.03);
    float crack = smoothstep(0.93, 0.995, 1.0 - abs(sF(q * 3.1 + 4.0) * 2.0 - 1.0));
    alb *= mix(0.45, 0.78 + 0.4 * b.y, mix(b.x, 0.85, far)) * (0.72 + 0.5 * fine) * (1.0 - crack * 0.5);
    sHeight = (b.x + fine * 0.35 - crack * 0.5) * 0.014 * (1.0 - far); sRough = 0.9;
  } else if (kind == 6) {
    float ridge = sF(vec2(q.x * 15.0 + sN(q * 3.0) * 2.0, q.y * 2.2));
    alb *= 0.5 + 1.0 * ridge; sHeight = ridge * 0.03 * (1.0 - far); sRough = 0.95;
  } else if (kind == 7) {
    float streak = sF(vec2(q.x * 7.0, q.y * 0.6)), crack = smoothstep(0.95, 0.998, 1.0 - abs(sF(q * 1.9) * 2.0 - 1.0));
    float joint = smoothstep(0.0, 0.02, abs(fract(q.y / 0.72) - 0.5) - 0.47);
    alb *= (0.66 + 0.5 * grime) * (0.86 + 0.24 * fine) * (1.0 - 0.4 * smoothstep(0.5, 0.75, streak)) * (1.0 - crack * 0.55) * (1.0 - joint * 0.4 * (1.0 - far));
    sHeight = (fine * 0.5 - crack) * 0.008 * (1.0 - far); sRough = 0.93;
  } else if (kind == 8) {
    float chip = smoothstep(0.55, 0.64, sF(q * 3.3 + 2.0));
    alb = mix(alb, vec3(0.2, 0.085, 0.05) * (0.7 + 0.6 * fine), chip * 0.85); alb *= 0.88 + 0.18 * grime;
    sRough = mix(0.3, 0.9, chip); sMetal = 0.15; sHeight = -chip * 0.004;
  } else if (kind == 9) {
    // a lit window: glazing bars, a warm bottom, the room behind, a flicker of its own
    vec2 f = vU; float bars = smoothstep(0.02, 0.05, abs(f.x - 0.5)) * smoothstep(0.02, 0.05, abs(f.y - 0.55)) * smoothstep(0.0, 0.05, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
    float room = 0.55 + 0.45 * smoothstep(1.0, 0.1, f.y) + 0.2 * sN(f * 5.0 + vD.z * 40.0);
    float fl = 1.0 - 0.6 * step(0.965, sin(airT * (1.3 + vD.z * 3.0) + vD.z * 60.0)) - 0.06 * sin(airT * 9.0 + vD.z * 30.0);
    sEmit = alb * vD.y * room * mix(0.12, 1.0, mix(bars, 0.75, far)) * fl; alb *= 0.1; sRough = 0.35;
  } else if (kind == 10) {
    vec2 f = vU; float bars = smoothstep(0.02, 0.05, abs(f.x - 0.5)) * smoothstep(0.02, 0.05, abs(f.y - 0.55)) * smoothstep(0.0, 0.05, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
    float hole = step(0.56, sN(f * 3.4 + vD.z * 50.0));
    alb = mix(alb * 0.9, vec3(0.012, 0.01, 0.02) + airC * 0.1 * f.y * (1.0 - hole), bars); sRough = mix(0.7, mix(0.12, 0.9, hole), bars);
  } else if (kind == 11) {
    alb *= 0.8 + 0.3 * fine; sRough = 1.0;
  } else { alb *= 0.86 + 0.2 * fine; sRough = 0.7; }
  if (kind != 9 && vD.y > 0.0) { sEmit = alb * vD.y; }
  // what grows on top of old things, and the dirt at their feet
  if (kind != 9 && kind != 10 && kind != 8 && vD.y <= 0.0) alb = mix(alb, mossC * (0.18 + 0.3 * fine), smoothstep(0.42, 0.72, sF(q * 2.3 + 8.0) * 0.8 + vWN.y * 0.34) * mossK);
  alb *= 0.5 + 0.5 * smoothstep(-0.02, 0.42, vW.y);
  diffuseColor.rgb = alb;
}`;

/** The one material every set piece is drawn with. */
export function setMaterial(air: Air): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 0.9 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { noiseT: { value: noiseTexture() }, airT: air.t, airC: air.haze, airK: air.hazeK, mossC: air.moss, mossK: air.mossK, glowK: air.glowK, airTall: air.tall });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 data; uniform float airTall; varying vec3 vW; varying vec3 vWN; varying vec3 vD; varying vec2 vU;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y *= mix(1.0, airTall, smoothstep(-6.2, -7.2, position.z));     // tall screens look down: the skyline grows to be seen\nvW = (modelMatrix * vec4(position, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal); vD = data; vU = uv;');
    sh.fragmentShader = skipDarkLights(sh.fragmentShader)
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${SURFACE}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(sRough, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (sHeight != 0.0) normal = sBump(-vViewPosition, normal, sHeight);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += sEmit * glowK;')
      .replace('#include <opaque_fragment>', /* glsl */ `#include <opaque_fragment>
        {   // air between the camera and the skyline: thicker far away and near the ground
          float back = smoothstep(-4.0, -12.0, vW.z);
          float hz = back * airK + exp(-max(vW.y, 0.0) * 1.5) * smoothstep(-3.3, -7.5, vW.z) * 0.6;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, airC, clamp(hz, 0.0, 0.93) * (1.0 - 0.55 * step(0.01, vD.y)));
        }`);
  };
  m.customProgramCacheKey = () => 'ld-set-3';
  return m;
}

/* ------------------------------------------------------------------ shapes */

/** A tube through `pts` with a radius at each one: trunks, branches, pipes. */
export function loft(pts: THREE.Vector3[], rad: number[], seg = 7, knobs = 0, r: Rnd = Math.random): THREE.BufferGeometry {
  const n = pts.length, P: number[] = [], I: number[] = [], U: number[] = [];
  const t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), ref = new THREE.Vector3(0.31, 0.17, 0.93);
  for (let i = 0; i < n; i++) {
    t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    a.crossVectors(t, ref).normalize(); b.crossVectors(t, a);
    for (let j = 0; j <= seg; j++) {
      const w = (j % seg) / seg * Math.PI * 2, k = rad[i] * (1 + (knobs ? Math.sin(w * 3 + i * 1.7) * knobs + (r() - 0.5) * knobs * (j % seg ? 1 : 0) : 0));
      P.push(pts[i].x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * k, pts[i].y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * k, pts[i].z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * k);
      U.push(j / seg, i / (n - 1));
    }
  }
  const W = seg + 1;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const o = i * W + j; I.push(o, o + 1, o + W, o + 1, o + W + 1, o + W); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

/** A gnarled old tree: flared roots, a twisted trunk and branches that curl at the tips. */
export function tree(g: SetGeo, r: Rnd, p: V, h: number, color: number, lean = 0): void {
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const n = depth > 2 ? 6 : 5, pts = [from.clone()], rs = [rad], d = dir.clone(), at = from.clone(), curl = (r() - 0.5) * (depth > 2 ? 0.5 : 1.5), kids: [THREE.Vector3, THREE.Vector3, number][] = [];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      d.x += (r() - 0.5) * 0.42 + curl * 0.16; d.y += (r() - 0.42) * 0.3 + (depth < 2 ? 0.1 : 0); d.z += (r() - 0.5) * 0.24; d.normalize();
      at.addScaledVector(d, len / n); pts.push(at.clone()); rs.push(Math.max(0.006, rad * (1 - u * (depth ? 0.5 : 0.92))));
      if (depth > 0 && i >= (depth > 2 ? 3 : 2) && (r() < 0.62 || i === n)) kids.push([at.clone(), d.clone(), rs[i]]);
    }
    g.add(loft(pts, rs, depth > 2 ? 9 : depth > 1 ? 6 : 4, depth > 1 ? 0.12 : 0, r), color, K.bark);
    for (const [o, dd, rr] of kids) {
      const m = depth > 2 ? 2 : 1;
      for (let i = 0; i < m; i++) { const nd = dd.clone().add(new THREE.Vector3((r() - 0.5) * 2.1, r() * 0.7 - 0.12, (r() - 0.5) * 0.9)).normalize(); grow(o, nd, len * (0.52 + r() * 0.24), rr * 0.72, depth - 1); }
    }
  };
  g.at(p, [0, 0, 0], 1, () => {
    const R = h * 0.075;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(), l = R * (2.2 + r() * 1.6); g.add(loft([new THREE.Vector3(0, R * 2.1, 0), new THREE.Vector3(Math.cos(a) * R * 0.9, R * 0.9, Math.sin(a) * R * 0.9), new THREE.Vector3(Math.cos(a) * l, -0.03, Math.sin(a) * l)], [R * 0.5, R * 0.42, R * 0.1], 5), color, K.bark); }
    grow(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(lean, 1, 0).normalize(), h * 0.5, R, 3);
  });
}

const arc = (cx: number, cy: number, rad: number, a0: number, a1: number, n: number): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad] as [number, number]; });

/** A small skull (front face towards +z), `s` wide. */
export function skull(g: SetGeo, p: V, s: number, color: number, eye: number, glow: number): void {
  g.at(p, [0, 0, 0], s, () => {
    g.ball(0.5, color, K.plain, [0, 0.12, 0], [1, 0.92, 0.85]);
    g.box(0.52, 0.3, 0.5, color, K.plain, [0, -0.3, 0.12]);
    for (const x of [-1, 1]) g.ball(0.15, eye, K.plain, [x * 0.19, 0.06, 0.34], [1, 1.1, 0.6], glow, 8);
    g.box(0.07, 0.12, 0.05, 0x0a0510, K.plain, [0, -0.13, 0.4]);
    for (let i = 0; i < 4; i++) g.box(0.02, 0.16, 0.03, 0x0a0510, K.plain, [-0.165 + i * 0.11, -0.36, 0.365]);
  });
}

/** Headstones: 0 round, 1 clipped, 2 cross, 3 obelisk, 4 broken, 5 the skull stone of the cover (neon rim). */
export function tomb(g: SetGeo, r: Rnd, p: V, kind: number, color: number, neon: number, yaw = 0, k = 1): void {
  const tint = new THREE.Color(color).multiplyScalar(0.82 + r() * 0.36);
  g.at(p, [(r() - 0.5) * 0.12, yaw + (r() - 0.5) * 0.3, (r() - 0.5) * 0.16], k * (0.9 + r() * 0.2), () => {
    g.box(0.78, 0.13, 0.4, tint, K.stone, [0, 0.04, 0.02]).box(0.66, 0.09, 0.32, tint, K.stone, [0, 0.14, 0.01]);
    const w = 0.27, h = 0.56;
    if (kind === 2) {
      g.slab([[-0.08, 0], [0.08, 0], [0.07, 0.5], [0.24, 0.48], [0.27, 0.46], [0.27, 0.68], [0.24, 0.66], [0.07, 0.65], [0.08, 0.86], [0.1, 0.9], [-0.1, 0.9], [-0.08, 0.86], [-0.07, 0.65], [-0.24, 0.66], [-0.27, 0.68], [-0.27, 0.46], [-0.24, 0.48], [-0.07, 0.5]], 0.15, tint, K.stone, [0, 0.16, 0], [0, 0, 0], 0.018);
      g.add(new THREE.TorusGeometry(0.16, 0.026, 6, 20), tint, K.stone, [0, 0.735, 0]);
    } else if (kind === 3) {
      g.cyl(0.11, 0.19, 0.95, tint, K.stone, [0, 0.66, 0], [0, Math.PI / 4, 0], 4).add(new THREE.ConeGeometry(0.115, 0.17, 4), tint, K.stone, [0, 1.22, 0], [0, Math.PI / 4, 0]);
    } else {
      const top = kind === 0 || kind === 5 ? arc(0, h, w, 0, Math.PI, 12) : kind === 4 ? [[w, h * 0.86], [w * 0.5, h * 0.62], [w * 0.2, h * 0.98], [-w * 0.35, h * 0.76], [-w, h * 1.12]] as [number, number][] : [[w, h], [w * 0.55, h + 0.19], [-w * 0.55, h + 0.19], [-w, h]] as [number, number][];
      const out: [number, number][] = [[-w, 0], [w, 0], ...top];
      g.slab(out, 0.17, tint, K.stone, [0, 0.17, 0], [0, 0, 0], 0.022);
      if (kind !== 4) {   // raised border and a carving that still glows a little
        const inn = out.map(([x, y]) => [x * 0.8, 0.045 + y * 0.86] as [number, number]).reverse();
        g.slab(out.map(([x, y]) => [x * 0.95, 0.01 + y * 0.965]), 0.03, tint, K.stone, [0, 0.17, 0.095], [0, 0, 0], 0.006, [inn]);
        if (kind === 5) {
          skull(g, [0, 0.6, 0.1], 0.3, new THREE.Color(neon).getHex(), 0x08040e, 0);
          g.slab(out.map(([x, y]) => [x * 1.1, y * 1.05 - 0.01]), 0.02, neon, K.plain, [0, 0.17, -0.07], [0, 0, 0], 0.004, [out.map(([x, y]) => [x * 1.02, y * 1.0] as [number, number]).reverse()], 1.7);
        } else g.box(0.05, 0.3, 0.02, neon, K.plain, [0, 0.5, 0.092], [0, 0, 0], 0.5).box(0.18, 0.05, 0.02, neon, K.plain, [0, 0.56, 0.092], [0, 0, 0], 0.5);
      }
    }
  });
}

/** A window with frame, sill and lintel on a wall facing +z. */
export function pane(g: SetGeo, x: number, y: number, z: number, w: number, h: number, lit: number | null, trim: number, glow = 1.6, frame = true): void {
  const q = new THREE.PlaneGeometry(w, h);
  if (lit != null) g.add(q, lit, K.lit, [x, y, z + 0.012], [0, 0, 0], 1, glow); else g.add(q, 0x2a2436, K.glass, [x, y, z + 0.012]);
  if (!frame) return;
  g.box(w + 0.1, 0.045, 0.07, trim, K.plain, [x, y - h / 2 - 0.02, z + 0.03]).box(w + 0.08, 0.05, 0.05, trim, K.plain, [x, y + h / 2 + 0.025, z + 0.02]);
  for (const s of [-1, 1]) g.box(0.035, h, 0.045, trim, K.plain, [x + s * (w / 2 + 0.015), y, z + 0.018]);
}

export interface Block { x: number; z: number; w: number; h: number; d: number; wall: number; trim: number; lit: number; kind: Kind; litK?: number; ruin?: number; yaw?: number; detail?: boolean; cell?: number }
/** A building of the skyline: bays, cornices, windows; `ruin` 0–1 bites its top off and opens its floors. */
export function block(g: SetGeo, r: Rnd, b: Block): void {
  const ruin = b.ruin ?? 0, cell = b.cell ?? 0.36, bays = Math.max(2, Math.round(b.w / 0.55)), bw = b.w / bays, tint = new THREE.Color(b.wall).multiplyScalar(0.8 + r() * 0.4);
  const wild = new THREE.Color(tint).multiplyScalar(0.7);
  g.at([b.x, 0, b.z], [0, b.yaw ?? (r() - 0.5) * 0.2, ruin > 0.5 && r() < 0.4 ? (r() - 0.5) * 0.14 : 0], 1, () => {
    let prev = b.h;
    for (let i = 0; i < bays; i++) {
      const x = -b.w / 2 + (i + 0.5) * bw, bite = ruin ? Math.pow(r(), 1.4) * ruin * b.h * 0.65 : 0, h = Math.max(0.35, b.h - bite);
      g.box(bw + 0.002, h, b.d, tint, b.kind, [x, h / 2, 0]);
      if (ruin && bite > 0.15) {                                           // torn edge: slabs, beams and bent steel
        const fl = Math.floor(bite / cell);
        for (let k = 0; k <= fl; k++) if (r() < 0.7) g.box(bw * (0.35 + r() * 0.6), 0.05, b.d * (0.5 + r() * 0.4), wild, K.concrete, [x + (r() - 0.5) * bw * 0.4, h + k * cell + 0.03, -b.d * 0.1], [0, 0, (r() - 0.5) * 0.16]);
        for (let k = 0; k < 3; k++) { const px = x + (r() - 0.5) * bw * 0.8, l = 0.15 + r() * 0.45; g.bar([px, h - 0.05, b.d * 0.3], [px + (r() - 0.5) * 0.25, h + l, b.d * 0.3 + (r() - 0.5) * 0.2], 0.011, 0x3a2420, K.metal, 4); }
        g.box(bw * 0.4, 0.16 + r() * 0.2, b.d * 0.9, tint, b.kind, [x + (r() < 0.5 ? -1 : 1) * bw * 0.28, h + 0.08, 0]);
      }
      if (b.detail && Math.abs(h - prev) < 0.01 && i) g.box(0.05, h, 0.05, b.trim, K.concrete, [x - bw / 2, h / 2, b.d / 2 + 0.015]);     // pilaster
      const floors = Math.floor((h - 0.18) / cell);
      for (let f = 0; f < floors; f++) {
        const y = 0.26 + f * cell + cell * 0.22, roll = r();
        if (roll > 0.94) continue;
        const on = roll < (b.litK ?? 0.3);
        pane(g, x, y, b.d / 2, bw * 0.5, cell * 0.58, on ? b.lit : null, b.trim, 0.9 + r() * 0.9, b.detail);
      }
      prev = h;
    }
    if (ruin < 0.35) {
      g.box(b.w + 0.1, 0.07, b.d + 0.1, b.trim, K.concrete, [0, b.h + 0.02, 0]).box(b.w + 0.04, 0.1, b.d + 0.04, tint, b.kind, [0, b.h + 0.1, 0]);
      const roll = r();
      if (roll < 0.35) tank(g, r, [(r() - 0.5) * b.w * 0.5, b.h + 0.12, 0], 0.32);
      else if (roll < 0.6) { const x = (r() - 0.5) * b.w * 0.6; g.bar([x, b.h, 0], [x, b.h + 0.9, 0], 0.012, 0x2a2030, K.metal, 4); for (let i = 0; i < 3; i++) g.bar([x - 0.14 + i * 0.03, b.h + 0.5 + i * 0.13, 0], [x + 0.14 - i * 0.03, b.h + 0.5 + i * 0.13, 0], 0.008, 0x2a2030, K.metal, 3); }
      else g.box(0.36, 0.2, 0.3, wild, K.metal, [(r() - 0.5) * b.w * 0.5, b.h + 0.22, 0]);
    }
    if (b.detail && b.h > 1.5 && r() < 0.6) {                              // fire escape
      const x = (r() - 0.5) * b.w * 0.4, z = b.d / 2 + 0.12, iron = 0x1c1622;
      for (let f = 1; f * cell * 2 < b.h - 0.3; f++) { const y = f * cell * 2; g.box(0.6, 0.02, 0.2, iron, K.metal, [x, y, z]); g.bar([x - 0.28, y + 0.16, z + 0.1], [x + 0.28, y + 0.16, z + 0.1], 0.008, iron, K.metal, 3); const s = f % 2 ? 1 : -1; g.bar([x - 0.22 * s, y, z], [x + 0.22 * s, y + cell * 2, z], 0.012, iron, K.metal, 3).bar([x - 0.3 * s, y, z], [x + 0.14 * s, y + cell * 2, z], 0.012, iron, K.metal, 3); }
    }
  });
}

/** A rooftop water tank on legs. */
export function tank(g: SetGeo, r: Rnd, p: V, s: number): void {
  g.at(p, [0, r() * 3, 0], s, () => {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.bar([x * 0.42, 0, z * 0.42], [x * 0.36, 0.8, z * 0.36], 0.05, 0x241a22, K.metal, 4);
    g.cyl(0.55, 0.55, 0.95, 0x6a4632, K.boards, [0, 1.25, 0], [0, 0, 0], 14).add(new THREE.ConeGeometry(0.64, 0.42, 14), 0x3a2a34, K.metal, [0, 1.93, 0]);
    for (const y of [0.95, 1.5]) g.add(new THREE.TorusGeometry(0.56, 0.025, 4, 16), 0x241a22, K.metal, [0, y, 0], [Math.PI / 2, 0, 0]);
  });
}

/** A wrecked car. Its side is a real profile: bonnet, windscreen, roof, boot, wheel arches. */
export function car(g: SetGeo, r: Rnd, p: V, yaw: number, paint: number, roll = 0, lamp = 0): void {
  g.at(p, [0, yaw, roll], 0.86, () => {
    const W = 0.78;
    const wheel = (cx: number): [number, number][] => arc(cx, 0.17, 0.21, Math.PI, 0, 7);
    const body: [number, number][] = [[-0.98, 0.2], ...wheel(-0.6), ...wheel(0.58), [0.97, 0.2], [0.98, 0.42], [0.88, 0.5], [0.42, 0.54], [-0.55, 0.55], [-0.95, 0.5], [-1.0, 0.36]];
    g.slab(body, W, paint, K.paint, [0, 0, 0], [0, 0, 0], 0.045);
    g.slab([[-0.62, 0.53], [0.42, 0.53], [0.14, 0.84], [-0.38, 0.85]], W * 0.82, 0x1a1622, K.glass, [0, 0, 0], [0, 0, 0], 0.03);
    g.slab([[-0.4, 0.835], [0.16, 0.825], [0.12, 0.88], [-0.36, 0.89]], W * 0.8, paint, K.paint, [0, 0, 0], [0, 0, 0], 0.02);
    for (const s of [-1, 1]) for (const [a, b] of [[[-0.62, 0.54], [-0.39, 0.86]], [[-0.1, 0.54], [-0.1, 0.86]], [[0.42, 0.54], [0.15, 0.85]]] as [number, number][][]) g.bar([a[0], a[1], s * W * 0.41], [b[0], b[1], s * W * 0.39], 0.022, paint, K.paint, 4);
    for (const x of [-0.6, 0.58]) for (const s of [-1, 1]) if (r() < 0.86) { g.cyl(0.175, 0.175, 0.14, 0x14101a, K.plain, [x, 0.165, s * (W / 2 - 0.03)], [Math.PI / 2, 0, 0], 14); g.cyl(0.09, 0.09, 0.15, 0x8a8a96, K.metal, [x, 0.165, s * (W / 2 - 0.028)], [Math.PI / 2, 0, 0], 8); }
    g.box(0.06, 0.09, W * 0.96, 0x77707e, K.metal, [1.0, 0.27, 0]).box(0.06, 0.09, W * 0.96, 0x77707e, K.metal, [-1.01, 0.27, 0]);
    for (const s of [-1, 1]) g.ball(0.062, lamp ? 0xfff0c0 : 0x5a5662, K.plain, [0.98, 0.4, s * 0.26], [0.5, 1, 1], lamp && s > 0 ? lamp : 0, 8).box(0.02, 0.06, 0.13, 0xb01828, K.plain, [-1.02, 0.42, s * 0.27], [0, 0, 0], lamp * 0.4);
  });
}

/** The school bus: rounded roof, nose, a row of windows, black rails, warning lights. */
export function bus(g: SetGeo, p: V, rot: V, lit: number): void {
  const Y = 0xe8a416, INK = 0x15101a;
  g.at(p, rot, 1, () => {
    const W = 0.96, side: [number, number][] = [[-1.7, 0.24], [1.22, 0.24], [1.22, 0.62], [1.18, 1.18], [1.08, 1.3], [-1.6, 1.32], [-1.7, 1.22]];
    g.slab(side, W, Y, K.paint, [0, 0, 0], [0, 0, 0], 0.07);
    g.slab([[1.15, 0.24], [1.82, 0.24], [1.84, 0.5], [1.74, 0.64], [1.15, 0.72]], W * 0.86, Y, K.paint, [0, 0, 0], [0, 0, 0], 0.05);
    for (const s of [-1, 1]) {
      for (const y of [0.42, 0.64]) g.box(2.86, 0.035, 0.02, INK, K.plain, [-0.24, y, s * (W / 2 + 0.005)]);
      for (let i = 0; i < 7; i++) {
        const q = new THREE.PlaneGeometry(0.29, 0.31), on = i % 3 !== 1;
        g.add(q, on ? lit : 0x2a2436, on ? K.lit : K.glass, [-1.44 + i * 0.37, 0.96, s * (W / 2 + 0.008)], [0, s > 0 ? 0 : Math.PI, 0], 1, on ? 1.1 : 0);
        g.box(0.045, 0.36, 0.03, Y, K.paint, [-1.255 + i * 0.37, 0.96, s * (W / 2 + 0.008)]);
      }
      for (const x of [-1.1, 1.3]) g.cyl(0.24, 0.24, 0.16, 0x120e16, K.plain, [x, 0.22, s * (W / 2 - 0.05)], [Math.PI / 2, 0, 0], 16).cyl(0.11, 0.11, 0.18, 0x9a94a2, K.metal, [x, 0.22, s * (W / 2 - 0.048)], [Math.PI / 2, 0, 0], 8);
      g.ball(0.055, 0xff3a2a, K.plain, [1.18, 1.25, s * 0.3], 1, 1.6, 8).ball(0.075, 0xfff2c8, K.plain, [1.84, 0.44, s * 0.27], [0.4, 1, 1], 1.7, 8);
    }
    g.add(new THREE.PlaneGeometry(W * 0.8, 0.42), 0x2a2436, K.glass, [1.225, 0.96, 0], [0, Math.PI / 2, 0]);
    g.box(0.05, 0.1, W * 0.94, INK, K.metal, [1.87, 0.26, 0]).box(0.05, 0.1, W, INK, K.metal, [-1.76, 0.28, 0]);
    g.box(0.02, 0.13, 0.62, INK, K.plain, [1.2, 1.22, 0]);
    g.cyl(0.13, 0.13, 0.02, 0xd8202a, K.paint, [0.55, 0.62, W / 2 + 0.14], [Math.PI / 2, 0, 0], 8);     // the little stop sign
  });
}

/** Street lamp with a hanging lantern. */
export function lamp(g: SetGeo, p: V, h: number, side: number, light: number, lean = 0): void {
  g.at(p, [0, 0, lean], 1, () => {
    const I = 0x1c1624;
    g.cyl(0.035, 0.05, h, I, K.metal, [0, h / 2, 0], [0, 0, 0], 8).cyl(0.09, 0.12, 0.16, I, K.metal, [0, 0.08, 0], [0, 0, 0], 8).cyl(0.06, 0.06, 0.05, I, K.metal, [0, h * 0.7, 0], [0, 0, 0], 8);
    const pts = Array.from({ length: 8 }, (_, i) => { const a = i / 7 * Math.PI; return new THREE.Vector3(side * (0.2 - Math.cos(a) * 0.2), h + Math.sin(a) * 0.2, 0); });
    g.add(loft(pts, pts.map(() => 0.02), 6), I, K.metal);
    const x = side * 0.4;
    g.add(new THREE.ConeGeometry(0.13, 0.1, 8), I, K.metal, [x, h - 0.06, 0]).cyl(0.085, 0.055, 0.18, light, K.plain, [x, h - 0.2, 0], [0, 0, 0], 8, 2).cyl(0.06, 0.06, 0.03, I, K.metal, [x, h - 0.3, 0], [0, 0, 0], 8);
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28 + 0.4; g.bar([x + Math.cos(a) * 0.09, h - 0.1, Math.sin(a) * 0.09], [x + Math.cos(a) * 0.06, h - 0.3, Math.sin(a) * 0.06], 0.007, I, K.metal, 3); }
  });
}

/** A fluted column, whole or broken. */
export function column(g: SetGeo, r: Rnd, p: V, h: number, rad: number, color: number, broken = false): void {
  g.at(p, [0, r(), broken ? (r() - 0.5) * 0.12 : 0], 1, () => {
    g.box(rad * 3, rad * 0.7, rad * 3, color, K.stone, [0, rad * 0.35, 0]).cyl(rad * 1.25, rad * 1.35, rad * 0.5, color, K.concrete, [0, rad * 0.95, 0], [0, 0, 0], 14);
    const drums = Math.max(2, Math.round(h / 0.4)), dh = h / drums;
    for (let i = 0; i < drums; i++) g.cyl(rad * (1 - 0.16 * (i + 1) / drums), rad * (1 - 0.16 * i / drums), dh * 0.97, color, K.concrete, [(r() - 0.5) * 0.02, rad * 1.2 + dh * (i + 0.5), 0], [broken && i === drums - 1 ? 0.18 : 0, r(), 0], 12);
    if (!broken) g.cyl(rad * 1.35, rad * 0.9, rad * 0.6, color, K.concrete, [0, rad * 1.5 + h, 0], [0, 0, 0], 14).box(rad * 2.9, rad * 0.5, rad * 2.9, color, K.stone, [0, rad * 2 + h, 0]);
  });
}

/** Broken masonry in a heap. */
export function rubble(g: SetGeo, r: Rnd, p: V, size: number, color: number, kind: Kind = K.concrete, n = 9): void {
  g.at(p, [0, r() * 6, 0], size, () => {
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(r()), a = r() * 6.28, s = 0.12 + r() * 0.3 * (1.15 - d);
      const o = new THREE.DodecahedronGeometry(s, 0), q = o.attributes.position;
      for (let j = 0; j < q.count; j++) { const k = 0.8 + 0.4 * Math.abs(Math.sin(q.getX(j) * 91 + q.getY(j) * 57 + q.getZ(j) * 33 + i)); q.setXYZ(j, q.getX(j) * k * 1.3, q.getY(j) * k * 0.8, q.getZ(j) * k); }
      o.computeVertexNormals();
      g.add(o, color, kind, [Math.cos(a) * d * 0.8, s * 0.5 + (1 - d) * 0.22, Math.sin(a) * d * 0.45], [r() * 3, r() * 6, r() * 3]);
    }
  });
}

/** An oil drum; `slime` spills something that glows. */
export function drum(g: SetGeo, p: V, color: number, slime = 0, tip = 0): void {
  g.at(p, [0, 0.4, tip], 1, () => {
    g.cyl(0.19, 0.19, 0.52, color, K.metal, [0, tip ? 0 : 0.26, 0], [0, 0, 0], 16);
    for (const y of [-0.25, -0.08, 0.09, 0.25]) g.add(new THREE.TorusGeometry(0.192, 0.013, 5, 18), color, K.metal, [0, y + (tip ? 0 : 0.26), 0], [Math.PI / 2, 0, 0]);
    if (slime) {
      g.cyl(0.165, 0.165, 0.02, slime, K.plain, [0, (tip ? 0 : 0.26) + 0.262, 0], [0, 0, 0], 16, 1.7);
      for (let i = 0; i < 3; i++) g.add(new THREE.CapsuleGeometry(0.022, 0.12 + i * 0.06, 3, 6), slime, K.plain, [Math.sin(i * 1.4 - 0.9) * 0.19, (tip ? 0 : 0.26) + 0.17 - i * 0.03, Math.cos(i * 1.4 - 0.9) * 0.19], [0, 0, 0], 1, 1.5);
    }
  });
}

/** Dead grass: a few bent blades. */
export function tuft(g: SetGeo, r: Rnd, p: V, s: number, color: number): void {
  const n = 5 + (r() * 4 | 0), P: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, l = (0.5 + r() * 0.6) * s, w = 0.025 * s + 0.008, bx = Math.cos(a) * 0.05 * s, bz = Math.sin(a) * 0.05 * s, out = 0.35 * l * (0.4 + r());
    P.push(bx - Math.sin(a) * w, 0, bz + Math.cos(a) * w, bx + Math.sin(a) * w, 0, bz - Math.cos(a) * w, bx + Math.cos(a) * out, l, bz + Math.sin(a) * out);
    P.push(bx + Math.sin(a) * w, 0, bz - Math.cos(a) * w, bx - Math.sin(a) * w, 0, bz + Math.cos(a) * w, bx + Math.cos(a) * out, l, bz + Math.sin(a) * out);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.add(o, color, K.cloth, p);
}
