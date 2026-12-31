/* One lens per screen shape. Each preset says from where to look and what has to be
   visible; the distance and the shift of the lens are solved so that all of it falls
   inside the free part of the screen (the rest is covered by the interface). */
import * as THREE from 'three';

export interface Frame {
  /** Size of the canvas in CSS pixels. */
  width: number; height: number;
  /** Part of it that the interface leaves free. By default the preset decides. */
  safe?: { x: number; y: number; width: number; height: number };
}
export type Shape = 'wide' | 'short' | 'tall';
type V = [number, number, number];
interface Preset { pitch: number; yaw: number; fov: number; side: V[]; top: number; bottom: number; safe: (w: number, h: number) => [number, number, number, number] }
/** `side` points must fit across; `top`/`bottom` heights at the gate and at the net must fit from top to bottom. */
const PRESETS: Record<Shape, Preset> = {
  wide: { pitch: 18, yaw: 0.6, fov: 34, side: [[-11.4, 1.2, 4.2], [11.4, 1.2, 4.2], [-7, 1.2, 9], [7, 1.2, 9]], top: 7.4, bottom: 9.5, safe: (w, h) => [0, 0, w, h * 0.79] },
  short: { pitch: 26, yaw: 0.6, fov: 33, side: [[-11.4, 1.2, 4.2], [11.4, 1.2, 4.2]], top: 5.6, bottom: 9.6, safe: (w, h) => [0, 0, w, h * 0.7] },
  tall: { pitch: 31, yaw: 0, fov: 40, side: [[-11.3, 1.2, 4.3], [10.4, 1.2, 4.2], [-6.6, 1.2, 9.2], [6.6, 1.2, 9.2]], top: 4.3, bottom: 9.8, safe: (w) => [0, 84, w, 268] },
};
export const shapeOf = (w: number, h: number): Shape => (h > w ? 'tall' : h < 520 ? 'short' : 'wide');

export function frameCamera(camera: THREE.PerspectiveCamera, f: Frame) {
  const P = PRESETS[shapeOf(f.width, f.height)], d = P.safe(f.width, f.height);
  const safe = f.safe ?? { x: d[0], y: d[1], width: d[2], height: d[3] };
  const pitch = THREE.MathUtils.degToRad(P.pitch), yaw = THREE.MathUtils.degToRad(P.yaw);
  const fwd = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
  // tangent units per pixel, fixed by the lens over the free strip
  const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(P.fov) / 2)) / safe.height, target = new THREE.Vector3(0, 1, -3);
  const sides = P.side.map((v) => new THREE.Vector3(...v)), T = new THREE.Vector3(0, P.top, -16.5), B = new THREE.Vector3(0, 0.1, P.bottom), q = new THREE.Vector3();
  const at = (v: THREE.Vector3, D: number) => { q.copy(v).sub(target); const z = D + q.dot(fwd); return [q.dot(right) / z, q.dot(up) / z]; };
  let lo = 14, hi = 140;
  const span = (D: number) => { const xs = sides.map((v) => at(v, D)[0]); return [Math.min(...xs), Math.max(...xs), at(B, D)[1], at(T, D)[1]]; };
  for (let i = 0; i < 40; i++) { const D = (lo + hi) / 2, [l, r, b, t] = span(D); if (r - l > safe.width * perPx * 0.985 || t - b > safe.height * perPx * 0.985) lo = D; else hi = D; }
  const [l, r, b, t] = span(hi), cx = (l + r) / 2, cy = (b + t) / 2;
  camera.position.copy(target).addScaledVector(fwd, -hi);
  camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate()));
  camera.near = Math.max(2, hi * 0.25);
  camera.far = 160;
  // lens shift: the middle of the action goes to the middle of the free strip
  const ox = cx - (safe.x + safe.width / 2 - f.width / 2) * perPx, oy = cy + (safe.y + safe.height / 2 - f.height / 2) * perPx;
  const n = camera.near, hw = (f.width / 2) * perPx, hh = (f.height / 2) * perPx;
  camera.projectionMatrix.makePerspective((ox - hw) * n, (ox + hw) * n, (oy + hh) * n, (oy - hh) * n, n, camera.far, camera.coordinateSystem);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}
