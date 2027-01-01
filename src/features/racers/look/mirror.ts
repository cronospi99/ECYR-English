/* English Racers — planar reflection: the scene drawn again from under the mirror (the water, or the
   wet road at the kart's height), at part of the screen's resolution, with blur levels for rough
   surfaces. `high` draws it every frame and far; `mid` on every
   other frame, smaller and only what is near (the picture keeps the matrix it was drawn with, so it
   stays in place in between); `light` reflects the sky baked at load. */
import * as THREE from 'three';
import type { Uniforms } from './surface';

/** Stands in for the mirror's own picture while it is being drawn. */
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true;

export class Mirror {
  readonly rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  private cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane(); private clip = new THREE.Vector4(); private q = new THREE.Vector4();
  private v = new THREE.Vector3(); private bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor(private U: Uniforms) { U.rMirror.value = this.rt.texture; }
  size(w: number, h: number) { this.rt.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h))); }

  /** Draw what the mirror at height y sees. `hide`: the mirror itself and what is not worth drawing twice. */
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, y: number, hide: THREE.Object3D[]) {
    if (cam.position.y <= y + 0.02) { this.U.rMirrorP.value.y = 0; return; }
    const c = this.cam;
    // the camera reflected in the plane: position under it, look and up turned over
    c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z);
    const e = cam.matrixWorld.elements, f = this.v.set(-e[8], e[9], -e[10]);
    c.up.set(-e[4], e[5], -e[6]);
    c.lookAt(f.x + c.position.x, f.y + c.position.y, f.z + c.position.z);
    c.near = cam.near; c.far = cam.far; c.updateMatrixWorld();
    c.projectionMatrix.copy(cam.projectionMatrix);
    this.U.rMirrorM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // cut everything under the plane (oblique near plane)
    this.plane.set(this.v.set(0, 1, 0), -y - 0.02).applyMatrix4(c.matrixWorldInverse);
    const k = this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), p = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(k.x) + p[8]) / p[0], (Math.sign(k.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    k.multiplyScalar(2 / k.dot(q));
    p[2] = k.x; p[6] = k.y; p[10] = k.z + 1; p[14] = k.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    const was = hide.map((o) => o.visible), rt = r.getRenderTarget(), auto = r.shadowMap.autoUpdate;
    hide.forEach((o) => { o.visible = false; });
    r.shadowMap.autoUpdate = false; this.U.rMirror.value = NONE; this.U.rMirrorP.value.y = 0;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, c);
    r.setRenderTarget(rt); r.shadowMap.autoUpdate = auto;
    hide.forEach((o, i) => { o.visible = was[i]; });
    this.U.rMirror.value = this.rt.texture; this.U.rMirrorP.value.set(y, 1, 4);
  }
  dispose() { this.rt.dispose(); }
}
