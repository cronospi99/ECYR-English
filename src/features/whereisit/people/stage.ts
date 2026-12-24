/**
 * "Where Is It?" · personas — la gente en la escena 3D (se carga solo al entrar a este modo): personajes Rocketbox
 * sentados o de pie donde dijo plan.ts, cada uno con su clip y su fase, mirando a quien le habla, con el celular en la
 * mano, su sombra de contacto y una flecha para señalar a quien se pregunta.
 *
 * Presupuesto en alta: los 3-4 más cercanos con todo el detalle y sombra proyectada con el modelo ligero (capa 1, solo
 * la ve la luz); el resto ligeros. En media o inferior todos ligeros y sin mapa de sombras: solo la sombra de contacto.
 */
import * as T from 'three/webgpu';
import { float, max, sRGBTransferEOTF, sRGBTransferOETF, texture, uniform, vec3, vec4 } from 'three/tsl';
import { CharacterLibrary, type Character } from '@/lib/characters';
import { Builder } from '../gfx/mesh';
import { blobMaterial } from '../gfx/materials';
import { SeatPose } from './seat';
import { yawOf, type Person } from './plan';
import { LOOK_MAX } from './bodies';

/** What the page asks for: who is where, who is marked and what they feel. */
export interface PeopleSpec {
  /** changes when the people move to other places */
  key: string;
  people: Person[];
  marks: { i: number; kind: 'ask' | 'right' | 'wrong' }[];
  /** `n` grows with every answer so each reaction plays once */
  mood?: { n: number; happy?: number; no?: number };
}
interface Actor {
  p: Person; c: Character; seat: SeatPose | null; phone: T.Mesh | null;
  lod0: T.SkinnedMesh[]; lod1: T.SkinnedMesh[];
  /** where the head turns by itself, and when it changes */
  look: number; next: number; shake: number;
}
const V = new T.Vector3(), Q = new T.Vector3();

/** Phone in the right hand of somebody texting: placed once, at the moment the clip holds it highest. */
export function phoneInHand(c: Character, geo: T.BufferGeometry, mat: T.Material): T.Mesh | null {
  const clip = c.template.clips.get('phone'), hand = c.model.getObjectByName('Bip01_R_Hand'), head = c.model.getObjectByName('Bip01_Head');
  const finger = hand?.children.find((o) => /Finger2$/.test(o.name)) ?? hand?.children[0];
  if (!clip || !hand || !head || !finger) return null;
  c.play('phone', { fade: 0, phase: 0 });
  const act = c.mixer.clipAction(clip);
  let best = 0, top = -Infinity;
  const pose = (t: number) => { act.time = t; c.mixer.update(0); c.root.updateMatrixWorld(true); };
  for (let i = 0; i < 24; i++) { pose((i / 24) * clip.duration); const y = hand.getWorldPosition(V).y; if (y > top) { top = y; best = (i / 24) * clip.duration; } }
  pose(best);
  const fwd = new T.Vector3(0, 0, 1).applyQuaternion(c.root.getWorldQuaternion(new T.Quaternion()));
  const h = hand.getWorldPosition(new T.Vector3()), f = finger.getWorldPosition(new T.Vector3());
  const at = h.clone().lerp(f, 1.1), eye = head.getWorldPosition(new T.Vector3()).addScaledVector(fwd, 0.08);
  eye.y += 0.07;
  const z = eye.sub(at).normalize(), y = f.sub(h);
  y.addScaledVector(z, -y.dot(z)).normalize();
  const m = new T.Matrix4().makeBasis(new T.Vector3().crossVectors(y, z).normalize(), y, z).setPosition(at.addScaledVector(z, 0.024));
  const mesh = new T.Mesh(geo, mat);
  m.premultiply(hand.matrixWorld.clone().invert());
  m.decompose(mesh.position, mesh.quaternion, V);
  mesh.scale.copy(V);
  mesh.castShadow = false;
  hand.add(mesh);
  return mesh;
}

/** How far the hair of each character is from the grey of its sheet (0-1); dark hair is the default. */
const HAIR: Record<string, number> = { 'female-adult-01': 0.24, 'female-adult-14': 0.24, 'male-adult-03': 0.13, 'male-adult-06': 0.27 };
/**
 * Hair of the library's characters. Their sheets lost the transparency: between the locks there is plain grey (128)
 * that was drawn as grey bands on the head. That grey is what is see-through, and what is left of it in the edges of
 * each lock is taken out of its colour.
 */
function hairMaterial(id: string, src: T.MeshStandardMaterial): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, roughness: 0.8, metalness: 0, normalMap: src.normalMap, alphaTest: 0.42 });
  const grey = vec3(128 / 255), seen = vec3(sRGBTransferOETF(texture(src.map!).rgb) as never), away = seen.sub(grey).toVar(), d = away.abs();
  const a = max(max(d.x, d.y), d.z).div(HAIR[id] ?? 0.3).clamp(0, 1).toVar();
  m.colorNode = vec4(vec3(sRGBTransferEOTF(grey.add(away.div(max(a, float(0.4)))).clamp(0, 1)) as never), a);
  return m;
}

export class PeopleStage {
  readonly group = new T.Group();
  private lib: CharacterLibrary | null = null;
  private pool = new Map<string, Character>();
  private hair: T.Material[] = [];
  private actors: Actor[] = [];
  private key = '';
  private mood = 0;
  private clock = 0;
  private dead = false;
  private frustum = new T.Frustum();
  private pm = new T.Matrix4();
  private blobU = uniform(0.5);
  private blobMat = blobMaterial(this.blobU);
  private blob: T.Mesh | null = null;
  private markMat: T.MeshBasicNodeMaterial;
  private markGeo: Record<'ask' | 'right' | 'wrong', T.BufferGeometry>;
  private marks: { m: T.Mesh; i: number }[] = [];
  private phoneGeo: T.BufferGeometry;
  private phoneMat = new T.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4 });
  /** drawn with all their detail (nearest first) */
  private detailed = 0;
  /** they cast into the shadow map (high and ultra) */
  casts = false;
  /** the shadow map has to be drawn again */
  shadowDirty = false;

  private constructor(readonly lite: boolean, readonly reduced: boolean) {
    this.markMat = new T.MeshBasicNodeMaterial({ vertexColors: true, toneMapped: false, fog: false });
    this.markGeo = { ask: arrow(0xffc400), right: arrow(0x1fbf63), wrong: arrow(0xe5484d) };
    const b = new Builder();
    b.box(0.07, 0.145, 0.009, {}, { c: 0x1d1f24 }, 0.003);
    b.box(0.062, 0.128, 0.002, { y: 0.002, z: 0.0048 }, { c: 0x8fd3ff });
    b.box(0.03, 0.05, 0.0015, { x: -0.008, y: 0.02, z: 0.006 }, { c: 0xe8f6ff });
    this.phoneGeo = colored(b);
  }

  /** Downloads the people of a round. Rejects if it fails (the page says so and offers another try). */
  static async load(renderer: T.WebGPURenderer, ids: string[], o: { lite: boolean; reduced: boolean; onProgress?: (f: number) => void }): Promise<PeopleStage> {
    const st = new PeopleStage(o.lite, o.reduced);
    try {
      const lib = await CharacterLibrary.load(renderer as never, ids, { lite: o.lite, onProgress: o.onProgress });
      st.lib = lib;
      for (const id of ids) {
        const c = lib.create(id, { lodDistance: 99 });
        let hair: T.Material | null = null;
        const visor: T.Object3D[] = [];
        c.model.traverse((x) => {
          const k = x as T.SkinnedMesh, m = k.material as T.MeshStandardMaterial | undefined;
          if (!m?.alphaTest || !m.map) return;
          // the builder has no hair cards there but a welding visor over his face: he works without it
          if (id === 'construction-male-01') { visor.push(k); return; }
          if (!hair) { hair = hairMaterial(id, m); st.hair.push(hair); }
          k.material = hair;
        });
        visor.forEach((k) => k.removeFromParent());
        st.pool.set(id, c);
      }
    } catch (e) { st.dispose(); throw e; }
    return st;
  }

  /** Quality changed while playing: fewer details, or none. */
  quality(high: boolean) {
    this.casts = high && !this.lite;
    this.assign();
  }

  private assign() {
    const n = this.actors.length;
    // shadows of the light model + the detailed bodies must stay within 50 000 triangles
    const full = this.casts ? Math.max(1, Math.min(n, Math.floor((48000 - n * 4900) / 5400))) : 0;
    this.detailed = this.lite ? 0 : full;
    const near = [...this.actors].sort((a, b) => b.p.z - a.p.z);
    near.forEach((a, k) => {
      const light = k >= this.detailed;
      a.c.setForceLod1(light);
      if (!light) a.c.lod = 1; // update() raises it to the detailed model at once
    });
    this.shadowDirty = true;
  }
  /** Which meshes are drawn and which only cast. */
  private layers(a: Actor) {
    const full = a.c.lod === 0;
    for (const m of a.lod0) { m.castShadow = false; m.receiveShadow = this.casts; }
    for (const m of a.lod1) {
      const opaque = m.userData.opaque as boolean;
      m.castShadow = this.casts && opaque;
      m.receiveShadow = this.casts;
      if (full && opaque && this.casts) { m.visible = true; m.layers.set(1); } else m.layers.set(0);
    }
  }

  set(spec: PeopleSpec) {
    if (this.dead) return;
    if (spec.key !== this.key) { this.key = spec.key; this.place(spec.people); this.mood = spec.mood?.n ?? 0; }
    this.mark(spec.marks);
    if (spec.mood && spec.mood.n !== this.mood) {
      this.mood = spec.mood.n;
      if (spec.mood.happy !== undefined) this.cheer(spec.mood.happy);
      if (spec.mood.no !== undefined) this.refuse(spec.mood.no);
    }
  }

  private place(people: Person[]) {
    for (const a of this.actors) { a.seat?.clear(); a.c.lookYaw(0); a.c.setExpression('smile', 0); }
    const old = new Map(this.actors.map((a) => [a.p.id, a]));
    for (const c of this.pool.values()) c.root.removeFromParent();
    this.actors = people.map((p, i) => {
      const c = this.pool.get(p.id)!, was = old.get(p.id);
      const all: T.SkinnedMesh[] = [];
      c.model.traverse((o) => { if ((o as T.SkinnedMesh).isSkinnedMesh) all.push(o as T.SkinnedMesh); });
      const is0 = (m: T.SkinnedMesh) => /_LOD0/.test(m.name) || /_LOD0/.test(m.parent?.name ?? '');
      for (const m of all) m.userData.opaque ??= !((m.material as T.Material).alphaTest > 0) && !(m.material as T.Material).transparent;
      c.root.position.set(0, 0, 0); c.root.rotation.set(0, 0, 0); c.model.position.y = 0;
      let phone = was?.phone ?? null;
      if (p.clip === 'phone' && !phone) phone = phoneInHand(c, this.phoneGeo, this.phoneMat);
      if (phone) phone.visible = p.clip === 'phone';
      let seat: SeatPose | null = null;
      const phase = (i * 2.63 + p.x * 3.1 + 9) % 7;
      if (p.seat) {
        seat = new SeatPose(c, { drop: p.drop ?? 0, push: p.push ?? 0, lift: p.ground });
        c.play(p.looks && i % 2 ? 'sitLook' : 'sit', { fade: 0, phase });
      } else c.play(p.clip, { fade: 0, phase, timeScale: 0.9 + ((i * 37) % 20) / 100 });
      c.root.position.set(p.x, p.y, p.z);
      c.root.rotation.y = yawOf(p);
      this.group.add(c.root);
      if (this.reduced) { c.mixer.update(0.01); seat?.after(); }
      return { p, c, seat, phone, lod0: all.filter(is0), lod1: all.filter((m) => !is0(m)), look: 0, next: 1 + i * 0.7, shake: -1 };
    });
    // soft contact shadow under every foot and a wide faint one under the body
    this.blob?.geometry.dispose(); this.blob?.removeFromParent();
    const g = blobs(people);
    this.blob = new T.Mesh(g, this.blobMat);
    this.blob.renderOrder = 1;
    this.group.add(this.blob);
    this.assign();
  }

  private mark(marks: PeopleSpec['marks']) {
    const want = marks.map((m) => `${m.i}${m.kind}`).join();
    if (want === this.marks.map((m) => `${m.i}${m.m.name}`).join()) return;
    for (const k of this.marks) k.m.removeFromParent();
    this.marks = marks.filter((m) => this.actors[m.i]).map((m) => {
      const mesh = new T.Mesh(this.markGeo[m.kind], this.markMat);
      mesh.name = m.kind;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      return { m: mesh, i: m.i };
    });
    this.bob();
  }
  private bob() {
    const t = this.reduced ? 0 : Math.abs(Math.sin(this.clock * 3)) * 0.07;
    for (const k of this.marks) { const p = this.actors[k.i]!.p; k.m.position.set(p.x + (p.seat ? 0 : 0), p.y + p.h + 0.05 + t, p.z + (p.seat ? 0.05 : 0)); }
  }

  /** They were found: smile and greet with the gesture that fits there. */
  private cheer(i: number) {
    const a = this.actors[i];
    if (!a) return;
    a.c.setExpression('smile', 1);
    a.look = this.toCamera(a);
    a.next = this.clock + 6;
    if (!this.reduced && a.p.can.length) a.c.gesture(a.p.can[0]!);
  }
  /** Wrong person: shakes the head. */
  private refuse(i: number) { const a = this.actors[i]; if (a) { a.shake = 0; a.c.setExpression('surprise', 0.7); } }

  /** Head turn that faces the player, within what the body can do there. */
  private toCamera(a: Actor) { const lim = a.p.seat ? 0.3 : LOOK_MAX; return Math.max(-lim, Math.min(lim, -yawOf(a.p) + Math.atan2(-a.p.x, -a.p.z))); }

  /** One frame. True while something moves. */
  update(dt: number, camera: T.PerspectiveCamera): boolean {
    if (!this.actors.length) return false;
    this.clock += dt;
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    const step = this.reduced ? 0 : dt;
    this.actors.forEach((a, i) => {
      if (a.shake >= 0) {
        a.shake += dt;
        const k = Math.floor(a.shake / 0.32);
        a.look = k >= 5 ? 0 : (k % 2 ? 1 : -1) * (a.p.seat ? 0.32 : LOOK_MAX);
        if (k >= 5) { a.shake = -1; a.next = this.clock + 2; a.c.setExpression('surprise', 0); }
      } else if (this.clock > a.next) {
        // each one looks around in their own time; people who talk look at each other
        const r = Math.sin(i * 12.9 + Math.floor(this.clock) * 4.1) * 0.5 + 0.5, lim = a.p.seat ? 0.3 : LOOK_MAX;
        const mate = a.p.partner !== undefined ? this.actors[a.p.partner] : undefined;
        if (mate) { let y = Math.atan2(mate.p.x - a.p.x, mate.p.z - a.p.z) - yawOf(a.p); y = Math.atan2(Math.sin(y), Math.cos(y)); a.look = Math.max(-lim, Math.min(lim, y)); }
        else a.look = a.p.clip === 'phone' ? 0 : r < 0.4 ? this.toCamera(a) : r < 0.6 ? 0 : (r - 0.8) * 5 * lim;
        a.next = this.clock + 2 + r * 4;
      }
      a.c.lookYaw(a.look);
      a.seat?.before();
      a.c.update(step, camera, this.frustum);
      a.seat?.after();
      this.layers(a);
    });
    this.bob();
    return !this.reduced;
  }

  /**
   * Who is under a tap (scene fractions), with a generous area: the nearest figure whose box, never smaller than
   * 44 px, holds the finger; a direct hit on a body wins over a near miss.
   */
  pick(sx: number, sy: number, camera: T.PerspectiveCamera, w: number, h: number): number | null {
    let best: { i: number; d: number } | null = null;
    const px = sx * w, py = sy * h;
    for (const s of this.boxes(camera)) {
      const cx = ((s.x0 + s.x1) / 2) * w, half = Math.max(22, ((s.x1 - s.x0) / 2) * w + 6), y0 = s.y0 * h - 8, y1 = Math.max(s.y1 * h + 8, y0 + 44);
      if (Math.abs(px - cx) > half || py < y0 || py > y1) continue;
      const dx = Math.max(0, Math.abs(px - cx) - ((s.x1 - s.x0) / 2) * w * 0.7);
      const d = dx + Math.abs(px - cx) * 0.15 + s.depth * 0.02;
      if (!best || d < best.d) best = { i: s.i, d };
    }
    return best?.i ?? null;
  }
  /** What each person covers on the screen (shares of the view). */
  boxes(camera: T.PerspectiveCamera) {
    return this.actors.map((a, i) => {
      const { p } = a;
      Q.set(p.x, p.y + p.h, p.z).project(camera);
      const top = (1 - Q.y) / 2, x = (Q.x + 1) / 2;
      Q.set(p.x, p.y, p.z + (p.seat ? 0.35 : 0)).project(camera);
      const low = (1 - Q.y) / 2, x2 = (Q.x + 1) / 2;
      const depth = V.set(p.x, p.y + p.h / 2, p.z).distanceTo(camera.position), half = ((low - top) / p.h) * 0.27 / camera.aspect;
      // tips of the shoes: nearer than the body, so lower in the picture
      Q.set(p.x, p.ground, p.z + (p.seat ? 0.6 : 0.28)).project(camera);
      return { i, x0: Math.min(x, x2) - half, x1: Math.max(x, x2) + half, y0: top, y1: low, toe: (1 - Q.y) / 2, depth };
    });
  }

  /** Debug / test. */
  info() {
    return {
      key: this.key, lite: this.lite, casts: this.casts, detailed: this.actors.filter((a) => a.c.lod === 0).length, marks: this.marks.map((m) => [m.i, m.m.name]),
      people: this.actors.map((a) => ({ id: a.p.id, x: a.p.x, z: a.p.z, seat: a.p.seat ?? null, clip: a.c.state, lod: a.c.lod, tris: [...a.lod0, ...a.lod1].filter((m) => m.visible).reduce((s, m) => s + (m.geometry.index?.count ?? 0) / 3, 0) })),
    };
  }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    for (const k of this.marks) k.m.removeFromParent();
    this.actors.forEach((a) => a.phone?.removeFromParent());
    this.actors = [];
    this.lib?.dispose();
    this.pool.clear();
    this.blob?.geometry.dispose();
    this.hair.forEach((m) => m.dispose());
    this.blobMat.dispose(); this.markMat.dispose(); this.phoneMat.dispose(); this.phoneGeo.dispose();
    Object.values(this.markGeo).forEach((g) => g.dispose());
    this.group.removeFromParent();
  }
}

/** Geometry of a Builder's solid parts, with the colours three's stock materials read. */
function colored(b: Builder): T.BufferGeometry {
  const g = b.geometry(b.keys()[0]!)!;
  return g;
}

/** Big arrow pointing down (its tip at the origin), with a dark rim so it reads on any background. */
function arrow(c: number): T.BufferGeometry {
  const b = new Builder(), k = 0.9;
  const pts = (g: number): [number, number][] => [[0, -g * 1.5], [0.13 + g * 1.25, 0.15 + g * 0.55], [0.055 + g, 0.15 + g * 0.55], [0.055 + g, 0.32 + g], [-0.055 - g, 0.32 + g], [-0.055 - g, 0.15 + g * 0.55], [-0.13 - g * 1.25, 0.15 + g * 0.55]].map(([x, y]) => [x! * k, y! * k + 0.03]);
  b.extrude(pts(0.018), 0.03, { z: -0.02 }, { c: 0x10204a });
  b.extrude(pts(0), 0.04, { z: 0.012 }, { c });
  return colored(b);
}

function blobs(people: Person[]): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const quad = (x: number, z: number, w: number, d: number, y: number, a: number) => {
    const n = pos.length / 3, c = Math.cos(a), s = Math.sin(a);
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) {
      const X = (u * w) / 2, Z = (v * d) / 2;
      pos.push(x + X * c + Z * s, y, z - X * s + Z * c); nor.push(0, 1, 0); uv.push((u + 1) / 2, (v + 1) / 2);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const p of people) {
    const a = yawOf(p), k = p.child ? 0.8 : 1, y = p.ground + 0.006;
    if (p.seat) { quad(p.x, p.z + 0.3 + (p.push ?? 0), 0.42 * k, 0.42 * k, y, 0); continue; }
    quad(p.x, p.z + 0.03, 0.72 * k, 0.5 * k, y, a);
    for (const s of [-1, 1]) quad(p.x + s * 0.1 * k * Math.cos(a), p.z + 0.04 - s * 0.1 * k * Math.sin(a), 0.2 * k, 0.36 * k, y + 0.001, a);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
