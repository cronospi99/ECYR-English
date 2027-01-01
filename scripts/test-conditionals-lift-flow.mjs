#!/usr/bin/env node
/** The Pressure Lift played through the screens of the game: every board of every level, without a browser.
 *  npm run test:conditionals-lift-flow   (one level: node scripts/test-conditionals-lift-flow.mjs hard:1; "people" = who is who, in both maps) */
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..');
const PARTS = ['easy:0', 'medium:0', 'hard:0', 'hard:1', 'hard:2', 'people'];
const part = process.argv[2];
if (!part) {
  // each level in its own process, all at once
  const codes = await Promise.all(PARTS.map((p) => new Promise((done) => {
    let out = '';
    const child = spawn(process.execPath, [FILE, p]);
    for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { out += d; });
    child.on('close', (code) => { process.stdout.write(out); done(code); });
  })));
  process.exit(codes.some(Boolean) ? 1 : 0);
}

const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const { KINDS, total, stateKey } = await at('rules.ts');
const S = await at('session.ts'), C = await at('maps/lift-console.ts'), { MAPS, mapOf, nextMap } = await at('maps/index.ts');
const { cuesFor, scoreState } = await at('ui/cues.ts'), R = await at('roster.ts');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 25) console.log('  FAIL', m); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const seeded = (n) => () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);
const LOADS = [];
for (let X = 0; X < 3; X++) for (let Y = 0; Y < 3; Y++) for (let Z = 0; Z < 3; Z++) if (X + Y + Z && X + Y + Z < 4) LOADS.push({ X, Y, Z });
const kind = (cards, k) => cards.findIndex((c) => c.kind === k);

/** Nothing the player may read is empty, unfinished or a name of the code. */
const IDS = /\{|\}|undefined|NaN|null|\[object|\b[a-z]+-[a-z]+-[a-z]+\b|(^|[^\p{L}'’¿])[XYZ]([^\p{L}'’]|$)/u;
const read = new Set();
function text(x, where) {
  const two = Array.isArray(x) ? x : x && [x.en, x.es];
  if (!two || two.length !== 2 || two.some((s) => typeof s !== 'string' || !s.trim())) return ok(false, `${where}: empty text ${JSON.stringify(x)}`);
  read.add(two[0]);
  ok(!two.some((s) => IDS.test(s.replace('___', ''))), `${where}: ${two.join(' | ')}`);
}
/** Everything the screen of this phase shows. */
function screen(s, where) {
  const p = s.phase, m = mapOf(s.mapId);
  const cards = (list, verbs) => list.forEach((c) => {
    if (verbs) ok(c.line.en.trim(), `${where}: empty plate`); else text(c.line, `${where} plate`);
    if (c.kind === 'bad') text(c.why, `${where} why`);
    if (c.fix) text(c.fix, `${where} fix`);
  });
  if (p.why) text(p.why, `${where} why`);
  if (p.k === 'plan') { s.offered.forEach((id) => text(S.condFor(s, id), `${where} condition`)); if (p.last) text(p.last, `${where} last`); if (p.note) text(p.note, `${where} note`); }
  if (p.k === 'predict') { text(p.cond, `${where} condition`); cards(p.cards); }
  if (p.k === 'feedback') { if (p.sentence) text(p.sentence, `${where} sentence`); if (p.note) text(p.note, `${where} note`); ok(p.sentence || p.note, `${where}: nothing is said`); }
  if (p.k === 'cause') cards(p.cards);
  if (p.k === 'experiment') { const e = m.experiments(s.difficulty)[p.i]; text(e.button, `${where} button`); text(e.frame, `${where} law`); if (e.note) text(e.note, where); cards(p.cards, true); }
  if (p.k === 'cross') {
    if (p.message) text(p.message, `${where} message`);
    if (p.note) text(p.note, `${where} note`);
    if (p.prompt) { text(p.prompt.frame, `${where} prompt`); cards(p.prompt.cards, true); }
    ok(S.aboardOf(s).length === total(p.load), `${where}: people aboard`);
  }
  if (p.k === 'whatif') { if (!p.pick) S.whatIfChoices(s).forEach((id) => text(S.whatIfOf(s, id).cond, `${where} if`)); else { cards(p.cards); text(S.whatIfFacts(s, p.pick), `${where} facts`); } }
  if (p.k === 'end' && p.epilogue) { p.epilogue.gaps.forEach((g) => text(g.frame, `${where} epilogue`)); cards(p.epilogue.cards, true); }
  S.notebook(s).forEach((l) => text(l, `${where} notebook`));
  s.path.forEach((x) => text(x.text, `${where} path`));
  const h = S.hint(s);
  if (h) text(h, `${where} hint`);
  ok(s.orders.length === s.history.length, `${where}: one order for each board`);
}

/* ---------- who is who ---------- */
/** People are never lost or repeated, and the order agrees with the head count. */
function people(s, where) {
  const r = S.rules(s), all = KINDS.flatMap((k) => [0, 1].flatMap((side) => S.bankOf(s, k, side)));
  ok(new Set(all).size === total(r.def.people) && all.length === total(r.def.people), `${where}: everybody is somewhere, once`);
  for (const k of KINDS) ok(S.bankOf(s, k, 1).length === s.state.far[k], `${where}: ${k} across`);
  const on = S.aboardOf(s);
  ok(on.every((id) => S.bankOf(s, R.kindOf(id), s.state.raftSide).includes(id)) && new Set(on).size === on.length, `${where}: riders come from this side`);
}

/** Goes to the vehicle by the best way the rules know (everything right), touching nobody. */
function ready(mapId, d, variant = 0) {
  let s = S.newSession(d, seeded(1), { mapId, variant });
  for (let i = 0; i < 60 && s.phase.k !== 'cross'; i++) {
    const p = s.phase, r = S.rules(s);
    if (p.k === 'plan') { const u = r.useful(s.state); s = u.includes('board') ? S.goToRaft(s, seeded(2)) : S.chooseCondition(s, s.offered.find((id) => u.includes(id)), seeded(2)); }
    else if (p.k === 'predict') s = S.predict(s, kind(p.cards, 'yes'));
    else if (p.k === 'feedback') s = S.proceed(s, seeded(3));
    else if (p.k === 'experiment') s = !p.ran ? S.runExperiment(s) : p.solved ? S.nextExperiment(s, seeded(4)) : S.answerExperiment(s, kind(p.cards, 'yes'));
  }
  // a full tank and a good brake: one lamp carrier and one guard can go up, and the guard alone can come down
  return mapId === 'lift' ? { ...s, state: { ...s.state, vars: { ...s.state.vars, tank: 'full', brake: 'tight', power: 'pump-brake' } } } : s;
}
const go = (s) => { let n = S.cross(s, seeded(5)); if (n.phase.k === 'cross' && n.phase.prompt) n = S.answerTrip(n, kind(n.phase.prompt.cards, 'yes')); return n; };

if (part === 'people') {
  ok(same(MAPS.map((m) => m.id), ['river', 'lift']) && MAPS.every((m) => m.enabled), 'the two maps, both open');
  ok(nextMap('river') === 'lift' && nextMap('lift') === null, 'the lift comes after the river, and nothing after it');
  ok(S.newSession('easy').mapId === 'river', 'a game without a map is one of the river');
  for (const m of MAPS) {
    text(m.title, 'title'); [...m.intro.story, m.intro.goal, ...m.intro.rules('hard'), ...m.help, m.arrived, m.stuck].forEach((l) => text(l, `${m.id} texts`));
    for (const group of [m.glossary, m.parts, m.ui, m.mishapText]) Object.entries(group).forEach(([k, l]) => text(l, `${m.id} ${k}`));
    for (const d of ['easy', 'medium', 'hard']) { const names = S.rulesFor(d, 0, m.id).ways().map((w) => m.wayName(w, d)); names.forEach((n) => text(n, `${m.id} way`)); ok(new Set(names.map(String)).size === names.length, `${m.id} ${d}: each way has its name`); }
    for (const k of KINDS) for (const x of ['one', 'two']) { text(m.crew[k][x], `${m.id} crew`); ok(m.crew[k][x].every((w) => w.split(' · ').length === 2), `${m.id} role and skill`); }
    for (const [form, root] of Object.entries(m.forms)) ok(root in m.glossary, `${m.id}: ${form} leads to ${root}`);
    for (const a of m.def.actions) ok(m.lights[a.id]?.length && m.lights[a.id].every((x) => m.parts[x]) && m.cues[a.id] && m.touches(a.id, m.lights[a.id][0]), `${m.id}: lights and sound of ${a.id}`);
  }
  for (const [mapId, d] of [['river', 'easy'], ['river', 'medium'], ['river', 'hard'], ['lift', 'easy'], ['lift', 'medium'], ['lift', 'hard']]) {
    const s = ready(mapId, d), name = `${mapId} ${d}`, r = S.rules(s);
    ok(s.phase.k === 'cross', `${name}: reaches the vehicle`);
    // 0 on board: "not yet". Nothing moves and no tide is spent, and the crossing says what is missing
    const boarding = (x) => S.packFor(x).boarding({ state: x.state, rules: S.rules(x), difficulty: d }, S.aboardOf(x).map((id) => ({ k: R.kindOf(id), name: id })));
    ok(S.depart(s) === s, `${name}: 0 on board spends nothing`);
    ok(boarding(s).state === 'empty' && boarding(s).say.every(Boolean), `${name}: says who has to get on`);
    ok(boarding(S.toggleRider(s, 'X', 'X0')).state === 'ready', `${name}: a lamp carrier is enough to press`);
    ok(boarding(S.toggleRider(s, 'Z', 'Z0')).state === (mapId === 'river' ? 'warn' : 'ready'), `${name}: a fuel carrier alone`);
    // whoever is touched is the one who gets on, and gets off
    for (const k of KINDS) for (const id of S.bankOf(s, k, 0)) {
      const on = S.toggleRider(s, k, id);
      ok(same(S.aboardOf(on), [id]) && on.phase.load[k] === 1, `${name}: ${id} gets on`);
      ok(S.aboardOf(S.toggleRider(on, k, id)).length === 0, `${name}: ${id} gets off`);
      for (const j of KINDS) for (const other of S.bankOf(s, j, 0)) if (other !== id) {
        const two = S.toggleRider(on, j, other);
        ok(same([...S.aboardOf(two)].sort(), [id, other].sort()), `${name}: ${id} and ${other}`);
        ok(same(S.aboardOf(S.toggleRider(two, k, id)), [other]), `${name}: only ${id} gets off`);
      }
    }
    ok(S.toggleRider(s, 'X', 'X9') === s && S.toggleRider(s, 'X', 9) === s && S.toggleRider(s, 'X', -1) === s, `${name}: nobody else exists`);
    // the chip of a group still works by numbers: the next one in order
    ok(same(S.aboardOf(S.toggleRider(s, 'X', 0)), ['X0']) && same(S.aboardOf(S.setLoad(s, { X: 1, Y: 0, Z: 0 })), ['X0']), `${name}: by number`);
    // the second lamp carrier goes with the second guard, and it is them who are across
    const pair = S.toggleRider(S.toggleRider(s, 'X', 'X1'), 'Y', r.def.people.Y > 1 ? 'Y1' : 'Y0'), guard = S.aboardOf(pair)[1];
    const over = go(pair);
    if (over.state.raftSide !== 1) { ok(false, `${name}: the pair does not cross (${r.trip(pair.state, pair.phase.load).kind})`); continue; }
    people(over, name);
    ok(same(over.event.who, ['X1', guard]) && same(S.bankOf(over, 'X', 1), ['X1']) && same(S.bankOf(over, 'X', 0), ['X0']) && same(S.bankOf(over, 'Y', 1), [guard]), `${name}: ${over.event.who} are across`);
    const back = S.toggleRider(over, 'Y', guard);
    ok(same(S.aboardOf(back), [guard]) && S.toggleRider(over, 'X', 'X0') === over, `${name}: only those across can come back`);
    if (S.canUndoTrip(over)) { const u = S.undoTrip(over); ok(same(u.order, s.order) && same(u.state, s.state), `${name}: undo`); people(u, `${name} undo`); }
    if (S.canRecall(over)) { const u = S.recall(over); ok(same(u.order, s.order), `${name}: call everyone back`); people(u, `${name} recall`); }
    const home = go(back);
    people(home, `${name} back`);
    ok(same(S.bankOf(home, 'X', 1), ['X1']) && S.bankOf(home, 'Y', 1).length === 0, `${name}: the other stays there`);
    const rush = { ...home, phase: { k: 'cross', load: { X: 0, Y: 0, Z: 0 } }, crossing: { from: s.state, mishaps: 0, tries: 3, clean: 3 } };
    if (S.canRush(rush)) { const end = S.rush(rush); people(end, `${name} rush`); ok(r.isWon(end.state), `${name}: rush`); }
    ok(same(S.newSession(d, seeded(9), { mapId }).order, { X: R.firstOrder(r.def.people).X, Y: R.firstOrder(r.def.people).Y, Z: R.firstOrder(r.def.people).Z }), `${name}: starting again`);
  }
  // a mishap in hard: explaining it brings back the same people to the same place
  for (const [mapId, one, two] of [['river', 'X1', 'Z1'], ['lift', 'X1', null]]) {
    const s = ready(mapId, 'hard');
    let on = S.toggleRider(s, 'X', one);
    if (two) on = S.toggleRider(on, 'Z', two);
    if (mapId === 'lift') on = { ...on, state: { ...on.state, vars: { ...on.state.vars, tank: 'full', brake: 'worn', power: 'pump-light' } } };
    const bad = S.cross(on);
    ok(bad.phase.k === 'feedback' && bad.phase.stumble && bad.event.who.includes(one), `${mapId}: ${one} has the accident (${bad.phase.k})`);
    const why = S.explain(bad, seeded(3)), undone = S.answerCause(why, kind(why.phase.cards, 'yes'), seeded(4));
    ok(same(undone.order, s.order) && same(undone.state, on.state) && undone.stumbles.length === 0, `${mapId}: rewound`);
  }
  // the old drawing and the new one agree where nobody chose: groups go in order, the last over comes back first
  for (const far of [0, 1, 2]) for (const side of [0, 1]) for (let n = 0; n <= (side ? far : 2 - far); n++) {
    const ids = R.boardingOf({ people: { X: 2, Y: 0, Z: 0 }, far: { X: far, Y: 0, Z: 0 }, raftSide: side }, { X: n, Y: 0, Z: 0 });
    ok(same(ids, Array.from({ length: n }, (_, i) => `X${(side ? far - n : far) + i}`)), `without an order: far ${far}, side ${side}, ${n}`);
  }
}

/* ---------- every board of a level ---------- */
const has = (v, c) => v.power.includes(c);
/** Is the sentence marked as right true? By set of sentences: the board before and after. */
const TRUE = {
  'free-cable:main': (a, b) => b.vars.cable === 'free',
  'start-generator:main': (a, b) => has(b.vars, 'pump') && has(b.vars, 'light'),
  'feed-pump-light:main': (a, b) => has(b.vars, 'pump') && has(b.vars, 'light') && has(a.vars, 'brake') && !has(b.vars, 'brake'),
  'feed-pump-brake:main': (a, b) => has(b.vars, 'pump') && has(b.vars, 'brake') && has(a.vars, 'light') && !has(b.vars, 'light'),
  'feed-brake-light:main': (a, b) => has(b.vars, 'brake') && has(b.vars, 'light') && has(a.vars, 'pump') && !has(b.vars, 'pump'),
  'feed-all:main': (a, b) => b.vars.power === 'off',
  'drain-lobby:main': (a, b) => a.vars.lobby === 'high' && b.vars.lobby === 'low',
  'close-top:main': (a, b, r) => b.vars.doors === 'closed' && r.actions(b).some((x) => x.id === 'open-bottom') && r.apply(b, 'open-bottom').outcome !== 'both',
  'open-bottom:main': (a, b) => b.vars.doors === 'bottom' && b.vars.cabin === a.vars.cabin,
  'open-bottom:flood': (a, b) => a.vars.lobby === 'high' && a.vars.cabin === 'dry' && b.vars.cabin === 'wet',
  'open-bottom:both': (a, b) => a.vars.doors === 'top' && b.vars.cabin === 'wet',
  'fill-half:main': (a, b, { def }) => def.tank[b.vars.tank] > def.weights.Y && def.tank[b.vars.tank] <= def.weights.Z,
  'fill-full:main': (a, b, { def }) => def.tank[b.vars.tank] > def.weights.Z && def.tank[b.vars.tank] <= Math.max(...LOADS.filter((l) => total(l) === 3 && KINDS.every((k) => l[k] <= def.people[k])).map((l) => KINDS.reduce((n, k) => n + l[k] * def.weights[k], 0))),
  'oil-brake:main': (a, b) => b.vars.brake === 'worn',
  'tighten-brake:main': (a, b, r) => limit(b, r) > limit(a, r) && limit(b, r) < r.def.tank.full - 1,
  'bail-cabin:main': (a, b) => b.vars.cabin === 'dry' && b.tides - a.tides === 2,
  'winch-down:main': (a, b) => b.raftSide === 0 && b.tides - a.tides === 5 && same(a.far, b.far),
  'winch-down:stranded': (a, b, { def }) => b.raftSide === 0 && b.tides - a.tides === 5 && b.vars.cabin === 'dry' && total(a.far) === 1 && a.far.X === 1 && def.weights.X <= def.tank.empty,
};
const limit = (s, { def }) => def.brake.worn + (s.vars.brake === 'tight' ? def.brake.tight : 0) + (has(s.vars, 'brake') ? def.brake.powered : 0);
/** And the cause of each stumble: what the third conditional says would have avoided it, does. */
const CAUSE = {
  'cabin-flood': (s, r) => s.vars.lobby === 'high' && r.apply({ ...s, vars: { ...s.vars, lobby: 'low' } }, 'open-bottom').state.vars.cabin === 'dry',
  'both-doors': (s, r) => s.vars.doors === 'top' && r.apply({ ...s, vars: { ...s.vars, doors: 'closed' } }, 'open-bottom').stumble !== 'both-doors',
  fuse: () => true,
  stranded: (s, { def }) => KINDS.reduce((n, k) => n + s.far[k] * def.weights[k], 0) <= def.tank.empty && def.weights.Y > def.tank.empty,
};

if (part !== 'people') {
  const [d, v] = part.split(':'), variant = Number(v), r = S.rulesFor(d, variant, 'lift'), states = r.states(), opts = { mapId: 'lift', variant };
  const base = (s, more = {}) => ({ ...S.newSession(d, seeded(7), opts), state: { ...s, tides: 5 }, offered: r.offer(s), ...more });
  const used = new Set(), stumbles = new Set(), trips = {};
  let rewinds = 0, ifs = 0;
  ok(S.caseCount(d, 'lift') === (d === 'hard' ? 3 : 1), 'cases');
  for (const st of states) {
    const where = `${part} ${stateKey(st)}`;
    // the console agrees with the rules
    const c0 = base(st), missing = C.missingOf(c0);
    if (!r.isWon(st)) ok((missing.length === 0) === r.canBoard(st), `${where}: checklist ${missing.map((m) => m.id)}`);
    missing.forEach((m) => text(m.line, where));
    ok(Object.values(C.circuitsOf(c0)).filter(Boolean).length === (st.vars.power === 'off' ? 0 : 3), `${where}: two circuits and the generator`);
    ok(C.brakeOf(c0).limit === limit(st, r), `${where}: brake`);
    if (r.isWon(st)) {
      const sink = S.proceed(base(st, { phase: { k: 'feedback', back: 'plan' } }), seeded(3));
      screen(sink, `${where} end`);
      ok(sink.phase.k === 'end' && !!sink.phase.epilogue === (d === 'hard'), `${where}: the end`);
      if (d === 'hard') for (const clean of [[], [0]]) for (let i = 0; i < 8; i++) {
        let e = S.proceed(base(st, { stumbles: clean, phase: { k: 'feedback', back: 'plan' } }), seeded(i * 77));
        const g = e.phase.epilogue.gaps.map((x) => x.frame.en).join(' '), y = st.vars;
        ok(g.includes('hadn’t tightened') === (y.brake === 'tight') && g.includes('had turned off the lights') === has(y, 'light') && g.includes('nothing had gone wrong') === !!clean.length, `${where}: a true epilogue`);
        e = S.answerEpilogue(e, kind(e.phase.epilogue.cards, 'bad')); screen(e, `${where} epilogue`);
        ok(!e.phase.epilogue.solved && S.answerEpilogue(e, kind(e.phase.epilogue.cards, 'yes')).phase.epilogue.solved, `${where}: epilogue answered`);
      }
      continue;
    }
    const offered = r.offer(st), shown = [...offered, ...(r.canBoard(st) ? ['board'] : [])];
    ok(shown.length >= 1 && shown.length <= 4 && shown.some((o) => r.useful(st).includes(o)), `${where}: options ${shown}`);
    for (const a of r.actions(st)) {
      const s = base(st, { offered: [a.id] }), res = r.apply(s.state, a.id), name = `${where} ${a.id}`, truth = TRUE[`${a.id}:${res.outcome}`];
      const asked = S.chooseCondition(s, a.id, seeded(11));
      screen(asked, name);
      ok(asked.phase.k === 'predict' && asked.phase.cards.map((c) => c.kind).sort().join() === 'bad,no,yes', `${name}: cards`);
      used.add(`${a.id}:${res.outcome}`);
      ok(truth?.(s.state, res.state, r), `${name}:${res.outcome}: the right sentence is not true here`);
      const jam = S.predict(asked, kind(asked.phase.cards, 'bad'));
      screen(jam, `${name} jam`);
      ok(same(jam.state, s.state) && jam.review.length === 1, `${name}: a wrong form costs nothing`);
      const wrong = S.predict(asked, kind(asked.phase.cards, 'no')), right = S.predict(asked, kind(asked.phase.cards, 'yes'));
      for (const x of [wrong, right]) { screen(x, `${name} done`); ok(same(x.state, res.state) && !!x.phase.stumble === !!res.stumble, `${name}: runs`); }
      ok(!!wrong.phase.crossed && !right.phase.crossed, `${name}: false prediction`);
      const cues = cuesFor(asked, right).map((c) => c.name);
      ok(cues.includes('actionOk') && cues.includes('tide') && scoreState(right).actions.length === (same(s.state.vars, res.state.vars) ? 0 : 1), `${name}: sounds ${cues}`);
      const again = S.chooseCondition({ ...s, quick: true, known: right.known }, a.id, seeded(1));
      screen(again, `${name} replay`);
      ok(again.phase.k !== 'predict' && same(again.state, right.state), `${name}: one tap on replay`);
      ok(['plan', 'end'].includes(S.proceed(right, seeded(2)).phase.k), `${name}: goes on`);
      if (!res.stumble) continue;
      stumbles.add(res.stumble);
      ok(CAUSE[res.stumble](s.state, r), `${name}: the cause is not true`);
      if (d !== 'hard') { ok(!S.canExplain(wrong), `${name}: no rewind here`); continue; }
      const why = S.explain(wrong, seeded(3));
      screen(why, `${name} cause`);
      const no = S.answerCause(why, kind(why.phase.cards, 'no')), back = S.answerCause(no, kind(no.phase.cards, 'yes'), seeded(2));
      screen(back, `${name} rewound`);
      ok(same(no.state, why.state) && same(back.state, s.state) && back.stumbles.length === 0 && back.orders.length === 0, `${name}: rewind`);
      rewinds++;
    }
    // what if…? Free, true, and never a promise that is not kept
    if (r.def.whatIfs) for (const id of S.whatIfChoices(c0)) {
      const open = S.openWhatIf(c0), q = S.pickWhatIf(open, id, seeded(5)), no = S.answerWhatIf(q, kind(q.phase.cards, 'bad')), yes = S.answerWhatIf(no, kind(no.phase.cards, 'yes'));
      for (const x of [open, q, no, yes]) screen(x, `${where} what if ${id}`);
      ok(yes.phase.shown && yes.holo === id && yes.whatIfs === c0.whatIfs - 1 && same(yes.state, c0.state), `${where}: what if ${id}`);
      if (id === 'full-tank') ok(r.def.tank.full > 2 * r.def.weights.Y, 'a full tank against two guards');
      if (id === 'brake-current') ok(r.def.brake.powered > 0, 'current makes the brake stronger');
      if (id === 'dry-lobby') ok(!S.whatIfFacts(c0, id)[0].includes('not save'), `${where}: "less work to do" and it saves nothing`);
      ifs++;
    }
    if (!r.canBoard(st)) continue;
    const boarded = base(st, { experimented: true, phase: { k: 'cross', load: { X: 0, Y: 0, Z: 0 } } });
    const route = r.ferry(st), tired = { ...boarded, crossing: { from: boarded.state, mishaps: 0, tries: 3, clean: 3 } };
    ok(S.canRush(tired) === !!route && !!S.hint(tired) === !route && !S.canRecall(tired), `${where}: rush and hint`);
    if (route) { const end = S.rush(tired); screen(end, `${where} rush`); people(end, `${where} rush`); ok(r.isWon(end.state) && end.state.tides === 5 + route.cost, `${where}: rush pays`); }
    for (const l of LOADS) {
      if (KINDS.some((k) => l[k] > r.here(st)[k])) continue;
      const set = S.setLoad(boarded, l), res = r.trip(st, l), name = `${where} ${l.X}${l.Y}${l.Z}`, w = C.balanceOf(set), lever = C.leverOf(set);
      const heavy = C.weightsOf(set).filter((x) => x.aboard).reduce((n, x) => n + x.weight, 0);
      trips[res.kind] = (trips[res.kind] ?? 0) + 1;
      ok(w.verdict === res.kind && w.cabin === heavy && w.tank === C.tankOf(set).weight && w.pull === (st.raftSide ? w.cabin - w.tank : w.tank - w.cabin), `${name}: scales`);
      ok((w.verdict === 'no-lever') === !!(lever?.needed && !lever.staffed), `${name}: lever`);
      if (w.verdict !== 'no-lever') ok(w.verdict === (w.pull === 0 ? 'level' : w.pull < 0 ? (st.raftSide ? 'too-light' : 'too-heavy') : w.pull > w.limit ? 'runaway' : 'ok'), `${name}: what the gauge shows decides (${w.verdict})`);
      const sent = S.cross(set, seeded(4));
      screen(sent, name);
      if (res.kind === 'ok') {
        ok(!!sent.phase.prompt, `${name}: the first ride asks`);
        const jam = S.answerTrip(sent, kind(sent.phase.prompt.cards, 'bad')), done = S.answerTrip(jam, kind(jam.phase.prompt.cards, 'yes'));
        screen(jam, `${name} jam`); screen(done, `${name} done`); people(done, name);
        ok(same(jam.state, set.state) && same(done.state, r.trip(set.state, l).state), `${name}: arrives`);
        ok(!set.phase.prompt && (st.raftSide === 1 || total(st.far) + total(l) === total(r.def.people) || done.state.raftSide === 1), `${name}: side`);
        ok(done.laws.includes('dark') === (st.raftSide === 1 && !has(st.vars, 'light')) && done.laws.includes('by-hand') === (st.raftSide === 0 && !has(st.vars, 'pump')), `${name}: laws`);
        if (sent.phase.prompt.situation === 'back-alone') ok(total(st.far) < total(r.def.people), `${name}: others are waiting below`);
        ok(S.canUndoTrip(done) === (r.def.undoTrips && !r.isWon(done.state)), `${name}: undo`);
        if (S.canUndoTrip(done)) { const u = S.undoTrip(done); ok(same(u.state, set.state) && same(u.order, set.order), `${name}: undone`); }
      } else if (res.kind === 'runaway') {
        ok(sent.phase.k === 'feedback' && sent.phase.stumble.kind === 'brake' && sent.event.type === 'mishap' && sent.state.tides === 6 && w.pull > w.limit, `${name}: runaway`);
        stumbles.add('brake');
        if (d === 'hard') {
          const why = S.explain(sent, seeded(5)), back = S.answerCause(why, kind(why.phase.cards, 'yes'), seeded(2));
          screen(why, `${name} cause`);
          ok(same(back.state, set.state) && back.crossing.mishaps === 0 && back.stumbles.length === 0, `${name}: rewind`);
          rewinds++;
        }
      } else {
        ok(sent.phase.message && sent.event.type === 'refused' && sent.event.kind === res.kind && same(sent.state, set.state), `${name}: says why it does not move (${res.kind})`);
      }
    }
    // a lamp carrier left alone upstairs: explaining it undoes the ride, not only the winch
    const alone = { X: 1, Y: 0, Z: 0 };
    if (d === 'hard' && st.raftSide === 0 && !total(st.far) && r.trip(st, alone).kind === 'ok') {
      let s = S.cross(S.setLoad({ ...boarded, asked: ['out'] }, alone), seeded(1));
      const up = s;
      for (const dither of [false, true]) {
        s = S.backToPlan(up, seeded(2));
        if (dither) { // another mistake in between must not confuse it
          const q = S.chooseCondition({ ...s, offered: ['feed-all'] }, 'feed-all', seeded(3));
          s = S.proceed(S.predict(q, kind(q.phase.cards, 'yes')), seeded(3));
        }
        const ask = S.chooseCondition({ ...s, offered: ['winch-down'] }, 'winch-down', seeded(4)), fell = S.predict(ask, kind(ask.phase.cards, 'yes'));
        ok(fell.phase.stumble?.kind === 'stranded' && fell.state.raftSide === 0 && total(fell.state.far) === 1, `${where}: stranded`);
        const why = S.explain(fell, seeded(5)), back = S.answerCause(why, kind(why.phase.cards, 'yes'), seeded(6));
        screen(back, `${where} stranded`);
        ok(same(back.state, boarded.state) && back.history.length === 0 && back.stumbles.length === 0 && same(back.order, boarded.order), `${where}: back before the ride (${stateKey(back.state)}, ${back.state.tides} tides)`);
        ok(S.proceed(back, seeded(7)).phase.k === 'plan', `${where}: and the game goes on`);
        rewinds++;
      }
    }
  }

  // whole games: perfect, and at random
  let wins = 0;
  const seen = new Set();
  for (let game = 0; game < 60; game++) {
    const rnd = seeded(500 + game), perfect = game === 0, pick = (n) => Math.floor(rnd() * n), card = (cards) => (perfect ? kind(cards, 'yes') : pick(cards.length));
    let g = S.newSession(d, rnd, { ...opts, quick: game % 4 === 3 });
    for (let steps = 0; steps < 2500 && !(g.phase.k === 'end' && (!g.phase.epilogue || g.phase.epilogue.solved)); steps++) {
      const p = g.phase, before = g;
      seen.add(p.k);
      if (p.k === 'end') g = S.answerEpilogue(g, card(p.epilogue.cards));
      else if (p.k === 'plan') {
        const all = [...g.offered, ...(r.canBoard(g.state) ? ['board'] : [])], good = r.useful(g.state);
        const o = perfect || rnd() < 0.5 ? all.find((x) => good.includes(x)) : all[pick(all.length)];
        g = !perfect && S.canAsk(g) && rnd() < 0.15 ? S.openWhatIf(g) : o === 'board' ? S.goToRaft(g, rnd) : S.chooseCondition(g, o, rnd);
      } else if (p.k === 'predict') g = S.predict(g, card(p.cards));
      else if (p.k === 'feedback') g = S.canExplain(g) && rnd() < 0.6 ? S.explain(g, rnd) : S.proceed(g, rnd);
      else if (p.k === 'cause') g = rnd() < 0.2 ? S.skipCause(g, rnd) : S.answerCause(g, card(p.cards), rnd);
      else if (p.k === 'experiment') g = !p.ran ? S.runExperiment(g) : p.solved ? S.nextExperiment(g, rnd) : S.answerExperiment(g, card(p.cards));
      else if (p.k === 'whatif') g = !p.pick ? S.pickWhatIf(g, S.whatIfChoices(g)[pick(S.whatIfChoices(g).length)], rnd) : p.shown ? S.closeWhatIf(g) : S.answerWhatIf(g, card(p.cards));
      else if (p.prompt) g = S.answerTrip(g, card(p.prompt.cards));
      else if (!perfect && S.canRush(g) && rnd() < 0.2) g = S.rush(g);
      else if (!perfect && S.canUndoTrip(g) && rnd() < 0.1) g = S.undoTrip(g);
      else {
        const move = r.moves(g.state).find((m) => m.load && m.cost + r.togo(m.to) === r.togo(g.state));
        if (perfect || rnd() < 0.5) g = move ? S.cross(S.setLoad(g, move.load), rnd) : S.backToPlan(g, rnd);
        else {
          // touch people one by one, as on the scene
          const floor = KINDS.flatMap((k) => S.bankOf(g, k, g.state.raftSide));
          for (let i = pick(4); i >= 0; i--) { const id = floor[pick(floor.length)]; g = S.toggleRider(g, R.kindOf(id), id); }
          g = S.cross(g, rnd);
        }
      }
      if (g === before) { if (perfect) { ok(false, `${part}: stuck in ${p.k}`); break; } continue; }
      screen(g, `${part} game ${game}`); people(g, `${part} game ${game}`);
      ok(g.state.tides >= 0 && Number.isFinite(r.togo(g.state)), `${part}: always a way out`);
      cuesFor(before, g); scoreState(g);
    }
    if (g.phase.k === 'end') wins++;
    if (perfect) ok(g.phase.k === 'end' && g.state.tides === r.optimum && g.firstTry === g.sentences && r.stars(g.state.tides) === 3, `${part}: best game (${g.state.tides}/${r.optimum})`);
  }
  ok(wins > 20, `${part}: ${wins} games finished`);
  for (const k of ['plan', 'predict', 'feedback', 'experiment', 'cross', ...(r.def.whatIfs ? ['whatif'] : []), ...(d === 'hard' ? ['cause', 'end'] : [])]) ok(seen.has(k), `${part}: screen ${k} was never seen`);
  console.log(`${part}: ${states.length} boards, sentences ${used.size}, stumbles ${[...stumbles]}, rides ${JSON.stringify(trips)}, rewinds ${rewinds}, what ifs ${ifs}, games ${wins}/60`);
}
console.log(`lift flow ${part}: ${read.size} different texts, ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
