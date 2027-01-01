/* Testimony, The Records Room: logic and every text. `node scripts/test-conditionals-testimony.mjs`, about 8 s. No browser. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } }), at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals', f));
const T = await at('modes/testimony/index.ts'), X = await at('modes/testimony/story.ts'), { CREW } = await at('crew.ts');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 40) console.log(`  FAIL ${m}`); } };
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const part = (name, f) => { const a = bad, b = n; f(); console.log(`${bad === a ? 'ok  ' : 'FAIL'} ${name} (${n - b})`); };
/** Fewest tubes to call, worked out here by hand. */
const EXPECTED = { bell: 3, cake: 4, key: 5, valve: 6, compass: 6, watch: 5 };
const VERDICT = { bell: { Y1: 'liar' }, cake: { X2: 'liar' }, key: { Y1: 'liar', Y2: 'liar' }, valve: { Z1: 'liar', X2: 'liar' }, compass: { Y1: 'liar', Y2: 'liar' }, watch: { Y1: 'liar', Z1: 'slow' } };
const names = Object.values(CREW).flatMap((c) => c.people);

part('cases: one verdict, the shortest way and nothing decided too early', () => {
  ok(T.CASES.length === 6 && T.LEVELS.every((l) => T.casesOf(l).length === 2), 'two cases for each level');
  for (const c of T.CASES) {
    const r = T.caseRules(c.id);
    ok(r.settled(r.truth), `${c.id}: every line together settles it`);
    for (const w of c.who) ok(r.verdict(r.truth[0])[w] === (VERDICT[c.id][w] ?? 'honest'), `${c.id}: ${w} is ${r.verdict(r.truth[0])[w]}`);
    ok(r.optimum === EXPECTED[c.id], `${c.id}: best is ${r.optimum}`);
    const first = c.lines.filter((l) => !l.after).map((l) => ({ line: l.id, told: 0 }));
    ok(!r.settled(r.fits(first)), `${c.id}: the first lines are not enough`);
    ok(first.some((a) => first.some((b) => a !== b && r.clash(a, b))), `${c.id}: there is a contradiction among the first lines`);
    ok(new Set(c.lines.map((l) => l.id)).size === c.lines.length, `${c.id}: ids`);
    for (const l of c.lines) {
      ok(l.told[0].twist === null && l.told.slice(1).every((t) => t.twist), `${c.id} ${l.id}: the first report is the good one and only that one`);
      ok(l.told.length >= 3, `${c.id} ${l.id}: at least two others`);
      ok((l.kind === 'tape') === !!l.to, `${c.id} ${l.id}: recordings are for somebody`);
      ok(l.told[0].report.by === l.by, `${c.id} ${l.id}: the good report is about who spoke`);
      // nobody has to guess: without this line, or with it, no single record is impossible by itself
      for (let i = 0; i < l.told.length; i++) ok(r.fits([{ line: l.id, told: i }]).length > 0, `${c.id} ${l.id}.${i}: possible by itself`);
      // the good record of a line that matters throws something away
      if (l.told[0].says) ok(r.fits([{ line: l.id, told: 0 }]).length < r.worlds.length, `${c.id} ${l.id}: it says something`);
    }
    for (const a of c.lines) for (const b of c.lines) if (a.id < b.id && r.clash({ line: a.id, told: 0 }, { line: b.id, told: 0 })) { const w = X.whyLine(c.id, a.id, b.id); ok(w.en && w.es && X.soLine(c.id, a.id, b.id).en, `${c.id}: why ${a.id}-${b.id}`); }
  }
});

part('texts: every record, every mistake, in English and in Spanish', () => {
  const whole = (l, tag) => {
    ok(/^[A-Z“]/.test(l.en) && /[.!?”]$/.test(l.en), `${tag}: ${l.en}`); ok(/^[A-ZÁÉÍÓÚÑ¿¡«]/.test(l.es) && /[.!?»]$/.test(l.es), `${tag}: ${l.es}`);
    ok(!/\b(\w+) \1\b/i.test(l.en.replace('had had', 'had')), `${tag}: a word twice: ${l.en}`); ok(!/(?:^| )(\S+) \1(?= |\.|$)/i.test(l.es), `${tag}: a word twice: ${l.es}`);
    ok(!/undefined|null|\$\{|  |'/.test(l.en + l.es), `${tag}: ${l.en} ${l.es}`); ok(!/—|–/.test(l.en + l.es), `${tag}: no dashes`);
  };
  for (const c of T.CASES) {
    const s = X.storyOf(c.id);
    for (const k of ['story', 'goal', 'won', 'truth']) whole(s[k], `${c.id} ${k}`); ok(s.title.en && s.title.es, 'title');
    ok(Object.keys(s.known).length === c.known.length && Object.values(s.known).every(Boolean), `${c.id}: what everybody knows`); Object.values(s.known).forEach((l) => whole(l, `${c.id} known`));
    for (const w of T.caseRules(c.id).worlds) whole(X.factLine(c.id, w), `${c.id} fact`);
    for (const l of c.lines) {
      whole({ en: l.quote[0], es: l.quote[1] }, `${c.id} ${l.id} quote`); ok(l.ask[0] && l.ask[1], 'ask');
      const good = new Set(), seen = new Map();
      l.told.forEach((t, i) => {
        const all = T.forms(t.report); ok(all.length === T.formsOf(l, i), `${c.id} ${l.id}.${i}: number of forms`);
        for (const f of all) { whole(f, `${c.id} ${l.id}.${i}`); ok(f.en.length < 96, `long: ${f.en}`); if (i === 0) good.add(f.en); ok(!seen.has(f.en) || seen.get(f.en) === i, `${c.id} ${l.id}: two reports with the same words: ${f.en}`); seen.set(f.en, i); }
        if (t.twist) { const q = X.twistLine(c.id, { line: l.id, told: i, form: 0 }); whole(q, 'twist'); }
      });
      l.told.forEach((t, i) => { for (const slip of T.slipsOf(t.report)) { const b = T.broken(t.report, slip); ok(!seen.has(b.en), `a mistake that is good English: ${b.en}`); ok(seen.get(b.fix.en) === i, `${b.en}: its correction is the same report`); ok(b.why[0] && b.why[1] && /^[A-Z“]/.test(b.why[0]), 'why'); whole({ en: b.en, es: b.es }, 'broken'); } });
      // what is still acceptable is never given as another thing: the same words with the verb not moved back
      const past = l.quote[0].match(/\b(was|were|left|closed|rang|kept|gave|stopped|took|untied|slept|heard|saw|looked|never had|never touched)\b/); void past;
      for (const t of l.told.slice(1)) if (t.report.k === 'that' && t.twist === 'tense') ok(/\bwould|was going to|could\b/.test(t.report.clause[0]), `${c.id} ${l.id}: a tense that changes the meaning for sure: ${t.report.clause[0]}`);
    }
  }
  for (const r of Object.values(X.RULES)) { whole(r.means, 'rule'); whole(r.example, 'example'); }
  for (const w of X.WORDS) ok(w.en && w.es, 'word'); for (const f of Object.values(X.FORMS)) ok(X.WORDS.some((w) => w.en === f), `form of ${f}`);
});

part('cards: three that can be written and one broken, never two alike', () => {
  for (const c of T.CASES) for (const l of c.lines) { const where = [0, 0, 0, 0], model = new Map();
    for (let k = 0; k < 120; k++) { const cards = T.deal(c, l.id, random(k * 7 + l.id.length)); ok(cards.length === 4 && cards.filter((x) => x.slip).length === 1 && cards.filter((x) => !x.slip && x.told === 0).length === 1, `${c.id} ${l.id}: deal`);
      ok(new Set(cards.map((x) => (x.slip ? X.brokenLine(c.id, x) : X.recordLine(c.id, x)).en)).size === 4, `${c.id} ${l.id}: alike`); where[cards.findIndex((x) => !x.slip && x.told === 0)]++; const b = cards.find((x) => x.slip); model.set(b.told === 0, (model.get(b.told === 0) ?? 0) + 1); }
    ok(where.every((x) => x > 10), `${c.id} ${l.id}: the good one is anywhere: ${where}`); ok(model.get(true) < 70 && model.get(false) > 50, `${c.id} ${l.id}: the broken card gives nothing away`); }
});

const file = (s, good = true, rnd = Math.random) => { const p = s.phase, i = p.cards.findIndex((c) => !c.slip && (c.told === 0) === good); return T.answer(s, i < 0 ? 0 : i, rnd); };
const verdictOf = (c) => T.caseRules(c.id).verdict(T.caseRules(c.id).truth[0]);
const judge = (s, v) => { let x = T.toJudge(s); for (const [w, l] of Object.entries(v)) if (x.marks[w] !== l) x = T.mark(x, w, l); return T.seal(x); };
/** Plays one of the shortest ways. */
function best(c, rnd = random(3)) {
  const r = T.caseRules(c.id), want = r.proofs[0]; let s = T.newSession(c.id);
  for (let guard = 0; guard < 40; guard++) {
    const next = want.find((id) => T.stateOf(s, r.line(id)) === 'open');
    if (next) { s = file(T.call(s, next, rnd)); continue; }
    if (want.every((id) => T.stateOf(s, r.line(id)) === 'heard')) break;
    ok(T.hint(s)?.k === 'tie', `${c.id}: the hint says tie (${T.hint(s)?.k})`);
    let done = false;
    for (let a = 0; a < s.entries.length && !done; a++) for (let b = a + 1; b < s.entries.length && !done; b++) if (!T.tied(s, a, b) && r.clash(s.entries[a].claim, s.entries[b].claim)) { s = T.tie(T.pick(T.pick(s, a), b)); ok(s.phase.k === 'clash', 'tied'); s = T.back(s); done = true; }
  }
  return s;
}
part('play: the best way gives three stars', () => {
  for (const c of T.CASES) { let s = best(c); ok(T.hint(s)?.k === 'judge', `${c.id}: enough`); s = judge(s, verdictOf(c)); ok(s.phase.k === 'end' && s.phase.stars === 3 && s.spent === T.caseRules(c.id).optimum && !s.review.length && s.firstTry === s.sentences, `${c.id}: ${s.phase.k} ${s.spent}`); }
});
part('play: what goes wrong, and what it costs', () => {
  const c = T.caseOf('bell'), r = random(5); let s = T.newSession('bell');
  ok(T.call(s, 't1') === s, 'a shut line stays shut'); s = T.call(s, 'c1', r); ok(s.spent === 1, 'a call is a tide');
  const broken = s.phase.cards.findIndex((x) => x.slip); let j = T.answer(s, broken); ok(j.phase.slip && j.spent === 1 && j.review.length === 1, 'a broken sentence jams for free'); ok(T.back(j) === j, 'and it has to be said well');
  s = file(j); ok(s.phase.k === 'desk' && s.spent === 1 && s.firstTry === 0, 'then it is filed');
  s = file(T.call(s, 'p1', r)); ok(!T.allowed({ ...s, marks: { X1: 'liar', Y1: 'liar' } }), 'two liars do not fit'); ok(T.allowed({ ...s, marks: { X1: 'liar' } }), 'one does');
  let w = judge(s, { X1: 'honest', Y1: 'liar', Z1: 'honest' }); ok(w.phase.k === 'refused' && w.spent === 3, 'not proven yet'); ok(judge(T.back(w), { X1: 'honest', Y1: 'liar', Z1: 'honest' }).spent === 3, 'the same again is free');
  w = judge(s, { X1: 'honest', Y1: 'honest', Z1: 'liar' }); ok(w.phase.k === 'against' && w.phase.lines.length === 2 && w.phase.marked, 'against the file');
  const x = T.tie(T.pick(T.pick(s, 0), 1)); ok(x.phase.k === 'clash' && x.spent === 2 && x.phase.opened.length === 3, 'a contradiction is free and opens lines'); ok(T.tie(T.pick(T.pick(T.back(x), 0), 1)).phase.k === 'desk', 'only once');
  // the same with a wrong record: "she would ring" hides the contradiction
  const wrong = (s0, e, told) => T.answer({ ...T.open(s0, e, r), phase: { k: 'file', entry: e, cards: [{ line: s0.entries[e].line, told, form: 0 }] } }, 0);
  let y = wrong(s, 0, 3); ok(y.spent === 3 && !T.faithful(y.entries[0]), 'writing again costs a tide'); let z = T.tie(T.pick(T.pick(y, 0), 1)); ok(z.phase.k === 'loose' && z.spent === 4, 'they fit together'); ok(T.hint(T.back(z)).k === 'check', 'listen again');
  y = T.undo(y); ok(y.spent === 2 && T.faithful(y.entries[0]), 'undo gives it back');
  // and a wrong record can invent one
  const v = T.newSession('key'); let k = v; for (const id of ['p1', 's1', 'h1']) k = file(T.call(k, id, r)); k = wrong(k, 2, 3); z = T.tie(T.pick(T.pick(k, 0), 2)); ok(z.phase.k === 'objection' && z.phase.wrong.join() === '2' && z.mishaps === 1 && z.review.some((q) => q.type === 'sense'), 'nobody said that');
  // a file that proves it with a wrong record
  let b = best(T.caseOf('valve')); const i = b.entries.findIndex((e) => e.line === 'tt'); b = wrong(b, i, 2); b = judge(b, verdictOf(T.caseOf('valve'))); ok(b.phase.k === 'sink' && b.phase.lines.join() === String(i), `the file jams at the record ${i}: ${b.phase.k}`);
  // a file that cannot be true
  let u = T.newSession('bell'); u = file(T.call(u, 'p1', r)); u = file(T.call(u, 'c1', r)); u = T.back(T.tie(T.pick(T.pick(u, 0), 1))); u = file(T.call(u, 't1', r)); u = wrong(u, 2, 2); ok(['refused', 'against', 'sink'].includes(judge(u, verdictOf(c)).phase.k), 'a wrong record never wins');
});
part('play: 1,500 games at random end or can go on, and never break', () => {
  const ends = { end: 0 };
  for (let g = 0; g < 1500; g++) {
    const rnd = random(g * 31 + 7), c = T.CASES[g % 6], r = T.caseRules(c.id); let s = T.newSession(c.id), spent = 0;
    for (let m = 0; m < 160 && s.phase.k !== 'end'; m++) {
      const q = rnd(), p = s.phase, was = s;
      if (p.k === 'file') s = T.answer(s, rnd() < 0.75 ? p.cards.findIndex((x) => !x.slip && x.told === 0) : Math.floor(rnd() * 4));
      else if (p.k !== 'desk') { if (p.k === 'judge') { const v = rnd() < 0.6 ? verdictOf(c) : Object.fromEntries(c.who.map((w) => [w, c.labels[Math.floor(rnd() * c.labels.length)]])); s = judge(s, v); if (s.phase.k === 'judge') s = T.back(s); } else s = T.back(s); }
      else if (q < 0.45) s = T.call(s, c.lines[Math.floor(rnd() * c.lines.length)].id, rnd);
      else if (q < 0.7 && s.entries.length > 1) s = T.tie(T.pick(T.pick(s, Math.floor(rnd() * s.entries.length)), Math.floor(rnd() * s.entries.length)));
      else if (q < 0.8 && s.entries.length) s = T.open(s, Math.floor(rnd() * s.entries.length), rnd);
      else if (q < 0.85) s = T.undo(s); else s = T.toJudge(s);
      const h = T.hint(s); if (h) { const l = X.hintLine(h); ok(l.en && l.es, 'hint'); ok(h.k !== 'blank' || !s.entries[h.entry].claim, 'blank'); }
      ok(s.spent >= 0 && JSON.parse(JSON.stringify(s)).spent === s.spent, 'numbers'); if (s.phase.k === 'refused') ok(!r.agrees(s.phase.world, s.marks), 'the example is another one'); if (s.phase.k === 'against') ok(s.phase.lines.length > 0, 'lines'); if (s.phase.k === 'loose') X.factLine(c.id, s.phase.world);
      if (s.phase.k === 'clash') ok(T.faithful(s.entries[s.phase.pair[0]]) && X.whyLine(c.id, s.entries[s.phase.pair[0]].line, s.entries[s.phase.pair[1]].line).en, 'why'); spent = s.spent; void was;
    }
    if (s.phase.k === 'end') { ends.end++; ok(r.settled(T.written(s)) && !T.wrongOnes(s).length && s.spent >= r.optimum, `${c.id}: a win is earned`); }
  }
  ok(ends.end > 300, `enough of them end: ${ends.end}`);
});
part('names come from crew.ts', async () => { const fs = await import('node:fs'); const dir = path.join(ROOT, 'src/features/conditionals/modes/testimony'); for (const f of fs.readdirSync(dir, { recursive: true })) if (/\.tsx?$/.test(f)) { const t = fs.readFileSync(path.join(dir, f), 'utf8'); for (const x of names) ok(!new RegExp(`\\b${x}\\b`).test(t), `${f} writes the name ${x}`); } });
await new Promise((r) => setTimeout(r, 50));
console.log(`\n${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
