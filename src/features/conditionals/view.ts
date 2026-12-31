/* What the scene needs to draw, and nothing else. The 3D view and the 2D
   sketch receive only this, so the final art can replace them without touching
   the rules. */
import type { ActionId, Counts, Kind, State, Stumble, Vars } from './rules';
import type { WhatIfId } from './sentences';

export interface SceneState {
  vars: Vars;
  people: Counts;
  far: Counts;
  raftSide: 0 | 1;
  tides: number;
  seats: number;
  /** People picked for the next crossing: they wait on the raft. */
  load: Counts;
}

export type SceneEvent = { id: number } & (
  | { type: 'trip'; load: Counts; from: 0 | 1 }
  | { type: 'rush'; trips: number; from: 0 | 1 }
  | { type: 'mishap'; kind: Stumble; load?: Counts; from: 0 | 1 }
  | { type: 'splash' }
  | { type: 'jam' }
  | { type: 'spark' }
  | { type: 'nobody' }
);

/** Things in the scene that an action talks about. */
export type Target = 'bridge' | 'rope' | 'crank' | 'gate' | 'planks' | 'raft' | 'net';
export type Pick = { type: 'thing'; target: Target } | { type: 'person'; kind: Kind; index: number };

/** What lights up when a condition is pointed at. */
export const LIGHTS: Record<ActionId | 'board', readonly Target[]> = {
  'cross-bridge': ['bridge'], 'untie-rope': ['rope', 'bridge'], 'recover-rope': ['rope'], 'place-crank': ['crank', 'gate'],
  'close-gate': ['gate', 'crank'], 'collect-planks': ['planks'], 'fetch-planks': ['planks', 'net'], reinforce: ['planks', 'raft'],
  'tie-guide': ['rope'], 'untie-raft': ['raft'], 'untie-guide': ['rope'], 'fetch-raft': ['raft', 'net'], launch: ['raft'], board: ['raft'],
};
/** Which touched thing chooses which action (the first of its lights). */
export const touches = (option: ActionId | 'board', t: Target) =>
  LIGHTS[option][0] === t || (option === 'close-gate' && t === 'crank');

export interface ViewProps {
  scene: SceneState;
  event: SceneEvent | null;
  holo: WhatIfId | null;
  reducedMotion: boolean;
  lights: readonly Target[];
  onPick: (p: Pick) => void;
}

export const toScene = (s: State, people: Counts, seats: number, load: Counts): SceneState => ({
  vars: s.vars, people, far: s.far, raftSide: s.raftSide, tides: s.tides, seats, load,
});
