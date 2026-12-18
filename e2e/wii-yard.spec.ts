import { test, type Page } from '@playwright/test';
import fs from 'node:fs';

/** Temporal (rama e2e/): capturas y cifras del patio de Where Is It. */
type W = Window & { __wii3d?: { stats: () => { idle: boolean; drawCalls: number; triangles: number; ms: number; frames: number; backend: string | null; lite: boolean | null } } };

async function go(page: Page, extra = '') {
  await page.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  await page.route(/supabase\.co|workers\.dev|googleapis\.com|gstatic\.com/i, (r) => r.abort());
  await page.goto(`/games/where-is-it?scene=yard${extra}`);
  await page.getByTestId('mode-follow').click();
  await page.getByTestId('wii-start').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 150_000 });
  await page.waitForFunction(() => (window as W).__wii3d?.stats().idle, null, { timeout: 150_000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
}

async function measure(page: Page) {
  const box = (await page.getByTestId('wii-scene').boundingBox())!;
  const cx = box.x + box.width / 2, cy = box.y + box.height * 0.45;
  const ms: number[] = [];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  const f0 = await page.evaluate(() => (window as W).__wii3d!.stats().frames);
  const t0 = Date.now();
  for (let i = 0; i < 24; i++) {
    await page.mouse.move(cx + Math.sin(i / 3) * 120, cy + Math.cos(i / 4) * 25, { steps: 2 });
    await page.waitForTimeout(120);
    ms.push(await page.evaluate(() => (window as W).__wii3d!.stats().ms));
  }
  const f1 = await page.evaluate(() => (window as W).__wii3d!.stats().frames);
  const secs = (Date.now() - t0) / 1000;
  await page.mouse.up();
  const s = await page.evaluate(() => (window as W).__wii3d!.stats());
  ms.sort((a, b) => a - b);
  return { backend: s.backend, lite: s.lite, drawCalls: s.drawCalls, triangles: s.triangles, cpuMsMedian: ms[Math.floor(ms.length / 2)], fps: +((f1 - f0) / secs).toFixed(2) };
}

const out = (name: string, data: unknown) => {
  fs.mkdirSync('test-results/wii', { recursive: true });
  fs.writeFileSync(`test-results/wii/${name}.json`, JSON.stringify(data, null, 2));
  console.log('WII', name, JSON.stringify(data));
};

test('patio: computador', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(400_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await go(page);
  await page.getByTestId('wii-scene').screenshot({ path: 'test-results/wii/yard-desktop.png' });
  out('desktop', await measure(page));
  await page.waitForFunction(() => (window as W).__wii3d?.stats().idle, null, { timeout: 60_000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  await page.getByTestId('wii-scene').screenshot({ path: 'test-results/wii/yard-desktop-after.png' });
});

test('patio: celular', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone');
  test.setTimeout(400_000);
  await go(page);
  await page.screenshot({ path: 'test-results/wii/yard-phone.png' });
  out('phone', await measure(page));
});

test('parque: computador (referencia)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(400_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  await page.goto('/games/where-is-it?scene=park');
  await page.getByTestId('mode-follow').click();
  await page.getByTestId('wii-start').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 150_000 });
  await page.waitForFunction(() => (window as W).__wii3d?.stats().idle, null, { timeout: 150_000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  await page.getByTestId('wii-scene').screenshot({ path: 'test-results/wii/park-desktop.png' });
});
