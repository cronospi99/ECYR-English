#!/usr/bin/env node
/** The map in the player's hands, in the real game: wheel, drag, two fingers, double click, buttons, keys, limits, touches that
 *  still choose, and the camera of the game coming back by itself when something happens or another level begins. Both maps.
 *  Needs `npx vite` running: LAB=http://localhost:5173 node scripts/test-conditionals-view.mjs [river|lift] [desk|phone] */
import { createRequire } from 'node:module'; import path from 'node:path';
import { player, tap } from './conditionals-tour/drive.mjs';
const { chromium } = createRequire(import.meta.url)(path.join(process.env.NODE_PATH || '/opt/node22/lib/node_modules', 'playwright'));
const LAB = process.env.LAB || 'http://localhost:5173', [only, where] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let passed = 0, failed = 0;
const ok = (what, yes, more = '') => { if (yes) passed++; else failed++; console.log(`  ${yes ? 'ok  ' : 'FAIL'} ${what}${more !== '' ? ` — ${typeof more === 'string' ? more : JSON.stringify(more)}` : ''}`); };
const near = (a, b, e) => Math.abs(a - b) <= e;

for (const map of ['river', 'lift'].filter((m) => !only || only === m)) for (const [size, w, h, touch] of [['desk', 1366, 768, false], ['phone', 390, 844, true]].filter((s) => !where || where === s[0])) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), bad = [], name = `${map} ${size}`;
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => bad.push(String(e.stack).slice(0, 400)));
  // development mounts everything twice: the scene that counts is the one alive. And nothing is drawn: only where things are matters here
  await page.addInitScript(() => {
    const all = [];
    Object.defineProperty(window, '__cndScene', { set(v) { all.push(v); v.view.renderer.render = () => {}; }, get() { return all.filter((x) => !x.disposed).at(-1); } });
    window.eye = () => {
      const s = window.__cndScene, c = s.view.camera, p = c.projectionMatrixInverse.elements, e = (x, y) => { const k = p[11] * -1 + p[15]; void k; return [(x * p[0] + p[12]), (y * p[5] + p[13])]; };
      return { moved: s.view.hands.moved, zoom: s.view.hands.zoom, at: c.position.toArray(), edges: [...e(-1, -1), ...e(1, 1)], tall: (2 * p[5]), focus: s.view.focus };
    };
  });
  const eye = () => page.evaluate(() => window.eye());
  const calm = async () => { let was = '', n = 0; for (let i = 0; i < 80 && n < 3; i++) { await page.waitForTimeout(120); const now = JSON.stringify((await eye()).edges.map((v) => +v.toFixed(3))); n = now === was ? n + 1 : 0; was = now; } };
  const box = () => page.evaluate(() => { const r = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const heads = () => page.evaluate(() => [...document.querySelectorAll('.cnd-who > span')].filter((e) => e.style.visibility === 'visible').map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.who, x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.max(r.width, e.lastElementChild.offsetWidth) }; }));
  /** Where a thing of the scene is drawn, in the window. */
  const thing = map === 'river' ? 'raft' : 'lever';
  const spot = (n = thing) => page.evaluate((k) => { const r = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(), p = window.__cndScene.view.project(k); return p && { x: p.x + r.x, y: p.y + r.y }; }, n);
  const cdp = await ctx.newCDPSession(page);
  const fingers = async (from, to, steps = 8) => {
    const at = (t) => from.map((p, i) => ({ x: p[0] + (to[i][0] - p[0]) * t, y: p[1] + (to[i][1] - p[1]) * t, id: i }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / steps) }); await page.waitForTimeout(25); }
    await page.waitForTimeout(150);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const drag = async (x0, y0, x1, y1) => {
    if (touch) return fingers([[x0, y0]], [[x1, y1]]);
    await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up();
  };
  const press = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  const go = player(page, { map }), phase = () => page.evaluate(() => [...document.querySelector('.cnd-console').classList].find((c) => c.startsWith('k-')));
  try {
    await page.goto(`${LAB}/games/conditionals`, { timeout: 90000 }); await page.locator('[data-testid="play"]').waitFor({ timeout: 90000 });
    await tap(page, '[data-testid="levels-open"]'); await page.waitForTimeout(600);
    if (map === 'lift') { await tap(page, '[data-map="lift"]'); await page.waitForTimeout(300); }
    await tap(page, '[data-level="easy"]');
    for (let i = 0; i < 5; i++) { await page.waitForTimeout(600); await tap(page, '[data-testid="guide-skip"]') || await tap(page, '[data-testid="skip"]') || await tap(page, '[data-testid="start"]'); }
    await go((v) => v.phase === 'plan');
    // the door of the platform is still opening over the scene: nobody can touch it yet
    await page.waitForFunction(() => { const r = document.querySelector('.cnd-canvas canvas')?.getBoundingClientRect(); return r && r.height > 100 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('.cnd-canvas'); }, null, { timeout: 30000 }); await calm();

    /* ---------- moving it ---------- */
    // the side walls of the hotel stand 19 m from the middle and come 20 m forward: past their ends there is nothing. How far past them the picture goes, in pixels
    const past = () => page.evaluate(() => { const v = window.__cndScene.view, c = document.querySelector('.cnd-canvas canvas'), x = (m) => v.project(v.camera.position.clone().set(m, 5, 20)).x; return Math.round(Math.max(0, x(-19), c.clientWidth - x(19))); });
    const b = await box(), mid = [b.x + b.w / 2, b.y + b.h / 2], home = await eye();
    ok(`${name}: it starts with the camera of the game`, !home.moved);
    const usual = map === 'lift' ? await past() : 0;
    if (!touch) {
      const p = await spot(); await page.mouse.move(p.x, p.y);
      for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); }
      await calm(); const q = await spot(), e = await eye();
      ok(`${name}: the wheel comes closer, towards the cursor`, e.moved && e.zoom > 1.8 && Math.hypot(p.x - q.x, p.y - q.y) < 14, { zoom: e.zoom, off: [q.x - p.x, q.y - p.y].map(Math.round) });
    } else {
      await fingers([[mid[0] - 30, mid[1]], [mid[0] + 30, mid[1]]], [[mid[0] - 80, mid[1]], [mid[0] + 80, mid[1]]]); await calm(); const e = await eye();
      ok(`${name}: two fingers come closer`, e.moved && e.zoom > 1.8, e.zoom);
      await fingers([[mid[0] - 80, mid[1]], [mid[0] + 80, mid[1]]], [[mid[0] - 50, mid[1]], [mid[0] + 50, mid[1]]]); await calm();
      ok(`${name}: and go further`, (await eye()).zoom < e.zoom * 0.8);
      await page.evaluate(() => window.__cndScene.view.hands.zoomAt(1.6)); await calm();
    }
    const one = await eye(), a0 = await spot(), dx = b.w * 0.12, was = await phase();
    await drag(mid[0], mid[1], mid[0] - dx, mid[1]); await calm();
    const two = await eye(), a1 = await spot();
    ok(`${name}: the scene goes with the drag`, near(two.zoom, one.zoom, 0.02) && (a0 && a1 ? a1.x - a0.x < -dx * 0.5 && a1.x - a0.x > -dx * 1.9 : two.edges[0] !== one.edges[0]), { asked: Math.round(-dx), went: a0 && a1 && Math.round(a1.x - a0.x) });
    ok(`${name}: and a drag chooses nothing`, (await phase()) === was);
    await page.evaluate(() => { const h = window.__cndScene.view.hands; for (let i = 0; i < 12; i++) h.zoomAt(1.5); }); await calm();
    const close = await eye();
    ok(`${name}: as close as a person, not more`, close.zoom > 2 && close.zoom < 14, close.zoom);
    await page.evaluate(() => { const h = window.__cndScene.view.hands; for (let i = 0; i < 12; i++) h.zoomAt(1 / 1.5); }); await calm();
    const far = await eye();
    ok(`${name}: as far as the widest picture, not more`, near(far.zoom, 1, 0.01), far.zoom);
    let out = 0;
    for (const [x, y] of [[9, 0], [-9, 0], [0, 9], [0, -9]]) {
      await page.evaluate(([i, j]) => { const v = window.__cndScene.view.hands; v.zoomAt(2); v.drag(i * 900, j * 900); v.fling(i * 300, j * 300); }, [x, y]); await calm();
      const e = await eye(); out = Math.max(out, ...(map === 'lift' ? [((await past()) / e.zoom - usual) / 1e4] : [far.edges[0] - e.edges[0], far.edges[1] - e.edges[1], e.edges[2] - far.edges[2], e.edges[3] - far.edges[3]]));
      ok(`${name}: from the same place, never through a wall (${x},${y})`, Math.hypot(...e.at.map((v, i) => v - far.at[i])) < 0.02);
      await page.evaluate(() => window.__cndScene.view.hands.zoomAt(0.1)); await calm();
    }
    ok(`${name}: nothing beyond the scenery`, out < 0.002, out);

    /* ---------- buttons and keys ---------- */
    await tap(page, '[data-testid="view-home"]'); await calm();
    const back = await eye();
    ok(`${name}: "back" leaves it as it was`, !back.moved && back.edges.every((v, i) => near(v, home.edges[i], 0.01)) && !(await page.$('[data-testid="view-home"]')), [back.edges, home.edges]);
    await page.locator('[data-testid="view-in"]').click(); await calm();
    ok(`${name}: button closer, and "back" appears`, (await eye()).moved && !!(await page.$('[data-testid="view-home"]')));
    const overlap = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect(), hit = (p, q) => p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1, mine = [...document.querySelectorAll('.cnd-map-view button')], list = ['.cnd-gauge', '.cnd-tool', '.cnd-tubes', '.cnd-console', '.cnd-legend', '.cnd-where span', '.cnd-skip-trip'].flatMap((s) => [...document.querySelectorAll(s)].filter((e) => r(e).width).map((e) => [s, e]));
      return { small: mine.filter((e) => r(e).width < 44 || r(e).height < 44).length, names: mine.filter((e) => !e.getAttribute('aria-label')).length, on: list.filter(([, e]) => mine.some((m) => hit(r(m), r(e)))).map(([s]) => s), out: mine.filter((e) => r(e).right > innerWidth || r(e).top < 0).length };
    });
    ok(`${name}: the buttons are big, named and cover nothing`, !overlap.small && !overlap.names && !overlap.on.length && !overlap.out, overlap);
    await page.locator('[data-testid="view-home"]').click(); await calm();
    await page.locator('[data-testid="scene"]').focus();
    await page.keyboard.press('+'); await calm(); const k1 = await eye(); await page.keyboard.press('ArrowRight'); await calm(); const k2 = await eye(); await page.keyboard.press('-'); await calm(); const k3 = await eye(); await page.keyboard.press('0'); await calm(); const k4 = await eye();
    ok(`${name}: keys + arrows - 0`, k1.moved && k1.zoom > back.zoom && k2.edges[0] > k1.edges[0] && k3.zoom < k2.zoom && !k4.moved, [k1.zoom, k2.edges[0] - k1.edges[0], k3.zoom]);
    const empty = await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(), s = window.__cndScene.view; for (let y = 0.35; y < 0.8; y += 0.05) for (let x = 0.2; x < 0.75; x += 0.05) if (!s.pick(c.width * x, c.height * y).length && document.elementFromPoint(c.x + c.width * x, c.y + c.height * y)?.tagName === 'CANVAS') return [c.x + c.width * x, c.y + c.height * y]; return [c.x + c.width / 2, c.y + c.height / 2]; });
    const twice = async () => { await press(...empty); await page.waitForTimeout(60); await press(...empty); await calm(); };
    await twice(); const d1 = await eye(); await twice(); const d2 = await eye();
    ok(`${name}: two quick touches come closer, and go back`, d1.moved && d1.zoom > 1.5 && !d2.moved, [d1.zoom, d2.moved]);
    ok(`${name}: the page does not move`, await page.evaluate(() => scrollY === 0 && (visualViewport?.scale ?? 1) === 1 && getComputedStyle(document.querySelector('.cnd-canvas canvas')).touchAction === 'none' && getComputedStyle(document.querySelector('.cnd-scroll')).touchAction !== 'none'));

    /* ---------- the machine opens and closes under it ---------- */
    await page.evaluate((k) => window.__cndScene.view.hands.zoomAt(k), touch ? 1.2 : 1.8); await calm(); // away from both limits, which depend on the height
    const size = () => page.evaluate(() => { const c = window.__cndScene.view.camera, r = document.querySelector('.cnd-canvas canvas').clientHeight; return { metre: r * c.projectionMatrix.elements[5], h: r }; }), r0 = await size();
    for (const grow of [90, -40]) {
      await page.evaluate((g) => { const e = document.querySelector('.cnd-console'), h = e.offsetHeight + g; e.style.minHeight = '0'; e.style.maxHeight = 'none'; e.style.height = `${h}px`; }, grow); await page.waitForTimeout(400); await calm();
      const r = await size(); if (!r.h) console.log("   ", await page.evaluate(() => [".cnd-play", ".cnd-stage", ".cnd-canvas", ".cnd-console"].map((q) => { const e = document.querySelector(q); return q + " " + e?.offsetHeight + " " + e?.getAttribute("style"); }).join(" | ")));
      ok(`${name}: a view already moved keeps its size when the machine changes its height (${r0.h} -> ${r.h} px)`, r.h !== r0.h && near(r.metre / r0.metre, 1, 0.12), r.metre / r0.metre);
    }
    await page.evaluate(() => { const e = document.querySelector('.cnd-console'); e.style.minHeight = e.style.maxHeight = e.style.height = ''; window.__cndScene.view.hands.release(); }); await calm();

    /* ---------- choosing people with the view moved ---------- */
    await go((v, s) => v.cross && s.raftSide === 0); await calm();
    if (!touch) { // who crosses: nobody loses the last line (who rows, how much they weigh) on a low screen
      for (const [x, y] of [[1280, 720], [1024, 600], [w, h]]) for (const large of [false, true]) {
        await page.setViewportSize({ width: x, height: y }); await page.evaluate((l) => document.querySelector('.cnd').classList.toggle('large', l), large); await page.waitForTimeout(350);
        const cut = await page.evaluate(() => { const b = document.querySelector('.cnd-scroll'), low = b.getBoundingClientRect().bottom; b.scrollTop = 0; return Math.round(Math.max(b.scrollHeight - b.clientHeight, ...[...document.querySelectorAll('.cnd-token, .cnd-deck, .cnd-cross .cnd-btn')].map((e) => e.getBoundingClientRect().bottom - low))); });
        ok(`${name}: who crosses, whole at ${x}x${y}${large ? ', large text' : ''}`, cut <= 1, cut);
      }
      await page.evaluate(() => document.querySelector('.cnd').classList.remove('large')); await calm();
    }
    await page.evaluate(() => window.__cndScene.view.hands.zoomAt(1.25)); await calm(); await page.waitForTimeout(300);
    if (map === 'lift') {
      await page.evaluate(() => window.__cndScene.view.hands.zoomAt(0.01)); await calm();
      for (const i of [0, 9, -9]) { await page.evaluate((d) => { const v = window.__cndScene.view.hands; v.drag(d * 900, 0); v.fling(); }, i); await calm(); ok(`${name}: with the short scene too, not wider than the hotel (${i})`, (await past()) === 0, await past()); }
      await page.evaluate(() => { const v = window.__cndScene.view.hands; v.release(); }); await calm(); await page.evaluate(() => window.__cndScene.view.hands.zoomAt(1.25)); await calm();
    }
    const people = await page.evaluate(() => { const c = document.querySelector('.cnd-canvas canvas').getBoundingClientRect(), v = window.__cndScene.view, all = window.__cndScene.people(); return Object.entries(Array.isArray(all) ? Object.fromEntries(all.map((p) => [p.id, { x: p.at[0], y: p.at[1], z: p.at[2] }])) : all).map(([id, p]) => { const q = v.project(v.camera.position.clone().set(p.x, p.y + 1.1, p.z)); return { id, x: q.x + c.x, y: q.y + c.y, on: q.visible }; }).filter((p) => p.on && document.elementFromPoint(p.x, p.y)?.tagName === 'CANVAS'); });
    const medals = await heads(), full = () => page.evaluate(() => document.querySelectorAll('.cnd-seat.full').length);
    // (the labels make room for each other, up to a width and a half)
    ok(`${name}: everybody in sight keeps the medallion over the head`, medals.length > 0 && medals.every((m) => { const p = people.find((q) => q.id === m.id); return !p || (Math.abs(p.x - m.x) < m.w * 1.5 + 12 && Math.abs(p.y - m.y) < 190); }), { medals: medals.length, people: people.length });
    const someone = people.find((p) => /^Y|^X/.test(p.id)) ?? people[0];
    if (someone) {
      const n = await full(); await drag(someone.x, someone.y, someone.x + 24, someone.y + 16); await page.waitForTimeout(200);
      ok(`${name}: a drag over somebody chooses nobody`, (await full()) === n);
      await drag(someone.x + 24, someone.y + 16, someone.x, someone.y); await calm();
      await press(someone.x, someone.y); await page.waitForTimeout(300);
      ok(`${name}: a touch does, with the view moved`, (await full()) === n + 1, someone.id);
      ok(`${name}: and the view stays while they choose`, (await eye()).moved);
      for (let i = 0; i < 3; i++) await tap(page, '.cnd-seat.full');
    } else ok(`${name}: somebody in sight`, false);

    /* ---------- the camera of the game comes back ---------- */
    let seen = null;
    await go(async (v) => { if (v.sailing && !seen) { seen = { moved: (await eye()).moved }; return true; } return false; });
    ok(`${name}: on the crossing the camera of the game is back`, seen && !seen.moved);
    await drag(mid[0], mid[1], mid[0] + 60, mid[1]); await page.waitForTimeout(700);
    ok(`${name}: unless they take it on the way`, (await eye()).moved && (await phase()) === 'k-sail');
    // a drag that ends on the "Tap to skip" button is a drag too
    const sk = await page.evaluate(() => { const r = document.querySelector('[data-testid="skip-trip"]')?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; });
    if (sk) { await drag(sk[0], sk[1] - 50, ...sk); await page.waitForTimeout(250); }
    ok(`${name}: and no drag skips the trip`, sk && (await phase()) === 'k-sail');
    await press(...mid); await page.waitForTimeout(600);
    ok(`${name}: and a touch skips the trip`, (await phase()) !== 'k-sail');
    // to the end, looking somewhere else all the time; then the next level and, from there, another try
    let fresh = null;
    for (const [button, what] of [['next', 'the next level'], ['again', 'another try']]) {
      const play = button === 'next' ? go : fresh;
      await play(async (v) => { if (v.phase && v.phase !== 'sail') await page.evaluate(() => { const q = window.__cndScene?.view.hands; if (q && !q.moved) q.zoomAt(2); }); return false; });
      ok(`${name}: the celebration is seen with the camera of the game`, !(await eye()).moved);
      await page.evaluate(() => window.__cndScene.view.hands.zoomAt(3));
      await tap(page, `[data-testid="${button}"]`);
      fresh = player(page, { map, level: button === 'next' ? 'medium' : 'medium' });
      await page.waitForFunction(() => !document.querySelector('.cnd-victory') && !!document.querySelector('.cnd-console.k-plan') && !document.querySelector('.cnd-curtain.closed'), null, { timeout: 20000 }); await calm(); await page.waitForTimeout(900);
      const e = await eye();
      ok(`${name}: ${what} starts with the camera of the game, where things happen`, !e.moved && !['far', 'top'].includes(e.focus), e.focus);
      await page.evaluate(() => window.__cndScene.view.hands.zoomAt(2)); await calm();
      ok(`${name}: ${what}: and the view can be moved again`, (await eye()).moved);
    }
    ok(`${name}: clean console`, !bad.length, bad.slice(0, 3).join(' | '));
  } catch (e) { console.log('   on screen:', await page.evaluate(() => [location.pathname, ['.cnd-curtain.closed', '.cnd-loading', '.cnd-console', '.cnd-menu', '.cnd-victory', '.cnd-stage.flat'].filter((q) => document.querySelector(q)).join(), document.body.innerText.slice(0, 60), [...document.querySelectorAll('[data-testid="view-in"], canvas')].map((q) => { const r = q.getBoundingClientRect(); return [q.tagName, q.className, r.x, r.y, r.width, r.height].join(' '); }).join('; ')].join(' | ')).catch(String)); ok(`${name}: to the end`, false, String(e.stack).slice(0, 1600)); }
  await ctx.close();
}
await browser.close();
console.log(`${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
