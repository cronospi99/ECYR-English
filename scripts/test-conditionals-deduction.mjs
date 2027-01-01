#!/usr/bin/env node
/** Deduction: the engine of possible worlds, the six cases and the session, without a browser. npm run test:conditionals-deduction */
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals/modes', f));
const W = await at('worlds.ts');
const D = await at('deduction/index.ts');
const { CASES, LEVEL, SLIPS, START, caseRules, casesOf } = D;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 40) console.log('  FAIL', m); } };
const began = performance.now();
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

/* ---------- 1. the engine, also with the shapes of the modes to come ---------- */
{
  const vars = { a: ['1', '2', '3'], b: ['1', '2', '3'] }, is = W.about(vars);
  const ws = W.worldsOf({ vars, base: [W.different('a', 'b')] });
  ok(ws.length === 6, 'different');
  const c1 = { id: 'c1', holds: W.not(is({ a: '1' })) }, c2 = { id: 'c2', holds: is({ b: ['1', '2'] }) }, c3 = { id: 'c3', holds: W.when(is({ a: '2' }), is({ b: '1' })) };
  ok(W.certainty(ws, is({ a: '1' })) === 'might' && W.certainty(W.left(ws, [c1]), is({ a: '1' })) === 'cant', 'certainty');
  ok(W.certainty(W.left(ws, [c1]), W.not(is({ a: '1' }))) === 'must', 'must');
  ok(W.relevant(W.left(ws, [c1]), [c1, c2]).map((c) => c.id).join() === 'c2', 'relevant');
  ok(W.proofs(ws, [c1, c2, c3], is({ a: '1' })).map((g) => g.map((c) => c.id).join()).join('|') === 'c1', 'proofs');
  ok(!W.solved(ws) && W.solved([ws[0]]) && W.solved(ws.filter(is({ a: '1' })), ['a']), 'solved');
  ok(W.example(ws, is({ a: '1' }), false).a !== '1' && !W.example(ws, is({ a: ['1', '2', '3'] }), false), 'example');
  // Testimony: one liar; Ann says "Bob lies", Bob says "Cid lies", Cid says "Ann and Bob lie".
  const T = { ann: ['honest', 'liar'], bob: ['honest', 'liar'], cid: ['honest', 'liar'] }, h = W.about(T), lies = (k) => h({ [k]: 'liar' });
  const says = (k, p) => W.when(h({ [k]: 'honest' }), p, W.not(p));
  const told = W.worldsOf({ vars: T, base: [says('ann', lies('bob')), says('bob', lies('cid')), says('cid', W.all(lies('ann'), lies('bob')))] });
  ok(told.length === 1 && told[0].bob === 'honest', 'witnesses fit in the engine');
  // Balance and Sequence: places in an order.
  const O = { pump: [1, 2, 3], crate: [1, 2, 3], wheel: [1, 2, 3] };
  const order = W.worldsOf({ vars: O, base: [W.different('pump', 'crate', 'wheel'), (w) => w.pump > w.crate, (w) => w.crate > w.wheel] });
  ok(order.length === 1 && order[0].pump === 3, 'orders fit in the engine');
}

/* ---------- 2. the cases ---------- */
const SIZE = { easy: [4, 8], medium: [9, 20], hard: [20, 60] };
const FORMS = { easy: ['present'], medium: ['past'], hard: ['continuous', 'passive'] };
for (const level of ['easy', 'medium', 'hard']) ok(casesOf(level).length === 2, `two cases ${level}`);
ok(new Set(CASES.map((c) => c.id)).size === 6, 'six ids');
for (const def of CASES) {
  const r = caseRules(def.id), n = def.id, [lo, hi] = SIZE[def.level];
  ok(r.start.length >= lo && r.start.length <= hi, `${n} ${r.start.length} worlds`);
  const end = W.left(r.start, def.clues);
  ok(end.length === 1 && W.equals(def.solution)(end[0]), `${n} one solution`);
  for (const c of def.clues) {
    ok(W.left(r.start, def.clues.filter((x) => x !== c)).length > 1, `${n} ${c.id} is not needed`);
    ok(W.left(r.start, [c]).length > 1, `${n} ${c.id} solves it alone`);
    ok(c.says.length >= 2 && c.says.length <= 4 && c.says.every((p) => r.prop(p)), `${n} ${c.id} topics`);
    // Some of its topics are proved with it.
    ok(c.says.some((p) => W.proofs(r.start, def.clues, r.prop(p).holds).some((g) => g.includes(c))), `${n} ${c.id} talks about something else`);
  }
  // What is told at the start matters too.
  for (const k of def.known) if (k.holds) ok(W.worldsOf({ vars: def.vars, base: def.known.filter((x) => x !== k).flatMap((x) => x.holds ?? []) }).length > r.start.length, `${n} ${k.id} says nothing`);
  ok(def.props.every((p) => FORMS[def.level].includes(p.grammar)) && FORMS[def.level].includes(def.grammar), `${n} grammar of the level`);
  for (const f of FORMS[def.level]) ok(def.props.some((p) => p.grammar === f), `${n} without ${f}`);
  ok(new Set(def.props.map((p) => p.id)).size === def.props.length && def.props.every((p) => def.clues.some((c) => c.says.includes(p.id))), `${n} every statement can be reached`);
  ok(def.props.every((p) => W.certainty(r.start, p.holds) === 'might'), `${n} something is known before looking`);
  for (const d of def.decoys) {
    ok(r.start.some(W.equals(d)) && !W.equals(d)(def.solution), `${n} decoy is a possible world`);
    ok(def.clues.some((c) => !c.holds(d)), `${n} decoy is not ruled out`);
  }
  ok(!W.equals(def.decoys[0])(def.decoys[1]), `${n} same decoys`);

  // Every position: any set of clues seen, any notebook. Nothing has to be guessed and nothing gets stuck.
  const key = (s) => `${[...s.seen].sort()}|${[...s.opened].sort()}|${s.facts.map((f) => f.prop).sort()}`;
  const seen = new Map([[key(START), START]]), queue = [START];
  let mights = 0;
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i], next = [];
    ok(Number.isFinite(r.togo(s)), `${n} stuck at ${key(s)}`);
    ok(r.notebook(s).some(W.equals(def.solution)), `${n} the notebook loses the answer`);
    ok(r.known(s).every((w) => r.notebook(s).some(W.equals(w))), `${n} the notebook says more than the clues`);
    ok(r.ready(s) || r.best(s), `${n} nothing to say at ${key(s)}`);
    for (const c of def.clues) {
      if (!r.isOpen(s, c)) {
        ok(W.certainty(r.known(s), r.prop(c.lead).holds) === 'might', `${n} the reason to look at ${c.id} is not a "might"`);
        const v = r.judge(s, c.lead, 'might');
        ok(v.opens === c.id && v.gain === 'lead', `${n} ${c.id} does not open`);
        next.push(r.apply(s, c.lead, v));
      } else if (!s.seen.includes(c.id)) next.push(r.look(s, c.id));
    }
    for (const p of def.props) {
      const truth = W.certainty(r.known(s), p.holds);
      if (truth === 'might' && !def.clues.some((c) => c.lead === p.id)) mights++;
      for (const say of ['must', 'might', 'cant']) {
        const v = r.judge(s, p.id, say), to = r.apply(s, p.id, v);
        const kind = say === truth ? 'right' : say === 'might' && truth === 'must' ? 'under' : truth === 'might' ? 'over' : 'against';
        ok(v.kind === kind && v.cost === (kind === 'right' || kind === 'under' ? 1 : 2), `${n} ${p.id} ${say}: ${v.kind}, ${v.cost}`);
        if (kind === 'over') ok(v.world && r.known(s).some(W.equals(v.world)) && p.holds(v.world) === (say === 'cant') && (!W.equals(v.world)(def.solution) || r.known(s).filter((w) => p.holds(w) === (say === 'cant')).length === 1), `${n} ${p.id} counterexample`);
        else ok(!v.world, `${n} counterexample without need`);
        if (truth !== 'might') ok(v.proof.length > 0 && v.proof.every((c) => s.seen.includes(c)) && W.certainty(W.left(r.start, v.proof.map(r.clue)), p.holds) === truth, `${n} ${p.id} proof`);
        if (kind !== 'right') ok(key(to) === key(s) && to.tides === s.tides + v.cost, `${n} a mistake moves something`);
      }
      const v = r.judge(s, p.id, truth);
      if (v.gain === 'fact') next.push(r.apply(s, p.id, v));
    }
    for (const t of next) if (!seen.has(key(t))) { const clean = { ...t, tides: 0 }; seen.set(key(t), clean); queue.push(clean); }
  }
  ok(mights > 0, `${n} "might" only for looking`);

  // The best ways to solve it: all of them use the three degrees, and there is more than one order.
  const routes = [];
  const walk = (from, said) => {
    const s = r.lookAround(from);
    if (r.ready(s)) { routes.push(said); return; }
    for (const x of r.plays(s)) if (1 + r.togo(r.play(s, x)) === r.togo(s)) walk(r.play(s, x), [...said, x]);
  };
  walk(START, []);
  const text = new Set(routes.map((q) => q.map((x) => `${x.say} ${x.prop}`).join(', '))), firsts = new Set(routes.map((q) => q[0].prop));
  ok(text.size >= 2 && firsts.size >= 2, `${n} only ${text.size} orders`);
  // The conclusion itself is always a "must"; some best route also has one before it.
  for (const q of routes) for (const say of ['might', 'cant']) ok(q.some((x) => x.say === say), `${n} a best route without ${say}`);
  ok(routes.some((q) => q.some((x) => x.say === 'must')), `${n} "must" only in the conclusion`);
  ok(routes.every((q) => q.length + 1 === r.optimum), `${n} optimum`);
  ok(r.stars(r.optimum) === 3 && r.stars(r.optimum + 20) === 1, `${n} stars`);
  console.log(`${n} (${def.level}): ${r.start.length} worlds, ${def.clues.length} clues, ${def.props.length} statements, ${seen.size} positions, optimum ${r.optimum}, ${text.size} orders`);
  console.log(`   ${[...text][0]}, conclusion`);
}

/* ---------- 2b. the texts ---------- */
{
  const T = await at('deduction/sentences.ts');
  const full = (l) => !!l?.en?.trim() && !!l?.es?.trim();
  const same = (obj, ids) => Object.keys(obj).sort().join() === [...ids].sort().join();
  const SAYS = ['must', 'might', 'cant'];
  ok(same(T.CASE_TEXT, CASES.map((c) => c.id)), 'texts: one per case');
  ok(Object.values(T.MESSAGES).every(full), 'texts: messages');
  for (const def of CASES) {
    const t = T.caseText(def.id), n = def.id;
    ok([t.title, t.question, t.closing].every(full), `${n} title, question, closing`);
    for (const [name, table, ids] of [['known', t.known, def.known.map((k) => k.id)], ['clues', t.clues, def.clues.map((c) => c.id)], ['leads', t.leads, def.clues.filter((c) => c.lead).map((c) => c.id)]])
      ok(same(table, ids) && Object.values(table).every(full), `${n} texts of ${name}`);
    ok(same(t.vars, Object.keys(def.vars)), `${n} texts of vars`);
    for (const [k, values] of Object.entries(def.vars)) ok(full(t.vars[k]?.name) && same(t.vars[k].values, values) && Object.values(t.vars[k].values).every(full), `${n} values of ${k}`);
    ok(same(t.props, def.props.map((p) => p.id)), `${n} texts of props`);
    for (const p of def.props) {
      ok(t.props[p.id].g === p.grammar, `${n} ${p.id} grammar`);
      const right = SAYS.map((s) => T.claimLine(n, p.id, s));
      ok(right.every(full) && new Set(right.map((l) => l.en)).size === 3, `${n} ${p.id} cards`);
      for (const say of SAYS) for (const slip of SLIPS[p.grammar].filter((x) => x !== 'mustnt' || say === 'cant')) {
        const bad = T.slipLine(n, p.id, say, slip);
        ok(full(bad) && bad.why.every(Boolean) && bad.fix.en === T.claimLine(n, p.id, say).en, `${n} ${p.id} ${say} ${slip}`);
        ok(!right.some((l) => l.en === bad.en), `${n} ${p.id} ${say} ${slip} is a right sentence`);
      }
    }
    const ends = [0, 1, 2].map((i) => T.endingLine(n, i));
    ok(t.endings.every((e) => e.g === def.grammar) && ends.every(full) && new Set(ends.map((l) => l.en)).size === 3, `${n} conclusions`);
    for (const slip of SLIPS[def.grammar].filter((x) => x !== 'mustnt')) {
      const bad = T.slipLine(n, null, 'must', slip);
      ok(full(bad) && bad.fix.en === ends[0].en && !ends.some((l) => l.en === bad.en), `${n} conclusion ${slip}`);
    }
  }
}

/* ---------- 3. the session ---------- */
/** Plays as told: picks the card with this certainty. */
const say = (s, clue, prop, want, rnd) => {
  let n = D.choose(D.look(s, clue), prop, rnd);
  ok(n.phase.k === 'claim' && n.phase.cards.length === 4 && n.phase.cards.filter((c) => c.slip).length === 1, `cards of ${prop}`);
  return D.answer(n, n.phase.cards.findIndex((c) => !c.slip && c.say === want));
};
for (const def of CASES) {
  const rnd = random(7), r = caseRules(def.id);
  let s = freeze(D.newSession(def.id));
  // Following the help with the right certainty gives the optimum and three stars.
  for (let h = D.hint(s), i = 0; h !== 'conclude' && i < 20; h = D.hint(s), i++) {
    for (const c of def.clues) s = freeze(D.look(s, c.id));
    h = D.hint(s);
    s = freeze(say(s, h.look, h.prop, W.certainty(r.known(D.look(s, h.look).state), r.prop(h.prop).holds), rnd));
    ok(s.phase.k === 'result' && s.phase.verdict.kind === 'right' && s.phase.verdict.gain !== 'none', `${def.id} the help wastes a tide`);
  }
  ok(D.canConclude(s), `${def.id} ready`);
  const book = D.notebook(s);
  ok(Object.values(book.options).every((v) => v.length === 1) && book.lines.every((l) => l.proof.length), `${def.id} notebook`);
  s = freeze(D.openConclusion(s, rnd));
  ok(s.phase.k === 'conclude' && s.phase.cards.length === 4, `${def.id} conclusion cards`);
  const wrong = D.conclude(s, s.phase.cards.findIndex((c) => c.ending === 1));
  ok(wrong.phase.wrong?.proof.length && wrong.state.tides === s.state.tides + 2 && wrong.phase.k === 'conclude', `${def.id} wrong conclusion`);
  s = D.conclude(s, s.phase.cards.findIndex((c) => c.ending === 0 && !c.slip));
  ok(s.phase.k === 'end' && s.phase.stars === 3 && s.state.tides === r.optimum && s.firstTry === s.sentences && !s.review.length, `${def.id} perfect game`);
  ok(D.look(s, def.clues[0].id) === s && D.undo(s) === s && D.hint(s) === null, `${def.id} the end is the end`);
}
// Players who try anything: the accounts always add up, and they can always finish.
let games = 0, plays = 0;
for (const def of CASES) for (let seed = 1; seed <= 150; seed++) {
  const rnd = random(seed * 31), pick = (l) => l[Math.floor(rnd() * l.length)], r = caseRules(def.id);
  let s = freeze(D.newSession(def.id)), i = 0;
  for (; s.phase.k !== 'end' && i < 4000; i++) {
    const p = s.phase, before = s.state.tides;
    if (p.k === 'claim') { s = D.answer(s, Math.floor(rnd() * 4)); ok(s.state.tides - before <= 2, 'price'); }
    else if (p.k === 'conclude') s = D.conclude(s, Math.floor(rnd() * 4));
    else if (D.canConclude(s) && rnd() < 0.5) s = D.openConclusion(s, rnd);
    else if (p.k === 'clue' && p.topics.length && rnd() < 0.7) s = D.choose(s, pick(p.topics), rnd);
    else if (D.canUndo(s) && rnd() < 0.05) {
      const back = D.undo(s);
      ok(back.state.tides === s.history.at(-1).tides && back.history.length === s.history.length - 1 && back.state.seen.every((c) => r.isOpen(back.state, r.clue(c))), 'undo');
      s = back;
    } else s = rnd() < 0.1 ? D.back(s) : D.look(s, pick(def.clues).id);
    freeze(s);
    if (s.phase.k === 'claim' && s.phase.slip) ok(SLIPS[r.prop(s.phase.prop).grammar].includes(s.phase.slip) && D.back(s) === s, 'a jammed sentence has to be finished');
    plays++;
  }
  ok(s.phase.k === 'end' && s.state.tides >= r.optimum && s.firstTry <= s.sentences, `${def.id} seed ${seed} does not finish`);
  ok(JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s), 'can be saved');
  if (LEVEL[def.level].undos !== null) ok(s.undosLeft >= 0 && s.undosLeft <= LEVEL[def.level].undos, 'undos');
  games++;
}
console.log(`session: ${games} games with random players, ${plays} steps`);
{
  // "Less than is known" is true, costs one tide and shows the clues that say more.
  const rnd = random(3);
  let s = D.newSession('lamp');
  s = D.look(D.look(s, 'dry-glass'), 'shut-door');
  const weak = say(s, 'shut-door', 'lamp-empty', 'might', rnd);
  ok(weak.phase.verdict.kind === 'under' && weak.phase.verdict.proof.sort().join() === 'dry-glass,shut-door' && weak.state.tides === 1 && !weak.state.facts.length, 'under');
  const over = say(D.newSession('lamp'), 'dry-glass', 'lamp-empty', 'must', rnd);
  ok(over.phase.verdict.kind === 'over' && over.phase.verdict.world.fault === 'open' && over.state.tides === 2, 'over');
  ok(D.look(D.newSession('lamp'), 'level-raft').phase.locked && !D.look(D.newSession('lamp'), 'level-raft').state.seen.length, 'out of sight');
}
console.log(`conditionals deduction: ${pass} passed, ${fail} failed, ${((performance.now() - began) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
