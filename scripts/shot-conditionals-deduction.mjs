#!/usr/bin/env node
/** Pictures of the Deduction mode, taken from its own 3D scene:
 *
 *    node scripts/shot-conditionals-deduction.mjs [case …]
 *
 *  public/images/conditionals/deduction/<case>.webp, <case>-<clue>.webp and <case>-end.webp, and the places of the
 *  markers in src/features/conditionals/modes/deduction/ui/stills.ts. Run it again after changing the scene. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/images/conditionals/deduction'), TABLE = path.join(ROOT, 'src/features/conditionals/modes/deduction/ui/stills.ts');
const W = 768, H = 512, only = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>html,body{margin:0;background:#000}canvas{display:block;width:100vw;height:100vh}</style><canvas id="c"></canvas>' }));
await page.goto(`${base}blank`);
const cases = await page.evaluate(async ([w, h]) => {
  const { createDeductionScene } = await import('/src/features/conditionals/modes/deduction/scene/index.ts');
  const { CASES } = await import('/src/features/conditionals/modes/deduction/cases.ts');
  const s = await createDeductionScene(document.getElementById('c'), () => {});
  s.setQuality('high');
  s.setReducedMotion(true);
  s.resize({ width: w, height: h, safe: { x: 10, y: 50, width: w - 20, height: h - 70 } });
  window.show = (id, clue, end) => {
    const locked = CASES.find((c) => c.id === id).clues.filter((c) => c.lead).map((c) => c.id);
    s.set(id, clue || end ? locked : [], end);
    s.focus(clue);
    for (let i = 0; i < 7; i++) s.frame(i < 6 ? 0.1 : 0.016);
    return clue || end ? null : Object.fromEntries(CASES.find((c) => c.id === id).clues.map((c) => { const at = s.project(c.id); return [c.id, [+((at.x / w) * 100).toFixed(1), +((at.y / h) * 100).toFixed(1)]]; }));
  };
  return CASES.map((c) => ({ id: c.id, clues: c.clues.map((x) => x.id) }));
}, [W, H]);
const webp = async (png, file) => {
  const data = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.74).split(',')[1];
  }, png.toString('base64'));
  fs.writeFileSync(path.join(OUT, `${file}.webp`), Buffer.from(data, 'base64'));
};
const spots = {};
for (const c of cases.filter((x) => !only.length || only.includes(x.id)))
  for (const [clue, end, name] of [[null, false, c.id], ...c.clues.map((x) => [x, false, `${c.id}-${x}`]), [null, true, `${c.id}-end`]]) {
    const at = await page.evaluate(([id, k, e]) => window.show(id, k, e), [c.id, clue, end]);
    if (at) spots[c.id] = at;
    await webp(await page.screenshot(), name);
  }
// each run replaces only its own cases, so several can run side by side
let code = fs.readFileSync(TABLE, 'utf8');
for (const [id, at] of Object.entries(spots)) {
  const row = `  ${id}: { ${Object.entries(at).map(([k, [x, y]]) => `'${k}': [${x}, ${y}]`).join(', ')} },\n`;
  const old = new RegExp(`^  ${id}: .*\\n`, 'm');
  code = old.test(code) ? code.replace(old, row) : code.replace(/\{\n?\};\s*$/, (m) => m).replace(/(= \{)\n?([\s\S]*?)(\};\s*)$/, (_, a, b, z) => `${a}\n${b}${row}${z}`);
}
fs.writeFileSync(TABLE, code);
console.log(Object.keys(spots).join(', '), fs.readdirSync(OUT).length, 'pictures');
await browser.close();
await server.close();
