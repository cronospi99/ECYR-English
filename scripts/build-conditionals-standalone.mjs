#!/usr/bin/env node
/** Packs Consequence Engine for hosting outside the app (no requests to other sites, no login, no router):
 *
 *    node scripts/build-conditionals-standalone.mjs [folder]
 *
 *  index.html plus its files, all with relative paths: every mode, the 3D scenes and the
 *  tutorial. Serve it over http(s); browsers do not load modules from file://. It runs under
 *  a strict policy: no eval, no `new Function`, no inline script of its own. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/conditionals'));
const work = path.join(ROOT, 'node_modules/.tmp/conditionals-standalone');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
const write = (name, text) => fs.writeFileSync(path.join(work, name), text);
write('index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:,">
<title>Consequence Engine</title>
<meta name="claude:search" content="Consequence Engine: a playable logic game for practising English. Choose if-clauses and results to get everyone across a broken bridge (zero to mixed conditionals), solve deduction cases with must, might and can't, or run a tidal lock by saying what happens before, after or until something else. Optional Spanish help and an animated tutorial.">
<style>html,body{margin:0;background:#0f130e}</style>
</head>
<body>
<div id="root"></div>
<script type="module" src="./main.tsx"></script>
</body>
</html>`);
// the tutorial's player is styled with utility classes, as in the app
write('app.css', `@import '${ROOT}/src/styles/index.css';
@source '${ROOT}/src/features/tutorials';
@source '${ROOT}/src/features/conditionals';
`);
write('main.tsx', `import './app.css';
import { createRoot } from 'react-dom/client';
import Game from '@/features/conditionals/Game';
createRoot(document.getElementById('root')!).render(<Game />);
`);
// the natural voice needs a signed-in user of the platform: here every sentence stays as a caption
write('tts.ts', `export const fetchTtsBlob = (): Promise<Blob> => Promise.reject(new Error('no voice outside the platform'));
export const presignTts = () => {};
`);

fs.rmSync(OUT, { recursive: true, force: true });
await build({
  configFile: false, root: work, base: './', logLevel: 'warn', publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: [{ find: /^@\/lib\/tts\/edge$/, replacement: path.join(work, 'tts.ts') }, { find: '@', replacement: path.join(ROOT, 'src') }] },
  build: { target: 'es2022', outDir: OUT, emptyOutDir: true, chunkSizeWarningLimit: 3000 },
});
// what the game asks for by URL (everything else went through the bundler)
const unused = /(menu-wide|menu-tall|door|wheel|bolt-l|bolt-r|beyond)\.webp$/; // the old painted hatch
for (const dir of ['images/conditionals', 'models/conditionals', 'vendor/basis']) fs.cpSync(path.join(ROOT, 'public', dir), path.join(OUT, dir), { recursive: true, filter: (f) => !unused.test(f) });
// Pages with a strict content policy forbid building code from text, and the Basis decoder does it in
// two places. Same behaviour with plain functions, only in this package (public/vendor stays as it came).
const plainFunctions = (file) => {
  let code = fs.readFileSync(file, 'utf8');
  const swap = (from, to, by) => {
    const start = code.indexOf(from), end = code.indexOf(to, start);
    if (start < 0 || end < 0) throw new Error(`${file}: the decoder changed, review plainFunctions()`);
    code = code.slice(0, start) + by + code.slice(end);
  };
  swap('let[args,invokerFnBody]=createJsInvoker(', 'return createNamedFunction(humanName,invokerFn)', `var first=isClassMethodFunc?1:2;var invokerFn=function(...given){if(given.length!==argCount-2){throwBindingError("function "+humanName+" called with "+given.length+" arguments, expected "+(argCount-2))}var destructors=needsDestructorStack?[]:null;var wired=[];if(isClassMethodFunc){wired.push(argTypes[1]["toWireType"](destructors,this))}for(var i=0;i<argCount-2;++i){wired.push(argTypes[i+2]["toWireType"](destructors,given[i]))}var rv=cppInvokerFunc(cppTargetFunc,...wired);if(needsDestructorStack){runDestructors(destructors)}else{for(var i=first;i<argTypes.length;++i){if(argTypes[i].destructorFunction!==null){argTypes[i].destructorFunction(wired[i-first])}}}if(returns){return argTypes[0]["fromWireType"](rv)}};`);
  swap('var functionBody=`return function (obj, func, destructorsRef, args)', 'var functionName=`methodCaller<', 'var invokerFunction=function(obj,func,destructorsRef,args){var offset=0;var list=[];for(var i=0;i<argCount;++i){list.push(types[i]["readValueFromPointer"](args+offset));offset+=types[i]["argPackAdvance"]}var rv=kind===1?new func(...list):kind===0?func.call(obj,...list):func.call(...list);if(!retType.isVoid){return emval_returnValue(retType,destructorsRef,rv)}};');
  fs.writeFileSync(file, `/* Basis Universal transcoder (Apache-2.0), changed: no code built from text. */\n${code}`);
};
for (const dir of ['assets', 'vendor/basis']) for (const f of fs.readdirSync(path.join(OUT, dir))) if (/^basis_transcoder.*\.js$/.test(f)) plainFunctions(path.join(OUT, dir, f));
const size = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((a, f) => a + size(path.join(p, f)), 0) : fs.statSync(p).size);
const count = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).reduce((a, f) => a + count(path.join(p, f)), 0) : 1);
console.log(`${OUT}/  (${(size(OUT) / 1048576).toFixed(2)} MB, ${count(OUT)} files)`);
fs.rmSync(work, { recursive: true, force: true });
