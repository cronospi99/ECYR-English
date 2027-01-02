#!/usr/bin/env node
/** Plays the six cases of the Sequence mode in a browser, from the case file to the stars, with a shortest plan:
 *
 *    node scripts/test-conditionals-sequence-ui.mjs [desktop phone side tablet keyboard accident scene lost again]
 *
 *  desktop, phone, side and tablet use the drawing (no WebGL) and real clicks; keyboard never touches the mouse; accident
 *  goes through everything that can be done with a plan that fails; scene plays over the 3D lock; lost takes the
 *  graphics context away in the middle of a case; again plays one, the same one again and the next one, and looks at what there is
 *  in the scene each time. Without names, all of them, at the same time. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { AGAIN, checkAgain, sceneNow } from './conditionals-again.mjs';

const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..');
const RUNS = {
  desktop: { w: 1366, h: 768 }, phone: { w: 390, h: 844, touch: true }, side: { w: 844, h: 390, touch: true }, tablet: { w: 820, h: 1180, touch: true },
  keyboard: { w: 1366, h: 768, keys: true }, accident: { w: 1366, h: 768 }, scene: { w: 800, h: 520, view: '3d' }, lost: { w: 800, h: 520, view: '3d' }, again: { w: 800, h: 520, view: '3d' },
};
const name = process.argv[2];
if (!name || process.argv.length > 3) {
  // three at a time, so that none waits for the processor
  const queue = name ? process.argv.slice(2) : Object.keys(RUNS);
  let bad = 0;
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) { const n = queue.shift(); bad += await new Promise((done) => spawn(process.execPath, [FILE, n], { cwd: ROOT, stdio: 'inherit' }).on('close', (c) => done(c ? 1 : 0))); } }));
  process.exit(bad ? 1 : 0);
}

const run = RUNS[name], errors = [], time = Date.now();
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: `node_modules/.vite-sequence-${name}`, server: { port: 0, hmr: false, watch: null } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: run.w, height: run.h }, hasTouch: !!run.touch, isMobile: !!run.touch });
const page = await ctx.newPage();
page.setDefaultTimeout(20_000);
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|AudioContext/.test(m.text())) errors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => errors.push(String(e.stack).slice(0, 400)));
await page.addInitScript(() => localStorage.setItem('conditionals:settings', JSON.stringify({ quality: 'low', lessMotion: true })));
// without a graphics card each 3D frame is slow: fewer of them
if (run.view === '3d') await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 250); });

const touch = async (sel, key) => {
  const el = page.locator(sel).first();
  await el.waitFor({ state: 'attached' });
  if (run.keys) { if (key) await page.keyboard.press(key); else { await el.focus(); await page.keyboard.press('Enter'); } } else if (run.view === '3d') await el.evaluate((e) => e.click());
  else if (run.touch) await el.tap({ timeout: 8000 }); else await el.click({ timeout: 8000 });
};
const card = async (sel) => touch(sel, run.keys ? String(1 + await page.locator('[data-card]').evaluateAll((all, s) => all.findIndex((e) => e.matches(s)), sel)) : undefined);
const phase = (k) => page.waitForSelector(`[data-phase="${k}"]`, { state: 'attached' });
const turns = async () => Number(await page.locator('[data-testid="turns"]').textContent());
const text = (sel) => page.locator(sel).first().textContent();
/** Nothing outside the screen, nothing too small to touch, no text cut, and what matters is in sight. */
const fits = async (where, seen = []) => {
  const bad = await page.evaluate((seen) => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways');
    for (const e of document.querySelectorAll('.seq button')) {
      const r = e.getBoundingClientRect();
      if (!r.width || e.closest('[inert]')) continue;
      if (!e.closest('.seq-line') && (r.left < -1 || r.right > innerWidth + 1)) out.push(`outside: ${e.textContent}`);
      if (r.height < 43.5 || r.width < 43.5) out.push(`small (${r.width.toFixed(0)}×${r.height.toFixed(0)}): ${e.textContent}`);
      if (e.matches('.ded-case')) continue; // its picture grows under the pointer
      const words = document.createRange();
      words.selectNodeContents(e);
      const t = words.getBoundingClientRect();
      if (t.left < r.left - 1 || t.right > r.right + 1 || t.bottom > r.bottom + 3) out.push(`cut: ${e.textContent}`);
    }
    for (const sel of seen) {
      const e = document.querySelector(sel), r = e?.getBoundingClientRect(), box = e?.closest('.cnd-scroll')?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight };
      if (!r?.height || r.top < box.top - 2 || r.bottom > box.bottom + 2 || r.bottom > innerHeight) out.push(`out of sight: ${sel}`);
    }
    return out;
  }, seen);
  assert.deepEqual(bad, [], `${where}: ${bad.join(' · ')}`);
};
/** One sentence that helps, chosen on the screen as a player would: the job first and then the card. */
async function say(id, plan) {
  const step = await page.evaluate(([c, p]) => { const r = window.R.caseRules(c); return r.solver.missing(p.map(window.P.readSentence))[0]?.step; }, [id, plan]);
  if (!step) return null;
  if (run.view === '3d') await touch(`[data-anchor="${step}"]`); else await card(`[data-action="${step}"]`);
  await phase('say');
  const kinds = await page.locator('[data-card][data-kind]').evaluateAll((all) => all.map((e) => e.dataset.kind));
  assert.equal(kinds.length, 4, `${id}: four cards`);
  assert.equal(kinds.filter((k) => k === 'slip').length, 1, `${id}: one of them is broken`);
  await fits(`${id}, ${step}`);
  const line = await page.evaluate(([c, p, all]) => { const r = window.R.caseRules(c); return all.find((k) => k !== 'slip' && r.worth(p, window.P.readSentence(k)) === 'useful'); }, [id, plan, kinds]);
  assert.ok(line, `${id}: a useful card about ${step}`);
  await card(`[data-kind="${line}"]`);
  await phase('plan');
  assert.equal(await page.locator('[data-testid="plan"] li').count(), plan.length + 1);
  return line;
}
const pull = async () => { await touch('[data-testid="lever"]'); };
const skip = async () => { const b = page.locator('[data-testid="skip"]'); if (await b.count()) await touch('[data-testid="skip"]').catch(() => {}); };
const open = async (id, chosen = false) => {
  if (!chosen) await touch(`[data-case="${id}"]`);
  await page.waitForSelector('[data-testid="start"]');
  await fits(`${id}, file`, ['[data-testid="start"]']);
  await touch('[data-testid="start"]', 'Enter');
  await phase('plan');
};

let failed = 0;
try {
  await page.goto(`${base}scripts/conditionals-sequence-lab.html${run.view === '3d' ? '' : '?view=2d'}`);
  await page.waitForSelector('.ded-stage[data-ready="true"]', { timeout: 60_000 });
  await page.waitForSelector('[data-case]');
  const ids = await page.evaluate(async () => {
    window.R = await import('/src/features/conditionals/modes/sequence/session.ts');
    window.P = await import('/src/features/conditionals/modes/sequence/plan.ts');
    return (await import('/src/features/conditionals/modes/sequence/cases.ts')).CASES.map((c) => c.id);
  });
  assert.equal(ids.length, 6);
  if (run.view !== '3d') assert.deepEqual(await page.evaluate(async () => { const all = [...document.querySelectorAll('.ded-case img')]; await Promise.all(all.map((i) => i.decode().catch(() => {}))); return all.filter((i) => !i.naturalWidth).map((i) => i.src); }), [], 'every case has its picture');

  if (name === 'lost') {
    await open('crates');
    const line = await say('crates', []);
    await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas'); (c.getContext('webgl2') ?? c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); });
    await page.waitForSelector('.ded-stage[data-kind="drawing"]');
    assert.equal(await page.locator(`[data-line="${line}"]`).count(), 1, 'the plan is still there');
    await pull();
    await phase('run');
    await page.waitForSelector('[data-over]', { timeout: 40_000 });
    assert.deepEqual([...new Set(errors)].filter((e) => !/context/i.test(e)), [], 'no errors in the console');
  } else if (name === 'accident') {
    await open('maiden');
    // an empty plan: the machine takes the worst order, and it costs two turns
    await pull();
    await phase('run');
    await touch('[data-testid="hold"]');
    const at = () => page.evaluate(() => document.querySelector('.seq-bar').style.getPropertyValue('--p'));
    const p0 = await at(); await page.waitForTimeout(400);
    assert.equal(await at(), p0, 'pause stops the machine');
    await touch('[data-testid="slow"]'); await touch('[data-testid="hold"]'); await page.waitForTimeout(300);
    const p1 = Number(await at()); assert.ok(p1 > Number(p0) && p1 < 1, `slow motion goes on slowly (${p0} ${p1})`);
    await touch('[data-testid="slow"]');
    await page.waitForSelector('[data-over]');
    assert.equal(await turns(), 2);
    assert.match(await text('[data-testid="why"]'), /^You never said/);
    await fits('accident', ['.seq-verdict', '[data-testid="why"]', '[data-testid="fix"]', '[data-testid="replay"]']);
    await touch('[data-testid="replay"]'); await page.waitForSelector('[data-testid="skip"]'); await touch('[data-testid="skip"]'); await page.waitForSelector('[data-over]');
    await touch('[data-testid="fix"]'); await phase('plan');
    assert.equal(await turns(), 2, 'watching again and fixing are free');
    // the same plan again costs nothing more
    await pull(); await phase('run'); await skip(); await page.waitForSelector('[data-over]');
    assert.equal(await turns(), 2); await touch('[data-testid="fix"]'); await phase('plan');
    // a broken card jams without cost, and has to be said well
    await touch('[data-action="release"]'); await phase('say'); await touch('[data-kind="slip"]'); await page.waitForSelector('.cnd-why');
    assert.equal(await turns(), 2); assert.ok(await page.locator('[data-testid="leave"]').isDisabled());
    await touch('[data-card]:not([data-kind="slip"])'); await phase('plan'); assert.equal(await turns(), 3);
    // crossing out keeps the cost; undoing gives the line back, and then its turn
    await touch('[data-testid="strike"]'); assert.equal(await page.locator('[data-line]').count(), 0); assert.equal(await turns(), 3);
    await touch('[data-testid="undo"]'); assert.equal(await page.locator('[data-line]').count(), 1);
    await touch('[data-testid="undo"]'); assert.equal(await page.locator('[data-line]').count(), 0); assert.equal(await turns(), 2);
    await touch('[data-testid="hint"]'); assert.match(await text('.cnd-tip'), /Think about this job/); assert.equal(await page.locator('.seq-job.ded-glow').count(), 1);
    await touch('[data-testid="help"]'); assert.ok(await page.locator('.seq-facts .cnd-sub').count() >= 4); await fits('Spanish help');
    await touch('.seq-facts .cnd-word'); await page.waitForSelector('.cnd-gloss');
    await touch('[data-testid="notebook"]'); for (const tab of ['rules', 'review', 'case']) { await touch(`#seq-tab-${tab}`); await fits(`notebook, ${tab}`); } await touch('[data-testid="close"]');
    // lines that no good plan can hold are marked
    await touch('[data-action="close-inner"]'); await phase('say');
    const wrong = await page.evaluate(() => { const r = window.R.caseRules('maiden'); return [...document.querySelectorAll('[data-card][data-kind]')].map((e) => e.dataset.kind).find((k) => k !== 'slip' && r.worth([], window.P.readSentence(k)) === 'wrong'); });
    assert.ok(wrong); await touch(`[data-kind="${wrong}"]`); await phase('plan'); await pull(); await phase('run'); await skip(); await page.waitForSelector('[data-over]');
    assert.equal(await page.locator('.seq-tape .bad').count(), 1); assert.match(await text('[data-testid="why"]'), /^You said/);
    await touch('[data-testid="pause"]'); await touch('[data-testid="restart"]'); await touch('[data-testid="yes"]'); await touch('[data-testid="start"]'); await phase('plan');
    assert.equal(await turns(), 0); assert.equal(await page.locator('[data-line]').count(), 0);
    await page.keyboard.press('Escape'); await page.waitForSelector('[data-testid="resume"]'); await touch('[data-testid="to-cases"]'); await page.waitForSelector('[data-case]');
    assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
  } else {
    const seen = { starts: [], ends: [] };
    for (const [id, chosen, then] of name === 'again' ? AGAIN(ids) : (run.view === '3d' ? ['maiden', 'crates', 'one-breath'] : ids).map((id) => [id, false, 'cases'])) {
      if (!chosen) await fits('cases');
      await open(id, chosen);
      if (name === 'again') seen.starts.push(await sceneNow(page));
      await fits(`${id}, jobs`, ['[data-testid="lever"]']);
      const plan = [], best = await page.evaluate((c) => window.R.caseRules(c).optimum, id);
      for (let line; plan.length < 12 && (line = await say(id, plan));) { plan.push(line); assert.equal(await turns(), plan.length); }
      assert.equal(plan.length, best, `${id}: the shortest plan`);
      await pull();
      await phase('end');
      // the first case is watched to the end; of the others, only how they end
      if (id !== ids[0] || name === 'again') await skip();
      await page.waitForSelector('.seq-ending', { timeout: 40_000 });
      await page.waitForTimeout(300);
      await fits(`${id}, ending`, run.h > 500 ? ['.cnd-stars'] : []);
      assert.match(await page.locator('.cnd-stars').getAttribute('aria-label'), /^3/, `${id}: three stars`);
      if (name === 'again') seen.ends.push(await sceneNow(page));
      await touch(`[data-testid="${then}"]`);
      if (then === 'cases') await page.waitForSelector('[data-case]');
    }
    if (name === 'again') console.log(`  ${checkAgain(seen)}`);
    const stars = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('conditionals:sequence:stars')).map((k) => localStorage[k]));
    assert.deepEqual(stars, Array(name === 'again' ? 2 : run.view === '3d' ? 3 : 6).fill('3'), 'stars are kept');
    // leaving takes everything away
    await touch('[data-testid="exit"]');
    await page.waitForFunction(() => !document.querySelector('.seq, canvas'));
    await page.waitForTimeout(200);
    assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
  }
  console.log(`✓ ${name}: ${((Date.now() - time) / 1000).toFixed(0)} s`);
} catch (e) {
  failed = 1;
  console.error(`✗ ${name}: ${String(e.stack).slice(0, 1100)}\n${[...new Set(errors)].join('\n')}`);
  await page.screenshot({ path: path.join(ROOT, `node_modules/.tmp/sequence-${name}.png`), timeout: 20_000 }).catch(() => {});
}
await browser.close();
await server.close();
process.exit(failed);
