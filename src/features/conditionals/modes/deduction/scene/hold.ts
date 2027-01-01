/* Both hands on the can: the clip only uses one, so the arms are bent here, after it, towards two points of the can. */
import * as THREE from 'three';

export interface Hold { update(): void }
const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), P = new THREE.Vector3(), D = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
const Q = new THREE.Quaternion(), W = new THREE.Quaternion(), U = new THREE.Quaternion();

/** Turns a bone so that the direction `from` (world) becomes `to`. */
function turn(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  Q.setFromUnitVectors(A.copy(from).normalize(), B.copy(to).normalize());
  bone.getWorldQuaternion(W).premultiply(Q);
  bone.parent!.getWorldQuaternion(U).invert();
  bone.quaternion.copy(U.multiply(W));
  bone.updateMatrixWorld(true);
}
export function createHold(root: THREE.Object3D, can: THREE.Object3D): Hold {
  const bone = (n: string) => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n))!;
  const arms = ([['L', 1], ['R', -1]] as const).map(([s, side]) => ({ upper: bone(`Bip01 ${s} UpperArm`), fore: bone(`Bip01 ${s} Forearm`), hand: bone(`Bip01 ${s} Hand`), side }));
  const own = root.getObjectByName('Can');
  can.position.set(0, 0.84, 0.31);
  can.rotation.x = -0.06;
  root.add(can);
  return {
    update() {
      own?.scale.setScalar(1e-4);
      root.updateMatrixWorld(true);
      for (const { upper, fore, hand, side } of arms) {
        upper.getWorldPosition(S); fore.getWorldPosition(E); hand.getWorldPosition(H);
        const a = S.distanceTo(E), b = E.distanceTo(H);
        root.localToWorld(T.set(side * 0.245, 1.1, 0.25));
        D.copy(T).sub(S);
        const d = Math.min(D.length(), (a + b) * 0.995);
        D.normalize();
        // elbows out and down
        root.localToWorld(P.set(side * 0.62, 0.75, -0.2)).sub(S);
        P.addScaledVector(D, -P.dot(D)).normalize();
        const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
        B.copy(S).addScaledVector(D, along).addScaledVector(P, out); // where the elbow goes
        const elbow = B.clone();
        turn(upper, E.sub(S), elbow.clone().sub(S));
        fore.getWorldPosition(E); hand.getWorldPosition(H);
        turn(fore, H.sub(E), T.clone().sub(E));
      }
    },
  };
}
