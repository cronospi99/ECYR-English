/**
 * Taxi Rush — marks left on the road: dark tyre streaks while the cab drifts,
 * brakes hard or spins its wheels. One instanced mesh (one draw call), a ring
 * of short quads that fade as they get old and are reused.
 */
import * as THREE from 'three';

const MAX = 360;

export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private age = new Float32Array(MAX);
  private last: [{ x: number; z: number; y: number } | null, { x: number; z: number; y: number } | null] = [null, null];
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly fade: THREE.InstancedBufferAttribute;

  constructor() {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(MAX), 1);
    this.fade.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('fade', this.fade);
    const mat = new THREE.MeshBasicMaterial({ color: '#0b0b0d', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float fade;\nvarying float vFade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFade = fade;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= vFade * 0.55;');
    };
    this.mesh = new THREE.InstancedMesh(g, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.name = 'taxi-skids';
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.age.fill(12);
  }

  /** Lay marks from both rear wheels of a car at (x, z) facing `yaw`, on ground of height `y`
   *  (ECYR hills: each streak follows the slope); `on` false lifts the pen. */
  track(x: number, z: number, y: number, yaw: number, on: boolean): void {
    if (!on) { this.last[0] = this.last[1] = null; return; }
    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx;
    for (let side = 0; side < 2; side++) {
      const sg = side ? 1 : -1;
      const wx = x - fx * 1.05 + rx * sg * 0.66, wz = z - fz * 1.05 + rz * sg * 0.66;
      const prev = this.last[side];
      if (!prev) { this.last[side] = { x: wx, z: wz, y }; continue; }
      const dx = wx - prev.x, dz = wz - prev.z, len = Math.hypot(dx, dz);
      if (len < 0.35) continue;
      if (len > 3) { prev.x = wx; prev.z = wz; prev.y = y; continue; } // a teleport (unstuck): no streak across
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const dy = y - prev.y;
      this.v.set((wx + prev.x) / 2, (y + prev.y) / 2 + 0.035, (wz + prev.z) / 2);
      this.e.set(-Math.atan2(dy, len), Math.atan2(dx, dz), 0);
      this.q.setFromEuler(this.e);
      this.s.set(0.24, 1, Math.hypot(len, dy) + 0.05);
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(i, this.m);
      this.age[i] = 0;
      this.fade.setX(i, 1);
      prev.x = wx; prev.z = wz; prev.y = y;
      this.dirty = true;
    }
  }

  private dirty = false;
  private tick = 0;

  /** Old marks fade out over ~12 s (updated a few times a second: cheap). */
  update(dt: number): void {
    this.tick += dt;
    if (this.tick > 0.25) {
      const step = this.tick; this.tick = 0;
      for (let i = 0; i < MAX; i++) {
        if (this.age[i] >= 12) continue;
        this.age[i] += step;
        this.fade.setX(i, Math.max(0, 1 - this.age[i] / 12));
      }
      this.fade.needsUpdate = true;
    }
    if (this.dirty) { this.mesh.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true; this.dirty = false; }
  }

  clear(): void {
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) { this.mesh.setMatrixAt(i, this.m); this.age[i] = 12; this.fade.setX(i, 0); }
    this.mesh.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true;
    this.last[0] = this.last[1] = null;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
