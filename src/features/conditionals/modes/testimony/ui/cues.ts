/* What just happened, as feedback events, and the case as the music sees it. Pure. Filing a record never says if it is true. */
import type { RiverState } from '../../../audio';
import { PLAYS } from '../../../audio/arrange-records';
import type { ActionCue, Cue } from '../../../feedback';
import { WHO, type Who } from '../people';
import * as S from '../session';

/** Each witness has an instrument: it comes in the first time they speak. */
export const playsFor = (w: Who): ActionCue => PLAYS[WHO.indexOf(w)];
const written = (s: S.Session) => s.entries.filter((e) => e.claim).length;
export function cuesFor(a: S.Session, b: S.Session): Cue[] {
  const out: Cue[] = [], q = b.phase, moved = q !== a.phase, add = (name: Cue['name'], data?: unknown) => out.push({ name, data } as Cue);
  if (a === b) return out;
  if (b.history.length < a.history.length) { add('rewind'); return out; }
  if (b.entries.length > a.entries.length) { const l = S.rules(b).line(b.entries[b.entries.length - 1].line); add('actionOk', { id: playsFor(l.by), say: l.kind === 'tape' ? 'tape' : 'voice', x: S.rules(b).def.who.indexOf(l.by) }); }
  else if (moved && q.k === 'file' && q.slip) add('jam');
  else if (moved && (q.k === 'refused' || q.k === 'against' || q.k === 'loose')) add('predictFalse');
  else if (moved && (q.k === 'objection' || q.k === 'sink')) add('conflict');
  else if (moved && q.k === 'clash') add('whatIf');
  else if (b.history.length > a.history.length || (a.phase.k === 'file' && q.k === 'desk' && written(b) > 0 && b.entries !== a.entries)) add('slot');
  else if (b.marks !== a.marks) add('board', { who: 'X' });
  if (b.spent > a.spent) add('tide');
  return out;
}
export function scoreState(s: S.Session): RiverState {
  const r = S.rules(s), ended = s.phase.k === 'end', judge = ended || ['judge', 'refused', 'against', 'sink'].includes(s.phase.k), heard = [...new Set(s.entries.map((e) => r.line(e.line).by))];
  return { level: r.def.level, phase: judge ? 'cross' : 'prepare', actionsDone: written(s), flow: judge ? 'slow' : 'fast', across: ended ? 3 : Math.min(2, s.threads.length), total: 3, tidesUsed: s.spent, best: r.optimum, whatIfLeft: 0, sweptAway: false, actions: heard.map(playsFor), aboard: [], lift: { balance: s.phase.k === 'file' ? -1 : 0, floor: s.threads.length } };
}
