/* The other things that go through the lock: crates under their ropes, the cabin of the divers with its stove, and
   the cradle that takes a load home. */
import * as THREE from 'three';
import { Builder, lathe, raw, tube, type RGB } from '../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, type P3 } from '../scene/kit';
import type { Uniforms } from '../scene/materials';
import { assemble, type Mats } from '../scene/props';
import { along, turned } from '../vault/solids';
import { LOADS } from '../physics/lock/layout';
import { helmet } from './details';
import { LIT } from './layout';

const TAU = Math.PI * 2, FACE: P3 = [Math.PI / 2, 0, 0];
/** Size of a crate, and how the six are piled: place and turn. */
export const CRATE = 0.86;
export const PILE: readonly (readonly [number, number, number, number])[] = [[-0.95, 0.43, 0.1, 0.05], [0, 0.43, -0.08, -0.08], [0.95, 0.43, 0.12, 0.1], [-0.48, 1.3, 0.02, -0.12], [0.47, 1.3, 0.05, 0.14], [0.02, 2.17, 0.02, 0.3]];
export function buildCrate(mats: Mats, fine: boolean) {
  const b = new Builder(fine), s = CRATE, h = s / 2;
  b.box('wood', 0, 0, 0, s - 0.06, s - 0.06, s - 0.06, { color: [0.34, 0.215, 0.115], b: 0.02 });
  for (const z of [-1, 1]) for (const k of [-1, 0, 1]) { b.board('wood', 0, k * s * 0.3, z * (h - 0.02), s - 0.08, s * 0.26, 0.05, 7 + k * 9 + z * 31, { color: [0.40, 0.255, 0.135], b: 0.015 }); if (fine) b.board('wood', z * (h - 0.02), k * s * 0.3, 0, 0.05, s * 0.26, s - 0.08, 50 + k * 7 + z * 13, { color: [0.38, 0.24, 0.125], b: 0.015 }); }
  const band = { color: [0.66, 0.36, 0.15] as RGB, kind: -0.15 }; // copper corners: they shine when it turns
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box('metal', x * (h - 0.03), 0, z * (h - 0.03), 0.13, s, 0.13, { ...band, b: 0.02 });
  for (const y of [-1, 1]) for (const z of [-1, 1]) { b.box('metal', 0, y * (h - 0.05), z * (h - 0.03), s, 0.11, 0.12, { ...band, b: 0.02, solid: false }); b.box('metal', z * (h - 0.03), y * (h - 0.05), 0, 0.12, 0.11, s, { ...band, b: 0.02, solid: false }); }
  b.add('metal', turned([[0.17, 0], [0.17, 0.03], [0.12, 0.05], [0, 0.05]], fine ? 16 : 8, 0.01), { at: [0, 0, h], color: BRASS, kind: -0.2 });
  const g = assemble(b, mats); g.name = 'crate'; return g;
}
/** The crates in one draw for each material. */
export class Crates {
  group = new THREE.Group(); private m = new THREE.Matrix4(); private list: THREE.InstancedMesh[] = [];
  constructor(mats: Mats, fine: boolean) {
    this.group.name = 'crates'; this.group.userData.anchor = new THREE.Vector3(0, 1.1, 0.5);
    for (const c of buildCrate(mats, fine).children as THREE.Mesh[]) { const i = new THREE.InstancedMesh(c.geometry, c.material as THREE.Material, PILE.length); i.name = c.name; i.castShadow = c.castShadow; i.receiveShadow = true; i.frustumCulled = false; this.group.add(i); this.list.push(i); }
  }
  /** Middle of them all, for the lens and the labels. */
  middle = new THREE.Vector3(); private all = PILE.map(() => new THREE.Vector3());
  put(k: number, p: THREE.Vector3, q: THREE.Quaternion) { this.all[k].copy(p); this.middle.set(0, 0, 0); for (const a of this.all) this.middle.addScaledVector(a, 1 / PILE.length); (this.group.userData.anchor as THREE.Vector3).copy(this.middle).add(FRONTWARD); this.m.compose(p, q, ONE); for (const i of this.list) { i.setMatrixAt(k, this.m); i.instanceMatrix.needsUpdate = true; } }
}
const ONE = new THREE.Vector3(1, 1, 1), FRONTWARD = new THREE.Vector3(0, 0.2, 0.5);
/** Rings in the floor that hold the ropes of the crates. */
export function buildRings(mats: Mats) {
  const b = new Builder(false);
  for (const x of [-1.95, 1.95]) for (const z of [-0.35, 0.45]) { b.add('metal', lathe([[0.16, 0], [0.13, 0.05], [0, 0.06]], 10), { at: [x, 0, z], color: BRONZE }); b.add('metal', raw(new THREE.TorusGeometry(0.1, 0.028, 6, 12)), { at: [x, 0.13, z], color: BRASS }); }
  const g = assemble(b, mats); g.name = 'rings'; return g;
}

const CAB = { r: 1.08, foot: -LOADS.divers.keel + 0.22, low: -0.5, high: 0.72 };
/** Cabin of the divers: a copper drum with a band of windows, a dome, and its stove inside. Origin in the middle. */
export function buildCabin(mats: Mats, fine: boolean) {
  const b = new Builder(fine), n = fine ? 34 : 16, { r, foot, low, high } = CAB, shell: RGB = [0.62, 0.30, 0.14];
  b.add('metal', along('y', turned([[0, foot], [r + 0.1, foot], [r + 0.1, foot + 0.14], [r, foot + 0.2], [r, low], [r - 0.07, low], [r - 0.07, foot + 0.24], [0, foot + 0.24]], n, 0.015)), { color: shell, kind: -0.05 });
  b.add('metal', along('y', turned([[r - 0.06, high], [r + 0.02, high], [r + 0.02, high + 0.1], [r * 0.86, high + 0.36], [r * 0.55, high + 0.58], [0.3, high + 0.66], [0.3, high + 0.76], [0, high + 0.76]], n, 0.03)), { color: shell, kind: -0.05 });
  for (const [y, t] of [[low, 0.1], [high, 0.1], [foot + 0.24, 0.07], [(foot + low) / 2 + 0.1, 0.06]]) b.add('metal', along('y', turned([[r - 0.02, y - t / 2], [r + 0.06, y - t / 2], [r + 0.06, y + t / 2], [r - 0.02, y + t / 2]], n, 0.01)), { color: BRASS, kind: -0.1 });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; b.add('metal', lathe([[0.05, low], [0.05, high]], 7), { at: [Math.cos(a) * r, 0, Math.sin(a) * r], color: BRASS, kind: -0.1 }); for (const y of fine ? [foot + 0.1, low - 0.13, high + 0.12] : []) b.add('metal', lathe([[0.035, 0], [0.03, 0.03], [0, 0.04]], 6), { at: [Math.cos(a) * (r + 0.02), y, Math.sin(a) * (r + 0.02)], rot: [Math.PI / 2, 0, -a + Math.PI / 2], color: COPPER }); }
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.78; b.add('metal', along('y', turned([[0, -LOADS.divers.keel], [0.16, -LOADS.divers.keel], [0.17, -LOADS.divers.keel + 0.08], [0.08, foot + 0.02]], 10, 0.01)), { at: [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], color: [0.02, 0.018, 0.016], kind: -1 }); }
  const e = LOADS.divers.eye; for (const s of [-1, 1]) b.add('metal', raw(new THREE.TorusGeometry(0.12, 0.036, 7, 14)), { at: [s * LOADS.divers.eyes, e - 0.06, 0], color: BRASS, kind: -0.2 }); b.box('metal', 0, e - 0.2, 0, 0.95, 0.1, 0.2, { color: BRONZE, b: 0.03, solid: false });
  // stove: an iron pot with a mouth of fire, on the floor in the middle, and its pipe through the roof
  b.add('metal', lathe([[0.2, foot + 0.24], [0.27, foot + 0.34], [0.29, foot + 0.72], [0.2, foot + 0.98], [0.07, foot + 1.02], [0.06, high + 0.5]], fine ? 16 : 9), { at: [0, 0, -0.35], color: IRON, kind: -0.3 }); b.add('glow', lathe([[0.13, 0], [0, 0.02]], 12), { at: [0, foot + 0.55, -0.055], rot: FACE, color: [4.6, 1.7, 0.3], kind: LIT.craft });
  for (const s of [-1, 1]) b.add('glow', lathe([[0, high + 0.06], [0.08, high + 0.05], [0.07, high - 0.06], [0, high - 0.09]], 10), { at: [s * 0.5, -0.06, 0.55], color: [2.6, 1.35, 0.45], kind: LIT.craft });
  b.add('metal', along('x', turned([[0.1, r - 0.06], [0.1, r + 0.1], [0.06, r + 0.16], [0, r + 0.16]], 12, 0.01)), { at: [0, high + 0.2, 0], color: BRASS });
  for (const s of [-1, 1]) helmet(b, s * 0.45, -0.72, 1.17, s * 0.28, fine ? 16 : 9); // the helmets of the two divers, hung on the drum
  const g = assemble(b, mats); g.name = 'cabin'; g.userData.anchor = new THREE.Vector3(0, 0.1, 1.0); return g;
}
/** Windows of the cabin: frost and a blue dusk when it is cold, clear and golden when it is warm, grey in the smoke. */
export function cabinPanes(u: Uniforms, uWarm: { value: number }, uSmoke: { value: number }) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(CAB.r - 0.02, CAB.r - 0.02, CAB.high - CAB.low, 30, 1, true).translate(0, (CAB.high + CAB.low) / 2, 0), new THREE.ShaderMaterial({
    transparent: true, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uWarm, uSmoke }, // it writes its depth: the water in front is measured from the glass
    vertexShader: 'varying vec3 vL,vN,vV; varying vec2 q; void main(){ vL=position; q=uv; vN=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(position,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform float uTime,uWarm,uSmoke; uniform sampler2D uFoamTex; varying vec3 vL,vN,vV; varying vec2 q; void main(){ float f=1.-max(dot(normalize(vN),normalize(vV)),0.); vec2 p=vec2(q.x*8.,q.y); vec2 e=min(fract(p),1.-fract(p)); float n=texture2D(uFoamTex,vec2(q.x*2.2,q.y*.35)).b, edge=1.-smoothstep(.0,.42,min(e.x,e.y)+n*.16-.08), ice=clamp(edge+n*.35-.05,0.,1.)*(1.-uWarm)*(1.-uSmoke);
      float s=texture2D(uFoamTex,vec2(q.x*1.6+uTime*.05,q.y*.5-uTime*.16)).b; vec3 c=mix(vec3(.10,.24,.29),vec3(.62,.30,.09),uWarm)*(.5+.8*f)*(1.-.8*uSmoke); float a=mix(.34,.20,uWarm)+.35*f*f; c=mix(c,vec3(.25,.40,.43)*(.75+.5*n),ice); a=max(a,ice*.86); c=mix(c,vec3(.040,.030,.021)*(.35+2.1*s*s*1.6),uSmoke); a=mix(a,.97,uSmoke); c+=(1.-.8*uSmoke)*vec3(.5,.6,.55)*smoothstep(.06,.0,abs(fract(q.x*4.+q.y*.25)-.5))*.10; gl_FragColor=vec4(c,a); }`,
  }));
  m.renderOrder = 1; m.name = 'panes'; m.userData.skin = true; return m;
}
/** Low trolley that carries a load on the rails. Origin on the floor, long side X. */
export function buildCradle(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  for (const s of [-1, 1]) { b.box('metal', 0, 0.4, s * 0.62, 2.7, 0.16, 0.16, { color: [0.36, 0.21, 0.06], kind: 0.02, b: 0.03 }); for (const x of [-0.95, 0.95]) { b.add('metal', turned([[0.24, -0.06], [0.24, 0.06], [0.1, 0.08], [0, 0.1]], fine ? 18 : 9, 0.015), { at: [x, 0.37, s * 0.78], rot: s < 0 ? [0, Math.PI, 0] : [0, 0, 0], color: COPPER }); } }
  for (const x of [-1.1, 0, 1.1]) b.box('metal', x, 0.4, 0, 0.18, 0.13, 1.3, { color: BRONZE, b: 0.03 }); for (const x of [-0.75, 0.75]) b.box('wood', x, 0.5, 0, 0.3, 0.12, 1.3, { color: [0.03, 0.026, 0.022], b: 0.03 });
  const g = assemble(b, mats); g.name = 'cradle'; return g;
}
/** A blanket over the shoulders of somebody. Feet at y = 0. */
export function buildBlanket(mats: Mats) {
  const b = new Builder(true);
  // cloth in folds, deeper towards the hem; its stripes follow them
  const fold = (g: ReturnType<typeof lathe>) => { for (let k = 0; k < g.p.length; k += 3) { const a = Math.atan2(g.p[k + 2], g.p[k]), f = 1 + 0.10 * Math.sin(a * 9 + Math.sin(a * 2) * 0.7) * (1.55 - g.p[k + 1]); g.p[k] *= f; g.p[k + 2] *= f * 0.82; } return g; };
  b.add('stone', fold(lathe([[0.395, 0.74], [0.42, 1.0], [0.385, 1.28], [0.255, 1.47], [0.13, 1.53]], 40)), { color: [0.52, 0.19, 0.10], kind: 4 });
  for (const y of [0.80, 0.89]) { const r = 0.404 + (y - 0.74) * 0.096; b.add('stone', fold(lathe([[r - 0.01, y], [r + 0.004, y + 0.005], [r + 0.006, y + 0.035], [r - 0.006, y + 0.04]], 40)), { color: [0.72, 0.6, 0.38], kind: 4 }); }
  const o = assemble(b, mats); o.name = 'blanket'; return o;
}
/** A tube that hangs between two points, or whips about. Points are set every frame. */
export class Hose {
  mesh: THREE.Mesh; private curve = new THREE.CatmullRomCurve3(Array.from({ length: 6 }, () => new THREE.Vector3()));
  private seg = 26; private sides = 7; private pos: Float32Array; private nor: Float32Array; private t = new THREE.Vector3(); private a = new THREE.Vector3(); private c = new THREE.Vector3(); private p = new THREE.Vector3();
  constructor(material: THREE.Material, color: RGB, private radius = 0.055) {
    const n = (this.seg + 1) * (this.sides + 1), g = new THREE.BufferGeometry(), idx: number[] = []; this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, k) => [Math.floor(k / (this.sides + 1)) / this.seg, (k % (this.sides + 1)) / this.sides]).flat(), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, k) => (Math.floor(k / (this.sides + 1)) % 4 ? color : [0.62, 0.42, 0.18])).flat(), 3)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (let i = 0; i < this.seg; i++) for (let j = 0; j < this.sides; j++) { const o = i * (this.sides + 1) + j, w = o + this.sides + 1; idx.push(o, o + 1, w, o + 1, w + 1, w); }
    g.setIndex(idx); this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'hose';
  }
  set(points: readonly THREE.Vector3[]) {
    this.curve.points = points as THREE.Vector3[]; const { seg, sides, pos, nor, t, a, c, p, radius } = this;
    for (let i = 0; i <= seg; i++) { const u = i / seg; this.curve.getPoint(u, p); this.curve.getTangent(u, t); a.set(-t.z, 0.001, t.x).normalize(); c.crossVectors(t, a); for (let j = 0; j <= sides; j++) { const q = (j / sides) * TAU, x = Math.cos(q), y = Math.sin(q), k = (i * (sides + 1) + j) * 3; for (const [d, v] of [[0, 'x'], [1, 'y'], [2, 'z']] as const) { nor[k + d] = a[v] * x + c[v] * y; pos[k + d] = p[v] + nor[k + d] * radius; } } }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
void tube;
