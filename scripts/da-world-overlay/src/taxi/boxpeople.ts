/**
 * Taxi Rush — the pavement crowd built from code: jointed people out of capsules, fourteen
 * instanced meshes for all of them. Since Dec 2026 this is only the understudy: the crowd is
 * made of Rocketbox people (people/crowd.ts) and these come out when the files cannot be had.
 */
import * as THREE from 'three';
import { hillAt } from './grid';
import { TRAFFIC_LAYER } from './traffic';
import { DODGE_T, IDLE_CHAT, IDLE_PHONE, type Walker } from './pedestrians';

const SHIRTS = ['#e2516a', '#3fa7d6', '#f2c14e', '#7bc96f', '#8f5be8', '#f08a3c', '#f5f2e8', '#2c2f3a', '#d94f3a', '#2f7d6d', '#c7c2b8', '#506fa8', '#e9d8a6', '#1d3557'];
const PANTS = ['#2d3a5a', '#3b3b40', '#6b5a44', '#20262f', '#8a8577', '#4a5d7a', '#5b2a2a', '#c2b59b'];
const SKINS = ['#f1c7a3', '#e0ac85', '#c58c62', '#a26b45', '#8d5a3b', '#5c3a24'];
const HAIRS = ['#2b1a10', '#4a2b1d', '#c0662f', '#e5c27a', '#111111', '#8a8a8a', '#6b3a1e'];
const BAGS = ['#22303f', '#b4432d', '#2f6b4f', '#d1a23a', '#3a3a3a'];

/* body measurements at scale 1 (a person about 1.74 m tall), y up from the soles */
const HIP_Y = 0.9, HIP_X = 0.095, THIGH = 0.43, SHIN = 0.43;
const SHOULDER_Y = 1.43, SHOULDER_X = 0.2, UPPER = 0.29, FORE = 0.27;
const HEAD_Y = 1.62;

/** Part indices. */
const P = { chest: 0, hips: 1, neck: 2, head: 3, hair: 4, thighL: 5, thighR: 6, shinL: 7, shinR: 8, upperL: 9, upperR: 10, foreL: 11, foreR: 12, bag: 13 } as const;
const PARTS = 14;

const OFF = new THREE.Matrix4().makeScale(0, 0, 0);

export class BoxPeople {
  readonly group = new THREE.Group();
  private readonly parts: THREE.InstancedMesh[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mat: THREE.MeshStandardMaterial;
  private seed = 11;
  private readonly base = new THREE.Matrix4();
  private readonly pelvis = new THREE.Matrix4();
  private readonly chestM = new THREE.Matrix4();
  private readonly limb = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly out = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);


  constructor(count: number) {
    this.mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.78, metalness: 0, vertexColors: true });
    // every part is built with its pivot at its joint: limbs hang down (-y) from it
    const chest = new THREE.CapsuleGeometry(0.16, 0.28, 4, 12).scale(1.25, 1, 0.74);
    {
      // taper the chest towards the waist, then put the pivot at the waist
      const p = chest.getAttribute('position');
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = Math.max(0, Math.min(1, (0.1 - y) / 0.3)); p.setX(i, p.getX(i) * (1 - 0.22 * t)); }
      chest.computeVertexNormals();
      chest.translate(0, 0.25, 0);
    }
    const hips = new THREE.CapsuleGeometry(0.13, 0.08, 3, 10).scale(1.25, 1, 0.82);
    const neck = new THREE.CylinderGeometry(0.048, 0.055, 0.12, 8);
    const head = mergeSimple([
      new THREE.SphereGeometry(0.115, 14, 10).scale(0.92, 1.08, 1),
      new THREE.ConeGeometry(0.02, 0.05, 5).rotateX(Math.PI / 2).translate(0, -0.01, 0.112), // a nose: you can tell which way they face
    ]);
    const hair = new THREE.SphereGeometry(0.124, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.94, 1.08, 1.04).translate(0, 0.014, -0.014);
    const thigh = new THREE.CapsuleGeometry(0.078, THIGH - 0.1, 3, 8).translate(0, -THIGH / 2, 0);
    // shin with a shoe at the bottom (the shoe is painted dark; the instance colour is the trousers)
    const shin = paint(mergeSimple([
      new THREE.CapsuleGeometry(0.062, SHIN - 0.1, 3, 8).translate(0, -SHIN / 2, 0),
      new THREE.BoxGeometry(0.1, 0.07, 0.22).translate(0, -SHIN - 0.02, 0.045),
    ]), (y) => y < -SHIN + 0.03, 0.16);
    const upper = new THREE.CapsuleGeometry(0.055, UPPER - 0.08, 3, 8).translate(0, -UPPER / 2, 0);
    // forearm with a hand (a little lighter, so it reads at a distance)
    const fore = paint(mergeSimple([
      new THREE.CapsuleGeometry(0.047, FORE - 0.08, 3, 8).translate(0, -FORE / 2, 0),
      new THREE.SphereGeometry(0.048, 8, 6).scale(0.8, 1.15, 0.6).translate(0, -FORE - 0.04, 0),
    ]), (y) => y < -FORE + 0.005, 1.25);
    const bag = new THREE.BoxGeometry(0.26, 0.32, 0.14).translate(0, 0.27, -0.17);
    for (const g of [chest, hips, neck, head, hair, thigh, upper, bag]) paint(g, () => false, 1);
    const geos = [chest, hips, neck, head, hair, thigh, thigh, shin, shin, upper, upper, fore, fore, bag];
    for (const g of geos) if (!this.geos.includes(g)) this.geos.push(g);
    for (const g of geos) {
      const m = new THREE.InstancedMesh(g, this.mat, count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = false; m.receiveShadow = false;
      m.frustumCulled = false;
      m.layers.set(TRAFFIC_LAYER);
      this.group.add(m);
      this.parts.push(m);
    }
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const shirt = SHIRTS[this.rnd(SHIRTS.length)], pants = PANTS[this.rnd(PANTS.length)];
      const skin = SKINS[this.rnd(SKINS.length)], hairC = HAIRS[this.rnd(HAIRS.length)];
      const sleeve = this.rnd(10) < 4 ? skin : shirt;
      const col = [shirt, pants, skin, skin, hairC, pants, pants, pants, pants, shirt, shirt, sleeve, sleeve, BAGS[this.rnd(BAGS.length)]];
      for (let pi = 0; pi < PARTS; pi++) { this.parts[pi].setColorAt(i, c.set(col[pi])); this.parts[pi].setMatrixAt(i, OFF); }
    }
    for (const m of this.parts) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  private rnd(n: number): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed % n; }
  hide(i: number): void { for (const m of this.parts) m.setMatrixAt(i, OFF); }
  commit(): void { for (const m of this.parts) m.instanceMatrix.needsUpdate = true; }

  /** parent × (translate, then rotate Y·X·Z) into `into`. */
  private joint(into: THREE.Matrix4, parent: THREE.Matrix4, px: number, py: number, pz: number, rx: number, ry: number, rz: number): THREE.Matrix4 {
    this.local.makeRotationFromEuler(E.set(rx, ry, rz, 'YXZ'));
    this.local.setPosition(px, py, pz);
    return into.multiplyMatrices(parent, this.local);
  }

  draw(i: number, k: Walker, time: number): void {
    const parts = this.parts;
    // the leap: out and back in an arc, knees tucked, arms up
    let ox = 0, oz = 0, hop = 0, panic = 0, tuck = 0;
    if (k.dodge > 0) {
      const t = 1 - k.dodge / DODGE_T, e = Math.sin(Math.PI * Math.min(1, t * 1.6));
      const out = Math.min(1, t * 3) * (1 - Math.max(0, t - 0.6) / 0.4);
      ox = k.dx * 2.3 * out; oz = k.dz * 2.3 * out;
      hop = 0.45 * e; tuck = e;
      panic = 1 - t;
    }
    const x = k.x + ox, z = k.z + oz;
    const walking = k.speed > 0 && k.dodge <= 0;
    const ph = time * k.speed * 4.4 + k.phase;
    const s1 = Math.sin(ph), c1 = Math.cos(ph);
    // pelvis bob (twice a stride) and sway (once a stride)
    const bob = walking ? (1 - Math.abs(c1)) * -0.035 + 0.012 : Math.sin(time * 1.2 + k.phase) * 0.006;
    const sway = walking ? s1 * 0.025 : Math.sin(time * 0.6 + k.phase) * 0.02;
    const y = hillAt(x, z) + 0.16 + hop + bob;
    const yaw = k.dodge > 0 ? Math.atan2(k.dx, k.dz) : k.yaw;
    this.q.setFromAxisAngle(this.up, yaw);
    const sc = k.scale;
    this.base.compose(this.v.set(x, y, z), this.q, this.s.set(sc * k.build, sc, sc));

    // hips: sway and a little turn with the stride; the chest counter-turns and leans in
    const hipTurn = walking ? s1 * 0.12 : 0;
    const lean = walking ? 0.06 + k.speed * 0.015 : 0;
    this.joint(this.pelvis, this.base, sway, HIP_Y, 0, 0, hipTurn, 0);
    parts[P.hips].setMatrixAt(i, this.pelvis);
    this.joint(this.chestM, this.pelvis, 0, 0.06, 0, lean - tuck * 0.25, -hipTurn * 1.6, -sway * 0.8);
    parts[P.chest].setMatrixAt(i, this.chestM);
    parts[P.bag].setMatrixAt(i, k.bag ? this.chestM : OFF);
    // neck and head: looking at the taxi, or down at the phone
    const phoneLook = k.idle === IDLE_PHONE && k.wave <= 0 && Math.abs(k.look) < 0.2 ? 0.45 : 0;
    this.joint(this.limb, this.chestM, 0, SHOULDER_Y - HIP_Y - 0.03, 0, 0, 0, 0);
    parts[P.neck].setMatrixAt(i, this.limb);
    this.joint(this.out, this.chestM, 0, HEAD_Y - HIP_Y - 0.06, 0.01, phoneLook - lean * 0.5 - panic * 0.3, k.look + hipTurn * 1.2, 0);
    parts[P.head].setMatrixAt(i, this.out);
    parts[P.hair].setMatrixAt(i, this.out);

    // legs: the thigh swings, the knee bends while the foot comes through
    for (let side = -1; side <= 1; side += 2) {
      const legPh = side < 0 ? ph : ph + Math.PI;
      const sw = walking ? Math.sin(legPh) * 0.48 : 0;
      const knee = walking ? Math.max(0, Math.cos(legPh)) * 0.75 + 0.05 : 0.02;
      const splay = k.idle === IDLE_CHAT && !walking ? 0.03 : 0;
      this.joint(this.limb, this.pelvis, side * HIP_X, -0.02, 0, -sw - tuck * 1.1, 0, side * (0.03 + splay));
      parts[side < 0 ? P.thighL : P.thighR].setMatrixAt(i, this.limb);
      this.joint(this.out, this.limb, 0, -THIGH, 0, knee + tuck * 1.6, 0, 0);
      parts[side < 0 ? P.shinL : P.shinR].setMatrixAt(i, this.out);
    }
    // arms: swing against the legs with the elbows bent; the phone, the chat, the wave, the panic
    for (let side = -1; side <= 1; side += 2) {
      const armPh = side < 0 ? ph + Math.PI : ph;
      let upX = walking ? -Math.sin(armPh) * 0.42 : 0.04 + Math.sin(time * 1.1 + k.phase + side) * 0.03;
      let elbow = walking ? -(0.35 + Math.max(0, -Math.sin(armPh)) * 0.45) : -0.18;
      let outZ = side * 0.1;
      if (k.idle === IDLE_PHONE && side > 0 && k.wave <= 0) { upX = -0.35; elbow = -1.65; outZ = side * 0.15; }
      if (k.idle === IDLE_CHAT && !walking && side > 0) { const g = Math.sin(time * 2.4 + k.phase); if (g > 0.3) { upX = -0.5; elbow = -1.1 - g * 0.35; } }
      if (k.wave > 0 && side > 0) { upX = -2.6; outZ = side * 0.45; elbow = -0.25 + Math.sin(time * 12) * 0.35; }
      if (panic > 0) { upX = upX * (1 - panic) - 2.8 * panic; outZ = side * (0.1 + 0.5 * panic); elbow = elbow * (1 - panic) - 0.3 * panic; }
      this.joint(this.limb, this.chestM, side * SHOULDER_X, SHOULDER_Y - HIP_Y - 0.12, 0, upX, 0, outZ);
      parts[side < 0 ? P.upperL : P.upperR].setMatrixAt(i, this.limb);
      this.joint(this.out, this.limb, 0, -UPPER, 0, elbow, 0, 0);
      parts[side < 0 ? P.foreL : P.foreR].setMatrixAt(i, this.out);
    }
  }

  dispose(): void {
    this.group.parent?.remove(this.group);
    for (const m of this.parts) m.dispose();
    for (const g of this.geos) g.dispose();
    this.mat.dispose();
  }
}

const E = new THREE.Euler();

/** Paint a geometry's vertices: `tint` where `test(y)` holds, white elsewhere (the instance colour multiplies it). */
function paint(g: THREE.BufferGeometry, test: (y: number) => boolean, tint: number): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = test(pos.getY(i)) ? tint : 1;
    col[i * 3] = c; col[i * 3 + 1] = c; col[i * 3 + 2] = c;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Merge a few geometries (position + normal) into one, without the addons. */
function mergeSimple(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g of list) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(i + base);
    base += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
