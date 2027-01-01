#!/usr/bin/env node
/* The player of the soundtracks for the games that do not go through Vite (public/modules, in iframes): writes
   public/modules/_arcade/soundtrack.js with src/lib/soundtrack/conductor.ts, spin.ts and the maps of their music.
   node scripts/soundtrack/build-standalone.mjs [--check]   (--check: fails if the copy is out of date; in npm test) */
import fs from 'node:fs'; import path from 'node:path'; import { stripTypeScriptTypes } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), LIB = path.join(ROOT, 'src/lib/soundtrack'), OUT = path.join(ROOT, 'public/modules/_arcade/soundtrack.js');
const GAMES = ['too-good', 'would-you-rather', 'word-rain', 'sentence-builder', 'spelling-bee', 'fast-match'];
const js = (f) => stripTypeScriptTypes(fs.readFileSync(path.join(LIB, f), 'utf8'), { mode: 'strip' }).replace(/^export /gm, '').replace(/[ \t]+$/gm, '').replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/\n{2,}/g, '\n');
const text = `/* Copy of src/lib/soundtrack (conductor.ts, spin.ts and scores), written by scripts/soundtrack/build-standalone.mjs: edit those files, not this one. */
(function () {
'use strict';
try {
${js('conductor.ts')}
${js('spin.ts')}
window.Soundtrack = { Conductor, perfOf, pinCurve, pinEasing, scores: ${JSON.stringify(Object.fromEntries(GAMES.map((g) => [g, JSON.parse(fs.readFileSync(path.join(LIB, 'scores', g + '.json'), 'utf8'))])))} };
} catch (e) { /* an old browser: the games keep their first sounds */ }
})();
`;
const has = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
if (process.argv.includes('--check')) { console.log(has === text ? 'Standalone soundtrack: up to date' : 'Out of date. Run: node scripts/soundtrack/build-standalone.mjs'); process.exit(has === text ? 0 : 1); }
fs.writeFileSync(OUT, text); console.log('written', path.relative(ROOT, OUT), Math.round(text.length / 1024), 'KB');
