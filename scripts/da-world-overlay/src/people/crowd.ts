/**
 * A crowd of Rocketbox people, instanced (ECYR, Dec 2026).
 *
 * One draw call per character and level of detail for the whole crowd. The animation is baked
 * once, at load: every clip is played on the character's skeleton and its bone matrices are
 * written into one float texture (a vertex animation texture of bones: three texels per bone
 * across, one row per frame, linear filtering between the rows is the interpolation). The
 * vertex shader then skins every instance from two rows of that texture (the clip playing and
 * the one fading out) and turns the head on its neck.
 *
 * Per character: the light mesh (opaque part and hair cards merged into one alpha-tested
 * draw) and a far mesh of some three hundred triangles made from it with meshoptimizer.
 * One more draw call puts a soft contact shadow under everybody.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { acquirePerson, clothesMask, personInfo, releasePerson, type Template } from './rocketbox';
import { waistPlane } from './rbmaterial';
import { reach, turn } from './pose';

export type CrowdClip = 'idle' | 'walk' | 'run' | 'phone' | 'wave' | 'talk' | 'leap';
export interface Baked { row: number; frames: number; duration: number; loop: boolean; speed: number }

/** Frames a second in the texture (linear filtering fills in the rest). */
const FPS: Record<CrowdClip, number> = { idle: 5, walk: 20, run: 20, phone: 5, wave: 12, talk: 8, leap: 24 };
/** Seconds of the long clips that are kept. */
const KEEP: Partial<Record<CrowdClip, number>> = { idle: 4, phone: 4, talk: 5, wave: 2.8 };
/** The dodge, in seconds (pedestrians.ts moves the body along the same curve). */
export const LEAP_T = 0.85;

/** One person, as the renderer needs them. */
export interface CrowdItem {
  /** Index of the character among the ones loaded. */
  who: number;
  x: number; y: number; z: number; yaw: number;
  /** The pavement under them (their shadow stays there while they leap). */
  ground: number;
  scale: number; build: number;
  clip: CrowdClip; t: number;
  /** The clip fading out, and how much of it is left (0..1). */
  prev: CrowdClip; prevT: number; fade: number;
  look: number;
  /** Dye for the top and the trousers (index into the palettes; -1 keeps the original). */
  top: number; bottom: number;
}

interface Body {
  id: string; tpl: Template;
  clips: Map<CrowdClip, Baked>;
  near: THREE.InstancedMesh; far: THREE.InstancedMesh;
  anim: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  dyeT: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  dyeB: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
  tex: THREE.DataTexture;
  mat: THREE.Material;
  n: [number, number];
  height: number;
}

const TOPS = ['#e2516a', '#3fa7d6', '#f2c14e', '#7bc96f', '#8f5be8', '#f08a3c', '#f1eee4', '#33405e', '#2f7d6d', '#b9b2a6'].map((c) => new THREE.Color(c));
const BOTTOMS = ['#2d3a5a', '#3b3b40', '#6b5a44', '#4a5d7a', '#8a8577', '#20262f'].map((c) => new THREE.Color(c));
export const TOP_COLOURS = TOPS.length, BOTTOM_COLOURS = BOTTOMS.length;

/** Skinning from the texture of bones (also for the class: people/classcrowd.ts). */
export const BONES_GLSL = /* glsl */ `
  attribute vec4 skinIndex; attribute vec4 skinWeight;
  attribute vec4 aAnim;   // row now, row fading out, how much of it, head turn
  uniform sampler2D uBones; uniform vec4 uBonesSize; // 1/width, 1/height, neck bone, head bone
  uniform vec3 uNeck;
  mat4 rbBone( float b, float row ) {
    float x = b * 3.0; float y = ( row + 0.5 ) * uBonesSize.y;
    vec4 a = texture2D( uBones, vec2( ( x + 0.5 ) * uBonesSize.x, y ) );
    vec4 c = texture2D( uBones, vec2( ( x + 1.5 ) * uBonesSize.x, y ) );
    vec4 d = texture2D( uBones, vec2( ( x + 2.5 ) * uBonesSize.x, y ) );
    return mat4( a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0 );
  }
  mat4 rbSkin( float row ) {
    mat4 m = skinWeight.x * rbBone( skinIndex.x, row );
    if ( skinWeight.y > 0.0 ) m += skinWeight.y * rbBone( skinIndex.y, row );
    #ifndef RB_FAR
      if ( skinWeight.z > 0.0 ) m += skinWeight.z * rbBone( skinIndex.z, row );
      if ( skinWeight.w > 0.0 ) m += skinWeight.w * rbBone( skinIndex.w, row );
    #endif
    return m;
  }
`;
/** The pose of this vertex: `rbM`, and how much it turns with the head (`rbHead`, `rbY`). */
export const POSE_GLSL = /* glsl */ `
        mat4 rbM = rbSkin( aAnim.x );
        if ( aAnim.z > 0.004 ) rbM = rbM * ( 1.0 - aAnim.z ) + rbSkin( aAnim.y ) * aAnim.z;
        float rbHead = ( abs( skinIndex.x - uBonesSize.w ) < 0.5 ? skinWeight.x : 0.0 ) + ( abs( skinIndex.y - uBonesSize.w ) < 0.5 ? skinWeight.y : 0.0 )
          + 0.5 * ( ( abs( skinIndex.x - uBonesSize.z ) < 0.5 ? skinWeight.x : 0.0 ) + ( abs( skinIndex.y - uBonesSize.z ) < 0.5 ? skinWeight.y : 0.0 ) );
        float rbA = aAnim.w * min( 1.0, rbHead ); float rbS = sin( rbA ), rbC = cos( rbA );
        mat3 rbY = mat3( rbC, 0.0, -rbS, 0.0, 1.0, 0.0, rbS, 0.0, rbC );`;
export const NORMAL_GLSL = /* glsl */ `
        vec3 objectNormal = rbY * ( mat3( rbM ) * normal );
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`;
export const PLACE_GLSL = /* glsl */ `
        vec3 transformed = ( rbM * vec4( position, 1.0 ) ).xyz;
        if ( rbHead > 0.0 && abs( aAnim.w ) > 0.01 ) { vec3 rbP = ( rbM * vec4( uNeck, 1.0 ) ).xyz; transformed = rbP + rbY * ( transformed - rbP ); }`;
const VERT_PARS = BONES_GLSL + /* glsl */ `
  attribute vec4 aTop; attribute vec4 aBottom; uniform vec4 rbPlane;
  varying float vRbUp; varying vec4 vTop; varying vec4 vBottom;
`;

function material(tpl: Template, src: THREE.MeshStandardMaterial, tex: THREE.DataTexture, plane: THREE.Vector4, neck: number, head: number, neckAt: THREE.Vector3, far: boolean): THREE.MeshStandardMaterial {
  const mask = clothesMask(src);
  const m = new THREE.MeshStandardMaterial({
    map: src.map, normalMap: far ? null : src.normalMap, roughness: 0.82, metalness: 0, alphaTest: 0.42,
    side: THREE.DoubleSide, envMapIntensity: 0.7,
  });
  m.name = `${tpl.id}#crowd`;
  const u = {
    uBones: { value: tex }, uBonesSize: { value: new THREE.Vector4(1 / tex.image.width, 1 / tex.image.height, neck, head) },
    rbPlane: { value: plane }, uNeck: { value: neckAt }, rbMask: { value: mask },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (far) s.defines = { ...(s.defines ?? {}), RB_FAR: '' };
    s.vertexShader = s.vertexShader
      .replace('void main() {', VERT_PARS + '\nvoid main() {')
      .replace('#include <beginnormal_vertex>', POSE_GLSL + NORMAL_GLSL)
      .replace('#include <begin_vertex>', PLACE_GLSL + ' vRbUp = dot( position, rbPlane.xyz ) - rbPlane.w; vTop = aTop; vBottom = aBottom;');
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'uniform sampler2D rbMask; varying float vRbUp; varying vec4 vTop; varying vec4 vBottom;\nvoid main() {')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          if ( vMapUv.x < 0.5 && vMapUv.y <= 0.5 ) {
            float cloth = texture2D( rbMask, vMapUv ).r;
            float l = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
            float shade = clamp( 0.3 + 1.7 * sqrt( l ), 0.32, 1.25 );
            vec4 dye = mix( vBottom, vTop, smoothstep( -0.012, 0.012, vRbUp ) );
            diffuseColor.rgb = mix( diffuseColor.rgb, dye.rgb * shade, cloth * dye.a );
          }
        }`);
  };
  m.customProgramCacheKey = () => 'rb-crowd' + (far ? '-far' : '');
  return m;
}

/** Float copy of a (quantised, maybe normalised) attribute. */
function floats(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, size: number): Float32Array {
  const out = new Float32Array(a.count * size);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
  return out;
}

/** Everything of the light model in one geometry (metres in the bind pose), and its index. */
export function mergeBody(meshes: THREE.SkinnedMesh[]): { geo: THREE.BufferGeometry; index: Uint32Array; pos: Float32Array } {
  let nv = 0, ni = 0;
  for (const m of meshes) { nv += m.geometry.getAttribute('position').count; ni += m.geometry.index!.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), idx = new Uint32Array(ni);
  let v0 = 0, i0 = 0;
  for (const m of meshes) {
    const g = m.geometry, n = g.getAttribute('position').count;
    pos.set(floats(g.getAttribute('position'), 3), v0 * 3);
    const no = floats(g.getAttribute('normal'), 3), u = floats(g.getAttribute('uv'), 2), s = floats(g.getAttribute('skinIndex'), 4), w = floats(g.getAttribute('skinWeight'), 4);
    uv.set(u, v0 * 2);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) nor[(v0 + i) * 4 + k] = Math.round(no[i * 3 + k] * 127);
      // heaviest bone first, so the far version can stop at two
      const order = [0, 1, 2, 3].sort((a, b) => w[i * 4 + b] - w[i * 4 + a]);
      for (let k = 0; k < 4; k++) { si[(v0 + i) * 4 + k] = s[i * 4 + order[k]]; sw[(v0 + i) * 4 + k] = Math.round(w[i * 4 + order[k]] * 255); }
    }
    for (let i = 0; i < g.index!.count; i++) idx[i0 + i] = g.index!.getX(i) + v0;
    v0 += n; i0 += g.index!.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true));
  return { geo, index: idx, pos };
}

const nap = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Play every clip on the skeleton and write its bones: rows = frames, three texels per bone. */
export async function bake(tpl: Template, only: readonly CrowdClip[] = Object.keys(FPS) as CrowdClip[]): Promise<{ tex: THREE.DataTexture; clips: Map<CrowdClip, Baked>; mesh: THREE.SkinnedMesh }> {
  const root = new THREE.Group();
  const body = cloneSkinned(tpl.scene);
  root.add(body);
  let mesh: THREE.SkinnedMesh | null = null;
  const bones = new Map<string, THREE.Object3D>();
  body.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh && !mesh) mesh = o as THREE.SkinnedMesh; if ((o as THREE.Bone).isBone) bones.set(o.name.replace(/^Bip01_?/, ''), o); });
  const sm = mesh! as THREE.SkinnedMesh;
  const nb = sm.skeleton.bones.length;
  const clips = new Map<CrowdClip, Baked>();
  const plan: { name: CrowdClip; frames: number; duration: number; loop: boolean; src: string }[] = [];
  let rows = 0;
  for (const name of only) {
    const src = name === 'leap' ? 'run' : name;
    const clip = tpl.clips.get(src);
    if (!clip) continue;
    const loop = name !== 'wave' && name !== 'leap';
    const duration = name === 'leap' ? LEAP_T : Math.min(clip.duration, KEEP[name] ?? clip.duration);
    const frames = Math.max(4, Math.round(duration * FPS[name]));
    // two spare rows round each clip, so the filter never reads its neighbour's
    clips.set(name, { row: rows + 1, frames, duration, loop, speed: (tpl.meta.get(src)?.speed ?? 0) * tpl.ratio });
    plan.push({ name, frames, duration, loop, src });
    rows += frames + 2;
  }
  const width = nb * 3;
  const data = new Uint16Array(width * rows * 4);
  const half = THREE.DataUtils.toHalfFloat;
  const mixer = new THREE.AnimationMixer(body);
  const m = new THREE.Matrix4(), rootInv = new THREE.Matrix4(), bind = sm.bindMatrix;
  const write = (row: number): void => {
    root.updateMatrixWorld(true);
    rootInv.copy(root.matrixWorld).invert();
    for (let b = 0; b < nb; b++) {
      m.multiplyMatrices(rootInv, sm.skeleton.bones[b].matrixWorld).multiply(sm.skeleton.boneInverses[b]).multiply(bind);
      const e = m.elements, o = (row * width + b * 3) * 4;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[o + r * 4 + c] = half(e[c * 4 + r]);
    }
  };
  const copyRow = (from: number, to: number): void => { data.copyWithin(to * width * 4, from * width * 4, (from + 1) * width * 4); };
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), t1 = new THREE.Vector3(), pole = new THREE.Vector3(), chest = new THREE.Vector3(), hip = new THREE.Vector3();
  for (const p of plan) {
    const B = clips.get(p.name)!;
    mixer.stopAllAction();
    const a = mixer.clipAction(tpl.clips.get(p.src)!);
    a.reset().play();
    for (let f = 0; f < p.frames; f++) {
      if (p.name === 'leap') {
        // the leap: a stride frozen in the air, knees tucked, arms thrown up, over an arc
        const k = f / (p.frames - 1), tuck = Math.sin(Math.PI * Math.min(1, k * 1.35)), arms = Math.sin(Math.PI * Math.min(1, 0.12 + k));
        mixer.setTime((0.12 + k * 0.25) % tpl.clips.get('run')!.duration);
        root.updateMatrixWorld(true);
        turn(bones.get('Spine'), X, -0.1 - 0.3 * tuck);
        turn(bones.get('Head'), X, 0.12 * tuck);
        bones.get('Spine2')!.getWorldPosition(chest);
        bones.get('Pelvis')!.getWorldPosition(hip);
        for (const s of ['L', 'R']) {
          const sx = s === 'L' ? 1 : -1;
          const hand = bones.get(`${s}_Hand`)!, foot = bones.get(`${s}_Foot`)!;
          hand.getWorldPosition(t1).lerp(chest.clone().add(new THREE.Vector3(sx * (0.42 + 0.05 * Math.sin(k * 19 + sx)), 0.5, 0.06)), arms);
          reach(bones.get(`${s}_UpperArm`)!, bones.get(`${s}_Forearm`)!, hand, t1.clone(), pole.set(sx, -0.2, -0.3));
          foot.getWorldPosition(t1).lerp(hip.clone().add(new THREE.Vector3(sx * 0.13, s === 'L' ? -0.5 : -0.62, s === 'L' ? 0.24 : -0.2)), tuck);
          reach(bones.get(`${s}_Thigh`)!, bones.get(`${s}_Calf`)!, foot, t1.clone(), pole.set(sx * 0.25, 0.3, 1));
        }
        void Z;
      } else if (p.loop && f / p.frames > 0.86 && p.duration < tpl.clips.get(p.src)!.duration - 0.05) {
        // a long clip cut short: bring its end back to its beginning
        const u = (f / p.frames - 0.86) / 0.14;
        mixer.setTime((f / p.frames) * p.duration);
        const now = sm.skeleton.bones.map((b) => b.quaternion.clone());
        mixer.setTime((f / p.frames) * p.duration - p.duration < 0 ? 0.001 : 0);
        sm.skeleton.bones.forEach((b, i) => { b.quaternion.copy(now[i].slerp(b.quaternion, u)); });
      } else mixer.setTime((f / p.frames) * p.duration);
      write(B.row + f);
    }
    // the spare rows: a loop runs into its first frame, a one-off holds its last
    if (p.loop) { copyRow(B.row, B.row + p.frames); copyRow(B.row + p.frames - 1, B.row - 1); }
    else { copyRow(B.row + p.frames - 1, B.row + p.frames); copyRow(B.row, B.row - 1); }
    await nap();
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(body);
  const tex = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { tex, clips, mesh: sm };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

export interface CrowdLimits {
  /** Most people drawn with the light mesh (the closest); the rest get the far one. */
  near: number;
  nearDist: number;
  /** Nobody is drawn beyond this. */
  farDist: number;
  layer: number;
}

export class Crowd {
  readonly group = new THREE.Group();
  readonly bodies: Body[] = [];
  private blob: THREE.InstancedMesh | null = null;
  private disposed = false;
  private readonly frustum = new THREE.Frustum();
  private readonly sphere = new THREE.Sphere(new THREE.Vector3(), 1.3);
  private readonly vis: { i: number; d: number }[] = [];

  constructor(private readonly max: number, readonly limits: CrowdLimits) {
    this.group.name = 'rocketbox-crowd';
  }

  /** Load, bake and add the characters one by one (the crowd fills up as they arrive). */
  async load(ids: readonly string[], onBody?: () => void): Promise<void> {
    await MeshoptSimplifier.ready;
    for (const id of ids) {
      const tpl = await acquirePerson(id, true);
      if (this.disposed) { releasePerson(id, true); return; }
      const b = await this.build(id, tpl);
      if (this.disposed) { this.free(b); return; }
      if (!this.blob) this.makeBlob(); // (before the first is announced: their shaders are built together)
      this.bodies.push(b);
      onBody?.();
    }
  }

  private async build(id: string, tpl: Template): Promise<Body> {
    const { tex, clips, mesh } = await bake(tpl);
    const meshes: THREE.SkinnedMesh[] = [];
    tpl.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) meshes.push(m); });
    const { geo, index, pos } = mergeBody(meshes);
    geo.setIndex(new THREE.BufferAttribute(pos.length / 3 < 65536 ? new Uint16Array(index) : index, 1));
    // the far mesh: same vertices, a sixth of the triangles; the hair cards stay with a small share
    const nOpaque = meshes[0].geometry.index!.count;
    const cut = (part: Uint32Array, tris: number): Uint32Array => (part.length <= tris * 3 ? part : MeshoptSimplifier.simplifySloppy
      ? (() => { const [r] = MeshoptSimplifier.simplify(part, pos, 3, tris * 3, 0.5, []); return r.length <= tris * 3 * 1.5 ? r : MeshoptSimplifier.simplifySloppy(part, pos, 3, null, tris * 3, 1)[0]; })()
      : MeshoptSimplifier.simplify(part, pos, 3, tris * 3, 0.5, [])[0]);
    const farIdx = [...cut(index.slice(0, nOpaque), 300), ...cut(index.slice(nOpaque), 50)];
    // its own small vertex buffers: only the vertices it uses
    const remap = new Map<number, number>(), order: number[] = [];
    const fi = new Uint16Array(farIdx.length);
    farIdx.forEach((v, i) => { let n = remap.get(v); if (n === undefined) { n = order.length; remap.set(v, n); order.push(v); } fi[i] = n; });
    const farGeo = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) {
      const a = geo.getAttribute(name) as THREE.BufferAttribute;
      const arr = new (a.array.constructor as new (n: number) => THREE.TypedArray)(order.length * a.itemSize);
      order.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.array[v * a.itemSize + k]; });
      farGeo.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
    }
    farGeo.setIndex(new THREE.BufferAttribute(fi, 1));

    const src = meshes[0].material as THREE.MeshStandardMaterial;
    const sk = mesh.skeleton, neck = sk.bones.findIndex((b) => /_Neck$/.test(b.name)), head = sk.bones.findIndex((b) => /_Head$/.test(b.name));
    // the neck joint in the mesh's own space: its bind position
    const neckAt = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[neck]).invert()).applyMatrix4(new THREE.Matrix4().copy(mesh.bindMatrix).invert());
    const plane = waistPlane(mesh);
    const mats = [material(tpl, src, tex, plane, neck, head, neckAt, false), material(tpl, src, tex, plane, neck, head, neckAt, true)];
    const attr = (g: THREE.BufferGeometry, name: string): THREE.InstancedBufferAttribute => { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const make = (g: THREE.BufferGeometry, m: THREE.Material): THREE.InstancedMesh => {
      const im = new THREE.InstancedMesh(g, m, this.max);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.count = 0; im.visible = false;
      im.layers.set(this.limits.layer);
      this.group.add(im);
      return im;
    };
    const geos = [geo, farGeo];
    const body: Body = {
      id, tpl, clips, tex, mat: mats[0],
      near: make(geo, mats[0]), far: make(farGeo, mats[1]),
      anim: [attr(geo, 'aAnim'), attr(farGeo, 'aAnim')], dyeT: [attr(geo, 'aTop'), attr(farGeo, 'aTop')], dyeB: [attr(geo, 'aBottom'), attr(farGeo, 'aBottom')],
      n: [0, 0], height: tpl.gender === 'm' ? 1.82 : 1.74,
    };
    void geos; void personInfo;
    return body;
  }

  private makeBlob(): void {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vB;\nvoid main() { vB = position.xz * 2.0;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vB;\nvoid main() {').replace('#include <map_fragment>', 'diffuseColor.a *= smoothstep( 1.0, 0.15, length( vB ) );');
    };
    const im = new THREE.InstancedMesh(g, m, this.max);
    im.frustumCulled = false; im.renderOrder = 1; im.count = 0; im.visible = false;
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.layers.set(this.limits.layer);
    this.group.add(im);
    this.blob = im;
  }

  clip(who: number, name: CrowdClip): Baked | undefined { return this.bodies[who]?.clips.get(name); }

  private rowOf(b: Body, clip: CrowdClip, t: number): number {
    const c = b.clips.get(clip) ?? b.clips.get('idle')!;
    let f = (t / c.duration) * c.frames;
    f = c.loop ? f - Math.floor(f / c.frames) * c.frames : Math.min(c.frames - 1, Math.max(0, f));
    return c.row + f;
  }

  /** Fill the instance buffers with whoever is in front of the camera. `y` is the ground under them. */
  draw(items: readonly CrowdItem[], count: number, camera: THREE.Camera, unit: number): void {
    const nb = this.bodies.length;
    for (const b of this.bodies) b.n[0] = b.n[1] = 0;
    if (!nb) return;
    this.frustum.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = camera.matrixWorld.elements[12], cy = camera.matrixWorld.elements[13], cz = camera.matrixWorld.elements[14];
    const L = this.limits, far2 = L.farDist * L.farDist, vis = this.vis;
    let nv = 0;
    for (let i = 0; i < count; i++) {
      const k = items[i];
      if (k.who < 0) continue;
      const dx = k.x - cx, dy = k.y - cy, dz = k.z - cz, d = dx * dx + dy * dy + dz * dz;
      if (d > far2) continue;
      this.sphere.center.set(k.x, k.y + 0.9 * unit, k.z);
      if (!this.frustum.intersectsSphere(this.sphere)) continue;
      const v = vis[nv] ?? (vis[nv] = { i: 0, d: 0 });
      v.i = i; v.d = d; nv++;
    }
    // the closest get the light mesh (an insertion sort: the order hardly changes from frame to frame)
    for (let a = 1; a < nv; a++) { const v = vis[a]; let b = a - 1; while (b >= 0 && vis[b].d > v.d) { vis[b + 1] = vis[b]; b--; } vis[b + 1] = v; }
    let blobs = 0;
    const near2 = L.nearDist * L.nearDist;
    for (let j = 0; j < nv; j++) {
      const k = items[vis[j].i], b = this.bodies[k.who % nb];
      const lod = j < L.near && vis[j].d < near2 ? 0 : 1;
      const mesh = lod ? b.far : b.near, n = b.n[lod]++;
      const s = unit * k.scale;
      _q.setFromAxisAngle(Y, k.yaw);
      _m.compose(_p.set(k.x, k.y, k.z), _q, _s.set(s * k.build, s, s * k.build));
      mesh.setMatrixAt(n, _m);
      b.anim[lod].setXYZW(n, this.rowOf(b, k.clip, k.t), this.rowOf(b, k.prev, k.prevT), k.fade, k.look);
      const T = k.top >= 0 ? TOPS[k.top % TOPS.length] : null, P = k.bottom >= 0 ? BOTTOMS[k.bottom % BOTTOMS.length] : null;
      if (T) b.dyeT[lod].setXYZW(n, T.r, T.g, T.b, 1); else b.dyeT[lod].setXYZW(n, 0, 0, 0, 0);
      if (P) b.dyeB[lod].setXYZW(n, P.r, P.g, P.b, 1); else b.dyeB[lod].setXYZW(n, 0, 0, 0, 0);
      if (this.blob && vis[j].d < 38 * 38) {
        const r = 0.62 * s;
        _m.compose(_p.set(k.x, k.ground + 0.02, k.z), _q, _s.set(r, 1, r));
        this.blob.setMatrixAt(blobs++, _m);
      }
    }
    for (const b of this.bodies) {
      for (const lod of [0, 1] as const) {
        const mesh = lod ? b.far : b.near, n = b.n[lod];
        mesh.count = n; mesh.visible = n > 0;
        if (!n) continue;
        for (const a of [mesh.instanceMatrix, b.anim[lod], b.dyeT[lod], b.dyeB[lod]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
      }
    }
    if (this.blob) { this.blob.count = blobs; this.blob.visible = blobs > 0; this.blob.instanceMatrix.clearUpdateRanges(); this.blob.instanceMatrix.addUpdateRange(0, blobs * 16); this.blob.instanceMatrix.needsUpdate = true; }
  }

  private free(b: Body): void {
    for (const m of [b.near, b.far]) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); }
    b.tex.dispose();
    releasePerson(b.id, true);
  }

  dispose(): void {
    this.disposed = true;
    for (const b of this.bodies) this.free(b);
    this.bodies.length = 0;
    if (this.blob) { this.blob.geometry.dispose(); (this.blob.material as THREE.Material).dispose(); this.blob.dispose(); }
    this.group.removeFromParent();
  }
}
