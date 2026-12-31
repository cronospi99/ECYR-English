/* Things that move: gate, crank, bridge boards, raft, ropes and net. */
import * as THREE from 'three';
import { Builder, bevelBox, grain, lathe, random, tube } from './builder';
import { BRASS, BRONZE, COPPER, DARK, OLD, PAINT, PALE, TIMBER, gauge, gear } from './kit';
import { RIVER } from './layout';
import { PLANKS, PLANK_SIZE, STRIDE } from '../physics/layout';
import { KIND, surface, type Uniforms } from './materials';

export type Mats = Record<'stone' | 'metal' | 'wood' | 'rope', THREE.MeshStandardMaterial> & { glow: THREE.ShaderMaterial };
export const createMats = (u: Uniforms, glow: THREE.ShaderMaterial): Mats => ({ stone: surface(u, 'stone'), metal: surface(u, 'metal'), wood: surface(u, 'wood'), rope: surface(u, 'rope'), glow });

/** Turns the buckets of a builder into meshes of one group. */
export function assemble(b: Builder, mats: Mats, group = new THREE.Group()) {
  for (const name of b.buckets.keys()) {
    const m = new THREE.Mesh(b.geometry(name), mats[name as keyof Mats]);
    m.name = name;
    m.castShadow = m.receiveShadow = name !== 'glow';
    group.add(m);
  }
  return group;
}

/** The leaf of the gate, built like a machine; its origin is the closed position. */
export function buildGate(mats: Mats, fine: boolean) {
  const b = new Builder(fine);
  b.box('stone', 0, 1.0, 0, 8.7, 3.9, 0.34, { color: PAINT, kind: KIND.paint, b: 0.05 });
  for (const y of [-0.2, 0.85, 1.9]) b.box('metal', 0, y, 0.2, 8.7, 0.16, 0.16, { color: COPPER, kind: 0.14 });
  for (let k = -3; k <= 3; k++) b.box('metal', k * 1.2, 1.0, 0.2, 0.13, 3.8, 0.13, { color: BRONZE, kind: 0.1 });
  for (let k = -3; k < 3; k++) for (const y of [0.32, 1.38]) b.box('stone', (k + 0.5) * 1.2, y, 0.17, 0.86, 0.72, 0.1, { color: DARK, kind: KIND.marble, b: 0.04 });
  b.box('stone', 0, 2.98, 0, 8.8, 0.16, 0.62, { color: PALE });
  b.box('metal', 0, 2.8, 0.22, 8.75, 0.12, 0.12, { color: BRASS });
  if (fine) for (let k = -14; k <= 14; k++) b.add('metal', lathe([[0.05, 0], [0.045, 0.025], [0, 0.04]], 6), { at: [k * 0.3, 2.5, 0.17], rot: [Math.PI / 2, 0, 0], color: BRASS });
  // rising sun over the main dial, a row of small ones, two trains of gears
  for (let k = -5; k <= 5; k++) b.box('metal', Math.sin(k * 0.29) * 0.86, 1.72 + Math.cos(k * 0.29) * 0.86, 0.24, 0.08, 0.9 - Math.abs(k) * 0.05, 0.08, { rot: [0, 0, -k * 0.29], color: k % 2 ? COPPER : BRASS, b: 0.01 });
  gauge(b, 0, 1.62, 0.24, 0.5, -0.8);
  for (const s of [-1, 1]) {
    gauge(b, s * 1.25, 2.12, 0.24, 0.26, s * 0.9);
    gauge(b, s * 1.95, 2.12, 0.24, 0.26, -s * 1.7);
    b.add('metal', gear(16, 0.52, 0.12), { at: [s * 2.95, 1.62, 0.24], color: BRONZE });
    b.add('metal', gear(10, 0.31, 0.16), { at: [s * 3.62, 2.12, 0.24], color: COPPER });
    b.add('metal', gear(10, 0.31, 0.16), { at: [s * 2.35, 1.05, 0.24], color: BRASS });
    for (const [x, y] of [[2.95, 1.62], [3.62, 2.12], [2.35, 1.05]]) b.add('metal', lathe([[0.12, 0], [0.1, 0.2], [0, 0.23]], 8), { at: [s * x, y, 0.24], rot: [Math.PI / 2, 0, 0], color: BRASS });
  }
  const post = lathe([[0.09, 0], [0.09, 0.07], [0.05, 0.11], [0.05, 0.9], [0.09, 0.94], [0.1, 1.05], [0.05, 1.12], [0, 1.14]], fine ? 10 : 6);
  for (const x of [-4.2, -3.8, -2, -0.22, 0.22, 2, 3.8, 4.2]) b.add('metal', post, { at: [x, 3.05, 0], color: BRASS });
  for (const [y, t] of [[3.88, 0.09], [3.4, 0.055]]) for (const s of [-1, 1]) b.box('metal', s * 2.2, y, 0, 4.0, t, t, { color: BRASS, b: 0.015 });
  const g = assemble(b, mats);
  g.name = 'gate';
  g.position.set(0, 0, RIVER.gateZ);
  g.userData.anchor = new THREE.Vector3(0, 2.2, 0.4);
  return g;
}
export function buildCrank(mats: Mats, fine: boolean) {
  const b = new Builder(fine), R = 0.8, s = fine ? 30 : 16, bright = -0.25;
  const circle = (r: number) => Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.2832) * r, Math.sin((i / 16) * 6.2832) * r, 0] as const);
  for (const [r, t] of [[R, 0.07], [R * 0.6, 0.032]]) { const g = tube(circle(r), t, s, fine ? 8 : 5, true); delete g.uv; b.add('metal', g, { color: BRASS, kind: bright }); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.box('metal', (Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, 0, R, 0.06, 0.06, { rot: [0, 0, a], color: k % 2 ? BRONZE : BRASS, kind: bright, b: 0.012 }); }
  b.add('metal', lathe([[0.16, -0.12], [0.17, 0], [0.13, 0.08], [0.06, 0.13], [0, 0.15]], 12), { rot: [Math.PI / 2, 0, 0], color: COPPER, kind: bright });
  b.add('metal', lathe([[0.03, 0], [0.045, 0.05], [0.05, 0.2], [0.03, 0.26], [0, 0.27]], 9), { at: [R, 0, 0.04], rot: [Math.PI / 2, 0, 0], color: BRASS, kind: bright });
  const g = assemble(b, mats);
  g.name = 'crank';
  return g;
}

/** Every plank in one instanced mesh, posed from rows of numbers (x y z, quaternion, visible). */
export class Planks {
  mesh: THREE.InstancedMesh;
  private size: THREE.Vector3[] = [];
  private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private m = new THREE.Matrix4(); private none = new THREE.Vector3(0, 0, 0);
  constructor(material: THREE.Material, public count: number, fine: boolean) {
    this.mesh = new THREE.InstancedMesh(Planks.geometry(fine), material, count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    const r = random(21), c = new THREE.Color();
    for (let i = 0; i < count; i++) { // each board keeps its own wear: tone, length, a couple of broken ends
      const t = 0.8 + r() * 0.55;
      this.mesh.setColorAt(i, c.setRGB(OLD[0] * t * 1.6, OLD[1] * t * 1.6, OLD[2] * t * 1.6));
      this.size.push(new THREE.Vector3(0.86 + r() * 0.1, 1, i % PLANKS === 9 ? 0.78 : 0.93 + r() * 0.09));
    }
  }
  static geometry(fine: boolean) {
    const [w, h, d] = PLANK_SIZE, g = bevelBox(w, h, d, fine ? 0.018 : 0), b = new Builder();
    g.uv = grain(g, w, h, d, 4);
    b.add('wood', g);
    return b.geometry('wood');
  }
  setRows(a: Float32Array, first: number) {
    for (let i = 0; i < this.count; i++) {
      const o = (first + i) * STRIDE;
      this.m.compose(this.p.set(a[o], a[o + 1], a[o + 2]), this.q.set(a[o + 3], a[o + 4], a[o + 5], a[o + 6]), a[o + 7] ? this.size[i] : this.none);
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Its origin is the centre of the physics box: the deck is 0.15 over it. */
export function buildRaft(mats: Mats, fine: boolean) {
  const g = new THREE.Group();
  g.name = 'raft';
  const b = new Builder(fine), r = random(3);
  const tint = (k: number) => [OLD[0] * k, OLD[1] * k, OLD[2] * k] as const;
  for (let i = 0; i < 9; i++) b.board('wood', -1.24 + i * 0.31, 0.235 + r() * 0.012, 0, 0.29, 0.1, 3.05, i + 2, { color: tint(1.2 + r() * 0.7), rot: [0, (r() - 0.5) * 0.012, 0] });
  b.board('wood', 0, 0.21, 0, 2.74, 0.1, 3.02, 21, { color: tint(0.62) }); // closes the joints: thinner than a pixel from afar, they flickered
  for (const z of [-1.1, 0, 1.1]) b.board('wood', 0, 0.12, z, 2.7, 0.14, 0.2, z + 30, { color: TIMBER });
  for (const s of [-1, 1]) {
    b.board('wood', s * 1.39, 0.12, 0, 0.22, 0.42, 3.4, 40 + s, { color: tint(0.85), b: 0.03 });
    b.board('wood', 0, 0.12, s * 1.59, 2.98, 0.42, 0.22, 50 + s, { color: tint(0.95), b: 0.03 });
    for (const q of [-1, 1]) {
      b.board('wood', s * 1.36, 0.42, q * 1.56, 0.27, 0.92, 0.27, 60 + s * 2 + q, { color: tint(1.05), b: 0.035 });
      b.box('metal', s * 1.36, 0.6, q * 1.56, 0.3, 0.06, 0.3, { color: BRONZE });
    }
    for (let k = 0; k < 2; k++) b.add('wood', lathe([[0.02, -1.6], [0.23, -1.58], [0.25, 0], [0.23, 1.58], [0.02, 1.6]], 10), { at: [s * (0.42 + k * 0.62), -0.12, 0], rot: [Math.PI / 2, 0, 0], color: TIMBER }); // floats
  }
  const base = assemble(b, mats);
  base.name = 'raft-base';
  base.position.y = -0.145; // deck at FEET.bare
  g.add(base);
  g.userData.anchor = new THREE.Vector3(0, 0.3, 0);
  return g;
}

/** Rope through rows of points. Makes no garbage, so the physics can feed it every frame. */
export class Rope {
  mesh: THREE.Mesh;
  private pos: Float32Array; private nor: Float32Array;
  constructor(material: THREE.Material, private radius: number, private seg: number, private sides: number, color = [0.46, 0.35, 0.2]) {
    const g = new THREE.BufferGeometry(), n = (seg + 1) * (sides + 1), idx: number[] = [];
    this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, k) => [Math.floor(k / (sides + 1)) / seg, (k % (sides + 1)) / sides]).flat(), 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => color).flat(), 3));
    g.setAttribute('aSurf', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const o = i * (sides + 1) + j, w = o + sides + 1; idx.push(o, o + 1, w, o + 1, w + 1, w); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** `count` rows from `first`. With `cut`, the rope is open between points cut-1 and cut if they are apart. */
  setRows(a: Float32Array, first: number, count: number, cut = -1) {
    const { pos, nor, seg, sides } = this, last = count - 1;
    let broken = false;
    if (cut > 0) { const p = (first + cut - 1) * STRIDE, q = p + STRIDE; broken = Math.hypot(a[q] - a[p], a[q + 1] - a[p + 1], a[q + 2] - a[p + 2]) > 1.3; }
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * last, k = Math.min(last - 1, Math.floor(u)), t = u - k, gap = broken && k === cut - 1;
      // Catmull-Rom through the points, with its slope; a broken rope stays at the near end
      const lo = broken && k >= cut ? cut : 0, hi = broken && k < cut ? cut - 1 : last;
      const i0 = (first + Math.max(lo, k - 1)) * STRIDE, i1 = (first + k) * STRIDE, i2 = (first + Math.min(hi, k + 1)) * STRIDE, i3 = (first + Math.min(hi, k + 2)) * STRIDE;
      const t2 = t * t, t3 = t2 * t;
      let x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0;
      if (gap) { const e = t < 0.5 ? i1 : i1 + STRIDE; x = a[e]; y = a[e + 1]; z = a[e + 2]; dx = 1; }
      else {
        const b0 = -0.5 * t3 + t2 - 0.5 * t, b1 = 1.5 * t3 - 2.5 * t2 + 1, b2 = -1.5 * t3 + 2 * t2 + 0.5 * t, b3 = 0.5 * t3 - 0.5 * t2;
        const c0 = -1.5 * t2 + 2 * t - 0.5, c1 = 4.5 * t2 - 5 * t, c2 = -4.5 * t2 + 4 * t + 0.5, c3 = 1.5 * t2 - t;
        x = b0 * a[i0] + b1 * a[i1] + b2 * a[i2] + b3 * a[i3]; y = b0 * a[i0 + 1] + b1 * a[i1 + 1] + b2 * a[i2 + 1] + b3 * a[i3 + 1]; z = b0 * a[i0 + 2] + b1 * a[i1 + 2] + b2 * a[i2 + 2] + b3 * a[i3 + 2];
        dx = c0 * a[i0] + c1 * a[i1] + c2 * a[i2] + c3 * a[i3]; dy = c0 * a[i0 + 1] + c1 * a[i1 + 1] + c2 * a[i2 + 1] + c3 * a[i3 + 1]; dz = c0 * a[i0 + 2] + c1 * a[i1 + 2] + c2 * a[i2 + 2] + c3 * a[i3 + 2];
      }
      const l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l;
      // side = slope x fixed vector, over = side x slope
      let ax = dy * 0.21 - dz * 0.97, ay = dz * 0.13 - dx * 0.21, az = dx * 0.97 - dy * 0.13; const m = 1 / (Math.hypot(ax, ay, az) || 1); ax *= m; ay *= m; az *= m;
      const bx = ay * dz - az * dy, by = az * dx - ax * dz, bz = ax * dy - ay * dx, r = gap ? 0 : this.radius;
      for (let j = 0; j <= sides; j++) {
        const q = (j / sides) * Math.PI * 2, c = Math.cos(q), s = Math.sin(q), o = (i * (sides + 1) + j) * 3;
        nor[o] = ax * c + bx * s; nor[o + 1] = ay * c + by * s; nor[o + 2] = az * c + bz * s;
        pos[o] = x + nor[o] * r; pos[o + 1] = y + nor[o + 1] * r; pos[o + 2] = z + nor[o + 2] * r;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}
/** Brass ring that slides on the guide rope and holds the raft's line. */
export function buildRing(mats: Mats, fine: boolean) {
  const b = new Builder(fine), g = tube(Array.from({ length: 10 }, (_, i) => [0, Math.cos((i / 10) * 6.2832) * 0.13, Math.sin((i / 10) * 6.2832) * 0.13] as const), 0.032, fine ? 18 : 10, 6, true);
  delete g.uv;
  b.add('metal', g, { color: BRASS, kind: -0.25 });
  const r = assemble(b, mats);
  r.name = 'ring';
  return r;
}
/** Net across the river: a thick rope with corks and the mesh hanging from it. */
export function buildNet(mats: Mats, u: Uniforms, fine: boolean, uHit = { value: new THREE.Vector2() }) {
  const g = new THREE.Group();
  g.name = 'net';
  g.position.set(0, 0, RIVER.netZ);
  g.userData.anchor = new THREE.Vector3(0.6, 0.45, 0);
  const top = (x: number) => 0.24 + 1.62 * Math.abs(x / 6.3) ** 2.3, bulge = (x: number) => 0.55 * (1 - (x / 6.3) ** 2);
  const b = new Builder(fine), line = Array.from({ length: 19 }, (_, i) => { const x = -6.36 + i * 0.7067; return [x, top(x), bulge(x)] as const; });
  b.add('rope', tube(line, 0.062, fine ? 90 : 40, fine ? 7 : 5), { color: [0.4, 0.3, 0.17] });
  for (let i = 1; i < 18; i++) { const x = -6.3 + i * 0.7; b.add('rope', lathe([[0.03, -0.1], [0.1, -0.07], [0.115, 0], [0.1, 0.07], [0.03, 0.1]], fine ? 9 : 6), { at: [x, top(x), bulge(x)], rot: [0, 0, Math.PI / 2], color: i % 3 ? [0.36, 0.23, 0.12] : [0.56, 0.38, 0.14] }); }
  assemble(b, mats, g);
  const nx = fine ? 60 : 30, ny = fine ? 8 : 4, geo = new THREE.PlaneGeometry(1, 1, nx, ny), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 12.6, t = 0.5 - p.getY(i), y0 = top(x), y1 = -0.95;
    p.setXYZ(i, x, y0 + (y1 - y0) * t, bulge(x) + Math.sin(t * 2.2) * 0.5);
    uv.setXY(i, x, (y0 - y1) * t);
  }
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uFlow: u.uFlow, uMoonCol: u.uMoonCol, uHit },
    vertexShader: 'uniform float uTime,uFlow; uniform vec2 uHit; varying vec2 q; varying float d; void main(){ q=uv; vec3 p=position; float k=smoothstep(0.,.9,uv.y)*smoothstep(6.3,4.5,abs(p.x)); p.z+=k*(.05+.22*uFlow)*(1.+.4*sin(uTime*2.3+p.x*1.3))+smoothstep(6.3,4.5,abs(p.x))*uHit.y*exp(-pow((p.x-uHit.x)/1.8,2.)); d=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: `uniform vec3 uMoonCol; varying vec2 q; varying float d; void main(){ vec2 a=vec2(q.x+q.y,q.x-q.y)*4.6; vec2 f=abs(fract(a)-.5), w=fwidth(a); vec2 l=smoothstep(vec2(.5)-w-.075,vec2(.5)-.045,f);
      float k=max(l.x,l.y), knot=l.x*l.y; if(k<.42) discard; gl_FragColor=vec4((vec3(.150,.115,.068)*(.8+.6*knot)+uMoonCol*.035)*mix(1.,.5,smoothstep(.1,1.,d)),1.); }`,
  });
  const mesh = new THREE.Mesh(geo, m);
  mesh.name = 'net-mesh';
  g.add(mesh);
  return g;
}
