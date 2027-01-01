#!/usr/bin/env node
/** Takes the picture of the closed vault that the menu shows while it loads and where there is no WebGL (~30 s).
 *  It is drawn by the scene itself, so run it again after any change to the model.
 *  NODE_PATH=$(npm root -g) node scripts/still-conditionals-vault.mjs  ->  public/images/conditionals/vault-wide.webp, vault-tall.webp */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
const root = path.resolve(import.meta.dirname, '..'), LIMIT = 110 * 1024;
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { include: ['three'], noDiscovery: true }, cacheDir: path.join(process.env.TMPDIR ?? '/tmp', 'vault-still-vite') });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, width, height, deviceScaleFactor] of [['vault-wide', 1920, 1080, 1], ['vault-tall', 390, 844, 2]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-vault-lab.html?bare&q=high&t=0`);
  await page.waitForFunction(() => window.ready, null, { timeout: 90000 });
  const [url, q, w, h] = await page.evaluate((limit) => {
    vault.still(0); const from = vault.renderer.domElement, c = document.createElement('canvas'); c.width = from.width; c.height = from.height; c.getContext('2d').drawImage(from, 0, 0);
    let q = 0.86, url; do { url = c.toDataURL('image/webp', q); q -= 0.03; } while (url.length * 0.75 > limit && q > 0.3); return [url, +(q + 0.03).toFixed(2), c.width, c.height];
  }, LIMIT);
  const data = Buffer.from(url.split(',')[1], 'base64'); await writeFile(path.join(root, 'public/images/conditionals', `${name}.webp`), data);
  console.log(`${name}.webp ${w}x${h} q${q} ${(data.length / 1024).toFixed(1)} KB`); await page.close();
}
await browser.close(); await server.close();
