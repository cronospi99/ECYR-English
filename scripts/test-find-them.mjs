#!/usr/bin/env node
/** "Find Them!": 500 semillas x 5 niveles -> multitud + descripcion con EXACTAMENTE 1 coincidencia. npm run test:findthem */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { makePuzzle, countMatches, LEVELS, mismatch, wordsOf, ES, CROWD_SIZE } = await jiti.import(path.join(ROOT, 'src/features/findthem/describe.ts'));
const { layoutCrowd, visibleFraction } = await jiti.import(path.join(ROOT, 'src/features/findthem/layout.ts'));
const { renderCharacterSVG } = await jiti.import(path.join(ROOT, 'src/features/findthem/render.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 25) console.log('  FAIL', m); } };
const samples = {};
let maxKb = 0;
for (const level of LEVELS) {
  for (let seed = 1; seed <= 500; seed++) {
    const p = makePuzzle(seed * 7919 + level.charCodeAt(1), level);
    ok(countMatches(p) === 1, `${level} seed ${seed}: ${countMatches(p)} matches -> ${p.text}`);
    ok(p.crowd.length === CROWD_SIZE[p.difficulty], `${level} ${seed}: crowd size ${p.crowd.length}`);
    ok(p.text.length > 10 && /^(She|He)/.test(p.text) && !/undefined|\{poss\}/.test(p.text), `${level} ${seed}: text "${p.text}"`);
    ok(p.crowd.every((t, i) => i === 0 || mismatch(p, t).startsWith('No')), `${level} ${seed}: mismatch text`);
    ok(wordsOf(p.clauses, p.target).every((w) => ES[w]), `${level} ${seed}: glossary missing ${wordsOf(p.clauses, p.target).filter((w) => !ES[w])}`);
    if (seed <= 40) maxKb = Math.max(maxKb, renderCharacterSVG(p.target, { id: 'x' }).length / 1024);
    if (seed <= 2) (samples[level] ??= []).push(p.text);
  }
}
for (const level of ['A1', 'B1', 'C1']) for (let seed = 1; seed <= 40; seed++) {
  const p = makePuzzle(seed, level); const w = layoutCrowd(p.crowd, seed);
  ok(w.items.length === p.crowd.length && visibleFraction(w, 0) >= 0.8, `layout ${level} ${seed}: target visible ${visibleFraction(w, 0).toFixed(2)}`);
}
ok(maxKb < 7, `SVG max ${maxKb.toFixed(1)} KB`);
// modo equipos (QR): rondas = semillas; mismo mundo en host y móviles; puntuación y validación
{
  const core = await jiti.import(path.join(ROOT, 'src/features/teamplay/core.ts'));
  const tm = await jiti.import(path.join(ROOT, 'src/features/findthem/team.ts'));
  ok(core.speedPoints(0, 90000) === 1000 && core.speedPoints(90000, 90000) === 100 && core.speedPoints(45000, 90000) === 550, 'speedPoints');
  {
    const r = core.scoreRound('speed', [{ peer: 'a', ok: true, ms: 9000 }, { peer: 'b', ok: false, ms: 1000 }, { peer: 'c', ok: true, ms: 3000 }, { peer: 'a', ok: false, ms: 9500 }], 60000);
    const by = Object.fromEntries(r.map((x) => [x.peer, x]));
    ok(by.b.pts === 0 && by.c.pts === 955 && by.a.pts === 865 && by.c.rank === 1 && by.a.rank === 2 && by.b.rank === 0, `scoreRound speed ${JSON.stringify(by)}`);
  }
  ok(tm.judgeFt({}, { id: 0 }) && !tm.judgeFt({}, { id: 7 }), 'judgeFt');
  ok(tm.parseFtAns({ id: 3 }).id === 3 && tm.parseFtAns({ id: -1 }) === null && tm.parseFtAns({ id: 1.5 }) === null && tm.parseFtAns({ id: '0' }) === null && tm.parseFtAns(null) === null, 'parseFtAns');
  for (const level of LEVELS) {
    const plan = tm.planFt({ scene: 'random', level, rounds: 5 }, 12345);
    ok(plan.length === 5 && new Set(plan.map((q) => q.seed)).size === 5, `${level}: plan`);
    ok(tm.planFt({ scene: 'random', level, rounds: 5 }, 12345).every((q, i) => q.seed === plan[i].seed && q.text === plan[i].text && q.scene === plan[i].scene), `${level}: plan deterministic`);
    for (const q of plan) {
      const p = makePuzzle(q.seed, q.level, q.diff), p2 = makePuzzle(q.seed, q.level, q.diff);
      ok(countMatches(p) === 1 && p.text === q.text, `${level} ${q.seed}: text/unique`);
      const w1 = layoutCrowd(p.crowd, q.seed), w2 = layoutCrowd(p2.crowd, q.seed);
      ok(JSON.stringify(w1.items.map((i) => [i.id, i.x, i.y, i.band])) === JSON.stringify(w2.items.map((i) => [i.id, i.x, i.y, i.band])), `${level} ${q.seed}: same crowd on every phone`);
      ok(w1.items.find((i) => i.id === 0).isTarget && tm.ftLimit(q) >= 60000, `${level} ${q.seed}: target / limit`);
    }
  }
  ok(tm.planFt({ scene: 'beach', level: 'B1', rounds: 3 }, 1).every((q) => q.scene === 'beach'), 'fixed scene');
}
for (const [l, s] of Object.entries(samples)) console.log(l, s.join('\n   '));
console.log(`max SVG ${maxKb.toFixed(1)} KB`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
