/* What lives on the other side of the glass: worked rocks with coral, weed that leans with the current, shoals, and
   the two boats with their net. Each moving kind is one draw. */
import * as THREE from 'three';
import { Builder, lathe, prism, random, raw, tube, type RGB, type Raw } from '../scene/builder';
import { BRASS, LAMP, TIMBER, type P3 } from '../scene/kit';
import type { Uniforms } from '../scene/materials';
import { assemble, type Mats } from '../scene/props';
import { SEA_Y } from '../physics/lock/layout';
import { LIT } from './layout';

/** Rock in layers, as the sea leaves them: a round stone cut in shelves and broken by folds. */
function rock(seed: number, w: number, h: number, d: number, detail: number): Raw {
  const g = raw(new THREE.IcosahedronGeometry(1, detail)), q = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3();
  const at = (v: THREE.Vector3, out: THREE.Vector3) => {
    const n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.z * 2.7 - seed * 2) * 0.22 + Math.sin(v.x * 6.3 + v.y * 4 + seed * 3) * Math.sin(v.z * 7.1 + seed) * 0.1 + Math.sin(v.y * 13 + v.x * 9 + seed) * Math.cos(v.z * 15) * 0.035, k = 1 + n;
    const y = v.y * k * h, shelf = h * 0.3, f = y / shelf - Math.floor(y / shelf), step = (Math.floor(y / shelf) + THREE.MathUtils.smoothstep(f, 0.55, 0.95)) * shelf, ledge = 1 + 0.13 * Math.sin(f * Math.PI);
    return out.set(v.x * k * ledge * w, y + (step - y) * 0.6, v.z * k * ledge * d);
  };
  for (let k = 0; k < g.p.length; k += 3) {
    q.set(g.p[k], g.p[k + 1], g.p[k + 2]).normalize(); if (Math.abs(q.y) > 0.999) t.set(1, 0, 0); else t.set(-q.z, 0, q.x).normalize(); s.crossVectors(q, t);
    at(q, A); at(t.multiplyScalar(0.05).add(q).normalize(), B); at(s.multiplyScalar(0.05).add(q).normalize(), C);
    B.sub(A); C.sub(A); B.cross(C).normalize(); if (B.dot(q) < 0) B.negate();
    g.p[k] = A.x; g.p[k + 1] = A.y; g.p[k + 2] = A.z; g.n[k] = B.x; g.n[k + 1] = B.y; g.n[k + 2] = B.z;
  }
  return g;
}
const ROCKS: readonly (readonly [number, number, number, number, number])[] = [ // x, z, half width, height, half depth
  [6.6, -5.5, 1.15, 1.9, 0.7], [8.0, -5.7, 0.8, 1.1, 0.5], [11.4, -5.3, 1.5, 2.6, 0.9], [13.3, -5.6, 1.1, 1.6, 0.6], [16.4, -4.6, 1.7, 2.1, 1.0], [18.6, -3.4, 1.2, 1.3, 1.0],
  [9.6, 0.9, 0.75, 0.55, 0.5], [13.6, 0.7, 1.0, 0.85, 0.6], [17.4, 0.3, 1.1, 1.0, 0.7],
];
export function reef(b: Builder, fine: boolean) {
  const r = random(21);
  ROCKS.forEach(([x, z, w, h, d], k) => b.add('stone', rock(k * 1.7 + 0.4, w, h, d, fine ? (k < 6 ? 8 : 6) : 3), { at: [x, 0.15, z], rot: [0, r() * 0.8 - 0.4, 0], color: k % 2 ? [0.155, 0.165, 0.125] : [0.12, 0.15, 0.125] }));
  // coral: trees of three forks, fans and little chimneys, in the faded rose and ochre it has under water
  const tree = (x: number, y: number, z: number, s: number, color: RGB, flat: number) => {
    const grow = (p: P3, a: number, e: number, l: number, n: number) => {
      const q: P3 = [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l, p[2] + Math.sin(e) * l * flat], m: P3 = [(p[0] + q[0]) / 2 + (r() - 0.5) * l * 0.2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      b.add('stone', tube([p, m, q], 0.022 * s * (n + 0.8), 3, fine ? 5 : 3), { color });
      if (n > 0) for (const k of [-1, 1]) grow(q, a + k * (0.35 + r() * 0.3), e + (r() - 0.5) * 2, l * 0.74, n - 1);
    };
    for (let k = -1; k <= 1; k++) grow([x, y, z], k * 0.5 + (r() - 0.5) * 0.2, r() - 0.5, 0.34 * s, fine ? 3 : 1);
  };
  for (const [x, y, z, s, c] of [[6.2, 1.75, -4.9, 0.9, 0], [10.7, 2.2, -4.6, 1.1, 1], [12.3, 1.1, -4.5, 0.9, 0], [15.3, 1.5, -3.8, 1.1, 1], [9.9, 0.55, 0.75, 0.6, 0], [13.2, 0.8, 0.7, 0.8, 1], [17.0, 1.1, 0.3, 0.9, 0]] as const) tree(x, y, z, s, c ? [0.50, 0.27, 0.10] : [0.46, 0.15, 0.13], 0.5);
  for (const [x, z] of [[8.9, 0.6], [12.6, 0.9], [14.9, -3.6], [7.3, -4.6]]) for (let k = 0; k < (fine ? 6 : 3); k++) { const h = 0.18 + r() * 0.34, w = 0.05 + r() * 0.04; b.add('stone', lathe([[w * 0.8, 0], [w, h], [w * 0.7, h + 0.02], [w * 0.5, h - 0.05]], fine ? 7 : 5), { at: [x + (r() - 0.5) * 0.6, 0.3, z + (r() - 0.5) * 0.4], color: [0.34, 0.27, 0.11] }); }
  // lights on the sand that show the way out
  for (const [x, z] of [[6.0, -2.2], [8.6, -1.9], [11.4, -1.1], [14.4, -0.5]]) { b.add('metal', lathe([[0.2, 0.2], [0.16, 0.4], [0.06, 0.46], [0.06, 0.7], [0.14, 0.72], [0.14, 0.78]], fine ? 12 : 7), { at: [x, 0.1, z], color: BRASS }); b.add('glow', lathe([[0.11, 0.78], [0.13, 0.88], [0.09, 0.98], [0, 1.0]], fine ? 12 : 7), { at: [x, 0.1, z], color: [0.35, 2.3, 1.0], kind: LIT.outer }); }
}
const LIGHT = 'vec3 deep=mix(vec3(.030,.165,.160),vec3(.16,.62,.56),clamp(vW.y/5.,0.,1.));';
/** Tall weed: one ribbon, drawn many times, that leans with `uFlow` (-1..1) and sways. */
export function weed(u: Uniforms, uFlow: { value: number }, fine: boolean) {
  const g = new THREE.PlaneGeometry(1, 1, 1, fine ? 9 : 5).translate(0, 0.5, 0), n = fine ? 74 : 40, r = random(5), spots = [[5.4, -5.0], [7.4, -4.9], [9.6, -5.2], [14.7, -5.1], [17.6, -3.0], [10.4, 0.8], [15.2, 0.6], [5.5, 0.9]];
  const mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uFlow },
    vertexShader: 'uniform float uTime,uFlow; varying vec3 vW; varying vec2 q; varying float s; void main(){ q=vec2(position.x*2.,position.y); float t=position.y, k=float(gl_InstanceID); vec4 o=instanceMatrix*vec4(0.,0.,0.,1.); vec3 p=position; p.x*=(1.-t*t*.9)*(.75+.25*sin(t*19.+k)); p=(instanceMatrix*vec4(p,1.)).xyz; float h=p.y-o.y; p.x+=(uFlow*.34+sin(uTime*.8+k*1.9+t*3.4)*.09+sin(uTime*1.7+t*6.+k)*.03)*h*t; p.z+=cos(uTime*.6+k*2.3+t*3.)*.07*h*t; vW=p; s=fract(k*.618); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec3 vW; varying vec2 q; varying float s; void main(){ ${LIGHT} vec3 c=mix(vec3(.10,.17,.035),vec3(.24,.25,.05),s)*(.45+1.1*q.y); c*=.7+.5*abs(q.x)+.25*step(abs(q.x),.14); gl_FragColor=vec4(c*(deep*1.9+.10),1.); }`,
  }), n), m = new THREE.Matrix4(), e = new THREE.Euler(), a = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let k = 0; k < n; k++) { const [x, z] = spots[k % spots.length]; m.compose(p.set(x + (r() - 0.5) * 1.5, 0.3, z + (r() - 0.5) * 0.7), a.setFromEuler(e.set(0, (r() - 0.5) * 1.6, 0)), s.set(0.13 + r() * 0.1, 0.9 + r() * (z < 0 ? 2.5 : 0.8), 1)); mesh.setMatrixAt(k, m); }
  mesh.frustumCulled = false; mesh.name = 'weed'; return mesh;
}
/** Two shoals and a few loners. They swim in the vertex shader: nobody moves them from outside. */
export function shoal(u: Uniforms, fine: boolean) {
  const n = fine ? 46 : 26, g = new THREE.InstancedBufferGeometry(), p: number[] = [], i: number[] = [], rings = [[-0.5, 0.02, 0.015], [-0.34, 0.13, 0.06], [-0.1, 0.19, 0.085], [0.16, 0.14, 0.07], [0.36, 0.05, 0.03]], m = fine ? 8 : 5;
  rings.forEach(([x, h, w], k) => { for (let j = 0; j < m; j++) { const a = (j / m) * Math.PI * 2; p.push(x, Math.cos(a) * h, Math.sin(a) * w); if (k) { const o = k * m, c = (j + 1) % m; i.push(o - m + j, o - m + c, o + j, o - m + c, o + c, o + j); } } });
  const t = p.length / 3; p.push(0.3, 0, 0, 0.56, 0.17, 0, 0.5, 0, 0, 0.56, -0.17, 0, -0.1, 0.16, 0, 0.12, 0.3, 0, 0.16, 0.12, 0); i.push(t, t + 1, t + 2, t, t + 2, t + 3, t + 4, t + 5, t + 6);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i);
  const r = random(33), a: number[] = [], c: number[] = [];
  for (let k = 0; k < n; k++) { const two = k % 2; a.push((two ? 12.8 : 9.2) + (r() - 0.5) * 1.4, (two ? 3.7 : 2.3) + (r() - 0.5) * 1.1, (two ? -3.2 : -3.9) + (r() - 0.5) * 1.2, (two ? 0 : 2.6) + r() * 1.25); c.push(two ? 3.6 : 3.0, two ? 1.5 : 1.2, two ? 0.17 : -0.21, 0.24 + r() * 0.16); }
  g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.setAttribute('c', new THREE.InstancedBufferAttribute(new Float32Array(c), 4)); g.instanceCount = n;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: u.uTime },
    vertexShader: 'attribute vec4 a,c; uniform float uTime; varying vec3 vW,vL; varying float s; void main(){ float t=uTime*c.z+a.w, d=sign(c.z); vec3 o=a.xyz+vec3(cos(t)*c.x,sin(t*2.+a.w)*.22,sin(t)*c.y), v=normalize(vec3(-sin(t)*c.x*d,cos(t*2.+a.w)*.10,cos(t)*c.y*d)); vec3 p=position*c.w*1.5; p.z+=sin(uTime*9.+a.w*30.-position.x*5.)*.035*(position.x+.5)*c.w*3.; vec3 f=-v, z=normalize(cross(f,vec3(0.,1.,0.))), y=cross(z,f); vec3 w=o+f*p.x+y*p.y+z*p.z; vL=position; s=fract(a.w*7.); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `varying vec3 vW,vL; varying float s; void main(){ ${LIGHT} vec3 back=mix(vec3(.10,.17,.17),vec3(.22,.13,.05),step(.72,s)), belly=mix(vec3(.62,.70,.62),vec3(.78,.52,.20),step(.72,s)); vec3 c=mix(belly,back,smoothstep(-.06,.10,vL.y)); c=mix(c,back*.5,smoothstep(.03,.0,abs(vL.y-.02))*.6); if(length(vL.xy-vec2(-.36,.03))<.028) c=vec3(.01); gl_FragColor=vec4(c*(deep*1.35+.06),1.); }`,
  }));
  mesh.frustumCulled = false; mesh.name = 'shoal'; return mesh;
}
/** Where the two boats wait, and the net between them: far end, near end. */
export const BOATS: readonly P3[] = [[10.0, SEA_Y, -4.9], [14.2, SEA_Y, 0.2]];
export function buildBoat(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 12 : 6, hull: Raw = { p: [], n: [], i: [] }, rows = 6;
  for (const side of [-1, 1]) for (let k = 0; k <= n; k++) for (let j = 0; j < rows; j++) {
    const t = (k / n) * 2 - 1, w = 0.52 * (1 - Math.abs(t) ** 2.6), v = j / (rows - 1), y = -0.34 + v * (0.62 + 0.24 * t * t), x = t * (1.3 + 0.16 * v), z = side * w * Math.sin(v * 1.35 + 0.22);
    hull.p.push(x, y, z); const q = new THREE.Vector3(t * 0.5, v - 0.7, side).normalize(); hull.n.push(q.x, q.y, q.z);
    if (k && j) { const o = hull.p.length / 3 - 1; hull.i.push(...(side > 0 ? [o, o - 1, o - rows, o - 1, o - rows - 1, o - rows] : [o, o - rows, o - 1, o - 1, o - rows, o - rows - 1])); }
  }
  const back = { ...hull, n: hull.n.map((v) => -v), i: [] as number[] }; for (let k = 0; k < hull.i.length; k += 3) back.i.push(hull.i[k], hull.i[k + 2], hull.i[k + 1]);
  for (const g of [hull, back]) b.add('wood', { p: [...g.p], n: [...g.n], i: [...g.i] }, { color: TIMBER });
  for (const s of [-1, 1]) b.add('metal', tube(Array.from({ length: 9 }, (_, k) => { const t = k / 4 - 1; return [t * 1.46, 0.29 + 0.24 * t * t, s * 0.52 * (1 - Math.abs(t) ** 2.6)] as const; }), 0.035, fine ? 20 : 8, 5), { color: BRASS });
  for (const x of [-0.5, 0.45]) b.box('wood', x, 0.1, 0, 0.24, 0.05, 0.9, { color: [0.3, 0.19, 0.1] });
  b.add('wood', lathe([[0.035, 0], [0.03, 1.0]], 6), { at: [-0.9, 0, 0], color: TIMBER }); b.add('metal', lathe([[0.02, 1.16], [0.13, 1.1], [0.15, 1.06], [0.05, 1.04]], 8), { at: [-0.9, 0, 0], color: BRASS }); b.add('glow', lathe([[0, 0.8], [0.08, 0.82], [0.1, 0.94], [0.07, 1.05]], 8), { at: [-0.9, 0, 0], color: LAMP, kind: LIT.city });
  void prism; const g = assemble(b, mats); g.name = 'boat'; return g;
}
/** The net: rolled up at the surface, then down and round like a purse. `uOpen` 0..1, `uFull` = how much it holds. */
export function buildNet(u: Uniforms, uOpen: { value: number }, uFull: { value: number }, fine: boolean) {
  const g = new THREE.PlaneGeometry(1, 1, fine ? 34 : 18, fine ? 12 : 6), [a, c] = BOATS;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uOpen, uFull, uA: { value: new THREE.Vector3(a[0] + 0.7, a[1] + 0.05, a[2] + 0.3) }, uB: { value: new THREE.Vector3(c[0] - 0.7, c[1] + 0.05, c[2] - 0.3) } },
    vertexShader: 'uniform float uTime,uOpen,uFull; uniform vec3 uA,uB; varying vec2 q; varying float s; void main(){ float x=position.x+.5, d=.5-position.y, arc=sin(x*3.1416); vec3 p=mix(uA,uB,x), out1=normalize(vec3(uB.z-uA.z,0.,uA.x-uB.x))*-1.; float h=(.22+3.1*uOpen)*(.55+.45*arc); p.y-=d*h+arc*.22; p+=out1*arc*(sin(d*2.4)*(1.25*uOpen+.5*uFull)+.10*sin(uTime*1.3+x*6.)*uOpen); q=vec2(x*6.2,d*h*1.15); s=d; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 q; varying float s; void main(){ vec2 a=vec2(q.x+q.y,q.x-q.y)*2.3, f=abs(fract(a)-.5), w=fwidth(a); vec2 l=smoothstep(vec2(.5)-w-.07,vec2(.5)-.03,f); float k=max(l.x,l.y); if(s<.03) k=1.; if(k<.4) discard; gl_FragColor=vec4(mix(vec3(.70,.56,.28),vec3(.95,.74,.34),l.x*l.y)*(s<.03?1.25:.85),1.); }',
  }));
  m.frustumCulled = false; m.name = 'net'; return m;
}
