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
 *  3. Llegar tarde y más rondas: entrar a mitad del dibujo y acertar, sumar y quitar rondas, quien dibuja recarga,
 *     seguir jugando desde el podio y la música a tiempo.
 *  4. Formas: con el dedo en un celular de 360 px y con ratón en PC, vista previa, toque, relleno, deshacer, un segundo
 *     dedo, el mismo color en las tres pantallas, quien entra tarde, y las herramientas a la vista en cada tamaño.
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
async function open(browser, base, who, w, h, { calm, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  if (calm) await ctx.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 }))); // "Reduce motion" del perfil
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
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.jpg`), quality: 78, scale: "css" }).catch(() => {}); };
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
/** La barra del celular: abre el grupo que haga falta y toca la herramienta. En PC y tableta todo está a la vista. */
const GROUPS = { 'Size and colour': /^(Colou?r |Size )/, Brushes: /^(Pencil|Soft brush|Spray|Rainbow|Fill bucket|No symmetry|Mirror.*)$/, Stickers: /^Sticker/ };
async function deskKey(p, name) {
  const bar = p.getByTestId('dk-bar'), panel = p.getByTestId('dk-panel'), here = bar.getByRole('button', { name, exact: true });
  if (/^(Undo|Redo|Eraser)$/.test(name) && (await here.isVisible())) return here.click();
  const all = /^(Redo|Clear all)$/.test(name), g = all ? 'All tools' : (Object.keys(GROUPS).find((k) => GROUPS[k].test(name)) ?? 'Shapes');
  const id = { 'Size and colour': 'color', Brushes: 'brush', Stickers: 'stamp', Shapes: 'shape', 'All tools': 'all' }[g];
  if (!(await panel.count()) || (await panel.getAttribute('data-group')) !== id) await bar.getByRole('button', { name: g, exact: true }).click();
  await panel.getByRole('button', { name, exact: true }).click();
}
/** Guarda el grupo abierto si tapa el dibujo. */
async function fold(p) { const open = p.locator('.dk-panel.over'); if (await open.count()) { await p.locator('.dk-bar [aria-expanded=true]').click(); await open.waitFor({ state: 'detached' }); } }
/** La mesa del celular: hoja, barra y botones, y que nada se salga ni quede pequeño. */
async function desk(p, where) {
  const m = await p.evaluate(() => {
    const q = (s) => document.querySelector(s).getBoundingClientRect(), a = q('.dk-paper'), b = q('.dk-bar'), c = q('.dk-paper canvas');
    const small = [...document.querySelectorAll('.dk button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.width < 43.5 || r.height < 43.5); }).map((e) => e.getAttribute('aria-label') || e.textContent);
    return { w: a.width, h: a.height, cw: c.width, ch: c.height, in: a.left >= 0 && a.right <= innerWidth && a.top >= 0 && a.bottom <= innerHeight && b.right <= innerWidth && b.bottom <= innerHeight, apart: b.top >= a.bottom || b.left >= a.right, small };
  });
  ok(m.in && m.apart && !m.small.length && Math.abs(m.cw - m.w) < 1.5 && Math.abs(m.ch - m.h) < 1.5, `${p.who} ${where}: hoja y barra completas (${JSON.stringify(m)})`);
  return m;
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
    await deskKey(D, 'Soft brush');
    await stroke([[0.25, 0.75], [0.6, 0.8]]);
    await deskKey(D, 'Undo');
    await deskKey(D, 'Redo');
    await stroke([[0.3, 0.5], [0.4, 0.55], [0.5, 0.5]]);
    await sleep(900);
    const after = await Promise.all([D, G[0], h].map(paints));
    ok(after.every((v, i) => v === before[i] && v >= 0), `ronda ${round}: el fondo no se repinta al dibujar (${before} → ${after})`);
    const ink = await inkOf(D, '__ydc');
    ok(ink.split(' ').length === 3 && ink === (await inkOf(h, '__yd')) && ink === (await inkOf(G[0], '__ydc')), `ronda ${round}: el mismo dibujo en todas las pantallas (${ink})`);
    await fits(D, 'dibujar'); await desk(D, 'dibujar'); await fits(G[0], 'adivinar'); await fits(h, 'turno');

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
  const h = await open(browser, base, 'tranquilo', 1366, 768, { calm: true });
  await h.go('/youdraw');
  ok(await h.evaluate(() => !document.querySelector('.dd-root svg animate')), 'movimiento reducido: sin dibujo en bucle');
  await openRoom(h);
  await h.evaluate(() => { ['Ana', 'Beto', 'Cata'].forEach((name, i) => window.__yd.players.set('q' + i, { peer: 'q' + i, name, av: i * 999, score: 0, online: true, guessed: false, gain: 0, drawn: 0, lastGuess: 0 })); window.__yd.start(); });
  await h.getByTestId('yd-winner').waitFor({ timeout: 2500 }); ok(true, 'movimiento reducido: la ruleta da el resultado sin girar');
  const moving = await h.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity).map((a) => a.animationName));
  ok(!moving.length, `movimiento reducido: nada en bucle (${[...new Set(moving)]})`);
  await h.context().close();
}

async function late(browser, base) {
  const h = await open(browser, base, 'proyector tarde', 1366, 768);
  const [ana, beto, caro] = await Promise.all(['Ana', 'Beto', 'Caro'].map(async (n) => { const p = await open(browser, base, `${n} tarde`, 390, 844, PHONE); p.n = n; return p; }));
  const code = await openRoom(h);
  await joinRoom(ana, code, 'Ana'); await joinRoom(beto, code, 'Beto');
  await h.waitForFunction(() => window.__yd.list.length === 2);
  await h.evaluate(() => window.__yd.configure({ rounds: 3, time: 90 }));
  await h.getByRole('button', { name: /^Start/ }).click(); await phase(h, 'choose');
  const enter = async (p) => { await p.go(`/youdraw/join/${code}`); await p.getByLabel('Your name').fill(p.n); await p.getByRole('button', { name: 'Join!' }).filter({ visible: true }).click(); };
  const music = () => h.evaluate(() => { const d = window.__band.debug(), w = d.wants.find((x) => x.cue === 'y_hurry'); return { playing: d.playing, off: w ? Math.round(w.at - (performance.now() + window.__yd.endsAt - Date.now() - 10000)) : null }; });
  const D = () => h.evaluate(() => window.__yd.players.get(window.__yd.drawer).name).then((n) => [ana, beto, caro].find((p) => p.n === n));
  let d = await D();
  await d.locator('.yd-pick').first().click(); await phase(h, 'draw');
  await sleep(700); await fits(h, 'consola en juego'); await shot(h, 'tarde-consola');
  await h.getByRole('button', { name: 'Add players' }).click(); await h.getByTestId('dd-add').waitFor(); await sleep(400);
  await fits(h, 'agregar jugadores'); await shot(h, 'tarde-agregar'); await h.keyboard.press('Escape'); ok(!(await h.getByTestId('dd-add').count()), 'Escape cierra la tarjeta');
  await enter(caro); await caro.waitForFunction(() => window.__ydc?.st?.ph === 'draw');
  const mu = await music(); ok(mu.playing === 'y_draw' && Math.abs(mu.off) < 25, `entrar tarde no mueve la música (${JSON.stringify(mu)})`);
  await sleep(500); await fits(caro, 'llega a mitad'); await shot(caro, 'tarde-llega-telefono'); await shot(h, 'tarde-llega');
  const word = await h.evaluate(() => window.__yd.word);
  await guess(caro, word); await caro.getByTestId('yd-got').waitFor(); ok(true, 'quien llega tarde adivina de una vez');
  // quien dibuja recarga y sigue
  await d.reload({ waitUntil: 'domcontentloaded' }); await d.waitForFunction(() => window.__ydc?.drawing && window.__ydc.word);
  ok((await h.evaluate(() => window.__yd.phase + window.__yd.list.length)) === 'draw3', 'quien dibuja recarga y conserva su turno');
  await h.getByRole('button', { name: 'Add a round' }).click(); await h.getByRole('button', { name: 'Add a round' }).click(); await h.getByRole('button', { name: 'One round less' }).click();
  await ana.waitForFunction(() => window.__ydc.st.rounds === 4); ok(true, 'las rondas cambian con la partida en marcha');
  await h.getByRole('button', { name: 'End turn' }).click(); await phase(h, 'result'); await sleep(600); await fits(h, 'resultado con más rondas'); await shot(h, 'tarde-resultado');
  await h.getByRole('button', { name: 'Next round' }).click(); await phase(h, 'spin');
  const next = await D(); ok(next.n !== d.n, 'la ruleta elige a quien no ha dibujado');
  await h.getByRole('button', { name: 'End game' }).click(); await phase(h, 'end');
  const scores = await h.evaluate(() => window.__yd.ranking().map((p) => p.name + p.score).join());
  await h.waitForFunction(() => document.querySelector('[data-testid=yd-podium]')?.dataset.stage === '3'); await sleep(2600); await fits(h, 'podio con más rondas'); await shot(h, 'tarde-podio');
  await h.getByTestId('dd-more').getByRole('button', { name: 'One round more' }).click(); ok(/\+4 rounds/.test(await h.getByTestId('dd-more').innerText()), 'elige cuántas rondas más');
  await h.getByRole('button', { name: 'Keep playing' }).click(); await phase(h, 'spin'); await ana.getByTestId('yd-spin').waitFor();
  ok((await h.evaluate(() => window.__yd.ranking().map((p) => p.name + p.score).join())) === scores, 'siguen los mismos puntos');
  ok(await h.evaluate(() => { const y = window.__yd, w = window.__band.debug().wants.find((x) => x.cue === 'y_choose'); return !!w && Math.abs(w.at - (performance.now() + y.endsAt - Date.now() - 1000)) < 25; }), 'la ruleta del podio va con su música');
  await phase(h, 'choose'); await shot(h, 'tarde-sigue');
  for (const p of [h, ana, beto, caro]) await p.context().close();
}

/** Formas: se arrastran con vista previa, se tocan para ponerlas y se ven igual en todas las pantallas. */
async function shapes(browser, base) {
  const h = await open(browser, base, 'proyector formas', 1366, 768);
  const ana = await open(browser, base, 'Ana formas', 360, 640, PHONE), beto = await open(browser, base, 'Beto formas', 1366, 768);
  const code = await openRoom(h);
  await joinRoom(ana, code, 'Ana'); await joinRoom(beto, code, 'Beto');
  await h.waitForFunction(() => window.__yd.list.length === 2);
  await h.evaluate(() => window.__yd.configure({ rounds: 2, time: 90 }));
  await h.getByRole('button', { name: /^Start/ }).click();
  for (let round = 1; round <= 2; round++) {
    await phase(h, 'spin'); await h.evaluate(() => { window.__yd.endsAt = Date.now(); }); await phase(h, 'choose');
    const D = (await h.evaluate(() => window.__yd.players.get(window.__yd.drawer).name)) === 'Ana' ? ana : beto, G = D === ana ? beto : ana, touch = D === ana, who = touch ? 'celular' : 'pc';
    await D.locator('.yd-pick').first().click(); await D.waitForFunction(() => window.__ydc.drawing && window.__ydc.word); await G.waitForFunction(() => window.__ydc.st.ph === 'draw'); await sleep(900);
    await h.evaluate(() => { window.__yd.endsAt = Date.now() + 600_000; }); // sin apuro: en una máquina cargada no debe agotarse el turno
    const cdp = await D.context().newCDPSession(D);
    let b = await D.locator('.yd-paper').boundingBox();
    const at = (x, y) => ({ x: b.x + (b.width * x) / 1000, y: b.y + (b.height * y) / 750 });
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    /** Arrastra de a → b (coordenadas de la hoja). `mid` corre con el dedo todavía abajo. */
    const drag = async (a, z, mid) => {
      await fold(D);
      const from = at(...a), to = at(...z), n = 6, step = (i) => ({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n, id: 1 });
      if (touch) { await send('touchStart', [step(0)]); for (let i = 1; i <= n; i++) await send('touchMove', [step(i)]); await mid?.(step(n)); await send('touchEnd', []); }
      else { await D.mouse.move(from.x, from.y); await D.mouse.down(); for (let i = 1; i <= n; i++) { const q = step(i); await D.mouse.move(q.x, q.y); } await mid?.(step(n)); await D.mouse.up(); }
      await sleep(60);
    };
    const tap = async (x, y) => { await fold(D); const q = at(x, y); if (touch) await D.touchscreen.tap(q.x, q.y); else await D.mouse.click(q.x, q.y); await sleep(60); };
    const key = (name) => (touch ? deskKey(D, name) : D.getByTestId('yd-tools').getByRole('button', { name, exact: true }).click());
    /** De la hoja que se ve a las coordenadas del dibujo: el celular usa una hoja parada. */
    const [sx, sy, sw, sh] = touch ? [219, 0, 562, 750] : [0, 0, 1000, 750], W = (x, y) => [sx + (x * sw) / 1000, sy + (y * sh) / 750];
    const n = () => D.evaluate(() => window.__ydc.ink.strokes.length), ghost = () => D.evaluate(() => document.querySelector('[data-testid=yd-ghost] polygon').getAttribute('points') ?? '');
    const last = () => D.evaluate(() => { const s = window.__ydc.ink.strokes.at(-1), xs = s.p.filter((_, i) => !(i % 2)), ys = s.p.filter((_, i) => i % 2); return { c: s.c, w: s.w, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; });
    const near = (v, list, d = 12) => list.every((q, i) => Math.abs(q - [v.x0, v.y0, v.x1, v.y1][i]) <= d);
    /** Color de un punto de la hoja en cada pantalla. */
    const px = (p, x, y) => p.evaluate(([X, Y]) => { const c = document.querySelector('.yd-screen canvas,.yd-paper canvas'), g = c.getContext('2d'); return [...g.getImageData(Math.round((X / 1000) * c.width), Math.round((Y / 750) * c.height), 1, 1).data].slice(0, 3).join(); }, [x, y]);
    const all = async (x, y, rgb, m) => { const v = await Promise.all([D, h, G].map((p) => px(p, x, y))); ok(v.every((q) => q.split(',').every((k, i) => Math.abs(k - rgb[i]) < 12)), `formas ${who}: ${m} (${v.join(' | ')})`); };

    // todas las herramientas a la vista, sin deslizar la página
    if (touch) {
      const m = await desk(D, 'barra cerrada'); ok(Math.abs(m.w / m.h - 0.749) < 0.01 && (await h.evaluate(() => window.__yd.sheet)) === 1, `formas celular: hoja parada (${m.w | 0}×${m.h | 0})`);
      ok(await D.locator('.dk-hint').isVisible(), 'formas celular: recuerda que va sin letras');
      // se despliega con todo y se vuelve a minimizar, sin mover la hoja
      await D.getByRole('button', { name: 'All tools' }).click(); await sleep(350); await shot(D, 'barra-abierta'); await fits(D, 'todas las herramientas');
      const count = await D.getByTestId('dk-panel').getByRole('button').count(); ok(count === 3 + 5 + 7 + 4 + 14 + 14, `formas celular: están todas las herramientas (${count})`);
      const o = await desk(D, 'barra abierta'); await D.getByRole('button', { name: 'Fewer tools' }).click(); ok(!(await D.getByTestId('dk-panel').count()) && o.w === m.w && o.h === m.h, 'formas celular: se minimiza y la hoja no se mueve');
      for (const g of ['Shapes', 'Size and colour', 'Stickers', 'Brushes']) { await D.getByTestId('dk-bar').getByRole('button', { name: g, exact: true }).click(); await sleep(260); await fits(D, `grupo ${g}`); await shot(D, `barra-${g.split(' ')[0].toLowerCase()}`); }
      // con la hoja en blanco, girar el celular la acuesta; en el proyector también
      await D.setViewportSize({ width: 844, height: 390 }); await h.waitForFunction(() => window.__yd.sheet === 2); await sleep(400); const f = await desk(D, 'acostado en blanco'); ok(Math.abs(f.w / f.h - 1.779) < 0.02, `formas celular: acostado, hoja ancha (${f.w | 0}×${f.h | 0})`); await shot(D, 'barra-acostado');
      await D.setViewportSize({ width: 360, height: 640 }); await h.waitForFunction(() => window.__yd.sheet === 1); await sleep(400); b = await D.locator('.yd-paper').boundingBox();
    }
    const cut = touch ? 0 : await D.evaluate(() => { const r = document.querySelector('.yd-body').getBoundingClientRect(); return [...document.querySelectorAll('.yd-tools button')].filter((e) => e.getBoundingClientRect().bottom > r.bottom + 1).length; });
    ok(cut === 0, `formas ${who}: ninguna herramienta queda escondida (${cut})`); await fits(D, 'herramientas de formas');
    // rectángulo con borde azul: vista previa mientras se arrastra, y solo entonces viaja
    await key('Colour 10'); await key('Rectangle');
    await drag([80, 80], [420, 300], async () => {
      ok((await ghost()).split(' ').length > 3 && (await n()) === 0, `formas ${who}: vista previa mientras se arrastra`); await shot(D, `formas-${who}-previa`);
    });
    ok((await n()) === 1 && !(await ghost()) && near(await last(), [...W(80, 80), ...W(420, 300)]), `formas ${who}: rectángulo del tamaño arrastrado (${JSON.stringify(await last())})`);
    // un toque pone una; relleno; casi redondo sale redondo
    await key('Filled shapes'); await key('Colour 4'); await key('Star'); await tap(620, 190);
    const st = await last(); ok((await n()) === 2 && near(st, ((c) => [c[0] - 90, c[1] - 90, c[0] + 90, c[1] + 90])(W(620, 190))) && st.c === 3 && st.w >= 24, `formas ${who}: un toque pone una estrella rellena (${JSON.stringify(st)})`);
    await key('Colour 6'); await key('Circle'); await drag([touch ? 640 : 760, 90], [950, 270]); const ci = await last(); ok(Math.abs(ci.x1 - ci.x0 - (ci.y1 - ci.y0)) < 0.5, `formas ${who}: casi redondo queda redondo`);
    await key('Colour 7'); await key('Size 3'); await key('Arrow'); await drag([120, 480], [480, 490]); const ar = await last(); ok((await n()) === 4 && ar.w === 2, `formas ${who}: la flecha usa el grosor elegido`);
    await key('Filled shapes'); await key('Colour 4'); await key('Triangle'); await drag([560, 420], [860, 680]);
    await key('Colour 1'); await key('Line'); await drag([100, 600], [480, 690]);
    ok((await n()) === 6, `formas ${who}: seis formas, seis trazos`);
    // volver al punto de partida cancela
    { const p = at(300, 400), q = at(420, 420); if (touch) { await send('touchStart', [{ ...p, id: 1 }]); await send('touchMove', [{ ...q, id: 1 }]); await send('touchMove', [{ x: p.x + 1, y: p.y, id: 1 }]); await send('touchEnd', []); } else { await D.mouse.move(p.x, p.y); await D.mouse.down(); await D.mouse.move(q.x, q.y); await D.mouse.move(p.x + 1, p.y); await D.mouse.up(); } }
    ok((await n()) === 6, `formas ${who}: volver al inicio la cancela`);
    if (touch) { // otro dedo no la daña
      const p = at(100, 340), q = at(300, 470), o = at(800, 380);
      await send('touchStart', [{ ...p, id: 1 }]); await send('touchMove', [{ ...q, id: 1 }]); await send('touchStart', [{ ...q, id: 1 }, { ...o, id: 2 }]); await send('touchMove', [{ ...q, id: 1 }, { x: o.x + 20, y: o.y, id: 2 }]); await send('touchEnd', [{ ...q, id: 1 }]); await send('touchEnd', []); await sleep(60);
      ok((await n()) === 7 && near(await last(), [...W(100, 340), ...W(300, 470)], 20), `formas ${who}: un segundo dedo no la daña (${await n()})`); await key('Undo');
    }
    await key('Undo'); ok((await n()) === 5, `formas ${who}: deshacer quita una forma entera`); await key('Redo'); ok((await n()) === 6, `formas ${who}: rehacer la devuelve`);
    // el balde llena el triángulo sin salirse, y el lápiz y el borrador siguen igual
    await key('Colour 9'); await key('Fill bucket'); await tap(710, 600); await key('Pencil'); await drag([60, 350], [200, 380]); ok((await n()) === 8, `formas ${who}: el lápiz sigue igual`);
    await key('Eraser'); await key('Size 4'); await drag([400, 60], [440, 330]);
    await h.waitForFunction((k) => window.__yd.ink.strokes.length === k, 9); await G.waitForFunction((k) => window.__ydc.ink.strokes.length === k, 9); await sleep(200);
    ok((await inkOf(D, '__ydc')) === (await inkOf(h, '__yd')) && (await inkOf(D, '__ydc')) === (await inkOf(G, '__ydc')), `formas ${who}: el mismo dibujo en las tres pantallas`);
    await all(620, 195, [229, 57, 53], 'estrella roja rellena'); await all(850, 180, [253, 216, 53], 'círculo amarillo relleno'); await all(80, 200, [30, 64, 175], 'borde azul'); await all(250, 200, [255, 255, 255], 'por dentro sigue blanco'); await all(710, 600, [41, 182, 246], 'balde dentro del triángulo'); await all(900, 600, [255, 255, 255], 'y no se sale'); await all(420, 200, [255, 255, 255], 'el borrador borra el borde');
    await shot(D, `formas-${who}-dibuja`); await shot(h, `formas-${who}-proyector`); await shot(G, `formas-${who}-adivina`);
    if (round === 1) {
      const caro = await open(browser, base, 'Caro formas', 390, 844, PHONE); await caro.go(`/youdraw/join/${code}`); await caro.getByLabel('Your name').fill('Caro'); await caro.getByRole('button', { name: 'Join!' }).filter({ visible: true }).click();
      await caro.waitForFunction(() => window.__ydc?.ink.strokes.length === 9); await sleep(700);
      ok((await inkOf(caro, '__ydc')) === (await inkOf(D, '__ydc')) && (await px(caro, 620, 195)) === '229,57,53', 'formas: quien entra tarde ve el dibujo completo'); await shot(caro, 'formas-tarde'); await caro.context().close();
      await D.reload({ waitUntil: 'domcontentloaded' }); await D.waitForFunction(() => window.__ydc?.drawing && window.__ydc.ink.strokes.length === 9); await D.waitForFunction(() => !document.querySelector('.intro')); await sleep(400); ok((await px(D, 850, 180)) === '253,216,53', 'formas: quien dibuja recarga y conserva las formas');
    }
    // cada tamaño de pantalla: todo cabe
    const was = D.viewportSize();
    // la hoja llega completa y sin estirar a las otras pantallas
    for (const p of [h, G]) { const m = await p.evaluate(() => { const c = document.querySelector('.yd-screen canvas,.yd-paper canvas'), r = c.getBoundingClientRect(), q = c.parentElement.getBoundingClientRect(); return { r: r.width / r.height, px: c.width / c.height, in: r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1, box: q.width / q.height }; }); ok(m.in && Math.abs(m.r - sw / sh) < 0.012 && Math.abs(m.px - sw / sh) < 0.012 && (p !== h || Math.abs(m.box - 4 / 3) < 0.02), `formas ${who}: ${p.who} ve la hoja entera (${JSON.stringify(m)})`); }
    const ink0 = await inkOf(D, '__ydc'), OLD = { '360x560': [300, 225], '360x640': [344, 258], '390x844': [374, 280.5], '844x390': [388, 291] }, PC = { '1280x720': 828, '1920x1080': 1308, '820x1180': 804 };
    if (touch) for (const [w, y] of [[360, 560], [360, 640], [390, 844], [844, 390]]) {
      // girar o cambiar de tamaño con algo dibujado: la misma hoja, nada se borra
      await D.setViewportSize({ width: w, height: y }); await sleep(500); await fits(D, `formas ${w}×${y}`); const m = await desk(D, `${w}×${y}`); await shot(D, `formas-${w}x${y}`);
      ok(Math.abs(m.w / m.h - 0.749) < 0.01 && (await inkOf(D, '__ydc')) === ink0 && (await px(D, 850, 180)) === '253,216,53' && (await px(D, 620, 195)) === '229,57,53', `formas ${w}×${y}: el dibujo sigue entero`);
      const [ow, oh] = OLD[`${w}x${y}`], grow = (m.w * m.h) / (ow * oh); console.log(`  ${w}×${y}: hoja ${m.w | 0}×${m.h | 0} (antes ${ow}×${oh}): ${grow.toFixed(2)} veces`); if (w < y) ok(grow > 1.7, `formas ${w}×${y}: la hoja creció (${grow.toFixed(2)})`);
    }
    else for (const [w, y] of [[1280, 720], [1920, 1080], [820, 1180]]) {
      await D.setViewportSize({ width: w, height: y }); await sleep(500); await fits(D, `formas ${w}×${y}`);
      const m = await D.evaluate(() => { const r = document.querySelector('.yd-body').getBoundingClientRect(), p = document.querySelector('.yd-paper').getBoundingClientRect(), t = document.querySelector('.yd-tools').getBoundingClientRect(); return { paper: Math.round(p.width), over: Math.round(t.bottom - r.bottom), side: t.left >= p.right || t.top >= p.bottom }; });
      ok(m.side && m.over <= 24, `formas ${w}×${y}: hoja ${m.paper} px y herramientas a la vista (${m.over})`); ok(Math.abs(m.paper - PC[`${w}x${y}`]) <= 1 && !(await D.getByTestId('dk').count()), `formas ${w}×${y}: PC y tableta, igual que antes (${m.paper})`); console.log(`  ${w}×${y}: hoja ${m.paper} px, herramientas ${m.over} px`); await shot(D, `formas-${w}x${y}`);
    }
    await D.setViewportSize(was);
    await h.getByRole('button', { name: 'End turn' }).click(); await phase(h, 'result'); await sleep(900); if (round === 1) await shot(h, 'formas-resultado');
    if (round === 1) await h.getByRole('button', { name: 'Next round' }).click();
  }
  for (const p of [h, ana, beto]) await p.context().close();
}

/** La consola del docente en español (los textos más largos): cabe en una fila en portátil y proyector. */
async function bars(browser, base) {
  for (const [w, hh] of [[1920, 1080], [1366, 768], [1280, 720], [1024, 768]]) {
    const h = await open(browser, base, `consola ${w}`, w, hh, { calm: true });
    await h.addInitScript(() => localStorage.setItem('games:lang', 'es'));
    await openRoom(h);
    await h.evaluate(() => { const y = window.__yd; ['Ana', 'Beto', 'Cata', 'Dani'].forEach((name, i) => y.players.set('q' + i, { peer: 'q' + i, name, av: i * 999, score: i * 100, online: true, guessed: false, gain: 0, drawn: 0, lastGuess: 0 })); y.start(); y.addRounds(4); });
    const row = async (m) => { await sleep(250); await fits(h, m); const b = await h.getByTestId('yd-console').boundingBox(); if (w > 1300) ok(b.height < 70, `consola ${w} ${m}: una sola fila (${b.height | 0} px)`); await shot(h, `consola-${w}-${m}`); };
    await row('ruleta'); await h.evaluate(() => { window.__yd.choosePhase(); window.__yd.pick(0); }); await row('dibujo'); await h.evaluate(() => window.__yd.endRound()); await row('resultado');
    await h.evaluate(() => window.__yd.endGame()); await sleep(6500); await row('podio');
    await h.context().close();
  }
}

const base = await start();
const browser = await launch();
const t0 = Date.now();
try { for (const f of [game, calm, late, shapes, bars]) if (!process.env.YD_ONLY || process.env.YD_ONLY.includes(f.name)) await f(browser, base); } catch (e) { fail++; console.log('  FAIL', String(e.stack || e).slice(0, 900)); }
ok(!errors.length, 'consola sin errores: ' + [...new Set(errors)].slice(0, 6).join(' | '));
console.log(`You Draw: ${pass} bien, ${fail} mal (${((Date.now() - t0) / 1000) | 0} s)`);
await browser.close();
await stop();
process.exit(fail ? 1 : 0);
