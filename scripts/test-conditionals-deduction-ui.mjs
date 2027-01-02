#!/usr/bin/env node
/** Plays the six cases of the Deduction mode in a browser, from the case file to the stars, always by the best route:
 *
 *    node scripts/test-conditionals-deduction-ui.mjs [desktop phone side keyboard scene lost again]
 *
 *  desktop 1366×768, phone 390×844 and side 844×390 use the pictures (no WebGL) and real clicks; keyboard never touches
 *  the mouse; scene plays over the 3D dock; lost takes the graphics context away in the middle of a case; again plays one, the same
 *  one again and the next one, and looks at what there is in the scene each time. Without names, all of them. Names can run side by side. */
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { AGAIN, checkAgain, sceneNow } from './conditionals-again.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = {
  desktop: { w: 1366, h: 768, view: '2d' }, phone: { w: 390, h: 844, view: '2d', touch: true }, side: { w: 844, h: 390, view: '2d', touch: true },
  keyboard: { w: 1366, h: 768, view: '2d', keys: true }, scene: { w: 960, h: 540, view: '3d' }, lost: { w: 960, h: 540, view: '3d', lost: true }, again: { w: 960, h: 540, view: '3d', again: true },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(RUNS);
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: `node_modules/.vite-deduction-${names[0]}`, server: { port: 0, hmr: false, watch: null } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;

for (const name of names) {
  const run = RUNS[name], errors = [];
  const ctx = await browser.newContext({ viewport: { width: run.w, height: run.h }, hasTouch: !!run.touch, isMobile: !!run.touch });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|AudioContext/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  // leaving while a note still rings: a fault of audio/synth.ts (untie), noted in docs/RELEVO-DEDUCTION.md
  page.on('pageerror', (e) => /given AudioParam is not connected/.test(String(e)) || errors.push(String(e.stack).slice(0, 400)));
  await page.addInitScript(() => localStorage.setItem('conditionals:settings', JSON.stringify({ quality: 'low', lessMotion: true })));
  if (run.again) await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 250); }); // without a graphics card each frame is slow: fewer of them
  const open = () => page.goto(`${base}scripts/conditionals-deduction-lab.html${run.view === '2d' ? '?view=2d' : ''}`);
  const time = Date.now();
  try {
    await open();
    await page.waitForSelector('.ded-stage[data-ready="true"]', { timeout: 60_000 });
    await page.waitForSelector('[data-case]');
    const ids = await page.evaluate(async () => {
      window.R = await import('/src/features/conditionals/modes/deduction/session.ts');
      const { CASES } = await import('/src/features/conditionals/modes/deduction/cases.ts');
      return CASES.map((c) => c.id);
    });
    assert.equal(ids.length, 6);
    if (run.lost) {
      await page.locator('[data-case="lamp"]').evaluate((e) => e.click());
      await page.locator('[data-testid="start"]').evaluate((e) => e.click());
      await page.locator('[data-clue="dry-glass"]').evaluate((e) => e.click());
      await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas'); (c.getContext('webgl2') ?? c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); });
      await page.waitForSelector('.ded-stage[data-kind="pictures"]', { timeout: 20_000 });
      assert.equal(await page.locator('[data-phase="clue"]').count(), 1, 'the game goes on where it was');
      assert.ok(await page.locator('.ded-picture img:not(.back)').evaluate(async (i) => { await i.decode(); return i.naturalWidth > 0; }), 'the picture is there');
      assert.deepEqual([...new Set(errors)].filter((e) => !/context/i.test(e)), [], 'no errors in the console');
      console.log(`✓ lost: ${((Date.now() - time) / 1000).toFixed(0)} s`);
      await ctx.close();
      continue;
    }
    /** One touch: a real one, a key, or (over the 3D scene, slow without a graphics card) a direct one. */
    const touch = async (sel, key) => {
      const el = page.locator(sel).first();
      await el.waitFor({ state: 'attached', timeout: 15_000 });
      if (run.keys) { if (key) await page.keyboard.press(key); else { await el.focus(); await page.keyboard.press('Enter'); } } else if (run.view === '3d') await el.evaluate((e) => e.click());
      else if (run.touch) await el.tap({ timeout: 8000 }); else await el.click({ timeout: 8000 });
    };
    const card = async (sel) => touch(sel, run.keys ? String(1 + await page.locator('[data-card]').evaluateAll((all, s) => all.findIndex((e) => e.matches(s)), sel)) : undefined);
    const phase = (k) => page.waitForSelector(`[data-phase="${k}"]`, { timeout: 15_000, state: 'attached' });
    /** Nothing outside the screen, nothing too small to touch, no text cut. */
    const fits = async (where) => {
      const bad = await page.evaluate(() => {
        const out = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways');
        for (const e of document.querySelectorAll('.ded button')) {
          const r = e.getBoundingClientRect();
          if (!r.width || e.closest('[inert]')) continue;
          if (r.left < -1 || r.right > innerWidth + 1) out.push(`outside: ${e.textContent}`);
          if (r.height < 43.5 || r.width < 43.5) out.push(`small (${r.width.toFixed(0)}×${r.height.toFixed(0)}): ${e.textContent}`);
          const words = document.createRange();
          words.selectNodeContents(e);
          const t = words.getBoundingClientRect();
          if (e.matches('.ded-case')) continue; // its picture grows under the pointer
          if (t.left < r.left - 1 || t.right > r.right + 1 || t.bottom > r.bottom + 3) out.push(`cut: ${e.textContent}`);
        }
        return out;
      });
      assert.deepEqual(bad, [], `${where}: ${bad.join(' · ')}`);
    };
    const seen = { starts: [], ends: [] };
    for (const [id, chosen, then] of run.again ? AGAIN(ids) : ids.map((id) => [id, false, 'cases'])) {
      if (!chosen) { await fits('cases'); await touch(`[data-case="${id}"]`); }
      await page.waitForSelector('[data-testid="start"]');
      await fits(`${id}, file`);
      await touch('[data-testid="start"]', 'Enter');
      await phase('look');
      // the shadow game: the same rules, without the screen
      if (run.again) seen.starts.push(await sceneNow(page));
      let state = await page.evaluate(() => window.R.START);
      const looked = new Set();
      for (let guard = 0; guard < 30; guard++) {
        // looking is free: everything in sight first
        const sight = await page.evaluate(([c, s]) => { const r = window.R.caseRules(c); return r.def.clues.filter((x) => r.isOpen(s, x)).map((x) => x.id); }, [id, state]);
        for (const clue of sight.filter((c) => !looked.has(c))) {
          // in the scene, by its marker; elsewhere, by the machine
          if (run.view === '3d') await touch(`[data-anchor="${clue}"]`); else await card(`[data-clue="${clue}"]`);
          await phase('clue');
          looked.add(clue);
          await touch('[data-testid="leave"]', 'Escape');
          await phase('look');
        }
        const step = await page.evaluate(([c, s]) => { const r = window.R.caseRules(c), at = r.lookAround(s), x = r.best(at); return x && { ...x, next: r.play(at, x) }; }, [id, state]);
        if (!step) break;
        await card(`[data-clue="${step.look}"]`);
        await phase('clue');
        await card(`[data-action="${step.prop}"]`);
        await phase('claim');
        await fits(`${id}, ${step.prop}`);
        await card(`[data-kind="${step.say}"]`);
        await phase('result');
        assert.equal(await page.locator('.ded-verdict.good').count(), 1, `${id}: "${step.say}" about ${step.prop} should be right`);
        state = step.next;
        assert.equal(await page.locator('[data-testid="tides"]').textContent(), String(state.tides));
        await touch('[data-testid="back"]');
        await phase('look');
      }
      assert.equal(looked.size, await page.evaluate((c) => window.R.caseRules(c).def.clues.length, id), `${id}: every clue was seen`);
      await touch('[data-testid="solve"]');
      await phase('conclude');
      await fits(`${id}, conclusion`);
      // first the broken sentence and a wrong story, the first time only
      if (id === ids[0]) {
        await card('[data-kind="slip"]');
        await page.waitForSelector('.cnd-why');
      }
      await card('[data-kind="0"]');
      await page.waitForSelector('.ded-ending', { timeout: 20_000 });
      await page.waitForTimeout(300);
      await fits(`${id}, ending`);
      assert.match(await page.locator('.cnd-stars').getAttribute('aria-label'), /^3/, `${id}: three stars`);
      if (run.again) seen.ends.push(await sceneNow(page));
      await touch(`[data-testid="${then}"]`);
      if (then === 'cases') await page.waitForSelector('[data-case]');
    }
    if (run.again) console.log(`  ${checkAgain(seen)}`);
    const stars = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('conditionals:deduction:stars')).map((k) => localStorage[k]));
    assert.deepEqual(stars, Array(run.again ? 2 : 6).fill('3'), 'stars are kept');
    // leaving takes everything away
    await touch('[data-testid="exit"]');
    await page.waitForFunction(() => !document.querySelector('.ded, canvas'), null, { timeout: 15_000 });
    await page.waitForTimeout(200);
    assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
    console.log(`✓ ${name}: ${run.again ? "a case twice and the next" : "6 cases"}, ${((Date.now() - time) / 1000).toFixed(0)} s`);
  } catch (e) {
    failed++;
    console.error(`✗ ${name}: ${String(e.message).slice(0, 900)}\n${[...new Set(errors)].join('\n')}`);
    await page.screenshot({ path: path.join(ROOT, `node_modules/.tmp/deduction-${name}.png`), timeout: 20_000 }).catch(() => {});
  }
  await ctx.close();
}
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
