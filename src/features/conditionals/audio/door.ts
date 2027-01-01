/* Timing of the opening of the menu hatch, in eighths of the menu's tune so the four bolts fall in rhythm. */
import { DEFAULT_STYLE, STYLES, type StyleId } from './score';

/** Delays in ms from the moment of asking. Emit each cue at its delay; `spin` is how long the wheel turns. */
export interface DoorPlan {
  wheel: number; spin: number; bolts: [number, number, number, number];
  leak: number; unseal: number; flood: number; submerged: number; black: number; reveal: number;
}
export function doorTimes(fast: boolean, lead = 0, style: StyleId = DEFAULT_STYLE): DoorPlan {
  const { bpm, grid } = STYLES[style], beat = 60000 / bpm;
  // eighth `n` from a start on the beat (off-beats come late in swing)
  const at = (n: number) => Math.round(lead + (Math.floor(n / 2) + (n % 2) * grid[2]) * beat);
  const n = fast
    ? { bolts: [2, 3, 4, 5], leak: 5, unseal: 6, flood: 6, submerged: 7, black: 8, reveal: 9 }
    : { bolts: [5, 6, 7, 8], leak: 9, unseal: 10, flood: 12, submerged: 15, black: 17, reveal: 20 };
  return {
    wheel: at(0), spin: fast ? 550 : 1300, bolts: n.bolts.map(at) as DoorPlan['bolts'],
    leak: at(n.leak), unseal: at(n.unseal), flood: at(n.flood), submerged: at(n.submerged), black: at(n.black), reveal: at(n.reveal),
  };
}
