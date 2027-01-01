/* Balance, The Ballast Room: logic only. `node scripts/test-conditionals-balance.mjs` runs every part in parallel;
   with the name of a part, only that one. */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..');
const IDS = ['lead', 'straight', 'odd', 'shelves', 'law', 'arm'];
/** Fewest measures, and fewest if things are weighed one against one: clever weighing has to be worth it. */
const EXPECTED = { lead: [2, 4], straight: [2, 4], odd: [3, 5], shelves: [3, 4], law: [3, 5], arm: [4, 5] };
const PARTS = ['room', ...IDS.map((id) => `min:${id}`), ...IDS.map((id) => `play:${id}`)];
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
const B = await jiti.import(path.join(ROOT, 'src/features/conditionals/modes/balance/index.ts'));
let checks = 0, failed = 0;
const ok = (yes, what) => { checks++; if (!yes && ++failed <= 12) console.log(`  FAIL ${part}: ${what}`); };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pickOf = (rnd, list) => list[Math.floor(rnd() * list.length)];

/* ---------- what each sentence means, written again from the English and not from say.ts ---------- */
const sum = (kg, g) => g.reduce((n, p) => n + kg[p], 0);
const HOLDS = { top: 4, middle: 8 }, NEEDS = { keel: { lead: 3, shelves: 5 } };
function means(caseId, kg, { say, a, b, place }) {
  const A = sum(kg, a), C = sum(kg, b), rest = Object.keys(kg).filter((p) => !a.includes(p)).map((p) => kg[p]);
  switch (say) {
    case 'heavier': case 'more': return A > C;
    case 'lighter': case 'less': case 'not-as': return A < C;
    case 'same': case 'as': return A === C;
    case 'differ': return A !== C;
    case 'slightly': return A - C === 1 || A - C === 2;
    case 'far': return A - C > 2;
    case 'twice': return A === C * 2;
    case 'more-twice': return A > C * 2;
    case 'less-twice': return A < C * 2;
    case 'heaviest': return A > Math.max(...rest);
    case 'lightest': return A < Math.min(...rest);
    case 'too-heavy': return A > HOLDS[place];
    case 'light-enough': return !(A > HOLDS[place]);
    case 'heavy-enough': return A >= NEEDS[place][caseId];
    case 'not-heavy-enough': return A < NEEDS[place][caseId];
    case 'rule-up': return kg.small < kg.medium && kg.medium < kg.big;
    case 'rule-down': return kg.small > kg.medium && kg.medium > kg.big;
  }
}
/** Does the sub go down straight, with nothing broken? Written again from the story of each case. */
function straight(caseId, kg, l) {
  const at = (id) => sum(kg, Object.keys(kg).filter((p) => l[p] === id));
  if (caseId === 'lead') return at('keel') === 3;
  if (caseId === 'shelves') return at('top') <= 4 && at('middle') <= 8 && at('keel') >= 5;
  if (caseId === 'arm') return at('left') === 2 * at('right');
  return at('left') === at('right');
}

/** Moves the pieces as a player would until the pans hold this. */
function fill(s, m) {
  s = B.choose(s, m.k === 'load' ? { k: 'load', place: m.place, limit: m.limit } : { k: m.long ? 'long' : 'scale' });
  s = B.empty(s);
  const left = m.k === 'load' ? m.pieces : m.left, right = m.k === 'load' ? [] : m.right;
  for (const p of right) { s = B.touch(s, p); if (!s.right.includes(p)) s = B.touch(s, p); }
  for (const p of left) s = B.touch(s, p);
  return s;
}
function load(s, l) {
  s = B.toLoad(s);
  const r = B.caseRules(s.caseId);
  for (const p of Object.keys(s.loading)) s = B.stow(s, p);
  for (const id of r.open) { s = B.light(s, id); for (const p of r.def.room.pieces) if (l[p] === id) { s = B.light(s, id); s = B.stow(s, p); } }
  return s;
}
const worthOf = (s, c) => B.worth(s, s.phase.entry, c.claim);

if (part === 'room') {
  for (const id of IDS) {
    const c = B.caseOf(id), worlds = B.caseRules(id).solver.worlds;
    ok(worlds.length > 5, `${id}: too few worlds`);
    for (const w of worlds) {
      const kg = B.weights(c, w);
      for (const l of B.loadingsOf(c.room).slice(0, 400)) ok((B.trouble(c.room, l, w) === null) === straight(id, kg, l), `${id}: the sub does not obey the story ${JSON.stringify([kg, l])}`);
      for (const m of B.measuresOf(c.room).slice(0, 300)) {
        const x = B.read(c.room, m, w), plain = B.plainClaim(c, m, x);
        ok(means(id, kg, plain), `${id}: "${plain.id}" is not what the scale shows`);
        for (const k of B.claimsFor(c, m)) ok(B.meaning(c, k)(w) === means(id, kg, k), `${id}: ${k.id} in ${JSON.stringify(kg)}`);
        // the plain sentence says all of it: no other reading makes it true
        for (const v of worlds) if (B.read(c.room, m, v) !== x) ok(!B.meaning(c, plain)(v), `${id}: "${plain.id}" is also true with another reading`);
        if (worlds.length > 60 && checks > 3e6) break;
      }
    }
    ok(c.says.every((k) => B.measuresOf(c.room).some((m) => B.claimsFor(c, m).some((x) => x.say === k))), `${id}: a sentence that nobody can say`);
  }
  ok(B.leanOf('level') === 0 && B.leanOf('left') === -1 && B.leanOf('right-slightly') > 0 && B.leanOf('right-slightly') < 1, 'the beam');
} else if (part.startsWith('min:')) {
  const id = part.slice(4), t0 = performance.now(), r = B.caseRules(id), took = performance.now() - t0, c = r.def, [min, single] = EXPECTED[id];
  ok(r.optimum === min, `${id}: needs ${r.optimum}, not ${min}`);
  const one = B.createSolver(c.room, B.measuresOf(c.room).filter((m) => (m.k === 'scale' ? m.left.length === 1 && m.right.length === 1 : m.pieces.length === 1)));
  const d1 = one.best(one.everything).togo;
  ok(d1 === single, `${id}: one against one needs ${d1}, not ${single}`);
  // each tool of the case has to be needed
  for (const [name, keep] of [['the long hook', (m) => !m.long], ['the shelves', (m) => m.k !== 'load'], ['the scale', (m) => m.k !== 'scale' || m.long]]) {
    const all = B.measuresOf(c.room), some = all.filter(keep);
    if (some.length === all.length || !some.length) continue;
    const q = B.createSolver(c.room, some), n = q.best(q.everything).togo;
    ok(n > min, `${id}: it can be done in ${n} without ${name}`);
  }
  if (c.room.dial === 'colours') { const q = B.createSolver({ ...c.room, dial: 'plain' }); ok(q.best(q.everything).togo > min, `${id}: the colours are not needed`); }
  // the whole game by the best way, whatever the cards say: it ends with the fewest tides and three stars
  for (let seed = 1; seed <= 40; seed++) {
    const rnd = random(seed);
    let s = B.newSession(id);
    for (let n = 0; n < 12 && s.phase.k !== 'end'; n++) {
      const next = r.solver.best(B.truth(s)).next;
      if (!next) { const l = r.solver.proven(B.written(s)); ok(!!l, `${id}: the board does not prove it`); s = B.pull(load(s, l)); ok(s.phase.k === 'end', `${id}: ended in ${s.phase.k}`); break; }
      s = B.weigh(fill(s, next), rnd);
      ok(s.phase.k === 'say', `${id}: cannot weigh ${B.measureId(next)}`);
      s = B.answer(s, s.phase.cards.findIndex((x) => !x.slip && worthOf(s, x) === 'full'));
    }
    ok(s.phase.k === 'end' && s.spent === min && s.phase.stars === 3, `${id}: seed ${seed} ends with ${s.spent} tides`);
  }
  console.log(`  ${id}: ${r.solver.worlds.length} possibilities, ${B.measuresOf(c.room).length} measures, fewest ${min}, one against one ${d1}, ready in ${took.toFixed()} ms`);
} else {
  const id = part.slice(5), r = B.caseRules(id), c = r.def, seen = { full: 0, poor: 0, false: 0, rash: 0 }, ends = {}, says = new Set(), kinds = new Set();
  let slow = 0, costs = 0, games = 0;
  const t0 = Date.now();
  for (let seed = 1; seed <= 400 && Date.now() - t0 < 30_000; seed++) {
    const rnd = random(seed * 7919);
    let care = rnd();
    let s = B.newSession(id), turns = 0;
    games++;
    while (s.phase.k !== 'end' && turns++ < 200) {
      const was = s, p = s.phase;
      if (turns === 40) care = 1; // from here on, a player who reads the hints: the game has to end
      ok(!B.isEmpty(B.truth(s)), `${id}: nothing fits what was seen`);
      if (p.k === 'say') {
        const e = s.entries[p.entry], right = p.cards.filter((x) => !x.slip), worths = right.map((x) => worthOf(s, x));
        if (!p.slip) {
          ok(p.cards.length === 4 && right.length === 3, `${id}: ${p.cards.length} cards`);
          ok(worths.filter((w) => w === 'full').length === 1, `${id}: ${worths} for ${JSON.stringify(e.seen)}`);
          ok(worths.every(Boolean) && worths.some((w) => w === 'false' || w === 'rash'), `${id}: a card that should not be there (${worths})`);
          ok(new Set(right.map((x) => x.claim)).size === 3, `${id}: the same card twice`);
          worths.forEach((w) => seen[w]++); right.forEach((x) => says.add(B.readClaim(x.claim).say)); p.cards.forEach((x) => x.slip && kinds.add(x.slip));
          // the cards do not change if the line is closed and opened again
          const again = B.open(B.back(s), p.entry, rnd);
          ok(JSON.stringify(again.phase.cards) === JSON.stringify(p.cards), `${id}: new cards for the same line`);
        }
        const i = rnd() < 0.15 && care < 1 ? Math.floor(rnd() * 4) : p.cards.findIndex((x) => !x.slip && (rnd() < care ? worthOf(s, x) === 'full' : worthOf(s, x) !== 'full'));
        const card = p.cards[Math.max(0, i)], price = B.priceOf(e);
        s = B.answer(s, Math.max(0, i));
        if (card.slip) ok(s.phase.k === 'say' && s.phase.slip === card.slip && s.spent === was.spent && B.back(s) === s && B.undo(s) === s, `${id}: a broken card has to jam, free`);
        else {
          ok(s.entries[p.entry].claim === card.claim && s.spent === was.spent + price, `${id}: wrong price`);
          if (rnd() < 0.15 && B.canUndo(s)) { const u = B.undo(s); ok(u.entries[p.entry].claim === e.claim && u.spent === was.spent && u.entries.length === was.entries.length, `${id}: undo`); s = u; }
        }
        continue;
      }
      const h = B.hint(s);
      ok(!!h, `${id}: no hint in ${p.k}`);
      if (h?.k === 'check' && (care === 1 || rnd() < 0.7)) {
        ok(B.unfounded(s).includes(h.entry), `${id}: that line was fine`);
        const struck = B.strike(s, h.entry);
        ok(struck.entries[h.entry].claim === null && struck.spent === s.spent, `${id}: crossing out is free`);
        s = B.open(struck, h.entry, rnd);
        ok(s.phase.k === 'say', `${id}: a line that cannot be told again`);
        continue;
      }
      if ((h?.k === 'blank' || h?.k === 'poor') && (care === 1 || rnd() < 0.8)) { s = B.open(s, h.entry, rnd); continue; }
      if (h?.k === 'load' || h?.k === 'place' || (care < 1 && rnd() < 0.08)) {
        const l = r.solver.proven(B.written(s)) ?? pickOf(rnd, r.solver.loadings).l;
        s = load(s, l);
        ok(!!B.whole(s), `${id}: not loaded ${JSON.stringify([l, s.loading])}`);
        const ready = s, done = B.pull(s), lit = B.whole(s), good = r.good(lit);
        s = done;
        const proven = B.inside(B.written(ready), good), true_ = B.inside(B.truth(ready), good);
        if (s.phase.k === 'end') { ok(proven && true_ && s.spent === ready.spent, `${id}: it should not have gone down well`); ok(straight(id, B.weights(c, s.phase.world), lit), `${id}: the ending is not straight`); }
        if (s.phase.k === 'refused') { ok(!proven && s.spent === ready.spent + (s.paid.length > ready.paid.length ? 1 : 0) && !straight(id, B.weights(c, s.phase.world), lit), `${id}: refused without a reason`); const b = B.pull(B.toLoad(s)); ok(b.spent === s.spent, `${id}: refused twice, paid twice`); }
        if (s.phase.k === 'sink') {
          ok(proven && !true_ && s.spent === ready.spent + (s.paid.length > ready.paid.length ? 2 : 0) && s.phase.lines.length > 0, `${id}: it sank without a wrong line`);
          const last = s.entries[s.entries.length - 1];
          ok(last.seen.k === 'accident' && means(id, B.weights(c, s.phase.world), B.readClaim(last.claim)), `${id}: the accident says something else`);
        }
        if (s.phase.k === 'clash') ok(s.phase.lines.length > 0 && B.isEmpty(B.written(ready)), `${id}: they did not clash`);
        ends[s.phase.k] = (ends[s.phase.k] ?? 0) + 1;
        continue;
      }
      const next = h?.k === 'weigh' && rnd() < care ? r.solver.best(B.truth(s)).next : pickOf(rnd, B.measuresOf(c.room));
      const f = fill(s, next);
      if (B.already(f) >= 0) { ok(B.weigh(f, rnd) === f, `${id}: weighed twice`); s = B.open(f, B.already(f), rnd); continue; }
      const t = performance.now();
      s = B.weigh(f, rnd);
      slow = Math.max(slow, performance.now() - t);
      ok(s.phase.k === 'say' && s.spent === f.spent + 1, `${id}: could not weigh ${B.measureId(next)}`);
      ok(!B.isEmpty(B.truth(s)), `${id}: an impossible reading`);
    }
    if (s.phase.k === 'end') { costs += s.spent; ok(s.spent >= r.optimum, `${id}: ${s.spent} tides, less than the fewest`); }
    ends.games = (ends.games ?? 0) + (s.phase.k === 'end' ? 1 : 0);
  }
  ok(ends.games === games, `${id}: ${games - ends.games} games of ${games} never end`);
  ok(ends.sink > 0 && ends.refused > 0 && ends.end > 0, `${id}: some ending never comes out ${JSON.stringify(ends)}`);
  ok(c.says.every((k) => says.has(k)), `${id}: never offered: ${c.says.filter((k) => !says.has(k))}`);
  console.log(`  ${id}: ${games} games, ${(costs / ends.games).toFixed(1)} tides on average, cards ${JSON.stringify(seen)}, ends ${JSON.stringify(ends)}, slowest weighing ${slow.toFixed()} ms, slips ${[...kinds].length}`);
}
console.log(`${part}: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
