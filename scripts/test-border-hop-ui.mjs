#!/usr/bin/env node
/** Prueba en navegador de Border Hop, modo libre: continente primero. Uso: BASE=http://localhost:5173 [SHOTS=/ruta] node scripts/test-border-hop-ui.mjs */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5173';
const SHOTS = process.env.SHOTS ?? '';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

for (const [name, vp] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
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
await browser.close();
console.log(`border-hop-ui: ${pass} ok, ${fail} fail`);
if (fail) process.exit(1);
