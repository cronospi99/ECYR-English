/* Screen state machine and feedback cues of the conditionals game. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const load = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const F = await load('ui/flow.ts');
const { cuesFor, scoreState } = await load('ui/cues.ts');
const S = await load('session.ts');

let passed = 0, failed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error('FAIL', msg); } };
const run = (...events) => events.reduce(F.flowReducer, F.initialFlow);
const target = { difficulty: 'easy', variant: 0, quick: false };
const play = [{ type: 'play' }, { type: 'choose', target }, { type: 'doorDone' }];

ok(run({ type: 'play' }).screen === 'levels', 'title -> levels');
ok(run({ type: 'choose', target }).screen === 'title', 'cannot choose from the title');
ok(run({ type: 'play' }, { type: 'choose', target }).screen === 'opening', 'door opens');
ok(run(...play).screen === 'game' && run(...play).run === 1, 'door done -> game, one deal');
ok(run({ type: 'play' }, { type: 'hard' }).cases, 'hard shows the cases');
ok(!run({ type: 'play' }, { type: 'hard' }, { type: 'escape' }, { type: 'play' }).cases, 'cases hidden again');
ok(run(...play, { type: 'escape' }).overlays.join() === 'pause', 'Esc pauses');
ok(run(...play, { type: 'escape' }, { type: 'escape' }).overlays.length === 0, 'Esc resumes');
ok(run(...play, { type: 'blur' }, { type: 'blur' }).overlays.join() === 'pause', 'blur pauses once');
ok(run({ type: 'blur' }).overlays.length === 0, 'blur outside the game does nothing');
ok(run(...play, { type: 'pause' }, { type: 'open', overlay: 'settings' }, { type: 'escape' }).overlays.join() === 'pause', 'settings closes back to pause');
ok(run({ type: 'open', overlay: 'notebook' }).overlays.length === 0, 'no notebook on the title');
ok(F.isPaused(run(...play, { type: 'open', overlay: 'notebook' })), 'notebook stops the clock');

const fresh = run(...play, { type: 'pause' }, { type: 'restart', progress: false });
ok(fresh.run === 2 && !fresh.overlays.length, 'restart without progress: no question');
const ask = run(...play, { type: 'pause' }, { type: 'restart', progress: true });
ok(ask.run === 1 && F.top(ask) === 'confirm' && ask.confirm === 'restart', 'restart with progress asks');
ok(F.flowReducer(ask, { type: 'close' }).overlays.join() === 'pause' && F.flowReducer(ask, { type: 'close' }).run === 1, 'no -> back to pause');
ok(F.flowReducer(ask, { type: 'confirm' }).run === 2, 'yes -> new deal');
const leave = run(...play, { type: 'pause' }, { type: 'leave', progress: true }, { type: 'confirm' });
ok(leave.screen === 'levels' && leave.target === null, 'leave -> levels');
ok(run(...play, { type: 'confirm' }).screen === 'game', 'confirm without a question does nothing');

const won = run(...play, { type: 'win' });
ok(won.screen === 'victory' && !F.isPaused(won), 'win');
const again = F.flowReducer(won, { type: 'again', target: { ...target, difficulty: 'medium' } });
ok(again.screen === 'game' && again.run === 2 && again.target.difficulty === 'medium', 'next level');
ok(F.flowReducer(won, { type: 'exitVictory' }).screen === 'levels', 'victory -> levels');
ok(run({ type: 'win' }).screen === 'title', 'cannot win from the title');

// every screen can always get back to the title or a game
let states = [F.initialFlow];
const seen = new Set();
const events = [...play, { type: 'hard' }, { type: 'pause' }, { type: 'open', overlay: 'settings' }, { type: 'open', overlay: 'notebook' }, { type: 'close' },
  { type: 'escape' }, { type: 'blur' }, { type: 'restart', progress: true }, { type: 'restart', progress: false }, { type: 'leave', progress: true },
  { type: 'confirm' }, { type: 'win' }, { type: 'again', target }, { type: 'exitVictory' }];
while (states.length) {
  const f = states.pop();
  const key = JSON.stringify({ ...f, run: 0 });
  if (seen.has(key)) continue;
  seen.add(key);
  ok(f.screen !== 'game' || !!f.target, 'a game always has a target');
  ok(f.overlays.length <= 4 && new Set(f.overlays).size === f.overlays.length, 'no piled panels');
  ok((F.top(f) === 'confirm') === (f.confirm !== null) || f.overlays.includes('confirm'), 'confirm kind matches');
  if (f.overlays.length) ok(F.flowReducer(f, { type: 'escape' }).overlays.length === f.overlays.length - 1, 'Esc closes the top panel');
  states.push(...events.map((e) => F.flowReducer(f, e)));
}

// cues: play whole games taking any useful option and check what is announced
const names = new Set();
let n = 0;
const rnd = () => ((n = (n * 9301 + 49297) % 233280) / 233280);
for (const [d, v] of [['easy', 0], ['medium', 0], ['hard', 0], ['hard', 1], ['hard', 2]]) {
  for (let game = 0; game < 60; game++) {
    let s = S.newSession(d, rnd, { variant: v });
    for (let step = 0; step < 200 && s.phase.k !== 'end'; step++) {
      const p = s.phase, pick = (k) => Math.floor(rnd() * k);
      let next = s;
      if (p.k === 'plan') next = s.offered.length && (rnd() < 0.85 || !S.rules(s).canBoard(s.state)) ? S.chooseCondition(s, s.offered[pick(s.offered.length)], rnd) : rnd() < 0.2 && S.canAsk(s) ? S.openWhatIf(s) : S.goToRaft(s, rnd);
      else if (p.k === 'predict') next = S.predict(s, pick(p.cards.length));
      else if (p.k === 'feedback') next = S.canExplain(s) && rnd() < 0.5 ? S.explain(s, rnd) : S.proceed(s, rnd);
      else if (p.k === 'cause') next = S.answerCause(s, pick(p.cards.length), rnd);
      else if (p.k === 'experiment') next = !p.ran ? S.runExperiment(s) : p.solved ? S.nextExperiment(s, rnd) : S.answerExperiment(s, pick(p.cards.length));
      else if (p.k === 'whatif') next = !p.pick ? S.pickWhatIf(s, S.whatIfChoices(s)[0], rnd) : !p.shown ? S.answerWhatIf(s, pick(p.cards.length)) : S.closeWhatIf(s);
      else if (p.k === 'cross') {
        if (p.prompt) next = S.answerTrip(s, pick(p.prompt.cards.length));
        else if (S.canRush(s) && rnd() < 0.3) next = S.rush(s);
        else if (S.canRecall(s) && rnd() < 0.03) next = S.recall(s);
        else if (S.rules(s).inPreparation(s.state) && rnd() < 0.15) next = S.backToPlan(s, rnd);
        else {
          const k = ['X', 'Y', 'Z'].filter((x) => S.rules(s).here(s.state)[x] > p.load[x]);
          const seats = S.rules(s).seats(s.state), on = p.load.X + p.load.Y + p.load.Z;
          if (!on) ok(S.depart(s, rnd) === s, '0 on board: the button answers and no tide is spent');
          next = on < seats && k.length && (on === 0 || rnd() < 0.7) ? S.toggleRider(s, k[pick(k.length)], p.load[k[0]] ?? 0) : S.cross(s, rnd);
          if (next === s && on) next = S.setLoad(s, { X: 0, Y: 0, Z: 0 });
        }
      }
      const cues = cuesFor(s, next);
      cues.forEach((c) => names.add(c.name));
      for (const c of cues) if (c.name === 'actionOk') ok(typeof c.data.id === 'string', 'actionOk has an id');
      if (next.state.tides > s.state.tides) ok(cues.some((c) => c.name === 'tide'), 'spending tides is announced');
      if (next.history.length > s.history.length && p.k === 'predict') ok(cues.some((c) => c.name === 'actionOk' || c.name === 'flare' || c.name === 'raftSwept' || c.name === 'bridgeFalls'), 'a done action is announced');
      const st = scoreState(next);
      const took = next.history.length === s.history.length + 1 && p.k === 'predict';
      if (took && JSON.stringify(next.state.vars) !== JSON.stringify(s.state.vars)) ok(st.actions[st.actions.length - 1] !== undefined, 'the action is in force');
      if (next.history.length === 0) ok(st.actions.length === 0, 'no actions on a fresh board');
      ok(st.actions.length <= st.actionsDone && st.aboard.length <= 3, 'actions and riders');
      ok(st.across <= st.total && (st.flow === 'fast' || st.flow === 'slow'), 'score state');
      s = next;
    }
  }
}
for (const name of ['slot', 'jam', 'predictFalse', 'actionOk', 'board', 'unboard', 'cross', 'arrive', 'whatIf', 'rewind', 'tide']) ok(names.has(name), `cue never fired: ${name}`);

console.log(`conditionals flow: ${passed} passed, ${failed} failed, ${seen.size} screen states; cues: ${[...names].sort().join(' ')}`);
process.exit(failed ? 1 : 0);
