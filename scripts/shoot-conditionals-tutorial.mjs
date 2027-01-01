#!/usr/bin/env node
/** Looks at the Consequence Engine tutorial in a browser: one picture per phrase (or at --at a,b,c seconds), with
 *  checks: it opens, plays, stops, fits the screen, restarts, closes and leaves no error in the console.
 *  node scripts/shoot-conditionals-tutorial.mjs <folder> [WxH ...] [--lang es] [--per 2] [--at 12,30.5] [--still yes] [--dpr 2] */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = {};
for (let i = args.length - 1; i >= 0; i--) if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[i + 1]; args.splice(i, 2); }
const [out, ...sizes] = args;
fs.mkdirSync(out, { recursive: true });
const server = await createServer({ root: ROOT, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { entries: ['scripts/conditionals-tutorial-lab.html'] } });
await server.listen();
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? path.join(process.env.NODE_PATH, 'playwright') : 'playwright');
const browser = await chromium.launch();
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const size of sizes.length ? sizes : ['1366x768']) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +(opt.dpr ?? 1), hasTouch: width < 900, reducedMotion: opt.still ? 'reduce' : 'no-preference' });
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource|supabase|tts/i.test(m.text())) errors.push(m.text().slice(0, 500)); });
  page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 700)));
  await page.route('**/api/tts**', (r) => r.fulfill({ status: 401, body: 'no session' })); // without an account there is no voice: captions only
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-tutorial-lab.html?closed&lang=${opt.lang ?? 'en'}`);
  await page.getByTestId('open').click({ timeout: 90_000 });
  const tu = page.getByTestId('tutorial');
  await tu.waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => document.querySelector('[data-testid=tutorial]')?.dataset.status === 'playing', null, { timeout: 60_000 });
  await page.waitForTimeout(1500);
  const clock = () => page.getByTestId('tutorial-time').innerText();
  const t0 = await clock();
  await page.waitForTimeout(2500);
  ok(await clock() !== t0, `${size}: it does not advance`);
  await page.getByTestId('tutorial-play').click();
  ok(await tu.getAttribute('data-status') === 'paused', `${size}: pause`);
  for (const id of ['close', 'restart', 'play', 'bar', 'time', 'caption']) {
    const b = await page.getByTestId(`tutorial-${id}`).boundingBox();
    ok(b && b.x >= -1 && b.y >= -1 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1, `${size}: ${id} is out of the screen ${JSON.stringify(b)}`);
  }
  console.log(size, 'total', await clock(), 'stage', JSON.stringify(await page.getByTestId('tutorial-stage').boundingBox()));
  const bar = await page.locator('.tu-track').boundingBox();
  // where every phrase is, from the page itself (the same sums as the player)
  const marks = opt.at ? opt.at.split(',').map(Number).map((s) => ({ s, name: s.toFixed(1) })) : await page.evaluate(async (per) => {
    const { layout } = await import('/src/features/tutorials/timeline.ts'), { consequenceSteps } = await import('/src/features/conditionals/tutorial/script.ts');
    const steps = consequenceSteps(), l = layout(steps, []);
    return steps.flatMap((s, i) => s.beats.flatMap((_, j) => Array.from({ length: per }, (_, k) => ({ s: l.beats[i][j].at + l.beats[i][j].dur * ((k + 1) / per - 0.04), name: `${String(i).padStart(2, '0')}-${s.id}-${j}${per > 1 ? 'abcdef'[k] : ''}` }))));
  }, +(opt.per ?? 1));
  const total = await page.evaluate(async () => { const { layout } = await import('/src/features/tutorials/timeline.ts'), { consequenceSteps } = await import('/src/features/conditionals/tutorial/script.ts'); return layout(consequenceSteps(), []).total; });
  for (const { s, name } of marks) {
    await page.mouse.click(bar.x + (bar.width * s) / total, bar.y + bar.height / 2);
    await page.mouse.move(2, height - 2);
    await page.waitForTimeout(350);
    // the film has to stand on its picture
    await page.waitForFunction(() => [...document.querySelectorAll('.cet-film video')].every((v) => !v.seeking && (v.readyState >= 2 || v.parentElement.style.visibility === 'hidden')), null, { timeout: 8000 }).catch(() => console.log(size, name, 'film not ready'));
    await page.screenshot({ path: path.join(out, `${size}-${name}.jpg`), type: 'jpeg', quality: 84 });
  }
  await page.getByTestId('tutorial-restart').click();
  await page.waitForTimeout(1200);
  ok(await tu.getAttribute('data-step') === 'goal' && await tu.getAttribute('data-status') === 'playing', `${size}: restart`);
  await page.getByTestId('tutorial-close').click();
  ok(await tu.count() === 0, `${size}: close`);
  ok(!errors.length, `${size}: console\n${[...new Set(errors)].join('\n')}`);
  await page.close();
}
console.log(fails ? `${fails} failures` : 'all fine');
await browser.close();
await server.close();
process.exit(0);
