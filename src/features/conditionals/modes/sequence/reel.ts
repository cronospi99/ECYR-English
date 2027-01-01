/* An order carried out, moment by moment: what the scene draws and the music plays.
   Time in beats. A hand takes HAND beats to be seen (the rules give it no time at all: water waits meanwhile). */
import { act, arrived, beat, isProcess, startOf, type Fault, type Lock, type Plant, type SignalId, type StepId } from './machine';
import type { Move, Run } from './plan';

export const HAND = 0.6;
export interface Frame {
  at: number;
  lasts: number;
  /** Beat of the rules: hands with the same number happen "at once". */
  beat: number;
  move: Move;
  before: Lock;
  after: Lock;
  /** What is running during this frame. */
  running: readonly StepId[];
  /** It goes wrong at the end of this frame, which is the last one. */
  fault?: Fault;
}
export interface Reel { frames: readonly Frame[]; length: number; start: Lock; fault?: Fault }

export function reelOf(plant: Plant, steps: readonly StepId[], run: Run): Reel {
  const start = startOf(plant), frames: Frame[] = [], running: StepId[] = [], begun = new Set<StepId>(), told = new Set<SignalId>();
  let lock = start, at = 0, n = 0, fault: Fault | undefined;
  const add = (move: Move, after: Lock, lasts: number, wrong?: Fault) => {
    frames.push({ at, lasts, beat: n, move, before: lock, after, running: [...running], fault: wrong });
    at += lasts; lock = after; fault = wrong;
  };
  const wait = () => {
    const b = beat(lock, new Set(running), plant), signals = b.signals.filter((s) => !told.has(s));
    signals.forEach((s) => told.add(s));
    add({ k: 'beat', signals, stopped: b.stopped }, b.lock, 1, b.fault);
    for (const p of b.stopped) running.splice(running.indexOf(p), 1);
    n++;
  };
  for (const m of run.moves) {
    if (fault) break;
    if (m.k === 'beat') wait();
    else if (m.k === 'stop') { running.splice(running.indexOf(m.step), 1); add(m, lock, HAND); }
    else { const r = act(lock, m.step, new Set(running), plant); begun.add(m.step); if (isProcess(m.step)) running.push(m.step); add(m, r.lock, HAND, r.fault); }
  }
  // all done: the load still has to get where it goes
  if (begun.size === steps.length && !running.length) {
    for (let i = 0; i < 4 && !fault && !arrived(lock, plant); i++) wait();
    if (!fault && !arrived(lock, plant) && frames.length) { fault = 'unfinished'; frames[frames.length - 1].fault = fault; }
  }
  return { frames, length: at, start, fault };
}

export interface Moment {
  lock: Lock;
  /** Water and air between one beat and the next. */
  water: number;
  air: number;
  running: readonly StepId[];
  /** The hand at work and how far it has got (0 to 1). */
  hand: { step: StepId; k: 'start' | 'stop'; progress: number } | null;
  /** Instruments that have already spoken. */
  told: SignalId[];
  /** Manoeuvres finished. */
  done: StepId[];
  fault?: Fault;
}
/** The lock at any time of the reel. */
export function momentAt(reel: Reel, t: number): Moment {
  const told: SignalId[] = [], done: StepId[] = [];
  for (const f of reel.frames) {
    const k = Math.max(0, Math.min(1, (t - f.at) / f.lasts)), over = t >= f.at + f.lasts, hand = f.move.k === 'beat' ? null : f.move;
    if (!over) {
      const mix = (a: number, b: number) => a + (b - a) * (hand ? 0 : k);
      return { lock: f.before, water: mix(f.before.water, f.after.water), air: mix(f.before.air, f.after.air), running: f.running, hand: hand && { step: hand.step, k: hand.k, progress: k }, told, done };
    }
    if (f.move.k === 'beat') { told.push(...f.move.signals); done.push(...f.move.stopped); }
    else if (f.move.k === 'stop' || !isProcess(f.move.step)) done.push(f.move.step);
  }
  const last = reel.frames[reel.frames.length - 1], lock = last?.after ?? reel.start;
  const running = last ? last.running.filter((p) => !done.includes(p)) : [];
  return { lock, water: lock.water, air: lock.air, running, hand: null, told, done, fault: reel.fault };
}

export type Cue = { at: number; beat: number } & ({ k: 'start' | 'stop'; step: StepId } | { k: 'signal'; signal: SignalId } | { k: 'fault'; fault: Fault } | { k: 'home' });
/** What is heard, in order: each manoeuvre enters when it starts and leaves when it ends. */
export function cuesOf(reel: Reel, plant: Plant): Cue[] {
  const out: Cue[] = [];
  for (const f of reel.frames) {
    const end = f.at + f.lasts;
    if (f.move.k === 'beat') {
      for (const step of f.move.stopped) out.push({ at: end, beat: f.beat, k: 'stop', step });
      for (const signal of f.move.signals) out.push({ at: end, beat: f.beat, k: 'signal', signal });
    } else out.push({ at: f.at, beat: f.beat, k: f.move.k, step: f.move.step });
    if (f.fault) out.push({ at: end, beat: f.beat, k: 'fault', fault: f.fault });
    else if (arrived(f.after, plant) && !arrived(f.before, plant)) out.push({ at: end, beat: f.beat, k: 'home' });
  }
  return out;
}
