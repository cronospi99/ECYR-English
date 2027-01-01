/* The one place every answer of the game goes through. The interface only says
   what happened (`feedback.emit`); visuals, sound (the score in audio/) and
   haptics hang from here. The event names are a contract: do not rename them. */
import type { ActionId, DifficultyId, Kind } from './rules';

export type FeedbackEvent =
  | 'hover' | 'select' | 'slot' | 'jam' | 'predictFalse' | 'actionOk' | 'board' | 'unboard' | 'cross' | 'arrive'
  | 'conflict' | 'flare' | 'raftSwept' | 'bridgeFalls' | 'whatIf' | 'rewind' | 'tide' | 'star' | 'win'
  | 'uiOpen' | 'uiClose' | 'doorWheel' | 'doorOpen' | 'pause' | 'resume'
  // the opening of the hatch and the change of map (timing: score.doorPlan)
  | 'wheel' | 'bolt' | 'leak' | 'unseal' | 'flood' | 'submerged' | 'black' | 'reveal' | 'map-complete';

/** Ids carried by `actionOk`. */
export const ACTION_CUE = {
  'cross-bridge': 'crossBridge', 'untie-rope': 'cutRope', 'recover-rope': 'recoverRope', 'place-crank': 'placeCrank',
  'close-gate': 'closeGate', 'collect-planks': 'collectPlanks', 'fetch-planks': 'fetchPlanks', reinforce: 'reinforce',
  'tie-guide': 'guide', 'untie-raft': 'untieRaft', 'untie-guide': 'untieGuide', 'fetch-raft': 'fetchRaft', launch: 'launch',
} as const satisfies Record<ActionId, string>;
export type ActionCue = (typeof ACTION_CUE)[ActionId];

export interface FeedbackData {
  actionOk: { id: ActionCue };
  board: { who: Kind };
  unboard: { who: Kind };
  cross: { riders: Kind[]; dir: 'across' | 'back' };
  star: { n: number };
  wheel: { fast: boolean };
  bolt: { index: 0 | 1 | 2 | 3 };
  flood: { fast: boolean };
}
export type DataOf<E extends FeedbackEvent> = E extends keyof FeedbackData ? FeedbackData[E] : undefined;
export type Cue = { [E in FeedbackEvent]: { name: E; data: DataOf<E> } }[FeedbackEvent];

/* ---------- the score (audio/), as the interface sees it ---------- */

export type ScoreScene = 'menu' | 'levels' | 'game' | 'victory';
export interface ScoreState {
  level: DifficultyId;
  phase: 'prepare' | 'cross';
  actionsDone: number;
  flow: 'fast' | 'slow';
  across: number;
  total: number;
  tidesUsed: number;
  best: number;
  whatIfLeft: number;
  sweptAway: boolean;
  /** Actions in force, oldest first. */
  actions: ActionCue[];
  /** Who is on the raft, also while it is crossing. */
  aboard: Kind[];
}
export interface Score {
  unlock(): void;
  start(): void;
  stop(): void;
  pause(): void;
  resume(): void;
  setMusic(volume: number): void;
  setSfx(volume: number): void;
  scene(scene: ScoreScene): void;
  state(state: ScoreState): void;
  cue<E extends FeedbackEvent>(event: E, data?: DataOf<E>): void;
  preview(event: FeedbackEvent): void;
  dispose(): void;
}

/* ---------- the bus ---------- */

type Listener = (cue: Cue) => void;
const listeners = new Set<Listener>();

export const feedback = {
  emit<E extends FeedbackEvent>(name: E, ...data: DataOf<E> extends undefined ? [] : [DataOf<E>]) {
    const cue = { name, data: data[0] } as Cue;
    listeners.forEach((f) => {
      // a broken listener (no audio device, say) must never stop the game
      try { f(cue); } catch (e) { console.warn('feedback', name, e); }
    });
  },
  on(f: Listener) {
    listeners.add(f);
    return () => { listeners.delete(f); };
  },
};

/* ---------- haptics ---------- */

const BUZZ: Partial<Record<FeedbackEvent, number | number[]>> = {
  select: 8, slot: 18, jam: 35, predictFalse: [20, 50, 20], board: 10, unboard: 8, cross: 25, conflict: [30, 40, 30],
  flare: [50, 40, 50], raftSwept: [60, 40, 30], bridgeFalls: 70, rewind: [10, 30, 10, 30, 10], star: 20, win: [30, 60, 30, 60, 60], doorOpen: 40, unseal: 40,
};
export function buzz(name: FeedbackEvent) {
  const p = BUZZ[name];
  if (!p) return;
  try {
    // Browsers block (and log) a buzz before the first tap.
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate?.(p);
  } catch { /* not available */ }
}
