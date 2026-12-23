#!/usr/bin/env node
/** Pruebas de los tutoriales animados (guion, línea de tiempo y que digan lo mismo que las reglas del juego): npm run test:tutorials */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const T = await jiti.import(path.join(ROOT, 'src/features/tutorials/timeline.ts'));
const EN = await jiti.import(path.join(ROOT, 'src/features/tutorials/voiced.ts'));
const TR = await jiti.import(path.join(ROOT, 'src/features/truths/tutorialScript.ts'));
const TG = await jiti.import(path.join(ROOT, 'src/features/tutorials/tgtbtScript.ts'));
const IM = await jiti.import(path.join(ROOT, 'src/features/impostor/tutorial/script.ts'));
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// --- scripts for every setting
const scripts = [];
for (let truths = 2; truths <= 6; truths++) for (let lies = 1; lies <= 3; lies++) {
  scripts.push([`truths ${truths}+${lies}`, TR.truthsSteps({ truths, lies, voteS: 30 })]);
  const at = TR.lieSpots(truths, lies);
  ok(at.length === lies && new Set(at).size === lies && at.every((i) => i >= 0 && i < truths + lies), `lie places ${truths}+${lies}: ${at}`);
}
for (const n of [1, 2, 3, 4]) for (const boards of [1, 3]) scripts.push([`tgtbt ${n} teams, ${boards} boards`, TG.tgtbtSteps({ teams: Array.from({ length: n }, (_, i) => `Team ${i}`), boards, fakes: 3, next: 5, solo: false })]);
for (const [name, steps] of scripts) {
  ok(new Set(steps.map((s) => s.id)).size === steps.length, `${name}: step ids are unique`);
  const beats = steps.flatMap((s) => s.beats);
  ok(steps.every((s) => s.title[0] && s.title[1] && s.beats.length) && beats.every((b) => b.say && b.es && !/undefined|NaN/.test(b.say + b.es)), `${name}: every step has voice, caption and title`);
  ok(beats.every((b) => b.say.split(' ').length <= 12), `${name}: short phrases`);
  ok(new Set(beats.map((b) => b.mood ?? 'say')).size >= 3, `${name}: the voice changes its mood`);
  const l = T.layout(steps, []);
  ok(l.total > 30 && l.total < 80, `${name}: a mini tutorial (${l.total.toFixed(0)} s)`);
}

// --- timeline: the bar can go anywhere and back
const steps = TR.truthsSteps({ truths: 2, lies: 1, voteS: 30 });
const est = T.layout(steps, []), clips = steps.map((s, i) => s.beats.map((_, j) => 1.5 + i * 0.3 + j * 0.2)), real = T.layout(steps, clips);
ok(est.start.every((s, i) => i === 0 ? s === 0 : near(s, est.start[i - 1] + est.len[i - 1])), 'steps are back to back');
ok(steps.every((_, i) => { const end = real.beats[i].at(-1); return real.start[i] + real.len[i] >= end.at + end.dur; }), 'a step never ends before its recordings');
ok(real.beats.flat().every((b, i, all) => !i || b.at >= all[i - 1].at + all[i - 1].dur + 0.05), 'two phrases never sound at once');
ok(Object.values(T.MOODS).every((m) => Math.abs(m.rate) <= 8 && Math.abs(m.pitch) <= 12), 'the moods never sound sped up nor like somebody else');
for (let k = 0; k <= 200; k++) {
  const t = (est.total * k) / 200, a = T.locate(est, t), m = T.remap(est, real, t), b = T.locate(real, m);
  ok(near(m, real.start[a.i] + a.k * real.len[a.i], 1e-6) && (b.i === a.i || a.k > 0.999 || a.k < 0.001), `remap keeps the place at ${t.toFixed(1)}`);
}
ok(T.locate(est, -5).i === 0 && T.locate(est, 1e6).i === steps.length - 1, 'outside the timeline');
const at = (id, k) => { const i = steps.findIndex((s) => s.id === id); return T.clockAt(steps, est, est.start[i] + k * est.len[i]); };
ok(near(at('vote', 0.5).p('vote'), 0.5) && at('vote', 0.5).p('send') === 1 && at('vote', 0.5).p('talk') === 0, 'progress before, during and after');
ok(near(at('vote', 0.5).p('vote', 0.4, 0.6), 0.5) && at('vote', 0.1).on('vote') && !at('vote', 0.1).on('points'), 'progress of a stretch');
{
  const i = steps.findIndex((s) => s.id === 'vote'), b = est.beats[i][1], c = (k) => T.clockAt(steps, est, b.at + k * b.dur);
  ok(near(c(0.5).b('vote', 1), 0.5) && c(-0.1).b('vote', 1) === 0 && near(c(1.1).b('vote', 1, 1, 1.2), 0.5) && c(0).b('vote', 9) === 0, 'progress of a phrase');
  ok(T.beatAt(est, i, b.at + 0.1) === 1 && T.beatAt(est, i, est.start[i]) === 0, 'the phrase of the moment');
}
ok( T.clockAt(steps, est, 0).p('truths') === 0, 'start');

// --- the silence around a recording is cut, never the voice
{
  const rate = 24000, d = new Float32Array(rate * 3); // 0.3 s of silence, 1.7 s of voice, 1 s of silence
  for (let i = 0.3 * rate; i < 2 * rate; i++) d[i] = 0.3 * Math.sin(i / 9);
  const v = EN.voiced(d, rate);
  ok(v.from > 0.2 && v.from <= 0.3 && v.from + v.dur >= 2 && v.from + v.dur < 2.2, `voiced ${JSON.stringify(v)}`);
  ok(EN.voiced(new Float32Array(rate), rate).dur === 1, 'a silent recording stays whole');
}

// --- what the tutorials say = what the games do
const live = read('src/features/truths/live.ts'), host = read('src/features/truths/Host.tsx');
ok(/WIN = 100, LOSE = -50/.test(live), 'Two Truths: +100 / −50');
ok(/truths: \[2, 6\], lies: \[1, 3\]/.test(live), 'Two Truths: 2–6 truths and 1–3 lies');
ok(/startDiscussion\(\)/.test(live) && /host\.startDiscussion\(\)/.test(host), 'Two Truths: the teacher starts Discussion Time from the results');
const html = read('public/modules/two-truths/too-good-to-be-true.html');
ok(new RegExp(`HIT = ${TG.HIT}, MISS = ${TG.MISS};`).test(html), 'TGTBT: +100 / −50');
ok(new RegExp(`TURN_SECS = ${TG.TURN_SECS};`).test(html), 'TGTBT: 15 seconds per turn');
ok(html.includes(`draw('real', ${TG.CARDS} - nImp)`), 'TGTBT: 16 cards');
ok(html.includes("type: 'tutorial'") && html.includes('data-act="tutorial"') && html.includes("case 'tutorial': showTutorial()"), 'TGTBT: the button asks for the tutorial');

// --- Impostor: two tutorials, one per mode
for (const [name, steps] of [['impostor classic', IM.classicSteps()], ['impostor video', IM.videoSteps()]]) {
  const total = T.layout(steps, []).total;
  ok(steps.length >= 6 && steps.length <= 8 && total >= 45 && total <= 75, `${name}: 6-8 scenes, 45-75 s (${steps.length}, ${total.toFixed(0)} s)`);
  ok(new Set(steps.map((s) => s.id)).size === steps.length && steps.flatMap((s) => s.beats).every((b) => b.say && b.es && b.say.split(' ').length <= 12), `${name}: ids, captions and short phrases`);
}
const classic = read('src/features/impostor/classic/ClassicGame.tsx'), engine = read('src/features/impostor/game/engine.ts');
ok(classic.includes(`if (caught && !isImp) scores[i] += ${IM.CAUGHT};`) && classic.includes(`if (!caught && isImp) scores[i] += ${IM.ESCAPED};`) && classic.includes(`const d = p.guessed ? -${IM.GUESS} : ${IM.GUESS};`), 'Impostor classic: points');
ok(/ids\.length < 3/.test(engine) && /imps >= crew/.test(engine) && /winReason = "alarm"/.test(engine), 'Impostor videogame: 3 players and how each side wins');

// --- Border Hop: same example and same points as the game
{
  const BH = await jiti.import(path.join(ROOT, 'src/features/borderhop/tutorialScript.ts'));
  const steps = BH.borderHopSteps(), total = T.layout(steps, []).total;
  ok(steps.length >= 6 && steps.length <= 8 && total >= 45 && total <= 75, `border hop: 6-8 scenes, 45-75 s (${steps.length}, ${total.toFixed(0)} s)`);
  ok(new Set(steps.map((s) => s.id)).size === steps.length && steps.flatMap((s) => s.beats).every((b) => b.say && b.es && b.say.split(' ').length <= 12), 'border hop: ids, captions and short phrases');
  const G = await jiti.import(path.join(ROOT, 'src/features/borderhop/game.ts'));
  const { buildWorld } = await jiti.import(path.join(ROOT, 'src/features/borderhop/graph.ts'));
  const world = buildWorld(JSON.parse(read('public/vendor/countries-110m.json')));
  const E = BH.EXAMPLE, P = G.makePuzzle(world, E.start, E.end, 'easy');
  ok(P.maxGuesses === 5, `border hop: the Easy example has 5 tries (${P.maxGuesses})`);
  const b1 = G.evaluate(world, P, [E.green, E.gray]), b2 = G.evaluate(world, P, [E.green, E.gray, E.yellow]), b3 = G.evaluate(world, P, [E.green, E.gray, E.yellow, E.last]);
  ok(b1.marks.get(E.green) === 'green' && b1.marks.get(E.gray) === 'gray', 'border hop: Brazil green, Algeria gray');
  ok(b2.marks.get(E.yellow) === 'yellow' && b2.marks.get(E.gray) === 'yellow' && !b2.won, 'border hop: Morocco yellow and Algeria turns yellow');
  ok(G.hint(world, P, [E.green, E.gray, E.yellow]) === E.last && b3.won, 'border hop: the hint is France and France wins');
  ok(/ROUTE_POINTS[^\n]*green: 3, yellow: 1, gray: 0/.test(read('src/features/borderhop/CountryCard.tsx')) && /CHALLENGE_POINTS = 2;/.test(read('src/features/borderhop/CountryCard.tsx')), 'border hop: points 3 / 1 / 0 and +2');
}

// --- messages from the game are cleaned
const s = TG.readSet({ teams: ['  Tigers  ', '', 7, 'x'.repeat(60), 'extra'], boards: 99, fakes: '4', next: null, solo: 'yes' });
ok(s.teams.length === 4 && s.teams[0] === 'Tigers' && s.teams[1] === 'Team B' && s.teams[3].length === 18 && s.boards === 5 && s.fakes === 4 && s.solo === false, `readSet ${JSON.stringify(s)}`);
ok(TG.readSet({}).teams.length === 2, 'readSet with nothing');

console.log(`tutoriales: ${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
