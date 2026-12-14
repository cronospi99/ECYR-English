#!/usr/bin/env node
/**
 * Taxi Rush LIVE — prueba en navegador (Playwright + Chromium preinstalado, SwiftShader).
 *   node scripts/test-taxi-live.mjs          (arranca Vite y el relay local `npm run relay` si no están)
 *   TAXI_URL=http://localhost:5173 node scripts/test-taxi-live.mjs   (usa un servidor ya arrancado)
 *   TAXI_SHOTS=/ruta/capturas node scripts/test-taxi-live.mjs        (capturas, deviceScaleFactor 2)
 *
 * Flujo: el profe (Chromium de escritorio) abre /taxi/class → /taxi/host, aparece el QR con el enlace
 * /taxi/join/CODE; entran 3 alumnos (1 navegador real en viewport móvil con el iframe de Taxi Rush y 2
 * simulados por WebSocket contra el relay); aparecen en el lobby; el profe inicia una sesión de 2 rondas;
 * el marcador en vivo recibe estado; un alumno simulado se reconecta a mitad de ronda (recupera la ronda
 * con el tiempo restante y su dinero) y el móvil real recarga la página (el iframe recibe la ronda de
 * nuevo); termina la ronda 1 (resultados), pasa a la 2, termina y llega al podio. 0 errores de consola.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let { chromium } = require('playwright');
/** El Playwright del proyecto puede pedir un Chromium que no está instalado: se usa el global de /opt/node-tools. */
async function launch() {
  try { return await chromium.launch({ args: ARGS }); } catch (e) {
    if (!/Executable doesn't exist/.test(String(e))) throw e;
    ({ chromium } = require('/opt/node-tools/node_modules/playwright'));
    return chromium.launch({ args: ARGS });
  }
}
const WebSocket = require('ws');

const SHOTS = process.env.TAXI_SHOTS || path.join(os.tmpdir(), 'taxi-live');
fs.mkdirSync(SHOTS, { recursive: true });
const procs = [];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
const stop = () => { for (const p of procs) { try { p.kill(); } catch { /* ignore */ } } };
process.on('exit', stop);

async function startServers() {
  let base = process.env.TAXI_URL;
  if (!base) {
    const port = 5392;
    if (!(await portBusy(port))) {
      const p = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
      procs.push(p);
      for (let i = 0; i < 160 && !(await portBusy(port)); i++) await sleep(250);
    }
    base = `http://localhost:${port}`;
  }
  if (!(await portBusy(8787))) {
    const r = spawn(process.execPath, [path.join(ROOT, 'scripts/relay-dev.mjs')], { cwd: ROOT, stdio: 'pipe' });
    procs.push(r);
    for (let i = 0; i < 40 && !(await portBusy(8787)); i++) await sleep(150);
  }
  return base;
}

const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const errors = [];
async function newPage(browser, label, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...opts });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/supabase|Failed to load resource|ERR_|net::|fonts\.g/i.test(t)) return; // red bloqueada (sin conexión en CI)
    errors.push(`[${label}] ${t}`);
  });
  page.on('pageerror', (e) => errors.push(`[${label}] ${String(e.stack || e)}`));
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const frameOf = (page) => page.frames().find((f) => f.url().includes('/modules/da-world/taxi.html'));

/** Un alumno simulado: habla el protocolo del relay como el navegador real. */
function sim(code, id, name, color, rate) {
  const s = { id, name, money: 0, delivered: 0, go: null, goes: [], res: null, pod: null, pub: null, fin: false, ws: null, timer: null, rate };
  const send = (d, volatile) => { if (s.ws?.readyState === WebSocket.OPEN) s.ws.send(JSON.stringify({ t: 'host', d })); void volatile; };
  s.send = send;
  s.connect = (fresh = true) => new Promise((res) => {
    const ws = new WebSocket(`ws://localhost:8787/room/${code}?id=${id}&role=player`);
    s.ws = ws;
    ws.on('open', () => { send({ k: 'hi', name, color, fresh }); res(); });
    ws.on('message', (raw) => {
      const e = JSON.parse(String(raw));
      if (!e.f?.startsWith('host-')) return;
      const d = e.d;
      if (d.k === 'pub') s.pub = d.st;
      else if (d.k === 'go') { s.go = d.cfg; s.goes.push(d.cfg); s.fin = false; if (d.cfg.base) { s.money = d.cfg.base.m; s.delivered = d.cfg.base.d; } else { s.money = 0; s.delivered = 0; } s.drive(); }
      else if (d.k === 'res') { s.res = d.rows; clearInterval(s.timer); }
      else if (d.k === 'pod') s.pod = d.totals;
      else if (d.k === 'end' && !s.fin) s.finish();
    });
  });
  s.drive = () => {
    clearInterval(s.timer);
    s.timer = setInterval(() => {
      s.money += s.rate; s.delivered = Math.floor(s.money / 40);
      send({ k: 'st', r: s.go.r, s: [s.money, s.delivered, Math.floor(s.delivered * 1.5), s.delivered * 2] });
    }, 1000);
  };
  s.finish = () => {
    clearInterval(s.timer); s.fin = true;
    send({ k: 'fin', r: s.go.r, m: s.money, d: s.delivered, c: Math.floor(s.delivered * 1.5), a: s.delivered * 2 });
  };
  s.close = () => { clearInterval(s.timer); try { s.ws?.close(); } catch { /* */ } };
  return s;
}

async function main() {
  const base = await startServers();
  console.log('servidor', base);
  const browser = await launch();
  const sims = [];
  try {
    // ── 1. el profe: pantalla de clase y proyector ──
    const host = await newPage(browser, 'profe');
    const hp = host.page;
    await hp.goto(`${base}/taxi/class`);
    await hp.getByRole('link', { name: /teacher|profe/i }).waitFor();
    ok(await hp.getByRole('link', { name: /join with a code|unirme con código/i }).count() === 1, 'pantalla de clase con "Soy el profe" y "Unirme con código"');
    await sleep(600);
    await shot(hp, '1-clase-profe');
    await hp.getByRole('link', { name: /teacher|profe/i }).click();
    await hp.waitForSelector('[data-testid="host-code"]');
    const code = (await hp.locator('[data-testid="host-code"]').first().textContent()).trim();
    ok(/^[A-Z0-9]{4,8}$/.test(code), `sala creada con código ${code}`);
    const link = (await hp.locator('[data-testid="join-link"]').textContent()).trim();
    ok(link === `${base}/taxi/join/${code}`, `enlace de unión correcto (${link})`);
    const qrLabels = await hp.locator('svg[role="img"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    ok(qrLabels.some((l) => l === `QR: ${base}/taxi/join/${code}`), 'el QR codifica el enlace /taxi/join/CODE');
    await hp.waitForFunction(() => window.__txh?.net === 'open', null, { timeout: 15000 });
    ok(true, 'el proyector está conectado al relay');

    // ── 2. alumnos: 2 simulados + 1 móvil real ──
    const A = sim(code, 'simA0001', 'Ana Sim', '#e8384f', 9); sims.push(A);
    const B = sim(code, 'simB0002', 'Beto Sim', '#2f7de1', 5); sims.push(B);
    await A.connect(); await B.connect();

    const phone = await newPage(browser, 'móvil', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const pp = phone.page;
    await pp.goto(`${base}/taxi/join/${code}`);
    await pp.waitForSelector('#tx-name');
    ok((await pp.inputValue('#tx-code')) === code, 'el enlace del QR rellena el código en el móvil');
    await pp.fill('#tx-name', 'Mia Móvil');
    await pp.locator('[role="radio"]').nth(2).click();
    await sleep(300);
    await shot(pp, '6-movil-join');
    await pp.getByRole('button', { name: /join!|entrar/i }).click();
    await pp.waitForURL(`**/taxi/live/${code}`);
    await hp.waitForFunction(() => document.querySelectorAll('[data-testid="student-chip"]').length >= 3, null, { timeout: 30000 });
    const chips = await hp.locator('[data-testid="student-chip"]').allTextContents();
    ok(chips.length === 3 && chips.some((c) => c.includes('Mia Móvil')) && chips.some((c) => c.includes('Ana Sim')), `3 alumnos en el lobby: ${chips.join(' | ')}`);
    await sleep(500);
    await shot(hp, '2-proyector-lobby');
    // el iframe de Taxi carga y espera al profe
    await pp.waitForSelector('iframe', { timeout: 30000 });
    let fr;
    for (let i = 0; i < 480 && !(fr = frameOf(pp)); i++) await sleep(250);
    ok(!!fr && fr.url().includes('live=1'), 'el móvil carga el módulo Taxi Rush en modo live (iframe)');
    await fr.waitForSelector('.tx-livewait', { timeout: 300000 });
    ok(true, 'el taxi del alumno espera al profe en la sala de espera');
    await sleep(1200);
    await shot(pp, '7-movil-espera');

    // ── 3. el profe inicia (rondas de 2 min para la prueba, 2 rondas; las cierra el botón "End round") ──
    await hp.evaluate(() => { window.__txh.configure({ minutes: 2, rounds: 2 }); });
    await hp.getByTestId('start').click();
    await hp.waitForSelector('[data-testid="scoreboard"]');
    ok(true, 'el proyector pasa a la ronda con marcador en vivo');
    await sleep(1500);
    ok(A.go?.r === 1 && A.go.secs === 120 && A.go.roster.length === 3 && A.go.rounds === 2, `los simulados reciben "go" (ronda ${A.go?.round}/${A.go?.rounds}, ${A.go?.secs} s, roster ${A.go?.roster?.length})`);
    // el móvil: el iframe arranca la ronda
    await fr.waitForSelector('#txEarn', { timeout: 300000 });
    ok(true, 'el taxi del móvil arranca la ronda (HUD con dinero)');
    // el móvil real conduce un poco: acelerar con el teclado
    await pp.keyboard.down('w');
    await sleep(6000);
    await shot(pp, '8-movil-jugando');
    // marcador: los simulados suben
    const rows = await hp.locator('[data-testid="score-row"]').allTextContents();
    ok(rows.length === 3, `marcador con 3 filas: ${rows.map((r) => r.replace(/\s+/g, ' ')).join(' | ')}`);
    ok(/Ana Sim/.test(rows[0] || ''), 'el marcador ordena por dinero (Ana Sim primera)');
    await shot(hp, '3-proyector-marcador');

    // ── 4. reconexión: Beto cae y vuelve; el móvil recarga la página ──
    const moneyBefore = B.money;
    B.ws.close(); clearInterval(B.timer);
    await sleep(700);
    const nGo = B.goes.length;
    await B.connect(true);
    for (let i = 0; i < 40 && B.goes.length === nGo; i++) await sleep(100);
    const back = B.goes[B.goes.length - 1];
    ok(B.goes.length === nGo + 1 && back.r === 1 && back.left < back.secs && back.base && back.base.m >= moneyBefore - B.rate, `reconexión de un alumno: recupera la ronda ${back.r} con ${back.left}/${back.secs} s y $${back.base?.m}`);
    await pp.keyboard.up('w');
    await pp.reload();
    await pp.waitForSelector('iframe', { timeout: 30000 });
    for (let i = 0; i < 480 && !(fr = frameOf(pp)); i++) await sleep(250);
    await fr.waitForSelector('#txEarn', { timeout: 300000 });
    ok(true, 'el móvil recarga la página y el iframe recibe de nuevo la ronda en curso');
    let clockTxt = '';
    for (let i = 0; i < 50 && !/⏱ \d:\d\d/.test(clockTxt); i++) { clockTxt = (await fr.locator('#txClock').textContent()) || ''; await sleep(200); }
    const [, cm, cs] = /⏱ (\d):(\d\d)/.exec(clockTxt) || [];
    const clockSecs = Number(cm) * 60 + Number(cs);
    ok(clockSecs > 5 && clockSecs < 123, `el reloj de la ronda sigue contando desde donde iba (${clockTxt}, no desde 2:00 de nuevo)`);
    await hp.waitForFunction(() => document.querySelectorAll('[data-testid="score-row"]').length === 3, null, { timeout: 5000 });

    // ── 5. el profe cierra la ronda 1 → resultados ──
    await hp.getByRole('button', { name: /end round|terminar ronda/i }).click();
    await hp.waitForSelector('[data-testid="results"]', { timeout: 120000 });
    await hp.evaluate(() => window.__txh.hold()); // (sin avance automático mientras se hacen las capturas)
    const res1 = await hp.locator('[data-testid="results"]').textContent();
    ok(/Ana Sim/.test(res1) && /Beto Sim/.test(res1) && /Mia Móvil/.test(res1), 'resultados de la ronda 1 con los 3 alumnos');
    ok(A.res?.length === 3 && A.res[0].name === 'Ana Sim' && A.res[0].place === 1, 'los alumnos reciben "res" con el puesto');
    await sleep(800);
    await shot(hp, '4-proyector-resultados');
    try { await pp.waitForSelector('text=/Next round|Siguiente ronda/', { timeout: 20000 }); } catch (e) {
      await shot(pp, 'fail-movil-resultados'); console.log('   móvil:', (await pp.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300)); throw e;
    }
    await shot(pp, '9-movil-resultados');

    // ── 6. ronda 2 y podio ──
    A.res = null;
    await hp.evaluate(() => window.__txh.next());
    for (let i = 0; i < 60 && !(A.go?.r === 2); i++) await sleep(150);
    ok(A.go?.r === 2 && A.go.round === 2, 'la ronda 2 arranca (go r=2, ronda 2/2)');
    await fr.waitForSelector('#txEarn', { timeout: 300000 });
    await sleep(4000);
    await hp.getByRole('button', { name: /end round|terminar ronda/i }).click();
    await hp.waitForSelector('[data-testid="results"]', { timeout: 60000 });
    ok(A.res?.length === 3, 'resultados de la ronda 2');
    await hp.evaluate(() => window.__txh.next());
    await hp.waitForSelector('[data-testid="podium"]', { timeout: 20000 });
    await sleep(1800);
    const pod = await hp.locator('[data-testid="podium"]').textContent();
    ok(/Ana Sim/.test(pod) && /CLASS PODIUM|PODIO/.test(pod), 'podio final con los totales sumados');
    ok(A.pod && Object.keys(A.pod).length >= 3 && A.pod[A.id] > B.pod[B.id], `los alumnos reciben "pod" con los totales (Ana $${A.pod?.[A.id]} > Beto $${B.pod?.[B.id]})`);
    await shot(hp, '5-proyector-podio');
    await pp.waitForSelector('text=/CLASS PODIUM|PODIO DE LA CLASE/', { timeout: 20000 });
    await shot(pp, '10-movil-podio');

    // ── 7. de vuelta al lobby ──
    await hp.getByRole('button', { name: /new session|nueva sesión/i }).click();
    await hp.waitForSelector('[data-testid="start"]');
    ok(true, 'el profe vuelve al lobby para otra sesión');
    await host.ctx.close(); await phone.ctx.close();

    // ── 8. Racers Live sigue cargando (la UI común se extrajo a LiveKit) ──
    for (const route of ['/racers/class', '/racers/join']) {
      const r = await newPage(browser, 'racers' + route);
      await r.page.goto(base + route);
      await sleep(2500);
      ok(await r.page.locator('.rc-root').count() >= 1, `Racers ${route} carga`);
      await r.ctx.close();
    }
    const rh = await newPage(browser, 'racers/host');
    await rh.page.goto(`${base}/racers/host`);
    await rh.page.waitForFunction(() => document.querySelector('.rc-root') && /code|código/i.test(document.body.innerText), null, { timeout: 120000 });
    ok(true, 'Racers /racers/host carga con QR y código');
    await rh.ctx.close();

    ok(errors.length === 0, `0 errores de consola${errors.length ? ': ' + errors.slice(0, 6).join(' || ') : ''}`);
  } finally {
    sims.forEach((s) => s.close());
    await browser.close();
    stop();
  }
  console.log(`\n${pass} ok, ${fail} fallos. Capturas en ${SHOTS}`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); stop(); process.exit(1); });
