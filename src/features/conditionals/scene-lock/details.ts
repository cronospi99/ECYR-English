/* Small pieces that tell something: the lid of the air pipe, the bell that lost its clapper, the hole in the hull,
   the beams of the headlamps and the ring of light with which an instrument speaks. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, tube, type RGB } from '../scene/builder';
import { BRASS, BRONZE, COPPER } from '../scene/kit';
import type { Uniforms } from '../scene/materials';
import { assemble, type Mats } from '../scene/props';
import { plate, turned } from '../vault/solids';
import { CRAFT } from '../physics/lock/layout';

const named = (b: Builder, mats: Mats, name: string) => { const g = assemble(b, mats); g.name = name; return g; };

/** Lid over the end of the air pipe. Origin in its hinge, at the back; it opens by turning about X. */
export function buildLid(mats: Mats) {
  const b = new Builder(true);
  b.add('metal', lathe([[0, 0], [0.27, 0], [0.28, 0.04], [0.2, 0.09], [0.06, 0.13], [0.05, 0.2], [0, 0.21]], 18), { at: [0, 0.02, 0.26], color: BRASS, kind: -0.15 });
  b.box('metal', 0, 0.03, 0.04, 0.12, 0.06, 0.2, { color: BRONZE, b: 0.01, solid: false });
  return named(b, mats, 'lid');
}
/** What they did to the broken bell: a sling of cloth that ties its mouth, and a crack. Same origin as the bell. */
export function buildGag(mats: Mats) {
  const b = new Builder(false), cloth: RGB = [0.46, 0.10, 0.06], ring = (y: number, r: number, k: number) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return [Math.cos(a) * r, y + Math.sin(a * 2 + k) * 0.035, Math.sin(a) * r] as const; });
  for (const [y, r, k] of [[-0.69, 0.465, 0], [-0.61, 0.435, 1.4], [-0.54, 0.40, 2.6]] as const) b.add('stone', tube(ring(y, r, k), 0.042, 40, 6, true), { color: cloth, kind: 4 });
  for (const s of [-1, 1]) b.add('stone', tube([[0.06 * s, -0.62, 0.44], [0.17 * s, -0.74, 0.50], [0.11 * s, -0.93, 0.47], [0.2 * s, -1.06, 0.45]], 0.032, 12, 5), { color: cloth, kind: 4 });
  b.add('stone', lathe([[0, -0.07], [0.07, -0.05], [0.08, 0.02], [0, 0.07]], 9), { at: [0, -0.64, 0.46], color: cloth, kind: 4 });
  b.add('metal', prism([[-0.02, -0.5], [0.03, -0.46], [-0.005, -0.33], [0.045, -0.2], [0.01, -0.1], [0, -0.2], [-0.04, -0.33]], 0.02), { at: [0.1, 0.02, 0.335], rot: [-0.28, 0.3, 0], color: [0.012, 0.01, 0.008], kind: -1 });
  return named(b, mats, 'gag');
}
/** Where the hull is torn, in the frame of the bathyscaphe (its front flank). */
export const HOLE = new THREE.Vector3(-0.30, -0.18, CRAFT.radius * 0.93);
export function buildHole(mats: Mats) {
  const b = new Builder(false), r = random(8), n = 11, edge = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, q = 0.2 + r() * 0.1; return [Math.cos(a) * q * 1.25, Math.sin(a) * q] as const; });
  b.add('metal', prism(edge, 0.03), { at: [0, 0, -0.03], color: [0.008, 0.008, 0.007], kind: -1 });
  edge.forEach(([x, y], k) => { // petals of torn plate, bent outwards
    const a = Math.atan2(y, x), q = Math.hypot(x, y), w = 0.07 + r() * 0.04, l = 0.09 + r() * 0.09;
    b.add('metal', plate([[-w, 0], [w, 0], [w * 0.25, l], [-w * 0.35, l * 0.8]], 0.022, 0.006), { matrix: new THREE.Matrix4().makeRotationZ(a - Math.PI / 2).multiply(new THREE.Matrix4().makeTranslation(0, q * 0.94, 0)).multiply(new THREE.Matrix4().makeRotationX(0.95 + r() * 0.35)), color: k % 3 ? COPPER : [0.72, 0.36, 0.17], kind: -0.25 });
  });
  for (const [x, y, t] of [[-0.42, 0.22, 2.4], [0.44, -0.15, -0.5], [0.3, 0.28, 0.9]]) b.add('metal', plate([[-0.012, 0], [0.014, 0], [0.004, 0.2], [-0.006, 0.17]], 0.012, 0.003), { at: [x * 0.7, y * 0.9, -0.005], rot: [0, 0, t - Math.PI / 2], color: [0.01, 0.009, 0.008], kind: -1 });
  const g = named(b, mats, 'hole'); g.position.copy(HOLE); return g;
}
/** Two cones of light in the water, in the frame of the bathyscaphe. `uOn` 0..1. */
export function buildBeams(u: Uniforms, uOn: { value: number }) {
  const p: number[] = [], q: number[] = [], n: number[] = [], i: number[] = [], seg = 20, L = 6.5;
  for (const s of [-1, 1]) for (let k = 0; k <= seg; k++) for (const t of [0, 1]) { const a = (k / seg) * Math.PI * 2, r = 0.15 + t * 1.15; p.push(1.62 + t * L, 0.72 - t * 0.55 + Math.cos(a) * r, s * 0.62 + Math.sin(a) * r); n.push(-0.17, Math.cos(a), Math.sin(a)); q.push(t, k / seg); const o = p.length / 3 - 1; if (k && t) i.push(o - 3, o - 1, o - 2, o - 2, o - 1, o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(i);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uOn },
    vertexShader: 'varying vec2 q; varying vec3 vN,vV,vW; void main(){ q=uv; vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; vN=normalMatrix*normal; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform float uTime,uOn; uniform sampler2D uFoamTex; varying vec2 q; varying vec3 vN,vV,vW; void main(){ float f=abs(dot(normalize(vN),normalize(vV))), d=texture2D(uFoamTex,vW.xy*.16+vec2(-uTime*.02,uTime*.012)).b; gl_FragColor=vec4(vec3(1.,.80,.46)*uOn*.34*f*f*pow(1.-q.x,1.7)*(.55+.9*d),1.); }',
  }));
  m.name = 'beams'; m.userData.skin = true; m.frustumCulled = false; m.renderOrder = 5; return m;
}
/** Rings of light that open around an instrument when it speaks. One at a time. */
export function createPing() {
  const uAge = { value: 9 }, uHue = { value: new THREE.Color(1, 0.7, 0.3) }, uSize = { value: 1 };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uAge, uHue, uSize },
    vertexShader: 'uniform float uSize; varying vec2 q; void main(){ q=position.xy; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*uSize; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform float uAge; uniform vec3 uHue; varying vec2 q; void main(){ float d=length(q); if(d>1.) discard; float a=0.; for(int i=0;i<3;i++){ float t=uAge*.95-float(i)*.27; if(t>0.&&t<1.){ float r=.20+.78*(1.-(1.-t)*(1.-t)); a+=smoothstep(.055,.0,abs(d-r))*(1.-t)*(1.-t); } } a+=.55*exp(-d*d*9.)*exp(-uAge*3.); gl_FragColor=vec4(uHue*a,1.); }',
  }));
  mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.layers.set(1); mesh.userData.skin = true; mesh.name = 'ping';
  return {
    mesh,
    fire(at: readonly [number, number, number], size: number, color: RGB) { mesh.position.set(...at); uSize.value = size; uHue.value.setRGB(...color); uAge.value = 0; mesh.visible = true; },
    step(dt: number) { if (!mesh.visible) return; uAge.value += dt; if (uAge.value > 1.7) mesh.visible = false; },
  };
}
/** Brass helmet of a diver, hung by its collar. Used by the cabin. */
export function helmet(b: Builder, x: number, y: number, z: number, ry: number, n: number) {
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), T = new THREE.Matrix4(), put = (g: ReturnType<typeof lathe>, dx: number, dy: number, dz: number, color: RGB, kind = -0.1) => b.add('metal', g, { matrix: new THREE.Matrix4().copy(M).multiply(T.makeTranslation(dx, dy, dz)), color, kind });
  put(lathe([[0.17, -0.2], [0.24, -0.2], [0.23, -0.15], [0.16, -0.12], [0.19, -0.04], [0.19, 0.05], [0.14, 0.14], [0.06, 0.19], [0, 0.2]], n), 0, 0, 0, [0.80, 0.42, 0.17]);
  put(turned([[0.11, 0], [0.11, 0.05], [0.075, 0.06], [0.07, 0.02]], n, 0.008), 0, 0.01, 0.15, BRASS); put(turned([[0.075, 0.02], [0, 0.03]], n, 0), 0, 0.01, 0.15, [0.02, 0.045, 0.045], -0.8);
  put(raw(new THREE.TorusGeometry(0.05, 0.014, 5, 10)), 0, 0.22, 0, BRONZE);
}
