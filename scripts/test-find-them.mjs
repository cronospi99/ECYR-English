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
for (const [l, s] of Object.entries(samples)) console.log(l, s.join('\n   '));
console.log(`max SVG ${maxKb.toFixed(1)} KB`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
