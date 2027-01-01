/* Every chain of the room in one draw: runs between two points in any direction, link by link, each one a quarter turn from
   the last. They are laid again only when an end has moved. */
import * as THREE from 'three';
import { Builder, raw } from '../../../scene/builder';
import type { Mats } from '../../../scene/props';

/** From a to b; `s` = size of the links (1 = 0.14 m from one to the next); `sag` = how much it hangs in the middle. */
export interface Run { a: THREE.Vector3; b: THREE.Vector3; s: number; sag?: number }
const PITCH = 0.14, UP = new THREE.Vector3(0, 1, 0);
export class Links {
  mesh: THREE.InstancedMesh;
  private sum = NaN; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private turn = [new THREE.Quaternion().setFromAxisAngle(UP, 0.5), new THREE.Quaternion().setFromAxisAngle(UP, 0.5 + Math.PI / 2)]; private p = new THREE.Vector3(); private d = new THREE.Vector3(); private s = new THREE.Vector3();
  constructor(mats: Mats, private fine: boolean, private room: number) {
    const b = new Builder(false), t = raw(new THREE.TorusGeometry(0.046, 0.0165, fine ? 4 : 3, fine ? 8 : 5)); for (let k = 0; k < t.p.length; k += 3) t.p[k + 1] *= 1.72;
    b.add('metal', t, { color: [0.50, 0.35, 0.17], kind: -0.25 });
    this.mesh = new THREE.InstancedMesh(b.geometry('metal'), mats.metal, room); this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.name = 'links';
  }
  set(runs: readonly Run[]) {
    let sum = runs.length; for (const r of runs) sum = (sum * 1.37 + r.a.x * 3.1 + r.a.y * 7.7 + r.a.z + r.b.x * 5.3 + r.b.y * 2.9 + r.b.z * 1.7) % 9973; if (Math.abs(sum - this.sum) < 1e-5) return; this.sum = sum;
    let k = 0; const step = PITCH * (this.fine ? 1 : 1.45);
    for (const r of runs) {
      const l = r.a.distanceTo(r.b), n = Math.max(1, Math.round(l / (step * r.s))), size = l / n / PITCH, sag = r.sag ?? 0, thick = this.fine ? size : size * 0.8;
      if (!sag) this.q.setFromUnitVectors(UP, this.d.subVectors(r.b, r.a).normalize());
      for (let i = 0; i < n && k < this.room; i++) {
        const t = (i + 0.5) / n; this.p.lerpVectors(r.a, r.b, t);
        if (sag) { this.p.y -= sag * 4 * t * (1 - t); this.d.subVectors(r.b, r.a); this.d.y -= sag * 4 * l * (1 - 2 * t) / l; this.q.setFromUnitVectors(UP, this.d.normalize()); }
        this.m.compose(this.p, TMP.copy(this.q).multiply(this.turn[i & 1]), this.s.set(thick, size, thick)); this.mesh.setMatrixAt(k++, this.m);
      }
    }
    this.mesh.count = k; this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.dispose(); this.mesh.removeFromParent(); }
}
const TMP = new THREE.Quaternion();
