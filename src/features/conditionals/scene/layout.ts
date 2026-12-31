/* Places that belong to the picture (metres, Y up, river towards +Z). Whatever moves
   (raft, planks, ropes, ring) has its poses in ../physics/layout.ts. */
export const RIVER = {
  water: 0, bed: -2.6, bankX: 6, quay: 1.2, gateZ: -16, bridgeZ: -8, netZ: 9,
  wallX: 13, landing: { y: 1.85, x0: -13, x1: -9.6, z0: -12.2, z1: -4.6 },
} as const;
/** Feet positions that read well from the camera. [x, y, z, facing] with facing 0 = towards +Z. */
export const PEOPLE_SPOTS = {
  near: { X: [[-10.9, 1.85, -6.6, 0.7], [-9.95, 1.85, -7.3, 0.4]], Y: [[-8.1, 1.2, 0.1, 0.9], [-7.0, 1.2, -0.9, 1.0]], Z: [[-10.4, 1.2, 4.3, 0.8], [-9.3, 1.2, 3.3, 0.7]] },
  far: { X: [[10.2, 1.2, -5.4, -0.9], [9.3, 1.2, -6.5, -0.7]], Y: [[8.0, 1.2, -0.6, -1.0], [8.9, 1.2, 0.5, -0.9]], Z: [[8.4, 1.2, 3.4, -0.8], [9.7, 1.2, 4.2, -0.8]] },
} as const;
export const CRANK = { loose: { p: [-7.75, 1.24, -10.6], r: [-Math.PI / 2 + 0.06, 0, 0.4] }, fitted: { p: [-7.75, 3.35, -13.93], r: [0, 0, 0] } } as const;
