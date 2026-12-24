/**
 * "Where Is It?" · personas — sentarse de verdad. El clip "sit" de Rocketbox está hecho para un taburete alto (las
 * mujeres quedan a 60 cm, los hombres a 50): aquí se baja (o sube) el cuerpo hasta el asiento, las piernas se resuelven
 * con IK de dos huesos para que los pies sigan apoyados en el suelo y las manos siguen a los muslos (si no, al subir
 * las rodillas se hundirían en ellos). La cabeza, que el clip deja mirando al regazo, se levanta un poco.
 * Cada fotograma: before() → mixer → after(). before() devuelve los huesos a como los dejó el clip.
 */
import * as T from 'three/webgpu';
import type { Character } from '@/lib/characters';

export interface SeatFit {
  /** how far the body goes down (metres; negative = up) */
  drop: number;
  /** how far forward the feet go from where the clip leaves them */
  push: number;
  /** height of the floor under the feet (a rug) */
  lift?: number;
}
interface Limb { a: T.Object3D; b: T.Object3D; c: T.Object3D }
interface Side { leg: Limb; arm: Limb | null; at: T.Vector3; q: T.Quaternion; hand: T.Matrix4 }

const vH = new T.Vector3(), vK = new T.Vector3(), vA = new T.Vector3(), vT = new T.Vector3(), vD = new T.Vector3(), vP = new T.Vector3(), vN = new T.Vector3();
const t1 = new T.Vector3(), t2 = new T.Vector3(), one = new T.Vector3();
const qa = new T.Quaternion(), qw = new T.Quaternion(), qp = new T.Quaternion(), qr = new T.Quaternion(), qt = new T.Quaternion();
const mx = new T.Matrix4();

function rotateWorld(bone: T.Object3D, q: T.Quaternion) {
  bone.getWorldQuaternion(qw).premultiply(q);
  bone.parent!.getWorldQuaternion(qp);
  bone.quaternion.copy(qp.invert().multiply(qw));
  bone.updateWorldMatrix(false, true);
}
function setWorld(bone: T.Object3D, q: T.Quaternion) {
  bone.parent!.getWorldQuaternion(qp);
  bone.quaternion.copy(qp.invert().multiply(q));
  bone.updateWorldMatrix(false, true);
}
/** Two-bone IK: the end of the limb reaches `target`; the joint bends towards `pole` (null = the way it bends now). */
function reach(l: Limb, target: T.Vector3, pole: T.Vector3 | null) {
  l.a.getWorldPosition(vH); l.b.getWorldPosition(vK); l.c.getWorldPosition(vA);
  const l1 = vH.distanceTo(vK), l2 = vK.distanceTo(vA);
  vD.subVectors(target, vH);
  const d = Math.min(Math.max(vD.length(), Math.abs(l1 - l2) + 1e-3), (l1 + l2) * 0.998);
  vD.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  if (pole) vP.copy(pole); else vP.subVectors(vK, vH);
  vP.addScaledVector(vD, -vP.dot(vD)).normalize();
  vN.copy(vH).addScaledVector(vD, a).addScaledVector(vP, h);
  qa.setFromUnitVectors(t1.subVectors(vK, vH).normalize(), t2.subVectors(vN, vH).normalize());
  rotateWorld(l.a, qa);
  l.b.getWorldPosition(vK); l.c.getWorldPosition(vA);
  vN.copy(vH).addScaledVector(vD, d);
  qa.setFromUnitVectors(t1.subVectors(vA, vK).normalize(), t2.subVectors(vN, vK).normalize());
  rotateWorld(l.b, qa);
}

export class SeatPose {
  private sides: Side[] = [];
  private bones: T.Object3D[] = [];
  private saved: T.Quaternion[] = [];
  private dirty = false;
  private pole = new T.Vector3();
  private head: T.Object3D | undefined;
  constructor(private c: Character, public fit: SeatFit) {
    // where the clip leaves the feet, in the root's space (a still frame of "sit")
    const act = c.mixer.clipAction(c.template.clips.get('sit')!);
    c.play('sit', { fade: 0, phase: 0 });
    act.time = 0;
    c.mixer.update(0);
    c.model.position.y = 0;
    c.root.updateWorldMatrix(true, true);
    const inv = c.root.matrixWorld.clone().invert();
    c.root.getWorldQuaternion(qr);
    const limb = (s: string, a: string, b: string, d: string): Limb | null => {
      const [x, y, z] = [a, b, d].map((n) => c.model.getObjectByName(`Bip01_${s}_${n}`));
      return x && y && z ? { a: x, b: y, c: z } : null;
    };
    for (const s of ['L', 'R']) {
      const leg = limb(s, 'Thigh', 'Calf', 'Foot');
      if (!leg) continue;
      const arm = limb(s, 'UpperArm', 'Forearm', 'Hand');
      this.sides.push({
        leg, arm, hand: new T.Matrix4(),
        at: leg.c.getWorldPosition(new T.Vector3()).applyMatrix4(inv),
        q: leg.c.getWorldQuaternion(new T.Quaternion()).premultiply(qr.clone().invert()),
      });
      for (const l of [leg, arm]) if (l) this.bones.push(l.a, l.b, l.c);
    }
    this.head = c.model.getObjectByName('Bip01_Head');
    if (this.head) this.bones.push(this.head);
    this.saved = this.bones.map(() => new T.Quaternion());
  }

  /** Before the mixer moves on: undo last frame's correction. */
  before() {
    if (!this.dirty) return;
    this.bones.forEach((b, i) => b.quaternion.copy(this.saved[i]!));
    this.dirty = false;
  }

  /** After the mixer has set the clip's pose. */
  after() {
    const { c, fit } = this;
    this.bones.forEach((b, i) => this.saved[i]!.copy(b.quaternion));
    this.dirty = true;
    c.model.position.y = -fit.drop;
    c.root.updateWorldMatrix(true, true);
    c.root.getWorldQuaternion(qr);
    for (const s of this.sides) if (s.arm) s.hand.copy(s.leg.a.matrixWorld).invert().multiply(s.arm.c.matrixWorld);
    this.pole.set(0, 0.6, 1).applyQuaternion(qr);
    for (const s of this.sides) {
      vT.copy(s.at); vT.z += fit.push; vT.y += fit.lift ?? 0;
      vT.applyMatrix4(c.root.matrixWorld);
      reach(s.leg, vT, this.pole);
      setWorld(s.leg.c, qt.copy(qr).multiply(s.q));
      if (!s.arm) continue;
      // the hand keeps its place on the thigh
      mx.multiplyMatrices(s.leg.a.matrixWorld, s.hand);
      mx.decompose(vT, qt, one);
      reach(s.arm, vT, null);
      setWorld(s.arm.c, qt);
    }
    if (!this.head) return;
    // chin up: whatever the clip looks down beyond a few degrees (the face has to be seen)
    this.head.getWorldQuaternion(qw);
    vD.set(0.2, 0.98, 0).normalize().applyQuaternion(qw);
    const up = Math.min(0.36, Math.max(0, -0.09 - Math.asin(Math.max(-1, Math.min(1, vD.y)))));
    if (up > 0.005) rotateWorld(this.head, qa.setFromAxisAngle(t1.set(vD.z, 0, -vD.x).normalize(), -up));
  }

  /** Stands up again. */
  clear() { this.before(); this.c.model.position.y = 0; }
}
