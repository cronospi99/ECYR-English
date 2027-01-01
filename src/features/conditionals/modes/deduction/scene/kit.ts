/* Materials and small pieces of the Deduction set. The dock lends its own materials (stone, metal, wood, rope),
   so what is added here gets the same light; only cloth, stains, webs, glass and flames are new. */
import * as THREE from 'three';
import { Builder, lathe, random, tube, type Raw, type RGB } from '../../../scene/builder';
import { BRASS, BRONZE, COPPER, TIMBER } from '../../../scene/kit';

export type Bucket = 'stone' | 'metal' | 'wood' | 'rope' | 'soft' | 'mark' | 'glow';
export type Mats = Record<Bucket, THREE.Material> & { glass: THREE.MeshStandardMaterial; web: THREE.ShaderMaterial; film: (kind: 'dust' | 'moss') => THREE.MeshStandardMaterial };
type P3 = readonly [number, number, number];

/** Cloth and leather: a woven grain from the texture coordinates and a soft fill, like the one people have. */
function softMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTuv;').replace('#include <project_vertex>', '#include <project_vertex>\nvTuv=uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTuv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 w=fwidth(vTuv*2400.); float far=clamp(1.-max(w.x,w.y)*.55,0.,1.); diffuseColor.rgb*=1.+far*.2*(sin(vTuv.x*2400.)*sin(vTuv.y*2400.)); }`)
      .replace('#include <opaque_fragment>', `{ vec3 Nw=inverseTransformDirection(normal,viewMatrix); outgoingLight+=diffuseColor.rgb*vec3(.26,.24,.20)*(.6+.4*Nw.y); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'deduction-soft';
  return m;
}
/** A thin coat over the boards of the bridge: dust or moss, only where they look up and never walked on. */
function filmMaterial(kind: 'dust' | 'moss') {
  const moss = kind === 'moss';
  const m = new THREE.MeshStandardMaterial({ color: moss ? 0x49682a : 0xa79c86, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt, vUp;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.); vec3 n=objectNormal;
        #ifdef USE_INSTANCING
          q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
        #endif
        vAt=(modelMatrix*q).xyz; vUp=normalize(n); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vAt, vUp;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
      float fb(vec2 p){ return n2(p)*.5+n2(p*2.1+7.)*.3+n2(p*4.7+3.)*.2; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float f=fb(vAt.xz*${moss ? '5.' : '2.6'}), fine=n2(vAt.xz*${moss ? '60.' : '34.'}); float up=smoothstep(.35,.8,vUp.y);
        ${moss
          ? 'diffuseColor.rgb*=.55+.95*fine*f+.35*f; diffuseColor.a=up*smoothstep(.26,.44,f+.18*fine);'
          : 'diffuseColor.rgb*=.75+.35*f+.18*fine; diffuseColor.a=up*(.50+.34*smoothstep(.3,.65,f));'} }`)
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*vec3(.17,.17,.15);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `deduction-${kind}`;
  return m;
}
/** An orb web: spokes, sagging threads and drops that catch the light. */
function webMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: 'uniform float uTime; varying vec2 q; void main(){ q=uv*2.-1.; vec3 p=position; float k=1.-smoothstep(.2,1.,length(q)); p+=normal*k*.035*sin(uTime*1.3+position.y*3.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `varying vec2 q; uniform float uTime;
      void main(){ vec2 c=vec2(.08,.12); vec2 d=q-c; float r=length(d), a=atan(d.y,d.x), n=15.;
        float sp=a/6.28318*n, k=abs(fract(sp)-.5), cell=cos((fract(sp)-.5)*6.28318/n);
        float box=max(abs(q.x),abs(q.y));
        float w=fwidth(r)*1.1+.0035, spoke=1.-smoothstep(0.,w/max(r,.05)*n/6.28318*1.1,.5-k);
        float ring=r*mix(1.,cell*1.03,.9)*(1.+.035*cos((fract(sp)-.5)*6.28318)), t=ring*17.; float line=abs(fract(t)-.5); float wr=fwidth(t)*1.1+.03;
        float thread=(1.-smoothstep(.0,wr,line))*step(.07,r)*step(ring,.86);
        float drop=smoothstep(.9,1.,sin(a*73.+floor(t)*9.)*sin(a*31.+floor(t)*4.));
        float e=1.-smoothstep(.93,1.,box);
        float v=max(spoke*.75,thread*(.55+1.9*drop*(.8+.2*sin(uTime*2.+a*9.))))*e;
        gl_FragColor=vec4(vec3(.62,.74,.72)*v*.9,1.); }`,
  });
}

/** What the dock is made of, plus what is new. `own` is what has to be disposed of with the set. */
export function createMats(scene: THREE.Scene): { mats: Mats; own: THREE.Material[] } {
  const dock = scene.getObjectByName('dock')!, from = (name: string) => (dock.children.find((c) => c.name === name) as THREE.Mesh).material as THREE.Material;
  let rope: THREE.Material | undefined;
  scene.getObjectByName('net')!.traverse((o) => { if (o.name === 'rope') rope = (o as THREE.Mesh).material as THREE.Material; });
  const soft = softMaterial();
  const mark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const web = webMaterial(), films = { dust: filmMaterial('dust'), moss: filmMaterial('moss') };
  return {
    mats: { stone: from('stone'), metal: from('metal'), wood: from('wood'), rope: rope ?? from('wood'), soft, mark, glow, glass, web, film: (k) => films[k] },
    own: [soft, mark, glow, glass, web, films.dust, films.moss],
  };
}

/** Turns the buckets of a builder into meshes: one per material. */
export function assemble(b: Builder, mats: Mats, group = new THREE.Group()) {
  for (const name of b.buckets.keys()) {
    const m = new THREE.Mesh(b.geometry(name), mats[name as Bucket]);
    m.name = name;
    const flat = name === 'mark' || name === 'glow';
    m.receiveShadow = !flat;
    m.castShadow = !flat;
    if (name === 'mark') m.layers.set(1);
    group.add(m);
  }
  return group;
}

/* ---------- shapes ---------- */

/** A stuffed or rounded body: a ball pushed towards a box. `e` = 1 is a ball, 0.3 nearly a box. */
export function puff(w: number, h: number, d: number, e = 0.45, seg = 16): Raw {
  const g = new THREE.SphereGeometry(1, seg, Math.max(8, Math.round(seg * 0.7))), p = g.attributes.position, f = (v: number) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, (f(x) * w) / 2, (f(y) * h) / 2, (f(z) * d) / 2);
  }
  g.computeVertexNormals();
  const out: Raw = { p: Array.from(p.array), n: Array.from(g.attributes.normal.array), i: Array.from(g.index!.array) };
  g.dispose();
  return out;
}
/** Flat ring or disc lying on the floor (radius inner, outer). */
export function ring(r0: number, r1: number, n = 36): Raw {
  const out: Raw = { p: [], n: [], i: [] };
  for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; for (const r of [r0, r1]) { out.p.push(Math.cos(a) * r, 0, Math.sin(a) * r); out.n.push(0, 1, 0); } }
  for (let k = 0; k < n; k++) { const o = k * 2; out.i.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  return out;
}
export const circle = (r: number, n = 12, y = 0): P3[] => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * Math.PI * 2) * r, y, Math.sin((k / n) * Math.PI * 2) * r] as const);
/** A tight knot round a vertical axis, with two loose ends. */
export function knot(b: Builder, x: number, y: number, z: number, r: number, color: RGB = [0.5, 0.38, 0.22]) {
  const t = r * 0.42, add = (pts: P3[], closed = false, seg = 22) => { b.add('rope', tube(pts, t, seg, 7, closed), { at: [x, y, z], color }); };
  add(circle(r, 10, t * 0.9), true);
  add(circle(r * 1.08, 10, -t * 0.9), true);
  add([[-r, t, -r * 0.5], [-r * 0.1, t * 2.4, r * 0.9], [r * 0.9, t * 0.4, r * 1.1], [r * 1.2, -t * 2, r * 0.2]]);
  add([[r, t, -r * 0.6], [r * 0.2, -t * 0.4, r * 1.25], [-r * 0.9, -t * 1.8, r * 1.2], [-r * 1.3, -t * 3.4, r * 0.7]]);
}
/** The torn end of a rope: every strand goes its own way. */
export function fray(b: Builder, at: P3, dir: P3, size: number, seed: number, strands = 15) {
  const r = random(seed), D = new THREE.Vector3(...dir).normalize(), U = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3().crossVectors(D, U).normalize(), V = new THREE.Vector3().crossVectors(S, D), q = new THREE.Vector3();
  const pt = (l: number, a: number, o: number): P3 => { q.copy(D).multiplyScalar(l).addScaledVector(S, Math.cos(a) * o).addScaledVector(V, Math.sin(a) * o); return [at[0] + q.x, Math.max(1.212, at[1] + q.y), at[2] + q.z]; };
  for (let k = 0; k < strands; k++) {
    const a = k * 2.4 + r(), l = size * (0.55 + r() * 0.6), o = size * (0.1 + r() * 0.5), t = 0.75 + r() * 0.6;
    b.add('rope', tube([pt(-0.04, a, 0.015), pt(l * 0.4, a, o * 0.3), pt(l * 0.8, a + 0.5, o * 0.8), pt(l, a + 1.1, o)], 0.006 + r() * 0.006, 7, 4), { color: [0.56 * t, 0.43 * t, 0.26 * t] });
  }
}

/* ---------- things ---------- */

/** Hand lamp: brass drum, cage and ring. Its flame is a mesh apart, so it can go out. */
export function handLamp(b: Builder, x: number, y: number, z: number, k = 1, lit = false) {
  const at = [x, y, z] as const, s = (l: [number, number][]) => l.map(([r, h]) => [r * k, h * k] as const);
  b.add('metal', lathe(s([[0, 0], [0.15, 0], [0.16, 0.04], [0.12, 0.1], [0.09, 0.13], [0.1, 0.15], [0, 0.15]]), 16), { at, color: BRASS });
  b.add('metal', lathe(s([[0.1, 0.4], [0.13, 0.42], [0.08, 0.5], [0.05, 0.56], [0, 0.58]]), 16), { at, color: BRASS });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; b.box('metal', x + Math.cos(a) * 0.1 * k, y + 0.28 * k, z + Math.sin(a) * 0.1 * k, 0.012 * k, 0.27 * k, 0.012 * k, { color: BRONZE, b: 0, solid: false }); }
  b.add('metal', tube([[-0.11 * k, 0.44 * k, 0], [-0.1 * k, 0.66 * k, 0], [0, 0.75 * k, 0], [0.1 * k, 0.66 * k, 0], [0.11 * k, 0.44 * k, 0]], 0.011 * k, 18, 6), { at, color: BRONZE });
  b.add('glow', lathe(s([[0, 0.16], [0.03, 0.18], [0.045, 0.23], [0.025, 0.31], [0, 0.36]]), 10), { at, color: lit ? [7, 3.3, 0.9] : [0.02, 0.018, 0.012] });
}
/** The red fuel can, the same one Z carries. */
export function fuelCan(b: Builder, x: number, y: number, z: number, ry = 0) {
  const red: RGB = [0.42, 0.035, 0.02], dark: RGB = [0.24, 0.02, 0.014], M = new THREE.Matrix4(), T = new THREE.Matrix4(), base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const put = (name: Bucket, g: Raw, dx: number, dy: number, dz: number, color: RGB, rx = 0, rz = 0) => b.add(name, g, { matrix: M.copy(base).multiply(T.makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(dx, dy, dz)), color });
  put('soft', puff(0.42, 0.5, 0.2, 0.22, 20), 0, 0.25, 0, red);
  for (const s of [-1, 1]) for (const q of [-1, 1]) put('soft', puff(0.44, 0.032, 0.022, 0.4), 0, 0.25, s * 0.1, dark, 0, q * 0.82);
  for (const dx of [-0.07, 0.03, 0.13]) put('metal', tube([[dx - 0.05, 0.49, 0], [dx - 0.05, 0.56, 0], [dx + 0.05, 0.56, 0], [dx + 0.05, 0.49, 0]], 0.012, 12, 6), 0, 0, 0, BRONZE);
  put('metal', lathe([[0.035, 0], [0.035, 0.09], [0.05, 0.1], [0.05, 0.13], [0, 0.135]], 12), -0.15, 0.47, 0, BRASS, 0, 0.35);
}
export function crate(b: Builder, x: number, y: number, z: number, s: number, seed: number, ry = 0) {
  const c = Math.cos(ry), n = Math.sin(ry), put = (dx: number, dy: number, dz: number, w: number, h: number, d: number, q: number, color: RGB) => {
    b.board('wood', x + dx * c + dz * n, y + dy, z - dx * n + dz * c, w, h, d, seed + q, { color, rot: [0, ry, 0] });
  };
  const t: RGB = [0.2, 0.14, 0.088], e: RGB = TIMBER;
  for (let k = 0; k < 4; k++) { const v = (k - 1.5) * (s * 0.235); for (const w of [-1, 1]) { put(0, s / 2 + v, w * s * 0.44, s * 0.9, s * 0.22, 0.03, k + w * 9, t); put(w * s * 0.44, s / 2 + v, 0, 0.03, s * 0.22, s * 0.9, k + w * 5, t); } put(v, s * 0.95, 0, s * 0.22, 0.03, s * 0.92, k + 40, t); }
  for (const q of [-1, 1]) for (const w of [-1, 1]) { put(q * s * 0.46, s / 2, w * s * 0.46, 0.08, s, 0.08, 60 + q + w * 2, e); put(0, s / 2 + q * s * 0.46, w * s * 0.47, s, 0.08, 0.05, 70 + q + w * 2, e); }
  b.walls.push([x - s / 2, y, z - s / 2, x + s / 2, y + s, z + s / 2]);
}
/** A plank laid on two trestles, with a new pale board let into it. */
export function mendedPlank(b: Builder, x: number, y: number, z: number, ry: number) {
  const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), T = new THREE.Matrix4(), Q = new THREE.Matrix4();
  const put = (name: Bucket, seed: number, dx: number, dy: number, dz: number, w: number, h: number, d: number, color: RGB, rz = 0) => {
    const g = new Builder(true); g.board('x', 0, 0, 0, w, h, d, seed, {});
    const k = g.buckets.get('x')!; b.add(name, { p: k.p, n: k.n, uv: k.uv, i: k.i }, { matrix: Q.copy(M).multiply(T.makeRotationZ(rz).setPosition(dx, dy, dz)), color });
  };
  for (const s of [-1, 1]) for (const q of [-1, 1]) put('wood', 3 + s + q, s * 0.62 + q * 0.13, 0.27, 0, 0.07, 0.6, 0.34, TIMBER, q * 0.42);
  for (const s of [-1, 1]) put('wood', 9 + s, s * 0.62, 0.52, 0, 0.16, 0.07, 0.5, [0.17, 0.12, 0.075]);
  put('wood', 21, 0, 0.6, 0, 1.95, 0.08, 0.46, [0.2, 0.15, 0.1]);
  put('wood', 33, 0.16, 0.655, 0, 0.62, 0.05, 0.42, [0.62, 0.43, 0.24]);
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.add('metal', lathe([[0.022, 0], [0.018, 0.012], [0, 0.016]], 8), { matrix: Q.copy(M).multiply(T.makeTranslation(0.16 + s * 0.25, 0.68, q * 0.14)), color: BRASS });
  // hammer and saw resting on it, and the open tool box below
  put('wood', 41, -0.55, 0.665, 0.03, 0.46, 0.04, 0.05, [0.3, 0.18, 0.09]);
  put('metal', 42, -0.79, 0.675, 0.03, 0.07, 0.07, 0.19, [0.3, 0.3, 0.29]);
  put('metal', 43, 0.72, 0.655, 0.02, 0.5, 0.012, 0.11, [0.42, 0.42, 0.4]);
  put('wood', 44, 0.98, 0.665, 0.02, 0.16, 0.05, 0.15, [0.32, 0.17, 0.08]);
  for (const s of [-1, 1]) { put('soft', 50, 0.05, 0.17, 0.62 + s * 0.16, 0.72, 0.26, 0.03, [0.05, 0.13, 0.1]); put('soft', 51, 0.05 + s * 0.35, 0.17, 0.62, 0.03, 0.26, 0.34, [0.05, 0.13, 0.1]); }
  put('wood', 52, 0.05, 0.4, 0.62, 0.74, 0.04, 0.04, [0.3, 0.18, 0.09]);
  for (let k = 0; k < 4; k++) put('metal', 53 + k, -0.18 + k * 0.15, 0.28, 0.6 + (k % 2) * 0.06, 0.03, 0.26, 0.03, k % 2 ? COPPER : BRASS, (k - 1.5) * 0.22);
}
/** An open register on a brass stand. */
export function gateBook(b: Builder, x: number, y: number, z: number) {
  b.add('metal', lathe([[0.24, 0], [0.24, 0.05], [0.07, 0.1], [0.05, 0.95], [0.1, 1.0], [0.1, 1.04]], 16), { at: [x, y, z], color: BRASS });
  const M = new THREE.Matrix4().makeRotationX(0.5).setPosition(x, y + 1.1, z), T = new THREE.Matrix4(), Q = new THREE.Matrix4();
  const put = (name: Bucket, g: Raw, dx: number, dy: number, dz: number, rz: number, color: RGB) => b.add(name, g, { matrix: Q.copy(M).multiply(T.makeRotationZ(rz).setPosition(dx, dy, dz)), color });
  const slab = (w: number, h: number, d: number) => { const g = new Builder(true); g.box('x', 0, 0, 0, w, h, d, { b: 0.012 }); const k = g.buckets.get('x')!; return { p: k.p, n: k.n, i: k.i }; };
  put('wood', slab(0.98, 0.05, 0.66), 0, 0, 0, 0, [0.2, 0.11, 0.06]);
  put('soft', slab(0.9, 0.03, 0.6), 0, 0.035, 0, 0, [0.16, 0.03, 0.02]);
  for (const s of [-1, 1]) {
    put('soft', slab(0.42, 0.05, 0.54), s * 0.215, 0.075, 0, s * -0.07, [0.6, 0.53, 0.38]);
    for (let k = 0; k < 9; k++) put('soft', slab(0.3 - ((k * 7) % 4) * 0.03, 0.004, 0.011), s * 0.215 - 0.01, 0.104, -0.2 + k * 0.05, s * -0.07, [0.07, 0.05, 0.035]);
  }
  put('soft', slab(0.03, 0.006, 0.62), 0.02, 0.098, 0.05, 0, [0.4, 0.03, 0.02]);
  put('metal', lathe([[0.008, 0], [0.012, 0.05], [0.01, 0.3], [0, 0.32]], 8), 0.3, 0.13, 0.2, Math.PI / 2 - 0.2, BRASS);
}
