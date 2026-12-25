/**
 * The class, drawn in one go (ECYR, Dec 2026).
 *
 * A classmate wears one of three Rocketbox bodies dyed in their own colours, or the robot. One by one
 * they cost up to five draw calls each and a skeleton of their own; the robot, twenty. Here everybody
 * with the same body is one instanced draw per level of detail: the animation is read from a texture
 * of bones (crowd.ts bakes it), the four dyes travel with each instance, and what they wear (caps,
 * backpacks...) goes in a single batch that follows the head or the back.
 *
 *   level 0   the light model as it is: the closest ones
 *   level 1   the same vertices with fewer triangles, whose error is measured in centimetres
 *   caster    level 1 without the hair cards, only for the sun's map
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { BONES_GLSL, NORMAL_GLSL, PLACE_GLSL, POSE_GLSL, bake, mergeBody, type Baked } from './crowd';
import { bodyFor } from './cast';
import { SCALP_GLSL, SKIN_REF, scalpLow, waistPlane } from './rbmaterial';
import { acquirePerson, clothesMask, personInfo, releasePerson, warmPerson, type Template } from './rocketbox';
import { RbPerson } from './person';
import { CharacterModel } from '../game/characterModel';

type Clip = 'idle' | 'walk' | 'run';
export interface ClassLook { shirt: string; pants: string; skin: string; hair: string; outfit?: string; kind?: string }

/** Triangles of level 1, and how far from the original it may stray (share of the body's height). */
const LIGHT_TRIS = 560, LIGHT_HAIR = 100, STRAY = 0.012, STRAY_ROBOT = 0.02;
const ROBOT = 'robot';

interface Rig {
  id: string; tpl: Template | null;
  clips: Map<Clip, Baked>;
  tex: THREE.DataTexture; bones: Uint16Array; width: number;
  neck: number; head: number; neckAt: THREE.Vector3;
  levels: Batch[]; caster: Batch;
  materials: THREE.Material[];
  /** Metres to world units (the robot is already baked in world units). */
  unit: number;
  /** What this body can wear: geometry of the batch and the bone it hangs from. */
  wear: Map<string, Worn[]>;
  boneNames: string[]; toBone: THREE.Matrix4[];
  skinRef: THREE.Color;
}
/** One thing worn: its two levels of detail in the batch, and the bone it hangs from. */
interface Worn { geometry: [number, number]; bone: number }
interface Batch { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; dyes: THREE.InstancedBufferAttribute[]; n: number }

/** One of the class. Whoever holds it writes where they are; the crowd does the rest. */
export class Kid {
  rig: Rig | null = null;
  x = 0; y = 0; z = 0; yaw = 0;
  /** 0 standing, 1 walking; the robot also takes the real speed. */
  speed01 = 0; speed = 0;
  /** Somebody else is drawing them (the full model of whoever is next to you). */
  hidden = false;
  clip: Clip = 'idle'; t = Math.random() * 4; prev: Clip = 'idle'; prevT = 0; fade = 0;
  look = 0; private glance = 0; private glanceT = 1 + Math.random() * 3;
  level = 1;
  readonly dyes = new Float32Array(12);
  readonly slots: number[] = [];
  parts: Worn[] = [];
  /** Level of what is being worn (see `parts`). */
  worn = 0;
  readonly shirt = new THREE.Color();
  /** Metres from the camera, squared (this frame), and whether it sees them. */
  d = 0; seen = false;
  constructor(readonly looks: ClassLook) {}

  advance(dt: number): void {
    const rig = this.rig!, robot = rig.tpl === null;
    const want: Clip = this.speed01 < 0.12 ? 'idle' : robot && this.speed > 2.4 ? 'run' : 'walk';
    if (want !== this.clip && this.fade <= 0.35) { this.prev = this.clip; this.prevT = this.t; this.clip = want; this.t = rig.clips.has(want) ? this.t % rig.clips.get(want)!.duration : 0; this.fade = 1; }
    const pace = (c: Clip): number => (c === 'idle' ? 1 : robot ? Math.max(0.55, Math.min(1.8, this.speed / (c === 'run' ? 3.4 : 1.6))) : 0.75 + Math.min(1.4, this.speed01) * 0.45);
    this.t += dt * pace(this.clip); this.prevT += dt * pace(this.prev);
    this.fade = Math.max(0, this.fade - dt / 0.22);
    if (robot) return;
    // a glance about now and then, like everybody else (people/person.ts)
    if ((this.glanceT -= dt) <= 0) { this.glanceT = 1.6 + Math.random() * 3.5; this.glance = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 1.7; }
    this.look += (this.glance - this.look) * (1 - Math.exp(-dt * 6));
  }
}

const SKIN_VERT = (varyings: string): string => BONES_GLSL + varyings;

/** The dyes of rbmaterial.ts, each instance with its own, body and hair cards in one draw. */
function personMaterial(src: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>, alphaTest: number): THREE.MeshStandardMaterial {
  const m = src.clone();
  m.name = `${src.name}#class`; m.alphaTest = alphaTest; m.side = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', SKIN_VERT('attribute vec3 aTop, aBottom, aHair, aSkin; uniform vec4 rbPlane; varying vec4 vTop; varying vec3 vBottom, vHair, vSkin;') + '\nvoid main() {')
      .replace('#include <beginnormal_vertex>', POSE_GLSL + NORMAL_GLSL)
      .replace('#include <begin_vertex>', PLACE_GLSL + ' vTop = vec4( aTop, dot( position, rbPlane.xyz ) - rbPlane.w ); vBottom = aBottom; vHair = aHair; vSkin = aSkin;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform vec2 rbRef; uniform sampler2D rbMask; uniform float rbLow; varying vec4 vTop; varying vec3 vBottom, vHair, vSkin;\n${SCALP_GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          const vec3 L = vec3( 0.2126, 0.7152, 0.0722 );
          if ( vMapUv.y > 0.5 && vMapUv.x < 0.5 ) {
            c = vHair * clamp( 0.35 + 0.65 * dot( c, L ) / rbRef.y, 0.35, 1.7 );
          } else {
            float l = dot( c, L );
            float head = step( 0.5, vMapUv.x ) * step( vMapUv.y, 0.5 ), body = step( vMapUv.x, 0.5 ) * step( vMapUv.y, 0.5 );
            float cloth = texture2D( rbMask, vMapUv ).r * body, up = smoothstep( -0.012, 0.012, vTop.w );
            c = mix( c, mix( vBottom, vTop.rgb, up ) * clamp( 0.3 + 1.7 * sqrt( l ), 0.32, 1.25 ), cloth );
            float eyes = head * step( vMapUv.x, 0.64 ) * step( 0.36, vMapUv.y ), lit = smoothstep( 0.1, 0.27, l / rbRef.x );
            c = mix( c, c * vSkin, ( head * ( 1.0 - eyes ) + body * ( 1.0 - cloth ) ) * lit );
            c = mix( c, vHair * clamp( 0.35 + 0.65 * l / rbRef.y, 0.35, 1.7 ), head * ( 1.0 - eyes ) * ( 1.0 - lit ) * rbScalp( vMapUv, rbLow ) );
          }
          diffuseColor.rgb = c;
        }`);
  };
  m.customProgramCacheKey = () => 'class-person';
  return m;
}
/** The robot: its three paints are on the vertices; the panels take the colour its owner chose. */
function robotMaterial(u: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.1 });
  m.name = 'robot#class';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('void main() {', SKIN_VERT('attribute vec3 aTop; attribute vec4 aPaint; varying vec3 vPaint;') + '\nvoid main() {')
      .replace('#include <beginnormal_vertex>', POSE_GLSL + NORMAL_GLSL)
      .replace('#include <begin_vertex>', PLACE_GLSL + ' vPaint = mix( aPaint.rgb, aTop, aPaint.a );');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 vPaint;\nvoid main() {').replace('#include <map_fragment>', 'diffuseColor.rgb = vPaint;');
  };
  m.customProgramCacheKey = () => 'class-robot';
  return m;
}
function depthMaterial(u: Record<string, THREE.IUniform>): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', BONES_GLSL + '\nvoid main() {').replace('#include <begin_vertex>', POSE_GLSL + PLACE_GLSL);
  };
  m.customProgramCacheKey = () => 'class-depth';
  return m;
}
/** What they wear: one material, how much each thing shines on its vertices. */
function wearMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  m.name = 'worn#class';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aRough; varying float vRough;\nvoid main() { vRough = aRough;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vRough;\nvoid main() {').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRough;');
  };
  m.customProgramCacheKey = () => 'class-worn';
  return m;
}

/** Fewer triangles over the same vertices; what the picture and the light say weighs in, not only the shape. */
function lighten(index: Uint32Array, geo: THREE.BufferGeometry, tris: number, paint: THREE.BufferAttribute | null, stray = STRAY): Uint32Array {
  if (index.length <= tris * 3) return index;
  const pos = geo.getAttribute('position').array as Float32Array, nor = geo.getAttribute('normal'), uv = geo.getAttribute('uv') as THREE.BufferAttribute | undefined, n = pos.length / 3, S = 7, extra = new Float32Array(n * S);
  for (let i = 0; i < n; i++) {
    extra[i * S] = nor.getX(i); extra[i * S + 1] = nor.getY(i); extra[i * S + 2] = nor.getZ(i);
    if (uv) { extra[i * S + 3] = uv.getX(i); extra[i * S + 4] = uv.getY(i); }
    if (paint) { extra[i * S + 5] = paint.getX(i); extra[i * S + 6] = paint.getW(i); }
  }
  return MeshoptSimplifier.simplifyWithAttributes(index, pos, 3, extra, S, [0.15, 0.15, 0.15, 0.6, 0.6, 1, 1], null, tris * 3, stray, ['Permissive', 'Prune'])[0];
}

const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _b = new THREE.Matrix4(), _turn = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
const half = THREE.DataUtils.fromHalfFloat;

/** How many are drawn with every triangle, and up to how far (world units). */
export interface ClassDetail { near: number; dist: number }

export class ClassCrowd {
  readonly group = new THREE.Group();
  readonly kids = new Set<Kid>();
  private readonly rigs = new Map<string, Promise<Rig | null>>();
  private readonly live: Rig[] = [];
  private readonly seen: Kid[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), 0.95);
  private readonly worn: THREE.BatchedMesh;
  private dead = false;
  constructor(private readonly max: number, readonly detail: ClassDetail) {
    this.group.name = 'class';
    // room for every outfit on every body
    this.worn = new THREE.BatchedMesh(max * 2, 14000, 42000, wearMaterial());
    this.worn.name = 'class worn'; this.worn.sortObjects = false; this.worn.castShadow = this.worn.receiveShadow = true; this.worn.frustumCulled = false; this.worn.visible = false;
    this.worn.customDepthMaterial = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    this.group.add(this.worn);
  }

  add(look: ClassLook): Kid {
    const kid = new Kid(look);
    this.kids.add(kid);
    const pick = look.kind === ROBOT ? { id: ROBOT } : bodyFor(look);
    void this.rig(pick.id).then((rig) => { if (rig && !this.dead && this.kids.has(kid)) this.wearBody(kid, rig); });
    return kid;
  }
  remove(kid: Kid): void {
    this.kids.delete(kid);
    for (const s of kid.slots) this.worn.deleteInstance(s);
    kid.slots.length = 0;
  }

  private rig(id: string): Promise<Rig | null> {
    let r = this.rigs.get(id);
    if (!r) {
      r = (id === ROBOT ? this.robotRig() : this.personRig(id)).then(async (rig) => {
        if (this.dead) { this.free(rig); return null; }
        const g = new THREE.Group(); // (their shaders first: they are not in the scene yet)
        for (const l of rig.levels) g.add(l.mesh);
        await warmPerson(g);
        if (this.dead) { this.free(rig); return null; }
        for (const l of [...rig.levels, rig.caster]) this.group.add(l.mesh);
        this.live.push(rig);
        return rig;
      }, (e) => { console.warn('[Da World] class body', id, e); this.rigs.delete(id); return null; });
      this.rigs.set(id, r);
    }
    return r;
  }

  private wearBody(kid: Kid, rig: Rig): void {
    kid.rig = rig;
    const L = kid.looks, d = kid.dyes;
    kid.shirt.set(L.shirt);
    kid.shirt.toArray(d, 0); _c.set(L.pants).toArray(d, 3); _c.set(L.hair).toArray(d, 6);
    _c.set(L.skin); d[9] = _c.r / rig.skinRef.r; d[10] = _c.g / rig.skinRef.g; d[11] = _c.b / rig.skinRef.b;
    kid.t = Math.random() * rig.clips.get('idle')!.duration;
    if (!rig.tpl || !L.outfit || L.outfit === 'none') return;
    kid.parts = this.outfit(rig, L.outfit);
    for (const p of kid.parts) { const id = this.worn.addInstance(p.geometry[0]); this.worn.setColorAt(id, L.outfit === 'cap' ? kid.shirt : _c.set('#ffffff')); kid.slots.push(id); }
  }

  /** The things of an outfit on this body, made once: a person puts them on, and they are kept in the bones' own frame. */
  private outfit(rig: Rig, name: string): Worn[] {
    let list = rig.wear.get(name);
    if (list) return list;
    rig.wear.set(name, (list = []));
    const p = new RbPerson(rig.tpl!, { outfit: name, shirt: '#ffffff', shadows: false });
    for (const w of p.worn) {
      const bone = rig.boneNames.indexOf(w.bone.name);
      if (bone < 0) continue;
      const src = w.mesh.geometry.clone(), M = w.mesh.material as THREE.MeshStandardMaterial;
      w.holder.updateMatrix(); src.applyMatrix4(_m.multiplyMatrices(rig.toBone[bone], w.holder.matrix));
      const g = mergeVertices(src, 1e-5), n = g.getAttribute('position').count, idx = Uint32Array.from(g.index!.array), extra = new Float32Array(n * 3), col = g.getAttribute('color');
      for (let i = 0; i < n; i++) { extra[i * 3] = col.getX(i); extra[i * 3 + 1] = col.getY(i); extra[i * 3 + 2] = col.getZ(i); }
      g.setAttribute('aRough', new THREE.BufferAttribute(new Float32Array(n).fill(M.roughness), 1));
      const ids = [0.006, 0.03].map((stray, i) => {
        g.setIndex(new THREE.BufferAttribute(MeshoptSimplifier.simplifyWithAttributes(idx, g.getAttribute('position').array as Float32Array, 3, extra, 3, i ? [0.6, 0.6, 0.6] : [1.5, 1.5, 1.5], null, 0, stray, ['Permissive'])[0], 1));
        const t = tight(g), id = this.worn.addGeometry(t); t.dispose(); return id;
      });
      list.push({ geometry: [ids[0], ids[1]], bone });
      src.dispose(); g.dispose();
    }
    p.dispose();
    return list;
  }

  /* ------------------------------------------------------------- bodies -- */

  private batch(base: THREE.BufferGeometry, index: Uint32Array, material: THREE.Material, dyes: string[]): Batch {
    const g = new THREE.BufferGeometry();
    for (const n of Object.keys(base.attributes)) g.setAttribute(n, base.getAttribute(n));
    g.setIndex(new THREE.BufferAttribute(base.getAttribute('position').count < 65536 ? new Uint16Array(index) : index, 1));
    const attr = (name: string, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const anim = attr('aAnim', 4), list = dyes.map((d) => attr(d, 3)), mesh = new THREE.InstancedMesh(g, material, this.max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.receiveShadow = true;
    return { mesh, anim, dyes: list, n: 0 };
  }
  private caster(base: THREE.BufferGeometry, index: Uint32Array, u: Record<string, THREE.IUniform>): Batch {
    const b = this.batch(base, index, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), []);
    b.mesh.name = 'class shadow'; b.mesh.castShadow = true; b.mesh.customDepthMaterial = depthMaterial(u);
    // only in the sun's map: outside its pass there is nobody in it
    b.mesh.onBeforeShadow = () => { b.mesh.count = b.n; };
    b.mesh.onAfterShadow = () => { b.mesh.count = 0; };
    return b;
  }

  private async personRig(id: string): Promise<Rig> {
    await MeshoptSimplifier.ready;
    const tpl = await acquirePerson(id, true), { tex, clips, mesh } = await bake(tpl, ['idle', 'walk']);
    const meshes: THREE.SkinnedMesh[] = [];
    tpl.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh); });
    const { geo, index } = mergeBody(meshes), solid = meshes[0].geometry.index!.count, src = meshes[0].material as THREE.MeshStandardMaterial;
    const body = lighten(index.slice(0, solid), geo, LIGHT_TRIS, null), hair = lighten(index.slice(solid), geo, LIGHT_HAIR, null);
    const light = new Uint32Array(body.length + hair.length); light.set(body); light.set(hair, body.length);
    const sk = mesh.skeleton, neck = sk.bones.findIndex((b) => /_Neck$/.test(b.name)), head = sk.bones.findIndex((b) => /_Head$/.test(b.name)), unbind = new THREE.Matrix4().copy(mesh.bindMatrix).invert();
    const neckAt = new THREE.Vector3().setFromMatrixPosition(_m.copy(sk.boneInverses[neck]).invert()).applyMatrix4(unbind), info = personInfo(id), ref = SKIN_REF[info?.skin ?? 1] ?? SKIN_REF[1];
    const u = {
      uBones: { value: tex }, uBonesSize: { value: new THREE.Vector4(1 / tex.image.width, 1 / tex.image.height, neck, head) }, uNeck: { value: neckAt },
      rbPlane: { value: waistPlane(mesh) }, rbMask: { value: clothesMask(src) }, rbLow: { value: scalpLow(src) }, rbRef: { value: new THREE.Vector2(lum(ref), Math.max(0.012, lum(new THREE.Color(info?.hair ?? '#2a1c17')))) },
    };
    const m = personMaterial(src, u, 0.42), dyes = ['aTop', 'aBottom', 'aHair', 'aSkin'];
    return {
      id, tpl, clips: clips as Map<Clip, Baked>, tex, bones: tex.image.data as unknown as Uint16Array, width: tex.image.width, neck, head, neckAt,
      levels: [this.batch(geo, index, m, dyes), this.batch(geo, light, m, dyes)], caster: this.caster(geo, body, u), materials: [m], unit: 1.2 / 1.77, wear: new Map(),
      boneNames: sk.bones.map((b) => b.name), toBone: sk.boneInverses.map((inv) => new THREE.Matrix4().multiplyMatrices(inv, mesh.bindMatrix).invert()), skinRef: ref,
    };
  }

  /** The robot's pieces hang from its bones; each piece becomes a bone of its own and they are one mesh. */
  private async robotRig(): Promise<Rig> {
    await MeshoptSimplifier.ready;
    const PANEL = 0x010203, model = await CharacterModel.load('#010203'), root = model.object, nodes: { node: THREE.Object3D; inverse: THREE.Matrix4 }[] = [];
    root.updateMatrixWorld(true);
    const P: number[] = [], N: number[] = [], C: number[] = [], SI: number[] = [], SW: number[] = [], idx: number[] = [];
    const bone = (node: THREE.Object3D, inverse: THREE.Matrix4): number => { let i = nodes.findIndex((x) => x.node === node && x.inverse.equals(inverse)); if (i < 0) i = nodes.push({ node, inverse: inverse.clone() }) - 1; return i; };
    root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), v0 = P.length / 3, col = (mesh.material as THREE.MeshStandardMaterial).color, panel = col.getHex() === PANEL;
      const own = mesh.isSkinnedMesh ? -1 : bone(mesh, _m.identity()), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col.r, col.g, col.b, panel ? 1 : 0);
        if (own >= 0) { SI.push(own, 0, 0, 0); SW.push(1, 0, 0, 0); continue; }
        let sum = 0; const w = [0, 1, 2, 3].map((k) => { const x = sw.getComponent(i, k); sum += x; return x; });
        for (let k = 0; k < 4; k++) { SI.push(w[k] > 0 ? bone(mesh.skeleton.bones[si.getComponent(i, k)], _n.multiplyMatrices(mesh.skeleton.boneInverses[si.getComponent(i, k)], mesh.bindMatrix)) : 0); SW.push(w[k] / (sum || 1)); }
      }
      for (let i = 0; i < (g.index?.count ?? p.count); i++) idx.push(v0 + (g.index ? g.index.getX(i) : i));
    });
    const geo = new THREE.BufferGeometry(), paint = new THREE.BufferAttribute(new Float32Array(C), 4);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); geo.setAttribute('aPaint', paint);
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(SI), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(SW), 4));
    // each piece is modelled in its own frame and its own scale: measure them as they stand
    const index = new Uint32Array(idx), stand = geo.clone(), sp = stand.getAttribute('position'), one = nodes.map((x) => new THREE.Matrix4().multiplyMatrices(x.node.matrixWorld, x.inverse));
    for (let i = 0; i < sp.count; i++) { _p.set(0, 0, 0); for (let k = 0; k < 4; k++) if (SW[i * 4 + k] > 0) _p.addScaledVector(_s.fromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute, i).applyMatrix4(one[SI[i * 4 + k]]), SW[i * 4 + k]); sp.setXYZ(i, _p.x, _p.y, _p.z); }
    const light = lighten(index, stand, 760, paint, STRAY_ROBOT);
    const clips = new Map<Clip, Baked>(), plan = ([['idle', 'Idle', 8], ['walk', 'Walking', 20], ['run', 'Running', 20]] as const).map(([name, clip, fps]) => { const d = model.clipLength(clip); return { name, clip, d, frames: Math.max(4, Math.round(d * fps)) }; });
    let rows = 0;
    for (const p of plan) { clips.set(p.name, { row: rows + 1, frames: p.frames, duration: p.d, loop: true, speed: 0 }); rows += p.frames + 2; }
    const width = nodes.length * 3, data = new Uint16Array(width * rows * 4), to = THREE.DataUtils.toHalfFloat;
    for (const p of plan) {
      const row = clips.get(p.name)!.row;
      for (let f = -1; f <= p.frames; f++) {
        model.pose(p.clip, (((f + p.frames) % p.frames) / p.frames) * p.d); root.updateMatrixWorld(true);
        nodes.forEach((x, b) => { const e = _m.multiplyMatrices(x.node.matrixWorld, x.inverse).elements, o = ((row + f) * width + b * 3) * 4; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = to(e[c * 4 + r]); });
      }
      await new Promise((r) => setTimeout(r, 0));
    }
    model.dispose();
    const tex = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const u = { uBones: { value: tex }, uBonesSize: { value: new THREE.Vector4(1 / width, 1 / rows, -9, -9) }, uNeck: { value: new THREE.Vector3() } }, m = robotMaterial(u);
    return {
      id: ROBOT, tpl: null, clips, tex, bones: data, width, neck: -1, head: -1, neckAt: new THREE.Vector3(), levels: [this.batch(geo, index, m, ['aTop']), this.batch(geo, light, m, ['aTop'])], caster: this.caster(geo, light, u),
      materials: [m], unit: 1, wear: new Map(), boneNames: [], toBone: [], skinRef: new THREE.Color(1, 1, 1),
    };
  }

  /* -------------------------------------------------------------- frame -- */

  private rowOf(rig: Rig, clip: Clip, t: number): number {
    const c = rig.clips.get(clip) ?? rig.clips.get('idle')!, f = (t / c.duration) * c.frames;
    return c.row + f - Math.floor(f / c.frames) * c.frames;
  }
  /** A bone at a row of the texture, as the shader reads it (halfway between two frames). Adds it to `out`, weighed. */
  private addBone(rig: Rig, bone: number, row: number, k: number, out: number[]): void {
    const a = Math.floor(row), w = row - a, i = (a * rig.width + bone * 3) * 4, j = i + rig.width * 4, d = rig.bones;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] += (half(d[i + r * 4 + c]) * (1 - w) + half(d[j + r * 4 + c]) * w) * k;
  }

  /** After everybody has been moved. `shadows`: the sun draws them. */
  draw(dt: number, camera: THREE.Camera, shadows: boolean): void {
    this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const e = camera.matrixWorld.elements, seen = this.seen; let ns = 0;
    for (const r of this.live) { r.levels[0].n = r.levels[1].n = r.caster.n = 0; }
    for (const k of this.kids) {
      if (!k.rig) continue;
      k.advance(dt);
      k.d = (k.x - e[12]) ** 2 + (k.y + 0.6 - e[13]) ** 2 + (k.z - e[14]) ** 2;
      this.ball.center.set(k.x, k.y + 0.6, k.z);
      k.seen = !k.hidden && this.frustum.intersectsSphere(this.ball);
      if (k.hidden || k.slots.length) for (const s of k.slots) this.worn.setVisibleAt(s, !k.hidden);
      if (!k.hidden) seen[ns++] = k;
    }
    seen.length = ns;
    // nearest first (the order hardly changes from one frame to the next)
    for (let a = 1; a < ns; a++) { const v = seen[a]; let b = a - 1; while (b >= 0 && seen[b].d > v.d) { seen[b + 1] = seen[b]; b--; } seen[b + 1] = v; }
    let rank = 0, dressed = false;
    for (let i = 0; i < ns; i++) {
      const k = seen[i], rig = k.rig!, now = this.rowOf(rig, k.clip, k.t), was = this.rowOf(rig, k.prev, k.prevT);
      _m.compose(_p.set(k.x, k.y, k.z), _q.setFromAxisAngle(Y, k.yaw), _s.setScalar(rig.unit));
      if (shadows && k.d < 44 * 44) this.put(rig.caster, k, now, was);
      if (k.seen) {
        // whoever has all their triangles keeps them a little further out than where they got them
        const slack = k.level === 0 ? 1.12 : 1, D = this.detail;
        k.level = rank < D.near && k.d < (D.dist * slack) ** 2 ? 0 : 1; rank++;
        this.put(rig.levels[k.level], k, now, was);
        if (k.worn !== k.level) { k.worn = k.level; for (let j = 0; j < k.slots.length; j++) this.worn.setGeometryIdAt(k.slots[j], k.parts[j].geometry[k.level]); }
      }
      for (let j = 0; j < k.slots.length; j++) { this.hang(rig, k, k.parts[j].bone, now, was); this.worn.setMatrixAt(k.slots[j], _n.multiplyMatrices(_m, _b)); dressed = true; }
    }
    this.worn.visible = dressed;
    for (const r of this.live) {
      for (const l of r.levels) { l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) flush(l); }
      const c = r.caster; c.mesh.visible = shadows && c.n > 0; if (c.n) flush(c);
    }
  }
  private put(b: Batch, k: Kid, now: number, was: number): void {
    const i = b.n++;
    b.mesh.setMatrixAt(i, _m);
    b.anim.setXYZW(i, now, was, k.fade, k.look);
    for (let d = 0; d < b.dyes.length; d++) b.dyes[d].setXYZ(i, k.dyes[d * 3], k.dyes[d * 3 + 1], k.dyes[d * 3 + 2]);
  }
  /** Where a bone is (into _b), the turn of the head included: what the shader does to a vertex, for a hat. */
  private hang(rig: Rig, k: Kid, bone: number, now: number, was: number): void {
    const o = _b.elements as unknown as number[]; o.fill(0); o[15] = 1;
    this.addBone(rig, bone, now, 1 - k.fade, o); if (k.fade > 0) this.addBone(rig, bone, was, k.fade, o);
    if (bone !== rig.head || Math.abs(k.look) < 0.01) return;
    _p.copy(rig.neckAt).applyMatrix4(_b);
    _turn.makeRotationY(k.look); _turn.setPosition(_p.x - (_turn.elements[0] * _p.x + _turn.elements[8] * _p.z), 0, _p.z - (_turn.elements[2] * _p.x + _turn.elements[10] * _p.z));
    _b.premultiply(_turn);
  }

  private free(r: Rig): void {
    for (const l of [...r.levels, r.caster]) { l.mesh.removeFromParent(); l.mesh.geometry.dispose(); (l.mesh.material as THREE.Material).dispose(); l.mesh.customDepthMaterial?.dispose(); l.mesh.dispose(); }
    for (const m of r.materials) m.dispose();
    r.tex.dispose();
    if (r.tpl) releasePerson(r.id, true);
  }
  dispose(): void {
    this.dead = true; this.kids.clear();
    for (const r of this.live) this.free(r);
    this.live.length = 0; this.rigs.clear();
    this.worn.geometry.dispose(); (this.worn.material as THREE.Material).dispose(); this.worn.customDepthMaterial?.dispose(); this.worn.dispose(); this.group.removeFromParent();
  }
}

const lum = (c: THREE.Color): number => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
function flush(b: Batch): void { for (const a of [b.mesh.instanceMatrix, b.anim, ...b.dyes]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.n * a.itemSize); a.needsUpdate = true; } }
/** Only the vertices its index uses. */
function tight(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const idx = g.index!, map = new Map<number, number>(), order: number[] = [], ix = new Uint32Array(idx.count);
  for (let i = 0; i < idx.count; i++) { const v = idx.getX(i); let n = map.get(v); if (n === undefined) { n = order.length; map.set(v, n); order.push(v); } ix[i] = n; }
  const out = new THREE.BufferGeometry(); out.setIndex(new THREE.BufferAttribute(ix, 1));
  for (const name of Object.keys(g.attributes)) { const a = g.getAttribute(name), arr = new Float32Array(order.length * a.itemSize); order.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(v, k); }); out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize)); }
  return out;
}
