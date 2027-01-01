/* What just happened, as feedback events, and the case as the music sees it. Pure.
   While planning, a sentence sounds the same whether it helps or not: only the lever tells. */
import type { RiverState } from '../../../audio';
import type { Cue as Event } from '../../../feedback';
import { isProcess, type StepId } from '../machine';
import type { Cue } from '../reel';
import * as S from '../session';

const event = (name: Event['name'], data?: unknown) => ({ name, data } as Event);

export function cuesFor(a: S.Session, b: S.Session): Event[] {
  const out: Event[] = [], p = a.phase, q = b.phase;
  if (a === b) return out;
  if (b.history.length < a.history.length) return [event('rewind')];
  if (q.k === 'say' && !(p.k === 'say' && p.step === q.step)) out.push(event('slot'));
  if (q.k === 'say' && q.slip && q !== p) out.push(event('jam'));
  if (b.plan.length > a.plan.length) out.push(event('actionOk', {}));
  if (b.plan.length < a.plan.length) out.push(event('predictFalse'));
  if (S.tidesOf(b) > S.tidesOf(a) && q.k !== 'run') out.push(event('tide'));
  return out;
}

/** The machine at work: each job has its voice (audio/arrange-lock.ts). */
export function soundOf(c: Cue): Event {
  if (c.k === 'start') return event('board', { id: c.step });
  if (c.k === 'stop') return event('unboard', { id: c.step });
  if (c.k === 'signal') return event('arrive', { id: c.signal });
  return c.k === 'fault' ? event('conflict', { id: c.fault }) : event('arrive', { id: 'home' });
}

/** The voices of the canon at a moment: in the order in which the jobs began, and which ones are still running. */
export function voicesAt(cues: readonly Cue[], t: number): { voices: StepId[]; running: StepId[] } {
  const voices: StepId[] = [], running = new Set<StepId>();
  for (const c of cues) {
    if (c.at > t + 1e-6) break;
    if (c.k === 'start') { voices.push(c.step); if (isProcess(c.step)) running.add(c.step); } else if (c.k === 'stop') running.delete(c.step);
  }
  return { voices, running: [...running] };
}

export function scoreState(s: S.Session, play: { voices: StepId[]; running: StepId[] } | null, ended: boolean): RiverState {
  const r = S.rules(s);
  return {
    level: r.def.level, phase: play || ended ? 'cross' : 'prepare', actionsDone: s.history.length, flow: play || ended ? 'slow' : 'fast', across: ended ? 3 : 0, total: 3,
    tidesUsed: S.tidesOf(s), best: r.optimum, whatIfLeft: 0, sweptAway: false, actions: [], aboard: [],
    lock: { lines: s.plan.length, voices: play?.voices ?? [], running: play?.running ?? [] },
  };
}
