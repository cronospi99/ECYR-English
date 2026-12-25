/** Taxi Rush — umbrellas (ECYR, Dec 2026): two passers-by in five carries one while it rains. One draw for all. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hillAt } from '../grid';

export interface Walker { x: number; z: number; live: boolean; scale: number; dodge: number; speed: number }
const MOST = 24, COLOURS = ['#10141c', '#10141c', '#7a1f2c', '#17324f', '#1f4a3c', '#10141c', '#4a2350', '#c8ccd2'];
const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();

export class Umbrellas {
  readonly mesh: THREE.InstancedMesh;
  constructor() {
    const top = new THREE.ConeGeometry(0.74, 0.3, 8, 1, true).toNonIndexed().translate(0, 1.84, 0), pole = new THREE.CylinderGeometry(0.014, 0.014, 0.85, 4, 1, true).toNonIndexed().translate(0, 1.5, 0);
    top.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(mergeGeometries([top, pole])!, new THREE.MeshStandardMaterial({ roughness: 0.55, side: THREE.DoubleSide, forceSinglePass: true }), MOST);
    top.dispose(); pole.dispose();
    const c = new THREE.Color(); for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, c.set(COLOURS[i % COLOURS.length]));
    this.mesh.name = 'umbrellas'; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false;
  }
  update(people: readonly Walker[] | null, on: boolean): void {
    let n = 0;
    if (on && people) for (let i = 0; i < people.length && n < MOST; i++) {
      const k = people[i]; if (i % 5 > 1 || !k.live || k.dodge > 0 || k.speed > 2) continue;
      this.mesh.setMatrixAt(n++, m4.compose(v.set(k.x, hillAt(k.x, k.z) + 0.16, k.z), q.setFromEuler(e.set(0.05, i, 0.03)), sc.setScalar(0.84 * k.scale)));
    }
    this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
