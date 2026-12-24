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

/* --- whole matches with bots that know more or less: knowing must show in the result */
const rank = (v) => { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const o = []; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) o[s[k][1]] = (i + j - 1) / 2; i = j; } return o; };
const corr = (a, b) => { const x = rank(a), y = rank(b), m = (x.length - 1) / 2; let q = 0, d = 0, e = 0; x.forEach((v, i) => { q += (v - m) * (y[i] - m); d += (v - m) ** 2; e += (y[i] - m) ** 2; }); return q / Math.sqrt(d * e || 1); };
function play(game, seed, n, o = {}) {
  const s = match(game, { seed, ...o });
  for (let i = 0; i < n; i++) s.addPlayer(person({ peer: null, bot: true, char: (seed + i * 7) % 25 }));
  s.setupBoxes(K.boxCount(n));
  let study = 0, all = 0;
  while (!s.ended) {
    for (const p of s.players) { botThink(s, p); p.brain.acc = 0.35 + (0.6 * p.idx) / (n - 1); all++; if (p.inQuiz) study++; }
    s.step();
    s.events = [];
  }
  return { s, study: study / all, link: corr(s.players.map((p) => p.dia), s.players.map((p) => p.correct)) };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const [game, label] of [['arena', 'Classic'], ['kb', 'Sky Detention']]) {
  const r = [11, 12, 13, 14, 15, 16].map((seed) => play(game, seed, 16));
  const link = mean(r.map((x) => x.link)), study = mean(r.map((x) => x.study)), right = mean(r.map((x) => mean(x.s.players.map((p) => p.correct))));
  console.log(`  ${label}: aciertos y puesto ${link.toFixed(2)} · tiempo respondiendo ${(study * 100).toFixed(0)} % · aciertos por jugador ${right.toFixed(1)}`);
  ok(link >= 0.4, `${label}: right answers show in the final place (${link.toFixed(2)})`);
  ok(study > 0.18 && study < 0.5, `${label}: a good part of the time goes to questions, most of it to playing (${study.toFixed(2)})`);
}
{
  const r = [21, 22, 23].map((seed) => play('arena', seed, 16, { goal: 1000, durationMs: 15 * 60000 }));
  ok(r.every((x) => x.s.winner >= 0 && x.s.players[x.s.winner].correct >= 10), 'Race: the winner answered at least 10');
  console.log('  Race a 1.000: minutos', r.map((x) => (x.s.now / 60000).toFixed(1)).join(', '));
}

console.log(`Class Wars: ${pass} pruebas bien, ${fail} mal`);
process.exit(fail ? 1 : 0);
