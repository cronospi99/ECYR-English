#!/usr/bin/env node
/* Copies the shared player of the soundtracks to the games that do not go through Vite:
     src/lib/soundtrack/pulse.ts, tracks.ts            →  public/modules/english-defenders/src/pulse.js, tracks.js
     src/features/defenders/legacy/audio.ts (effects)  →  public/modules/english-defenders/src/audio.js
     src/lib/soundtrack/pulse.ts, tunes.ts             →  scripts/da-world-overlay/src/tune/ (Da World and Taxi Rush)
   node scripts/build-pulse.mjs [--check]   (--check: fail if a copy is out of date; npm run test:game-music runs it) */
import fs from 'node:fs'; import path from 'node:path'; import { stripTypeScriptTypes } from 'node:module'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), check = process.argv.includes('--check');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const js = (t) => stripTypeScriptTypes(t, { mode: 'strip' }).replace(/(\S) {2,}(?=\S)/g, '$1 ').replace(/[ \t]+$/gm, '').replace(/ +([;,)])/g, '$1').replace(/^ {10,11}(?=\S)/gm, '  ').replace(/\n{3,}/g, '\n\n').replace(/from '(?:\.\.\/)*(?:\.\/)?(?:lib\/soundtrack\/)?(pulse|music|tracks)'/g, "from './$1.js'").replace('// @ts-nocheck\n', '');
const ED = 'public/modules/english-defenders/src/', note = (from) => `/* Copy of ${from}, written by scripts/build-pulse.mjs: edit that file, not this one. */\n`;
const out = [
  [ED + 'pulse.js', 'src/lib/soundtrack/pulse.ts', js], [ED + 'tracks.js', 'src/lib/soundtrack/tracks.ts', js], [ED + 'audio.js', 'src/features/defenders/legacy/audio.ts', js],
  ...['pulse.ts', 'tunes.ts'].map((f) => ['scripts/da-world-overlay/src/tune/' + f, 'src/lib/soundtrack/' + f, (t) => t]),
];
let bad = 0;
for (const [to, from, f] of out) {
  const want = note(from) + f(read(from)), full = path.join(ROOT, to), has = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '';
  if (has === want) continue;
  if (check) { bad++; console.log('out of date:', to); } else { fs.writeFileSync(full, want); console.log('written', to); }
}
if (check) { console.log(bad ? 'Run: node scripts/build-pulse.mjs' : 'Copies of the soundtrack player: up to date'); process.exit(bad ? 1 : 0); }
