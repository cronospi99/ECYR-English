#!/usr/bin/env node
/** Packs the conditionals prototype into ONE self-contained HTML file (no requests, no login, no
 *  router): node scripts/build-conditionals-standalone.mjs [output.html] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] ?? path.join(ROOT, 'dist/conditionals-prototype.html'));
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
<title>Conditionals prototype</title>
<meta name="claude:search" content="A playable prototype of a logic puzzle for practising English conditionals, from zero to mixed. Players choose if-clauses and results to repair a river crossing and get everyone to the far bank. Grey-box graphics, with optional Spanish help.">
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

// the menu pictures travel inside the page too (see ui/assets.ts)
const pictures = path.join(ROOT, 'public/images/conditionals');
const art = Object.fromEntries(fs.readdirSync(pictures).filter((f) => f.endsWith('.webp'))
  .map((f) => [f.slice(0, -5), `data:image/webp;base64,${fs.readFileSync(path.join(pictures, f)).toString('base64')}`]));

const result = await build({
  configFile: false,
  root: work,
  logLevel: 'warn',
  plugins: [react()],
  resolve: { alias: { '@': path.join(ROOT, 'src') } },
  build: {
    target: 'es2022', write: false, assetsInlineLimit: 1_000_000, modulePreload: false, cssCodeSplit: false, chunkSizeWarningLimit: 3000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const files = (Array.isArray(result) ? result[0] : result).output;
const chunks = files.filter((f) => f.type === 'chunk');
if (chunks.length !== 1) throw new Error(`expected one script, got ${chunks.length}`);
const css = files.filter((f) => f.fileName.endsWith('.css')).map((f) => String(f.source)).join('\n');
let html = String(files.find((f) => f.fileName.endsWith('index.html')).source);
const js = chunks[0].code.replace(/<\/script/gi, '<\\/script');
html = html
  .replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/g, '')
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `<script>window.__CND_ART__=${JSON.stringify(art)}</script>\n<script type="module">${js}</script>\n</body>`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
if (!html.startsWith('<!DOCTYPE html>')) throw new Error('the page must start with <!DOCTYPE html>');
fs.writeFileSync(OUT, html);
fs.rmSync(work, { recursive: true, force: true });
const mb = fs.statSync(OUT).size / 1048576;
console.log(`${OUT}  (${mb.toFixed(2)} MB)`);
if (mb > 3) process.exit(1);
