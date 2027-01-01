// Temporary: pictures of the Deduction mode with names.
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
fs.mkdirSync('shots', { recursive: true });
const server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { entries: ['scripts/conditionals-deduction-lab.html'] } });
await server.listen();
const browser = await chromium.launch();
for (const [w, h] of [[1366, 768], [844, 390], [390, 844]]) for (const c of ['crank', 'rope', 'can']) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 });
  await page.addInitScript(() => localStorage.setItem('conditionals:settings', JSON.stringify({ quality: 'low', lessMotion: true, musicOn: false, sfxOn: false })));
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-deduction-lab.html?case=${c}&view=2d`);
  await page.waitForTimeout(3500);
  const shot = (n) => page.screenshot({ path: `shots/ded-${w}-${c}-${n}.jpg`, type: 'jpeg', quality: 82 });
  await shot('file');
  if (await page.locator('[data-testid="start"]').count()) await page.locator('[data-testid="start"]').evaluate((e) => e.click());
  await page.waitForTimeout(1200); await shot('board');
  const clue = page.locator('[data-clue]').first(); if (await clue.count()) { await clue.evaluate((e) => e.click()); await page.waitForTimeout(1200); await shot('clue'); }
  await page.close();
}
await browser.close(); await server.close();
