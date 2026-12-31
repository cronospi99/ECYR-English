/* What just happened, read from two consecutive states of a play-through, as
   feedback events. Pure, so it can be tested without a browser. */
import { ACTION_CUE, type ActionCue, type Cue, type ScoreState } from '../feedback';
import { KINDS, total, type ActionId, type Kind } from '../rules';
import * as S from '../session';

export const riders = (load: Record<Kind, number>) => KINDS.flatMap((k) => Array<Kind>(load[k]).fill(k));

/** The actions that led to this board, read from the history: undo, rewind and restart come out right by themselves. */
export function actionsInForce(s: S.Session): ActionCue[] {
  const r = S.rules(s);
  const boards = [...s.history, s.state];
  const out: ActionCue[] = [];
  for (let i = 1; i < boards.length; i++) {
    const before = boards[i - 1], after = JSON.stringify(boards[i].vars);
    if (JSON.stringify(before.vars) === after) continue;
    const done = r.actions(before).find((a) => JSON.stringify(r.apply(before, a.id).state.vars) === after);
    if (done) out.push(ACTION_CUE[done.id]);
  }
  return out;
}

export function cuesFor(a: S.Session, b: S.Session): Cue[] {
  if (a === b) return [];
  const out: Cue[] = [];
  const add = (name: Cue['name'], data?: unknown) => out.push({ name, data } as Cue);
  const p = a.phase, q = b.phase;
  const rewound = b.state.tides < a.state.tides;

  // picking people for the raft
  if (p.k === 'cross' && q.k === 'cross') {
    for (const k of KINDS) {
      if (q.load[k] > p.load[k] && a.state === b.state) add('board', { who: k });
      if (q.load[k] < p.load[k] && a.state === b.state) add('unboard', { who: k });
    }
  }
  // something landed in a socket
  if ((q.k === 'predict' && p.k === 'plan') || (q.k === 'whatif' && q.pick && p.k === 'whatif' && !p.pick)) add('slot');
  // wrong sentences: the machine jams; a false but well-formed one gets its own answer
  const why = (x: S.Phase) => (x.k === 'predict' || x.k === 'experiment' || x.k === 'cause' || x.k === 'whatif' ? x.why
    : x.k === 'cross' ? x.prompt?.why : x.k === 'end' ? x.epilogue?.why : undefined);
  if (why(q) && why(q) !== why(p)) add('jam');
  if (q.k === 'feedback' && q.crossed && p.k === 'predict') add('predictFalse');

  if (rewound && b.history.length > 0 && a.history.length > b.history.length) add('rewind');
  else if (q.k === 'whatif' && q.shown && !(p.k === 'whatif' && p.shown)) add('whatIf');

  // the board moved
  if (a.state !== b.state && !rewound) {
    const event = b.event && b.event !== a.event ? b.event : null;
    if (event?.type === 'trip') add('cross', { riders: riders(event.load), dir: event.from === 0 ? 'across' : 'back' });
    else if (event?.type === 'rush') add('cross', { riders: [], dir: event.from === 0 ? 'across' : 'back' });
    else if (event?.type === 'mishap' && (event.kind === 'flare' || event.kind === 'bankfire')) {
      add('conflict');
      add('flare');
    } else if (b.path.length > a.path.length) {
      const moved = (Object.keys(ACTION_CUE) as ActionId[]).find((id) => p.k === 'predict' ? p.action === id : a.offered.includes(id) && b.path[b.path.length - 1].text === S.actionName(id));
      if (moved) add('actionOk', { id: ACTION_CUE[moved] });
    }
    if (a.state.vars.bridge !== 'fallen' && b.state.vars.bridge === 'fallen') add('bridgeFalls');
    const lost = (v: S.Session['state']['vars']) => v.planks === 'net' || v.raft === 'net';
    if (!lost(a.state.vars) && lost(b.state.vars)) add('raftSwept');
    if (b.state.tides > a.state.tides) add('tide');
    const far = (s: S.Session) => total(s.state.far);
    if (far(b) > far(a)) add('arrive');
  }
  return out;
}

export function scoreState(s: S.Session, sailing: Kind[] | null = null): ScoreState {
  const r = S.rules(s);
  const v = s.state.vars;
  return {
    level: s.difficulty,
    phase: s.crossing || s.phase.k === 'end' ? 'cross' : 'prepare',
    actionsDone: s.history.length,
    flow: v.current === 'slow' ? 'slow' : 'fast',
    across: total(s.state.far),
    total: total(r.def.people),
    tidesUsed: s.state.tides,
    best: r.optimum,
    whatIfLeft: s.whatIfs,
    sweptAway: v.planks === 'net' || v.raft === 'net',
    actions: actionsInForce(s),
    aboard: sailing ?? (s.phase.k === 'cross' ? riders(s.phase.load) : []),
  };
}
