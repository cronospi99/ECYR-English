/** World-space bone helpers (aim, two-bone IK): the bones' own axis conventions never matter. Nothing allocated. */
import * as THREE from 'three';

const _v = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3());
const _q = [0, 1, 2].map(() => new THREE.Quaternion());

/** Turn a bone by `angle` round a world axis. */
export function turn(bone: THREE.Object3D | undefined, axis: THREE.Vector3, angle: number): void {
  if (!bone || Math.abs(angle) < 1e-5) return;
  const parentQ = bone.parent!.getWorldQuaternion(_q[1]);
  const inv = _q[2].copy(parentQ).invert();
  bone.quaternion.premultiply(parentQ).premultiply(_q[0].setFromAxisAngle(axis, angle)).premultiply(inv);
  bone.updateMatrixWorld(true);
}

/** Turn `bone` so that the world direction `from` points along `to`. */
export function aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return;
  const parentQ = bone.parent!.getWorldQuaternion(_q[1]);
  const delta = _q[0].setFromUnitVectors(from.normalize(), to.normalize());
  const inv = _q[2].copy(parentQ).invert();
  bone.quaternion.premultiply(parentQ).premultiply(delta).premultiply(inv);
  bone.updateMatrixWorld(true);
}

/** Two-bone IK: a (shoulder/hip) → b (elbow/knee) → c (hand/foot) to `target`, bending towards `pole`. */
export function reach(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, target: THREE.Vector3, pole: THREE.Vector3): void {
  const pA = a.getWorldPosition(_v[0]), pB = b.getWorldPosition(_v[1]), pC = c.getWorldPosition(_v[2]);
  const la = pA.distanceTo(pB), lb = pB.distanceTo(pC);
  const dir = _v[3].copy(target).sub(pA);
  const dist = THREE.MathUtils.clamp(dir.length(), Math.abs(la - lb) + 1e-4, (la + lb) * 0.998);
  dir.normalize();
  const bend = _v[4].copy(pole).addScaledVector(dir, -pole.dot(dir));
  if (bend.lengthSq() < 1e-10) bend.set(0, 1, 0);
  bend.normalize();
  const cosA = THREE.MathUtils.clamp((la * la + dist * dist - lb * lb) / (2 * la * dist), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const wantB = _v[5].copy(pA).addScaledVector(dir, cosA * la).addScaledVector(bend, sinA * la);
  aim(a, _v[6].copy(pB).sub(pA), _v[7].copy(wantB).sub(pA));
  b.getWorldPosition(pB);
  c.getWorldPosition(pC);
  const wantC = _v[5].copy(pA).addScaledVector(dir, dist);
  aim(b, _v[6].copy(pC).sub(pB), _v[7].copy(wantC).sub(pB));
}
