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

/** The loads. Origin in the middle of each; `keel` = down to what it stands on, `draft` = from there to the waterline
    when it floats, `eye` = up to where the hooks take it, `hang` = height in its chains, `reach` = half its width. */
export const LOADS = {
  bathyscaphe: { keel: 1.22, draft: 1.03, eye: 0.95, eyes: 0.82, hang: 2.45, reach: 2.1 },
  cargo: { keel: 0, draft: 0.45, eye: 1.9, eyes: 0.5, hang: 0.3, reach: 1.5 },
  divers: { keel: 1.38, draft: 1.95, eye: 1.62, eyes: 0.34, hang: 2.0, reach: 1.15 },
} as const;
/** The bathyscaphe was drawn at full size and stands a little smaller, to leave the gates in sight; `yaw` = how it hangs,
    with its great eye towards whoever looks. */
export const CRAFT = { scale: 0.86, radius: 0.94, keel: 1.42, eyes: 0.95, yaw: -0.3 } as const;
/** Beam of the crane and the place of its two chains. */
export const CRANE = { y: 10.1, z: 0, chains: 2 } as const;
/** Platforms of the two operators and where they stand: x, y, z, facing. */
export const DECK_Y = 6.9;
export const CREW = [[-5.15, DECK_Y, 0.95, 0.35], [5.15, DECK_Y, 0.95, -0.35]] as const;
/** They are drawn a little larger than life, to be read from afar. */
export const CREW_SIZE = 1.24;
export const GAUGE = { x: -4.85, y: 4.75, z: 1.5, r: 0.84 } as const;
export const BELL = { x: 0, y: 9.45, z: -1.5 } as const;
export const PUMP = { x: -5.0, y: 0, z: 1.15 } as const;
export const SEA_GLASS = { x0: 3.98, z: 1.75, top: 6.45 } as const;
/** Front edge of the floor of the tower: the plinth that carries the glass. */
export const PLINTH = 3.95;

/** Where a load floats, or where the chains hold it. Crates do not hang: their ropes keep them down. */
export function loadY(load: keyof typeof LOADS, l: Pick<Lock, 'held' | 'charge'>, water: number, charged = false) {
  const q = LOADS[load], deep = charged ? (1 - Math.min(1, l.charge / 3)) * 0.35 : 0, floor = CHAMBER.floor + q.keel, afloat = heightOf(water) + q.keel - q.draft - deep;
  if (load === 'cargo') return l.held ? floor + Math.min(0.28, Math.max(0, afloat - floor)) : Math.max(floor, afloat);
  return Math.max(l.held ? q.hang : floor, afloat);
}
/** Mouth of the filling pipe, under the sea; the tide (beats still to come) and the spring of the air valve, in lamps. */
export const MOUTH = { x: 7.3, y: 1.55, z: 0.5 } as const;
export const TIDE_MARK = { x: 4.5, y: 6.18, z: 2.14, step: 0.27 } as const;
export const SPRING_MARK = { x: -3.72, y: 7.95, z: 1.0, step: 0.24 } as const;
/** How much the sea goes down when the tide turns. */
export const EBB = 0.85;

/* ---------- where things end up ---------- */
/** Crates once they float: place of each one in the tower (x, z), and where the net gathers them at the end. */
export const ADRIFT: readonly (readonly [number, number])[] = [[-1.72, -0.5], [-0.58, -1.25], [0.62, -1.2], [1.78, -0.42], [-0.72, 0.85], [0.68, 0.95]];
export const NETTED: readonly (readonly [number, number])[] = [[11.2, -1.5], [12.25, -2.35], [11.15, -2.75], [12.5, -1.15], [10.35, -2.05], [13.25, -2.0]];
/** Crates that were let go on a dry floor: where the three of the top land (x, height of the middle, z, turn). */
export const TOPPLED: readonly (readonly [number, number, number, number])[] = [[-1.05, 0.43, 0.1, 0.05], [0.1, 0.43, -0.2, -0.2], [1.1, 0.43, 0.05, 0.2], [-1.9, 0.43, 1.25, 0.55], [1.85, 0.43, 1.3, -0.5], [0.1, 0.43, 1.9, 0.9]];
/** End of the air pipe over the deck, with its lid; end of the charging hose; seam that drips in an old lock. */
export const VENT_MOUTH = { x: -4.15, y: DECK_Y + 2.2, z: 0.7 } as const;
export const HOSE_REEL = { x: -3.05, y: 6.35, z: 1.05 } as const;
/** End of the filling main inside the tower. */
export const INLET = { x: 3.2, y: 1.3, z: 1.25 } as const;
/** Top of the cradle over the rails, and how high the floor of the tower stands over that of the hall. */
export const CRADLE = { top: 0.56, step: 0.2 } as const;
/** Quay of the city where the divers step out. */
export const QUAY: readonly (readonly [number, number])[] = [[-7.35, 1.15], [-6.45, 1.5]];
