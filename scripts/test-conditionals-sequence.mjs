/* Sequence, The Tidal Lock: logic only. `node scripts/test-conditionals-sequence.mjs` runs every part in parallel;
   with the name of a part, only that one. */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..');
const IDS = ['maiden', 'homecoming', 'crates', 'silent', 'high-water', 'one-breath'];
const PARTS = ['machine', 'words', 'easy', ...IDS.map((id) => `min:${id}`), ...IDS.map((id) => `play:${id}`)];
const part = process.argv[2];

if (!part) {
  const t0 = Date.now();
  const all = await Promise.all(PARTS.map((p) => new Promise((done) => {
    let out = '';
    const c = spawn(process.execPath, [FILE, p], { cwd: ROOT });
    c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => (out += d));
    c.on('close', (code) => done({ code, out }));
  })));
  for (const r of all) process.stdout.write(r.out);
  const bad = all.filter((r) => r.code !== 0).length;
  console.log(`\n${PARTS.length} parts, ${bad} failed, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(bad ? 1 : 0);
}

const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const S = await jiti.import(path.join(ROOT, 'src/features/conditionals/modes/sequence/index.ts'));
let checks = 0, failed = 0;
const ok = (yes, what) => { checks++; if (!yes && ++failed <= 12) console.log(`  FAIL ${part}: ${what}`); };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pickOf = (rnd, list) => list[Math.floor(rnd() * list.length)];
const defOf = (id) => S.CASES.find((c) => c.id === id);

/* ---------- what each connector means, written again from the English and not from plan.ts ---------- */
/** When everything happens: [beat, place in the list]. */
function times(moves) {
  const start = new Map(), end = new Map(), said = new Map();
  let b = 0;
  moves.forEach((m, i) => {
    if (m.k === 'beat') { b++; for (const s of m.signals) said.set(s, [b, i]); for (const p of m.stopped) end.set(p, [b, i]); }
    else if (m.k === 'stop') end.set(m.step, [b, i]);
    else { start.set(m.step, [b, i]); if (!S.isProcess(m.step)) end.set(m.step, [b, i]); }
  });
  return { start, end, said };
}
const INF = [1e9, 1e9];
function means(moves, { say, step, of }) {
  const t = times(moves), from = t.start.get(step) ?? INF, to = t.end.get(step) ?? INF, mark = (S.isSignal(of) ? t.said.get(of) : t.end.get(of)) ?? INF;
  const soon = (x, y) => x[1] < y[1] || (x[1] === y[1] && x !== INF);
  if (say === 'before') return soon(to, t.start.get(of) ?? INF);
  if (say === 'after' || say === 'when') return soon(mark, from);
  if (say === 'as-soon-as') return soon(mark, from) && from[0] === mark[0];
  if (say === 'by-the-time') return mark === INF || soon(to, mark) || to[1] === mark[1];
  // until: it stops in the beat of the signal, or in the one it starts if the signal was already there
  return mark !== INF && to !== INF && soon(mark, to) && to[0] === Math.max(mark[0], from[0]);
}

if (part === 'machine') {
  const plant = { way: 'out', load: 'bathyscaphe', start: {}, selfStop: [] }, none = new Set(), on = (...x) => new Set(x);
  const lock = (o) => ({ ...S.startOf(plant), ...o }), fault = (l, id, run = none, p = plant) => S.act(lock(l), id, run, p).fault;
  ok(fault({ water: 0 }, 'open-outer') === 'surge' && fault({ water: 3 }, 'open-outer') === 'surge', 'unequal water hits');
  ok(!fault({ water: S.SEA }, 'open-outer'), 'level water does not');
  ok(fault({ water: 1 }, 'open-inner') === 'spill' && !fault({ water: 0 }, 'open-inner'), 'the city gets wet');
  ok(fault({ water: 1 }, 'release') === 'drop' && !fault({ water: S.FLOAT }, 'release'), 'it floats or falls');
  ok(fault({ water: 4, vent: 1 }, 'open-outer') === 'bubbles', 'air pipe open');
  ok(fault({ water: 4 }, 'release', on('charge')) === 'hose', 'hose on');
  const b = (l, run, p = {}) => S.beat(lock(l), on(...run), { ...plant, ...p });
  ok(b({ water: 4 }, ['fill']).fault === 'overflow' && b({ water: 4, outer: 1 }, ['fill']).fault === 'whirl', 'too much water');
  ok(b({ inner: 1 }, ['fill']).fault === 'spill', 'filling with the city open');
  ok(b({ outer: 1, water: 4 }, ['drain']).fault === 'strain' && b({}, ['drain']).fault === 'dry-pump', 'pump');
  ok(b({}, ['heat']).fault === 'smoke' && !b({ vent: 1 }, ['heat']).fault, 'stove needs air');
  ok(b({ water: 3 }, ['fill']).signals.includes('bell') && !b({ water: 3 }, ['fill'], { mute: true }).signals.length, 'bell, and a bell that does not ring');
  ok(b({ water: 4 }, [], { leak: true }).lock.water === 3, 'leak');
  ok(b({ water: 2 }, ['fill'], { load: 'cargo' }).fault === 'snap', 'ropes snap');
  // the same lock never changes what it was given, and never leaves its limits
  const rnd = random(5);
  for (let i = 0; i < 20000; i++) {
    const c = pickOf(rnd, S.CASES); let l = S.startOf(c.plant); const run = new Set();
    for (let n = 0; n < 14; n++) {
      const old = JSON.stringify(l), s = pickOf(rnd, c.steps);
      const r = rnd() < 0.5 ? S.act(l, s, run, c.plant) : S.beat(l, run, c.plant);
      if (rnd() < 0.3 && S.isProcess(s)) { if (run.has(s)) run.delete(s); else run.add(s); }
      ok(JSON.stringify(l) === old, 'pure'); l = r.lock;
      ok(l.water >= 0 && l.water <= S.SEA && Math.abs(l.air) <= S.SQUEEZE, 'limits');
      if (r.fault) { ok(S.FAULTS.includes(r.fault), 'known fault'); break; }
    }
  }
}

if (part === 'words') {
  // both ways: whatever plan.ts accepts or rejects, the definition above says the same
  const rnd = random(11), seen = {};
  for (const c of S.CASES) {
    const L = S.createLock(c.plant, c.steps), lines = S.sentencesOf(c);
    for (let i = 0; i < 1500; i++) {
      // any complete order, good or bad: hands at random, water by itself
      const todo = [...c.steps].sort(() => rnd() - 0.5), moves = [], run = new Set(), told = new Set();
      let l = S.startOf(c.plant);
      for (let n = 0; n < 60 && (todo.length || run.size); n++) {
        const x = rnd(), stoppable = [...run].filter((p) => S.isTold(p, c.plant));
        if (todo.length && x < 0.45) { const s = todo.pop(); l = S.act(l, s, run, c.plant).lock; if (S.isProcess(s)) run.add(s); moves.push({ k: 'start', step: s }); }
        else if (stoppable.length && x < 0.6) { const s = pickOf(rnd, stoppable); run.delete(s); moves.push({ k: 'stop', step: s }); }
        else { const b = S.beat(l, run, c.plant), signals = b.signals.filter((s) => !told.has(s)); signals.forEach((s) => told.add(s)); b.stopped.forEach((p) => run.delete(p)); l = b.lock; moves.push({ k: 'beat', signals, stopped: b.stopped }); }
      }
      if (todo.length || run.size) continue;
      for (const s of lines) { const a = L.obeys(moves, s), b = means(moves, s); ok(a === b, `${c.id} ${s.id}: plan ${a}, definition ${b}`); (seen[s.say] ??= [0, 0])[a ? 0 : 1]++; }
    }
    // broken forms: never one that could be good English
    for (const s of lines) for (const slip of S.slipsOf(s)) {
      if (slip === 'with-to') ok((s.say === 'before' || s.say === 'after') && !S.isSignal(s.of), 'to + verb needs a verb');
      if (slip === 'bare') ok(S.isSignal(s.of), 'bare needs he/she/it');
      if (slip === 'participle') ok(s.say === 'by-the-time' && !['set-net', 'open-outer', 'open-inner', 'open-vent'].includes(s.step), 'the base form can be right here');
      if (slip === 'by-for-until') ok(s.say === 'until', slip);
      if (slip === 'missing-time') ok(s.say === 'by-the-time', slip);
      ok(slip !== 'until-for-by', 'good English with another meaning');
      if (slip === 'missing-as') ok(s.say === 'as-soon-as', slip);
    }
    // nothing whose end is not clear
    for (const s of lines) {
      if (s.say !== 'until') ok(!S.isTold(s.step, c.plant) || ['after', 'when', 'as-soon-as'].includes(s.say), `${s.id} names an end that it does not have`);
      if (s.say !== 'before') ok(S.isSignal(s.of) || !S.isTold(s.of, c.plant), `${s.id} waits for an end that it does not have`);
    }
  }
  for (const [k, [yes, no]] of Object.entries(seen)) { ok(yes > 20 && no > 20, `${k} seen both ways`); console.log(`  words ${k}: ${yes} obeyed, ${no} not`); }
}

if (part === 'easy') {
  // every order of an easy case, one by one and without any shortcut, against what the machine says of each plan
  for (const c of S.CASES.filter((x) => x.level === 'easy')) {
    const orders = [], WAIT = 7;
    const go = (l, todo, run, moves, quiet, told, fault) => {
      if (fault) { orders.push({ moves, fault, todo, run }); return; }
      if (!todo.length && !run.size) {
        let e = l, f; for (let i = 0; i < 4 && !f; i++) { const b = S.beat(e, run, c.plant); e = b.lock; f = b.fault; }
        orders.push({ moves, fault: f ?? (S.arrived(e, c.plant) ? undefined : 'unfinished'), todo, run }); return;
      }
      for (const s of todo) { const r = S.act(l, s, run, c.plant), n = new Set(run); if (S.isProcess(s)) n.add(s); go(r.lock, todo.filter((x) => x !== s), n, [...moves, { k: 'start', step: s }], 0, told, r.fault); }
      if (quiet < (run.size ? WAIT : 1)) { const b = S.beat(l, run, c.plant), n = new Set([...run].filter((p) => !b.stopped.includes(p))), sig = b.signals.filter((s) => !told.includes(s)); go(b.lock, todo, n, [...moves, { k: 'beat', signals: sig, stopped: b.stopped }], quiet + 1, [...told, ...sig], b.fault); }
    };
    go(S.startOf(c.plant), [...c.steps], new Set(), [], 0, [], undefined);
    const whole = orders.filter((o) => !o.fault), R = S.caseRules(c.id), lines = S.sentencesOf(c);
    let plans = 0, twin = 0, differ = 0;
    for (let n = 0; n <= 3; n++) for (const plan of S.choose(lines, n)) {
      plans++;
      const v = R.lock.judge(plan), good = whole.some((o) => plan.every((s) => means(o.moves, s)));
      if (v.kind === 'safe') {
        ok(good, `${plan.map((s) => s.id)}: safe without a good order`);
        // an order that goes wrong is allowed if what it did so far breaks nothing and the rest can still be obeyed
        ok(!orders.some((o) => o.fault && !o.todo.length && !o.run.size && plan.every((s) => means(o.moves, s))), `${plan.map((s) => s.id)}: safe with a bad order left`);
      }
      if (v.kind === 'fault') ok(plan.every((s) => means(v.order, s)), `${plan.map((s) => s.id)}: the worst order disobeys`);
      if (v.kind === 'stuck') ok(!good, `${plan.map((s) => s.id)}: stuck with a good order`);
      if (plan.some((s) => s.say === 'when')) { twin++; const w = R.lock.judge(plan.map((s) => (s.say === 'when' ? S.sentence('as-soon-as', s.step, s.of) : s))); if ((v.kind === 'safe') !== (w.kind === 'safe')) differ++; }
    }
    ok(differ === 0, `"when" heard as "at once" changes ${differ} plans`);
    console.log(`  easy ${c.id}: ${orders.length} orders, ${whole.length} good; ${plans} plans; "when" heard as "at once": ${differ} of ${twin} change`);
  }
}

if (part.startsWith('min:')) {
  // the shortest plan, without the solver: a plan must rule out the worst order, so only what rules it out is tried
  const id = part.slice(4), R = S.caseRules(id), t0 = Date.now();
  const by = new Map(); for (const s of R.sentences) if (!by.has(S.meaning(s))) by.set(S.meaning(s), s);
  const lines = [...by.values()], tried = new Set(), found = new Map(); let judged = 0;
  const bad = []; // bad orders that the machine has shown: any plan that still allows one of them is not good
  let tries = 0;
  const go = (list, left) => {
    tries++;
    const k = list.map(S.meaning).sort().join(); if (tried.has(k)) return; tried.add(k);
    let order = bad.find((o) => list.every((s) => R.lock.obeys(o, s)));
    if (!order) {
      const v = R.lock.judge(list); judged++;
      if (v.kind === 'safe') { found.set(k, list); return; }
      if (v.kind === 'stuck') return;
      bad.push(order = v.order);
    }
    if (!left) return;
    for (const s of lines) if (!list.includes(s) && !R.lock.obeys(order, s)) { const n = [...list, s]; if (R.lock.feasible(n)) go(n, left - 1); }
  };
  go([], R.optimum - 1);
  ok(found.size === 0, `a shorter plan exists: ${[...found.keys()][0]}`);
  // sentences that allow a good order but that no plan can be finished with: nothing as short as the best one has them
  const dead = lines.filter((s) => R.lock.feasible([s]) && !R.solver.fits([s]));
  for (const s of dead) { tried.clear(); go([s], R.optimum - 1); }
  ok(found.size === 0, `a plan was possible with a sentence given up: ${[...found.keys()][0]}`);
  if (dead.length) console.log(`  ${id}: possible but never enough: ${dead.map((s) => s.id).join(', ')}`);
  const plans = R.solver.all();
  ok(plans.length > 1, 'more than one way');
  for (const p of plans) {
    ok(R.lock.judge(p).kind === 'safe', 'every shortest plan is safe');
    for (const s of p) ok(R.lock.judge(p.filter((x) => x !== s)).kind !== 'safe', `${s.id} is not needed`);
  }
  ok(R.def.steps.every((s) => plans.some((p) => p.some((x) => x.step === s || x.of === s))), 'every manoeuvre matters');
  for (const w of R.def.says) ok(plans.some((p) => p.some((x) => R.sentences.some((y) => y.say === w && S.meaning(y) === S.meaning(x)))), `${w} is useful`);
  const e = R.lock.explore([]), faults = [...new Set(e.faults.map((f) => f.fault))];
  console.log(`  ${id}: ${R.def.steps.length} manoeuvres, ${R.sentences.length} sentences (${lines.length} meanings), minimum ${R.optimum}, ${plans.length} shortest plans, ${faults.length} accidents (${faults.join(', ')}); ${tries} plans tried (${judged} by the machine), ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (part.startsWith('play:')) {
  const id = part.slice(5), R = S.caseRules(id), L = S.LEVEL[R.def.level], t0 = Date.now();
  let slow = 0, deals = 0, causes = 0, twins = 0, paired = 0; const reasons = {}, freeze = (x) => JSON.stringify(x);
  const timed = (f) => { const t = performance.now(), r = f(); slow = Math.max(slow, performance.now() - t); return r; };
  const reelOk = (s) => {
    const r = S.reelNow(s), v = s.phase.k === 'run' ? s.phase.verdict.run : s.phase.run;
    ok(r.fault === v.fault, `${id}: reel says ${r.fault}, rules say ${v.fault}`);
    let at = 0, l = r.start;
    for (const f of r.frames) { ok(Math.abs(f.at - at) < 1e-9 && freeze(f.before) === freeze(l), 'the reel has no gaps'); at += f.lasts; l = f.after; }
    let w = S.momentAt(r, 0).water, heard = 0;
    for (let t = 0; t <= r.length + 0.5; t += 0.1) { const m = S.momentAt(r, t); ok(Math.abs(m.water - w) <= (r.fault ? S.SEA : 0.11), 'water does not jump'); w = m.water; ok(m.told.length + m.done.length >= heard, 'nothing is unsaid'); heard = m.told.length + m.done.length; }
    const cues = R.cues(r); ok(cues.every((c, i) => !i || c.at >= cues[i - 1].at - 1e-9), 'sounds in order');
    if (s.phase.k === 'end') ok(cues.filter((c) => c.k === 'home').length === 1 && cues.filter((c) => c.k === 'start').length === R.def.steps.length && cues.filter((c) => c.k === 'stop').length === R.def.steps.filter(S.isProcess).length, 'every voice enters and leaves, and it gets home');
    else ok(!cues.some((c) => c.k === 'home') || !!r.fault, 'not home');
  };
  const checkCards = (s) => {
    const { cards, step } = s.phase, good = cards.filter((c) => !c.slip), sent = good.map((c) => S.readSentence(c.line)); deals++;
    if (!cards.length) return;
    ok(cards.filter((c) => c.slip).length === 1, 'one broken card');
    ok(new Set(sent.map(S.meaning)).size === good.length && sent.every((x) => x.step === step), 'different sentences about this manoeuvre');
    const w = sent.map((x) => R.worth(s.plan, x)); if (R.open(s.plan, step).some((x) => R.worth(s.plan, x) !== 'useful')) ok(w.some((x) => x !== 'useful'), 'something to throw away');
    if (R.open(s.plan, step).some((x) => R.worth(s.plan, x) === 'useful')) ok(w.includes('useful'), 'a useful one is offered');
    const b = cards.find((c) => c.slip); if (w.includes('useful') && w.some((x) => x !== 'useful')) { paired++; if (R.worth(s.plan, S.readSentence(b.line)) === 'useful') twins++; }
    ok(S.slipsOf(S.readSentence(b.line)).includes(b.slip), 'slip fits');
  };
  for (let seed = 1; seed <= 25; seed++) {
    // follows the hints: always the minimum, always three stars
    const rnd = random(seed); let s = S.newSession(id), n = 0;
    for (let h; (h = timed(() => S.hint(s))) && h.k === 'say' && n++ < 20;) {
      ok(Object.keys(h).join() === 'k,step,about' && !Object.values(h).some((x) => x.includes(':')), 'the hint does not give the sentence');
      s = timed(() => S.touch(s, h.step, rnd)); checkCards(s);
      const bad = s.phase.cards.findIndex((c) => c.slip), jam = S.answer(s, bad);
      ok(S.tidesOf(jam) === S.tidesOf(s) && jam.phase.slip && S.pull(jam) === jam && S.undo(jam) === jam, 'a jam is free and has to be fixed');
      s = S.answer(jam, jam.phase.cards.findIndex((c) => !c.slip && R.worth(s.plan, S.readSentence(c.line)) === 'useful'));
    }
    s = S.pull(s); ok(s.phase.k === 'end' && s.phase.stars === 3 && S.tidesOf(s) === R.optimum, `hints give the minimum (${S.tidesOf(s)})`);
    if (s.phase.k === 'end') reelOk(s);
  }
  for (let seed = 1; seed <= 40; seed++) {
    // does anything, then gets it right
    const rnd = random(1000 + seed); let s = S.newSession(id);
    for (let n = 0; n < 14 && s.phase.k !== 'end'; n++) {
      const x = rnd(), old = s, was = freeze(s);
      if (x < 0.55) { s = timed(() => S.touch(s, pickOf(rnd, R.def.steps), rnd)); checkCards(s); ok(freeze(S.touch(s, s.phase.step, rnd)) === freeze(s), 'touching again deals the same cards');
        if (s.phase.cards.length) { const c = S.answer(s, Math.floor(rnd() * 4)); s = c.phase.k === 'say' ? S.answer(c, c.phase.cards.findIndex((k) => !k.slip)) : c; } else s = S.back(s); }
      else if (x < 0.75) { const before = S.tidesOf(s); s = timed(() => S.pull(s));
        if (s.phase.k === 'run') {
          const { verdict: v, reason: r } = s.phase, lines = s.plan.map(S.readSentence);
          ok(r, `no reason for ${s.plan}`); reasons[r?.why] = (reasons[r?.why] ?? 0) + 1; reelOk(s);
          ok(s.plan === old.plan && S.tidesOf(s) - before === (old.failed.includes([...s.plan].sort().join()) ? 0 : S.COST.mishap), 'the plan stays and it costs tides');
          ok(S.tidesOf(S.pull(s)) === S.tidesOf(s), 'pulling twice costs once');
          if (v.kind === 'fault') ok(lines.every((l) => means(v.order, l)), 'the worst order obeys all that was said');
          if (r?.why === 'unsaid' && S.ABOUT[v.fault].includes(r.line.step) && S.ABOUT[v.fault].includes(r.line.of)) causes++;
          if (r?.why === 'unsaid') ok(!means(v.order, r.line) && R.solver.fits([...lines, r.line]), 'what was never said would have ruled it out');
          else if (r) ok(r.lines.length && r.lines.every((l) => s.plan.includes(l)), 'it points at lines of the plan');
        } }
      else if (x < 0.87 && s.plan.length) { const t = S.tidesOf(s); s = S.strike(s, pickOf(rnd, s.plan)); ok(S.tidesOf(s) === t, 'crossing out is free and gives nothing back'); }
      else if (S.canUndo(s)) { const h = s.history.at(-1); s = S.undo(s); ok(freeze(s.plan) === freeze(h.plan) && s.spent === h.spent && s.lost === old.lost, 'undo'); }
      ok(freeze(old) === was, 'the old session is not touched');
      ok(s.undosLeft === null || (s.undosLeft >= 0 && s.undosLeft <= L.undos), 'undos');
    }
    for (let n = 0, h; s.phase.k !== 'end' && n < 40; n++) {
      h = timed(() => S.hint(s)); ok((h.k === 'pull') === (R.judge(s.plan).kind === 'safe'), 'it says to pull only when it is safe');
      if (h.k === 'check') { const good = R.keep(s.plan); s = S.strike(s, s.plan.find((l) => !good.includes(l))); }
      else if (h.k === 'say') { s = S.touch(s, h.step, rnd); const i = s.phase.cards.findIndex((c) => !c.slip && R.worth(s.plan, S.readSentence(c.line)) === 'useful'); ok(i >= 0, 'the hint leads to a card'); if (i < 0) break; s = S.answer(s, i); }
      else s = S.pull(s);
    }
    ok(s.phase.k === 'end', 'it can always be finished'); ok(S.tidesOf(s) >= R.optimum, 'never under the minimum');
  }
  ok(R.stars(R.optimum + L.three) === 3 && R.stars(R.optimum + L.three + 1) === 2 && R.stars(R.optimum + L.two + 1) === 1, 'stars');
  ok(causes >= 0.9 * reasons.unsaid, `only ${causes} of ${reasons.unsaid} explanations name the cause`);
  ok(twins < 0.75 * paired, `the broken card gives the useful one away: ${twins} of ${paired}`);
  ok(slow < 1500, `slowest step ${slow.toFixed()} ms`);
  console.log(`  play ${id}: ${deals} deals, accidents explained ${JSON.stringify(reasons)} (${causes} name the cause), broken card like a useful one ${twins} of ${paired}, slowest step ${slow.toFixed()} ms, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

console.log(`${part}: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
