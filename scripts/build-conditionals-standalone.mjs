#!/usr/bin/env node
/** Packs the conditionals game for hosting outside the app (no requests to other sites, no login, no router):
 *
 *    node scripts/build-conditionals-standalone.mjs [folder] [single.html]
 *
 *  folder      index.html plus its files, all with relative paths: the complete game (final scene,
 *              physics, people). Serve it over http(s); browsers do not load modules from file://.
 *  single.html optional: one self-contained file with the plain board only (it opens from file://). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/conditionals'));
const SINGLE = process.argv[3] && path.resolve(process.argv[3]);
const work = path.join(ROOT, 'node_modules/.tmp/conditionals-standalone');
fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(work, 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark">
<link rel="icon" href="data:,">
<title>Consequence Engine</title>
<meta name="claude:search" content="A playable prototype of a logic puzzle for practising English conditionals, from zero to mixed. Players choose if-clauses and results to repair a river crossing and get everyone to the far bank, with optional Spanish help.">
<style>html,body{margin:0;background:#0f130e}</style>
</head>
<body>
<div id="root"></div>
<script type="module" src="./main.tsx"></script>
</body>
</html>`);
fs.writeFileSync(path.join(work, 'main.tsx'), `import { createRoot } from 'react-dom/client';
import Game from '@/features/conditionals/Game';
createRoot(document.getElementById('root')!).render(<Game />);
`);
const base = { configFile: false, root: work, base: './', logLevel: 'warn', publicDir: false, resolve: { alias: { '@': path.join(ROOT, 'src') } } };

// ---------------------------------------------------------------- the folder
fs.rmSync(OUT, { recursive: true, force: true });
await build({ ...base, plugins: [react()], build: { target: 'es2022', outDir: OUT, emptyOutDir: true, chunkSizeWarningLimit: 3000 } });
// what the game asks for by URL (everything else went through the bundler)
for (const dir of ['images/conditionals', 'models/conditionals', 'vendor/basis']) fs.cpSync(path.join(ROOT, 'public', dir), path.join(OUT, dir), { recursive: true });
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

// ---------------------------------------------------------------- the single file
if (SINGLE) {
  // the menu pictures travel inside the page too (see ui/assets.ts)
  const pictures = path.join(ROOT, 'public/images/conditionals');
  const art = Object.fromEntries(fs.readdirSync(pictures).filter((f) => f.endsWith('.webp'))
    .map((f) => [f.slice(0, -5), `data:image/webp;base64,${fs.readFileSync(path.join(pictures, f)).toString('base64')}`]));
  // the final scene needs its files: here it "fails to load" and the game falls back to the plain board
  const noScene = { name: 'no-final-scene', enforce: 'pre', resolveId: (id) => (/(Adapter(\.ts)?|\/vault)$/.test(id) ? '\0no-scene' : null), load: (id) => (id === '\0no-scene' ? 'export const createScene = () => Promise.reject(new Error("not in the single file")); export const createVaultView = () => { throw new Error("not in the single file"); };' : null) };
  const result = await build({
    ...base,
    plugins: [noScene, react()],
    build: { target: 'es2022', write: false, assetsInlineLimit: 1_000_000, modulePreload: false, cssCodeSplit: false, chunkSizeWarningLimit: 3000, rolldownOptions: { output: { codeSplitting: false } } },
  });
  const files = (Array.isArray(result) ? result[0] : result).output;
  const chunks = files.filter((f) => f.type === 'chunk');
  if (chunks.length !== 1) throw new Error(`expected one script, got ${chunks.length}`);
  const css = files.filter((f) => f.fileName.endsWith('.css')).map((f) => String(f.source)).join('\n');
  const js = chunks[0].code.replace(/<\/script/gi, '<\\/script');
  const html = String(files.find((f) => f.fileName.endsWith('index.html')).source)
    .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '')
    .replace(/<link rel="stylesheet"[^>]*>/g, '')
    .replace('</head>', () => `<style>${css}</style>\n</head>`)
    .replace('</body>', () => `<script>window.__CND_ART__=${JSON.stringify(art)}</script>\n<script type="module">${js}</script>\n</body>`);
  if (!html.startsWith('<!DOCTYPE html>')) throw new Error('the page must start with <!DOCTYPE html>');
  fs.mkdirSync(path.dirname(SINGLE), { recursive: true });
  fs.writeFileSync(SINGLE, html);
  console.log(`${SINGLE}  (${(fs.statSync(SINGLE).size / 1048576).toFixed(2)} MB)`);
}
fs.rmSync(work, { recursive: true, force: true });
