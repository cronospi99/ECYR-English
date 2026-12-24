#!/usr/bin/env node
/** Pruebas de las reglas de Class Wars (energía, llaves, cajas, adivinar, metas, empates y partidas simuladas con bots): npm run test:classwars */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const load = (f) => jiti.import(path.join(ROOT, 'src/features/classwars/game', f));
const { Sim } = await load('sim.ts');
const { botThink } = await load('bots.ts');
const K = await load('constants.ts');
const D = await load('defs.ts');
const M = await load('map.ts');
const C = await load('climb.ts');
const { planDay } = await load('day.ts');
const L = await load('learn.ts');
const Q = await load('shuffle.ts');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const person = (o = {}) => ({ peer: 'x' + Math.random(), name: 'P', char: 0, uid: null, guest: true, bot: false, ...o });
/** A match with a fixed seed: same result every time. */
function match(game, o = {}) {
  const s = new Sim(o.seed ?? 7, { durationMs: 5 * 60000, goal: 0, portals: 9, startEnergy: 1500, game, teams: 2, botLevel: 1, ...o });
  s.rand = K.rng((o.seed ?? 7) * 31 + 5);
  return s;
}
const run = (s, ms) => { for (const end = s.now + ms; s.now < end && !s.ended;) s.step(); };

/* --- energy: earned by answering, spent by moving and shooting */
{
  const s = match('arena', { startEnergy: 1500 });
  const p = s.addPlayer(person({ peer: null, bot: true }));
  let secs = 0;
  while (p.en > 0 && secs < 60) { p.mx = Math.cos(s.now / 700); p.my = Math.sin(s.now / 700); s.step(); secs += K.TICK_MS / 1000; }
  ok(secs > 17 && secs < 40, `1500 energy = a run of about 20 s (got ${secs.toFixed(1)})`);
  const x = p.x; p.mx = 1; run(s, 500);
  ok(Math.abs(p.x - x) < 2, 'without energy you cannot walk');
  s.answer(p, true);
  ok(p.en === 1500, `a correct answer gives 1500 (got ${p.en})`);
  const t = match('arena', { answerEnergy: 3000, startEnergy: 200 });
  const q = t.addPlayer(person());
  t.answer(q, true);
  ok(q.en === 3200, 'the teacher chooses the energy per answer');
  ok(D.upCost('en', 1, 3000) === 2 * D.upCost('en', 1, 1500), 'upgrade prices follow the energy per answer');
  const e0 = q.en; q.pendingShot = true; q.fx = {}; t.fire(q);
  ok(q.en === e0 - D.WEAPONS[0].en && D.WEAPONS[0].en >= 15, 'every shot costs energy');
}

/* --- keys and boxes */
{
  const s = match('arena');
  const p = s.addPlayer(person());
  s.setupBoxes(1);
  const b = [...s.boxes.values()][0];
  const touch = () => { b.readyAt = 0; p.x = p.tx = b.x; p.y = p.ty = b.y; s.step(); };
  for (let i = 0; i < K.KEYS_START; i++) touch();
  ok(p.boxes === K.KEYS_START && p.keys === 0, 'one key per box');
  touch();
  ok(p.boxes === K.KEYS_START && s.events.some((e) => e[0] === 'nk'), 'no key, no box (and the player is told)');
  s.answer(p, true); touch();
  ok(p.boxes === K.KEYS_START + 1 && p.keys === K.KEYS_PER_ANSWER - 1, 'a correct answer gives keys');
  for (let i = 0; i < 9; i++) s.answer(p, true);
  ok(p.keys === K.KEYS_MAX, 'keys have a maximum');
  p.dia = 100000;
  let worst = 0;
  for (let i = 0; i < 1500; i++) { const d = p.dia; p.keys = 1; s.gems.clear(); s.openBox(p, b); worst = Math.max(worst, Math.abs(p.dia - d)); p.dia = 100000; }
  ok(worst <= K.BOX_CAP, `no box moves more than ${K.BOX_CAP} diamonds (got ${worst})`);
}

/* --- guessing must pay clearly less than reading */
{
  const pay = (think, right) => {
    const s = match('arena', { durationMs: 1e9 });
    const p = s.addPlayer(person());
    const r = K.rng(99);
    s.setQuiz(p, true);
    const e0 = p.en, t0 = s.now;
    let last = -1e9, misses = 0;
    while (s.now - t0 < 600000) {
      const shown = s.now; run(s, think);
      const good = r() < right;
      s.answer(p, good);
      misses = good ? 0 : misses + 1;
      run(s, good ? 750 : K.wrongPause(think, misses));
      last = shown;
    }
    return last > 0 ? (p.en - e0) / 600 : 0;
  };
  const read = pay(6000, 0.9), guess3 = pay(700, 1 / 3), guess4 = pay(700, 1 / 4);
  ok(guess3 < read / 2, `guessing with 3 options pays less than half of reading (${guess3.toFixed(0)} vs ${read.toFixed(0)} per second)`);
  ok(guess4 < read / 2, `guessing with 4 options pays less than half of reading (${guess4.toFixed(0)} vs ${read.toFixed(0)})`);
  const s = match('arena'); const p = s.addPlayer(person());
  s.answer(p, false);
  ok(s.answer(p, true) === false && p.correct === 0, 'no answers while the correction is on screen');
}

/* --- race: boxes alone never win it */
{
  const s = match('arena', { goal: 1000 });
  const p = s.addPlayer(person());
  s.setupBoxes(1);
  const b = [...s.boxes.values()][0];
  for (let i = 0; i < 400; i++) { p.keys = 1; s.gems.clear(); s.openBox(p, b); }
  ok(p.dia <= 500, `boxes cover at most half of the goal (got ${p.dia})`);
  for (let i = 0; i < 20 && p.dia < 1000; i++) s.answer(p, true);
  s.step();
  ok(s.winner === p.idx && p.correct >= 10, 'answers finish the race');
}

/* --- Sky Detention: launches score, and a silent phone still flies */
{
  const s = match('kb');
  const a = s.addPlayer(person()), z = s.addPlayer(person());
  for (const p of [a, z]) { p.fx = {}; p.hasT = true; p.lastAcceptT = 0; }
  const x = z.x;
  s.damage(z, 12, a, 900, 0);
  run(s, 200);
  ok(z.x === x, 'the phone gets a moment to fly by itself');
  run(s, 800);
  ok(Math.abs(z.x - x) > 30, 'a phone that does not answer is moved by the host');
  z.dia = 340;
  const d = a.dia;
  z.lastHitAt = s.now; z.lastHitBy = a.idx;
  s.ko(z, a);
  ok(a.dia === d + K.KB_LAUNCH && z.dia === 340, 'a launch gives points and takes none away');
}

/* --- Splash Recess: a tie gets overtime, then answers decide, then it is a draw */
{
  const s = match('paint', { durationMs: 1000 });
  const p = s.addPlayer(person()), q = s.addPlayer(person());
  for (const o of [p, q]) o.connected = false;
  s.teamCells = [40, 40];
  run(s, 1200);
  ok(!s.ended && s.overtime && s.remainingMs > 25000, 'level teams play overtime');
  s.teamCells = [40, 40];
  ok(s.leadingTeam() === -1, 'still level = draw');
  q.correct = 3;
  ok(s.leadingTeam() === q.team, 'the team with more right answers breaks the tie');
  run(s, K.OVERTIME_MS + 100);
  ok(s.ended && s.winnerTeam === q.team, 'overtime ends the match');
}

/* --- race: stations you keep, and a last call when the first one arrives */
{
  const s = match('arena', { goal: 1000 });
  const p = s.addPlayer(person()), q = s.addPlayer(person());
  p.dia = 520; s.loseDia(p, 400);
  ok(p.dia === 500, `a station you reached is never lost (got ${p.dia})`);
  p.dia = 1010; q.dia = 300; s.step();
  ok(!s.ended && p.fin === 1 && p.dia === 1000 && s.remainingMs <= K.RACE_LAST_MS, 'the first arrival starts the last minute');
  q.dia = 1000; s.step();
  ok(s.ended && s.winner === p.idx && s.rank(p, q) < 0, 'everybody in: the race ends, first arrival wins');
}

/* --- Splash Recess: a classroom painted whole locks; three in a row empty a bucket */
{
  const s = match('paint');
  const p = s.addPlayer(person()), q = s.addPlayer(person());
  const room = s.locks.find((r) => r.cells.length > 5), cols = M.paintCols(s.map);
  const at = (i) => [((i % cols) + 0.5) * K.PAINT_CELL, (Math.floor(i / cols) + 0.5) * K.PAINT_CELL];
  for (const i of room.cells) s.paintAt(...at(i), 20, p.team, p);
  ok(room.until > s.now && room.team === p.team, 'a classroom painted whole locks');
  ok(s.paintAt(...at(room.cells[0]), 20, q.team, q) === 0, 'nobody can repaint a locked classroom');
  run(s, K.ROOM_LOCK_MS + 100);
  ok(s.paintAt(...at(room.cells[0]), 20, q.team, q) > 0, 'after a while it opens again');
  s.events = []; for (let i = 0; i < K.BUCKET_STREAK; i++) s.answer(p, true);
  ok(s.events.some((e) => e[0] === 'bk2'), 'right answers in a row empty a paint bucket');
}

/* --- Sky Detention: whoever leads is wanted */
{
  const s = match('kb');
  const [a, b, c] = [0, 1, 2].map(() => s.addPlayer(person()));
  a.dia = 300; for (let i = 0; i < 31; i++) s.step();
  ok(s.wanted === a.idx, 'the leader is wanted');
  s.ko(a, b); s.ko(c, b);
  ok(b.dia === K.KB_LAUNCH * K.WANTED_X + K.KB_LAUNCH, 'launching the wanted one pays double');
}

/* --- the school day */
{
  ok(planDay('arena', 8 * 60000).map((e) => e.k).join() === 'entry,recess,exam,swap,bell', 'an 8-minute match has its five moments');
  const s = match('arena', { day: true, durationMs: 8 * 60000 });
  const p = s.addPlayer(person()), q = s.addPlayer(person());
  p.fx = {}; q.fx = {}; s.step();
  s.damage(q, 30, p, 0, 0);
  ok(q.hp === 100 && q.sh === 100, 'nobody is hit during the entry');
  const on = (k) => { for (const e of s.agenda) if (e.k === k) { s.now = e.at - 11000; } let n = 0; while (s.day?.k !== k && n++ < 1000) s.step(); };
  on('recess');
  p.x = p.tx = s.day.x; p.y = p.ty = s.day.y; const e0 = p.en; s.answer(p, true);
  ok(p.en - e0 === 3000, 'recess: answering in the marked place gives double');
  on('exam');
  ok(s.examDue, 'the pop quiz is announced to the host');
  const e1 = p.en, e2 = q.en; s.examDone([p.idx], true);
  ok(p.en - e1 === 3000 && q.en - e2 === 1500, 'pop quiz: the ones who got it right are paid, and the prize is for everybody');
  const b4 = [p.x, p.y]; on('swap');
  ok(Math.hypot(p.x - b4[0], p.y - b4[1]) > 60, 'class change moves everybody');
  on('bell'); p.ansLock = 0; const d0 = p.dia, e3 = p.en; s.answer(p, true);
  ok(p.en - e3 >= 3000 && p.dia === d0 + K.BELL_DIA, 'the final bell doubles answers');
  const left = s.remainingMs; s.addTime(60000);
  ok(s.remainingMs === left + 60000 && s.day?.k !== 'bell', 'one more minute, and the bell waits');
}

/* --- maps: nothing is out of reach */
{
  let bad = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const m = M.generateMap(seed * 97, 9, 'arena', seed % 4), st = 32, W = Math.floor(m.w / st), H = Math.floor(m.h / st);
    const free = (x, y) => { const [a, b] = M.resolve(m, x, y); return Math.hypot(a - x, b - y) < 1; };
    const seen = new Set(), key = (i, j) => j * W + i, from = m.burrows[0], q = [[Math.floor(from.x / st), Math.floor((from.y + 62) / st)]];
    seen.add(key(...q[0]));
    while (q.length) { const [i, j] = q.pop(); for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 1 || b < 1 || a >= W || b >= H || seen.has(key(a, b)) || !free((a + 0.5) * st, (b + 0.5) * st)) continue; seen.add(key(a, b)); q.push([a, b]); } }
    const near = (x, y) => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (seen.has(key(Math.floor(x / st) + a, Math.floor(y / st) + b))) return true; return false; };
    if (m.burrows.some((b) => !near(b.x, b.y + 62)) || m.rooms.some((r) => !near(r.x + r.w / 2, r.y + r.h - 40))) bad++;
  }
  ok(bad === 0, `200 lawns without closed places (bad: ${bad})`);
}

/* --- Top of the Class: every tower can be climbed, and climbing costs energy */
{
  const climb = (seed, floors, o = {}) => {
    const s = match('climb', { seed: seed * 7919, size: floors, durationMs: 7 * 60000, startEnergy: 1e9, ...o });
    const p = s.addPlayer(person({ peer: null, bot: true }));
    while (!s.ended) { botThink(s, p); p.brain.nextQuiz = 1e12; s.step(); s.events = []; }
    return { s, p };
  };
  let stuck = 0;
  for (let i = 1; i <= 60; i++) if (!climb(i, 8 + (i % 4) * 6).p.fin) stuck++;
  ok(stuck === 0, `60 towers of 8 to 26 floors have a way to the top (stuck: ${stuck})`);
  const s = match('climb', { size: 8 });
  const p = s.addPlayer(person());
  s.payJumps(p, 0); const e0 = p.en; s.payJumps(p, 2);
  ok(e0 - p.en === 2 * C.JUMP_ENERGY, 'every jump costs energy');
  const t = s.map.tower;
  Object.assign(p, { hasT: true, tx: 300, ty: t.ground - 3 * C.STOREY_H }); s.step();
  ok(p.dia === 3 * C.STOREY_M, `height counts in metres (got ${p.dia})`);
  p.ty = t.ground; s.step();
  ok(p.dia === 3 * C.STOREY_M, 'falling does not take your best height away');
  p.ty = t.summit; s.step();
  ok(p.fin === 1 && s.ended && s.winner === p.idx, 'the summit is the end');
}

/* --- whole matches with bots that know more or less: knowing must show in the result */
const rank = (v) => { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const o = []; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) o[s[k][1]] = (i + j - 1) / 2; i = j; } return o; };
const corr = (a, b) => { const x = rank(a), y = rank(b), m = (x.length - 1) / 2; let q = 0, d = 0, e = 0; x.forEach((v, i) => { q += (v - m) * (y[i] - m); d += (v - m) ** 2; e += (y[i] - m) ** 2; }); return q / Math.sqrt(d * e || 1); };
function play(game, seed, n, o = {}) {
  const s = match(game, { seed, day: true, ...o });
  for (let i = 0; i < n; i++) s.addPlayer(person({ peer: null, bot: true, char: (seed + i * 7) % 25 }));
  s.setupBoxes(K.boxCount(n));
  let study = 0, all = 0;
  while (!s.ended) {
    s.examDue = false;
    for (const p of s.players) { botThink(s, p); p.brain.acc = 0.35 + (0.6 * p.idx) / (n - 1); all++; if (p.inQuiz) study++; }
    s.step();
    s.events = [];
  }
  return { s, study: study / all, link: corr(s.players.map((p) => (p.fin ? 1e6 - p.fin : p.dia)), s.players.map((p) => p.correct)) };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [game, label] of [['arena', 'Classic'], ['kb', 'Sky Detention'], ['climb', 'Top of the Class']]) {
  const r = [11, 12, 13, 14, 15, 16].map((seed) => play(game, seed, 16, game === 'climb' ? { size: 14 } : {}));
  const link = mean(r.map((x) => x.link)), study = mean(r.map((x) => x.study)), right = mean(r.map((x) => mean(x.s.players.map((p) => p.correct))));
  console.log(`  ${label}: aciertos y puesto ${link.toFixed(2)} · tiempo respondiendo ${(study * 100).toFixed(0)} % · aciertos por jugador ${right.toFixed(1)}`);
  ok(link >= 0.4, `${label}: right answers show in the final place (${link.toFixed(2)})`);
  ok(study > 0.18 && study < 0.55, `${label}: a good part of the time goes to questions, most of it to playing (${study.toFixed(2)})`);
}
{
  const r = [21, 22, 23].map((seed) => play('arena', seed, 16, { goal: 1000, durationMs: 15 * 60000 }));
  ok(r.every((x) => x.s.winner >= 0 && x.s.players[x.s.winner].correct >= 10), 'Race: the winner answered at least 10');
  console.log('  Race a 1.000: minutos', r.map((x) => (x.s.now / 60000).toFixed(1)).join(', '));
}

/* --- a match survives a reload: saved as text, picked up by a new simulation */
for (const game of ['arena', 'paint', 'kb', 'climb']) {
  const o = { game, seed: 21, size: game === 'climb' ? 12 : 1, day: true, durationMs: 4 * 60000 };
  const a = match(game, o);
  const kid = a.addPlayer(person({ uid: 'u1', name: 'Ana' }));
  for (let i = 0; i < 6; i++) a.addPlayer(person({ peer: null, bot: true, name: 'B' + i }));
  a.setupBoxes(12);
  a.answer(kid, true); a.now += 1; a.buy(kid, 'en');
  for (let t = 0; t < 80 * 30; t++) { for (const p of a.players) if (p.bot) botThink(a, p); a.step(); }
  a.addTime(60000);
  const saved = JSON.parse(JSON.stringify({ settings: a.settings, dump: a.dump() }));
  const b = new Sim(21, saved.settings);
  b.restore(saved.dump);
  const view = (s) => JSON.stringify([s.now, s.remainingMs, s.teamCells, s.fins, s.wanted, s.full().boxes, s.full().paint, s.full().locks, s.players.map((p) => [p.name, Math.round(p.x), Math.round(p.y), p.dia, Math.round(p.en), p.keys, p.correct, p.ups, p.team, p.fin])]);
  ok(view(a) === view(b), `${game}: the saved match comes back the same`);
  b.rand = K.rng(3);
  for (let t = 0; t < 400 * 30 && !b.ended; t++) { if (b.examDue) b.examDone([], false); for (const p of b.players) if (p.bot) botThink(b, p); b.step(); }
  ok(b.ended && b.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.en)), `${game}: and it can be played to the end`);
}

/* --- sent out by the teacher */
{
  const s = match('arena');
  const p = s.addPlayer(person()), q = s.addPlayer(person());
  p.dia = 300; q.dia = 100;
  s.expel(p); run(s, 1000);
  ok(p.out && !p.connected && p.dia === 0 && q.connected, 'a player sent out leaves the board');
}

/* --- questions: what the class misses, who needs help, and what comes next */
{
  const qs = Array.from({ length: 40 }, (_, i) => ({ q: 'Q' + i, o: ['a', 'b', 'c'], a: 0 }));
  const st = new Map();
  for (let i = 0; i < 4; i++) L.note(st, qs[1], i < 3 ? 1 : 0, i); // three of four miss it, always with "b"
  for (let i = 0; i < 4; i++) L.note(st, qs[2], 0, i);
  L.note(st, qs[3], 2, 0); L.note(st, qs[3], 0, 0);
  const people = [{ idx: 0, name: 'Ana', correct: 1, wrong: 4 }, { idx: 1, name: 'Beto', correct: 6, wrong: 1 }, { idx: 2, name: '=Cami;', correct: 5, wrong: 1 }, { idx: 3, name: 'Dani', correct: 1, wrong: 0 }];
  const r = L.makeReport(people, st.values());
  ok(r.questions[0].q === 'Q1' && r.questions[0].pct === 25 && r.questions[0].trap === 'b' && r.questions[0].names.join() === 'Ana,Beto,=Cami;', 'the report puts the most missed question first, with its usual mistake');
  ok(r.questions.at(-1).q === 'Q2' && r.questions.at(-1).pct === 100, 'and the one nobody missed last');
  ok(r.players[0].name === 'Ana' && r.players[0].help === 'low' && r.players.find((p) => p.name === 'Dani').help === 'few', 'it points out who needs a hand');
  ok(r.pct === Math.round((13 / 19) * 100) && r.answers === 19, 'group result');
  const csv = L.reportCsv(r, true);
  ok(csv.includes('"\'=Cami;"') && csv.includes('Q1;a;4;3;25;b'), 'the file for Excel is safe and complete');
  const order = qs.map((_, i) => i), hard = (i) => L.hardness(qs[i], st, {});
  const strong = [...order], weak = [...order], same = [...order];
  L.choose(strong, 0, 8, 1, hard); L.choose(weak, 0, 8, -1, hard); L.choose(same, 0, 8, 0, hard);
  ok(strong[0] === 1 && weak[0] === 2 && same.join() === order.join(), 'who is flying gets the hard ones first, who struggles the easy ones');
  ok([strong, weak].every((x) => [...x].sort((a, b) => a - b).join() === order.join()), 'no question is lost on the way');
  const last = []; for (let i = 0; i < 8; i++) L.remember(last, true);
  ok(L.mood(last) === 1 && L.mood([0, 1, 0, 1, 0]) === -1 && L.mood([1, 1]) === 0, 'the level follows the last answers');
  const a = Q.shuffleOptions(qs, Q.seeded(9)), b = Q.shuffleOptions(qs, Q.seeded(9));
  ok(JSON.stringify(a) === JSON.stringify(b) && a.some((x) => x.a !== 0), 'after a reload the options come in the same order');
}

/* --- nobody starts over the void in Sky Detention */
{
  let bad = 0;
  for (let sd = 1; sd <= 80; sd++) for (const size of [0, 1, 2, 3]) { const m = M.generateMap(sd * 13, 9, 'kb', size); for (const b of m.burrows) if (!m.plats.some((p) => !p.mv && p.y > b.y && b.x > p.x + 20 && b.x < p.x + p.w - 20)) bad++; }
  ok(bad === 0, `every start in Sky Detention has a floor below (${bad} do not)`);
}

console.log(`Class Wars: ${pass} pruebas bien, ${fail} mal`);
process.exit(fail ? 1 : 0);
