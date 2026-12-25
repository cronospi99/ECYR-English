#!/usr/bin/env node
/**
 * Live Quiz (equipos con QR) — reglas puras, sin red ni navegador (Node + jiti).
 *   npm run test:live-quiz
 * Puntaje por rapidez, un intento por equipo, empates del podio, cierre de la ronda, validación de lo que mandan los
 * celulares y, con el libro real de A1, que cada pregunta tenga su respuesta correcta tras barajar las opciones.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const core = await jiti.import(path.join(ROOT, 'src/features/teamplay/core.ts'));
const lq = await jiti.import(path.join(ROOT, 'src/features/livequiz/team.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 25) console.log('  FAIL', m); } };

// puntaje
ok(core.speedPoints(0, 90000) === 1000 && core.speedPoints(90000, 90000) === 100 && core.speedPoints(45000, 90000) === 550, 'speedPoints');
{
  const r = core.scoreRound('speed', [{ peer: 'a', ok: true, ms: 9000 }, { peer: 'b', ok: false, ms: 1000 }, { peer: 'c', ok: true, ms: 3000 }, { peer: 'a', ok: false, ms: 9500 }], 60000);
  const by = Object.fromEntries(r.map((x) => [x.peer, x]));
  ok(by.b.pts === 0 && by.c.pts === 955 && by.a.pts === 865 && by.c.rank === 1 && by.a.rank === 2 && by.b.rank === 0, `scoreRound speed ${JSON.stringify(by)}`);
  ok(r.length === 3, 'un solo intento por equipo');
}
ok(core.places([{ peer: 'a', name: 'A', score: 5 }, { peer: 'b', name: 'B', score: 9 }, { peer: 'c', name: 'C', score: 9 }]).map((x) => x.place).join() === '1,1,3', 'podio con empate');
ok(core.everyoneAnswered([{ online: true, answered: true }, { online: false, answered: false }]) && !core.everyoneAnswered([{ online: true, answered: true }, { online: true, answered: false }]) && !core.everyoneAnswered([{ online: false, answered: true }]), 'cierre de la ronda');
ok(core.cleanName('  Los   Tigres  ') === 'Los Tigres' && core.cleanName('x'.repeat(40)).length === 18 && core.validCode('ABCD') && !core.validCode('ab') && !core.validCode('AB-D'), 'nombre y código');

// preguntas del libro
lq.putBook(JSON.parse(readFileSync(path.join(ROOT, 'src/content/generated/level-a1.json'), 'utf8')));
const all = lq.pool(lq.bookOf('A1')).length;
ok(all >= 100, `preguntas de A1: ${all}`);
ok(lq.liveQuizGame.id === 'live-quiz' && lq.liveQuizGame.scoring === 'speed', 'juego por rapidez');
for (let k = 0; k < 40; k++) for (const unit of [0, 1, 9]) {
  const set = { ...lq.DEFAULT_QUIZ, unit, rounds: 10 };
  const plan = lq.liveQuizGame.plan(set);
  ok(plan.length > 0 && plan.length <= 10 && new Set(plan.map((q) => q.id)).size === plan.length, `unidad ${unit}: ${plan.length} preguntas distintas`);
  for (const q of plan) {
    const src = lq.sourceOf(q.id), i = lq.answerOf(q);
    ok(src && src.q === q.q && q.options[i] === src.options[src.answer] && [...q.options].sort().join('|') === [...src.options].sort().join('|'), `${q.id}: respuesta tras barajar`);
    ok(!unit || q.unit === unit, `${q.id}: unidad ${q.unit}`);
    ok(lq.liveQuizGame.judge(q, { i }) && !lq.liveQuizGame.judge(q, { i: (i + 1) % q.options.length }), `${q.id}: juez`);
    ok(lq.parseQuizAns({ i }, q)?.i === i && [null, {}, { i: -1 }, { i: 99 }, { i: 1.5 }, { i: '0' }].every((x) => lq.parseQuizAns(x, q) === null), `${q.id}: respuesta inválida`);
    ok(lq.liveQuizGame.limitMs(q) === 20000 && !('answer' in q), `${q.id}: tiempo y sin la respuesta a la vista`);
  }
}
const set = lq.setFromParams(new URLSearchParams('level=B1&unit=3&rounds=5'));
ok(set.level === 'B1' && set.unit === 3 && set.rounds === 5 && lq.setFromParams(new URLSearchParams('level=Z9&rounds=900')).level === 'A1', 'ajustes por enlace');
console.log(`${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
