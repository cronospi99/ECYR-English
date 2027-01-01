/* What just happened, read from two consecutive states of a play-through, as
   feedback events. Pure, so it can be tested without a browser. */
import type { RiverState } from '../audio';
import { balanceOf, type LiftSession } from '../maps/lift-console';
import type { ActionCue, Cue } from '../feedback';
import { KINDS, total, type Kind, type World } from '../rules';
import * as S from '../session';

export const riders = (load: Record<Kind, number>) => KINDS.flatMap((k) => Array<Kind>(load[k]).fill(k));

/** The actions that led to this board, read from the history: undo, rewind and restart come out right by themselves. */
export function actionsInForce<W extends World>(s: S.Session<W>): ActionCue[] {
  const r = S.rules(s), { cues } = S.packFor(s);
  const boards = [...s.history, s.state];
  const out: ActionCue[] = [];
  for (let i = 1; i < boards.length; i++) {
    const before = boards[i - 1], after = JSON.stringify(boards[i].vars);
    if (JSON.stringify(before.vars) === after) continue;
    const done = r.actions(before).find((a) => JSON.stringify(r.apply(before, a.id).state.vars) === after);
    if (done) out.push(cues[done.id as W['action']]);
  }
  return out;
}

export function cuesFor<W extends World>(a: S.Session<W>, b: S.Session<W>): Cue[] {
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
  const why = (x: S.Phase<W>) => (x.k === 'predict' || x.k === 'experiment' || x.k === 'cause' || x.k === 'whatif' ? x.why
    : x.k === 'cross' ? x.prompt?.why : x.k === 'end' ? x.epilogue?.why : undefined);
  if (why(q) && why(q) !== why(p)) add('jam');
  if (q.k === 'feedback' && q.crossed && p.k === 'predict') add('predictFalse');

  if (rewound && b.history.length > 0 && a.history.length > b.history.length) add('rewind');
  else if (q.k === 'whatif' && q.shown && !(p.k === 'whatif' && p.shown)) add('whatIf');

  // the board moved
  const map = S.packFor(b);
  if (a.state !== b.state && !rewound) {
    const event = b.event && b.event !== a.event ? b.event : null;
    if (event?.type === 'trip') add('cross', { riders: riders(event.load), dir: event.from === 0 ? 'across' : 'back' });
    else if (event?.type === 'rush') add('cross', { riders: [], dir: event.from === 0 ? 'across' : 'back' });
    else if (event?.type === 'mishap') {
      add('conflict');
      if (event.kind === 'flare' || event.kind === 'bankfire') add('flare');
    } else if (b.path.length > a.path.length) {
      const moved = (Object.keys(map.cues) as W['action'][]).find((id) => p.k === 'predict' ? p.action === id : a.offered.includes(id) && b.path[b.path.length - 1].text === map.actions[id].name);
      if (moved) add('actionOk', { id: map.cues[moved] });
    }
    const was = map.mood(a.state), is = map.mood(b.state);
    if (!was.fallen && is.fallen) add('bridgeFalls');
    if (!was.lost && is.lost) add('raftSwept');
    if (b.state.tides > a.state.tides) add('tide');
    const far = (s: S.Session<W>) => total(s.state.far);
    if (far(b) > far(a)) add('arrive');
  }
  return out;
}

export function scoreState<W extends World>(s: S.Session<W>, sailing: Kind[] | null = null): RiverState {
  const r = S.rules(s);
  const mood = S.packFor(s).mood(s.state);
  // the music of the lift leans with the scale: weights only, never what the ride would do
  const scales = s.mapId === 'lift' ? balanceOf(s as unknown as LiftSession) : null;
  return {
    lift: scales ? { balance: (scales.cabin - scales.tank) / Math.max(scales.cabin, scales.tank, 1), floor: s.state.raftSide } : undefined,
    level: s.difficulty,
    phase: s.crossing || s.phase.k === 'end' ? 'cross' : 'prepare',
    actionsDone: s.history.length,
    flow: mood.calm ? 'slow' : 'fast',
    across: total(s.state.far),
    total: total(r.def.people),
    tidesUsed: s.state.tides,
    best: r.optimum,
    whatIfLeft: s.whatIfs,
    sweptAway: mood.lost,
    actions: actionsInForce(s),
    aboard: sailing ?? (s.phase.k === 'cross' ? riders(s.phase.load) : []),
  };
}
