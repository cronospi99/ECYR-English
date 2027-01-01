#!/usr/bin/env node
/* Consequence Engine in a real browser, from the menu to the score, always by the best route.

     node scripts/build-conditionals-standalone.mjs /tmp/pkg
     node scripts/conditionals-package-serve.cjs /tmp/pkg 5198 "'wasm-unsafe-eval'" &
     node scripts/conditionals-tour/tour.mjs 390x844 [en|es] [normal|large] [river|lift|chain]

   river, lift: every screen of one map (title, settings, levels, cases, pause, notebook, What if…?, the crossing and the
   score) with the flat sketch, which is quick. chain: both maps in a row, all their levels, from Play to the goodbye.
   It fails on a console error, a button out of reach or under 44 px, text under 13 px or off the screen, an ellipsis
   alone on its line, or more tides than the best route. SHOTS=folder keeps a picture of each screen; BASE is the address. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { player, tap } from './drive.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , size = '390x844', lang = 'en', text = 'normal', what = 'river'] = process.argv;
const base = process.env.BASE ?? 'http://localhost:5198', shots = process.env.SHOTS, [w, h] = size.split('x').map(Number);
const phone = Math.min(w, h) < 700, name = [size, lang, text === 'large' ? 'large' : '', what].filter(Boolean).join('-');
if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: phone, isMobile: phone });
const errors = [], faults = new Map();
page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.addInitScript(([s, l]) => { localStorage.setItem('conditionals:settings', s); localStorage.setItem('games:lang', l); localStorage.setItem('conditionals:tutorial', 'true'); },
  [JSON.stringify({ lessMotion: true, textSize: text, quality: 'low' }), lang]);

/** What a person could not read or reach on the screen of now. */
const faultsNow = () => page.evaluate(() => {
  const out = new Set(), W = innerWidth, H = innerHeight, top = [...document.querySelectorAll('.cnd-veil, .cnd-victory')].pop() ?? document.querySelector('.cnd');
  const seen = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return r.width && r.height && s.visibility !== 'hidden' && s.opacity !== '0' && !e.closest('[inert], .cnd-sr'); };
  const label = (e) => `${e.dataset?.testid ?? e.className?.baseVal ?? e.className} "${(e.textContent ?? '').trim().slice(0, 30)}"`;
  for (const e of top.querySelectorAll('button, summary, input')) {
    if (!seen(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || (r.height < 43.5 && e.type !== 'range')) out.add(`small button ${label(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (e.scrollWidth > e.clientWidth + 7) out.add(`text wider than its button ${label(e)}`); // 5 px of halo
    if (r.left < -1 || r.right > W + 1 || (!e.closest('.cnd-scroll, .cnd-end-scroll, .cnd-panel') && (r.top < -1 || r.bottom > H + 1))) out.add(`button off the screen ${label(e)}`);
  }
  for (const id of ['cross', 'next', 'finish']) { // the way forward is always in sight
    const e = top.querySelector(`[data-testid="${id}"]`);
    if (!e || !seen(e) || e.disabled) continue;
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!hit || !(hit === e || e.contains(hit))) out.add(`the key to go on is covered ${label(e)}`);
  }
  const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT), q = document.createRange();
  while (walk.nextNode()) {
    const n = walk.currentNode, e = n.parentElement;
    if (!n.data.trim() || !seen(e) || e.closest('svg')) continue;
    if (parseFloat(getComputedStyle(e).fontSize) < 12.7) out.add(`tiny text ${label(e)}`);
    const end = n.data.trimEnd().length;
    if (end > 5 && n.data[end - 1] === '…') {
      q.setStart(n, end - 1); q.setEnd(n, end);
      const last = q.getBoundingClientRect();
      q.setStart(n, end - 4); q.setEnd(n, end - 1);
      const before = [...q.getClientRects()].pop();
      if (before && Math.abs(before.top - last.top) > 6) out.add(`ellipsis alone ${label(e)}`);
    }
    q.selectNodeContents(n);
    if ([...q.getClientRects()].some((r) => r.right > W + 1 || r.left < -1)) out.add(`text off the screen ${label(e)}`);
  }
  if (document.documentElement.scrollWidth > W) out.add('the page scrolls sideways');
  return [...out];
});
let count = 0;
const check = async (where) => { for (const f of await faultsNow()) faults.set(f, [...(faults.get(f) ?? []), where]); };
const snap = async (tag, wait = 400) => {
  await page.waitForTimeout(wait);
  if (shots) await page.screenshot({ path: `${shots}/${name}-${String(count++).padStart(2, '0')}-${tag}.png` });
  await check(tag);
};
const uncovered = () => page.waitForFunction(() => !document.querySelector('.cnd-curtain.closed'), null, { timeout: 60_000 });
const results = [];
const finish = (r, where) => { results.push(`${where} ${r.tides}/${r.best}`); if (r.tides !== r.best) errors.push(`${where}: ${r.tides} tides, the best is ${r.best}`); };

await page.goto(`${base}/index.html?view=2d`);
await page.locator('[data-testid="play"]').waitFor({ timeout: 60_000 });
await snap('title', 1000);
if (what === 'chain') {
  await tap(page, '[data-testid="play"]');
  for (const map of ['river', 'lift']) {
    for (const [level, variant] of [['easy', 0], ['medium', 0], ['hard', 0], ['hard', 1], ['hard', 2]]) {
      await page.locator('.cnd-console').waitFor({ timeout: 60_000 });
      await uncovered();
      finish(await player(page, { map, level, variant, pause: 20 })(), `${map} ${level}${level === 'hard' ? variant + 1 : ''}`);
      await snap(`${map}-${level}${variant}`, 600);
      await tap(page, level === 'hard' && variant === 2 ? '[data-testid="finish"]' : '[data-testid="next"]');
      await page.waitForFunction(() => !document.querySelector('.cnd-victory'), null, { timeout: 30_000 });
    }
  }
  await page.locator('.cnd-farewell').waitFor({ timeout: 30_000 });
  await uncovered();
  await snap('goodbye', 800);
} else {
  const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(200); };
  await tap(page, '[data-testid="settings"]'); await snap('settings'); await esc();
  await tap(page, '[data-testid="levels-open"]'); await page.waitForTimeout(300);
  await tap(page, `[data-map="${what}"]`); await snap('levels');
  await tap(page, '[data-level="hard"]'); await snap('cases');
  await tap(page, '[data-case="2"]');
  await page.locator('.cnd-console').waitFor({ timeout: 60_000 });
  await uncovered();
  const times = {};
  const play = player(page, { map: what, level: 'hard', variant: 2, pause: 30, seen: async (k) => { times[k] = (times[k] ?? 0) + 1; if (times[k] === 1 && k !== 'end') await snap(k, 250); else await check(`${k} ${times[k]}`); } });
  await play((v, s) => v.phase === 'plan' && s.tides >= 4);
  await tap(page, '[data-testid="gauges"]') && await snap('gauges');
  await tap(page, '[data-testid="gauges"]');
  await tap(page, '[data-testid="pause"]'); await snap('pause');
  await tap(page, '[data-testid="restart"]'); await snap('restart'); await esc(); await esc();
  await tap(page, '[data-testid="notebook"]'); await snap('notebook'); await esc();
  await tap(page, '[data-testid="whatif"]'); await snap('whatif');
  await tap(page, '[data-testid="close-whatif"]'); await page.waitForTimeout(200);
  finish(await play(), what);
  await snap('score', 1500);
  await tap(page, '.cnd-epilogue [data-kind="yes"]');
  await page.evaluate(() => { document.querySelectorAll('.cnd-end details').forEach((d) => { d.open = true; }); document.querySelector('.cnd-end-scroll').scrollTop = 1e5; });
  await snap('score-open');
}
await browser.close();
for (const [f, where] of faults) console.log(`  FAULT ${f}  (${where.length}: ${where[0]})`);
for (const e of new Set(errors)) console.log(`  ERROR ${e}`);
console.log(`${faults.size || errors.length ? '✗' : '✓'} ${name}: ${results.join(', ')} tides; ${errors.length} errors, ${faults.size} faults`);
process.exit(faults.size || errors.length ? 1 : 0);
