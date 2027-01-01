/* What just happened in a case, as feedback events, and the case as the music sees it. Pure. */
import type { RiverState } from '../../../audio';
import type { ActionCue, Cue } from '../../../feedback';
import * as S from '../session';

export function cuesFor(a: S.Session, b: S.Session): Cue[] {
  const out: Cue[] = [], p = a.phase, q = b.phase;
  const add = (name: Cue['name'], data?: unknown) => out.push({ name, data } as Cue);
  if (a === b) return out;
  if (b.history.length < a.history.length) { add('rewind'); return out; }
  if (q.k === 'clue' && !(p.k === 'clue' && p.clue === q.clue)) add('slot');
  if (q.k === 'claim' && p.k === 'clue') add('slot');
  if ((q.k === 'claim' || q.k === 'conclude') && q.slip && q !== p) add('jam');
  if (q.k === 'result' && p.k === 'claim') {
    if (q.verdict.kind !== 'right') add('predictFalse');
    else if (q.verdict.gain === 'fact') add('actionOk', { id: LAYERS[Math.min(LAYERS.length, b.state.facts.length) - 1], say: q.verdict.said });
    else add('whatIf', { say: q.verdict.said });
  }
  if (q.k === 'conclude' && q.wrong && q !== p) add('predictFalse');
  if (b.state.tides > a.state.tides) add('tide');
  return out;
}
/** Each line of the notebook adds an instrument to the night. */
const LAYERS: readonly ActionCue[] = ['guide', 'reinforce', 'collectPlanks', 'placeCrank', 'recoverRope', 'launch', 'closeGate'];
export function scoreState(s: S.Session): RiverState {
  const r = S.rules(s), n = s.state.facts.length, ended = s.phase.k === 'end', ready = r.ready(s.state);
  return {
    level: r.def.level, phase: ready || ended ? 'cross' : 'prepare', actionsDone: s.history.length, flow: ready || ended ? 'slow' : 'fast',
    across: ended ? 3 : ready ? 2 : 0, total: 3, tidesUsed: s.state.tides, best: r.optimum, whatIfLeft: 0, sweptAway: false,
    actions: LAYERS.slice(0, n), aboard: [], dock: { lines: s.state.facts.map((f) => f.is) },
  };
}
