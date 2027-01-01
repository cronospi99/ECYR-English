#!/usr/bin/env node
/** Looks at the Consequence Engine tutorial in a browser: one picture per phrase (or at --at a,b,c seconds), with
 *  checks: it opens, plays, stops, fits the screen, restarts, closes and leaves no error in the console.
 *  node scripts/shoot-conditionals-tutorial.mjs <folder> [WxH ...] [--lang es] [--per 2] [--at 12,30.5] [--still yes] [--dpr 2]
 *  --voice yes plays it from start to end with recordings of known length instead: the voice, the captions and the film have to go together. */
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
/** Recordings of a known length where the app keeps Ava's: silence, sound and a long silence, like the real ones. */
const record = (page) => page.evaluate(async () => {
  const { consequenceSteps } = await import('/src/features/conditionals/tutorial/script.ts'), { MOODS } = await import('/src/features/tutorials/timeline.ts');
  const cache = await caches.open('ecyr-tts-v1'), rate = 8000;
  for (const { say, mood } of consequenceSteps().flatMap((s) => s.beats)) {
    const voice = 0.4 + say.length * 0.058, n = Math.round((voice + 1) * rate), b = new DataView(new ArrayBuffer(44 + n * 2)), m = MOODS[mood ?? 'say'];
    const str = (o, s) => [...s].forEach((c, k) => b.setUint8(o + k, c.charCodeAt(0)));
    str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
    for (let k = 0.2 * rate; k < (0.2 + voice) * rate; k++) b.setInt16(44 + k * 2, 6000 * Math.sin(k / 4), true);
    const hz = m.pitch ? `${m.pitch}Hz` : '';
    for (const how of new Set([`${m.rate ?? 0}|${hz}`, `${m.rate ?? 0}|${m.pitch ?? 0}Hz`, `${m.rate ?? 0}`])) {
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`en-US-AvaMultilingualNeural|${how}|${say}`));
      await cache.put(new Request(`${location.origin}/__tts-cache/${[...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('')}.mp3`), new Response(new Blob([b.buffer])));
    }
  }
});
/** From start to end, with voice: what sounds, what is written and what the film shows, every half second. */
async function listen(page, size, tu) {
  const said = await page.evaluate(() => window.__starts), total = Number(await page.getByTestId('tutorial-bar').getAttribute('aria-valuemax')), lead = [], drift = [];
  let last = '', shots = 0;
  for (let i = 0; i < 400; i++) {
    const now = await page.evaluate(() => {
      const top = [...document.querySelectorAll('.cet-film')].filter((f) => f.style.visibility !== 'hidden').at(-1), v = top?.querySelector('video'), c = window.__ctx;
      const all = [...document.querySelectorAll('.tu-cap p')], on = all.findIndex((x) => x.dataset.testid === 'tutorial-caption');
      const live = window.__starts.slice(-all.length).map((s) => s.when - c.currentTime);
      return { status: document.querySelector('[data-testid=tutorial]')?.dataset.status, on, heard: live.filter((x) => x <= 0.02).length - 1, clip: top?.dataset.clip, at: +top?.dataset.at, film: v?.currentTime, long: v?.duration, paused: v?.paused };
    });
    if (now.status !== 'playing') { last = now.status; break; }
    lead.push(now.on - now.heard);
    if (now.film !== undefined && now.long) { const w = ['river', 'crew', 'imagine'].includes(now.clip) ? now.at % now.long : Math.min(now.at, now.long); let d = Math.abs(w - now.film); if (d > now.long / 2) d = now.long - d; drift.push([d, now.clip, now.at]); }
    if (i % 6 === 0) await page.screenshot({ path: path.join(out, `${size}-live-${String(shots++).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 });
    await page.waitForTimeout(450);
  }
  drift.sort((a, b) => a[0] - b[0]);
  console.log(size, `voice: ${said.length} recordings, ${total} s; caption against voice: ${lead.filter((x) => x === 0).length}/${lead.length} together, film behind by ${drift[drift.length >> 1]?.[0].toFixed(2)} s (middle) ${JSON.stringify(drift.slice(-4))}`);
  ok(last === 'ended', `${size}: it does not reach the end (${last})`);
  ok(lead.filter((x) => x !== 0).length <= lead.length * 0.08, `${size}: captions and voice apart`);
}
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const size of sizes.length ? sizes : ['1366x768']) {
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: +(opt.dpr ?? 1), hasTouch: width < 900, reducedMotion: opt.still ? 'reduce' : 'no-preference' });
  const errors = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Failed to load resource|supabase|tts/i.test(m.text())) errors.push(m.text().slice(0, 500)); });
  page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 700)));
  await page.route('**/api/tts**', (r) => r.fulfill({ status: 401, body: 'no session' })); // without an account there is no voice: captions only
  if (opt.voice) {
    await page.addInitScript(() => {
      window.__starts = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, dur) { window.__ctx = this.context; window.__starts.push({ when, offset, dur }); start.call(this, when, offset, dur); };
    });
    await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-tutorial-lab.html?closed`);
    await record(page);
  }
  await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-tutorial-lab.html?closed&lang=${opt.lang ?? 'en'}`);
  await page.getByTestId('show-tutorial').click({ timeout: 90_000 });
  const tu = page.getByTestId('tutorial');
  await tu.waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => document.querySelector('[data-testid=tutorial]')?.dataset.status === 'playing', null, { timeout: 60_000 });
  if (opt.voice) {
    await listen(page, size, tu);
    ok(!errors.length, `${size}: console\n${[...new Set(errors)].join('\n')}`);
    await page.close();
    continue;
  }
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
