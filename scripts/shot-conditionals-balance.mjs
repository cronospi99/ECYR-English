#!/usr/bin/env node
/** Covers of the six cases of the Balance mode, taken from its own 3D scene: node scripts/shot-conditionals-balance.mjs [case …]
 *  public/images/conditionals/balance/<case>.webp. Run it again after changing the scene. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'public/images/conditionals/balance'), only = process.argv.slice(2);
/** What each cover shows: something that gives no answer away. */
const COVER = {
  lead: ['bench', { mode: 'bench', left: ['n1', 'n2', 'n3'], right: ['n5', 'n6', 'n7'], lean: null, loading: {} }, [-9.2, -0.8, 0.9, 7.6]],
  straight: ['load', { mode: 'load', left: [], right: [], lean: null, loading: { anchor: 'left', lantern: 'left', bell: 'right', wheel: 'right' } }, [3.9, 10.2, 5.2, 9.2]],
  odd: ['bench', { mode: 'bench', left: ['n1', 'n2', 'n3'], right: ['n4', 'n5', 'n6'], lean: -0.6, loading: {} }, [-9.0, -1.0, 1.0, 7.5]],
  shelves: ['bench', { mode: 'bench', left: ['sack'], right: [], trial: 'middle', lean: null, loading: {} }, [-6.6, 1.5, 0.2, 5.4]],
  law: ['bench', { mode: 'bench', left: ['small', 'anchor'], right: ['medium', 'bell'], lean: 0.35, loading: {} }, [-8.6, -1.4, 1.2, 7.4]],
  arm: ['load', { mode: 'load', left: [], right: [], lean: null, loading: { horn: 'left', bell: 'right' } }, [3.6, 12.0, 4.6, 9.4]],
};
fs.mkdirSync(OUT, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: 'node_modules/.vite-balance-shots', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 768, height: 512 } });
await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-balance-lab.html?still&q=high&case=lead`); await page.waitForFunction('window.ready', null, { timeout: 60_000 }); await page.evaluate(() => lab.still());
for (const [id, [focus, show, box]] of Object.entries(COVER)) {
  if (only.length && !only.includes(id)) continue;
  await page.evaluate(async ([id, focus, show, box]) => { const w = lab.world; w.setCase(id); w.set(show, true); w.setFocus(`box:${box}`, true); void focus; w.skip(1.2); await lab.still(1 / 30, 2); }, [id, focus, show, box]);
  const png = await page.screenshot({ timeout: 90_000 });
  const data = await page.evaluate(async (b64) => { const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode(); const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png.toString('base64'));
  fs.writeFileSync(path.join(OUT, `${id}.webp`), Buffer.from(data, 'base64')); console.log(id, Math.round(data.length * 0.75 / 1024), 'KB');
}
await browser.close(); await server.close();
