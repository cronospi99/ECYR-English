#!/usr/bin/env node
/** Photographs the river scene lab and measures it: console errors, draw calls, triangles, brightness.
 *  node scripts/shot-conditionals-scene.mjs <out.png> "<query>" [WxH] [--base http://localhost:5377] [--js "code"] [--strip x,y,w,h] */
import { createRequire } from 'node:module';
import path from 'node:path';
// the global copy (NODE_PATH) matches the preinstalled browser
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
const [out, query = '', size = '960x540', ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf(`--${n}`); return i < 0 ? d : rest[i + 1]; };
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +opt('dpr', 1) });
const bad = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 900)); });
page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 900)));
await page.goto(`${opt('base', 'http://localhost:5377')}/scripts/conditionals-scene-lab.html?still&bare&${query}`);
await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(() => bad.push('lab did not start'));
if (!bad.length || opt('force')) {
  const js = opt('js');
  if (js) await page.evaluate(`(async()=>{ await lab.world.loading; ${js} })()`);
  const stats = await page.evaluate((n) => lab.still(1 / 30, n), +opt('frames', 2));
  await page.screenshot({ path: out });
  const [x, y, w, h] = (opt('strip') ?? `0,0,${width},${Math.round(height * 0.79)}`).split(',').map(Number);
  const luma = await page.evaluate(async ([src, x, y, w, h]) => {
    const i = new Image(); i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(i, -x, -y, innerWidth, innerHeight);
    const d = g.getImageData(0, 0, w, h).data, v = [];
    for (let k = 0; k < d.length; k += 4) v.push(0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]);
    v.sort((a, b) => a - b);
    return Object.fromEntries([10, 50, 90, 99].map((p) => [`p${p}`, Math.round(v[Math.floor((v.length - 1) * p / 100)])]));
  }, [`data:image/png;base64,${(await page.screenshot()).toString('base64')}`, x, y, w, h]);
  console.log(JSON.stringify({ out, stats, luma }));
}
if (bad.length) console.log('PROBLEMS\n' + [...new Set(bad)].join('\n---\n'));
await browser.close();
