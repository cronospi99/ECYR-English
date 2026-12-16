#!/usr/bin/env node
/**
 * "Find Them! · Realistic people" (personajes Rocketbox) — prueba en navegador (Playwright + Chromium, SwiftShader).
 *   node scripts/test-find-them-realistic.mjs                 (arranca Vite si hace falta)
 *   RB_URL=http://localhost:5393 node scripts/test-find-them-realistic.mjs
 *
 * Para cada backend (WebGPU y WebGL2 con ?webgl=1) y tamaño (1440×900 y 390×844):
 * 0 errores de consola; los 4 personajes en cámara; costo real de los personajes ≤ 12 draw calls y ≤ 40k
 * triángulos (fotograma con y sin ellos); tocar al correcto y a uno equivocado; capturas en
 * .cache/rocketbox/shots/. Además: 5 ciclos entrar/salir (motores creados = liberados, caché vacía),
 * 5 recargas de personajes con el mismo renderer (renderer.info.memory no crece) y prefers-reduced-motion.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, '.cache/rocketbox/shots');
const { chromium } = require('playwright');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => {
  const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); });
  s.on('error', () => res(false));
});

let vite = null;
async function server() {
  if (process.env.RB_URL) return process.env.RB_URL;
  const port = 5393;
  if (!(await portBusy(port))) {
    vite = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 120 && !(await portBusy(port)); i++) await sleep(500);
  }
  return `http://localhost:${port}`;
}

const BACKENDS = [{ name: 'webgpu', q: '' }, { name: 'webgl2', q: '&webgl=1' }];
const SIZES = [{ name: 'desktop', viewport: { width: 1440, height: 900 } }, { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }];

async function open(browser, base, backend, size, extra = {}) {
  const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: size.isMobile ? 2 : 1, ...extra });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(`${base}/games/find-them/realistic?adaptive=0&stats=1${backend.q}`);
  return { ctx, page, errors };
}

async function play(page) {
  await page.click('[data-testid=rb-start]');
  await page.waitForFunction(() => !!window.__ecyrRocketbox || !!document.querySelector('[data-testid=rb-error]'), null, { timeout: 180000 });
  await page.waitForSelector('[data-testid=rb-prompt]', { timeout: 60000 });
  await sleep(2500);
}

async function main() {
  const base = await server();
  mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'] });
  try {
    for (const backend of BACKENDS) for (const size of SIZES) {
      const tag = `${backend.name}-${size.name}`;
      console.log(`\n${tag}`);
      const { ctx, page, errors } = await open(browser, base, backend, size);
      await play(page);
      const st = await page.evaluate(() => window.__ecyrRocketbox.scene.stats());
      ok(backend.name === 'webgpu' ? /WebGPU/i.test(st.backend) : /WebGL/i.test(st.backend), `${tag}: backend ${st.backend}`);
      const vis = Object.values(st.onScreen).filter(Boolean).length;
      ok(vis === 4, `${tag}: 4 personajes en cámara (${vis})`);
      const cost = await page.evaluate(() => window.__ecyrRocketbox.scene.measureCharacterCost());
      ok(cost.drawCalls <= 12, `${tag}: personajes ${cost.drawCalls} draw calls (≤ 12)`);
      ok(cost.triangles <= 40000, `${tag}: personajes ${cost.triangles} triángulos (≤ 40k)`);
      await page.screenshot({ path: path.join(SHOTS, `${tag}.png`) });
      // tocar a uno equivocado y luego al correcto
      const target = await page.getAttribute('[data-testid=rb-prompt]', 'data-target');
      const pts = await page.evaluate(() => {
        const s = window.__ecyrRocketbox.scene;
        return ['police-male-01', 'medical-female-01', 'female-adult-01', 'male-adult-01'].map((w) => ({ w, p: s.screenPoint(w) }));
      });
      const wrong = pts.find((x) => x.w !== target && x.p);
      const right = pts.find((x) => x.w === target && x.p);
      const tap = async (p) => (size.hasTouch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
      if (wrong) { await tap(wrong.p); await sleep(400); ok(/No|Try again/.test(await page.textContent('[data-testid=rb-msg]') ?? ''), `${tag}: toque equivocado → "Try again"`); }
      await sleep(1800);
      if (right) {
        const p = await page.evaluate((w) => window.__ecyrRocketbox.scene.screenPoint(w), target);
        await tap(p); await sleep(400);
        ok(/Yes/.test(await page.textContent('[data-testid=rb-msg]') ?? ''), `${tag}: toque correcto → "Yes!"`);
        await sleep(600);
        await page.screenshot({ path: path.join(SHOTS, `${tag}-celebrate.png`) });
      }
      ok(errors.length === 0, `${tag}: 0 errores de consola${errors.length ? ' → ' + errors.slice(0, 3).join(' | ') : ''}`);
      if (backend.name === 'webgpu' && size.name === 'desktop') {
        const cycles = await page.evaluate(() => window.__ecyrRocketbox.scene.cycleCharacters(5));
        const g = cycles.map((c) => c.geometries), t = cycles.map((c) => c.textures);
        ok(Math.max(...g) === Math.min(...g) && Math.max(...t) === Math.min(...t), `recargas: memoria estable (geometrías ${g.join(',')}, texturas ${t.join(',')})`);
        // 5 veces entrar y salir
        for (let i = 0; i < 5; i++) {
          await page.click('[data-testid=rb-exit]');
          await page.waitForSelector('[data-testid=rb-menu]');
          await play(page);
        }
        await page.click('[data-testid=rb-exit]');
        await page.waitForSelector('[data-testid=rb-menu]');
        await sleep(300);
        const dbg = await page.evaluate(() => ({ c: window.__ecyrRocketboxDebug?.counts(), k: window.__ecyrRocketboxDebug?.cache() }));
        ok(dbg.c && dbg.c.created === dbg.c.disposed, `entrar/salir ×6: motores creados ${dbg.c?.created} = liberados ${dbg.c?.disposed}`);
        ok(dbg.k && dbg.k.entries === 0, `entrar/salir: caché de modelos vacía (${dbg.k?.entries})`);
      }
      await ctx.close();
    }
    // movimiento reducido: el hombre ya aparece sentado y no hay vaivén de cámara
    const { ctx, page, errors } = await open(browser, base, BACKENDS[1], SIZES[0], { reducedMotion: 'reduce' });
    await play(page);
    const st = await page.evaluate(() => window.__ecyrRocketbox.scene.stats());
    ok(st.states['male-adult-01'] === 'sit', `movimiento reducido: el hombre está sentado (${st.states['male-adult-01']})`);
    ok(errors.length === 0, 'movimiento reducido: 0 errores');
    await page.screenshot({ path: path.join(SHOTS, 'reduced-motion.png') });
    await ctx.close();
  } finally {
    await browser.close();
    vite?.kill();
  }
  console.log(`\n${pass} ok, ${fail} fallos — capturas en ${path.relative(ROOT, SHOTS)}/`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); vite?.kill(); process.exit(1); });
