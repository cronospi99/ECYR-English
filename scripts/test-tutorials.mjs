#!/usr/bin/env node
/** Pruebas de los tutoriales animados (guion, línea de tiempo y que digan lo mismo que las reglas del juego): npm run test:tutorials */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const T = await jiti.import(path.join(ROOT, 'src/features/tutorials/timeline.ts'));
const TR = await jiti.import(path.join(ROOT, 'src/features/truths/tutorialScript.ts'));
const TG = await jiti.import(path.join(ROOT, 'src/features/tutorials/tgtbtScript.ts'));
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
  ok(steps.every((s) => s.say && s.es && s.title[0] && s.title[1] && s.say.length < 420 && !/undefined|NaN/.test(s.say + s.es)), `${name}: every step has voice, caption and title`);
  const l = T.layout(steps, []);
  ok(l.total > 35 && l.total < 130, `${name}: a mini tutorial (${l.total.toFixed(0)} s)`);
}

// --- timeline: the bar can go anywhere and back
const steps = TR.truthsSteps({ truths: 2, lies: 1, voteS: 30 });
const est = T.layout(steps, []), clips = steps.map((_, i) => 2.5 + i * 0.7), real = T.layout(steps, clips);
ok(est.start.every((s, i) => i === 0 ? s === 0 : near(s, est.start[i - 1] + est.len[i - 1])), 'steps are back to back');
ok(steps.every((_, i) => real.len[i] >= T.LEAD + clips[i]), 'a step never ends before its recording');
for (let k = 0; k <= 200; k++) {
  const t = (est.total * k) / 200, a = T.locate(est, t), m = T.remap(est, real, t), b = T.locate(real, m);
  ok(near(m, real.start[a.i] + a.k * real.len[a.i], 1e-6) && (b.i === a.i || a.k > 0.999 || a.k < 0.001), `remap keeps the place at ${t.toFixed(1)}`);
}
ok(T.locate(est, -5).i === 0 && T.locate(est, 1e6).i === steps.length - 1, 'outside the timeline');
const at = (id, k) => { const i = steps.findIndex((s) => s.id === id); return T.clockAt(steps, est, est.start[i] + k * est.len[i]); };
ok(near(at('vote', 0.5).p('vote'), 0.5) && at('vote', 0.5).p('send') === 1 && at('vote', 0.5).p('talk') === 0, 'progress before, during and after');
ok(near(at('vote', 0.5).p('vote', 0.4, 0.6), 0.5) && at('vote', 0.1).on('vote') && !at('vote', 0.1).on('points'), 'progress of a stretch');
ok(near(at('vote', 0.5).t, at('vote', 0.5).t) && T.clockAt(steps, est, 0).p('truths') === 0, 'start');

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

// --- messages from the game are cleaned
const s = TG.readSet({ teams: ['  Tigers  ', '', 7, 'x'.repeat(60), 'extra'], boards: 99, fakes: '4', next: null, solo: 'yes' });
ok(s.teams.length === 4 && s.teams[0] === 'Tigers' && s.teams[1] === 'Team B' && s.teams[3].length === 18 && s.boards === 5 && s.fakes === 4 && s.solo === false, `readSet ${JSON.stringify(s)}`);
ok(TG.readSet({}).teams.length === 2, 'readSet with nothing');

console.log(`tutoriales: ${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
