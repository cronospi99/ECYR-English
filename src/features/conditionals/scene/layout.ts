/* Places that belong to the picture (metres, Y up, river towards +Z). Whatever moves
   (raft, planks, ropes, ring) has its poses in ../physics/layout.ts. */
import { LANDING, treadY } from '../physics/layout';
export const RIVER = {
  water: 0, bed: -2.6, bankX: 6, quay: 1.2, gateZ: -16, bridgeZ: -8, netZ: 9,
  wallX: 13, landing: { y: 1.85, x0: -13, x1: -9.6, z0: -12.2, z1: -4.6 },
} as const;
/** Height of what there is to stand on at a point of the banks: quay, flight down to the water, upper landing and its two steps. */
export function groundAt(x: number, z: number): number {
  const a = Math.abs(x), L = LANDING, U = RIVER.landing;
  if (a < L.edge) return -9;
  if (z > L.z0 && z < L.z1 && a < L.top) { const k = Math.floor((L.top - a) / L.tread); return k >= L.treads ? L.y : treadY(k); }
  if (x < U.x1 && z > U.z0 && z < U.z1) return U.y + 0.006;
  // the two steps round the front and the right of the upper landing (see dock.ts)
  const out = x > 0 ? 9 : Math.max(x - U.x1, z > U.z1 ? z - U.z1 - 0.1 : -9);
  if (x < 0 && z > U.z0 && out < 0.7) return out < 0.38 ? 1.63 : 1.42;
  return L.quay;
}
/** Feet positions that read well from the camera, clear of the flight of steps and of the way to it. [x, y, z, facing] with facing 0 = towards +Z. */
export const PEOPLE_SPOTS = {
  near: { X: [[-10.9, 1.85, -6.6, 0.7], [-9.95, 1.85, -7.3, 0.4]], Y: [[-9.1, 1.2, -1.5, 0.9], [-7.35, 1.2, -3.0, 0.9]], Z: [[-10.4, 1.2, 4.3, 0.8], [-9.3, 1.2, 3.3, 0.7]] },
  far: { X: [[10.2, 1.2, -5.4, -0.9], [9.3, 1.2, -6.5, -0.7]], Y: [[7.6, 1.2, -2.6, -1.0], [10.0, 1.2, -0.9, -0.9]], Z: [[8.4, 1.2, 3.4, -0.8], [9.7, 1.2, 4.2, -0.8]] },
} as const;
export const CRANK = { loose: { p: [-7.75, 1.24, -10.6], r: [-Math.PI / 2 + 0.06, 0, 0.4] }, fitted: { p: [-7.75, 3.35, -13.93], r: [0, 0, 0] } } as const;
