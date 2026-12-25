#!/usr/bin/env node
/**
 * You Draw — partida real en navegador (Playwright + Chromium preinstalado, SwiftShader).
 *   node scripts/test-youdraw.mjs                      (arranca Vite en 5404 y un relay propio en 8794)
 *   YD_URL=http://localhost:5404 node scripts/test-youdraw.mjs   (usa un servidor ya arrancado)
 *   YD_SHOTS=/ruta node scripts/test-youdraw.mjs       (guarda capturas de los momentos clave)
 *
 *  1. Proyector 1920×1080 + 3 teléfonos 390×844, 2 rondas: sala, ruleta, elegir palabra, dibujar, casi
 *     acierto, fallo, acierto, un teléfono que recarga a mitad del dibujo, ronda sin aciertos por tiempo
 *     agotado, podio, jugar otra vez y expulsar.
 *  2. Movimiento reducido: la ruleta da el resultado sin girar y el fondo queda quieto.
 * En todo: 0 errores de consola, nada de scroll horizontal, objetivos de 44 px y el fondo sin repintarse
 * mientras se dibuja.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let { chromium } = require('playwright');
async function launch() {
  try { return await chromium.launch(); } catch (e) {
    if (!/Executable doesn't exist/.test(String(e))) throw e;
    ({ chromium } = require('/opt/node-tools/node_modules/playwright')); // el global de este entorno
    return chromium.launch();
  }
}
const SHOTS = process.env.YD_SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const RELAY = 8794, PORT = 5404;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const busy = (p) => new Promise((res) => { const s = net.connect(p, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
const procs = []; let server = null;
const stop = async () => { for (const p of procs) p.kill(); await server?.close(); };

async function start() {
  if (process.env.YD_URL) return process.env.YD_URL;
  if (!(await busy(RELAY))) {
    procs.push(spawn(process.execPath, [path.join(ROOT, 'scripts/relay-dev.mjs')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(RELAY) } }));
    for (let i = 0; i < 40 && !(await busy(RELAY)); i++) await sleep(150);
  }
  if (!(await busy(PORT))) {
    process.chdir(ROOT); process.env.VITE_RELAY_URL = `ws://localhost:${RELAY}`;
    const { createServer } = await import('vite');
    // caché propia y sin HMR: editar archivos no recarga la partida
    server = await createServer({ root: ROOT, cacheDir: path.join(os.tmpdir(), 'ecyr-vite-doodle'), logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
    await server.listen();
  }
  return `http://localhost:${PORT}`;
}

const errors = [];
async function open(browser, base, who, w, h, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(45_000);
  page.who = who;
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (/Failed to load resource/.test(m.text()) && !(m.location().url || '').includes('localhost')) return; // fuentes de Google sin red
    errors.push(`${who}: ${m.text().slice(0, 300)}`);
  });
  page.on('dialog', (d) => d.accept());
  page.go = async (u) => { await page.goto(base + u, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.dd-root'); await page.waitForFunction(() => !document.querySelector('.intro')); };
  return page;
}
const PHONE = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.png`) }).catch(() => {}); };
/** Scroll horizontal, elementos fuera de la ventana y botones de menos de 44 px. */
async function fits(p, where) {
  const bad = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('html ' + document.documentElement.scrollWidth);
    for (const e of document.querySelectorAll('.dd-page,.yd-body,.yd-res,.yd-rack')) if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.className.slice(0, 30)} ${e.scrollWidth}>${e.clientWidth}`);
    for (const e of document.querySelectorAll('.dd-root button,.dd-root a,.dd-root input:not([type=checkbox])')) {
      const r = e.getBoundingClientRect(), name = (e.getAttribute('aria-label') || e.textContent || e.id).slice(0, 22);
      if (!r.width) continue;
      if (r.left < -1 || r.right > innerWidth + 1) out.push(`fuera: ${name}`);
      if (r.width < 43.5 || r.height + (e.closest('.dd-seg') ? 6 : 0) < 43.5) out.push(`toque: ${name} ${r.width | 0}×${r.height | 0}`); // .dd-seg: 3 px más arriba y abajo con ::after
    }
    return [...new Set(out)];
  });
  ok(!bad.length, `${p.who} ${where}: ${bad.slice(0, 6).join(' | ')}`);
}
async function joinRoom(p, code, name) {
  await p.go(`/youdraw/join/${code}`);
  await p.getByLabel('Your name').fill(name);
  await p.getByRole('button', { name: 'Join!' }).filter({ visible: true }).click();
  await p.waitForFunction(() => window.__ydc?.st?.ph === 'lobby');
}
async function openRoom(h) {
  await h.go('/youdraw/host');
  await h.waitForFunction(() => window.__yd?.relay.status === 'open');
  return h.evaluate(() => window.__yd.code);
}
const phase = (h, ph) => h.waitForFunction((x) => window.__yd.phase === x, ph, { timeout: 30_000 });
const guess = async (p, g) => { const i = p.getByLabel('Your guess'); await i.fill(g); await i.press('Enter'); await sleep(700); };
const inkOf = (p, k) => p.evaluate((w) => window[w].ink.strokes.map((s) => [s.id, s.p.length].join(':')).join(' '), k);

async function game(browser, base) {
  const h = await open(browser, base, 'proyector', 1920, 1080);
  const phones = [];
  for (const n of ['Ana', 'Beto', 'Cata']) { const p = await open(browser, base, n, 390, 844, PHONE); p.n = n; phones.push(p); }
  await h.go('/youdraw');
  await fits(h, 'inicio');
  ok(await h.getByRole('img', { name: 'You Draw' }).isVisible(), 'logo en el inicio');
  await h.getByRole('button', { name: "I'm the teacher" }).click();
  await h.waitForFunction(() => window.__yd?.relay.status === 'open');
  const code = await h.evaluate(() => window.__yd.code);
  ok(await h.getByText('Waiting for students…').isVisible(), 'sala vacía avisa que espera estudiantes');
  ok(await h.getByRole('button', { name: /^Start/ }).isDisabled(), 'no se puede empezar sin estudiantes');
  await joinRoom(phones[0], code, 'Ana');
  await h.getByText('At least 2 students are needed.').waitFor(); ok(true, 'pide 2 estudiantes');
  for (const p of phones.slice(1)) await joinRoom(p, code, p.n);
  await h.waitForFunction(() => window.__yd.list.length === 3);
  await h.getByRole('button', { name: '90 s' }).click();
  await h.getByRole('button', { name: 'A2' }).click();
  ok(await h.evaluate(() => window.__yd.set.time === 90 && window.__yd.set.level === 'A2'), 'los ajustes cambian la partida');
  await h.evaluate(() => window.__yd.configure({ rounds: 2 }));
  await sleep(900); await fits(h, 'sala'); await fits(phones[0], 'sala'); await shot(h, 'sala'); await shot(phones[0], 'sala-telefono');

  await h.getByRole('button', { name: /^Start/ }).click();
  for (let round = 1; round <= 2; round++) {
    await phase(h, 'spin');
    ok(await h.getByTestId('yd-spin').isVisible(), `ronda ${round}: ruleta en el proyector`);
    await phones[0].getByTestId('yd-spin').waitFor(); ok(true, `ronda ${round}: ruleta en el teléfono`);
    // en el mismo instante en que sale el nombre: qué casilla ha quedado bajo la lengüeta
    const win = await (await h.waitForFunction(() => {
      const w = document.querySelector('[data-testid=yd-winner]'), spin = document.querySelector('[data-testid=yd-spin]');
      if (!w) return null;
      const box = spin.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height * 0.2;
      const near = [...spin.querySelectorAll('.yd-slot>div')].map((s) => { const r = s.getBoundingClientRect(); return { d: Math.hypot(r.left + r.width / 2 - x, r.top - y), t: s.textContent }; }).sort((p, q) => p.d - q.d)[0];
      return { shown: w.textContent.trim(), name: window.__yd.players.get(window.__yd.drawer).name, up: near.t };
    })).jsonValue();
    ok(win.shown === win.name && win.up === win.name, `ronda ${round}: la ruleta se detiene en quien dibuja (${JSON.stringify(win)})`);
    await shot(h, `ruleta-${round}`);
    await phase(h, 'choose');
    const dn = win.name, D = phones.find((p) => p.n === dn), G = phones.filter((p) => p !== D);
    await D.locator('.yd-pick').nth(2).waitFor();
    ok((await D.locator('.yd-pick').count()) === 3, `ronda ${round}: 3 palabras`);
    ok(await h.getByText(`${dn} is choosing a word…`).isVisible(), `ronda ${round}: el proyector dice quién elige`);
    await sleep(700); await fits(D, 'elegir'); await fits(G[0], 'esperar'); await shot(D, `elige-${round}`);
    await D.locator('.yd-pick').nth(1).click();
    await D.waitForFunction(() => window.__ydc.st.ph === 'draw' && window.__ydc.word);
    const word = await h.evaluate(() => window.__yd.word);
    ok((await D.locator('header').innerText()).toLowerCase().includes(word.toLowerCase()), `ronda ${round}: el dibujante ve la palabra`);
    const secret = await Promise.all([h, ...G].map((p) => p.evaluate((w) => document.querySelector('.dd-root').innerText.toLowerCase().replace(/\s+/g, ' ').includes(w.toLowerCase()), word)));
    ok(!secret.some(Boolean), `ronda ${round}: nadie más ve la palabra`);
    ok((await h.locator('.yd-word i').count()) === [...word].filter((c) => /[\p{L}\p{N}]/u.test(c)).length, `ronda ${round}: una ficha por letra`);

    const paper = await D.locator('.yd-paper').boundingBox();
    ok(paper.width >= 374, `ronda ${round}: lienzo del dibujante ${paper.width | 0} px (mínimo 374)`);
    const gp = await G[0].locator('.yd-paper').boundingBox();
    ok(gp.width >= 374, `ronda ${round}: lienzo de quien adivina ${gp.width | 0} px (mínimo 374)`);
    await sleep(900);
    // mientras se dibuja no se repinta el fondo ni hay capa de efectos
    const paints = (p) => p.evaluate(() => (window.__ddfx.overlayBusy() ? -1 : window.__ddfx.cosmos.frames));
    const before = await Promise.all([D, G[0], h].map(paints));
    const stroke = async (pts) => { const at = ([x, y]) => [paper.x + paper.width * x, paper.y + paper.height * y]; await D.mouse.move(...at(pts[0])); await D.mouse.down(); for (const q of pts.slice(1)) await D.mouse.move(...at(q), { steps: 5 }); await D.mouse.up(); };
    await stroke([[0.2, 0.3], [0.5, 0.2], [0.8, 0.35], [0.7, 0.7]]);
    await D.getByRole('button', { name: 'Soft brush' }).click();
    await stroke([[0.25, 0.75], [0.6, 0.8]]);
    await D.getByRole('button', { name: 'Undo' }).click();
    await D.getByRole('button', { name: 'Redo' }).click();
    await stroke([[0.3, 0.5], [0.4, 0.55], [0.5, 0.5]]);
    await sleep(900);
    const after = await Promise.all([D, G[0], h].map(paints));
    ok(after.every((v, i) => v === before[i] && v >= 0), `ronda ${round}: el fondo no se repinta al dibujar (${before} → ${after})`);
    const ink = await inkOf(D, '__ydc');
    ok(ink.split(' ').length === 3 && ink === (await inkOf(h, '__yd')) && ink === (await inkOf(G[0], '__ydc')), `ronda ${round}: el mismo dibujo en todas las pantallas (${ink})`);
    await fits(D, 'dibujar'); await fits(G[0], 'adivinar'); await fits(h, 'turno');

    if (round === 1) {
      await guess(G[0], 'zebra crossing'); await h.locator('.yd-line', { hasText: 'zebra crossing' }).waitFor(); ok(true, 'el fallo sale en la lista');
      const near = word.length > 3 ? word.slice(0, -1) + (word.endsWith('q') ? 'z' : 'q') : word + 'q';
      await guess(G[0], near); await G[0].getByTestId('yd-close').waitFor(); ok(true, 'casi acierto: aviso al jugador');
      ok(!(await h.locator('.yd-line', { hasText: near }).count()), 'el casi acierto no se muestra a los demás'); await shot(G[0], 'casi');
      // un teléfono recarga a mitad del dibujo
      await G[1].reload({ waitUntil: 'domcontentloaded' });
      await G[1].waitForFunction(() => window.__ydc?.st?.ph === 'draw' && window.__ydc.ink.strokes.length === 3);
      ok((await inkOf(G[1], '__ydc')) === ink, 'quien recarga recupera el dibujo');
      ok((await h.evaluate(() => window.__yd.list.length)) === 3, 'quien recarga sigue siendo el mismo jugador');
      await G[1].waitForFunction(() => !document.querySelector('.intro'));
      await guess(G[0], word); await G[0].getByTestId('yd-got').waitFor(); await h.getByTestId('yd-hit').waitFor(); ok(true, 'acierto: letrero en el proyector y puntos en el teléfono');
      await shot(h, 'acierto'); await shot(G[0], 'acierto-telefono');
      ok((await h.locator('.yd-lamps .on').count()) === 1, 'una luz encendida por acierto');
      await guess(G[1], word.toUpperCase());
    } else {
      // nadie acierta: se agota el tiempo
      await guess(G[0], 'spaghetti monster');
      await h.evaluate(() => { window.__yd.endsAt = Date.now() + 5600; window.__yd.dirty = true; });
      await sleep(1500); await shot(h, 'ultimos-segundos');
    }
    await phase(h, 'result');
    await h.getByTestId('yd-result').waitFor(); await G[0].getByTestId('yd-result').waitFor();
    await sleep(700); await fits(h, 'resultado'); await fits(G[0], 'resultado'); await shot(h, `resultado-${round}`); await shot(G[0], `resultado-${round}-telefono`);
    ok((await h.getByTestId('yd-result').innerText()).replace(/\s+/g, '').toLowerCase().includes(word.replace(/\s+/g, '').toLowerCase()), `ronda ${round}: el resultado enseña la palabra`);
    ok(await h.getByText(round === 1 ? '2 guessed it' : 'Nobody guessed it').first().isVisible(), `ronda ${round}: dice cuántos acertaron`);
    if (round === 1) await h.getByRole('button', { name: 'Next round' }).click(); // la segunda pasa sola a los 7 s
  }
  await phase(h, 'end');
  await h.waitForFunction(() => document.querySelector('[data-testid=yd-podium]')?.dataset.stage === '3');
  await sleep(3200); await shot(h, 'podio'); await shot(phones[0], 'podio-telefono'); await fits(h, 'podio'); await fits(phones[0], 'podio');
  const top = await h.evaluate(() => [window.__yd.ranking()[0].name, document.querySelector('[data-place="1"]').innerText]);
  ok(top[1].includes(top[0]), `podio: gana ${top[0]}`);
  for (const p of phones) ok(/You finished #\d/.test(await p.getByTestId('yd-podium').innerText()), `${p.n} ve su puesto`);
  await h.getByRole('button', { name: 'Play again' }).click();
  await phase(h, 'lobby'); await phones[0].waitForFunction(() => window.__ydc.st.ph === 'lobby'); ok(true, 'jugar otra vez vuelve a la sala');
  await h.evaluate(() => window.__yd.kick([...window.__yd.players.keys()][0]));
  await phones[0].getByText('The teacher removed you from the room').waitFor(); ok(true, 'el expulsado ve el aviso');
  await phones[1].go('/youdraw/play/QQQQ'); await phones[1].getByText('Finding the room…').waitFor(); await phones[1].getByText(/did not answer/).waitFor(); ok(true, 'sala que no existe: aviso');
  await h.getByRole('button', { name: 'Close' }).click(); await h.waitForURL(/\/youdraw$/); ok(true, 'cerrar la sala');
  for (const p of [h, ...phones]) await p.context().close();
}

async function calm(browser, base) {
  const h = await open(browser, base, 'tranquilo', 1366, 768, { reducedMotion: 'reduce' });
  await h.go('/youdraw');
  ok(await h.evaluate(() => !document.querySelector('.dd-root svg animate')), 'movimiento reducido: sin dibujo en bucle');
  await openRoom(h);
  await h.evaluate(() => { ['Ana', 'Beto', 'Cata'].forEach((name, i) => window.__yd.players.set('q' + i, { peer: 'q' + i, name, av: i * 999, score: 0, online: true, guessed: false, gain: 0, drawn: 0, lastGuess: 0 })); window.__yd.start(); });
  await h.getByTestId('yd-winner').waitFor({ timeout: 2500 }); ok(true, 'movimiento reducido: la ruleta da el resultado sin girar');
  const moving = await h.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).map((a) => a.animationName));
  ok(!moving.length, `movimiento reducido: nada en bucle (${[...new Set(moving)]})`);
  await h.context().close();
}

const base = await start();
const browser = await launch();
const t0 = Date.now();
try { await game(browser, base); await calm(browser, base); } catch (e) { fail++; console.log('  FAIL', String(e.stack || e).slice(0, 900)); }
ok(!errors.length, 'consola sin errores: ' + [...new Set(errors)].slice(0, 6).join(' | '));
console.log(`You Draw: ${pass} bien, ${fail} mal (${((Date.now() - t0) / 1000) | 0} s)`);
await browser.close();
await stop();
process.exit(fail ? 1 : 0);
