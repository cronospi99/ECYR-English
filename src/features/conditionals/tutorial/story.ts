/* One real play of the river, moved by the game's own rules (session.ts): the
   tutorial draws these boards and plates, and its clips are filmed from them
   (scripts/film-conditionals-tutorial.mjs). Nothing here is written by hand that
   the game could contradict: scripts/test-conditionals-tutorial.mjs checks the rest. */
import { KINDS, total, zero, type Counts, type Kind, type State } from '../rules';
import { whatIf } from '../sentences';
import * as S from '../session';
import { toScene, type SceneState } from '../view';

/** Always the same deal: the same plates in the same order. */
const deal: S.Random = () => 0.3;
const people = (...who: Kind[]): Counts => who.reduce((c, k) => ({ ...c, [k]: c[k] + 1 }), zero());

function play(): Record<'start' | 'ask' | 'jam' | 'told' | 'done' | 'ready' | 'asked' | 'fire' | 'over' | 'back', S.Session> & { trips: Counts[]; pair: Counts } {
  const yes = (s: S.Session) => S.predict(s, s.phase.k === 'predict' ? s.phase.cards.findIndex((c) => c.kind === 'yes') : -1);
  const pick = (s: S.Session, kind: S.CardKind) => S.predict(s, s.phase.k === 'predict' ? s.phase.cards.findIndex((c) => c.kind === kind) : -1);
  const move = (s: S.Session, id: Parameters<typeof S.chooseCondition>[1]) => S.proceed(yes(S.chooseCondition(s, id, deal)), deal);
  const sail = (s: S.Session, load: Counts) => {
    let n = S.cross(S.setLoad(s, load), deal);
    if (n.phase.k === 'cross' && n.phase.prompt) n = S.answerTrip(n, n.phase.prompt.cards.findIndex((c) => c.kind === 'yes'));
    return n;
  };
  const laws = (s: S.Session) => {
    let n = S.goToRaft(s, deal);
    while (n.phase.k === 'experiment') {
      n = S.runExperiment(n);
      n = S.nextExperiment(S.answerExperiment(n, n.phase.k === 'experiment' ? n.phase.cards.findIndex((c) => c.kind === 'yes') : -1), deal);
    }
    return n;
  };
  const start = move(S.newSession('easy', deal), 'place-crank');
  const ask = S.chooseCondition(start, 'close-gate', deal);
  const jam = pick(ask, 'bad'), done = yes(jam), told = pick(ask, 'no');
  const ready = laws(move(move(S.proceed(done, deal), 'untie-rope'), 'tie-guide'));
  const pair = people('X', 'Z');
  const fire = sail(ready, pair);
  // the best way over, from the rules themselves
  const trips = S.rules(ready).ferry(ready.state)!.loads;
  const asked = S.cross(S.setLoad(ready, trips[0]), deal);
  const over = sail(ready, trips[0]), back = sail(over, trips[1]);
  return { start, ask, jam, told, done, ready, asked, fire, over, back, trips, pair };
}
export const STORY = play();

/** The board of a session, as the scene receives it. */
export const board = (s: S.Session, load: Counts = zero(), state: State = s.state): SceneState => {
  const r = S.rules(s);
  return toScene(state, r.def.people, r.seats(state), load);
};
/** Starting the boat in a fast river: what it breaks and what it costs in all. */
export const SWEPT = (() => {
  const r = S.rules(STORY.start), from = STORY.start.state, to = r.apply(from, 'launch').state;
  const asked = S.chooseCondition(STORY.start, 'launch', deal), told = S.predict(asked, plates(asked).findIndex((c) => c.kind === 'yes')).phase;
  const sentence = told.k === 'feedback' ? told.sentence!.en : '';
  return { state: to, sentence, extra: to.tides + r.togo(to) - (from.tides + r.togo(from)) };
})();
/** Everybody across, with the tides of the best finish of this play. */
export const WON = (() => {
  const r = S.rules(STORY.ready);
  let s = STORY.ready.state;
  for (const load of STORY.trips) s = r.trip(s, load).state;
  return { state: s, stars: r.stars(s.tides), best: r.optimum, ways: r.ways(), way: r.wayOf(s), starsFor: r.stars };
})();

/** Imagining and going back in time belong to the other levels. */
export const MEDIUM = S.newSession('medium', deal);
export const IMAGINED = (() => {
  let s = S.pickWhatIf(S.openWhatIf(MEDIUM), 'stronger', deal);
  const asked = s;
  s = S.answerWhatIf(s, s.phase.k === 'whatif' ? s.phase.cards!.findIndex((c) => c.kind === 'yes') : -1);
  return { asked, shown: s, cond: whatIf('stronger', MEDIUM.state.vars.current === 'slow').cond.en };
})();
export const HARD = (() => {
  const s = S.newSession('hard', deal), bad = S.chooseCondition(s, 'launch', deal);
  const fell = S.predict(bad, bad.phase.k === 'predict' ? bad.phase.cards.findIndex((c) => c.kind === 'yes') : -1);
  const cause = S.explain(fell, deal);
  const undone = S.answerCause(cause, cause.phase.k === 'cause' ? cause.phase.cards.findIndex((c) => c.kind === 'yes') : -1, deal);
  return { start: s, fell, cause, undone };
})();

export const ridersOf = (c: Counts): Kind[] => KINDS.flatMap((k) => Array<Kind>(c[k]).fill(k));
export const count = total;

/** The plates on the table in a question, and the sentence they complete. */
export function plates(s: S.Session): readonly S.Card[] {
  const p = s.phase;
  return p.k === 'predict' || p.k === 'cause' || p.k === 'experiment' ? p.cards : p.k === 'whatif' ? p.cards ?? [] : p.k === 'cross' ? p.prompt?.cards ?? [] : [];
}
