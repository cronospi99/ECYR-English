#!/usr/bin/env node
/** Labels and markers over the 3D scene, and the machine under them, at the six sizes the game is checked at: no label covers another, a key or
 *  the HUD; none leaves the picture; each one is near its thing; the head of the machine is one row and the first row of plates is read whole.
 *  The lift on its three levels, the river, and the markers of every case of Deduction. Nothing is drawn: only where things are matters here.
 *  Needs `npx vite` running: LAB=http://localhost:5173 node scripts/test-conditionals-labels.mjs [lift|river|deduction] [WxH ...] */
import { createRequire } from 'node:module'; import path from 'node:path';
import { player, tap } from './conditionals-tour/drive.mjs';
const { chromium } = createRequire(import.meta.url)(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'));
const LAB = process.env.LAB || 'http://localhost:5173', args = process.argv.slice(2), asked = args.filter((a) => /^\d+x\d+$/.test(a)), only = args.find((a) => !asked.includes(a));
const SIZES = asked.length ? asked : ['1024x600', '1280x720', '1366x768', '1920x1080', '390x844', '844x390'];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let passed = 0, failed = 0;
const ok = (what, yes, more = '') => { if (yes) passed++; else failed++; console.log(`  ${yes ? 'ok  ' : 'FAIL'} ${what}${yes || more === '' ? '' : ` — ${JSON.stringify(more)}`}`); };
const HIDE = '.intro { display: none !important }'; // the door of the platform, still opening over the scene

/** In the page: what each label touches, and how far it is from its thing. */
const look = (label, other, where) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { n: e.dataset?.anchor ?? e.className ?? e.tagName, l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const on = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1;
  const stage = box(document.querySelector('.cnd-stage')), all = [...document.querySelectorAll(label)], seen = all.filter((e) => getComputedStyle(e).visibility === 'visible' && e.offsetWidth), at = seen.map(box);
  const others = [...document.querySelectorAll(other)].map(box).filter((b) => b.r > b.l), out = { shown: seen.length, touch: [], out: [], far: [], lost: [] };
  at.forEach((a, i) => {
    for (const b of [...at.slice(i + 1), ...others]) if (on(a, b)) out.touch.push(`${a.n} / ${b.n}`);
    if (a.l < stage.l - 1 || a.r > stage.r + 1 || a.t < stage.t - 1 || a.b > stage.b + 1) out.out.push(a.n);
  });
  for (const e of all) {
    const p = where(e.dataset.anchor), a = at[seen.indexOf(e)];
    if (p?.visible && !a) out.lost.push(e.dataset.anchor);
    if (!p?.visible || !a) continue;
    const x = p.x + stage.l, y = p.y + stage.t, d = Math.round(Math.hypot(Math.max(a.l - x, 0, x - a.r), Math.max(a.t - y, 0, y - a.b)));
    if (d > 90) out.far.push(`${a.n} ${d}`);
  }
  return out;
};
const measure = (page, label, other, hook) => page.evaluate(`(${look})(${JSON.stringify(label)}, ${JSON.stringify(other)}, ${hook})`);
/** Until nothing moves. */
const calm = async (page, sel) => { let was = '', n = 0; for (let i = 0; i < 120 && n < 4; i++) { await page.waitForTimeout(150); const now = await page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x / 3)},${Math.round(r.y / 3)}${getComputedStyle(e).visibility[0]}`; }).join(' ') + document.querySelector('.cnd-stage').clientHeight, sel); n = now === was ? n + 1 : 0; was = now; } };
const judge = (name, r) => {
  ok(`${name}: ${r.shown} labels, none covers another nor a key`, r.shown > 0 && !r.touch.length, r.touch);
  ok(`${name}: whole inside the picture, and none is missing`, !r.out.length && !r.lost.length, { out: r.out, lost: r.lost });
  ok(`${name}: each one beside its thing`, !r.far.length, r.far);
};

for (const size of SIZES) {
  const [w, h] = size.split('x').map(Number), touch = w < 700 || h < 450;
  const open = async (settings) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), bad = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
    page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 400)));
    await page.addInitScript((s) => {
      localStorage.setItem('conditionals:settings', JSON.stringify(s)); localStorage.setItem('conditionals:tutorial', 'true');
      const all = []; Object.defineProperty(window, '__cndScene', { set(v) { all.push(v); v.view.renderer.render = () => {}; }, get() { return all.filter((x) => !x.disposed).at(-1); } });
    }, { quality: 'low', ...settings });
    return { ctx, page, bad };
  };
  for (const map of ['lift', 'river'].filter((m) => !only || only === m)) for (const level of ['easy', 'medium', 'hard']) for (const textSize of level === 'medium' && map === 'lift' && w > 700 && h > 450 ? ['normal', 'large'] : ['normal']) {
    const { ctx, page, bad } = await open({ textSize }), name = `${map} ${level} ${size}${textSize === 'large' ? ' large text' : ''}`;
    try {
      await page.goto(`${LAB}/games/conditionals`, { timeout: 90000 }); await page.locator('[data-testid="play"]').waitFor({ timeout: 90000 }); await page.addStyleTag({ content: HIDE });
      await tap(page, '[data-testid="levels-open"]'); await page.waitForTimeout(500);
      if (map === 'lift') { await tap(page, '[data-map="lift"]'); await page.waitForTimeout(300); }
      await tap(page, `[data-level="${level}"]`); if (level === 'hard') { await page.waitForTimeout(400); await tap(page, '[data-case="0"]'); }
      for (let i = 0; i < 5; i++) { await page.waitForTimeout(400); await tap(page, '[data-testid="guide-skip"]') || await tap(page, '[data-testid="skip"]') || await tap(page, '[data-testid="start"]'); }
      await player(page, { map, level })((v) => v.phase === 'plan');
      await page.waitForFunction(() => window.__cndScene && document.querySelector('.cnd-canvas canvas')?.clientHeight > 60, null, { timeout: 90000 }); await calm(page, '.cnd-tag');
      // on Easy the river has no planks yet: they have no label
      judge(name, await measure(page, '.cnd-tag', '.cnd-gauge, .cnd-tubes, .cnd-tool, .cnd-where span, .cnd-legend, .cnd-map-view button', `(n) => (${map === 'river' && level === 'easy'} && n === 'planks' ? null : window.__cndScene.view.project(n))`));
      if (w > 700 && h > 450) {
        const c = await page.evaluate(() => {
          const r = (e) => e.getBoundingClientRect(), keys = [...document.querySelectorAll('.cnd-utils > *')].map(r), plates = [...document.querySelectorAll('.cnd-rack .cnd-plate')].map(r), s = r(document.querySelector('.cnd-scroll')), top = Math.min(...plates.map((p) => p.top));
          const parts = [...document.querySelector('.cnd-top').children].map(r).filter((b) => b.width && b.height > 1 && b.top > r(document.querySelector('.cnd-top')).top - 5);
          return { rows: new Set(keys.map((k) => Math.round(k.top))).size, over: parts.some((a, i) => parts.slice(i + 1).some((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1)), cut: Math.round(Math.max(...plates.filter((p) => p.top < top + 5).map((p) => p.bottom)) - s.bottom), above: Math.round(s.top - top) };
        });
        ok(`${name}: the keys of the machine in one row, one over none`, c.rows === 1 && !c.over, c);
        ok(`${name}: the first row of plates is read whole`, c.cut <= 0 && c.above <= 0, c);
      }
      ok(`${name}: no errors`, !bad.length, bad);
    } catch (e) { ok(`${name}: finished`, false, String(e).slice(0, 300)); }
    await ctx.close();
  }
  if (!only || only === 'deduction') {
    const { ctx, page, bad } = await open({ lessMotion: true }), url = `${LAB}/scripts/conditionals-deduction-lab.html`;
    try {
      await page.goto(url, { timeout: 90000 }); await page.waitForSelector('[data-case]', { timeout: 90000 });
      for (const id of await page.evaluate(() => [...document.querySelectorAll('[data-case]')].map((e) => e.dataset.case))) {
        await page.goto(`${url}?case=${id}`); await page.waitForSelector('.cnd-stage[data-kind="3d"][data-ready="true"]', { timeout: 90000 }); await tap(page, '[data-testid="start"]'); await calm(page, '.ded-spot');
        const r = await measure(page, '.ded-spot', '.ded-hud > *, .cnd-map-view button', '(n) => window.__cndRoom.project(n)'); judge(`deduction ${id} ${size}`, r);
      }
      ok(`deduction ${size}: no errors`, !bad.length, bad);
    } catch (e) { ok(`deduction ${size}: finished`, false, String(e).slice(0, 300)); }
    await ctx.close();
  }
}
await browser.close();
console.log(failed ? `\n${failed} of ${passed + failed} failed` : `\nAll ${passed} checks passed`);
process.exit(failed ? 1 : 0);
