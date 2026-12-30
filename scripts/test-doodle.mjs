#!/usr/bin/env node
/**
 * Pass the Doodle — partidas reales en navegador (Playwright + Chromium preinstalado, SwiftShader).
 *   node scripts/test-doodle.mjs                      (arranca Vite en 5404 y un relay propio en 8794)
 *   DOODLE_URL=http://localhost:5404 node scripts/test-doodle.mjs   (usa un servidor ya arrancado)
 *   DOODLE_SHOTS=/ruta node scripts/test-doodle.mjs   (guarda capturas de cada pantalla y transición)
 *   DOODLE_FULL=1 …                                   (deja correr entero el reloj de 45 s)
 *
 * Casos, en paralelo:
 *  1. Proyector 1920×1080 + 3 teléfonos 390×844: sala, lobby, cuenta atrás, escribir (editando la
 *     respuesta), dibujar (con un teléfono que recarga a mitad), describir, revelación paso a paso,
 *     comparación, álbum y jugar otra vez.
 *  2. Portátil 1366×768 donde el anfitrión también juega + tableta 820×1180: tiempo agotado (se entrega
 *     lo que haya), revelación en automático y final.
 *  3. Movimiento reducido: sin efectos, fondo quieto y limpieza al salir.
 *  4. Llegar tarde y más rondas: tarjeta «Add players», entrar con tiempo y sin tiempo, alargar las historias,
 *     volver desde otro navegador, la copia en la revelación, otra ronda desde el final y la música a tiempo.
 *  5. Formas: arrastradas, tocadas, rellenas y deshechas en un celular de 360 px y en portátil; llegan a quien describe,
 *     a la revelación y al álbum.
 * En todos: 0 errores de consola y nada de scroll horizontal.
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
const SHOTS = process.env.DOODLE_SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const RELAY = 8794, PORT = 5404, FULL = !!process.env.DOODLE_FULL, ONLY = process.env.DOODLE_ONLY;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const busy = (p) => new Promise((res) => { const s = net.connect(p, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
const procs = []; let server = null;
const stop = async () => { for (const p of procs) p.kill(); await server?.close(); };

async function start() {
  if (process.env.DOODLE_URL) return process.env.DOODLE_URL;
  if (!(await busy(RELAY))) {
    procs.push(spawn(process.execPath, [path.join(ROOT, 'scripts/relay-dev.mjs')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(RELAY) } }));
    for (let i = 0; i < 40 && !(await busy(RELAY)); i++) await sleep(150);
  }
  if (!(await busy(PORT))) {
    process.chdir(ROOT); process.env.VITE_RELAY_URL = `ws://localhost:${RELAY}`;
    const { createServer } = await import('vite');
    // caché propia: varios servidores a la vez no se pisan las dependencias optimizadas; sin HMR, para que editar archivos no recargue la partida
    server = await createServer({ root: ROOT, cacheDir: path.join(os.tmpdir(), 'ecyr-vite-doodle'), logLevel: 'error', server: { port: PORT, strictPort: true, hmr: false, watch: null } });
    await server.listen();
  }
  return `http://localhost:${PORT}`;
}

const errors = [];
function watch(page, who) {
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const u = m.location().url || '';
    if (/Failed to load resource/.test(m.text()) && !u.includes('localhost')) return; // fuentes de Google sin red
    errors.push(`${who}: ${m.text().slice(0, 300)}`);
  });
}
async function open(browser, base, who, w, h, { calm, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  if (calm) await ctx.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 }))); // "Reduce motion" del perfil
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(45_000);
  watch(page, who);
  page.who = who;
  page.go = async (u) => { await page.goto(base + u, { waitUntil: 'domcontentloaded' }); await page.waitForSelector('.dd-root'); await page.waitForFunction(() => !document.querySelector('.intro')); };
  return page;
}
const PHONE = { isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${name}.jpg`), quality: 78, scale: "css" }).catch(() => {}); };
/** Varias tomas seguidas de una transición. */
const burst = async (p, name, n = 5, gap = 60) => { if (SHOTS) for (let i = 0; i < n; i++) { await shot(p, `${name}-t${i}`); await sleep(gap); } };
async function noOverflow(p, where) {
  const bad = await p.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push('html ' + document.documentElement.scrollWidth);
    for (const e of document.querySelectorAll('.dd-page')) if (e.scrollWidth > e.clientWidth + 1) out.push('page ' + e.scrollWidth + '>' + e.clientWidth);
    for (const e of document.querySelectorAll('.dd-page button,.dd-page h1,.dd-page img,.dd-page textarea,[data-testid=dd-console]')) { const r = e.getBoundingClientRect(); if (r.width && !e.closest('.dd-tabs') && (r.left < -1 || r.right > innerWidth + 1)) out.push(`${e.tagName} ${(e.textContent || '').slice(0, 20)} ${r.left | 0}..${r.right | 0}`); }
    return out;
  });
  ok(!bad.length, `${p.who} ${where}: sin scroll horizontal (${bad.join(', ')})`);
}
const task = (p) => p.evaluate(() => { const c = window.__ddc ?? window.__dd?.me; return { ph: c.phase, s: c.task?.s, kind: c.task?.kind, prompt: c.task?.prompt, done: c.task?.done, left: c.task ? c.task.endsAt - Date.now() : 0 }; });
const waitStep = (p, s) => p.waitForFunction((k) => { const c = window.__ddc ?? window.__dd?.me; return c?.phase === 'play' && c.task?.s === k && !c.task.done; }, s);
const done = (p) => p.getByRole('button', { name: 'Done!', exact: true });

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
async function join(p, code, name) {
  await p.go(`/doodle/join/${code}`);
  await p.getByLabel('Your name').fill(name);
  ok((await p.locator('#dd-code').inputValue()) === code, `${name}: el QR deja el código puesto`);
  await p.getByRole('button', { name: 'Join!' }).click();
  await p.waitForFunction(() => window.__ddc?.phase === 'lobby');
}
async function say(p, text) { await p.locator('textarea').fill(text); await done(p).click(); }
/** Dibuja un gato (o un sol) con el ratón sobre el lienzo. */
async function draw(p, k = 0) {
  const b = await p.locator('canvas[aria-label="Drawing canvas"]').boundingBox();
  const at = (x, y) => [b.x + b.width * x, b.y + b.height * y];
  const line = async (pts) => { await p.mouse.move(...at(...pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(...q), { steps: 3 }); await p.mouse.up(); };
  const ring = (cx, cy, r, n = 18) => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 6.283) * r * 0.75, cy + Math.sin((i / n) * 6.283) * r]);
  const phone = !!(await p.getByTestId('dk').count());
  const col = async (n) => { if (!phone) return p.locator('.dd-board [aria-label="Colours"] button').nth(n).click(); if (!(await p.locator('.dk-panel[data-group=color]').count())) await p.getByRole('button', { name: 'Size and colour', exact: true }).click(); await p.locator('.dk-panel [aria-label="Colours"] button').nth(n).click(); await fold(p); };
  const size = (n) => (phone ? deskKey(p, `Size ${[4, 10, 24].indexOf(n) + 1}`) : p.getByRole('button', { name: `Grosor ${n}`, exact: true }).click());
  await size(10);
  if (k % 2 === 0) {
    await col(3); await line(ring(0.5, 0.42, 0.24)); await line([[0.36, 0.28], [0.35, 0.1], [0.45, 0.2]]); await line([[0.55, 0.2], [0.65, 0.1], [0.64, 0.28]]);
    await col(0); await line(ring(0.44, 0.38, 0.02, 8)); await line(ring(0.56, 0.38, 0.02, 8)); await line([[0.46, 0.5], [0.5, 0.54], [0.54, 0.5]]);
    await col(2); await line([[0.12, 0.86], [0.2, 0.72], [0.78, 0.72], [0.88, 0.86], [0.12, 0.86]]);
  } else {
    await col(4); await line(ring(0.75, 0.25, 0.13)); for (const a of [2, 2.8, 3.6, 4.4]) await line([[0.75 + Math.cos(a) * 0.13, 0.25 + Math.sin(a) * 0.17], [0.75 + Math.cos(a) * 0.2, 0.25 + Math.sin(a) * 0.26]]);
    await col(6); await line([[0.05, 0.75], [0.25, 0.68], [0.45, 0.76], [0.65, 0.68], [0.95, 0.75]]);
    await col(0); await line(ring(0.35, 0.4, 0.1)); await line([[0.35, 0.5], [0.35, 0.68]]); await line([[0.22, 0.56], [0.35, 0.54], [0.5, 0.46]]);
  }
}
const newRoom = async (p, plays, name) => {
  await p.go('/doodle/create');
  if (plays) await p.getByLabel('Your name').fill(name); else await p.locator('label:has-text("I play too")').click();
  await p.getByRole('button', { name: 'Create room' }).click();
  await p.waitForFunction(() => window.__dd?.host.relay.status === 'open');
  return p.evaluate(() => window.__dd.host.code);
};

/* ---------------------------------------------------------------- 1. partida completa */
async function fullGame(browser, base) {
  const host = await open(browser, base, 'proyector', 1920, 1080);
  const ph = await Promise.all(['Ana', 'Beto', 'Carolina'].map((n) => open(browser, base, n, 390, 844, PHONE)));
  if (SHOTS) { await host.go('/doodle'); await host.waitForSelector('.dd-home'); await sleep(3000); await noOverflow(host, 'inicio'); await shot(host, '01-inicio-proj'); await ph[0].go('/doodle'); await ph[0].waitForSelector('.dd-home'); await sleep(2500); await noOverflow(ph[0], 'inicio'); await shot(ph[0], '01-inicio-mob'); }
  const code = await newRoom(host, false);
  await burst(host, '02-apertura-proj');
  await sleep(900); await shot(host, '03-lobby-vacio-proj');
  await join(ph[0], code, 'Ana'); await join(ph[1], code, 'Beto'); await burst(host, '03-lobby-entra-proj', 3); await join(ph[2], code, 'Carolina');
  await host.waitForFunction(() => window.__dd.host.lobby.size === 3);
  ok((await host.locator('[data-peer]').count()) === 3, 'el proyector muestra a los 3');
  await host.getByRole('button', { name: 'Slow' }).click(); // con margen: en una máquina cargada no debe agotarse el turno
  if (SHOTS) await sleep(1200);
  await noOverflow(host, 'lobby'); await noOverflow(ph[0], 'lobby');
  await shot(host, '03-lobby-proj'); await shot(ph[0], '03-lobby-mob');

  await host.getByRole('button', { name: /^Start/ }).click();
  await host.getByTestId('dd-countdown').waitFor();
  ok((await task(ph[0])).ph === 'lobby', 'la cuenta atrás corre antes de empezar: no gasta tiempo de juego');
  await burst(host, '04-cuenta-proj', 4, 300);
  await Promise.all(ph.map((p) => waitStep(p, 0)));
  const ends = (p) => p.evaluate(() => (window.__ddc ? window.__ddc.task : window.__dd.host).endsAt);
  const drift = Math.abs((await ends(ph[0])) - (await ends(host)));
  ok(drift < 2500, `el reloj del teléfono coincide con el del anfitrión (${drift} ms)`);
  await burst(ph[0], '05-apertura-mob', 5, 40);
  await noOverflow(ph[0], 'escribir'); await noOverflow(host, 'turno');
  await sleep(SHOTS ? 1200 : 200);
  await shot(host, '06-turno-proj'); await shot(ph[0], '06-escribir-mob');

  // escribir + editar
  ok(await done(ph[0]).isDisabled(), 'pide al menos 3 palabras');
  await ph[1].getByRole('button', { name: 'Give me an idea' }).click();
  ok((await ph[1].locator('textarea').inputValue()).length > 10, 'dame una idea');
  await say(ph[0], 'A dog is on the moon.');
  await burst(ph[0], '07-entrega-mob', 9, 30);
  await ph[0].getByTestId('dd-waiting').waitFor();
  await host.waitForFunction(() => window.__dd.me.progress.length === 1);
  await burst(host, '07-capsula-proj', 3, 120);
  await sleep(SHOTS ? 1500 : 100); await noOverflow(ph[0], 'espera'); await shot(ph[0], '08-espera-mob');
  await ph[0].getByRole('button', { name: 'Edit my answer' }).click();
  await host.waitForFunction(() => window.__dd.me.progress.length === 0);
  ok((await ph[0].locator('textarea').inputValue()) === 'A dog is on the moon.', 'editar conserva el texto');
  await say(ph[0], 'An orange cat is eating a big red pizza.');
  await done(ph[1]).click(); await say(ph[2], 'A girl is waving at the sun on the beach.');

  // dibujar + recargar un teléfono
  await Promise.all(ph.map((p) => waitStep(p, 1)));
  const t1 = await Promise.all(ph.map(task));
  ok(t1.some((t) => t.prompt === 'An orange cat is eating a big red pizza.') && t1.every((t) => t.kind === 'draw'), 'la frase editada es la que se dibuja');
  await ph[2].reload({ waitUntil: 'domcontentloaded' });
  await waitStep(ph[2], 1);
  ok((await task(ph[2])).prompt === t1[2].prompt, 'al recargar vuelve el mismo turno');
  await sleep(SHOTS ? 1000 : 0);
  for (const p of ph) await p.locator('canvas[aria-label="Drawing canvas"]').waitFor();
  await Promise.all(ph.map((p, i) => draw(p, /cat/.test(t1[i].prompt) ? 0 : 1)));
  await noOverflow(ph[0], 'dibujar'); await desk(ph[0], 'dibujar'); await shot(ph[0], '09-dibujar-mob'); await shot(host, '09-turno-proj');
  const box = await ph[0].locator('canvas[aria-label="Drawing canvas"]').boundingBox();
  ok(box.width >= 330 && box.height >= 440, `lienzo grande en el teléfono (${box.width | 0}×${box.height | 0})`);
  const frames = await ph[0].evaluate(async () => { const c = window.__ddfx.cosmos, a = c.frames; await new Promise((r) => setTimeout(r, 400)); return c.frames - a; });
  ok(frames === 0, `el fondo no se redibuja mientras se dibuja (${frames})`);
  await done(ph[0]).click(); await burst(ph[0], '10-entrega-dibujo-mob', 9, 30);
  await done(ph[1]).click(); await done(ph[2]).click();

  // describir
  await Promise.all(ph.map((p) => waitStep(p, 2)));
  for (const p of ph) ok(await p.getByAltText('Drawing to describe').isVisible(), `${p.who} ve el dibujo`);
  await sleep(SHOTS ? 1100 : 0); await noOverflow(ph[0], 'describir'); await shot(ph[0], '11-describir-mob');
  await say(ph[0], 'I think a tiger is driving a small red boat.'); await say(ph[1], 'A happy person says hello to the sun.'); await say(ph[2], 'Somebody is swimming with a yellow ball.');

  // revelación
  await host.getByTestId('dd-reveal').waitFor();
  await burst(host, '12-revela-proj', 7, 60); await burst(ph[0], '12-revela-mob', 2, 60);
  for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) {
    await host.waitForFunction(([a, b]) => { const l = window.__dd.me.album.at(-1); return l?.c === a && l.i === b; }, [c, i]);
    if (c === 0) {
      if (i === 1) await burst(host, '13-dibujo-proj', 8, 70);
      if (SHOTS) await sleep(1300);
      await noOverflow(host, `paso ${i}`); await noOverflow(ph[0], `paso ${i}`);
      await shot(host, `13-paso${i}-proj`); await shot(ph[0], `13-paso${i}-mob`);
      if (i === 2) {
        await host.getByTestId('dd-compare').waitFor(); await burst(host, '14-compara-proj', 5, 90);
        await sleep(SHOTS ? 1500 : 300); await noOverflow(host, 'comparación'); await noOverflow(ph[0], 'comparación');
        await shot(host, '14-compara-proj'); await shot(ph[0], '14-compara-mob');
      }
    }
    await host.getByRole('button', { name: 'Next', exact: true }).click();
  }
  await host.getByTestId('dd-album').waitFor(); await ph[0].getByTestId('dd-album').waitFor();
  await burst(host, '15-final-proj', 4, 120);
  await sleep(SHOTS ? 1800 : 300); await noOverflow(host, 'álbum'); await noOverflow(ph[0], 'álbum');
  await shot(host, '16-album-proj'); await shot(ph[0], '16-album-mob');
  ok((await host.locator('[data-testid=dd-album] li').count()) === 3, 'el álbum tiene los 3 pasos');
  await host.getByRole('button', { name: 'Next story' }).click();
  ok(/Beto's story/.test(await host.getByTestId('dd-album').innerText()), 'el álbum se recorre');
  // la recarga en el final no se queda colgada
  await ph[1].reload({ waitUntil: 'domcontentloaded' });
  await ph[1].getByText('Mission complete!').waitFor();
  await host.getByRole('button', { name: 'Play again' }).click();
  await Promise.all(ph.map((p) => p.waitForFunction(() => window.__ddc?.phase === 'lobby')));
  ok((await host.evaluate(() => window.__dd.host.lobby.size)) === 3, 'otra vez en el lobby con los 3');
  await host.getByRole('button', { name: /^Start/ }).click(); await host.getByTestId('dd-countdown').click();
  await Promise.all(ph.map((p) => waitStep(p, 0)));
  ok(true, 'segunda partida en marcha');
  await Promise.all([host, ...ph].map((p) => p.context().close()));
}

/* ---------------------------------------------------------------- 2. tiempo agotado */
async function timeOut(browser, base) {
  const host = await open(browser, base, 'portátil', 1366, 768);
  const tab = await open(browser, base, 'tableta', 820, 1180, { hasTouch: true });
  if (SHOTS) for (const [p, k] of [[host, 'lap'], [tab, 'tab']]) { await p.go('/doodle'); await p.waitForSelector('.dd-home'); await sleep(2500); await noOverflow(p, 'inicio'); await shot(p, `01-inicio-${k}`); await p.go('/doodle/join/ABCD'); await sleep(1500); await shot(p, `02-unirse-${k}`); }
  const code = await newRoom(host, true, 'Profe');
  await join(tab, code, 'Diego');
  await host.waitForFunction(() => window.__dd.host.lobby.size === 2);
  await host.getByRole('button', { name: 'Fast' }).click();
  await sleep(SHOTS ? 1200 : 0); await noOverflow(host, 'lobby'); await noOverflow(tab, 'lobby');
  await shot(host, '03-lobby-lap'); await shot(tab, '03-lobby-tab');
  await host.getByRole('button', { name: /^Start/ }).click(); await host.getByTestId('dd-countdown').click();
  await waitStep(host, 0); await waitStep(tab, 0);
  await host.locator('textarea').fill('A robot is dancing in the kitchen.');
  await tab.locator('textarea').fill('My uncle has a purple horse and three hats.');
  await sleep(SHOTS ? 1200 : 0); await noOverflow(host, 'escribir'); await noOverflow(tab, 'escribir');
  await shot(host, '06-escribir-lap'); await shot(tab, '06-escribir-tab');
  // nadie pulsa "Done": se acaba el tiempo y se entrega lo escrito (y luego lo dibujado)
  const expire = async (p, s) => { if (FULL) await p.waitForTimeout(Math.max(0, (await task(p)).left - 7000)); else await p.evaluate(() => window.__dd.host.timeUp()); if (FULL && s === 0) await shot(tab, '06-ultimos-segundos-tab'); };
  await expire(host, 0);
  await waitStep(host, 1); await waitStep(tab, 1);
  const a = await task(host), b = await task(tab);
  ok(a.prompt === 'My uncle has a purple horse and three hats.' && b.prompt === 'A robot is dancing in the kitchen.', 'al agotarse el tiempo se entrega lo escrito');
  await draw(host, 1); await sleep(SHOTS ? 900 : 0);
  await noOverflow(host, 'dibujar'); await noOverflow(tab, 'dibujar'); ok((await tab.locator('.dd-board').count()) === 1 && !(await tab.getByTestId('dk').count()), 'la tableta conserva su mesa de siempre'); await shot(host, '09-dibujar-lap'); await shot(tab, '09-dibujar-tab');
  await expire(host, 1);
  await host.getByTestId('dd-reveal').waitFor();
  const v = await host.evaluate(() => window.__dd.host.chains.map((c) => (c.items[1].v ?? 'null').slice(0, 15)));
  ok(v.some((x) => x.startsWith('data:image')) && v.includes('null'), `entrega el dibujo hecho y deja vacío el que no tiene trazos (${v})`);
  await host.getByRole('button', { name: 'Auto' }).click();
  await sleep(SHOTS ? 1800 : 300); await noOverflow(host, 'revelación'); await noOverflow(tab, 'revelación');
  await shot(host, '13-paso0-lap'); await shot(tab, '13-paso0-tab');
  await host.waitForFunction(() => window.__dd.me.album.length >= 2);
  await sleep(1500); await shot(host, '13-paso1-lap'); await shot(tab, '13-paso1-tab');
  await host.getByTestId('dd-compare').waitFor(); await sleep(900); await shot(host, '14-compara-lap'); await shot(tab, '14-compara-tab');
  await host.waitForFunction(() => window.__dd.host.phase === 'end');
  ok(true, 'la revelación automática llega al final');
  await sleep(SHOTS ? 1800 : 200); await noOverflow(host, 'álbum'); await noOverflow(tab, 'álbum'); await shot(host, '16-album-lap'); await shot(tab, '16-album-tab');
  await Promise.all([host, tab].map((p) => p.context().close()));
}

/* ---------------------------------------------------------------- 3. movimiento reducido y limpieza */
async function calm(browser, base) {
  const p = await open(browser, base, 'reducido', 390, 844, { ...PHONE, calm: true });
  await p.go('/doodle'); await p.waitForSelector('.dd-home');
  const f = () => p.evaluate(() => window.__ddfx.cosmos.frames);
  await sleep(500); const a = await f(); await sleep(700);
  ok((await f()) === a, 'movimiento reducido: el cielo queda quieto');
  await p.getByRole('button', { name: 'Join with a code' }).click();
  ok(!(await p.evaluate(() => window.__ddfx.overlayBusy())), 'movimiento reducido: sin apertura');
  await p.getByLabel('Room code').waitFor(); await noOverflow(p, 'unirse'); await shot(p, '02-unirse-mob');
  await p.go('/doodle/create'); await p.getByLabel('Your name').waitFor(); await noOverflow(p, 'crear'); await shot(p, '02-crear-mob');
  await p.getByRole('link', { name: 'Back' }).click(); await p.waitForSelector('.dd-home');
  await p.getByRole('button', { name: 'ES', exact: true }).click(); await p.getByRole('button', { name: 'Crear sala' }).waitFor(); await noOverflow(p, 'inicio en español');
  ok(true, 'cambia a español'); await p.getByRole('button', { name: 'EN', exact: true }).click();
  await p.evaluate(() => { window.__sky = window.__ddfx.cosmos; });
  await p.getByRole('link', { name: 'Back' }).click(); await p.waitForFunction(() => !document.querySelector('.dd-root'));
  ok(await p.evaluate(() => window.__sky.raf === 0 && window.__sky.base.width === 0), 'al salir se libera el fondo');
  await p.context().close();
}

/* ---------------------------------------------------------------- 4. llegar tarde y más rondas */
async function late(browser, base) {
  const host = await open(browser, base, 'proyector tarde', 1366, 768);
  const [ana, beto, caro, dani] = await Promise.all(['Ana', 'Beto', 'Caro', 'Dani'].map((n) => open(browser, base, `${n} tarde`, 390, 844, PHONE)));
  const code = await newRoom(host, false);
  await join(ana, code, 'Ana'); await join(beto, code, 'Beto');
  await host.waitForFunction(() => window.__dd.host.lobby.size === 2);
  await host.getByRole('button', { name: 'Slow' }).click();
  await host.getByRole('button', { name: /^Start/ }).click(); await host.getByTestId('dd-countdown').click();
  await waitStep(ana, 0); await waitStep(beto, 0);
  const enter = async (p, name) => { await p.go(`/doodle/join/${code}`); await p.getByLabel('Your name').fill(name); await p.getByRole('button', { name: 'Join!' }).filter({ visible: true }).click(); };
  const music = () => host.evaluate(() => { const d = window.__band.debug(), w = d.wants.find((x) => x.cue === 'd_hurry'); return { playing: d.playing, off: w ? Math.round(w.at - (performance.now() + window.__dd.host.endsAt - Date.now() - 10000)) : null }; });
  const onTime = async (cue, m) => { const x = await music(); ok(x.playing === cue && x.off !== null && Math.abs(x.off) < 25, `${m}: la música sigue a tiempo (${JSON.stringify(x)})`); };

  await sleep(900); await noOverflow(host, 'consola en juego'); await shot(host, '20-consola-lap');
  await host.getByRole('button', { name: 'Add players' }).click(); await host.getByTestId('dd-add').waitFor();
  await sleep(400); await noOverflow(host, 'agregar jugadores'); await shot(host, '21-agregar-lap');
  ok((await host.getByTestId('dd-add').innerText()).includes('/doodle'), 'la tarjeta dice a dónde entrar');
  await host.getByTestId('dd-add').getByRole('button', { name: 'Show the QR full screen' }).click(); await sleep(300);
  const qr = await host.locator('[role=dialog] svg[aria-label^="QR"]').last().boundingBox();
  ok(qr.width > 400, `el QR se abre en grande sobre la tarjeta (${qr.width | 0} px)`); await shot(host, '21-qr-lap');
  await host.locator('.fixed[role=dialog]').getByRole('button', { name: 'Close' }).click();
  await host.getByTestId('dd-add').getByRole('button', { name: 'Done' }).click();
  ok(!(await host.getByTestId('dd-add').count()), 'la tarjeta se cierra');

  // entra mientras escriben: escribe su propia historia
  await enter(caro, 'Caro'); await waitStep(caro, 0); await host.getByTestId('dd-arrival').waitFor();
  await sleep(300); await noOverflow(host, 'llega Caro'); await shot(host, '22-llega-lap'); await shot(caro, '22-llega-mob');
  await onTime('d_write', 'entra Caro');
  await host.getByRole('button', { name: 'Add a round' }).click();
  await ana.waitForFunction(() => window.__ddc.task.steps === 3); ok(true, 'agregar una ronda llega a los celulares');
  await say(ana, 'A cat is driving a red bus.'); await say(beto, 'Two birds are playing chess.'); await say(caro, 'My uncle is cooking a shoe.');
  // entra sin tiempo: mira, y juega en la siguiente
  await Promise.all([ana, beto, caro].map((p) => waitStep(p, 1)));
  await host.evaluate(() => { const h = window.__dd.host; h.real = h.endsAt; h.endsAt = Date.now() + 9000; });
  await enter(dani, 'Dani'); await dani.getByTestId('dd-queued').waitFor(); await host.evaluate(() => { const h = window.__dd.host; h.endsAt = h.real; });
  await sleep(700); await noOverflow(dani, 'espera su turno'); await shot(dani, '23-espera-turno-mob'); await shot(host, '23-llega-dani-lap');
  await onTime('d_draw', 'entra Dani');
  // Beto pierde el celular y vuelve desde otro
  await draw(ana, 0); await draw(caro, 1); await done(ana).click();
  await beto.context().close();
  const beto2 = await open(browser, base, 'Beto otra vez', 390, 844, PHONE);
  await sleep(300); await enter(beto2, 'beto'); await beto2.getByTestId('dd-same').waitFor();
  await sleep(700); await noOverflow(beto2, '¿eres tú?'); await shot(beto2, '24-eres-tu-mob');
  await beto2.getByRole('button', { name: 'Yes, it’s me' }).click(); await waitStep(beto2, 1);
  ok(await host.evaluate(() => window.__dd.host.order.length === 3 && window.__dd.host.lobby.size === 4), 'vuelve a su lugar sin duplicarse');
  await done(caro).click(); await draw(beto2, 0); await done(beto2).click();
  const all = [ana, beto2, caro, dani];
  await Promise.all(all.map((p) => waitStep(p, 2))); ok((await task(dani)).kind === 'describe', 'Dani juega desde la ronda siguiente');
  await sleep(SHOTS ? 900 : 0); await shot(host, '25-turno-4-lap'); await shot(dani, '25-describe-mob');
  for (const [i, p] of all.entries()) await say(p, `I think number ${i} is a funny picture.`);
  await host.getByTestId('dd-reveal').waitFor();
  for (let i = 0; i < 40 && (await host.evaluate(() => window.__dd.host.phase)) !== 'end'; i++) {
    const at = await host.evaluate(() => { const h = window.__dd.host, c = h.chains[h.rc]; return { from: c.from, ri: h.ri, i: window.__dd.me.album.at(-1).i }; });
    if (at.from !== undefined && at.ri === at.from) { await sleep(1300); ok(at.i === at.from, 'la copia empieza donde se separa'); ok(/\+ Dani's story/.test(await host.getByTestId('dd-reveal').innerText()), 'y lleva los dos nombres'); await noOverflow(host, 'copia'); await noOverflow(ana, 'copia'); await shot(host, '26-copia-lap'); await shot(ana, '26-copia-mob'); }
    await host.getByRole('button', { name: 'Next', exact: true }).click(); await sleep(120);
  }
  await host.getByTestId('dd-album').waitFor(); await sleep(900); await noOverflow(host, 'final'); await shot(host, '27-final-lap');
  const stories = await host.evaluate(() => new Set(window.__dd.me.album.map((a) => a.c)).size);
  // otra ronda desde el final, sin volver a la sala
  await host.getByRole('button', { name: 'Another round' }).click(); await host.getByTestId('dd-countdown').waitFor(); await sleep(400);
  ok((await music()).playing === null, 'la cuenta atrás suena sola'); await host.getByTestId('dd-countdown').click();
  await Promise.all(all.map((p) => waitStep(p, 0))); await onTime('d_write', 'otra ronda');
  ok(await host.evaluate(() => window.__dd.host.order.length === 4 && window.__dd.host.steps === 4), 'otra ronda con los cuatro');
  for (let s = 0; s < 4; s++) { await Promise.all(all.map((p) => waitStep(p, s))); for (const p of all) await p.evaluate(() => { const c = window.__ddc; c.submit(c.task.kind === 'draw' ? null : 'A second round is always fun.'); }); }
  await host.getByTestId('dd-reveal').waitFor();
  await host.evaluate(() => { const h = window.__dd.host; while (h.phase === 'reveal') h.next(); });
  await host.getByTestId('dd-album').waitFor(); await host.waitForFunction((n) => new Set(window.__dd.me.album.map((a) => a.c)).size === n + 4, stories); ok(true, 'el álbum conserva la primera ronda');
  await sleep(900); await noOverflow(host, 'álbum de dos rondas'); await noOverflow(ana, 'álbum de dos rondas'); await shot(host, '28-album-2-lap'); await shot(ana, '28-album-2-mob');
  await Promise.all([host, ...all].map((p) => p.context().close()));
}

/** Formas: con el dedo en un celular pequeño y con ratón en el portátil del profe, hasta el álbum. */
async function shapes(browser, base) {
  const host = await open(browser, base, 'profe formas', 1366, 768), ana = await open(browser, base, 'Ana formas', 360, 640, PHONE);
  const code = await newRoom(host, true, 'Profe'); await join(ana, code, 'Ana');
  await host.waitForFunction(() => window.__dd.host.lobby.size === 2); await host.getByRole('button', { name: 'Slow' }).click();
  await host.evaluate(() => { const g = window.__dd.host; g.start('slow', 3); g.addSteps(1); });
  await waitStep(host, 0); await waitStep(ana, 0); await say(host, 'A house is next to a big tree.'); await say(ana, 'The sun is over the mountain.');
  await waitStep(host, 1); await waitStep(ana, 1); await host.evaluate(() => { const g = window.__dd.host; clearTimeout(g.timer); g.endsAt = Date.now() + 600_000; }); await sleep(900); // sin apuro
  const ink = (p, x, y) => p.evaluate(([X, Y]) => { const c = document.querySelectorAll('.dd-board canvas,.dk canvas')[1]; return [...c.getContext('2d').getImageData(Math.round((X / 1000) * c.width), Math.round((Y / 750) * c.height), 1, 1).data].join(); }, [x, y]);
  for (const p of [ana, host]) {
    const who = p === ana ? 'celular' : 'pc', touch = p === ana, cv = p.locator('canvas[aria-label="Drawing canvas"]'), cdp = await p.context().newCDPSession(p);
    await noOverflow(p, 'herramientas de formas');
    if (touch) {
      const m = await desk(p, 'barra cerrada'); ok(Math.abs(m.w / m.h - 0.75) < 0.01, `formas celular: hoja parada (${m.w | 0}×${m.h | 0}; antes 316×237: ${((m.w * m.h) / (316 * 237)).toFixed(2)} veces)`); console.log(`  360×640: hoja ${m.w | 0}×${m.h | 0}`); await shot(p, '29-mesa');
      await p.getByRole('button', { name: 'All tools' }).click(); await sleep(350); await shot(p, '29-barra-abierta'); await noOverflow(p, 'todas las herramientas');
      const o = await desk(p, 'barra abierta'), count = await p.getByTestId('dk-panel').getByRole('button').count(); ok(count === 3 + 5 + 4 + 7 + 3 + 10 + 30, `formas celular: están todas las herramientas (${count})`);
      await p.getByRole('button', { name: 'Fewer tools' }).click(); ok(!(await p.getByTestId('dk-panel').count()) && o.w === m.w && o.h === m.h, 'formas celular: se minimiza y la hoja no se mueve');
      await p.setViewportSize({ width: 844, height: 390 }); await sleep(500); const f = await desk(p, 'acostado en blanco'); ok(Math.abs(f.w / f.h - 1.778) < 0.02, `formas celular: acostado, hoja ancha (${f.w | 0}×${f.h | 0})`); await noOverflow(p, 'acostado'); await shot(p, '29-acostado'); await p.setViewportSize({ width: 360, height: 640 }); await sleep(500);
    }
    const small = touch ? [true, true] : await p.evaluate(() => [...document.querySelectorAll('.dd-board [aria-label="Filled shapes"], .dd-board [aria-label^="Triangle"]')].map((e) => { const r = e.getBoundingClientRect(), q = document.querySelector('.dd-board').getBoundingClientRect(); return r.width >= 42 && r.height >= 42 && r.right <= q.right && r.left >= q.left; }));
    ok(small.length === 2 && small.every(Boolean), `formas ${who}: los botones caben en el panel (${small})`);
    const NAME = { 'Grosor 10': 'Size 2', Ellipse: 'Circle' }, key = async (re) => { if (touch) { const n = re.source.replace(/[$^]/g, ''); return deskKey(p, NAME[n] ?? n); } await p.locator('.dd-board').getByRole('button', { name: re }).click(); };
    const at = async (x, y) => { const b = await cv.boundingBox(); return { x: b.x + (b.width * x) / 1000, y: b.y + (b.height * y) / 750, id: 1 }; };
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const drag = async (a, z, mid) => {
      if (touch) await fold(p);
      const f = await at(...a), g = await at(...z), step = (i) => ({ x: f.x + ((g.x - f.x) * i) / 5, y: f.y + ((g.y - f.y) * i) / 5, id: 1 });
      if (touch) { await send('touchStart', [f]); for (let i = 1; i <= 5; i++) await send('touchMove', [step(i)]); await mid?.(); await send('touchEnd', []); }
      else { await p.mouse.move(f.x, f.y); await p.mouse.down(); for (let i = 1; i <= 5; i++) await p.mouse.move(step(i).x, step(i).y); await mid?.(); await p.mouse.up(); }
      await sleep(60);
    };
    const tap = async (x, y) => { if (touch) await fold(p); const q = await at(x, y); if (touch) await p.touchscreen.tap(q.x, q.y); else await p.mouse.click(q.x, q.y); await sleep(60); };
    const is = async (x, y, rgb, m) => { const v = await ink(p, x, y); ok(rgb ? v === `${rgb},255` : v.endsWith(',0'), `formas ${who}: ${m} (${v})`); };

    await key(/^Grosor 10$/); await key(/^Color Blue$/); await key(/^Rectangle/);
    if (!touch) ok((await p.getByRole('button', { name: 'Grosor 10', exact: true }).getAttribute('aria-pressed')) === 'true', `formas ${who}: conserva el grosor elegido`);
    await drag([150, 360], [450, 640], async () => { const seen = await p.evaluate(() => { const c = document.querySelector('canvas[aria-label="Drawing canvas"]'); return c.getContext('2d').getImageData(Math.round(0.15 * c.width), Math.round((500 / 750) * c.height), 1, 1).data[3]; }); ok(seen === 255 && (await ink(p, 150, 500)).endsWith(',0'), `formas ${who}: vista previa mientras se arrastra`); await shot(p, `30-formas-previa-${who}`); });
    await is(150, 500, '30,136,229', 'rectángulo azul donde se arrastró'); await is(300, 500, null, 'por dentro vacío');
    await key(/^Color Red$/); await key(/^Filled shapes$/); await key(/^Triangle/); await drag([110, 360], [490, 180]); await is(300, 320, '229,57,53', 'triángulo rojo relleno');
    await key(/^Color Yellow$/); await key(/^Ellipse/); await tap(800, 130); await is(800, 130, '253,216,53', 'un toque pone un círculo');
    await key(/^Star/); await tap(640, 160); await key(/^Undo/); await is(640, 160, null, 'deshacer quita la forma entera');
    await key(/^Color Green$/); await key(/^Filled shapes$/); await key(/^Line/); await drag([60, 660], [940, 668]); await is(500, 660, '67,160,71', 'línea casi recta, queda recta');
    await key(/^Arrow/); await drag([600, 420], [760, 300]);
    await key(/^Fill bucket/); await key(/^Color Pink$/); await tap(300, 500); await is(300, 500, '216,27,96', 'el balde llena el rectángulo'); await is(550, 560, null, 'y no se sale');
    await key(/^Pencil/); await drag([600, 500], [900, 560]);
    if (SHOTS) { await noOverflow(p, 'dibujo con formas'); await shot(p, `31-formas-${who}`);  }
    if (touch) for (const [w, h] of [[390, 844], [844, 390], [360, 560]]) { await p.setViewportSize({ width: w, height: h }); await sleep(500); await noOverflow(p, `formas ${w}`); const m = await desk(p, `${w}×${h}`); console.log(`  ${w}×${h}: hoja ${m.w | 0}×${m.h | 0}`); ok(Math.abs(m.w / m.h - 0.75) < 0.01, `formas ${w}×${h}: la misma hoja`); await is(300, 320, '229,57,53', `el dibujo sigue entero a ${w}×${h}`); await shot(p, `32-formas-${w}x${h}`); }
    if (touch) await p.setViewportSize({ width: 360, height: 640 });
  }
  await done(ana).click(); await done(host).click();
  await waitStep(host, 2); await waitStep(ana, 2);
  /** Color de un punto en la imagen que recibió otra persona. */
  const img = (p) => p.evaluate(async () => { const i = new Image(); i.src = (window.__ddc ?? window.__dd.me).task.prompt; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); if (window.__dd && Math.abs(c.width / c.height - 0.75) > 0.01) return [[0, 0, 0]]; return [[800, 130], [300, 320], [300, 500], [550, 560]].map(([x, y]) => [...g.getImageData(Math.round((x / 1000) * c.width), Math.round((y / 750) * c.height), 1, 1).data].slice(0, 3)); });
  for (const p of [ana, host]) { const v = await img(p); ok([[253, 216, 53], [229, 57, 53], [216, 27, 96], [255, 255, 255]].every((q, i) => q.every((k, j) => Math.abs(k - v[i][j]) < 22)), `${p.who}: las formas llegan a quien describe (${JSON.stringify(v)})`); }
  await sleep(600); await shot(ana, '33-formas-describe');
  await say(ana, 'A blue house is under the sun.'); await say(host, 'There is a house in the grass.');
  await host.getByTestId('dd-reveal').waitFor(); await host.evaluate(() => { const g = window.__dd.host; while (g.phase === 'reveal') g.next(); });
  await host.getByTestId('dd-album').waitFor(); await sleep(1500); await noOverflow(host, 'álbum con formas'); await shot(host, '34-formas-album');
  ok((await host.evaluate(() => window.__dd.me.album.filter((a) => a.kind === 'draw' && a.v).length)) >= 2, 'formas: el álbum guarda los dibujos');
  await Promise.all([host, ana].map((p) => p.context().close()));
}

/** La consola en español (los textos más largos): una fila en portátil y proyector, y nada fuera en un celular. */
async function bars(browser, base) {
  for (const [w, hh] of [[1920, 1080], [1366, 768], [1024, 768], [390, 844]]) {
    const h = await open(browser, base, `consola ${w}`, w, hh);
    await h.addInitScript(() => localStorage.setItem('games:lang', 'es'));
    await h.go('/doodle/create'); await h.getByLabel('Tu nombre').fill('Profe'); await h.getByRole('button', { name: 'Crear sala' }).filter({ visible: true }).click();
    await h.waitForFunction(() => window.__dd?.host.relay.status === 'open' && window.__dd.host.lobby.size === 1);
    await h.evaluate(() => { const g = window.__dd.host; ['Ana', 'Beto', 'Cata'].forEach((name, i) => g.lobby.set('q' + i, { peer: 'q' + i, name, av: i * 999 })); g.start('slow', 3); });
    const row = async (m) => { await sleep(1200); await noOverflow(h, m); const b = await h.getByTestId('dd-console').boundingBox(); if (w > 1300) ok(b.height < 70, `consola ${w} ${m}: una sola fila (${b.height | 0} px)`); await shot(h, `consola-${w}-${m}`); };
    await row('escribir');
    if (w === 390) { await h.getByRole('button', { name: 'Agregar jugadores' }).click(); await row('agregar'); await h.keyboard.press('Escape'); }
    await h.evaluate(() => { const g = window.__dd.host; g.gone = new Set(['q0', 'q1', 'q2']); g.closeStep(); g.closeStep(); g.closeStep(); }); await row('revela');
    await h.evaluate(() => { const g = window.__dd.host; g.gone.clear(); while (g.phase === 'reveal') g.next(); }); await row('final');
    await h.context().close();
  }
}

const t = Date.now();
const base = await start();
const browser = await launch();
try {
  const r = await Promise.allSettled([fullGame, timeOut, calm, late, shapes, bars].filter((f) => !ONLY || ONLY.includes(f.name)).map((f) => f(browser, base)));
  r.forEach((x, i) => { if (x.status === 'rejected') ok(false, `caso ${i + 1}: ${String(x.reason?.stack ?? x.reason).slice(0, 700)}`); });
  ok(errors.length === 0, `0 errores de consola\n   ${errors.slice(0, 8).join('\n   ')}`);
} finally { await browser.close(); await stop(); }
console.log(`Pass the Doodle: ok ${pass}, fail ${fail} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
process.exit(fail ? 1 : 0);
