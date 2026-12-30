/* 3D for every game — things on the move, all with one shape: traffic, passers-by.
   Their places are written every frame, so three.js cannot tell which ones are on screen and draws them all. Here each
   one is asked for as it is placed: what the camera cannot see (and is too far for its shadow to be seen) is not sent. */
import * as THREE from 'three';
import { optimize } from './zones';

const eye = { on: false, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1, cos: 0 }, v = new THREE.Vector3();

/** Where the game looks from, once a frame. With null everything is drawn (light baked, reflections of the place). */
export function lookFrom(cam: THREE.PerspectiveCamera | null) {
  eye.on = !!cam && optimize();
  if (!cam || !eye.on) return;
  cam.getWorldDirection(v);
  eye.x = cam.position.x; eye.y = cam.position.y; eye.z = cam.position.z; eye.dx = v.x; eye.dy = v.y; eye.dz = v.z;
  // a cone around the whole picture, corners included, and 12 degrees more: the camera moves after the things do
  eye.cos = Math.cos(Math.min(Math.PI, Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * Math.hypot(1, cam.aspect)) + 0.21));
}

/** Whether something of radius r at (x, y, z) can be on screen, or is within `near` metres (shadows, a look back). */
export function seen(x: number, y: number, z: number, r = 4, near = 70) {
  if (!eye.on) return true;
  const ax = x - eye.x, ay = y - eye.y, az = z - eye.z, d = Math.hypot(ax, ay, az);
  return d < near + r || ax * eye.dx + ay * eye.dy + az * eye.dz > d * eye.cos - r;
}

/** Instanced meshes that share their places (a body and its head): put() each one, then done(). */
export class Swarm {
  private k = 0;
  private who: Int32Array;
  private paint: (Float32Array | null)[];
  constructor(private meshes: THREE.InstancedMesh[], private r = 4) {
    const n = meshes[0]!.instanceMatrix.count;
    this.who = Int32Array.from({ length: n }, (_, i) => i);
    this.paint = meshes.map((m) => (m.instanceColor ? (m.instanceColor.array as Float32Array).slice() : null));
  }
  put(i: number, m: THREE.Matrix4) {
    const e = m.elements;
    if (!seen(e[12], e[13], e[14], this.r)) return;
    const k = this.k++, moved = this.who[k] !== i;
    this.who[k] = i;
    this.meshes.forEach((x, j) => {
      x.setMatrixAt(k, m);
      const p = this.paint[j];
      if (moved && p) { (x.instanceColor!.array as Float32Array).set(p.subarray(i * 3, i * 3 + 3), k * 3); x.instanceColor!.needsUpdate = true; }
    });
  }
  done() {
    for (const x of this.meshes) { x.count = this.k; x.instanceMatrix.needsUpdate = true; }
    this.k = 0;
  }
}
