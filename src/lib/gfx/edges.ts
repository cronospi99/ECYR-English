/* The last pass of a 3D game: it follows every edge of the finished picture to both of its ends and blends the steps away
   (the idea of FXAA 3.11, long edges included), then adds a grain that keeps dark skies from banding.
   It works on the picture as it is seen (after the tone curve), so it also mends what MSAA can't: the rim of something very
   bright against something dark. Put it after OutputPass. */
import { Vector2 } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const EDGES = {
  uniforms: { tDiffuse: { value: null }, px: { value: new Vector2(1, 1) }, uT: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 px; uniform float uT;
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
float L(vec2 u) { return lum(texture2D(tDiffuse, u).rgb); }
vec3 smoothed(vec2 u) {
  vec3 M = texture2D(tDiffuse, u).rgb;
  float m = lum(M), n = L(u + vec2(0., px.y)), s = L(u - vec2(0., px.y)), e = L(u + vec2(px.x, 0.)), w = L(u - vec2(px.x, 0.));
  float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), rg = hi - lo;
  if (rg < max(.028, hi * .10)) return M;
  float ne = L(u + px), sw = L(u - px), nw = L(u + vec2(-px.x, px.y)), se = L(u + vec2(px.x, -px.y));
  float h = abs(nw + sw - 2. * w) + 2. * abs(n + s - 2. * m) + abs(ne + se - 2. * e);
  float v = abs(nw + ne - 2. * n) + 2. * abs(w + e - 2. * m) + abs(sw + se - 2. * s);
  bool hz = h >= v;
  float a = hz ? s : w, b = hz ? n : e, ga = abs(a - m), gb = abs(b - m);
  vec2 st = hz ? vec2(0., px.y) : vec2(px.x, 0.);
  bool A = ga >= gb; if (A) st = -st;
  float mid = .5 * ((A ? a : b) + m), g = .25 * max(ga, gb);
  vec2 q = u + st * .5, d = hz ? vec2(px.x, 0.) : vec2(0., px.y), p1 = q - d, p2 = q + d;
  float l1 = L(p1) - mid, l2 = L(p2) - mid; bool d1 = abs(l1) >= g, d2 = abs(l2) >= g;
  float k = 1.5;
  for (int i = 0; i < 9; i++) {
    if (d1 && d2) break;
    if (!d1) { p1 -= d * k; l1 = L(p1) - mid; d1 = abs(l1) >= g; }
    if (!d2) { p2 += d * k; l2 = L(p2) - mid; d2 = abs(l2) >= g; }
    if (i > 2) k = 2.;
    if (i > 5) k = 4.;
  }
  float t1 = hz ? u.x - p1.x : u.y - p1.y, t2 = hz ? p2.x - u.x : p2.y - u.y, len = t1 + t2;
  float f = .5 - min(t1, t2) / len;
  if (((t1 < t2 ? l1 : l2) < 0.) == (m - mid < 0.)) f = 0.;
  float sub = clamp(abs((2. * (n + s + e + w) + ne + nw + se + sw) / 12. - m) / rg, 0., 1.);
  sub = smoothstep(0., 1., sub); f = max(f, sub * sub * .6);
  return texture2D(tDiffuse, u + st * f).rgb;
}
void main() {
  vec3 c = smoothed(vUv);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + fract(uT) * 61.) * 43758.5453) - .5) / 220.;
  gl_FragColor = vec4(c, 1.);
}`,
};

export class EdgePass extends ShaderPass {
  constructor() { super(EDGES); }
  override setSize(w: number, h: number) { (this.uniforms.px!.value as Vector2).set(1 / Math.max(1, w), 1 / Math.max(1, h)); }
}
