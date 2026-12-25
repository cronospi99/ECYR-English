/**
 * One Rocketbox person in classic three.js (ECYR, Dec 2026).
 *
 * Same job as `Human` in city/humans.ts (a drop-in for city/character.ts) and a good deal
 * more of a performance on top of the motion capture:
 *
 *   setSeated(on, pose)          hips on the seat, hands and feet on their targets (IK)
 *   setEmotion(name, k, secs)    face (smile / surprise / frown) and body: grabbing the seat,
 *                                leaning back, arms up, a fist, a hand on the chest...
 *   setTalking(level)            0..1 every frame while a voice plays: the jaw and the hands
 *   chat(secs)                   the same without a voice to follow (a speech bubble is up)
 *   setSway(lat, long, lift)     what the car is doing to them, in shares of full (-1..1)
 *   lookAt(yaw, pitch)           where the eyes go; without it they look about by themselves
 *   play('agree' | 'headShake' | 'wave' | 'cheer')
 *
 * Poses are laid over the clip in world space after the mixer has run; the clip's own pose is
 * put back before the next frame, so nothing accumulates. A person costs two draw calls.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { SeatPose } from '../city/humans';
import { dyed, waistPlane, type Dye } from './rbmaterial';
import { clothesMask, personInfo, rocketboxPlain, type Template } from './rocketbox';
import { reach, turn } from './pose';

export type Emotion = 'neutral' | 'happy' | 'surprised' | 'scared' | 'excited' | 'angry' | 'relieved';
export const EMOTIONS: readonly Emotion[] = ['neutral', 'happy', 'surprised', 'scared', 'excited', 'angry', 'relieved'];
export type Gesture = 'agree' | 'headShake' | 'wave' | 'cheer' | 'talk';

/** Rig units (the city's 1.58-unit person) per metre: an average 1.77 m adult fills the old rig. */
export const RIG_PER_METRE = 1.58 / 1.77;

/** What a feeling does to a body. Everything blends linearly, so two feelings can overlap. */
interface Act {
  smile: number; surprise: number;
  /** Torso: + leans back. Head: + looks down. */
  lean: number; nod: number;
  /** Arms: overhead, holding on, out in front, a shaken fist, a hand on the chest. */
  up: number; grab: number; front: number; fist: number; chest: number;
  /** Shoulders raised; trembling; bouncing in the seat. */
  hunch: number; shiver: number; bounce: number;
}
const ZERO: Act = { smile: 0, surprise: 0, lean: 0, nod: 0, up: 0, grab: 0, front: 0, fist: 0, chest: 0, hunch: 0, shiver: 0, bounce: 0 };
const ACTS: Record<Emotion, Partial<Act>> = {
  neutral: {},
  happy: { smile: 1, nod: -0.05, bounce: 0.35 },
  surprised: { surprise: 1, lean: 0.12, nod: -0.06, front: 0.75, hunch: 0.35 },
  scared: { surprise: 0.85, smile: -0.7, lean: 0.17, nod: 0.12, grab: 1, hunch: 1, shiver: 1 },
  excited: { smile: 1, surprise: 0.35, lean: -0.05, nod: -0.12, up: 1, bounce: 1 },
  angry: { smile: -1, lean: -0.14, nod: 0.08, fist: 1, hunch: 0.3 },
  relieved: { smile: 0.55, lean: 0.12, nod: -0.16, chest: 1, hunch: -0.4 },
};
const KEYS = Object.keys(ZERO) as (keyof Act)[];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _pole = new THREE.Vector3(), _w = new THREE.Vector3();
const SIDE = new THREE.Vector3(), UP = new THREE.Vector3(), FWD = new THREE.Vector3(), _rq = new THREE.Quaternion();
const RoundedBox = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.3);

/** Measured once per template: how big the head is (rig units, about the head bone). */
interface Head { top: number; w: number; front: number; back: number; eyes: number }
const heads = new Map<string, Head>();

/** The material of the things worn, shared by everybody (by how they shine, in steps of a tenth). */
const wardrobes = new Map<string, THREE.MeshStandardMaterial>();
function wardrobe(rough: number, metal: number): THREE.MeshStandardMaterial {
  const r = Math.round(rough * 10) / 10, k = Math.round(metal * 10) / 10, key = `${r}|${k}`;
  let m = wardrobes.get(key);
  if (!m) wardrobes.set(key, (m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, side: THREE.DoubleSide })));
  return m;
}

export interface PersonOptions { dye?: Dye; outfit?: string; shirt?: string; shadows?: boolean }

export class RbPerson {
  readonly root = new THREE.Group();
  readonly id: string;
  private readonly body: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly bones = new Map<string, THREE.Bone>();
  private readonly posed: THREE.Object3D[] = [];
  private readonly saved: THREE.Quaternion[] = [];
  private readonly rootPos = new THREE.Vector3();
  private hasPose = false;
  private readonly owned: { dispose(): void }[] = [];
  private readonly faces: { inf: number[]; blink: number; smile: number; surprise: number }[] = [];
  /** Detailed and light meshes (either list may be empty). */
  private readonly near: THREE.Mesh[] = [];
  private readonly far: THREE.Mesh[] = [];
  private seated = false;
  private pose: SeatPose | null = null;
  /** A driver's hands stay on the wheel (the right one may leave it for a gesture). */
  driving = false;
  /** Where the hands go to hold on tight (rig units, like the seat's own targets); set by the car. */
  grip: [THREE.Vector3, THREE.Vector3] | null = null;
  private emotion: Emotion = 'neutral';
  private emoK = 0;
  private emoT = 0;
  private readonly act: Act = { ...ZERO };
  private talk = 0;
  private talkGoal = 0;
  private chatT = 0;
  private chatPh = Math.random() * 9;
  private lat = 0; private long = 0; private lift = 0;
  private latV = 0; private longV = 0; private liftV = 0;
  private lookYaw = 0; private lookPitch = 0;
  private gazeYaw = 0; private gazePitch = 0;
  private gazeSet = 0;
  private glanceT = 1 + Math.random() * 3;
  private glance = 0;
  private blinkT = 1 + Math.random() * 3;
  private nodT = 0; private nodKind: 'agree' | 'headShake' = 'agree';
  private oneShot: THREE.AnimationAction | null = null;
  private time = Math.random() * 20;
  private lod = 0;
  /** What casts a shadow when shadows are on (see `setShadow`). */
  private readonly casters: THREE.Mesh[] = [];
  private shadowOn = true;
  /** What they wear on top, bone by bone (the class draws everybody's in one go: people/classcrowd.ts). */
  readonly worn: { bone: THREE.Bone; holder: THREE.Object3D; mesh: THREE.Mesh }[] = [];

  constructor(private readonly tpl: Template, opts: PersonOptions = {}) {
    this.id = tpl.id;
    const body = (this.body = cloneSkinned(tpl.scene));
    body.scale.multiplyScalar(RIG_PER_METRE);
    this.root.add(body);
    this.root.updateMatrixWorld(true);
    const info = personInfo(tpl.id);
    const reachS = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.35), inv = new THREE.Matrix4();
    const dyes = new Map<THREE.Material, THREE.Material>();
    body.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones.set(o.name.replace(/^Bip01_?/, ''), o as THREE.Bone);
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      const cards = src.alphaTest > 0;
      if (opts.dye && Object.values(opts.dye).some(Boolean)) {
        let m = dyes.get(src);
        if (!m) {
          const mask = clothesMask(src);
          m = dyed(src, cards, opts.dye, info?.skin ?? 1, info?.hair ?? '#2a1c17', waistPlane(mesh), rocketboxPlain(), mask);
          dyes.set(src, m);
          this.owned.push(m);
        }
        mesh.material = m;
      }
      mesh.castShadow = !cards && opts.shadows !== false;
      if (mesh.castShadow) this.casters.push(mesh);
      mesh.receiveShadow = !cards;
      mesh.frustumCulled = true;
      mesh.boundingSphere = reachS.clone().applyMatrix4(inv.copy(mesh.matrixWorld).invert());
      const detailed = /_LOD0/.test(mesh.name) || /_LOD0/.test(mesh.parent?.name ?? '');
      (detailed ? this.near : this.far).push(mesh);
      const d = mesh.morphTargetDictionary;
      if (d && mesh.morphTargetInfluences) this.faces.push({ inf: mesh.morphTargetInfluences, blink: d.blink ?? -1, smile: d.smile ?? -1, surprise: d.surprise ?? -1 });
    });
    this.setLod(0);
    this.dress(opts);
    for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L_Clavicle', 'R_Clavicle', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'R_Forearm', 'L_Hand', 'R_Hand', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf', 'L_Foot', 'R_Foot',
      ...['L', 'R'].flatMap((s) => [0, 1, 2, 3, 4].map((i) => `${s}_Finger${i}`))]) {
      const b = this.bones.get(n);
      if (b) { this.posed.push(b); this.saved.push(new THREE.Quaternion()); }
    }
    this.mixer = new THREE.AnimationMixer(body);
    for (const c of ['idle', 'walk', 'run', 'sit']) {
      const clip = tpl.clips.get(c);
      if (!clip) continue;
      const a = this.mixer.clipAction(clip);
      a.play().setEffectiveWeight(c === 'idle' ? 1 : 0);
      this.actions.set(c, a);
    }
    this.mixer.setTime(Math.random() * 6);
  }

  /** The bone Bip01 itself (the animated root). */
  private get bip(): THREE.Object3D | undefined { return this.bones.get('') ?? this.bones.get('Pelvis')?.parent ?? undefined; }

  /** 0 = the detailed mesh, 1 = the light one (when the file has both). */
  setLod(l: number): void {
    this.lod = l;
    const hasBoth = this.near.length > 0 && this.far.length > 0;
    for (const m of this.near) m.visible = !hasBoth || l === 0;
    for (const m of this.far) m.visible = !hasBoth || l === 1;
  }

  /** Somebody down the street does without a real shadow (world/blobs.ts gives them a soft one). */
  setShadow(on: boolean): void {
    if (on === this.shadowOn) return;
    this.shadowOn = on;
    for (const m of this.casters) m.castShadow = on;
  }

  /* ---------------------------------------------------------- acting -- */

  setEmotion(name: Emotion, intensity = 1, seconds = 2): void {
    this.emotion = name;
    this.emoK = Math.max(0, Math.min(1, intensity));
    this.emoT = seconds;
  }
  get feeling(): Emotion { return this.emoT > 0 ? this.emotion : 'neutral'; }

  setTalking(level: number): void { this.talkGoal = Math.max(0, Math.min(1, level)); }

  /** Move the mouth for this long without a level to follow (0 or less: stop). */
  chat(seconds: number): void { this.chatT = seconds <= 0 ? 0 : Math.max(this.chatT, seconds); }

  setSway(lat: number, long: number, lift: number): void {
    this.lat = Math.max(-1.2, Math.min(1.2, lat));
    this.long = Math.max(-1.2, Math.min(1.2, long));
    this.lift = Math.max(-1, Math.min(1, lift));
  }

  /** Look somewhere for a moment (radians from straight ahead: + = to their left, + = down). */
  lookAt(yaw: number, pitch = 0, seconds = 0.4): void {
    this.gazeYaw = Math.max(-1.15, Math.min(1.15, yaw));
    this.gazePitch = Math.max(-0.5, Math.min(0.5, pitch));
    this.gazeSet = seconds;
  }

  setSeated(on: boolean, pose: SeatPose | null = null): void {
    this.seated = on;
    this.pose = on ? pose : null;
    const sit = this.actions.get('sit'), idle = this.actions.get('idle');
    sit?.setEffectiveWeight(on ? 1 : 0);
    idle?.setEffectiveWeight(on ? 0 : 1);
  }

  play(g: Gesture): void {
    if (g === 'agree' || g === 'headShake') { this.nodT = 1; this.nodKind = g; return; }
    if (this.seated) { this.setEmotion(g === 'cheer' ? 'excited' : 'happy', 1, 1.6); return; }
    const clip = this.tpl.clips.get(g);
    if (!clip) return;
    const a = this.mixer.clipAction(clip);
    if (this.oneShot && this.oneShot !== a) this.oneShot.fadeOut(0.25);
    a.reset().setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = false;
    a.setEffectiveWeight(1).fadeIn(0.25).play();
    this.oneShot = a;
  }

  /* ----------------------------------------------------------- frame -- */

  /** `speed01`: 0 standing, 1 walking briskly, above 1 running. */
  update(dt: number, speed01: number): void {
    this.time += dt;
    // the clip's own pose back in place before the mixer (it skips tracks that did not change)
    if (this.hasPose) { for (let i = 0; i < this.posed.length; i++) this.posed[i].quaternion.copy(this.saved[i]); this.bip?.position.copy(this.rootPos); }
    if (!this.seated) {
      const s = Math.max(0, speed01), step = (a: number, b: number) => Math.min(1, Math.max(0, (s - a) / (b - a)));
      const idle = 1 - step(0.02, 0.3), run = step(1.05, 1.6), k = 1 - Math.exp(-dt * 10);
      const shot = this.oneShot?.isRunning() ? Math.min(1, this.oneShot.getEffectiveWeight()) : 0;
      if (!shot) this.oneShot = null;
      this.weight('idle', idle * (1 - shot * 0.98), k); this.weight('walk', Math.max(0, 1 - idle - run), k); this.weight('run', run, k); this.weight('sit', 0, 1);
      const w = this.actions.get('walk'), r = this.actions.get('run');
      if (w) w.timeScale = 0.75 + Math.min(1.4, s) * 0.45;
      if (r) r.timeScale = 0.85 + Math.max(0, s - 1) * 0.3;
      if (this.oneShot && this.oneShot.time > this.oneShot.getClip().duration - 0.4) { this.oneShot.fadeOut(0.35); this.oneShot = null; }
    }
    this.mixer.update(dt);
    for (let i = 0; i < this.posed.length; i++) this.saved[i].copy(this.posed[i].quaternion);
    if (this.bip) this.rootPos.copy(this.bip.position);
    this.hasPose = true;
    this.feel(dt);
    if (this.seated && this.pose) this.sit(); else this.stand();
    this.face(dt);
  }

  private weight(name: string, w: number, k: number): void {
    const a = this.actions.get(name);
    if (a) a.setEffectiveWeight(a.getEffectiveWeight() + (w - a.getEffectiveWeight()) * k);
  }

  /** Everything that moves smoothly: the feeling, the voice, the car's pull, the eyes. */
  private feel(dt: number): void {
    if (this.emoT > 0) this.emoT -= dt;
    const goal = this.emoT > 0 ? ACTS[this.emotion] : ACTS.neutral, amp = this.emoT > 0 ? this.emoK : 0;
    // quick to feel, slow to calm down
    const up = 1 - Math.exp(-dt * 11), down = 1 - Math.exp(-dt * 3.2);
    for (const key of KEYS) {
      const g = (goal[key] ?? 0) * amp, v = this.act[key];
      this.act[key] = v + (g - v) * (Math.abs(g) > Math.abs(v) ? up : down);
    }
    let level = this.talkGoal;
    if (this.chatT > 0) {
      this.chatT -= dt;
      this.chatPh += dt;
      const p = this.chatPh;
      level = Math.max(level, Math.max(0, 0.45 + 0.5 * Math.sin(p * 17) + 0.35 * Math.sin(p * 7.3 + 1) - (Math.sin(p * 1.9) > 0.85 ? 1 : 0)) * 0.8);
    }
    this.talk += (level - this.talk) * (1 - Math.exp(-dt * 24));
    // the body follows the car like something on a spring: it overshoots a little
    const spring = (x: number, v: number, g: number): [number, number] => { const h = Math.min(dt, 0.05); v += ((g - x) * 70 - v * 10) * h; return [x + v * h, v]; };
    [this.swayX, this.latV] = spring(this.swayX, this.latV, this.lat);
    [this.swayZ, this.longV] = spring(this.swayZ, this.longV, this.long);
    [this.swayY, this.liftV] = spring(this.swayY, this.liftV, this.lift);
    // eyes: where they were told, else a glance about now and then
    let wantY: number, wantP: number;
    if (this.gazeSet > 0) { this.gazeSet -= dt; wantY = this.gazeYaw; wantP = this.gazePitch; }
    else {
      if ((this.glanceT -= dt) <= 0) { this.glanceT = 1.6 + Math.random() * 3.5; this.glance = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * (this.driving ? 0.7 : 1.7); }
      wantY = this.glance; wantP = 0;
    }
    const kl = 1 - Math.exp(-dt * 6);
    this.lookYaw += (wantY - this.lookYaw) * kl;
    this.lookPitch += (wantP - this.lookPitch) * kl;
    if (this.nodT > 0) this.nodT = Math.max(0, this.nodT - dt / 1.1);
  }
  private swayX = 0; private swayZ = 0; private swayY = 0;

  private axes(): void {
    this.root.updateWorldMatrix(true, true);
    this.root.getWorldQuaternion(_rq);
    SIDE.set(1, 0, 0).applyQuaternion(_rq); UP.set(0, 1, 0).applyQuaternion(_rq); FWD.set(0, 0, 1).applyQuaternion(_rq);
  }

  /** Head and torso offsets shared by a seated and a standing body. */
  private torso(recline: number, looseness: number): void {
    const A = this.act, b = this.bones, t = this.time;
    const shiver = A.shiver * Math.sin(t * 47) * 0.012;
    const beat = A.bounce * Math.sin(t * 9.5);
    const pitch = -(recline + A.lean) + this.swayZ * 0.2 * looseness + shiver;
    const roll = this.swayX * 0.26 * looseness + beat * 0.03;
    turn(b.get('Spine'), SIDE, pitch * 0.7);
    turn(b.get('Spine1'), SIDE, pitch * 0.3);
    turn(b.get('Spine'), FWD, roll * 0.6);
    turn(b.get('Spine2'), FWD, roll * 0.4);
    if (Math.abs(A.hunch) > 0.01) {
      turn(b.get('L_Clavicle'), FWD, A.hunch * 0.16);
      turn(b.get('R_Clavicle'), FWD, -A.hunch * 0.16);
    }
    // the head keeps level and looks where the eyes go; a nod or a shake on top
    let yaw = this.lookYaw, down = this.lookPitch - (this.seated ? (this.driving ? 0.2 : 0.08) : 0) + A.nod + this.talk * 0.05 * Math.sin(t * 5.1);
    if (this.nodT > 0) { const w = Math.sin((1 - this.nodT) * Math.PI * 4) * Math.min(1, this.nodT * 3); if (this.nodKind === 'agree') down += w * 0.2; else yaw += w * 0.34; }
    const level = -pitch * 0.75 + this.swayZ * 0.12;
    const neck = b.get('Neck'), head = b.get('Head');
    turn(neck, SIDE, level * 0.5 + down * 0.4); turn(head, SIDE, level * 0.5 + down * 0.6);
    turn(neck, FWD, -roll * 0.35); turn(head, FWD, -roll * 0.45 + this.swayX * 0.08 * looseness);
    turn(neck, UP, yaw * 0.4); turn(head, UP, yaw * 0.6);
  }

  /** Curl the fingers (0 open, 1 round a wheel or a fist). */
  private fingers(side: 'L' | 'R', k: number): void {
    const hand = this.bones.get(`${side}_Hand`);
    if (!hand || k < 0.01) return;
    // the knuckles' axis: across the hand, from the index finger's root to the little finger's
    const i = this.bones.get(`${side}_Finger1`), l = this.bones.get(`${side}_Finger4`);
    if (!i || !l) return;
    i.getWorldPosition(_a); l.getWorldPosition(_b);
    const axis = _w.copy(_b).sub(_a).normalize();
    if (side === 'R') axis.negate();
    for (let f = 1; f <= 4; f++) turn(this.bones.get(`${side}_Finger${f}`), axis, k * 1.25);
  }

  private stand(): void {
    const A = this.act;
    const busy = Math.abs(A.lean) + Math.abs(A.nod) + A.up + A.front + A.fist + A.chest + A.grab + Math.abs(A.hunch) + this.talk + this.nodT + Math.abs(this.lookYaw) + Math.abs(this.lookPitch);
    if (busy < 0.01) return;
    this.axes();
    this.torso(0, 0);
    if (A.up + A.front + A.fist + A.chest + A.grab > 0.02) for (let i = 0; i < 2; i++) this.arm(i, null, 0);
  }

  /** Move a hand from its rest (a target, or where the clip has it) towards what the feeling wants. */
  private arm(i: number, rest: THREE.Vector3 | null, holding: number): void {
    const b = this.bones, A = this.act, s = i === 0 ? 'L' : 'R', sx = i === 0 ? 1 : -1, t = this.time;
    const ar = b.get(`${s}_UpperArm`), fa = b.get(`${s}_Forearm`), hd = b.get(`${s}_Hand`), chest = b.get('Spine2');
    if (!ar || !fa || !hd || !chest) return;
    const target = _t;
    if (rest) this.root.localToWorld(target.copy(rest)); else hd.getWorldPosition(target);
    const scale = this.root.getWorldScale(_a).x;
    const free = i === 1 || !this.driving ? 1 : 0; // the driver's left hand never leaves the wheel
    let curl = holding;
    const off = (k: number, x: number, y: number, z: number): void => {
      if (k <= 0.001) return;
      chest.getWorldPosition(_b).addScaledVector(SIDE, sx * x * scale).addScaledVector(UP, y * scale).addScaledVector(FWD, z * scale);
      target.lerp(_b, Math.min(1, k));
    };
    const g = this.grip?.[i];
    if (g && A.grab > 0.01 && !this.driving) { this.root.localToWorld(_b.copy(g)); target.lerp(_b, Math.min(1, A.grab)); curl = Math.max(curl, A.grab); }
    else if (A.grab > 0.01 && !this.seated) off(A.grab * free, 0.14, 0.12, 0.28);
    const talkHand = this.driving ? 0 : this.talk * (Math.sin(t * 1.7 + i * 2) > 0 ? 0.5 : 0.12) * free;
    off(talkHand, 0.2 + Math.sin(t * 6 + i) * 0.03, -0.02 + Math.sin(t * 7.7 + i) * 0.05, 0.3);
    off(A.front * free * (this.driving ? 0.6 : 1), 0.2, 0.12, 0.34);
    off(A.up * free, 0.28 + Math.sin(t * 9 + i) * 0.05, 0.62 + Math.sin(t * 11 + i * 1.3) * 0.05, 0.1);
    if (i === 1) { off(A.fist * free, 0.24, 0.36 + Math.sin(t * 13) * 0.07, 0.26); curl = Math.max(curl * (1 - A.fist), A.fist, holding * (1 - A.up)); }
    if (i === 1) off(A.chest * free * (this.driving ? 0 : 1), -0.02, 0.02, 0.15);
    if (!rest && A.up + A.front + A.fist + A.chest + A.grab + talkHand < 0.02) return;
    // elbows down and out; up beside the ears when the arms are up
    const pole = _pole.copy(UP).multiplyScalar(-1 + A.up * 0.6).addScaledVector(SIDE, sx * (0.75 + A.up * 0.6)).addScaledVector(FWD, -0.35);
    reach(ar, fa, hd, _w.copy(target), pole);
    this.fingers(s, curl);
  }

  /** On a seat: the hips on it, the torso against its back, hands and feet on their targets. */
  private sit(): void {
    const b = this.bones, pose = this.pose!, bip = this.bip, pelvis = b.get('Pelvis');
    if (!bip || !pelvis) return;
    this.axes();
    const A = this.act;
    // the hips: on the cushion, a hair off it when the car drops away under them
    _t.copy(pose.hips);
    _t.y += Math.max(0, this.swayY) * 0.06 + Math.max(0, A.bounce * Math.sin(this.time * 9.5)) * 0.018;
    _t.x += this.swayX * -0.02;
    this.root.localToWorld(_t);
    pelvis.getWorldPosition(_a);
    bip.getWorldPosition(_b).add(_t).sub(_a);
    bip.parent!.worldToLocal(_b);
    bip.position.copy(_b);
    bip.updateMatrixWorld(true);
    this.torso(pose.recline, this.driving ? 0.6 : 1);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 'L' : 'R', sx = i === 0 ? 1 : -1;
      const ul = b.get(`${s}_Thigh`), lg = b.get(`${s}_Calf`), ft = b.get(`${s}_Foot`);
      if (ul && lg && ft) reach(ul, lg, ft, this.root.localToWorld(_t.copy(pose.feet[i])).clone(), _pole.copy(UP).addScaledVector(FWD, 0.6).addScaledVector(SIDE, sx * 0.1));
      this.arm(i, pose.hands[i], this.driving ? 0.95 : 0.15);
    }
  }

  private face(dt: number): void {
    let blink = 0;
    this.blinkT -= dt;
    if (this.blinkT < 0.16) { blink = 1 - Math.abs(this.blinkT / 0.08 - 1); if (this.blinkT <= 0) { blink = 0; this.blinkT = 1.8 + Math.random() * 3.6; } }
    if (this.lod > 0) return;
    const A = this.act, m = this.talk;
    // the only jaw in the file belongs to "surprise": to talk, open it a little and let a hint
    // of blink take the wide eyes back out
    const surprise = Math.min(1, A.surprise + m * 0.62 * (1 - A.surprise));
    for (const f of this.faces) {
      if (f.blink >= 0) f.inf[f.blink] = Math.max(A.surprise > 0.5 ? 0 : blink, m * 0.16 * (1 - A.surprise));
      if (f.smile >= 0) f.inf[f.smile] = Math.max(-0.8, Math.min(1, A.smile * (1 - m * 0.35) + 0.12));
      if (f.surprise >= 0) f.inf[f.surprise] = surprise;
    }
  }

  /* ------------------------------------------------------- wardrobe -- */

  bone(name: string): THREE.Bone | undefined { return this.bones.get(name); }

  /** A holder on a bone, with the axes and units of the standing rig. */
  private holder(name: string): THREE.Group | null {
    const bone = this.bones.get(name);
    if (!bone) return null;
    const rel = new THREE.Matrix4().copy(this.root.matrixWorld).invert().multiply(bone.matrixWorld);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    rel.decompose(p, q, s);
    const g = new THREE.Group();
    g.quaternion.copy(q).invert();
    g.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
    bone.add(g);
    return g;
  }

  /** Size of the head with its hair, measured on the light mesh in the bind pose. */
  private measureHead(): Head {
    const known = heads.get(this.id);
    if (known) return known;
    const out: Head = { top: 0.2, w: 0.09, front: 0.11, back: 0.11, eyes: 0.09 };
    const head = this.bones.get('Head');
    const mesh = (this.far[0] ?? this.near[0]) as THREE.SkinnedMesh | undefined;
    if (head && mesh) {
      const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
      const at = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(inv, head.matrixWorld));
      const hi = mesh.skeleton.bones.indexOf(head as THREE.Bone);
      const v = new THREE.Vector3();
      const all = this.far.length ? this.far : this.near;
      const pts: THREE.Vector3[] = [];
      for (const m of all as THREE.SkinnedMesh[]) {
        const si = m.geometry.getAttribute('skinIndex'), sw = m.geometry.getAttribute('skinWeight');
        for (let i = 0; i < si.count; i++) {
          let w = 0;
          for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === hi) w += sw.getComponent(i, k);
          if (w < 0.6) continue;
          m.getVertexPosition(i, v);
          pts.push(v.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv).sub(at));
        }
      }
      if (pts.length > 20) {
        out.top = Math.max(...pts.map((p) => p.y));
        const band = pts.filter((p) => p.y > out.top * 0.5 && p.y < out.top * 0.85);
        const q = (a: number[], f: number) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
        out.w = q(band.map((p) => Math.abs(p.x)), 0.97);
        out.front = q(band.map((p) => p.z), 0.97);
        out.back = -q(band.map((p) => p.z), 0.03);
        out.eyes = out.top * 0.47;
      }
    }
    heads.set(this.id, out);
    return out;
  }

  /**
   * The things people wear on top of their own clothes (the player's and the driver's choices).
   * They are built from pieces and end up as one mesh per bone, coloured by vertex.
   */
  private dress(o: PersonOptions): void {
    const parts: { holder: THREE.Group; mesh: THREE.Mesh }[] = [];
    this.wear(o, (g, geo, m) => { const mesh = new THREE.Mesh(geo, m); parts.push({ holder: g, mesh }); return mesh; });
    for (const holder of new Set(parts.map((p) => p.holder))) {
      const own = parts.filter((p) => p.holder === holder), list: THREE.BufferGeometry[] = [], c = new THREE.Color();
      let rough = 0, metal = 0, area = 0;
      for (const { mesh } of own) {
        const m = mesh.material as THREE.MeshStandardMaterial; mesh.updateMatrix();
        const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry).applyMatrix4(mesh.matrix), n = g.getAttribute('position').count, col = new Float32Array(n * 3);
        c.copy(m.color); for (let i = 0; i < n; i++) c.toArray(col, i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
        list.push(g); rough += m.roughness * n; metal += m.metalness * n; area += n;
      }
      const geo = mergeGeometries(list, false);
      for (const { mesh } of own) { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); }
      if (!geo) continue;
      const worn = new THREE.Mesh(geo, wardrobe(rough / area, metal / area));
      this.owned.push(geo);
      worn.castShadow = o.shadows !== false && o.outfit !== 'glasses';
      if (worn.castShadow) this.casters.push(worn);
      holder.add(worn);
      this.worn.push({ bone: holder.parent as THREE.Bone, holder, mesh: worn });
    }
  }

  private wear(o: PersonOptions, put: (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material) => THREE.Mesh): void {
    const kind = o.outfit;
    if (!kind || kind === 'none') return;
    const cloth = (c: string, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    if (kind === 'backpack' || kind === 'apron') {
      const g = this.holder('Spine2');
      if (!g) return;
      if (kind === 'backpack') {
        const m = cloth('#3f4a6b'), dark = cloth('#2c3550');
        put(g, RoundedBox(0.28, 0.38, 0.14), m).position.set(0, -0.02, -0.2);
        put(g, RoundedBox(0.2, 0.16, 0.06), dark).position.set(0, -0.09, -0.285);
        for (const s of [-1, 1]) { const strap = put(g, new THREE.TorusGeometry(0.14, 0.017, 6, 16, Math.PI * 1.1).scale(1, 1.15, 1.6).rotateY(Math.PI / 2).rotateX(0.1), dark); strap.position.set(s * 0.11, 0.05, -0.02); }
      } else {
        const m = cloth('#f4f1e6', 0.9);
        // a bib and a skirt that follow the front of the body
        put(g, new THREE.CylinderGeometry(0.15, 0.17, 0.3, 14, 1, true, -0.85, 1.7), m).position.set(0, -0.09, 0.0);
        const hips = this.holder('Pelvis');
        if (hips) put(hips, new THREE.CylinderGeometry(0.18, 0.23, 0.42, 14, 1, true, -1.05, 2.1), m).position.set(0, -0.12, 0.0);
      }
      return;
    }
    const g = this.holder('Head');
    if (!g) return;
    const h = this.measureHead();
    const midZ = (h.front - h.back) / 2, depth = (h.front + h.back) / 2;
    const dome = (m: THREE.Material, grow: number, y0: number, height: number): THREE.Mesh => {
      const d = put(g, new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
      d.scale.set(h.w * grow, height, depth * grow);
      d.position.set(0, y0, midZ);
      return d;
    };
    const brow = h.top * 0.68;
    switch (kind) {
      case 'cap': {
        const m = cloth(o.shirt ?? '#d43c2f'), dark = cloth('#22262e');
        dome(m, 1.09, brow, h.top - brow + 0.016);
        const band = put(g, new THREE.CylinderGeometry(1, 1, 0.022, 24, 1, true), dark);
        band.scale.set(h.w * 1.095, 1, depth * 1.095); band.position.set(0, brow + 0.004, midZ);
        const peak = put(g, new THREE.CylinderGeometry(1, 1, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), m);
        peak.scale.set(h.w * 0.95, 1, 0.085); peak.position.set(0, brow, midZ + depth * 1.0); peak.rotation.x = 0.16;
        const knob = put(g, new THREE.SphereGeometry(0.01, 8, 6), m); knob.position.set(0, h.top + 0.016, midZ);
        break;
      }
      case 'hat': {
        const straw = cloth('#d8c191', 0.95), ribbon = cloth('#7a3b2a');
        const crown = put(g, new THREE.CylinderGeometry(0.86, 1, 1, 24), straw);
        crown.scale.set(h.w * 1.12, h.top - brow + 0.03, depth * 1.12); crown.position.set(0, brow + (h.top - brow + 0.03) / 2, midZ);
        const brim = put(g, new THREE.CylinderGeometry(1, 1.04, 0.012, 32), straw);
        brim.scale.set(h.w * 2.05, 1, depth * 1.95); brim.position.set(0, brow, midZ); brim.rotation.x = 0.05;
        const band = put(g, new THREE.CylinderGeometry(1, 1, 0.026, 24, 1, true), ribbon);
        band.scale.set(h.w * 1.135, 1, depth * 1.135); band.position.set(0, brow + 0.022, midZ);
        break;
      }
      case 'helmet': {
        const m = cloth('#f2f2f2', 0.25);
        dome(m, 1.17, brow - 0.03, h.top - brow + 0.06);
        const rim = put(g, new THREE.CylinderGeometry(1, 1, 0.02, 24, 1, true), cloth('#c0392b'));
        rim.scale.set(h.w * 1.18, 1, depth * 1.18); rim.position.set(0, brow - 0.028, midZ);
        break;
      }
      case 'glasses': {
        const frame = cloth('#14161b', 0.35);
        const lens = new THREE.MeshStandardMaterial({ color: '#10151c', roughness: 0.08, metalness: 0.4 });
        const z = h.front * 0.93;
        for (const s of [-1, 1]) {
          const l = put(g, RoundedBox(0.05, 0.034, 0.008), lens); l.position.set(s * 0.031, h.eyes, z); l.rotation.y = s * 0.16;
          const f = put(g, RoundedBox(0.056, 0.007, 0.012), frame); f.position.set(s * 0.031, h.eyes + 0.017, z); f.rotation.y = s * 0.16;
          const arm = put(g, new THREE.BoxGeometry(0.005, 0.007, z * 1.0), frame); arm.position.set(s * Math.min(h.w * 0.93, 0.072), h.eyes + 0.012, z * 0.5);
        }
        put(g, new THREE.BoxGeometry(0.014, 0.006, 0.006), frame).position.set(0, h.eyes + 0.008, z + 0.004);
        break;
      }
      default: break;
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.body);
    const done = new Set<THREE.Skeleton>();
    this.body.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !done.has(m.skeleton)) { done.add(m.skeleton); m.skeleton.dispose(); } });
    for (const x of this.owned) x.dispose();
    this.root.removeFromParent();
  }
}
