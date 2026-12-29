#!/usr/bin/env node
/**
 * "Find Them! · Realistic people" (personajes Rocketbox) — prueba en navegador (Playwright + Chromium, SwiftShader).
 *   node scripts/test-find-them-realistic.mjs                 (arranca Vite si hace falta)
 *   RB_URL=http://localhost:5393 node scripts/test-find-them-realistic.mjs
 *
 * Para cada backend (WebGPU y WebGL2 con ?webgl=1) y tamaño (1440×900 y 390×844):
 * 0 errores de consola; multitud grande (≥ 34 personas, 56 en equipos normales) sin traspasarse ni atravesar objetos; costo de la
 * multitud acotado (LOD); tocar al correcto y a uno equivocado; capturas en .cache/rocketbox/shots/.
 * Además: recorrer los 6 mapas (memoria de la GPU estable), 5 ciclos entrar/salir (motores creados = liberados,
 * caché vacía) y "Reduce motion" del perfil.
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

// RB_BACKENDS=webgl2 para saltar WebGPU (en SwiftShader sin GPU el dispositivo WebGPU se pierde a ratos)
const BACKENDS = [{ name: 'webgpu', q: '' }, { name: 'webgl2', q: '&webgl=1' }].filter((b) => !process.env.RB_BACKENDS || process.env.RB_BACKENDS.split(',').includes(b.name));
const SIZES = [{ name: 'desktop', viewport: { width: 1440, height: 900 } }, { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }];

async function open(browser, base, backend, size, { calm, ...extra } = {}) {
  const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: size.isMobile ? 2 : 1, ...extra });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  if (calm) await ctx.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })));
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
  // PW_CHROMIUM=/opt/pw-browsers/chromium si el Chromium de Playwright no está en su ruta por defecto
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'] });
  try {
    for (const backend of BACKENDS) for (const size of SIZES) {
      const tag = `${backend.name}-${size.name}`;
      console.log(`\n${tag}`);
      const { ctx, page, errors } = await open(browser, base, backend, size);
      await play(page);
      const st = await page.evaluate(() => window.__ecyrRocketbox.scene.stats());
      ok(backend.name === 'webgpu' ? /WebGPU/i.test(st.backend) : /WebGL/i.test(st.backend), `${tag}: backend ${st.backend}`);
      ok(st.people >= 34, `${tag}: multitud de ${st.people} personas (≥ 34)`);
      ok(st.penetration.agents < 0.08 && st.penetration.obstacles < 0.08, `${tag}: sin traspasar (personas ${st.penetration.agents.toFixed(3)} m, objetos ${st.penetration.obstacles.toFixed(3)} m)`);
      // objetos en la mano: cada acción con objeto (cámara, celular, café, helado, paraguas, libro, globos) tiene el suyo
      const pr = await page.evaluate(() => {
        const s = window.__ecyrRocketbox.scene;
        const need = s.agents.filter((a) => ['photo', 'phone', 'coffee', 'iceCream', 'umbrella', 'reading', 'balloons'].includes(a.action));
        const have = new Set(s.props.rigs.map((r) => r.agent));
        return { need: need.length, missing: need.filter((a) => !have.has(a)).map((a) => a.action), sitting: s.agents.filter((a) => a.action === 'sitting').length };
      });
      ok(pr.missing.length === 0, `${tag}: ${pr.need} personas con objeto en la mano, sin faltantes${pr.missing.length ? ' → ' + pr.missing.join(', ') : ''}`);
      ok(pr.sitting > 0, `${tag}: hay gente sentada en las bancas (${pr.sitting})`);
      const cost = await page.evaluate(() => window.__ecyrRocketbox.scene.measureCharacterCost());
      ok(cost.triangles > 0 && cost.triangles <= 900000, `${tag}: multitud ${cost.drawCalls} draw calls, ${cost.triangles} triángulos (≤ 900k)`);
      await page.screenshot({ path: path.join(SHOTS, `${tag}.png`) });
      // tocar a uno equivocado y luego al correcto
      const target = Number(await page.getAttribute('[data-testid=rb-prompt]', 'data-target'));
      const pts = await page.evaluate((tg) => {
        const s = window.__ecyrRocketbox.scene;
        const out = [];
        for (let i = 0; i < s.stats().people && out.length < 40; i++) { const p = s.screenPoint(i); if (p?.visible) out.push({ w: i, p }); }
        const t = s.screenPoint(tg);
        if (t?.visible) out.push({ w: tg, p: t });
        return out;
      }, target);
      const wrong = pts.find((x) => x.w !== target && x.p);
      const right = pts.find((x) => x.w === target && x.p);
      const tap = async (p) => (size.hasTouch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
      if (wrong) { await tap(wrong.p); await sleep(400); ok(/No|Try again/.test(await page.textContent('[data-testid=rb-msg]') ?? ''), `${tag}: toque equivocado → "Try again"`); }
      await sleep(1800);
      if (right) {
        const p = await page.evaluate((w) => window.__ecyrRocketbox.scene.screenPoint(w), target) ?? right.p;
        await tap(p); await sleep(400);
        { const m = await page.textContent('[data-testid=rb-msg]').catch(() => '') ?? ''; ok(/Yes/.test(m), `${tag}: toque correcto → "Yes!" (${m.slice(0, 60)})`); }
        await sleep(600);
        await page.screenshot({ path: path.join(SHOTS, `${tag}-celebrate.png`) });
      }
      ok(errors.length === 0, `${tag}: 0 errores de consola${errors.length ? ' → ' + errors.slice(0, 3).join(' | ') : ''}`);
      if (backend.name === BACKENDS[0].name && size.name === 'desktop') {
        const cycles = await page.evaluate(() => window.__ecyrRocketbox.scene.cycleMaps(['park', 'fair', 'amusement', 'hospital', 'school', 'livingRoom', 'park', 'fair']));
        // el mismo mapa por segunda vez no debe tener más geometrías (± las de objetos que se subieron por primera vez)
        const grow = Math.max(cycles[6].geometries - cycles[0].geometries, cycles[7].geometries - cycles[1].geometries);
        ok(grow <= 4, `mapas: memoria estable al repetir (${cycles.map((c) => `${c.map}:${c.geometries}`).join(', ')})`);
        // 5 veces entrar y salir
        for (let i = 0; i < 5; i++) {
          await page.click('[data-testid=rb-exit]');
          await page.waitForSelector('[data-testid=ft-menu]');
          await play(page);
        }
        await page.click('[data-testid=rb-exit]');
        await page.waitForSelector('[data-testid=ft-menu]');
        await sleep(300);
        const dbg = await page.evaluate(() => ({ c: window.__ecyrRocketboxDebug?.counts(), k: window.__ecyrRocketboxDebug?.cache() }));
        ok(dbg.c && dbg.c.created === dbg.c.disposed, `entrar/salir ×6: motores creados ${dbg.c?.created} = liberados ${dbg.c?.disposed}`);
        ok(dbg.k && dbg.k.entries === 0, `entrar/salir: caché de modelos vacía (${dbg.k?.entries})`);
      }
      await ctx.close();
    }
    // movimiento reducido: nadie camina (todos quietos en su sitio)
    const { ctx, page, errors } = await open(browser, base, BACKENDS[BACKENDS.length - 1], SIZES[0], { calm: true });
    await play(page);
    const still = await page.evaluate(() => window.__ecyrRocketbox.scene.agents.every((a) => !a.moving));
    ok(still, 'movimiento reducido: nadie camina');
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
