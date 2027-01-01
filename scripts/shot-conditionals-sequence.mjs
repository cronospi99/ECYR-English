#!/usr/bin/env node
/** Takes the covers of the Sequence cases from the real scene: node scripts/shot-conditionals-sequence.mjs [case …]
 *  Run it again when scene-lock changes. Writes public/images/conditionals/sequence/<case>.webp. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'public/images/conditionals/sequence');
/** A moment of each case that tells it apart, and never one that gives an answer: how it stands at the start. */
const VIEW = { maiden: ['tower', {}], homecoming: ['tower', {}], crates: ['tower', {}], silent: ['all', {}], 'high-water': ['sea', {}], 'one-breath': ['tower', {}] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEW);
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: 'node_modules/.vite-sequence-shot', server: { port: 0, hmr: false, watch: null } });
await server.listen();
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 768, height: 432 } });
for (const id of ids) {
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lock-lab.html?q=high&still&case=${id}&safe=${encodeURIComponent(JSON.stringify({ x: 0, y: 0, width: 768, height: 432 }))}`);
  await page.waitForFunction('window.ready', null, { timeout: 60_000 });
  const data = await page.evaluate(async ([focus, lock]) => {
    const { lab } = window;
    await lab.world.loading;
    lab.at(lock);
    lab.world.setFocus(focus, true);
    await lab.still(1 / 30, 3);
    const c = document.createElement('canvas'), from = lab.world.renderer.domElement;
    c.width = 768; c.height = 432;
    lab.world.render(1 / 30);
    c.getContext('2d').drawImage(from, 0, 0, 768, 432);
    return c.toDataURL('image/webp', 0.86).split(',')[1];
  }, VIEW[id]);
  await writeFile(path.join(OUT, `${id}.webp`), Buffer.from(data, 'base64'));
  console.log(`${id}.webp ${(data.length * 0.75 / 1024).toFixed(0)} KB`);
}
await browser.close();
await server.close();
process.exit(0);
