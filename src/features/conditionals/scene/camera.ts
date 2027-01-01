/* One lens per screen shape, and a closer one for each thing worth a look. Each preset
   says from where to look and what has to be visible; the distance and the shift of the
   lens are solved so that all of it falls inside the free part of the screen (the rest
   is covered by the interface). */
import * as THREE from 'three';
import { PEOPLE_SPOTS, RIVER } from './layout';

export interface Frame {
  /** Size of the canvas in CSS pixels. */
  width: number; height: number;
  /** Part of it that the interface leaves free. By default the preset decides. */
  safe?: { x: number; y: number; width: number; height: number };
  /** The picture stays where it was and travels to its new place, instead of jumping there. */
  ease?: boolean;
}
export type Shape = 'wide' | 'short' | 'tall';
type V = readonly [number, number, number];
/** `across` points must fit from side to side, `down` points from top to bottom. */
interface View { pitch: number; yaw: number; fov: number; aim: V; across: V[]; down: V[] }
const SAFE: Record<Shape, (w: number, h: number) => [number, number, number, number]> = {
  wide: (w, h) => [0, 0, w, h * 0.765], short: (w, h) => [0, 0, w, h * 0.7], tall: (w) => [0, 84, w, 268],
};
const ALL: Record<Shape, View> = {
  wide: { pitch: 13.6, yaw: -8, fov: 32, aim: [0, 1, -3], across: [[-11.2, 1.2, 4.3], [9.9, 1.2, 4.2], [-6.7, 1.2, 9], [6.7, 1.2, 9]], down: [[0, 7.5, -23], [0, 0.1, 9.5]] },
  short: { pitch: 18, yaw: -5, fov: 33, aim: [0, 1, -3], across: [[-11.2, 1.2, 4.3], [10.4, 1.2, 4.2], [-6.6, 1.2, 9], [6.6, 1.2, 9]], down: [[0, 6.2, -16.5], [0, 0.1, 9.6]] },
  tall: { pitch: 31, yaw: 0, fov: 40, aim: [0, 1, -3], across: [[-11.3, 1.2, 4.3], [10.4, 1.2, 4.2], [-6.6, 1.2, 9.2], [6.6, 1.2, 9.2]], down: [[0, 4.3, -16.5], [0, 0.1, 9.8]] },
};
export const shapeOf = (w: number, h: number): Shape => (h > w ? 'tall' : h < 520 ? 'short' : 'wide');

const crowd = (bank: 'near' | 'far'): V[] => Object.values(PEOPLE_SPOTS[bank]).flat().flatMap(([x, y, z]) => [[x - 0.4, y, z], [x + 0.4, y + 1.85, z]] as V[]);
const around = (c: THREE.Vector3, rx: number, up: number, down: number): V[] => [[c.x - rx, c.y - down, c.z + 0.6], [c.x + rx, c.y - down, c.z + 0.6], [c.x - rx, c.y + up, c.z - 0.6], [c.x + rx, c.y + up, c.z - 0.6]];
/** Closer looks. `at` gives where a moving object is now. */
export function focusPoints(name: string, at: (name: string) => THREE.Vector3 | null): { points: V[]; pitch: number; yaw: number; fov?: number } | null {
  if (name === 'near' || name === 'departure') return { points: [...crowd('near'), [-2.6, 0.2, -1.8], [-2.6, 1.9, 1.8]], // the raft at the quay too
    pitch: 19, yaw: 13, fov: 17 };
  if (name === 'far' || name === 'arrival' || name === 'door') return { points: [...crowd('far'), [12.6, 3.4, -5.5]], pitch: 19, yaw: -13, fov: 17 };
  // getting on and off: from over the river, so that the flight of steps, the gangway and the raft are seen whole
  if (name === 'board-near' || name === 'board-far') {
    const s = name === 'board-near' ? -1 : 1;
    return { points: [...crowd(s < 0 ? 'near' : 'far'), ...[-1.75, 1.75].flatMap((z): V[] => [[s * 5.4, 0, z], [s * 2.35, 0, z], [s * 2.9, 2.1, z * 0.6]])], pitch: 25, yaw: -s * 27, fov: 17 };
  }
  if (name === 'net') return { points: [[-6.7, 2.2, RIVER.netZ], [6.7, 2.2, RIVER.netZ], [0, 0, RIVER.netZ + 0.6], [0, 0.4, 4.6]], pitch: 24, yaw: 0 };
  if (name === 'bridge') return { points: [[-6.9, 1.9, RIVER.bridgeZ], [6.9, 1.9, RIVER.bridgeZ], [0, 0, RIVER.bridgeZ + 1.6], [0, 3, RIVER.bridgeZ - 2]], pitch: 20, yaw: -6 };
  if (name === 'gate') return { points: [[-8.6, 0, RIVER.gateZ], [6.4, 0, RIVER.gateZ], [0, 6.4, RIVER.gateZ], [0, 0, RIVER.gateZ + 3]], pitch: 12, yaw: -5 };
  const c = at(name);
  if (!c) return null;
  // the crossing: from one bank to the other with the raft, turning a little as if somebody followed it with the eyes
  if (name === 'sail') return { points: [[c.x - 4.1, -0.5, 1.9], [c.x + 4.1, -0.5, 1.9], [c.x - 4.1, 2.7, -1], [c.x + 4.1, 2.7, -1]], pitch: 21, yaw: (-17 * c.x) / 3.9, fov: 17 };
  if (name === 'raft') return { points: around(c, 3.5, 2.4, 1), pitch: 22, yaw: c.x < 0 ? -9 : 9 }; // people stand on it
  if (name === 'crank') return { points: around(c, 2.8, 1.9, 2.2), pitch: 16, yaw: -8 };
  return { points: around(c, name === 'rope' ? 3.6 : 3.2, 1.6, 1.6), pitch: 24, yaw: c.x < 0 ? 8 : -8 };
}

/** Everything the lens needs, easy to blend. */
export class Shot {
  pos = new THREE.Vector3(); quat = new THREE.Quaternion(); perPx = 0.001; ox = 0; oy = 0; dist = 20;
  copy(s: Shot) { this.pos.copy(s.pos); this.quat.copy(s.quat); this.perPx = s.perPx; this.ox = s.ox; this.oy = s.oy; this.dist = s.dist; return this; }
  mix(a: Shot, b: Shot, t: number) {
    const l = THREE.MathUtils.lerp;
    this.pos.lerpVectors(a.pos, b.pos, t); this.quat.slerpQuaternions(a.quat, b.quat, t);
    this.perPx = a.perPx * (b.perPx / a.perPx) ** t; this.ox = l(a.ox, b.ox, t); this.oy = l(a.oy, b.oy, t); this.dist = l(a.dist, b.dist, t);
    return this;
  }
}
const target = new THREE.Vector3(), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3(), basis = new THREE.Matrix4();
export function solveShot(f: Frame, focus: ReturnType<typeof focusPoints>, out: Shot) {
  const shape = shapeOf(f.width, f.height), d = SAFE[shape](f.width, f.height);
  const safe = f.safe ?? { x: d[0], y: d[1], width: d[2], height: d[3] };
  let view = ALL[shape];
  if (focus) {
    const n = focus.points.length, aim = [0, 1, 2].map((a) => focus.points.reduce((s, p) => s + p[a] / n, 0)) as unknown as V;
    view = { pitch: focus.pitch, yaw: focus.yaw, fov: focus.fov ?? 24, aim, across: focus.points, down: focus.points };
  }
  const pitch = THREE.MathUtils.degToRad(view.pitch), yaw = THREE.MathUtils.degToRad(view.yaw);
  target.set(...view.aim);
  fwd.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  right.crossVectors(fwd, up.set(0, 1, 0)).normalize(); up.crossVectors(right, fwd);
  // tangent units per pixel, fixed by the lens over the free strip
  const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(view.fov) / 2)) / safe.height, e = [0, 0, 0, 0];
  const span = (D: number) => {
    e[0] = e[2] = 1e9; e[1] = e[3] = -1e9;
    for (const v of view.across) { q.set(...v).sub(target); const x = q.dot(right) / Math.max(0.1, D + q.dot(fwd)); e[0] = Math.min(e[0], x); e[1] = Math.max(e[1], x); }
    for (const v of view.down) { q.set(...v).sub(target); const y = q.dot(up) / Math.max(0.1, D + q.dot(fwd)); e[2] = Math.min(e[2], y); e[3] = Math.max(e[3], y); }
  };
  let lo = 8, hi = 140;
  for (let i = 0; i < 36; i++) { const D = (lo + hi) / 2; span(D); if (e[1] - e[0] > safe.width * perPx * 0.985 || e[3] - e[2] > safe.height * perPx * 0.985) lo = D; else hi = D; }
  span(hi);
  out.pos.copy(target).addScaledVector(fwd, -hi);
  out.quat.setFromRotationMatrix(basis.makeBasis(right, up, q.copy(fwd).negate()));
  out.perPx = perPx; out.dist = hi;
  // lens shift: the middle of the action goes to the middle of the free strip
  out.ox = (e[0] + e[1]) / 2 - (safe.x + safe.width / 2 - f.width / 2) * perPx;
  out.oy = (e[2] + e[3]) / 2 + (safe.y + safe.height / 2 - f.height / 2) * perPx;
  return out;
}
export function applyShot(camera: THREE.PerspectiveCamera, s: Shot, f: Frame) {
  camera.position.copy(s.pos);
  camera.quaternion.copy(s.quat);
  const hw = (f.width / 2) * s.perPx, hh = (f.height / 2) * s.perPx;
  // the ground at the lower edge of a tall picture is near the lens: it is never cut off
  const down = -q.set(0, s.oy - hh, -1).applyQuaternion(s.quat).y, ground = down > 0 ? s.pos.y / down : Infinity;
  camera.near = Math.max(0.3, Math.min(Math.max(1.5, s.dist * 0.22), ground * 0.9));
  camera.far = 160;
  const n = camera.near;
  camera.projectionMatrix.makePerspective((s.ox - hw) * n, (s.ox + hw) * n, (s.oy + hh) * n, (s.oy - hh) * n, n, camera.far, camera.coordinateSystem);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld(true);
}
