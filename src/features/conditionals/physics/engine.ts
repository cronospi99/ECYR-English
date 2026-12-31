/* What an engine (Jolt or the kinematic fallback) has to offer to river.ts. */
import { BODIES, STRIDE, type HeightAt, type Phys, type Rider } from './layout';
import type { EventName } from './tuning';

export interface Run {
  name: EventName;
  from: Phys;
  to: Phys;
  /** Seconds of simulation it lasts, seconds done and progress 0..1. */
  length: number;
  time: number;
  p: number;
  /** The next event goes on with the same bodies: no landing at the end of this one. */
  planksGoOn: boolean;
  raftGoesOn: boolean;
  guided: boolean;
  /** Pose of every body when it began. */
  start: Float32Array;
  rnd: () => number;
  /** Plank where the bridge gives way, and the second at which each plank comes loose. */
  breakAt: number;
  loose: Float32Array;
}

/** Where the raft is asked to go: x, z, yaw, and the speeds of the three. */
export type Aim = Float64Array;

export interface Engine {
  readonly kind: 'jolt' | 'kinematic';
  /** Bodies whose pose comes from the engine now (1) or from the script (0). */
  readonly sim: Uint8Array;
  readonly raw: Float32Array;
  /** Puts the raft exactly there, at rest. */
  place(pose: Float32Array): void;
  begin(run: Run, pose: Float32Array): void;
  /** One fixed step. `goal` = resting pose of the state the run goes to. */
  step(dt: number, t: number, aim: Aim, riders: readonly Rider[], run: Run | null, goal: Float32Array): void;
  /** The run is over. `pose` is what is on screen: the raft goes on from there. */
  end(run: Run, pose: Float32Array): void;
  dispose(): void;
}
export type EngineOptions = { heightAt: HeightAt };

/** No simulation at all: river.ts moves everything along its scripted paths. */
export const kinematicEngine = (): Engine => ({
  kind: 'kinematic', sim: new Uint8Array(BODIES), raw: new Float32Array(BODIES * STRIDE),
  place() {}, begin() {}, step() {}, end() {}, dispose() {},
});
