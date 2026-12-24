#!/usr/bin/env node
/** Prueba en navegador de Border Hop: modo libre (continente primero), modo "Travel rules" (ex Earth Modals) y nombre del país al pasar el cursor. Uso: BASE=http://localhost:5173 [SHOTS=/ruta] [MODALS_SHOTS=/ruta] node scripts/test-border-hop-ui.mjs */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const SHOTS = process.env.SHOTS ?? '';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
// para correr solo una parte: ONLY=free|travel|cards y VP=desktop|mobile
const pick = (part, list) => (process.env.ONLY && process.env.ONLY !== part ? [] : list.filter(([n]) => !process.env.VP || n === process.env.VP));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [name, vp] of pick('free', [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]])) {
  const ctx = await browser.newContext({ viewport: vp, ...(name === 'mobile' ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { localStorage.setItem('borderhop:level', '"free"'); localStorage.setItem('borderhop:free', '{"start":null,"end":null}'); localStorage.setItem('ecyr:gameLang', 'en'); });
  await page.goto(`${BASE}/border-hop`);
  await page.waitForSelector('[data-testid=bh-free]', { timeout: 30000 });
  await page.waitForTimeout(2500); // intro / splash
  const free = page.locator('[data-testid=bh-free]');
  const shot = async (n) => { if (SHOTS) { await free.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/${name}-${n}.png`, fullPage: name === 'mobile' }); } };
  const msg = `[${name}]`;

  // paso 1: sin continente, no hay país ni se puede jugar
  ok(await page.locator('#bx-from').isDisabled() && await page.locator('#bx-to').isDisabled(), `${msg} country inputs disabled before a continent`);
  ok(await page.locator('[data-testid=bh-start]').isDisabled(), `${msg} cannot start without a route`);
  ok(await page.locator('[data-testid^=bh-pgroup-]').count() === 6, `${msg} presets grouped by the 6 continents`);
  ok(await page.locator('[data-testid=bh-preset][data-size=xlong]').count() >= 15, `${msg} 15+ very long presets visible`);
  await shot('1-continent-step');

  // paso 2: continente de salida -> solo países de ese continente
  await page.click('[data-testid=bh-cont-start-SA]');
  ok(await page.locator('#bx-from').isEnabled(), `${msg} from input enabled after continent`);
  const opts = await page.locator('#bx-from-list option').evaluateAll((o) => o.map((x) => x.value));
  ok(opts.includes('Peru') && !opts.includes('Spain') && opts.length >= 10, `${msg} datalist only South America (${opts.length})`);
  ok(await page.locator('[data-testid^=bh-pgroup-]').count() === 1 && await page.locator('[data-testid=bh-pgroup-SA]').count() === 1, `${msg} presets filtered by start continent`);
  await page.fill('#bx-from', 'Spain'); await page.locator('#bx-from').blur();
  ok(await page.locator('#bx-from').getAttribute('class').then((c) => c.includes('bad')), `${msg} a country from another continent is rejected`);
  await page.fill('#bx-from', 'Peru'); await page.locator('#bx-from').blur();
  await page.click('[data-testid=bh-cont-end-AS]');
  await page.fill('#bx-to', 'Japan'); await page.locator('#bx-to').blur();
  await page.waitForTimeout(200);
  ok(await page.locator('[data-testid=bh-free-msg]').innerText().then((t) => /Best route: \d+/.test(t)), `${msg} route accepted`);
  ok(await page.locator('[data-testid=bh-start]').isEnabled(), `${msg} can start once both are picked`);
  await shot('2-filtered-countries');

  // cambiar de lado intercambia continentes
  await page.click('[data-testid=bh-swap]');
  ok(await page.locator('[data-testid=bh-cont-start-AS]').getAttribute('aria-pressed') === 'true' && await page.locator('[data-testid=bh-cont-end-SA]').getAttribute('aria-pressed') === 'true', `${msg} swap swaps continents`);
  ok(await page.inputValue('#bx-from') === 'Japan' && await page.inputValue('#bx-to') === 'Peru', `${msg} swap swaps countries`);

  // cambiar de continente borra el país que ya no pertenece
  await page.click('[data-testid=bh-cont-start-EU]');
  ok(await page.inputValue('#bx-from') === '', `${msg} changing continent clears the country`);
  ok(await page.locator('[data-testid=bh-start]').isDisabled(), `${msg} cannot start with a missing country`);

  // ruta lista y ruta al azar fijan los dos continentes
  await page.click('[data-testid=bh-cont-start-NA]');
  await page.locator('[data-testid=bh-preset][data-size=xlong]').first().click();
  const pressed = async (s) => page.locator(`[data-testid^=bh-cont-${s}-][aria-pressed=true]`).count();
  ok(await pressed('start') === 1 && await pressed('end') === 1, `${msg} ready route sets both continents`);
  ok(await page.inputValue('#bx-from') !== '' && await page.inputValue('#bx-to') !== '', `${msg} ready route fills both countries`);
  for (let i = 0; i < 5; i++) {
    await page.click('[data-testid=bh-random]');
    ok(await pressed('start') === 1 && await pressed('end') === 1 && await page.locator('[data-testid=bh-start]').isEnabled(), `${msg} random route sets continents (${i})`);
  }
  await page.click('[data-testid=bh-swap]'); await page.click('[data-testid=bh-swap]');
  await page.locator('[data-testid=bh-cont-start-AF]').click();
  await page.locator('[data-testid=bh-preset][data-size=xlong]').first().scrollIntoViewIfNeeded();
  await shot('3-ready-routes');
  ok(errors.length === 0, `${msg} no console errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}

// ============================================================ Travel rules mode + country name on hover
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { MODAL_COUNTRIES } = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/modals.ts'));
const { COUNTRIES } = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/countries.ts'));
const codeOf = (n) => COUNTRIES.find((c) => c.name === n)?.code;
const MODAL_CODES = new Set(MODAL_COUNTRIES.map((c) => c.code));
const OUTSIDERS = ['Russia', 'Egypt', 'Iran', 'South Africa', 'Argentina', 'Nigeria', 'Kenya', 'Peru', 'Chile', 'Kazakhstan', 'Algeria', 'Ukraine', 'Pakistan', 'Sweden', 'Norway', 'Bolivia', 'Venezuela', 'Mongolia', 'Ethiopia', 'Sudan'].map(codeOf).filter(Boolean);
const OUT_DIR = process.env.MODALS_SHOTS ?? '';
if (OUT_DIR) fs.mkdirSync(OUT_DIR, { recursive: true });

/** Un punto visible del planeta donde cae uno de estos países (cara frontal, dentro del lienzo, sin nada encima). */
async function visibleSpot(page, codes) {
  return page.evaluate((cs) => {
    const host = document.querySelector('[data-testid=bh-globe]');
    const r = host.getBoundingClientRect();
    for (const c of cs) {
      const p = host.__locate?.(c);
      if (!p || !p.front || p.x < r.left + 30 || p.x > r.right - 30 || p.y < r.top + 90 || p.y > r.bottom - 90) continue;
      const el = document.elementFromPoint(p.x, p.y);
      if (el && el.closest('.host') && !el.closest('.bx-pin, .bx-compass, .bx-hover')) return { code: c, x: p.x, y: p.y };
    }
    return null;
  }, codes);
}
async function waitGlobe(page, mode = '3d') {
  await page.waitForSelector(`[data-testid=bh-globe][data-mode="${mode}"]`, { timeout: 45000 });
  await page.waitForTimeout(mode === '3d' ? 3500 : 800); // hi-res map + focus animation
}

for (const [name, vp] of pick('travel', [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]])) {
  const touch = name === 'mobile';
  const msg = `[travel ${name}]`;
  const newCtx = async (flat = false) => {
    const ctx = await browser.newContext({ viewport: vp, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    if (flat) await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; });
    const cdp = touch ? await ctx.newCDPSession(page) : null;
    const press = async (x, y, ms) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(ms); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    return { ctx, page, errors, press };
  };
  const shot = async (page, n) => { if (OUT_DIR) { await page.waitForTimeout(400); await page.screenshot({ path: `${OUT_DIR}/${name}-${n}.png` }); } };

  // --- the old link /play/earth-modals goes to Border Hop, travel mode
  {
    const { ctx, page, errors, press } = await newCtx();
    await page.goto(`${BASE}/play/earth-modals`);
    await page.waitForSelector('[data-testid=bh-play][data-mode=travel]', { timeout: 45000 });
    ok(new URL(page.url()).pathname === '/border-hop', `${msg} /play/earth-modals redirects to /border-hop (${page.url()})`);
    await waitGlobe(page);

    ok(await page.locator('[data-testid=bh-travel-progress]').getAttribute('aria-valuenow') === '0', `${msg} starts at 0 visited`);
    ok(await page.locator('[data-testid=bh-travel-progress]').getAttribute('aria-valuemax') === '32', `${msg} 32 countries`);
    await shot(page, '1-travel-lit-countries');

    // revealed country: name on hover (mouse) or on a long press (touch); hidden country: nothing
    const rev = await visibleSpot(page, [...MODAL_CODES]);
    const hid = await visibleSpot(page, OUTSIDERS);
    ok(!!rev, `${msg} a revealed country is on the visible side`);
    if (rev) {
      const nm = MODAL_COUNTRIES.find((c) => c.code === rev.code).name;
      if (touch) await press(rev.x, rev.y, 700); else { await page.mouse.move(rev.x - 6, rev.y - 6); await page.mouse.move(rev.x, rev.y); }
      await page.waitForSelector('[data-testid=bh-hover]', { timeout: 4000 }).catch(() => {});
      ok(await page.locator('[data-testid=bh-hover]').count() === 1 && (await page.locator('[data-testid=bh-hover]').innerText()).includes(nm), `${msg} tooltip names the revealed country (${nm})`);
      ok(await page.locator('[data-testid=bh-travel-card]').count() === 0, `${msg} the long press / hover does not open the card`);
      await shot(page, '3-travel-tooltip');
    }
    if (hid) {
      if (touch) { await page.waitForTimeout(3200); await press(hid.x, hid.y, 700); } else { await page.mouse.move(hid.x - 6, hid.y - 6); await page.mouse.move(hid.x, hid.y); }
      await page.waitForTimeout(500);
      ok(await page.locator('[data-testid=bh-hover]').count() === 0, `${msg} a hidden country shows NO name (${hid.code})`);
    } else console.log(`  note ${msg}: no hidden country in view to test`);

    // a click / tap opens the card
    if (rev) {
      if (touch) { await page.waitForTimeout(3200); await press(rev.x, rev.y, 60); } else await page.mouse.click(rev.x, rev.y);
      await page.waitForSelector('[data-testid=bh-travel-card]', { timeout: 4000 }).catch(() => {});
      const card = page.locator('[data-testid=bh-travel-card]');
      ok(await card.count() === 1 && await card.getAttribute('data-code') === rev.code, `${msg} tapping the country opens its card`);
      await page.waitForTimeout(900);
      await shot(page, '2-travel-card');
      await page.click('[data-testid=bh-travel-opt-can]');
      ok(await page.locator('[data-testid=bh-travel-feedback]').isVisible(), `${msg} the mini-challenge gives feedback`);
      await page.click('[data-testid=bh-travel-close]');
      ok(await page.locator('[data-testid=bh-travel-progress]').getAttribute('aria-valuenow') === '1', `${msg} progress counts the visited country`);
      ok(JSON.parse(await page.evaluate(() => localStorage.getItem('borderhop:travel-seen'))).includes(rev.code), `${msg} progress is saved`);
    }
    ok(errors.length === 0, `${msg} no console errors: ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // --- from the menu: every country, and its card has 3 x 5 texts, EN and ES, the same as the data
  {
    const { ctx, page, errors } = await newCtx();
    await page.goto(`${BASE}/border-hop`);
    await page.waitForSelector('[data-testid=bh-mode-travel]', { timeout: 30000 });
    await page.waitForTimeout(2200);
    await page.click('[data-testid=bh-mode-travel]');
    await page.waitForSelector('[data-testid=bh-start]:not([disabled])', { timeout: 30000 });
    await page.click('[data-testid=bh-start]');
    await page.waitForSelector('[data-testid=bh-play][data-mode=travel]');
    if (touch) await page.click('[data-testid=bh-more]');
    ok(await page.locator('[data-testid=bh-travel-chip]').count() === 32, `${msg} 32 chips in the country list`);
    let texts = 0;
    for (const c of MODAL_COUNTRIES) {
      const chip = page.locator(`[data-testid=bh-travel-chip][data-code="${c.code}"]`);
      await chip.scrollIntoViewIfNeeded();
      await chip.click();
      await page.waitForSelector('[data-testid=bh-travel-card]');
      ok((await page.locator('[data-testid=bh-travel-name]').innerText()) === c.name, `${msg} card title is ${c.name}`);
      for (const m of ['can', 'should', 'must']) {
        await page.click(`[data-testid=bh-travel-tab-${m}]`);
        const en = await page.locator('[data-testid=bh-travel-rules] .en').allInnerTexts();
        const es = await page.locator('[data-testid=bh-travel-rules] .es').allInnerTexts();
        texts += en.length + es.length;
        ok(JSON.stringify(en) === JSON.stringify(c.rules[m].en) && JSON.stringify(es) === JSON.stringify(c.rules[m].es), `${msg} ${c.name} ${m}: 5 EN + 5 ES texts on the card`);
      }
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-testid=bh-travel-card]', { state: 'detached' });
    }
    ok(texts === 960, `${msg} 960 texts shown across the 32 cards (${texts})`);
    ok(await page.locator('[data-testid=bh-travel-progress]').getAttribute('aria-valuenow') === '32', `${msg} progress reaches 32/32`);
    // progress and the mode survive a reload of the page
    await page.goto(`${BASE}/border-hop`);
    await page.waitForSelector('[data-testid=bh-mode-travel][aria-pressed=true]', { timeout: 30000 });
    ok(JSON.parse(await page.evaluate(() => localStorage.getItem('borderhop:travel-seen'))).length === 32, `${msg} progress survives a reload`);
    ok(errors.length === 0, `${msg} no console errors (cards): ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // --- flat map (no WebGL): same hover and tap
  {
    const { ctx, page, errors, press } = await newCtx(true);
    await page.goto(`${BASE}/play/earth-modals`);
    await page.waitForSelector('[data-testid=bh-play][data-mode=travel]', { timeout: 45000 });
    await waitGlobe(page, '2d');
    const rev = await visibleSpot(page, [codeOf('France'), codeOf('Japan'), codeOf('Spain')]);
    const hid = await visibleSpot(page, OUTSIDERS);
    ok(!!rev && !!hid, `${msg} flat map: found points to test`);
    if (rev && hid) {
      if (touch) await press(rev.x, rev.y, 700); else { await page.mouse.move(rev.x - 4, rev.y - 4); await page.mouse.move(rev.x, rev.y); }
      await page.waitForTimeout(500);
      ok(await page.locator('[data-testid=bh-hover]').count() === 1, `${msg} flat map: revealed country shows its name`);
      await shot(page, '4-travel-flat-tooltip');
      if (touch) { await page.waitForTimeout(3200); await press(hid.x, hid.y, 700); } else { await page.mouse.move(hid.x - 4, hid.y - 4); await page.mouse.move(hid.x, hid.y); }
      await page.waitForTimeout(500);
      ok(await page.locator('[data-testid=bh-hover]').count() === 0, `${msg} flat map: hidden country shows nothing`);
      if (touch) await press(rev.x, rev.y, 60); else await page.mouse.click(rev.x, rev.y);
      await page.waitForSelector('[data-testid=bh-travel-card]', { timeout: 4000 }).catch(() => {});
      ok(await page.locator('[data-testid=bh-travel-card]').count() === 1, `${msg} flat map: tapping opens the card`);
    }
    const real = errors.filter((e) => !/WebGL/i.test(e)); // the forced WebGL failure is logged by three.js on purpose
    ok(real.length === 0, `${msg} no console errors (flat): ${real.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // --- normal route: only start, end and the countries already said show their name
  {
    const { ctx, page, errors, press } = await newCtx();
    const route = { start: codeOf('Argentina'), end: codeOf('Venezuela') };
    await page.addInitScript((r) => { localStorage.setItem('borderhop:level', '"free"'); localStorage.setItem('borderhop:free', JSON.stringify(r)); localStorage.setItem('borderhop:mode', '"route"'); }, route);
    await page.goto(`${BASE}/border-hop`);
    await page.waitForSelector('[data-testid=bh-start]:not([disabled])', { timeout: 30000 });
    await page.waitForTimeout(2200);
    await page.click('[data-testid=bh-start]');
    await page.waitForSelector('[data-testid=bh-play]:not([data-mode=travel])');
    await waitGlobe(page);
    const s = await visibleSpot(page, [route.start]);
    const hidden = await visibleSpot(page, [codeOf('Brazil'), codeOf('Bolivia'), codeOf('Colombia'), codeOf('Paraguay'), codeOf('Peru')].filter(Boolean));
    ok(!!s && !!hidden, `${msg} route: start and a hidden neighbour are visible`);
    if (s && hidden) {
      const go = async (p) => { if (touch) await press(p.x, p.y, 700); else { await page.mouse.move(p.x - 5, p.y - 5); await page.mouse.move(p.x, p.y); } await page.waitForTimeout(500); };
      await go(s);
      ok(await page.locator('[data-testid=bh-hover]').count() === 1 && (await page.locator('[data-testid=bh-hover]').innerText()).includes('Argentina'), `${msg} route: the start country shows its name`);
      await shot(page, '5-route-tooltip');
      if (touch) await page.waitForTimeout(3200);
      await go(hidden);
      ok(await page.locator('[data-testid=bh-hover]').count() === 0, `${msg} route: a country not said yet shows NO name (${hidden.code})`);
      // once said, it is revealed
      console.log('  said', hidden.code);
      await page.fill('[data-testid=bh-input]', COUNTRIES.find((c) => c.code === hidden.code).name);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(2600);
      const again = await visibleSpot(page, [hidden.code]);
      console.log('  again', JSON.stringify(again)); if (again) await page.screenshot({ path: '/tmp/claude-0/s/308035390494/scratchpad/dbg-' + name + '.png' });
      if (again) { if (touch) await page.waitForTimeout(3200); await go(touch ? { ...again, x: again.x - 45, y: again.y - 25 } : again); /* on a phone the bubble of the new country sits over its marker: press inside the country instead */ ok(await page.locator('[data-testid=bh-hover]').count() === 1, `${msg} route: after saying it, the country shows its name`); }
      else console.log(`  note ${msg}: said country moved out of view`);
    }
    ok(errors.length === 0, `${msg} no console errors (route): ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
}

// ============================================================ country cards: flag, consultation and tutorial
for (const [name, vp] of pick('cards', [['desktop', { width: 1366, height: 768 }], ['mobile', { width: 390, height: 844 }]])) {
  const touch = name === 'mobile', msg = `[cards ${name}]`;
  const ctx = await browser.newContext({ viewport: vp, ...(touch ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [], flags = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/api\/tts/.test(m.text() + (m.location().url ?? ''))) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('request', (r) => { if (r.url().includes('/borderhop/flags/')) flags.push(r.url().split('/').pop()); });
  const cdp = touch ? await ctx.newCDPSession(page) : null;
  const tap = async (p) => {
    if (!touch) return page.mouse.click(p.x, p.y);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
    await page.waitForTimeout(60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const route = { start: codeOf('Colombia'), end: codeOf('Spain') };
  await page.addInitScript((r) => { localStorage.setItem('borderhop:level', '"free"'); localStorage.setItem('borderhop:free', JSON.stringify(r)); localStorage.setItem('borderhop:mode', '"route"'); localStorage.setItem('ecyr:gameLang', 'en'); }, route);
  await page.goto(`${BASE}/border-hop`);
  await page.waitForSelector('[data-testid=bh-start]:not([disabled])', { timeout: 30000 });
  await page.waitForTimeout(2200);
  await page.click('[data-testid=bh-start]');
  await waitGlobe(page);
  const state = () => page.evaluate(() => [document.querySelector('[data-testid=bh-left]').textContent, document.querySelectorAll('[data-testid=bh-guess]').length, document.querySelector('[data-testid=bh-input]')?.disabled]);
  const open = () => page.locator('[data-testid=bh-consult]');
  ok(flags.length === 0 && await page.locator('[data-testid=bh-flag]').count() === 0, `${msg} no flag before a card is opened`);
  ok(await page.locator('[data-testid=bh-tap-hint]').count() === 0, `${msg} no tap hint before the first country`);

  // the turn card: flag, data and only discovered neighbours
  await page.fill('[data-testid=bh-input]', 'Brazil'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid=bh-bubble-open]', { timeout: 20000 });
  ok(flags.length === 0, `${msg} no flag while the country waits in its bubble`);
  await page.locator('[data-testid=bh-bubble-open]').click({ force: true });
  const card = page.locator('[data-testid=bh-card]');
  await card.locator('[data-testid=bh-data]').waitFor();
  await page.waitForTimeout(900);
  ok(await card.locator('[data-testid=bh-flag] img').evaluate((i) => i.complete && i.naturalWidth > 0 && i.src.endsWith('/flags/br.svg')), `${msg} the card shows the flag of Brazil`);
  const data = await card.locator('[data-testid=bh-data]').innerText();
  ok(/Brasília/.test(data) && /Portuguese/.test(data) && /Real/.test(data), `${msg} capital, language and money`);
  const chips = await card.locator('[data-testid=bh-neighbours] .chip').allInnerTexts();
  ok(chips.join() === 'Colombia,+9 more', `${msg} only discovered neighbours are named (${chips})`);
  ok(await card.locator('[data-testid=bh-challenge]').count() === 1 && await card.locator('[data-testid=bh-sentence]').innerText().then((t) => t.includes('People from Brazil are Brazilian.')), `${msg} challenge and model sentence`);
  if (!touch) ok(await card.evaluate((o) => o.scrollHeight <= o.clientHeight + 1), `${msg} the card fits without scrolling`);
  await page.click('[data-testid=bh-next]');
  await page.waitForTimeout(600);

  // consultation from the planet
  const before = await state();
  ok(await page.locator('[data-testid=bh-tap-hint]').count() === 1, `${msg} hint: tap a country`);
  const spot = await visibleSpot(page, [route.start, codeOf('Brazil')]);
  const hidden = await visibleSpot(page, ['Venezuela', 'Algeria', 'Bolivia', 'Peru', 'Argentina', 'Mauritania'].map(codeOf));
  ok(!!spot && !!hidden, `${msg} a discovered and a hidden country are in view`);
  if (hidden) {
    await tap(hidden);
    await page.waitForTimeout(400);
    ok(await open().count() === 0 && await page.locator('[data-testid=bh-unknown]').innerText().then((t) => t.trim() === 'Not discovered yet', () => false), `${msg} a hidden country says only "Not discovered yet"`);
    await page.waitForTimeout(2000);
  }
  if (spot) {
    // dragging to turn the planet must not open anything
    if (touch) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: spot.x, y: spot.y }] });
      for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: spot.x + i * 9, y: spot.y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await page.mouse.move(spot.x, spot.y); await page.mouse.down(); await page.mouse.move(spot.x + 60, spot.y, { steps: 6 }); await page.mouse.up(); }
    await page.waitForTimeout(500);
    ok(await open().count() === 0, `${msg} dragging does not open a card`);
    await page.click('[data-testid=bh-compass]');
    await page.waitForTimeout(3000);
    const again = await visibleSpot(page, [route.start, codeOf('Brazil')]);
    if (again) await tap(again);
    await open().waitFor({ timeout: 5000 }).catch(() => {});
    ok(await open().count() === 1 && await open().locator('[data-testid=bh-challenge]').count() === 0, `${msg} tapping a discovered country opens its card, without challenge`);
    await page.waitForTimeout(600);
    const first = await open().getAttribute('data-code');
    await page.click('[data-testid=bh-nextc]');
    ok(await open().getAttribute('data-code') !== first, `${msg} next goes to another discovered country`);
    await page.click('[data-testid=bh-prev]');
    ok(await open().getAttribute('data-code') === first, `${msg} previous comes back`);
    ok(await open().locator('[data-testid=bh-fact]').count() === 3, `${msg} the three fun facts`);
    await page.keyboard.press('Escape');
    ok(await open().count() === 0, `${msg} Escape closes`);
    if (!touch) ok(await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'bh-input'), `${msg} focus goes back`);
    ok(JSON.stringify(await state()) === JSON.stringify(before), `${msg} consulting does not move the turn (${await state()})`);
  }
  if (touch) await page.click('[data-testid=bh-more]');
  await page.click('[data-testid=bh-guess]');
  ok(await open().count() === 1, `${msg} the list of countries said opens the card too`);
  await page.click('[data-testid=bh-consult-close]');
  if (touch) await page.click('[data-testid=bh-more]');

  // game over: all neighbours, and the chain opens cards
  await page.click('[data-testid=bh-giveup]');
  await page.waitForSelector('[data-testid=bh-end]');
  await page.locator('[data-testid=bh-chain]').filter({ hasText: 'Brazil' }).first().click();
  await open().locator('[data-testid=bh-neighbours]').waitFor();
  ok(await open().locator('[data-testid=bh-more-neighbours]').count() === 0, `${msg} after the game every neighbour is named`);
  await page.click('[data-testid=bh-consult-close]');
  ok(await page.locator('[data-testid=bh-end]').count() === 1, `${msg} closing returns to the results`);

  // tutorial button, in the game
  await page.locator('[data-testid=bh-end] button', { hasText: 'Look at the planet' }).click();
  await page.click('[data-testid=bh-tutorial]');
  await page.waitForSelector('[data-testid=tutorial]', { timeout: 10000 });
  await page.click('[data-testid=tutorial-close]');
  ok(await page.locator('[data-testid=tutorial]').count() === 0, `${msg} the tutorial opens and closes`);
  ok(errors.length === 0, `${msg} no console errors: ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}

// the standalone cover is gone from the library
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/games`);
  await page.waitForSelector('text=Border Hop', { timeout: 30000 });
  ok(await page.getByText('Earth Modals').count() === 0, 'no "Earth Modals" cover in /games');
  await ctx.close();
}
await browser.close();
console.log(`border-hop-ui: ${pass} ok, ${fail} fail`);
if (fail) process.exit(1);
