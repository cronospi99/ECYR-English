/* THE measures of the Tidal Lock, for its scene and its sound. Metres, Y up; the camera looks from +Z.
   The chamber is a round tower seen in section: its back half is steel, its front half glass. City (dry) on the
   left, sea on the right, a gate at the back of each side. No engine and no three.js here. */
import { SEA, type Lock } from '../../modes/sequence/machine';

/** Inner radius and thickness of the tower; `cut` = z where the steel ends and the glass begins. */
export const CHAMBER = { r: 3.4, wall: 0.44, floor: 0.3, top: 6.7, cut: 0.5 } as const;
/** Height of one unit of water. */
export const UNIT = 1.25;
export const heightOf = (water: number) => CHAMBER.floor + water * UNIT;
export const SEA_Y = heightOf(SEA);
/** Gates: `angle` from the X axis towards the back, distance to the axis, opening, and how far the leaf goes up. */
export const GATE = { angle: 0.82, r: 4.08, width: 2.9, sill: 0.36, height: 3.95, lift: 4.1, head: 9.15 } as const;
export type Side = 'inner' | 'outer';
/** Point of a gate: `along` its opening, height, `out` of the chamber. */
export function atGate(side: Side, along: number, y: number, out: number): [number, number, number] {
  const s = side === 'outer' ? 1 : -1, c = Math.cos(GATE.angle), n = Math.sin(GATE.angle), d = GATE.r + out;
  return [s * (d * c + along * n), y, -d * n + along * c];
}
/** Turn about Y that makes local +Z look at the axis of the chamber. */
export const facing = (side: Side) => (side === 'outer' ? -1 : 1) * (Math.PI / 2 - GATE.angle);

/** The bathyscaphe: origin in the middle of its hull, bow towards local +X. `draft` = from its keel to the waterline;
    `yaw` = how it hangs, with its great eye towards whoever looks. */
export const CRAFT = { length: 4.0, radius: 0.94, keel: 1.42, draft: 1.2, eyes: 0.95, top: 1.28, hang: 2.45, yaw: -0.3 } as const;
/** Beam of the crane and the place of its two chains. */
export const CRANE = { y: 10.1, z: 0, chains: [-CRAFT.eyes, CRAFT.eyes] } as const;
/** Platforms of the two operators and where they stand: x, y, z, facing. */
export const DECK_Y = 6.9;
export const CREW = [[-5.05, DECK_Y, 0.75, 0.35], [5.05, DECK_Y, 0.75, -0.35]] as const;
export const GAUGE = { x: -4.85, y: 4.75, z: 1.5, r: 0.84 } as const;
export const BELL = { x: 0, y: 9.45, z: -1.5 } as const;
export const PUMP = { x: -5.0, y: 0, z: 1.15 } as const;
export const SEA_GLASS = { x0: 3.98, z: 1.75, top: 6.45 } as const;
/** Front edge of the floor of the tower: the plinth that carries the glass. */
export const PLINTH = 3.95;

/** Where a load floats, or where the chains hold it. */
export function craftY(l: Pick<Lock, 'held'>, water: number) {
  const afloat = heightOf(water) + CRAFT.keel - CRAFT.draft, floor = CHAMBER.floor + CRAFT.keel;
  return l.held ? Math.max(CRAFT.hang, Math.min(afloat, CRAFT.hang + 1.2)) : Math.max(floor, afloat);
}
