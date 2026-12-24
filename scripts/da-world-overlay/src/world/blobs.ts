/**
 * A soft dark patch under whoever has no real shadow (ECYR, Dec 2026): people and cars past the
 * few metres where the sun's map draws them, and everybody on the tier that has no map at all.
 * Without it they float. One draw for all of them.
 */
import * as THREE from 'three';

let picture: THREE.CanvasTexture | null = null;
function soft(): THREE.CanvasTexture {
  if (picture) return picture;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d')!, g = c.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  return (picture = new THREE.CanvasTexture(cv));
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Blobs {
  readonly mesh: THREE.InstancedMesh;
  private readonly material = new THREE.MeshBasicMaterial({ map: soft(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  constructor(private readonly max: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.material, max);
    this.mesh.name = 'blobs'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  begin(night: number): void { this.mesh.count = 0; this.material.opacity = 0.36 * (1 - 0.55 * night); }
  add(x: number, y: number, z: number, wide: number, long: number, yaw = 0): void {
    if (this.mesh.count >= this.max) return;
    this.mesh.setMatrixAt(this.mesh.count++, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(wide, 1, long)));
  }
  end(): void { const n = this.mesh.count; this.mesh.visible = n > 0; if (n) this.mesh.instanceMatrix.needsUpdate = true; }
}
