/* What just happened, as feedback events, and the case as the music sees it. Pure. Writing a line never says if it is true. */
import type { RiverState } from '../../../audio';
import type { ActionCue, Cue } from '../../../feedback';
import { leanOf } from '../room';
import * as S from '../session';

/** Each line of the board adds an instrument. */
const LAYERS: readonly ActionCue[] = ['guide', 'reinforce', 'collectPlanks', 'placeCrank', 'recoverRope', 'launch', 'closeGate'];
const lines = (s: S.Session) => s.entries.filter((e) => e.claim).length;
export function cuesFor(a: S.Session, b: S.Session): Cue[] {
  const out: Cue[] = [], p = a.phase, q = b.phase, add = (name: Cue['name'], data?: unknown) => out.push({ name, data } as Cue);
  if (a === b) return out;
  if (b.history.length < a.history.length) { add('rewind'); return out; }
  const last = b.entries[b.entries.length - 1];
  if (b.entries.length > a.entries.length && last.seen.k === 'measure') {
    const r = last.seen.reading, lean = leanOf(r);
    add('actionOk', { id: LAYERS[Math.min(LAYERS.length, b.entries.length) - 1], say: r === 'yes' ? 'level' : r === 'no' ? 'over' : lean < 0 ? 'left' : lean > 0 ? 'right' : 'level' });
  } else if (q.k === 'say' && q.slip && q !== p) add('jam');
  else if ((q.k === 'refused' || q.k === 'clash') && q !== p) add('predictFalse');
  else if (lines(b) !== lines(a) || (p.k === 'say' && q.k === 'bench')) add('slot');
  else if (a.left !== b.left || a.right !== b.right || a.loading !== b.loading) add('slot');
  if (b.spent > a.spent) add('tide');
  return out;
}
export function scoreState(s: S.Session): RiverState {
  const r = S.rules(s), n = lines(s), ended = s.phase.k === 'end', seen = s.phase.k === 'say' ? s.entries[s.phase.entry].seen : null, load = ended || s.phase.k === 'load' || s.phase.k === 'sink';
  return { level: r.def.level, phase: load ? 'cross' : 'prepare', actionsDone: s.history.length, flow: load ? 'slow' : 'fast', across: ended ? 3 : load ? 2 : 0, total: 3, tidesUsed: s.spent, best: r.optimum, whatIfLeft: 0, sweptAway: false, actions: LAYERS.slice(0, n), aboard: [], lift: { balance: seen?.k === 'measure' ? leanOf(seen.reading) : 0, floor: 0 } };
}
