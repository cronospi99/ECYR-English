/* What the scene needs to draw, and nothing else. The 3D view and the 2D
   sketch receive only this, so the final art can replace them without touching
   the rules. */
import type { Impact } from './audio';
import type { Cue } from './feedback';
import type { PersonId, Roster } from './roster';
import type { MapHands } from './ui/mapView';
import type { ActionId, Counts, Kind, State, Stumble, Vars, World } from './rules';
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
  /** Which people they are and who is on each side (roster.ts). Without it, the first of each group. */
  crew?: Roster;
}

/** `who`: the people of the load, seat by seat. */
export type SceneEvent<K extends string = Stumble> = { id: number } & (
  | { type: 'trip'; load: Counts; from: 0 | 1; who?: readonly PersonId[] }
  | { type: 'rush'; trips: number; from: 0 | 1 }
  | { type: 'mishap'; kind: K; load?: Counts; from: 0 | 1; who?: readonly PersonId[] }
  /** Nothing moved, and why (map 2: equal weights, nobody at the lever…). */
  | { type: 'refused'; kind: string; load: Counts; from: 0 | 1 }
  /** An experiment that shows a law (map 2). */
  | { type: 'law'; law: string }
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

/* ---------- the contract a 3D scene plugs into (see ui/Stage.tsx) ---------- */

export type Quality = 'high' | 'medium' | 'low';
/** Position inside the canvas, in CSS pixels. */
export interface ScenePoint { x: number; y: number; visible: boolean }

export interface SceneController {
  /** The board to draw; the scene animates towards it. */
  applyState(scene: SceneState): void;
  /** Starts the animation of something that happened; null drops the running one. */
  play(event: SceneEvent | null): void;
  /** River current: 0 calm, 1 strong. */
  setFlow(flow: number): void;
  /** Upstream gate: 0 closed, 1 open. */
  setGate(open: number): void;
  /** Outlines what the pointed condition is about. */
  highlight(targets: readonly Target[]): void;
  /** An imagined change, drawn as a ghost. */
  setHolo(holo: WhatIfId | null): void;
  setReducedMotion(reduced: boolean): void;
  setQuality(quality: Quality): void;
  /** Brings the camera closer ('near', 'raft', 'far', 'all' or a thing). Only the final scene. */
  setFocus?(name: string): void;
  /* Only the final scene has these. */
  /** The view in the hands of the player. */
  hands?: MapHands;
  /** Something is still moving (crossing, people walking). */
  busy?(): boolean;
  /** People are crossing (or riding): from the press of the button until they can get off. */
  voyage?(): boolean;
  /** Ends every movement at once. */
  finish?(): void;
  /** Everybody made it: lamps, cheers, the far bank. */
  celebrate?(): void;
  /** Screen position above each person's head. */
  heads?(): Head[];
  /** Who is at a point of the canvas. */
  who?(x: number, y: number): string | null;
  /** Figures for the frame counter. */
  stats?(): { tier: string; size: number[]; calls: number; triangles: number };
  /** Where the brass label of a thing goes, or null if the thing is not there. */
  project(name: Target): ScenePoint | null;
  /** Anything else the interface felt (see feedback.ts). */
  react(cue: Cue): void;
  /** Draws one frame. The interface owns the loop and stops it when paused. */
  frame(dt: number): void;
  resize(width: number, height: number): void;
  /** A tap at (x, y) CSS pixels: skips a running animation or says what was touched. */
  tap(x: number, y: number): Pick | null;
  dispose(): void;
}
export interface Head { id: string; kind: Kind; index: number; x: number; y: number }
/** May throw (no WebGL); the interface then draws the flat sketch. */
/** Only the lift has a motor: its speed (0 at rest, about 1 on a ride) every frame it moves. */
export type Ride = (speed: number, options: { runaway: boolean }) => void;
export type SceneFactory = (canvas: HTMLCanvasElement, onLost: () => void, onImpact?: (hit: Impact) => void, onRide?: Ride) => SceneController | Promise<SceneController>;

/** Any map: each scene reads the variables of its own (the types here are those of the river). */
export const toScene = (s: State<World>, people: Counts, seats: number, load: Counts, crew?: Roster): SceneState => ({
  vars: s.vars as Vars, people, far: s.far, raftSide: s.raftSide, tides: s.tides, seats, load, crew,
});
