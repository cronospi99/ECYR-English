#!/usr/bin/env node
/**
 * "Where Is It?" 3D — niveles de calidad (low / medium / high / ultra).
 *   node scripts/test-where-is-it-quality.mjs                 (arranca Vite en 5395 si hace falta)
 *   WII_URL=http://localhost:5176 node scripts/test-where-is-it-quality.mjs
 *   WII_SHOTS=/ruta  → capturas de cada escena y nivel (escritorio 1280x900 y celular 390x844)
 *   WII_SCENES=park,street  WII_TIERS=low,ultra  WII_DEVICES=desktop
 *
 * Comprueba:
 *  1. (Node) detección: GPU por software → low; teléfono modesto → low; teléfono potente → high; GPU dedicada → high;
 *     el regulador baja con < 50 fps sostenidos, sube tras varios segundos sobrado, no oscila (techo tras un fallo).
 *  2. (Navegador, headless = WebGL2 sobre SwiftShader: conteos y capturas, no fps) cada nivel dibuja cada escena;
 *     en 'low' ≤ 150 draw calls y ≤ 60k triángulos por cuadro en todas las escenas; tabla de draw calls, triángulos y
 *     memoria de texturas (renderer.info.memory.texturesSize); en Auto, SwiftShader queda en 'low'; el selector
 *     del menú guarda la elección; 0 errores de consola.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createJiti } from 'jiti';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const Q = await jiti.import(path.join(ROOT, 'src/features/whereisit/gfx/quality.ts'));
const E = await jiti.import(path.join(ROOT, 'src/features/whereisit/engine.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (process.env.WII_VERBOSE) console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const info = (m) => console.log('  ·', m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------------------------------- 1. Node
console.log('1) detección y regulador (Node)');
{
  const dev = (o) => ({ gpu: '', backend: 'WebGL2', maxTex: 8192, cores: 8, memory: 8, phone: false, touch: false, screen: [1920, 1080], dpr: 1, ...o });
  ok(Q.detectTier(dev({ gpu: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)' })).tier === 'low', 'GPU por software → low');
  ok(Q.detectTier(dev({ gpu: 'Mali-G52', phone: true, memory: 3, cores: 8 })).tier === 'low', 'teléfono modesto (Mali-G52, 3 GB) → low');
  ok(Q.detectTier(dev({ gpu: 'Adreno (TM) 740', phone: true, memory: 8, cores: 8 })).tier === 'high', 'teléfono potente (Adreno 740) → high');
  ok(Q.detectTier(dev({ gpu: 'Apple GPU', phone: true, memory: 8, cores: 6 })).tier === 'high', 'iPhone (Apple GPU) → high');
  ok(Q.detectTier(dev({ gpu: 'Adreno (TM) 610', phone: true, memory: 4, cores: 8 })).tier === 'medium', 'teléfono medio (Adreno 610) → medium');
  ok(Q.detectTier(dev({ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)' })).tier === 'high', 'GPU dedicada → high (techo ultra)');
  ok(Q.detectTier(dev({ gpu: 'ANGLE (Intel, Intel(R) HD Graphics 520 Direct3D11)' })).tier === 'medium', 'Intel HD antigua → medium');
  ok(Q.detectTier(dev({ gpu: 'x', cores: 2, memory: 2 })).tier === 'low', '2 núcleos / 2 GB → low');

  // regulator: 60 fps at 'medium' → climbs to 'high' after ~6 s; 35 fps there → back to 'medium' and 'high' becomes the ceiling
  const g = new Q.Governor('medium', 'ultra', true);
  let t = 0, ups = [];
  for (let i = 0; i < 60 * 8; i++) { t += 16.6; const r = g.frame(16.6, t); if (r) ups.push(r); }
  ok(ups[0] === 'high', `sobrado (60 fps) sube un nivel (${ups.join(',')})`);
  const downs = [];
  for (let i = 0; i < 30 * 4 && !downs.length; i++) { t += 28; const r = g.frame(28, t); if (r) downs.push(r); }
  ok(downs[0] === 'medium' && g.ceil === 'medium', `con 35 fps sostenidos baja (${downs.join(',')}, techo ${g.ceil})`);
  const again = [];
  for (let i = 0; i < 60 * 60; i++) { t += 16.6; const r = g.frame(16.6, t); if (r) again.push(r); }
  ok(again.length === 0 && g.tier === 'medium', `no vuelve a subir por encima del techo (oscilación evitada: ${again.join(',') || 'ninguna'})`);
  // a slow device keeps going down, one tier per ~1.5 s of slowness, never below 'low'
  const s2 = new Q.Governor('ultra', 'ultra', true);
  t = 0; const steps = [];
  for (let i = 0; i < 25 * 20; i++) { t += 40; const r = s2.frame(40, t); if (r) steps.push(r); }
  ok(steps.join(',') === 'high,medium,low', `25 fps sostenidos: baja nivel a nivel hasta low (${steps.join(',')})`);
  // a single hitch (one long frame) does not drop the tier
  const h = new Q.Governor('high', 'high', true);
  let ch = 0; t = 0;
  for (let i = 0; i < 300; i++) { const ms = i === 100 ? 120 : 16.6; t += ms; if (h.frame(ms, t)) ch++; }
  ok(ch === 0, 'un tirón aislado no baja la calidad');
  // micro-test: a slow device drops at once, a fast one climbs and is validated
  const p = new Q.Governor('high', 'ultra', true);
  p.startProbe(0, 1500); t = 0; let pr = null;
  for (let i = 0; i < 60 && !pr; i++) { t += 40; pr = p.frame(40, t); }
  ok(pr === 'medium', `micro-prueba lenta (25 fps) → baja de inmediato (${pr})`);
  const f = new Q.Governor('high', 'ultra', true);
  f.startProbe(0, 1500); t = 0; let fr = null;
  for (let i = 0; i < 120 && !fr; i++) { t += 16.6; fr = f.frame(16.6, t); }
  ok(fr === 'ultra', `micro-prueba sobrada (60 fps) → sube (${fr})`);
  // the profiles keep their promises
  ok(Q.PROFILES.low.shadow === 'off' && !Q.PROFILES.low.ao && Q.PROFILES.low.meadow === 0 && Q.PROFILES.low.maxMP <= 0.5, 'low: sin mapa de sombras, sin AO, sin hierba, ≤ 0.5 MP de lienzo');
  ok(Q.TIERS.every((k, i) => i === 0 || (Q.PROFILES[k].maxMP > Q.PROFILES[Q.TIERS[i - 1]].maxMP && Q.PROFILES[k].dpr >= Q.PROFILES[Q.TIERS[i - 1]].dpr)), 'el presupuesto de píxeles y el DPR máximo crecen con el nivel');
}
if (process.env.WII_NODE_ONLY) { console.log(`\n${pass} ok, ${fail} fallos`); process.exit(fail ? 1 : 0); }
{
}

// ------------------------------------------------------------------------------------------- 2. browser
const procs = [];
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
async function server() {
  if (process.env.WII_URL) return process.env.WII_URL;
  const port = 5395;
  if (!(await portBusy(port))) {
    const p = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
    procs.push(p);
    for (let i = 0; i < 120 && !(await portBusy(port)); i++) await sleep(250);
  }
  return `http://localhost:${port}`;
}
const cleanup = () => procs.forEach((p) => { try { p.kill(); } catch { /* */ } });
process.on('exit', cleanup);

const { chromium } = require('playwright');
const EXE = [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && fs.existsSync(p) && !fs.existsSync(chromium.executablePath()));
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SHOTS = process.env.WII_SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SCENES = process.env.WII_SCENES ? process.env.WII_SCENES.split(',') : E.DATA.scenes.map((s) => s.id);
const TIERS = process.env.WII_TIERS ? process.env.WII_TIERS.split(',') : Q.TIERS;
const DEVICES = {
  desktop: { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 },
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36' },
};
const DEVS = process.env.WII_DEVICES ? process.env.WII_DEVICES.split(',') : Object.keys(DEVICES);
const errors = [];
const IGNORE = /supabase|Failed to load resource|ERR_|net::|GPU stall|No available adapters|WebGL2 backend|peerjs/i;

const base = await server();
const browser = await chromium.launch({ args: ARGS, ...(EXE ? { executablePath: EXE } : {}) });
const rows = [];
try {
  for (const dev of DEVS) {
    const ctx = await browser.newContext(DEVICES[dev]);
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(`[${dev}] ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[${dev}] ${e.stack || e}`));
    const stats = () => page.evaluate(() => window.__wii3d?.stats() ?? null);
    console.log(`2) niveles en ${dev}`);
    for (const tier of TIERS) {
      for (const sc of SCENES) {
        await page.goto(`${base}/games/where-is-it?scene=${sc}&wiiq=${tier}`, { waitUntil: 'domcontentloaded' });
        await page.getByTestId('mode-follow').click();
        await page.getByTestId('wii-start').click();
        const on = await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 120000 }).then(() => true, () => false);
        ok(on, `${dev}/${tier}/${sc}: se dibuja en 3D`);
        await page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: 120000 }).catch(() => undefined);
        await page.waitForTimeout(250);
        const s = await stats();
        rows.push({ dev, tier, scene: sc, dc: s?.drawCalls, tris: s?.triangles, texMB: s?.texMB, dpr: s?.dpr, q: s?.quality });
        ok(s?.quality === tier, `${dev}/${sc}: nivel aplicado (${s?.quality})`);
        if (tier === 'low') {
          ok(s.drawCalls <= 150, `${dev}/low/${sc}: ≤ 150 draw calls (${s.drawCalls})`);
          ok(s.triangles <= 60000, `${dev}/low/${sc}: ≤ 60k triángulos (${s.triangles})`);
        }
        if (SHOTS) await page.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, `${dev}-${sc}-${tier}.png`) });
      }
    }
    // Auto on SwiftShader: the detection sees a software GPU and stays on 'low'
    await page.goto(`${base}/games/where-is-it?scene=${SCENES[0]}`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('mode-follow').click();
    await page.getByTestId('wii-start').click();
    await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 120000 }).catch(() => undefined);
    await page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: 120000 }).catch(() => undefined);
    const a = await stats();
    ok(a?.quality === 'low' && a?.qualityInfo?.auto === true, `${dev}: Auto con GPU por software → low (${a?.quality}, ${a?.qualityInfo?.why})`);
    await ctx.close();
  }

  console.log('3) etiquetas libres de controles y aviso (celular 390x844 y 360x740)');
  for (const [w, h] of [[390, 844], [360, 740]]) {
    const ctx = await browser.newContext({ ...DEVICES.mobile, viewport: { width: w, height: h } });
    // the turn hint shows on every load (as for a first-time player), so it is checked too
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); localStorage.removeItem('wii:orbit-hint:v1'); } catch { /* */ } });
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(`[labels ${w}] ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`[labels ${w}] ${e.stack || e}`));
    let withHint = 0;
    for (const sc of SCENES) {
      await page.goto(`${base}/games/where-is-it?scene=${sc}&wiiq=low`, { waitUntil: 'domcontentloaded' });
      await page.getByTestId('mode-follow').click();
      await page.getByTestId('wii-start').click();
      await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 120000 }).catch(() => undefined);
      await page.waitForTimeout(150);
      const res = await page.evaluate(() => {
        const f = document.querySelector('[data-testid=wii-scene]');
        const box = f.getBoundingClientRect();
        const avoid = [...f.closest('[data-wii-area]').querySelectorAll('[data-wii-avoid]')].map((e) => ({ k: e.getAttribute('data-wii-avoid'), r: e.getBoundingClientRect() })).filter((a) => a.r.width > 0);
        const bad = [];
        for (const l of f.querySelectorAll('[data-wii-label]')) {
          const r = l.getBoundingClientRect();
          // only labels on screen (inside the frame, not faded out)
          if (!r.width || r.right <= box.left || r.left >= box.right || r.bottom <= box.top || r.top >= box.bottom) continue;
          if (Number(getComputedStyle(l.parentElement).opacity) === 0) continue;
          for (const a of avoid) if (r.left < a.r.right && r.right > a.r.left && r.top < a.r.bottom && r.bottom > a.r.top) bad.push(`${l.textContent} × ${a.k}`);
        }
        return { bad, hint: avoid.some((a) => a.k === 'hint'), n: f.querySelectorAll('[data-wii-label]').length };
      });
      if (res.hint) withHint++;
      ok(res.bad.length === 0, `${w}x${h}/${sc}: ninguna etiqueta bajo los botones ni el aviso (${res.bad.join(', ') || `${res.n} etiquetas libres`})`);
      if (SHOTS && sc === 'living-room' && w === 390) await page.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, 'mobile-living-room-low-fixed.png') });
    }
    ok(withHint > 0, `${w}x${h}: el aviso de girar estaba visible durante la comprobación (${withHint}/${SCENES.length})`);
    await ctx.close();
  }

  console.log('4) selector del menú');
  {
    const ctx = await browser.newContext(DEVICES.desktop);
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`[menu] ${e.stack || e}`));
    await page.goto(`${base}/games/where-is-it?scene=kitchen`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('wii-q-high').click();
    ok((await page.getByTestId('wii-q-high').getAttribute('aria-checked')) === 'true', 'el selector marca la opción elegida');
    ok((await page.evaluate(() => localStorage.getItem('wii:quality'))) === 'high', 'la elección se guarda en localStorage');
    await page.getByTestId('mode-follow').click();
    await page.getByTestId('wii-start').click();
    await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 120000 }).catch(() => undefined);
    await page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: 120000 }).catch(() => undefined);
    const s = await page.evaluate(() => window.__wii3d?.stats());
    ok(s?.quality === 'high' && s?.qualityInfo?.auto === false, `la partida usa la calidad elegida, fija (${s?.quality})`);
    if (SHOTS) {
      await page.getByTestId('wii-quit').click();
      await page.getByTestId('wii-quality').scrollIntoViewIfNeeded();
      await page.getByTestId('wii-quality').screenshot({ path: path.join(SHOTS, 'menu-quality.png') });
    }
    await page.evaluate(() => localStorage.removeItem('wii:quality'));
    await ctx.close();
  }

  console.log('5) píxeles del lienzo a 1920x1080');
  for (const [tier, max] of [['low', 0.7], ['medium', 1.62]]) {
    const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
    await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
    const page = await ctx.newPage();
    await page.goto(`${base}/games/where-is-it?scene=${SCENES[0]}&wiiq=${tier}`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId('mode-follow').click();
    await page.getByTestId('wii-start').click();
    await page.getByTestId('wii-enter').waitFor({ state: 'detached', timeout: 120000 });
    await page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: 120000 }).catch(() => undefined);
    const mp = await page.evaluate(() => { const c = document.querySelector('canvas[data-wii3d]'); return (c.width * c.height) / 1e6; });
    ok(mp > 0.3 && mp <= max, `${tier}: lienzo de ${mp.toFixed(2)} MP (≤ ${max})`);
    info(`${tier}: ${mp.toFixed(2)} MP`);
    await ctx.close();
  }
} finally {
  await browser.close();
  cleanup();
}

// table
console.log('\n  dispositivo | nivel | escena | draw calls | triángulos | texturas MB | DPR');
for (const r of rows) console.log(`  ${r.dev} | ${r.tier} | ${r.scene} | ${r.dc} | ${r.tris} | ${r.texMB} | ${r.dpr}`);
if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'quality-table.json'), JSON.stringify(rows, null, 1));
ok(errors.length === 0, `0 errores de consola${errors.length ? `:\n    ${errors.slice(0, 5).join('\n    ')}` : ''}`);
console.log(`\n${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
