#!/usr/bin/env node
/** Covers of the six cases of the Testimony mode, taken from its own 3D scene: node scripts/shot-conditionals-testimony.mjs [case …]
 *  public/images/conditionals/testimony/<case>.webp. Run it again after changing the scene. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'public/images/conditionals/testimony'), only = process.argv.slice(2);
/** What each cover shows: something that gives no answer away. */
const COVER = {
  bell: [[-5.0, 0.2, 0.5, 4.5], { speaking: 0 }], cake: [[-5.2, 5.2, 0.1, 6.0], { signals: ['open', 'open', 'shut', 'shut'], records: 2 }],
  key: [[3.2, 9.6, 0.6, 4.9], { records: 6, picked: [1, 3] }], valve: [[-0.6, 5.0, 0.4, 4.4], { speaking: 3 }],
  compass: [[-3.4, 2.4, 0.5, 4.6, 6, 7], { speaking: 1, plate: true }], watch: [[-4.9, 4.9, 0.3, 4.9, -6], { cords: [[0, 1], [2, 3]], signals: ['heard', 'heard', 'heard', 'heard'], records: 4 }],
};
fs.mkdirSync(OUT, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: 'node_modules/.vite-testimony-shots', server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 768, height: 512 } });
await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-testimony-lab.html?still&q=high&case=bell`); await page.waitForFunction('window.ready', null, { timeout: 60_000 }); await page.evaluate(() => lab.still());
for (const [id, [box, more]] of Object.entries(COVER)) {
  if (only.length && !only.includes(id)) continue;
  await page.evaluate(async ([id, box, more]) => { const w = lab.world; w.set(lab.room(id, more), true); w.setFocus(`box:${box}`, true); w.skip(1.6); await lab.still(1 / 30, 2); }, [id, box, more]);
  const png = await page.screenshot({ timeout: 90_000 });
  const data = await page.evaluate(async (b64) => { const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode(); const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }); c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/webp', 0.8).split(',')[1]; }, png.toString('base64'));
  fs.writeFileSync(path.join(OUT, `${id}.webp`), Buffer.from(data, 'base64')); console.log(id, Math.round(data.length * 0.75 / 1024), 'KB');
}
await browser.close(); await server.close();
