#!/usr/bin/env node
/** Plays the six cases of the Testimony mode in a browser, from the case file to three stars, by the best route:
 *
 *    node scripts/test-conditionals-testimony-ui.mjs [desktop phone side tablet keyboard slips objection scene scenephone lost again menu]
 *
 *  desktop 1366×768, phone 390×844, side 844×390 and tablet 820×1180 use the flat drawing (no WebGL) and real clicks; keyboard
 *  never touches the mouse; slips goes wrong in every way there is (jam, loose cord, refusal, marks against the file,
 *  a seal that stops, undo, hint, panels); objection ties a record that nobody said; scene and scenephone play a case over the 3D room; lost takes the graphics context
 *  away in the middle; menu comes in from the title of the game and goes back to it. `again` plays a case, the same
 *  one again and the next one, and looks at what there is in the scene each time. Without names, all of them. Names can run
 *  side by side, and `phone:bell,key` plays only those cases.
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
  desktop: { w: 1366, h: 768, view: '2d' }, phone: { w: 390, h: 844, view: '2d', touch: true }, side: { w: 844, h: 390, view: '2d', touch: true }, tablet: { w: 820, h: 1180, view: '2d', touch: true, only: ['bell', 'watch'] }, keyboard: { w: 1366, h: 768, view: '2d', keys: true },
  slips: { w: 1366, h: 768, view: '2d' }, objection: { w: 1366, h: 768, view: '3d' }, scene: { w: 960, h: 540, view: '3d', only: ['key'] }, scenephone: { w: 390, h: 844, view: '3d', only: ['bell'] }, lost: { w: 960, h: 540, view: '3d' }, again: { w: 960, h: 540, view: '3d' }, menu: { w: 1366, h: 768, view: '2d' },
};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(RUNS);
const server = await createServer({ root: ROOT, logLevel: 'error', cacheDir: `node_modules/.vite-testimony-${names[0].replace(/\W/g, '-')}`, server: { port: 0, hmr: false, watch: null } });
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
      for (const e of document.querySelectorAll('.tes button')) {
        const r = e.getBoundingClientRect(), says = e.textContent || e.getAttribute('aria-label');
        if (!r.width || e.closest('[inert]')) continue;
        if (r.left < -1 || r.right > innerWidth + 1) out.push(`outside: ${says}`);
        if (r.height < 43.5 || r.width < 43.5) out.push(`small (${r.width.toFixed(0)}×${r.height.toFixed(0)}): ${says}`);
        if (e.matches('.tes-case')) continue; // its picture grows under the pointer
        const words = document.createRange(); words.selectNodeContents(e); const t = words.getBoundingClientRect();
        if (t.left < r.left - 1 || t.right > r.right + 1 || t.bottom > r.bottom + 3) out.push(`cut: ${says}`);
      }
      return out;
    });
    assert.deepEqual(bad, [], `${where}: ${bad.join(' · ')}`);
  };
  /** The same case without the screen, played with it. */
  const begin = (id) => page.evaluate((c) => { window.M = window.S.newSession(c); }, id);
  /** What to do next by the best route. */
  const next = () => page.evaluate(() => {
    const { S, M } = window, r = S.caseRules(M.caseId), heard = M.entries.map((e) => e.line), way = r.proofs.find((p) => heard.every((h) => p.includes(h))) ?? r.proofs[0], left = way.filter((id) => !heard.includes(id)); if (!left.length) return { marks: r.verdict(r.truth[0]) };
    const open = left.find((id) => S.stateOf(M, r.line(id)) === 'open'); if (open) return { call: open };
    for (const [a, x] of M.entries.entries()) for (const [b, y] of M.entries.entries()) if (a < b && !S.tied(M, a, b) && r.clash(x.claim, y.claim) && r.opens(r.line(x.line).by, r.line(y.line).by).some((id) => left.includes(id) && S.stateOf(M, r.line(id)) === 'shut')) return { tie: [a, b] };
    return {};
  });
  const call = async (id) => { await touch(`[data-ask="${id}"]`, String(1 + await page.locator('[data-card]').evaluateAll((all, c) => all.findIndex((e) => e.dataset.ask === c), id))); await phase('file'); await page.evaluate((c) => { window.M = window.S.call(window.M, c); }, id); };
  /** Writes the card that says what was said (or one that does not). */
  const write = async (right = true) => {
    const told = await page.locator('[data-testid="cards"] [data-kind="said"]').evaluateAll((l, ok) => l.map((e) => Number(e.dataset.action)).find((n) => (n === 0) === ok), right);
    await page.evaluate((n) => { const { S, M } = window, e = M.phase.entry; window.M = { ...M, phase: { k: 'desk' }, entries: M.entries.map((x, i) => (i === e ? { ...x, claim: { line: x.line, told: n, form: 0 }, due: false } : x)) }; }, told);
    await touch(`[data-testid="cards"] [data-kind="said"][data-action="${told}"]`, String(1 + await page.locator('[data-card]').evaluateAll((all, c) => all.findIndex((e) => e.dataset.action === c && e.dataset.kind === 'said'), String(told)))); await phase('desk'); return told;
  };
  const tie = async ([a, b], then = 'clash') => { await touch(`[data-pick="${a}"]`); await touch(`[data-pick="${b}"]`); await fits('two records picked'); await touch('[data-testid="tie"]'); await phase(then); await fits(then); await page.evaluate((p) => { const { S, M } = window; window.M = S.back(S.tie(S.pick(S.pick(M, p[0]), p[1]))); }, [a, b]); };
  const marks = async (m) => { for (const [who, label] of Object.entries(m)) if (await page.locator(`[data-witness="${who}"] [data-mark="${label}"]`).getAttribute('aria-pressed') !== 'true') await touch(`[data-witness="${who}"] [data-mark="${label}"]`); };
  const tides = async () => Number(await page.locator('[data-testid="tides"]').textContent());
  const start = async (id, chosen = false) => { if (!chosen) await touch(`[data-case="${id}"]`); await page.waitForSelector('.tes-guide, [data-testid="start"]'); if (await page.locator('.tes-guide').count()) { await fits('guide'); while (await page.locator('[data-testid="guide-next"]').count()) { await shot('guide'); await touch('[data-testid="guide-next"]', 'Enter'); await fits('guide'); } await touch('[data-testid="guide-done"]'); } await fits(`${id}, file`); await touch('[data-testid="start"]', run.keys ? 'Enter' : undefined); await phase('desk'); await begin(id); };
  const seen = { starts: [], ends: [] };
  const play = async (id, chosen = false, then = 'cases') => {
    await start(id, chosen); await fits(`${id}, desk`); await shot('desk');
    if (name === 'again') seen.starts.push(await sceneNow(page));
    for (let guard = 0; guard < 16; guard++) {
      const n = await next();
      if (n.call) { await call(n.call); await fits(`${id}, cards`); if (guard < 2 || n.call[0] === 't') await shot('cards'); await write(); if (guard === 1) { await fits(`${id}, desk with records`); await shot('filed'); } continue; }
      if (n.tie) { await tie(n.tie); await shot('clash'); await touch('[data-testid="to-desk"]'); await phase('desk'); continue; }
      assert.ok(n.marks, `${id}: there is a way on`); await touch('[data-testid="judge"]'); await phase('judge'); await marks(n.marks); await fits(`${id}, marks`); await shot('marks'); await touch('[data-testid="seal"]'); break;
    }
    await page.waitForSelector('.tes-ending', { timeout: 40_000 }); await page.waitForTimeout(300); await fits(`${id}, ending`); await shot('ending');
    assert.match(await page.locator('.cnd-stars').getAttribute('aria-label'), /^3/, `${id}: three stars`);
    if (name === 'again') seen.ends.push(await sceneNow(page));
    await touch(`[data-testid="${then}"]`); if (then === 'cases') await page.waitForSelector('[data-case]');
  };
  try {
    if (name === 'menu') {
      await page.addInitScript(() => localStorage.setItem('conditionals:tutorial', 'true')); await page.goto(`${base}scripts/conditionals-testimony-game.html?menu&view=2d`);
      await page.locator('[data-testid="levels-open"]').click({ timeout: 60_000 }); const mode = page.locator('[data-mode="testimony"]'); await mode.click({ timeout: 30_000 }); await page.waitForSelector('[data-case="bell"]', { timeout: 30_000 }); await fits('cases, from the menu');
      await page.locator('[data-testid="exit"]').click(); await mode.waitFor({ timeout: 30_000 }); assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
      console.log(`✓ ${name}: ${((Date.now() - time) / 1000).toFixed(0)} s`); await ctx.close(); continue;
    }
    await page.goto(`${base}scripts/conditionals-testimony-game.html${run.view === '2d' ? '?view=2d' : ''}`);
    await page.waitForSelector('.tes-stage[data-ready="true"]', { timeout: 60_000 }); await page.waitForSelector('[data-case]');
    const ids = await page.evaluate(async () => { window.S = await import('/src/features/conditionals/modes/testimony/session.ts'); return (await import('/src/features/conditionals/modes/testimony/cases.ts')).CASES.map((c) => c.id); });
    assert.equal(ids.length, 6); await fits('cases'); await shot('cases');
    if (name === 'again') {
      for (const game of AGAIN(ids)) await play(...game);
      assert.deepEqual([...new Set(errors)], [], 'no errors in the console');
      console.log(`✓ ${name}: ${checkAgain(seen)}, ${((Date.now() - time) / 1000).toFixed(0)} s`); await ctx.close(); continue;
    }
    if (name === 'lost') {
      await start('valve'); await call('t1');
      await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas'); (c.getContext('webgl2') ?? c.getContext('webgl')).getExtension('WEBGL_lose_context').loseContext(); });
      await page.waitForSelector('.tes-stage[data-kind="flat"]', { timeout: 20_000 }); assert.equal(await page.locator('[data-phase="file"]').count(), 1, 'the game goes on where it was'); assert.ok(await page.locator('.tes-flat').count(), 'the room is drawn flat'); await write();
    } else if (name === 'objection') {
      // a true record against a false one: the person who was misquoted protests, and it can be put right
      const card = '[data-testid="cards"] [data-kind="said"][data-action="2"]';
      for (let n = 0; ; n++) {
        assert.ok(n < 30, 'the cards never allowed it'); await start('bell'); await call('p1'); if (await page.locator(card).count()) break;
        await touch('[data-testid="later"]'); await phase('desk'); await touch('[data-testid="pause"]'); await touch('[data-testid="to-cases"]'); await touch('[data-testid="yes"]'); await page.waitForSelector('[data-case]');
      }
      await touch(card); await phase('desk'); await page.evaluate(() => { const M = window.M; window.M = { ...M, phase: { k: 'desk' }, entries: [{ ...M.entries[0], claim: { line: 'p1', told: 2, form: 0 }, due: false }] }; });
      await call('c1'); await write(); await touch('[data-pick="0"]'); await touch('[data-pick="1"]'); await shot('picked'); await touch('[data-testid="tie"]'); await phase('objection'); await fits('objection'); await shot('objection');
      assert.equal(await tides(), 4, 'two calls and two tides'); assert.equal(await page.locator('.tes-wrong li').count(), 1, 'only the false record is pointed at');
      await touch('[data-fix="0"]'); await phase('file'); await fits('writing it again'); await page.evaluate(() => { window.M = window.S.open(window.M, 0); }); await write(); assert.equal(await tides(), 5); await tie([0, 1]);
    } else if (name === 'slips') {
      const ends = async (sel) => { await page.waitForSelector(sel, { timeout: 20_000 }); };
      // the first case, with everything that can go wrong in it
      await start('bell'); await touch('[data-testid="hint"]'); assert.ok(await page.locator('.cnd-tip.hint').count(), 'a hint on request'); await touch('[data-testid="help"]'); await fits('desk with Spanish');
      await call('c1'); await fits('cards with Spanish'); await touch('[data-testid="listen"]'); await touch('[data-kind="slip"]'); await ends('.cnd-why'); await fits('jam'); assert.equal(await tides(), 1, 'a grammar mistake costs nothing');
      await write(false); await call('p1'); await write(); const before = await tides(); assert.equal(before, 2);
      // the first record is wrong: if the two clash it is an objection, if not the cord falls
      await touch('[data-pick="0"]'); await touch('[data-pick="1"]'); await touch('[data-testid="tie"]'); await ends('[data-phase="objection"], [data-phase="loose"]'); const how = await page.locator('.tes-console').getAttribute('data-phase'); await fits(how);
      assert.equal(await tides(), before + (how === 'loose' ? 1 : 2), `${how}: its price`); if (how === 'objection') assert.ok(await page.locator('.tes-wrong li').count(), 'the false record is pointed at');
      await touch('[data-testid="to-desk"]'); await phase('desk'); const paid = await tides();
      await touch('[data-write="0"]'); await phase('file'); await page.evaluate(() => { window.M = window.S.open(window.M, 0); }); await write(); assert.equal(await tides(), paid + 1, 'another record costs a tide');
      await touch('[data-testid="undo"]'); assert.equal(await tides(), paid, 'and it can be taken back'); await touch('[data-write="0"]'); await phase('file'); await page.evaluate(() => { window.M = window.S.open(window.M, 0); }); await write();
      await tie([0, 1]); await touch('[data-testid="to-desk"]'); await phase('desk');
      // sealed too soon: the file shows another story that would also be true
      await touch('[data-testid="judge"]'); await phase('judge'); await marks({ X1: 'liar', Y1: 'liar' }); await ends('.tes-note.bad'); assert.ok(await page.locator('[data-testid="seal"]').isDisabled(), 'two liars are one too many'); await touch('[data-witness="X1"] [data-mark="honest"]'); await touch('[data-witness="Z1"] [data-mark="honest"]');
      await touch('[data-testid="seal"]'); await phase('refused'); await fits('refused'); assert.equal(await page.locator('[data-testid="world"] li').count(), 3, 'with an example'); await touch('[data-testid="to-desk"]'); await phase('desk');
      // enough said: first with the wrong marks, then with a record that nobody said
      for (let i = 0; i < 6; i++) { const n = await next(); if (!n.call) break; await call(n.call); await write(); }
      await touch('[data-testid="judge"]'); await phase('judge'); await marks({ X1: 'liar', Y1: 'honest', Z1: 'honest' }); await touch('[data-testid="seal"]'); await phase('against'); await fits('against'); assert.ok(await page.locator('.tes-file li').count(), 'the records that say no'); await touch('[data-testid="to-desk"]'); await phase('desk');
      for (const id of ['c2', 'p2']) if (await page.locator(`[data-ask="${id}"]:not(:disabled)`).count()) { await call(id); await write(id !== 'c2'); }
      await touch('[data-testid="judge"]'); await phase('judge'); await marks({ X1: 'honest', Y1: 'liar', Z1: 'honest' }); await touch('[data-testid="seal"]'); await phase('sink'); await fits('sink'); assert.equal(await page.locator('.tes-wrong li').count(), 1, 'the record nobody said'); await touch('[data-fix]'); await phase('file'); await page.evaluate(() => { const i = window.M.entries.findIndex((e) => e.claim && e.claim.told); window.M = window.S.open(window.M, i); }); await write();
      await touch('[data-testid="notebook"]'); for (const tab of ['file', 'case', 'rules', 'review']) { await touch(`#tes-tab-${tab}`); await fits(`notebook, ${tab}`); } assert.ok(await page.locator('.tes-review li').count(), 'there is something to review'); await touch('[data-testid="guide"]'); await touch('[data-testid="guide-skip"]'); await touch('[data-testid="close"]');
      await touch('[data-testid="judge"]'); await phase('judge'); await touch('[data-testid="seal"]'); await page.waitForSelector('.tes-ending', { timeout: 30_000 }); await page.waitForTimeout(300); await fits('ending'); await page.locator('details').first().locator('summary').click(); await page.locator('details').nth(1).locator('summary').click(); await fits('ending, opened');
      await touch('[data-testid="next"]'); await touch('[data-testid="start"]'); await phase('desk'); await touch('[data-testid="pause"]'); await fits('pause'); await touch('[data-testid="to-cases"]'); await page.waitForSelector('[data-case]');
      console.log(`  slips: the false record ended in ${how}`);
    } else {
      for (const id of run.only ?? ids) await play(id);
      const stars = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('conditionals:testimony:stars')).map((k) => localStorage[k]));
      assert.deepEqual(stars, Array((run.only ?? ids).length).fill('3'), 'stars are kept');
      await touch('[data-testid="exit"]'); await page.waitForFunction(() => !document.querySelector('.tes, canvas'), null, { timeout: 15_000 }); await page.waitForTimeout(200);
    }
    assert.deepEqual([...new Set(errors)].filter((e) => name !== 'lost' || !/context/i.test(e)), [], 'no errors in the console');
    console.log(`✓ ${name}: ${((Date.now() - time) / 1000).toFixed(0)} s`);
  } catch (e) {
    failed++; console.error(`✗ ${name}: ${String(e.message).slice(0, 900)}\n${[...new Set(errors)].join('\n')}`);
    fs.mkdirSync(path.join(ROOT, 'node_modules/.tmp'), { recursive: true }); await page.screenshot({ path: path.join(ROOT, `node_modules/.tmp/testimony-${name}.png`), timeout: 20_000 }).catch(() => {});
  }
  await ctx.close();
}
await browser.close(); await server.close(); process.exit(failed ? 1 : 0);
