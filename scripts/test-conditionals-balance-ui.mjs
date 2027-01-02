#!/usr/bin/env node
/** Plays the six cases of the Balance mode in a browser, from the case file to three stars, by the best route:
 *
 *    node scripts/test-conditionals-balance-ui.mjs [desktop phone side keyboard slips scene lost again]
 *
 *  desktop 1366×768, phone 390×844 and side 844×390 use the flat drawing (no WebGL) and real clicks; keyboard never touches
 *  the mouse; slips goes wrong on purpose (jam, refusal, sunk load, undo, crossing out, hint, panels); scene plays a case over
 *  the 3D room; lost takes the graphics context away in the middle; menu comes in from
 *  the title of the game and goes back to it; sink writes something false, loads by it and sees it fail. `again` plays a case, the same
 *  one again and the next one, and looks at what there is in the scene each time. Without names, all of them. Names can run side by side, and
 *  `phone:lead,straight` plays only those cases.
 *  SHOTS=<dir> keeps pictures of the two scene runs, at the size and quality of SIZE=1366x768 and QUALITY=medium. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { AGAIN, checkAgain, sceneNow } from './conditionals-again.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUNS = {
  desktop: { w: 1366, h: 768, view: '2d' }, phone: { w: 390, h: 844, view: '2d', touch: true }, side: { w: 844, h: 390, view: '2d', touch: true }, keyboard: { w: 1366, h: 768, view: '2d', keys: true },
  slips: { w: 1366, h: 768, view: '2d' }, scene: { w: 960, h: 540, view: '3d', only: ['straight', 'shelves'] }, scenephone: { w: 390, h: 844, view: '3d', only: ['lead'] }, lost: { w: 960, h: 540, view: '3d' }, again: { w: 960, h: 540, view: '3d' }, menu: { w: 1366, h: 768, view: '2d' }, sink: { w: 960, h: 540, view: '3d' },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(RUNS);
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: `node_modules/.vite-balance-${names[0].replace(/\W/g, '-')}`, server: { port: 0, hmr: false, watch: null } });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;

for (const asked of names) {
  const [name, some] = asked.split(':'), run = { ...RUNS[name], ...(some ? { only: some.split(',') } : {}) }, errors = [], time = Date.now(), keep = run.view === '3d' && process.env.SHOTS; let n = 0;
  if (run.view === '3d' && process.env.SIZE) [run.w, run.h] = process.env.SIZE.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: run.w, height: run.h }, hasTouch: !!run.touch, isMobile: !!run.touch }), page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|AudioContext/.test(m.text())) errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => /given AudioParam is not connected/.test(String(e)) || errors.push(String(e.stack).slice(0, 400))); // a fault of audio/synth.ts, noted in docs/RELEVO-DEDUCTION.md
  await page.addInitScript((quality) => localStorage.setItem('conditionals:settings', JSON.stringify({ quality, lessMotion: true })), (keep && process.env.QUALITY) || 'low');
  if (name === 'again') await page.addInitScript(() => { window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 250); }); // without a graphics card each frame is slow: fewer of them
  const shot = async (what) => { if (!keep) return; await page.waitForTimeout(1800); await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${++n}-${what}.png`), timeout: 90_000 }); };
  /** One touch: a real one, a key, or (over the 3D scene, slow without a graphics card) a direct one. */
  const touch = async (sel, key) => {
    const el = page.locator(sel).first();
    await el.waitFor({ state: 'attached', timeout: 20_000 });
    if (run.keys) { if (key) await page.keyboard.press(key); else { await el.focus(); await page.keyboard.press('Enter'); } } else if (run.view === '3d') await el.evaluate((e) => e.click());
    else if (run.touch) await el.tap({ timeout: 8000 }); else await el.click({ timeout: 8000 });
  };
  const phase = (k) => page.waitForSelector(`[data-phase="${k}"]:not([data-moving])`, { timeout: 30_000, state: 'attached' });
  /** Nothing outside the screen, nothing too small to touch, no text cut. */
  const fits = async (where) => {
    const bad = await page.evaluate(() => {
      const out = [], odd = document.body.innerText.match(/.{0,20}(\[object|undefined|NaN).{0,20}/); if (odd) out.push(`a text that is not a text: ${odd[0]}`);
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push('the page scrolls sideways');
      for (const e of document.querySelectorAll('.bal button')) {
        const r = e.getBoundingClientRect(), says = e.textContent || e.getAttribute('aria-label');
        if (!r.width || e.closest('[inert]')) continue;
        if (r.left < -1 || r.right > innerWidth + 1) out.push(`outside: ${says}`);
        if (r.height < 43.5 || r.width < 43.5) out.push(`small (${r.width.toFixed(0)}×${r.height.toFixed(0)}): ${says}`);
        if (e.matches('.bal-case')) continue; // its picture grows under the pointer
        const words = document.createRange(); words.selectNodeContents(e); const t = words.getBoundingClientRect();
        if (t.left < r.left - 1 || t.right > r.right + 1 || t.bottom > r.bottom + 3) out.push(`cut: ${says}`);
      }
      return out;
    });
    assert.deepEqual(bad, [], `${where}: ${bad.join(' · ')}`);
  };
  /** The same case without the screen: what was seen and what was written. */
  const begin = (id) => page.evaluate((c) => { window.M = { caseId: c, entries: [] }; }, id);
  const next = () => page.evaluate(() => { const { S, M } = window, r = S.caseRules(M.caseId), said = S.written(M), won = r.solver.loadings.find((x) => window.inside(said, x.good)); return won ? { load: won.l } : { m: r.solver.best(S.truth(M)).next }; });
  const fill = async (m) => {
    const tool = m.k === 'load' ? m.place : m.long ? 'long' : 'scale';
    if (await page.locator(`[data-tool="${tool}"]`).count() && await page.locator(`[data-tool="${tool}"]`).getAttribute('aria-pressed') !== 'true') await touch(`[data-tool="${tool}"]`);
    const put = async (id, side) => { for (let i = 0; i < 3 && !(await page.locator(`[data-piece="${id}"]`).getAttribute('class')).includes(`on ${side}`); i++) await touch(`[data-piece="${id}"]`, String(1 + await page.locator('[data-card]').evaluateAll((all, p) => all.findIndex((e) => e.dataset.piece === p), id))); };
    for (const id of m.k === 'load' ? m.pieces : m.left) await put(id, 'l');
    if (m.k === 'scale') for (const id of m.right) await put(id, 'r');
  };
  const weigh = async (m, ready) => { if (!ready) await fill(m); await touch('[data-testid="weigh"]'); await phase('say'); await page.evaluate((x) => { const { S, M } = window; M.entries.push({ seen: { k: 'measure', m: x, reading: S.caseRules(M.caseId).solver.reply(S.truth(M), x) }, claim: null }); }, m); };
  /** Writes the card that says what was seen (or one of another worth). */
  const write = async (want = 'full') => {
    const claims = await page.locator('[data-testid="cards"] [data-kind="said"]').evaluateAll((l) => l.map((e) => e.dataset.action));
    const pick = await page.evaluate(([list, k]) => { const { S, M } = window, i = M.entries.length - 1, hit = list.find((c) => S.worth(M, i, c) === k); if (hit) M.entries[i].claim = hit; return hit; }, [claims, want]);
    assert.ok(pick, `a ${want} card among ${claims.join(' · ')}`);
    await touch(`[data-testid="cards"] [data-kind="said"][data-action="${pick}"]`, String(1 + await page.locator('[data-card]').evaluateAll((all, c) => all.findIndex((e) => e.dataset.action === c && e.dataset.kind === 'said'), pick)));
    await phase('bench');
  };
  const load = async (l) => {
    await touch('[data-testid="load"]'); await phase('load'); await fits('load');
    const only = await page.locator('.bal-place').count() === 1;
    for (const [piece, place] of Object.entries(l)) { if (!(await page.locator(`.bal-place[data-place="${place}"]`).count())) continue; if (!only) await touch(`.bal-place[data-place="${place}"]`); await touch(`[data-piece="${piece}"]`); }
    await fits('loaded'); await shot('loaded'); await touch('[data-testid="pull"]');
  };
  const seen = { starts: [], ends: [] };
  const play = async (id, chosen = false, then = 'cases') => {
    if (!chosen) await touch(`[data-case="${id}"]`); await page.waitForSelector('[data-testid="start"]'); await fits(`${id}, file`); await touch('[data-testid="start"]', 'Enter'); await phase('bench'); await begin(id); await fits(`${id}, bench`);
    if (name === 'again') seen.starts.push(await sceneNow(page));
    for (let guard = 0; guard < 9; guard++) {
      const n = await next(); if (n.load) { await load(n.load); break; }
      await fill(n.m); if (!guard) await shot('bench'); await weigh(n.m, true); await fits(`${id}, cards`); if (guard === 1) await shot('cards'); await write();
    }
    await page.waitForSelector('.bal-ending', { timeout: 40_000 }); await page.waitForTimeout(300); await fits(`${id}, ending`); await shot('ending');
    assert.match(await page.locator('.cnd-stars').getAttribute('aria-label'), /^3/, `${id}: three stars`);
    if (name === 'again') seen.ends.push(await sceneNow(page));
    await touch(`[data-testid="${then}"]`); if (then === 'cases') await page.waitForSelector('[data-case]');
  };
  try {
    if (name === 'menu') {
      await page.addInitScript(() => localStorage.setItem('conditionals:tutorial', 'true')); await page.goto(`${base}scripts/conditionals-balance-game.html?menu&view=2d`);
      await page.locator('[data-testid="levels-open"]').click({ timeout: 60_000 }); const mode = page.locator('[data-mode="balance"]'); await mode.click({ timeout: 30_000 }); await page.waitForSelector('[data-case="lead"]', { timeout: 30_000 }); await fits('cases, from the menu');
      await page.locator('[data-testid="exit"]').click(); await mode.waitFor({ timeout: 30_000 }); assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
      console.log(`✓ ${name}: ${((Date.now() - time) / 1000).toFixed(0)} s`); await ctx.close(); continue;
    }
    await page.goto(`${base}scripts/conditionals-balance-game.html${run.view === '2d' ? '?view=2d' : ''}`);
    await page.waitForSelector('.bal-stage[data-ready="true"]', { timeout: 60_000 }); await page.waitForSelector('[data-case]');
    const ids = await page.evaluate(async () => { window.S = await import('/src/features/conditionals/modes/balance/session.ts'); window.inside = (await import('/src/features/conditionals/modes/balance/solver.ts')).inside; return (await import('/src/features/conditionals/modes/balance/cases.ts')).CASES.map((c) => c.id); });
    assert.equal(ids.length, 6); await fits('cases');
    if (name === 'again') {
      for (const game of AGAIN(ids)) await play(...game);
      assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
      console.log(`✓ ${name}: ${checkAgain(seen)}, ${((Date.now() - time) / 1000).toFixed(0)} s`); await ctx.close(); continue;
    }
    if (name === 'lost') {
      await touch('[data-case="law"]'); await touch('[data-testid="start"]'); await phase('bench'); await begin('law'); await weigh((await next()).m);
      await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas'); (c.getContext('webgl2') ?? c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); });
      await page.waitForSelector('.bal-stage[data-kind="flat"]', { timeout: 20_000 }); assert.equal(await page.locator('[data-phase="say"]').count(), 1, 'the game goes on where it was'); assert.ok(await page.locator('.bal-flat').count(), 'the room is drawn flat'); await write();
    } else if (name === 'sink') {
      await touch('[data-case="lead"]'); await touch('[data-testid="start"]'); await phase('bench'); await begin('lead'); await weigh({ k: 'scale', left: ['n1'], right: ['n2'] }); await write('false');
      const wrong = await page.evaluate(() => { const { S, M } = window, w = S.written(M); return S.caseRules(M.caseId).solver.loadings.find((x) => window.inside(w, x.good))?.l; }); assert.ok(wrong, 'the false line is enough to load');
      const before = Number(await page.locator('[data-testid="tides"]').textContent()); await load(wrong); await phase('sink'); await fits('sink'); await shot('sink');
      assert.equal(Number(await page.locator('[data-testid="tides"]').textContent()), before + 2, 'two tides'); assert.equal(await page.locator('.bal-wrong li').count(), 1, 'the false line is pointed at');
      await touch('[data-testid="to-bench"]'); await phase('bench'); await shot('after');
    } else if (name === 'slips') {
      const tides = async () => Number(await page.locator('[data-testid="tides"]').textContent());
      await touch('[data-case="straight"]'); await touch('[data-testid="start"]'); await phase('bench'); await begin('straight');
      await touch('[data-testid="hint"]'); assert.ok(await page.locator('.cnd-tip.hint').count(), 'a hint on request'); await touch('[data-testid="help"]');
      await weigh({ k: 'scale', left: ['anchor'], right: ['bell'] }); await fits('cards with Spanish');
      await touch('[data-kind="slip"]'); await page.waitForSelector('.cnd-why'); assert.equal(await tides(), 1, 'a grammar mistake costs nothing'); await fits('jam');
      await write('false'); const before = await tides();
      await touch('[data-strike="0"]'); assert.equal(await page.locator('.bal-lines .due').count(), 1, 'crossed out'); await touch('[data-testid="undo"]'); assert.equal(await page.locator('.bal-lines .due').count(), 0, 'and back'); assert.equal(await tides(), before);
      // the board says less than it takes: nobody pulls the lever
      await load({ anchor: 'left', bell: 'right', wheel: 'left', lantern: 'right' }); await page.waitForSelector('[data-phase="refused"]:not([data-moving]), [data-phase="clash"]:not([data-moving])', { timeout: 20_000 }); await fits('refused');
      if (await page.locator('[data-phase="refused"]').count()) assert.ok(await page.locator('[data-testid="world"] li').count(), 'with an example'); else assert.equal(await page.locator('.bal-lines .mark').count(), 1, 'a line that cannot be');
      await touch('[data-testid="to-bench"]'); await phase('bench');
      // enough measures, with the first line still false: it goes wrong, or the lines do not agree
      for (let i = 0; i < 6; i++) { const m = await page.evaluate(() => { const { S, M } = window, b = S.caseRules(M.caseId).solver.best(S.truth(M)); return b.togo ? b.next : null; }); if (!m) break; await weigh(m); await write(); }
      const wrong = await page.evaluate(() => { const { S, M } = window, r = S.caseRules(M.caseId), w = S.written(M); return r.solver.loadings.find((x) => window.inside(w, x.good))?.l ?? null; });
      await touch('[data-testid="load"]'); await phase('load'); for (const id of await page.locator('.bal-piece.on').evaluateAll((l) => l.map((e) => e.dataset.piece))) await touch(`[data-piece="${id}"]`);
      for (const [piece, place] of Object.entries(wrong ?? { anchor: 'left', bell: 'left', wheel: 'right', lantern: 'right' })) { await touch(`.bal-place[data-place="${place}"]`); await touch(`[data-piece="${piece}"]`); }
      await touch('[data-testid="pull"]'); await page.waitForSelector('[data-phase="sink"]:not([data-moving]), [data-phase="clash"]', { timeout: 20_000 }); await fits('gone wrong');
      const how = await page.locator('.bal-console').getAttribute('data-phase'); if (how === 'sink') assert.ok(await page.locator('.bal-wrong li').count(), 'the false line is pointed at'); else assert.ok(await page.locator('.bal-lines .mark').count(), 'the lines that do not agree');
      await touch('[data-testid="to-bench"]'); await phase('bench');
      await touch('[data-testid="notebook"]'); for (const tab of ['board', 'case', 'rules', 'review']) { await touch(`#bal-tab-${tab}`); await fits(`notebook, ${tab}`); } assert.ok(await page.locator('.bal-review li').count(), 'there is something to review'); await touch('[data-testid="close"]');
      await touch('[data-testid="pause"]'); await fits('pause'); await touch('[data-testid="to-cases"]'); await touch('[data-testid="yes"]'); await page.waitForSelector('[data-case]');
      console.log(`  slips ended in: ${how}`);
    } else {
      for (const id of run.only ?? ids) await play(id);
      const stars = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('conditionals:balance:stars')).map((k) => localStorage[k]));
      assert.deepEqual(stars, Array((run.only ?? ids).length).fill('3'), 'stars are kept');
      await touch('[data-testid="exit"]'); await page.waitForFunction(() => !document.querySelector('.bal, canvas'), null, { timeout: 15_000 }); await page.waitForTimeout(200);
    }
    assert.deepEqual([...new Set(errors)].filter((e) => name !== 'lost' || !/context/i.test(e)), [], 'no errors in the console');
    console.log(`✓ ${name}: ${((Date.now() - time) / 1000).toFixed(0)} s`);
  } catch (e) {
    failed++; console.error(`✗ ${name}: ${String(e.message).slice(0, 900)}\n${[...new Set(errors)].join('\n')}`);
    fs.mkdirSync(path.join(ROOT, 'node_modules/.tmp'), { recursive: true }); await page.screenshot({ path: path.join(ROOT, `node_modules/.tmp/balance-${name}.png`), timeout: 20_000 }).catch(() => {});
  }
  await ctx.close();
}
await browser.close(); await server.close(); process.exit(failed ? 1 : 0);
