/* Language Defenders — everything in the sets that moves by itself: the sky with its moon, flames,
   smoke, mist, embers, ash and bats. Each is a single draw whose motion happens on the GPU, so a
   burning skyline costs the processor nothing per frame. */
import * as THREE from 'three';
import { noiseTexture, rng } from './kit';

type C = number;
const col = (c: C, k = 1) => new THREE.Color(c).multiplyScalar(k);
const FIT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';   // each include needs a line of its own

export interface SkyLook { top: C; mid: C; hor: C; cloud: C; lit: C; moon: C; moonAt: [number, number]; moonR: number; stars: number; clouds: number; sun?: boolean }

/** The sky: a gradient, a huge cratered moon (or a low sun), drifting clouds lit from below and stars. */
export function skyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    depthWrite: false, fog: false,
    uniforms: {
      t: { value: 0 }, flash: { value: 0 }, noiseT: { value: noiseTexture() },
      top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
      cloud: { value: new THREE.Color() }, lit: { value: new THREE.Color() }, moonC: { value: new THREE.Color() },
      moon: { value: new THREE.Vector3(3, 2, 1) }, span: { value: new THREE.Vector2(0, 4) }, amt: { value: new THREE.Vector3(1, 0.5, 0) },
    },
    vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); p = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      varying vec2 p; uniform float t, flash; uniform vec3 top, mid, hor, cloud, lit, moonC, moon, amt; uniform vec2 span; uniform sampler2D noiseT;
      float h(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float y = clamp((p.y - span.x) / span.y, 0.0, 1.0);
        vec3 c = mix(mix(hor, mid, smoothstep(0.0, 0.42, y)), top, smoothstep(0.3, 1.0, y));
        // stars
        vec2 sc = p * 2.6, si = floor(sc), sf = fract(sc) - 0.5; float sr = h(si);
        float tw = 0.6 + 0.4 * sin(t * (1.0 + sr * 3.0) + sr * 40.0);
        c += amt.x * step(0.84, sr) * smoothstep(0.09, 0.0, length(sf - (vec2(h(si + 3.0), h(si + 9.0)) - 0.5) * 0.7)) * tw * smoothstep(0.25, 0.7, y) * vec3(0.9, 0.95, 1.1);
        // the moon
        vec2 q = (p - moon.xy) / moon.z; float d = length(q);
        float halo = exp(-max(d - 1.0, 0.0) * 1.5) * 0.55 + exp(-max(d - 1.0, 0.0) * 5.0) * 0.5;
        c += moonC * halo * 0.42;
        if (d < 1.02) {
          vec3 n = vec3(q, sqrt(max(0.0, 1.0 - d * d)));
          vec2 u = q * (1.0 + 0.25 * d * d);
          float seas = smoothstep(0.42, 0.66, texture2D(noiseT, u * 0.16 + 0.31).b), grit = texture2D(noiseT, u * 0.42).g;
          float rim = 0.0;
          for (int i = 0; i < 9; i++) {                         // craters: a dark bowl with a bright lip
            float k = float(i); vec2 cc = (vec2(h(vec2(k, 1.0)), h(vec2(k, 2.0))) - 0.5) * 1.55; float cr = 0.07 + 0.16 * h(vec2(k, 3.0));
            float cd = length(u - cc) / cr; rim += smoothstep(1.25, 1.0, cd) * smoothstep(0.72, 1.0, cd) * 0.16 - smoothstep(0.95, 0.3, cd) * 0.11;
          }
          float shade = 0.62 + 0.5 * clamp(dot(n, normalize(vec3(-0.5, 0.45, 0.8))), 0.0, 1.0);
          vec3 m = amt.z > 0.5 ? moonC * (1.5 - 0.35 * d) + 0.25 : moonC * (0.78 - seas * 0.3 + (grit - 0.5) * 0.3 + rim) * shade * 1.35;
          c = mix(c, m, smoothstep(1.015, 0.985, d));
        }
        // clouds: two sheets sliding at different speeds; their bellies catch the light of the ground and the moon
        vec2 cu = vec2(p.x * 0.022, p.y * 0.072);
        float a = texture2D(noiseT, cu + vec2(t * 0.0022, 0.0)).b, b = texture2D(noiseT, cu * 2.3 + vec2(t * 0.0045, 0.37)).b;
        float body = a * 0.68 + b * 0.32, below = texture2D(noiseT, cu + vec2(t * 0.0022, -0.02)).b * 0.68 + b * 0.32;
        float cover = smoothstep(0.62 - amt.y * 0.2, 0.74 - amt.y * 0.14, body) * smoothstep(0.08, 0.3, y);
        float edge = clamp((body - below) * 6.0 + 0.35, 0.0, 1.0);
        vec3 cc = mix(cloud, lit, edge * 0.75) + moonC * exp(-d * 0.8) * 0.22;
        c = mix(c, cc, cover * 0.86);
        c *= 1.0 + flash * 1.6; c += flash * vec3(0.10, 0.12, 0.2) * cover;
        gl_FragColor = vec4(c, 1.0);
        ${FIT}
      }`,
  });
}
export function paintSky(m: THREE.ShaderMaterial, k: SkyLook): void {
  const u = m.uniforms;
  u.top!.value.set(k.top); u.mid!.value.set(k.mid); u.hor!.value.set(k.hor); u.cloud!.value.set(k.cloud); u.lit!.value.set(k.lit); u.moonC!.value.set(k.moon);
  u.amt!.value.set(k.stars, k.clouds, k.sun ? 1 : 0);
  m.userData.at = k.moonAt; m.userData.r = k.moonR;
}
/** Keeps the moon inside the picture whatever the shape of the screen: `x0,x1,y1` is what the camera sees of the sky. */
export function placeMoon(m: THREE.ShaderMaterial, x0: number, x1: number, y1: number): void {
  const at = (m.userData.at as [number, number]) ?? [0.3, 0.6], w = x1 - x0, r = Math.min(((m.userData.r as number) ?? 1) * Math.min(1.7, y1 / 3.4), w * 0.16);
  m.uniforms.moon!.value.set((x0 + x1) / 2 + at[0] * w / 2, y1 * at[1], r);
  m.uniforms.span!.value.set(-0.3, y1 + 0.6);
}

/* ------------------------------------------------------------------ quads that live on the GPU */

const quad = () => { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); return g; };
const inst = (g: THREE.InstancedBufferGeometry, name: string, size: number, rows: number[][]) => { g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flat()), size)); g.instanceCount = rows.length; };

export interface Fire { p: [number, number, number]; k: number }
/** Tongues of fire: the flame shape is noise pulled upwards; its base is white-hot and it frays at the tips. */
export function flames(list: Fire[], color: C, t: { value: number }): THREE.Mesh {
  const r = rng(91), g = quad(), rows: number[][] = [], k2: number[][] = [];
  for (const f of list) for (let i = 0; i < 2; i++) { rows.push([f.p[0] + (i ? (r() - 0.5) * 0.22 * f.k : 0), f.p[1], f.p[2] + i * 0.05]); k2.push([f.k * (i ? 0.72 : 1), r() * 50]); }
  inst(g, 'at', 3, rows); inst(g, 'kp', 2, k2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { t, noiseT: { value: noiseTexture() }, hot: { value: col(color).lerp(new THREE.Color(0xffffff), 0.55) }, cold: { value: col(color) } },
    vertexShader: `attribute vec3 at; attribute vec2 kp; varying vec2 u; varying float ph; uniform float t;
      void main(){ u = vec2(uv.x * 2.0 - 1.0, uv.y); ph = kp.y; float s = kp.x * (0.92 + 0.1 * sin(t * 5.0 + ph));
        vec4 v = viewMatrix * vec4(at, 1.0); v.xy += vec2(position.x * 1.15 * s, (position.y + 0.42) * 1.55 * s); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 u; varying float ph; uniform float t; uniform sampler2D noiseT; uniform vec3 hot, cold;
      void main(){
        float y = u.y, n = texture2D(noiseT, vec2(u.x * 0.1 + ph, y * 0.11 - t * 0.115 + ph)).g, n2 = texture2D(noiseT, vec2(u.x * 0.24 - ph, y * 0.2 - t * 0.23)).g;
        float x = u.x + (n - 0.5) * 1.5 * y + (n2 - 0.5) * 0.5 * y;
        float w = 0.62 * pow(1.0 - y, 0.75) * smoothstep(-0.02, 0.16, y);
        float body = smoothstep(w, w * 0.25, abs(x)) * smoothstep(1.0, 0.55, y + (n - 0.42) * 1.05);
        float core = smoothstep(w * 0.62, 0.0, abs(x)) * smoothstep(0.62, 0.05, y + (n2 - 0.5) * 0.7);
        vec3 c = cold * vec3(1.0, 0.72, 0.7) * body * 1.5 + hot * core * 1.7;
        gl_FragColor = vec4(c, 1.0); ${FIT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = 6;
  return m;
}

export interface Puff { p: [number, number, number]; k: number; rise?: number; op?: number; n?: number; c: THREE.Color }
export interface Bank { p: [number, number, number]; w: number; h: number; v: number; op: number; c: THREE.Color }
/** Smoke columns and banks of mist, in one draw. */
export function vapour(puffs: Puff[], banks: Bank[], t: { value: number }): THREE.Mesh {
  const r = rng(17), g = quad(), at: number[][] = [], a: number[][] = [], b: number[][] = [], c: number[][] = [];
  for (const f of banks) { at.push(f.p); a.push([1, f.w, f.h, f.v]); b.push([r() * 9, 0, f.op, 0]); c.push([f.c.r, f.c.g, f.c.b]); }
  for (const f of puffs) { const n = f.n ?? 5; for (let i = 0; i < n; i++) { at.push(f.p); a.push([0, f.k, f.rise ?? 5, 0]); b.push([r() * 9, i / n, f.op ?? 0.55, 0]); c.push([f.c.r, f.c.g, f.c.b]); } }
  inst(g, 'at', 3, at); inst(g, 'a', 4, a); inst(g, 'b', 4, b); inst(g, 'cc', 3, c);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { t, noiseT: { value: noiseTexture() } },
    vertexShader: `attribute vec3 at, cc; attribute vec4 a, b; varying vec2 u; varying vec4 col; varying float kind, ph; uniform float t;
      void main(){
        u = uv * 2.0 - 1.0; kind = a.x; ph = b.x; vec3 p = at; vec2 s; float al;
        if (a.x > 0.5) { p.x = mod(at.x + a.w * t + 17.0, 34.0) - 17.0; s = a.yz; al = b.z * smoothstep(17.0, 13.0, abs(p.x)); }
        else { float q = fract(b.y + t * 0.085), k = a.y; p.x += sin(q * 5.0 + b.x) * 0.35 * q * k + q * 1.5 * k; p.y += q * a.z; s = vec2((0.55 + q * 2.7) * k); al = b.z * sin(min(1.0, q * 5.0) * 1.57) * (1.0 - q); }
        col = vec4(cc, al);
        vec4 v = viewMatrix * vec4(p, 1.0); v.xy += position.xy * s; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `varying vec2 u; varying vec4 col; varying float kind, ph; uniform float t; uniform sampler2D noiseT;
      void main(){
        float d = length(u), n = texture2D(noiseT, u * (kind > 0.5 ? vec2(0.12, 0.05) : vec2(0.07)) + vec2(ph + t * (kind > 0.5 ? 0.012 : 0.0), ph * 0.7 - t * (kind > 0.5 ? 0.0 : 0.02))).b;
        float a = smoothstep(1.0, 0.15, d + (n - 0.5) * 0.9 * smoothstep(1.0, 0.6, d)) * (0.5 + n) * smoothstep(1.0, 0.85, d);
        if (a < 0.004) discard;
        gl_FragColor = vec4(col.rgb * (0.8 + 0.45 * n), a * col.a); ${FIT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

/** Embers going up and ash coming down, one draw. `px` is the size in pixels of one world unit at distance 1. */
export function flecks(embers: C, nUp: number, nDown: number, farZ: number, t: { value: number }, px: { value: number }): THREE.Points {
  const r = rng(29), n = nUp + nDown, p = new Float32Array(n * 3), a = new Float32Array(n * 4), c = new Float32Array(n * 3), e = col(embers, 1.7), ash = new THREE.Color(0xb8b0c0);
  for (let i = 0; i < n; i++) {
    const up = i < nUp, z = farZ + 2 + r() * (6.2 - farZ - 2);
    p.set([(-13 + r() * 26) * (1 + Math.max(0, -z - 5) * 0.06), r() * 7, z], i * 3);
    a.set([up ? 0.2 + r() * 0.35 : -0.28 - r() * 0.24, r() * 6.28, up ? 0.035 + r() * 0.05 : 0.025 + r() * 0.03, up ? 1 : 0], i * 4);
    const k = up ? e : ash; c.set([k.r, k.g, k.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4)); g.setAttribute('cc', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { t, px },
    vertexShader: `attribute vec4 a; attribute vec3 cc; varying vec4 col; uniform float t, px;
      void main(){ vec3 p = position; p.y = mod(p.y + a.x * t, 7.0); p.x += sin(t * 0.7 + a.y) * 0.35 + (a.w < 0.5 ? mod(t * 0.2 + a.y, 4.0) - 2.0 : 0.0);
        vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = max(1.5, a.z * px / -v.z * (a.w > 0.5 ? 1.6 : 1.0));
        float tw = a.w > 0.5 ? 0.55 + 0.45 * sin(t * (4.0 + a.y) + a.y * 9.0) : 0.6; col = vec4(cc, tw * smoothstep(0.0, 0.5, p.y) * smoothstep(7.0, 5.5, p.y)); }`,
    fragmentShader: `varying vec4 col; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float k = smoothstep(1.0, 0.2, d); if (k * col.a < 0.02) discard; gl_FragColor = vec4(col.rgb, k * col.a); ${FIT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = 7;
  return m;
}

/** A few bats crossing the sky, wings and all, flapping in the vertex shader. */
export function bats(n: number, z: number, y0: number, y1: number, color: C, t: { value: number }): THREE.Mesh {
  const r = rng(61), g = new THREE.InstancedBufferGeometry(), P: number[] = [], W: number[] = [];
  const tri = (...v: [number, number, number][]) => v.forEach(([x, y, w]) => { P.push(x, y, 0); W.push(w); });
  for (const s of [-1, 1]) {                          // body half, then three webbed panels of the wing
    tri([0, 0.16, 0], [s * 0.07, 0.24, 0], [s * 0.07, 0.08, 0]); tri([0, 0.16, 0], [s * 0.07, 0.08, 0], [0, -0.12, 0]);
    tri([s * 0.07, 0.1, 0.05], [s * 0.42, 0.26, 0.5], [s * 0.34, -0.06, 0.4]); tri([s * 0.07, 0.1, 0.05], [s * 0.34, -0.06, 0.4], [s * 0.05, -0.08, 0.05]);
    tri([s * 0.42, 0.26, 0.5], [s * 0.72, 0.14, 0.8], [s * 0.34, -0.06, 0.4]); tri([s * 0.42, 0.26, 0.5], [s * 1.0, 0.02, 1], [s * 0.72, 0.1, 0.8]);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('w', new THREE.Float32BufferAttribute(W, 1));
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) rows.push([-16 + r() * 32, y0 + r() * (y1 - y0), (0.9 + r() * 1.4) * (r() < 0.5 ? -1 : 1), 0.3 + r() * 0.3]);
  inst(g, 'b', 4, rows);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false, uniforms: { t, c: { value: col(color) }, z: { value: z } },
    vertexShader: `attribute vec4 b; attribute float w; uniform float t, z;
      void main(){ float ph = b.x * 3.1, f = sin(t * (9.0 + b.w * 6.0) + ph); vec3 p = position; p.y += w * w * f * 0.62; p.x *= 1.0 - 0.22 * w * abs(f);
        vec3 c = vec3(mod(b.x + b.z * t + 17.0, 34.0) - 17.0, b.y + sin(t * 1.1 + ph) * 0.35 - f * 0.05, z); gl_Position = projectionMatrix * viewMatrix * vec4(c + p * b.w * 1.25, 1.0); }`,
    fragmentShader: `uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); ${FIT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = -4;
  return m;
}

/** Liquid light in the mouth of the gate: a slow whirl with a deep middle; it boils when someone climbs out. */
export function liquid(shape: THREE.Shape, color: C, t: { value: number }): THREE.Mesh {
  // acid green is far brighter than violet: every liquid is brought to the same strength, or its swirls burn out
  const ink = col(color), lum = ink.r * 0.21 + ink.g * 0.72 + ink.b * 0.07; ink.multiplyScalar(Math.min(1, Math.max(0.42, 0.3 / lum)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.ShaderMaterial({
    fog: false, uniforms: { t, pulse: { value: 0 }, hits: { value: [9, 9, 9].map((z) => new THREE.Vector3(0, 1.3, z)) }, c: { value: ink }, noiseT: { value: noiseTexture() } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 p; uniform float t, pulse; uniform vec3 c, hits[3]; uniform sampler2D noiseT;
      void main(){
        // rings running out from where someone broke the surface: they bend everything behind them
        vec2 bend = vec2(0.0); float crest = 0.0;
        for (int i = 0; i < 3; i++) {
          vec2 e = p - hits[i].xy; float d = length(e) + 0.001, age = hits[i].z, front = age * 2.1;
          float w = sin((d - front) * 15.0) * smoothstep(front + 0.12, front - 0.05, d) * exp(-age * 2.3) * exp(-d * 0.35);
          bend += e / d * w; crest += w;
        }
        // the surface never rests: slow swells going up and down it
        float swell = sin(p.y * 5.2 - t * 2.1 + sin(p.x * 3.1 + t * 0.9) * 1.3);
        bend += vec2(cos(p.y * 4.0 + t * 1.3), swell) * 0.06;
        vec2 s = p + bend * 0.16;
        vec2 q = (s - vec2(0.0, 1.75)) * vec2(1.0, 0.62); float r = length(q), a = atan(q.y, q.x);
        float sw = a + 2.4 / (r + 0.35) - t * 0.55;
        float n = texture2D(noiseT, vec2(cos(sw), sin(sw)) * 0.055 * (0.6 + r) + vec2(t * 0.006, r * 0.09 - t * 0.02)).b, n2 = texture2D(noiseT, s * 0.07 + vec2(n * 0.12, -t * 0.03)).g;
        float arms = 0.5 + 0.5 * sin(sw * 3.0 + n * 7.0);
        float glow = smoothstep(0.35, 0.95, arms * 0.55 + n2 * 0.65) * smoothstep(0.1, 0.8, r);
        float rim = smoothstep(0.5, 1.15, r);
        vec3 k = mix(vec3(0.012, 0.006, 0.03), c * 0.22, smoothstep(0.0, 0.9, r)) + c * (glow * 0.75 + rim * 0.55);
        k += mix(c, vec3(1.0), 0.5) * pulse * smoothstep(1.1, 0.0, r) * (0.4 + n2) * 0.32 + c * pulse * 0.22;
        // light catches the swells, the crests of the rings and the drips running down
        float drip = smoothstep(0.6, 0.78, texture2D(noiseT, vec2(p.x * 0.42 + bend.x * 0.05, p.y * 0.035 + t * 0.03)).r) * smoothstep(3.1, 1.0, p.y);
        k += c * (smoothstep(0.55, 1.0, swell * 0.5 + n2) * 0.3 + drip * 0.55);
        k += mix(c, vec3(1.0), 0.55) * max(crest, 0.0) * 1.7; k *= 1.0 + min(crest, 0.0) * 0.7;
        gl_FragColor = vec4(k, 1.0); ${FIT} }`,
  }));
  return m;
}
