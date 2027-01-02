#!/usr/bin/env node
/** The view in the player's hands in Deduction, Sequence, Balance and Testimony, in the real game: wheel, drag, two fingers, buttons, keys,
 *  limits, touches that still choose (and drags that do not, even when they begin on a marker), and the camera of the game
 *  coming back when something has to be seen or the case changes. (The river and the lift: test-conditionals-view.mjs.)
 *  Needs `npx vite` running: LAB=http://localhost:5173 node scripts/test-conditionals-rooms-view.mjs [deduction|sequence|balance|testimony] [desk|phone|side] */
import { createRequire } from 'node:module'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'));
const LAB = process.env.LAB || 'http://localhost:5173', [only, where] = process.argv.slice(2);
const MODES = { deduction: { page: 'lab', case: 'lamp', home: 'look' }, sequence: { page: 'lab', case: 'maiden', home: 'plan' }, balance: { page: 'game', case: 'lead', home: 'bench' }, testimony: { page: 'game', case: 'bell', home: 'desk' } };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let passed = 0, failed = 0;
const ok = (what, yes, more = '') => { if (yes) passed++; else failed++; console.log(`  ${yes ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` — ${typeof more === 'string' ? more : JSON.stringify(more)}` : ''}`); };
const near = (a, b, e) => Math.abs(a - b) <= e;

for (const mode of Object.keys(MODES).filter((m) => !only || only === m)) for (const [size, w, h, touch] of [['desk', 1280, 720, false], ['phone', 390, 844, true], ['side', 844, 390, true]].filter((s) => !where || where === s[0])) {
  const M = MODES[mode], ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), bad = [], name = `${mode} ${size}`;
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|AudioContext/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 400)));
  // nothing is drawn: only where things are matters here
  await page.addInitScript(() => {
    localStorage.setItem('conditionals:settings', JSON.stringify({ quality: 'low' }));
    let room; Object.defineProperty(window, '__cndRoom', { configurable: true, enumerable: true, set(v) { room = v; v.scene.visible = false; }, get: () => room });
    window.eye = () => { const c = room.camera, p = c.projectionMatrixInverse.elements, e = (x, y) => [x * p[0] + p[12], y * p[5] + p[13]]; return { moved: room.hands.moved, zoom: room.hands.zoom, at: c.position.toArray(), edges: [...e(-1, -1), ...e(1, 1)] }; };
  });
  const eye = () => page.evaluate(() => window.eye());
  const calm = async () => { let was = '', n = 0; for (let i = 0; i < 80 && n < 3; i++) { await page.waitForTimeout(110); const e = await eye(), now = JSON.stringify([...e.edges.map((v) => +v.toFixed(3)), ...e.at.map((v) => +v.toFixed(2))]); n = now === was ? n + 1 : 0; was = now; } };
  const tap = (sel) => page.locator(sel).first().evaluate((e) => e.click());
  const phase = () => page.evaluate(() => document.querySelector('[data-phase]')?.dataset.phase);
  const until = (k) => page.waitForSelector(`[data-phase="${k}"]`, { state: 'attached', timeout: 20_000 });
  const cdp = await ctx.newCDPSession(page);
  const fingers = async (from, to, steps = 8) => {
    const at = (t) => from.map((p, i) => ({ x: p[0] + (to[i][0] - p[0]) * t, y: p[1] + (to[i][1] - p[1]) * t, id: i }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / steps) }); await page.waitForTimeout(25); }
    await page.waitForTimeout(150); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const drag = async (x0, y0, x1, y1) => { if (touch) return fingers([[x0, y0]], [[x1, y1]]); await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up(); };
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  /** Things that can be touched now, where nothing else covers them: [name, x, y] in the window. */
  const things = () => page.evaluate(async (m) => {
    const room = window.__cndRoom, r = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(), list = [], free = (x, y) => document.elementFromPoint(x, y)?.tagName === 'CANVAS';
    if (m === 'deduction') for (const e of document.querySelectorAll('.ded-spot:not(.locked)')) { const p = room.project(e.dataset.anchor); if (p?.visible) list.push([e.dataset.anchor, p.x, p.y]); }
    else for (let y = 0.12; y < 0.95; y += 0.04) for (let x = 0.08; x < 0.92; x += 0.02) { const hit = room.pick(r.width * x, r.height * y), n = Array.isArray(hit) ? null : hit; if (n && (m !== 'testimony' || n.startsWith('booth:'))) list.push([n, r.width * x, r.height * y]); }
    if (m === 'sequence') { const { PIECE } = await import('/src/features/conditionals/modes/sequence/ui/words.ts'); for (const e of document.querySelectorAll('.ded-spot')) { const p = room.project(PIECE[e.dataset.anchor]); if (p?.visible) list.push([e.dataset.anchor, p.x, p.y]); } }
    return list.map(([n, x, y]) => [n, x + r.x, y + r.y]).filter(([, x, y]) => free(x, y));
  }, mode);
  const overlap = () => page.evaluate(() => {
    const r = (e) => e.getBoundingClientRect(), hit = (p, q) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1, mine = [...document.querySelectorAll('.cnd-map-view button')];
    const list = ['.cnd-gauge', '.cnd-tool', '.cnd-where span', '.cnd-console', '.ded-spot', '.bal-tag'].flatMap((s) => [...document.querySelectorAll(s)].filter((e) => r(e).width && getComputedStyle(e).visibility !== 'hidden').map((e) => [s, e]));
    return { n: mine.length, small: mine.filter((e) => r(e).width < 44 || r(e).height < 44).length, names: mine.filter((e) => !e.getAttribute('aria-label')).length, on: list.filter(([, e]) => mine.some((m) => hit(r(m), r(e)))).map(([s, e]) => `${s} ${e.textContent.slice(0, 20)}`), out: mine.filter((e) => r(e).right > innerWidth || r(e).top < 0).length };
  });
  const fine = (o) => o.n > 1 && !o.small && !o.names && !o.on.length && !o.out;
  try {
    await page.goto(`${LAB}/scripts/conditionals-${mode}-${M.page}.html?case=${M.case}`, { timeout: 90_000 });
    await page.waitForSelector('.cnd-stage[data-ready="true"]', { timeout: 90_000 }); await tap('[data-testid="start"]'); await until(M.home); await calm();
    const b = await page.evaluate(() => { const r = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }), mid = [b.x + b.w / 2, b.y + b.h * 0.55], home = await eye();
    ok(`${name}: it starts with the camera of the game`, !home.moved);
    const o0 = await overlap(); ok(`${name}: the keys of the view are big, named and cover nothing`, fine(o0), o0);

    /* ---------- moving it ---------- */
    if (!touch) { await page.mouse.move(b.x + b.w * 0.5, b.y + b.h * 0.9); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); } } else await fingers([[mid[0] - 30, b.y + b.h - 20], [mid[0] + 30, b.y + b.h - 20]], [[mid[0] - 85, b.y + b.h - 20], [mid[0] + 85, b.y + b.h - 20]]);
    await calm(); const one = await eye(); ok(`${name}: ${touch ? 'two fingers come' : 'the wheel comes'} closer`, one.moved && one.zoom > 1.5, one.zoom);
    const was = await phase(); await drag(b.x + b.w * 0.5, b.y + b.h * 0.92, b.x + b.w * 0.5 - b.w * 0.12, b.y + b.h * 0.92); await calm(); const two = await eye();
    ok(`${name}: the scene goes with the drag, and it chooses nothing`, near(two.zoom, one.zoom, 0.02) && two.edges[0] > one.edges[0] && (await phase()) === was, [two.edges[0] - one.edges[0], await phase()]);
    const set = (f) => page.evaluate((c) => { new Function('h', c)(window.__cndRoom.hands); }, f);
    await set('for (let i = 0; i < 12; i++) h.zoomAt(1 / 1.5)'); await calm(); const far = await eye(); ok(`${name}: as far as the whole room, not more`, near(far.zoom, 1, 0.01));
    let out = 0, moved = 0;
    for (const [x, y] of [[9, 0], [-9, 0], [0, 9], [0, -9]]) { await set(`h.zoomAt(2); h.drag(${x * 900}, ${y * 900}); h.fling(${x * 300}, ${y * 300})`); await calm(); const e = await eye(); moved = Math.max(moved, Math.hypot(...e.at.map((v, i) => v - far.at[i]))); out = Math.max(out, (e.edges[2] - e.edges[0]) / (far.edges[2] - far.edges[0])); await set('h.zoomAt(0.1)'); await calm(); }
    ok(`${name}: from the same place, never through a wall`, moved < 0.02 && out < 0.6, [moved, out]);
    await set('for (let i = 0; i < 12; i++) h.zoomAt(1.5)'); await calm(); const close = await eye(); ok(`${name}: and as close as a hand, not more`, close.zoom > 2 && close.zoom < 14, close.zoom);

    /* ---------- buttons and keys ---------- */
    await tap('[data-testid="view-home"]'); await calm(); const back = await eye();
    ok(`${name}: "back" leaves it as it was`, !back.moved && back.edges.every((v, i) => near(v, home.edges[i], 0.01)) && !(await page.$('[data-testid="view-home"]')));
    if (touch) await page.locator('[data-testid="view-in"]').tap(); else await page.locator('[data-testid="view-in"]').click(); await calm(); const o1 = await overlap();
    ok(`${name}: button closer, and "back" appears without covering anything`, (await eye()).moved && o1.n === 3 && fine(o1) && (await phase()) === was, o1);
    await tap('[data-testid="view-home"]'); await calm(); await page.locator('[data-testid="scene"]').focus();
    await page.keyboard.press('+'); await calm(); const k1 = await eye(); await page.keyboard.press('ArrowRight'); await calm(); const k2 = await eye(); await page.keyboard.press('-'); await calm(); const k3 = await eye(); await page.keyboard.press('0'); await calm(); const k4 = await eye();
    ok(`${name}: keys + arrows - 0`, k1.moved && k1.zoom > 1.2 && k2.edges[0] > k1.edges[0] && k3.zoom < k2.zoom && !k4.moved && (await phase()) === was, [k1.zoom, k2.edges[0] - k1.edges[0], k3.zoom]);
    ok(`${name}: the page does not move`, await page.evaluate(() => scrollY === 0 && (visualViewport?.scale ?? 1) === 1 && [...document.querySelectorAll('.cnd-canvas canvas, .ded-spot, .bal-tag')].every((e) => getComputedStyle(e).touchAction === 'none')));

    /* ---------- choosing ---------- */
    const marker = await page.evaluate(() => { const e = [...document.querySelectorAll('.ded-spot:not(.locked)')].find((x) => getComputedStyle(x).visibility !== 'hidden'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    if (marker) { await drag(...marker, marker[0] + (marker[0] > b.w / 2 ? -70 : 70), marker[1] + 20); await calm(); ok(`${name}: a drag that begins on a marker moves the view and chooses nothing`, (await eye()).moved && (await phase()) === was, await phase()); await set('h.release()'); await calm(); }
    await set('h.zoomAt(1.25)'); await calm(); await page.waitForTimeout(400);
    const all = await things(), one0 = all[Math.floor(all.length / 2)]; let chose = false;
    if (one0) {
      const before = await page.evaluate(() => document.querySelector('.cnd-console').innerHTML.length + '|' + document.querySelectorAll('.cnd-console [aria-pressed="true"], .cnd-console .on').length + '|' + document.activeElement?.className); await press(one0[1], one0[2]); await page.waitForTimeout(700);
      chose = (await phase()) !== was || before !== await page.evaluate(() => document.querySelector('.cnd-console').innerHTML.length + '|' + document.querySelectorAll('.cnd-console [aria-pressed="true"], .cnd-console .on').length + '|' + document.activeElement?.className);
    }
    ok(`${name}: with the view moved, a touch on a thing chooses it`, chose, { thing: one0?.[0], of: all.length, phase: await phase() });

    /* ---------- something has to be seen, and another case ---------- */
    if ((await phase()) === M.home) { await set('h.zoomAt(1.4)'); if (mode === 'balance') await tap('[data-testid="load"]'); else if (mode === 'testimony') await tap('[data-ask]'); else await tap('.cnd-console [data-clue], .cnd-console [data-action]'); await page.waitForTimeout(300); }
    await calm(); ok(`${name}: when something has to be seen, the camera of the game comes back (${await phase()})`, (await phase()) !== M.home && !(await eye()).moved);
    await set('h.zoomAt(1.6)'); await calm(); ok(`${name}: and the view can be moved there too`, (await eye()).moved);
    await tap('[data-testid="pause"]'); await tap('[data-testid="to-cases"]'); await page.waitForTimeout(200); if (await page.$('[data-testid="yes"]')) await tap('[data-testid="yes"]');
    await page.waitForSelector('[data-case]'); await page.locator(`[data-case]:not([data-case="${M.case}"])`).nth(1).evaluate((e) => e.click()); await page.waitForTimeout(300);
    while (await page.$('[data-testid="guide-next"]')) await tap('[data-testid="guide-next"]'); if (await page.$('[data-testid="guide-done"]')) await tap('[data-testid="guide-done"]'); // the first time, how to play
    await tap('[data-testid="start"]'); await until(M.home); await calm(); const other = await eye(), o2 = await overlap();
    ok(`${name}: another case begins with its own camera`, !other.moved && fine(o2), o2);
    ok(`${name}: no errors in the console`, !bad.length, [...new Set(bad)]);
  } catch (e) { ok(`${name}: ${String(e.message).slice(0, 400)}`, false, [...new Set(bad)]); }
  await ctx.close();
}
await browser.close();
console.log(`${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
