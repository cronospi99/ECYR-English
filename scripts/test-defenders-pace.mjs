#!/usr/bin/env node
/** Language Defenders: the battle that follows the player (src/features/defenders/pace.ts). Plays whole battles with the
 *  real engine and no screen, with people who answer everything right and people who struggle, with and without it.
 *    npm run test:defenders-pace            checks
 *    node scripts/test-defenders-pace.mjs --report [battles]   the table: wins and how far the crowd gets in each wave */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEngine, newGame } from './defenders-sim/engine.mjs';
import { play } from './defenders-sim/bot.mjs';

const mod = await loadEngine(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const { Pace, LOWEST, HIGHEST } = mod;
let seed = 7, pass = 0, fail = 0;
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
async function battles(n, o) {
  const r = []; seed = 7;
  for (let i = 0; i < n; i++) r.push(await play(mod, newGame, o));
  return { win: avg(r.map((x) => +x.won)), reach: (from, to = 99) => avg(r.flatMap((x) => x.log.filter((w) => w.n >= from && w.n <= to).map((w) => w.reach))), end: (k) => avg(r.map((x) => x.log[k - 1]?.end ?? 0)), levels: r.flatMap((x) => x.log.map((w) => w.end)), all: r };
}

if (process.argv.includes('--report')) {
  const n = +process.argv[process.argv.indexOf('--report') + 1] || 10;
  for (const who of ['perfect', 'good', 'regular', 'struggles']) for (const diff of ['easy', 'medium', 'hard', 'extreme']) for (const [level, unit] of [[0, 1], [0, 14], [1, 5], [2, 12], [4, 10]]) {
    const line = [];
    for (const flat of [true, false]) { const b = await battles(n, { level, unit, diff, who, flat }); line.push(`${String(Math.round(b.win * 100)).padStart(3)}%  ${[1, 2, 3, 4, 5].map((w) => String(Math.round(b.reach(w, w) * 100)).padStart(3)).join(' ')}`); }
    console.log(who.padEnd(10), diff.padEnd(8), `${['A1', 'A2', 'B1', 'B2', 'C1'][level]} U${unit}`.padEnd(7), 'before', line[0], '  now', line[1]);
  }
  process.exit(0);
}

// 1. the rule by itself: someone who sails through
const sail = (p, waves, secs = 60) => { const seen = []; for (let w = 1; w <= waves; w++) { p.wave(w); for (let t = 0; t < secs; t++) { if (t % 10 === 0) p.answer(true); p.fight(1, 0.2); } seen.push(p.level); } return seen; };
const up = sail(new Pace(1.6), 10);
ok(up[0] === 0, `the first wave never grows (${up[0]})`);
ok(up.every((l, i) => !i || (l >= up[i - 1] && l - up[i - 1] <= 1.6 + 1e-9)), `it grows little by little: ${up.map((l) => l.toFixed(1))}`);
ok(up[9] === HIGHEST, 'and it has a ceiling');
ok(sail(new Pace(0), 10).every((l) => l === 0), 'Easy and Medium never go past what was chosen');
{ const p = new Pace(1.6); sail(p, 6); const was = p.level; p.answer(false); p.answer(false); ok(p.level < was, 'two misses in a row and it eases'); p.breach(); ok(p.level <= was - 3, 'someone at the door and it eases more'); for (let i = 0; i < 9; i++) p.breach(); ok(p.level === LOWEST, 'easing has a floor too'); }
{ const p = new Pace(0); p.breach(); p.breach(); const low = p.level; for (let t = 0; t < 400; t++) { if (t % 10 === 0) p.answer(true); p.fight(1, 0.2); } ok(low < 0 && p.level === 0, `after a bad moment it goes back to what was chosen (${low} → ${p.level})`); }
{ const p = new Pace(0); p.breach(); ok(p.hp() < 1 && p.speed < 1 && p.crowd < 1 && p.gap > 1 && p.ideas < 1 && p.hp() > 0.5, 'easing: softer, slower, fewer, further apart, and ideas come sooner'); }
{ const p = new Pace(1.6); sail(p, 9); ok(p.hp() > 2 && p.hp(true) === 1 && p.speed < 1.16 && p.ideas === 1, 'growing: tougher rather than faster; bosses and drones stay as they were'); }
{ const p = new Pace(1.6, false); p.wave(9); p.breach(); sail(p, 9); ok(p.level === 0, 'switched off it does nothing'); }

// 2. whole battles. Hard, everything right: the crowd keeps coming instead of melting away, and it can still be won
for (const [level, unit, name] of [[0, 1, 'A1 U1'], [1, 5, 'A2 U5']]) {
  const o = { level, unit, diff: 'hard', waves: 10, who: 'perfect' }, was = await battles(5, { ...o, flat: true }), now = await battles(5, o);
  ok(now.reach(6) > 0.17 && now.reach(6) > was.reach(6) * 1.8, `${name} hard, waves 6 to 10: they get to ${Math.round(now.reach(6) * 100)} % of the yard (${Math.round(was.reach(6) * 100)} % without it)`);
  ok(now.win >= 0.8, `${name} hard: still won (${now.win})`);
  ok(now.end(3) > 1 && now.end(8) > now.end(3), `${name} hard: it grew with the battle (${now.end(3).toFixed(1)} → ${now.end(8).toFixed(1)})`);
}
// …someone who misses more than half: more of them finish, at any difficulty
for (const [diff, n] of [['easy', 14], ['medium', 14]]) {
  const o = { level: 1, unit: 5, diff, who: 'struggles' }, was = await battles(n, { ...o, flat: true }), now = await battles(n, o);
  ok(now.win > was.win, `struggling in ${diff}: wins ${Math.round(was.win * 100)} % → ${Math.round(now.win * 100)} %`);
  ok(now.levels.every((l) => l <= 0), `${diff} never grows`);
}
// …and with nobody defending it is still lost
{ const g = newGame(mod, () => false); g.startStage({ level: 'A1', levelIdx: 0, unit: 2, stageIdx: 1, mode: 'classic', difficulty: 'easy', waves: 5 }); for (let i = 0; i < 30 * 1200 && g.state === 'playing'; i++) g._animate(); ok(g.state === 'lost', 'an empty yard is lost, however much it eases'); }
// the class race and the quick games stay the same for everyone
for (const cfg of [{ mode: 'classic', endless: true }, { mode: 'blitz' }, { mode: 'boss' }]) {
  const g = newGame(mod, () => true); g.startStage({ level: 'A1', levelIdx: 0, unit: 1, stageIdx: 0, difficulty: 'hard', ...cfg });
  g.pace.wave(9); g.pace.breach(); sail(g.pace, 9); ok(g.pace.level === 0, `${cfg.endless ? 'class race' : cfg.mode}: unchanged`);
}
// more waves with the battle on: what it had learned stays
{ const o = { level: 0, unit: 1, diff: 'hard', waves: 4, who: 'perfect', more: 1 }, b = await battles(2, o); ok(b.all.every((r) => r.waves === 7 && r.won && r.log[4].end >= r.log[3].end - 1), 'Keep playing goes on from where it was'); }

console.log(`defenders pace: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
