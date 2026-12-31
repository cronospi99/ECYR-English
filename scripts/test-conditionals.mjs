#!/usr/bin/env node
/** Conditionals prototype (river map): explores every state of the three difficulties (and the three
 *  hard cases) and checks the rules, the sentences and the play-through logic. npm run test:conditionals */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const load = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const { createRules, stateKey, wayKey, total } = await load('rules.ts');
const { RIVER } = await load('maps/river.ts');
const T = await load('sentences.ts');
const S = await load('session.ts');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL', m); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Own shortest-path search, independent of the one inside the engine. */
function search(r, from) {
  const dist = new Map([[stateKey(from), 0]]), seen = new Map([[stateKey(from), from]]), edges = new Map();
  const open = [[0, stateKey(from)]];
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [d, k] = open.pop();
    if (d > dist.get(k)) continue;
    const s = seen.get(k);
    const next = r.moves(s);
    edges.set(k, next.map((m) => stateKey(m.to)));
    for (const m of next) {
      const nk = stateKey(m.to);
      if (d + m.cost < (dist.get(nk) ?? Infinity)) { dist.set(nk, d + m.cost); seen.set(nk, { ...m.to, tides: 0 }); open.push([d + m.cost, nk]); }
    }
  }
  return { dist, seen, edges };
}
const allLoads = [];
for (let X = 0; X <= 3; X++) for (let Y = 0; Y <= 3; Y++) for (let Z = 0; Z <= 3; Z++) allLoads.push({ X, Y, Z });

/** name, difficulty, case, expected optimum, best per way, crossings with 2 / 3 seats */
const LEVELS = [
  ['easy', 'easy', 0, 9, { '-G': 9, '--': 12 }, [5, 5]],
  ['medium', 'medium', 0, 11, { RG: 11, '-G': 13, 'R-': 15, '--': 20 }, [9, 5]],
  ['hard case 1', 'hard', 0, 13, { '-G': 13, 'R-': 15, '--': 20 }, [9, 5]],
  ['hard case 2', 'hard', 1, 11, { 'R-': 11 }, [null, 3]],
  ['hard case 3', 'hard', 2, 10, { 'R-': 10, '-G': 11, '--': 16 }, [7, 3]],
];

for (const [name, d, variant, best, ways, trips] of LEVELS) {
  const r = createRules(RIVER, d, variant);
  const { dist, seen, edges } = search(r, r.initial());
  ok(seen.size === r.states().length, `${name}: state count matches`);

  // no state without a way out (untying the rope included)
  const good = new Set([...seen].filter(([, s]) => r.isWon(s)).map(([k]) => k));
  for (let grew = true; grew;) {
    grew = false;
    for (const [k, to] of edges) if (!good.has(k) && to.some((x) => good.has(x))) { good.add(k); grew = true; }
  }
  const stuck = [...seen.keys()].filter((k) => !good.has(k));
  ok(stuck.length === 0, `${name}: no dead ends (${stuck.slice(0, 3).join(' ; ')})`);

  const got = {};
  for (const [k, s] of seen) if (r.isWon(s)) got[wayKey(s)] = Math.min(got[wayKey(s)] ?? Infinity, dist.get(k));
  console.log(`${name}: ${seen.size} states, ${stuck.length} dead ends, best ${r.optimum}, per way ${JSON.stringify(got)}, crossings 2/3 seats ${r.crossings('base')}/${r.crossings('reinforced')}`);
  ok(r.optimum === best, `${name}: optimum ${best}`);
  ok(Object.keys(got).length === Object.keys(ways).length && Object.entries(ways).every(([w, n]) => got[w] === n), `${name}: ways ${JSON.stringify(ways)}`);
  ok(same(r.ways(), Object.keys(got).sort()), `${name}: rules.ways()`);
  ok(same([r.crossings('base'), r.crossings('reinforced')], trips), `${name}: crossings ${trips}`);
  ok(r.stars(r.optimum) === 3 && r.stars(r.optimum + 40) === 1, `${name}: stars`);
  if (name === 'hard case 1') ok(r.stars(15) === 2, 'case 1: the strong raft gets 2 stars');
  if (name === 'hard case 3') ok(r.stars(11) === 2, 'case 3: the guide rope gets 2 stars');

  // the rowing rule: Z has both hands busy, X rows
  const ready = { ...r.initial(), vars: { ...r.initial().vars, current: 'slow' } };
  ok(r.trip(ready, { X: 0, Y: 0, Z: 1 }).kind === 'nobody-rows', `${name}: a fuel carrier alone does not move`);
  ok(['ok', 'bankfire'].includes(r.trip(ready, { X: 1, Y: 0, Z: 0 }).kind), `${name}: a lamp carrier can row`);
  ok(r.trip(ready, { X: 1, Y: 0, Z: 1 }).kind === 'flare', `${name}: lamp + fuel flares`);

  let rewinds = 0, rushes = 0, recalls = 0;
  for (const s of seen.values()) {
    if (r.isWon(s)) continue;
    const offered = r.offer(s);
    const shown = [...offered, ...(r.canBoard(s) ? ['board'] : [])];
    ok(shown.length >= 1 && shown.length <= 4, `${name}: ${shown.length} options at ${stateKey(s)}`);
    ok(shown.some((o) => r.useful(s).includes(o)), `${name}: no useful option at ${stateKey(s)} (${shown})`);
    ok(r.actions(s).every((a) => offered.includes(a.id)), `${name}: an action is hidden at ${stateKey(s)}`);

    for (const a of r.actions(s)) {
      const res = r.apply(s, a.id);
      ok(!!T.ACTIONS[a.id].out[res.outcome], `${name}: sentences for ${a.id}:${res.outcome}`);
      const base = { ...S.newSession(d, seeded(7), { variant }), state: { ...s, tides: 5 }, offered };
      const asked = S.chooseCondition(base, a.id, seeded(11));
      ok(asked.phase.k === 'predict' && asked.phase.cards.map((c) => c.kind).sort().join() === 'bad,no,yes', `${name}: cards of ${a.id}`);
      const bad = asked.phase.cards.findIndex((c) => c.kind === 'bad');
      const jam = S.predict(asked, bad);
      ok(same(jam.state, base.state) && jam.phase.k === 'predict', `${name}: a wrong form costs nothing (${a.id})`);
      ok(jam.review[0].right.includes(asked.phase.cards[bad].fix.en), `${name}: the notebook corrects the same sentence (${a.id})`);
      const wrong = S.predict(asked, asked.phase.cards.findIndex((c) => c.kind === 'no'));
      ok(wrong.state.tides === 5 + a.cost && wrong.phase.crossed && wrong.review.length === 1, `${name}: false prediction runs ${a.id}`);
      // replay: what was right once runs with one tap; what failed is asked again
      const right = S.predict(asked, asked.phase.cards.findIndex((c) => c.kind === 'yes'));
      const again = S.chooseCondition({ ...base, quick: true, known: right.known }, a.id, seeded(1));
      ok(again.phase.k !== 'predict' && same(again.state, right.state), `${name}: one tap on replay (${a.id})`);
      ok(S.chooseCondition({ ...base, quick: true, known: jam.known }, a.id, seeded(1)).phase.k === 'predict', `${name}: failed ones are asked again`);
      if (d === 'hard' && res.stumble) {
        const why = S.explain(wrong, seeded(3));
        ok(why.phase.k === 'cause' && why.phase.cards.map((c) => c.kind).sort().join() === 'bad,no,yes', `cause cards of ${a.id}`);
        const no = S.answerCause(why, why.phase.cards.findIndex((c) => c.kind === 'no'));
        ok(same(no.state, why.state), 'a false cause does not rewind');
        const back = S.answerCause(no, no.phase.cards.findIndex((c) => c.kind === 'yes'), seeded(2));
        ok(same(back.state, base.state), `rewind restores ${a.id} exactly`);
        rewinds++;
      }
    }
    if (r.canBoard(s)) {
      const boarded = { ...S.newSession(d, seeded(7), { variant }), experimented: true, state: { ...s, tides: 3 }, crossing: { from: { ...s, tides: 3 }, mishaps: 0, tries: 3, clean: 3 } };
      // three clean crossings: the rest can be sent over, paying the best route
      const route = r.ferry(s);
      const ferrying = { ...boarded, phase: { k: 'cross', load: { X: 0, Y: 0, Z: 0 } } };
      ok(S.canRush(ferrying) === !!route, `${name}: rush only when it can finish`);
      ok(!!S.hint(ferrying) === !route, `${name}: hint only when this raft cannot finish`);
      if (route) {
        const done = S.rush(ferrying);
        ok(r.isWon(done.state) && done.state.tides === 3 + route.cost, `${name}: rush pays ${route.cost}`);
        rushes++;
      }
      for (const l of allLoads) {
        const kind = r.trip(s, l).kind;
        if (kind !== 'flare' && kind !== 'bankfire') continue;
        const base = { ...boarded, phase: { k: 'cross', load: l } };
        const burnt = S.cross(base);
        ok(burnt.state.tides === 4 && same(burnt.state.far, s.far) && burnt.burnt, `${kind} costs one tide and nobody moves`);
        if (d !== 'hard') continue;
        const why = S.explain(burnt, seeded(5));
        const back = S.answerCause(why, why.phase.cards.findIndex((c) => c.kind === 'yes'), seeded(2));
        ok(same(back.state, base.state) && back.burnt === false && back.crossing.mishaps === 0, `rewind after ${kind}`);
        rewinds++;
      }
      if (d === 'hard') {
        const first = r.moves(s).find((m) => m.load);
        if (first && r.inPreparation(s)) {
          const gone = S.cross({ ...boarded, asked: ['out', 'back-alone', 'back-with'], phase: { k: 'cross', load: first.load } });
          if (!r.isWon(gone.state)) {
            const home = S.recall(gone);
            ok(S.canRecall(gone) && same(home.state, { ...s, tides: 3 }), `${name}: everyone can be called back`);
            recalls++;
          }
        }
      }
    }
  }
  if (d === 'hard') console.log(`  rewinds ${rewinds}, rushes ${rushes}, recalls ${recalls}`);

  // follow the best route through the whole session logic, then play at random
  for (let game = 0; game < 50; game++) {
    const rnd = seeded(100 + game);
    const perfect = game === 0;
    let g = S.newSession(d, rnd, { variant });
    for (let steps = 0; steps < 1500; steps++) {
      const p = g.phase, pick = (n) => Math.floor(rnd() * n);
      const card = (cards) => (perfect ? cards.findIndex((c) => c.kind === 'yes') : pick(cards.length));
      if (p.k === 'end') {
        if (!p.epilogue || p.epilogue.solved) break;
        g = S.answerEpilogue(g, card(p.epilogue.cards));
      } else if (p.k === 'plan') {
        const opts = [...g.offered, ...(r.canBoard(g.state) ? ['board'] : [])];
        const u = r.useful(g.state);
        const o = perfect || rnd() < 0.4 ? opts.find((x) => u.includes(x)) : opts[pick(opts.length)];
        if (!perfect && S.canAsk(g) && rnd() < 0.1) g = S.openWhatIf(g);
        else g = o === 'board' ? S.goToRaft(g, rnd) : S.chooseCondition(g, o, rnd);
      } else if (p.k === 'predict') g = S.predict(g, card(p.cards));
      else if (p.k === 'feedback') g = !perfect && S.canExplain(g) && rnd() < 0.5 ? S.explain(g, rnd) : S.proceed(g, rnd);
      else if (p.k === 'cause') g = rnd() < 0.2 ? S.skipCause(g, rnd) : S.answerCause(g, card(p.cards), rnd);
      else if (p.k === 'experiment') g = !p.ran ? S.runExperiment(g) : p.solved ? S.nextExperiment(g, rnd) : S.answerExperiment(g, card(p.cards));
      else if (p.k === 'whatif') {
        if (!p.pick) { const c = S.whatIfChoices(g); const id = c[pick(c.length)]; ok(!!S.whatIfFacts(g, id)[0], 'facts'); g = S.pickWhatIf(g, id, rnd); }
        else g = p.shown ? S.closeWhatIf(g) : S.answerWhatIf(g, card(p.cards));
      } else if (p.k === 'cross') {
        if (p.prompt) g = S.answerTrip(g, card(p.prompt.cards));
        else {
          const next = r.moves(g.state).filter((m) => m.load);
          const route = next.find((m) => m.cost + r.togo(m.to) === r.togo(g.state));
          if (!perfect && S.canRush(g) && rnd() < 0.3) { g = S.rush(g); continue; }
          if (!perfect && S.canRecall(g) && rnd() < 0.05) { g = S.recall(g); continue; }
          const l = perfect ? route?.load : rnd() < 0.5 ? (route ?? next[0])?.load : allLoads[pick(allLoads.length)];
          if (!l) g = r.inPreparation(g.state) ? S.backToPlan(g, rnd) : S.recall(g);
          else {
            const set = S.setLoad(g, l);
            const sent = S.cross(set, rnd);
            g = sent === set ? (next.length ? S.cross(S.setLoad(g, next[0].load), rnd) : S.backToPlan(g, rnd)) : sent;
            if (!perfect && rnd() < 0.05 && S.canUndoTrip(g)) g = S.undoTrip(g);
          }
        }
      }
    }
    if (perfect) ok(g.phase.k === 'end' && g.state.tides === r.optimum && g.firstTry === g.sentences, `${name}: best play ends with ${r.optimum} (${g.phase.k}, ${g.state.tides})`);
    else if (g.phase.k !== 'end') ok(Number.isFinite(r.togo(g.state)), `${name}: random game ${game} not stuck (${g.phase.k})`);
    ok(total(g.state.far) <= total(r.def.people), `${name}: head count`);
  }
}

// sentences: different ideas, reasons and fixes; the true card cannot be told by its length
let longest = 0, shortest = 0, combos = 0, unless = 0;
const trio = (t, name, list = [t.yes, t.no]) => {
  ok(t.bad.length === 2, `two wrong forms: ${name}`);
  ok(new Set([...list, ...t.bad].map((l) => l.es)).size === 2 + t.bad.length, `two cards share an idea: ${name}`);
  for (const b of t.bad) {
    ok(b.why.every(Boolean) && b.fix.en && b.fix.en !== b.en, `reason and fix: ${name}`);
    const lens = [t.yes.en.length, t.no.en.length, b.en.length];
    const ratio = b.en.length / t.yes.en.length;
    ok(ratio > 0.55 && ratio < 1.75, `lengths too different (${ratio.toFixed(2)}): ${name} "${b.en}"`);
    combos++;
    if (lens[0] > Math.max(lens[1], lens[2])) longest++;
    if (lens[0] < Math.min(lens[1], lens[2])) shortest++;
  }
};
for (const [id, a] of Object.entries(T.ACTIONS)) {
  ok(a.cond.en.startsWith('If we '), `condition of ${id} starts with "If we"`);
  for (const [k, v] of Object.entries(a.out)) trio(v, `${id}:${k}`);
}
console.log(`true card: longest in ${longest}/${combos}, shortest in ${shortest}/${combos}`);
ok(longest > 0 && shortest > 0 && longest / combos < 0.6 && shortest / combos < 0.6, 'length does not give the answer away');
for (const k of ['planks', 'raft', 'flare', 'bankfire']) for (const how of ['cross-bridge', 'untie-rope', 'trip']) trio(T.cause(k, how), `cause ${k}`);
const gapOk = (g, name) => ok(g.frame.en.includes('___') && new Set([g.yes, ...g.others.map((o) => o.text)]).size === 3 && g.others.every((o) => o.why.every(Boolean)), name);
for (const d of ['easy', 'medium', 'hard']) for (const e of T.experiments(d)) gapOk(e, `law ${e.id}`);
for (const d of ['medium', 'hard']) for (const s of ['out', 'back-alone', 'back-with']) gapOk(T.tripPrompt(s, d), `trip ${s}`);
for (const x of [...T.experiments('medium').map((e) => e.frame.en), T.tripPrompt('back-alone', 'medium').frame.en]) if (/unless/i.test(x)) unless++;
ok(unless >= 3, `"unless" is practised ${unless} times in medium`);
for (const reinforced of [true, false]) for (const guide of [true, false]) for (const burnt of [true, false]) for (const neededRaft of [true, false])
  T.epilogue({ reinforced, guide, burnt, neededRaft }).forEach((g) => gapOk(g, 'epilogue'));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
