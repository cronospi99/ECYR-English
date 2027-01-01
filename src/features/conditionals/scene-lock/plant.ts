/* The machines that stand: pump, pipes, valves, the column of the big gauge and the bell. What turns or moves in
   them is in moving.ts. */
import { Builder, lathe, type RGB } from '../scene/builder';
import { BRASS, BRONZE, COPPER, IRON, pipe, type P3 } from '../scene/kit';
import { along, plate, slice, turned } from '../vault/solids';
import { BELL, CHAMBER, CRANE, DECK_Y, GAUGE, MOUTH, PUMP, SPRING_MARK, TIDE_MARK } from '../physics/lock/layout';
import { LIT } from './layout';

const TAU = Math.PI * 2, UP: P3 = [Math.PI / 2, 0, 0], ENAMEL: RGB = [0.72, 0.66, 0.5], GREEN: RGB = [0.05, 0.14, 0.095];
/** Cylinders of the pump, its crank, and the hand wheels: x, y, z, radius and turn about Y. */
export const PISTONS: readonly P3[] = [[PUMP.x - 0.42, 1.62, PUMP.z], [PUMP.x + 0.42, 1.62, PUMP.z]];
export const FLYWHEEL: P3 = [PUMP.x - 1.28, 1.0, PUMP.z + 0.1];
export const WHEELS = { fill: [4.55, 2.0, 2.3, 0.42, 0], vent: [-4.15, DECK_Y + 1.02, 1.05, 0.34, 0.25], outer: [4.15, DECK_Y + 1.02, 1.05, 0.34, -0.25] } as const;
export const SIGNAL: P3 = [GAUGE.x + 1.0, GAUGE.y + 0.95, GAUGE.z - 0.05];

export function buildPlant(b: Builder, fine: boolean) {
  const n = fine ? 20 : 10, { x, z } = PUMP;
  // ---- pump: cast bed, two cylinders with sight rings, yoke and crank case
  b.box('stone', x - 0.15, 0.2, z, 3.0, 0.4, 1.3, { color: [0.118, 0.106, 0.08], b: 0.06 });
  b.box('metal', x, 0.52, z, 1.9, 0.26, 0.95, { color: GREEN, kind: -0.2, b: 0.05 }); b.box('metal', x, 0.68, z, 2.04, 0.08, 1.06, { color: BRASS, b: 0.02, solid: false });
  const body = along('y', turned([[0, 0], [0.38, 0], [0.38, 0.1], [0.31, 0.15], [0.31, 0.8], [0.38, 0.85], [0.38, 0.97], [0.16, 1.0], [0.12, 1.12], [0, 1.12]], n, 0.02));
  for (const [px] of PISTONS) { b.add('metal', body, { at: [px, 0.72, z], color: COPPER, kind: 0.03 }); for (let k = 0; k < 8; k++) b.add('metal', lathe([[0.035, 0], [0.03, 0.04], [0, 0.05]], 6), { at: [px + Math.cos(k * 0.785) * 0.34, 1.69, z + Math.sin(k * 0.785) * 0.34], color: BRASS }); for (const y of [1.0, 1.26]) b.add('metal', lathe([[0.31, 0], [0.335, 0.01], [0.335, 0.06], [0.31, 0.07]], n), { at: [px, y, z], color: BRASS }); }
  for (const s of [-1, 1]) b.add('metal', lathe([[0.05, 0.7], [0.05, 2.75], [0.08, 2.78], [0.08, 2.86], [0, 2.9]], 8), { at: [x + s * 0.92, 0, z - 0.3], color: BRASS });
  b.box('metal', FLYWHEEL[0] + 0.3, 0.7, z, 0.3, 0.9, 0.5, { color: GREEN, kind: -0.2, b: 0.05 });
  // ---- pipes: suction from the floor of the tower, delivery behind it to the sea, filling main, air pipe
  pipe(b, [[x + 0.9, 0.85, z + 0.05], [-3.9, 0.85, z + 0.05], [-3.55, 0.16, z - 0.5]], 0.15, 0.08); pipe(b, [[x, 1.2, z - 0.4], [x, 1.2, z - 1.0], [x, 5.9, z - 1.0], [x - 2.6, 5.9, z - 1.0], [x - 2.6, 6.8, z - 1.0]], 0.13, 0.16);
// filling main: a bell mouth with its grille out in the sea, a flange on the glass, the valve, and into the tower
  pipe(b, [[MOUTH.x, 1.3, MOUTH.z], [6.5, 1.3, MOUTH.z + 0.1], [6.2, 1.3, 1.0], [6.2, 1.3, 2.25], [5.4, 1.3, 2.26], [4.55, 1.3, 2.2], [3.62, 1.3, 1.9], [3.3, 1.3, 1.35]], 0.2, 0.03, COPPER);
  b.add('metal', along('x', turned([[0.2, 0], [0.24, 0.1], [0.44, 0.42], [0.47, 0.5], [0.41, 0.5], [0.2, 0.14]], n, 0.015)), { at: [MOUTH.x - 0.1, 1.3, MOUTH.z], color: BRASS, kind: -0.1 });
  for (let k = -2; k <= 2; k++) { const l = Math.sqrt(0.42 * 0.42 - (k * 0.15) ** 2); b.box('metal', MOUTH.x + 0.38, 1.3, MOUTH.z + k * 0.15, 0.03, l * 2, 0.03, { color: BRONZE, b: 0, solid: false }); }
  for (const z of [1.62, 1.95]) b.add('metal', turned([[0.38, -0.05], [0.38, 0.05], [0.2, 0.07]], n, 0.015), { at: [6.2, 1.3, z], color: BRASS, kind: -0.1 }); for (let k = 0; k < 8; k++) b.add('metal', lathe([[0.035, 0], [0.03, 0.04], [0, 0.05]], 6), { at: [6.2 + Math.cos(k * 0.785) * 0.31, 1.3 + Math.sin(k * 0.785) * 0.31, 2.0], rot: UP, color: COPPER });
  for (const x of [5.3]) b.add('metal', along('x', turned([[0.28, -0.06], [0.28, 0.06], [0.2, 0.07]], n, 0.01)), { at: [x, 1.3, 2.26], color: BRASS });
  b.box('stone', MOUTH.x - 0.4, 0.6, MOUTH.z, 0.4, 1.0, 0.4, { color: [0.118, 0.106, 0.08], b: 0.04 });
  b.add('metal', along('y', turned([[0, -0.1], [0.3, -0.1], [0.3, 0.34], [0.2, 0.42], [0.11, 0.46], [0.11, 0.62], [0, 0.62]], n, 0.02)), { at: [4.55, 1.2, 2.24], color: BRONZE, kind: 0.04 });
  b.add('metal', lathe([[0.045, 1.8], [0.045, 2.0]], 8), { at: [4.55, 0, 2.24], color: BRASS });
  pipe(b, [[-3.2, CHAMBER.top + 0.1, 0.55], [-3.2, DECK_Y + 1.02, 0.55], [-4.15, DECK_Y + 1.02, 0.7], [-4.15, DECK_Y + 2.1, 0.7]], 0.11, 0.1); // air
  b.add('metal', lathe([[0.1, -0.1], [0.2, -0.06], [0.24, 0.04], [0.24, 0.1], [0.13, 0.1]], n), { at: [-4.15, DECK_Y + 2.1, 0.7], color: BRASS });
  // plates of the lamps that count: beats of tide on the beam of the glass, turns of spring beside the valve
  b.box('metal', TIDE_MARK.x + TIDE_MARK.step * 2.5, TIDE_MARK.y, TIDE_MARK.z - 0.08, TIDE_MARK.step * 6 + 0.16, 0.32, 0.08, { color: [0.05, 0.11, 0.1], kind: -0.3, b: 0.03, solid: false }); b.box('metal', TIDE_MARK.x + TIDE_MARK.step * 2.5, TIDE_MARK.y, TIDE_MARK.z - 0.11, TIDE_MARK.step * 6 + 0.28, 0.42, 0.06, { color: BRASS, kind: -0.1, b: 0.03, solid: false });
  b.box('metal', SPRING_MARK.x, SPRING_MARK.y + SPRING_MARK.step * 2, SPRING_MARK.z - 0.08, 0.28, SPRING_MARK.step * 5 + 0.1, 0.07, { color: BRASS, kind: -0.1, b: 0.03, solid: false });
  pipe(b, [[3.2, DECK_Y + 0.05, 0.6], [3.2, DECK_Y + 1.02, 0.6], [4.15, DECK_Y + 1.02, 0.72], [4.15, DECK_Y, 0.72]], 0.08, 0.14, BRONZE);
  for (const k of ['vent', 'outer'] as const) { const [vx, vy, vz] = WHEELS[k]; b.add('metal', lathe([[0.14, -0.3], [0.17, -0.1], [0.06, 0], [0.05, 0.14]], 10), { at: [vx, vy, vz - 0.16], rot: UP, color: BRONZE }); }
  // ---- big gauge on its column; the needle and the green line are drawn apart
  const { r } = GAUGE, q = fine ? 44 : 22, at = (dx = 0, dy = 0, dz = 0): P3 => [GAUGE.x + dx, GAUGE.y + dy, GAUGE.z + dz];
  b.add('metal', turned([[r * 1.2, -0.24], [r * 1.2, 0.02], [r * 1.1, 0.12], [r * 1.02, 0.12], [r * 0.97, 0.03]], q, 0.02), { at: at(), color: COPPER });
  b.add('metal', turned([[r * 1.24, -0.1], [r * 1.24, -0.03], [r * 1.18, -0.01]], q, 0.01), { at: at(), color: BRASS });
  b.add('glow', lathe([[r * 0.98, 0.02], [0, 0.021]], q), { at: at(), rot: UP, color: [0.50, 0.37, 0.19], kind: LIT.dial });
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; b.add('metal', lathe([[0.045, 0], [0.036, 0.03], [0, 0.04]], 7), { at: at(Math.sin(a) * r * 1.07, Math.cos(a) * r * 1.07, 0.11), rot: UP, color: BRASS }); }
  for (let k = 0; k <= 16; k++) { const a = gaugeAngle(k / 4), big = k % 4 === 0; b.add('metal', plate(slice(r * (big ? 0.6 : 0.76), r * 0.88, -a - (big ? 0.045 : 0.016), -a + (big ? 0.045 : 0.016), 1).map(([u, v]) => [-u, v] as const), 0.012, 0.002), { at: at(0, 0, 0.03), color: [0.02, 0.014, 0.01], kind: -1 }); }
  b.add('metal', along('y', turned([[0, 0], [0.34, 0], [0.34, 0.12], [0.2, 0.2], [0.14, 0.3], [0.13, 2.2], [0.2, 2.3], [0.26, 2.5], [0, 2.5]], n, 0.02)), { at: [GAUGE.x, GAUGE.y - r - 2.55, GAUGE.z - 0.1], color: BRONZE, kind: 0.06 });
  // signal lamp beside it: cup and cage
  b.add('metal', lathe([[0.02, -0.34], [0.14, -0.26], [0.22, -0.16], [0.16, -0.14]], n), { at: SIGNAL, color: BRASS }); b.add('metal', lathe([[0.17, 0.2], [0.21, 0.23], [0.08, 0.36], [0, 0.4]], n), { at: SIGNAL, color: BRASS }); b.box('metal', SIGNAL[0] - 0.24, SIGNAL[1] - 0.24, SIGNAL[2], 0.5, 0.08, 0.08, { color: BRONZE, b: 0.01, solid: false });
  // ---- bell under the beam: bracket
  b.box('metal', BELL.x, BELL.y + 0.42, BELL.z / 2, 0.12, 0.12, -BELL.z, { color: BRONZE, b: 0.02, solid: false }); b.box('metal', BELL.x, CRANE.y - 0.3, BELL.z + 0.02, 0.1, 0.5, 0.1, { color: BRASS, b: 0.02, solid: false });
  for (const s of [-1, 1]) b.add('metal', lathe([[0.05, 0], [0.05, 0.9], [0.09, 0.94], [0, 1.0]], 8), { at: [s * 4.62, DECK_Y, 1.05], color: BRASS, kind: 0 });
  b.box('metal', x, 0.96, z + 0.49, 0.6, 0.02, 0.02, { color: IRON, b: 0, solid: false }); b.box('metal', x, 0.5, z + 0.49, 0.9, 0.14, 0.03, { color: ENAMEL, kind: -0.5, b: 0.01, solid: false });
}
/** Angle of the needle for a depth of 0 to 4 units: from lower left, over the top, to lower right. Counter-clockwise. */
export const gaugeAngle = (water: number) => 2.15 - (water / 4) * 4.3;
