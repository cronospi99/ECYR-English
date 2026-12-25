#!/usr/bin/env node
/**
 * "Where Is It?" · choques en la pantalla de juego (Playwright + Chromium preinstalados).
 * En las 9 habitaciones (objetos) y los 7 lugares (personas), en 5 tamaños de pantalla y en inglés y español, comprueba
 * en cada momento de la partida (primera pregunta, vista acercada, objeto colocado, acierto, opciones y fallo) que:
 *   - ningún par de piezas se superpone (nota, camino, marcador, idioma, botones, zoom, avisos, repisa, panel,
 *     opciones, resultado) y todas caben en la pantalla;
 *   - lo que se toca mide al menos 44 px y ninguna columna necesita desplazarse;
 *   - ningún nombre de mueble queda debajo de una pieza.
 * Se abre cada sitio una vez y se cambia el tamaño en caliente, así que también prueba girar el celular.
 *
 *   node scripts/test-where-is-it-hud.mjs [follow|people|all] [habitaciones]      (arranca Vite en 5396 si hace falta)
 *   WII_URL=http://localhost:5406  WII_LEVEL=B2  WII_SIZES=1366x768,390x844  WII_SHOTS=/ruta (guarda los fallos)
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
const R = await jiti.import(path.join(ROOT, 'src/features/whereisit/relations.ts'));
const E = await jiti.import(path.join(ROOT, 'src/features/whereisit/engine.ts'));
const { PEOPLE_ROOMS } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/rooms.ts'));
const { chromium } = require('playwright');

const MODE = process.argv[2] ?? 'all', ONLY = process.argv[3]?.split(',');
const LEVEL = process.env.WII_LEVEL ?? 'A1', SHOTS = process.env.WII_SHOTS ?? '';
const SIZES = (process.env.WII_SIZES ?? '1920x1080,1366x768,768x1024,390x844,844x390').split(',').map((s) => s.split('x').map(Number));
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let views = 0, fails = 0;
const fail = (m) => { fails++; console.log('  FAIL', m); };

const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
let vite = null;
async function server() {
  if (process.env.WII_URL) return process.env.WII_URL.replace(/\/$/, '');
  if (!(await portBusy(5396))) {
    vite = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', '5396', '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 120 && !(await portBusy(5396)); i++) await new Promise((r) => setTimeout(r, 250));
  }
  return 'http://localhost:5396';
}
process.on('exit', () => vite?.kill());

/** Runs in the page: every piece on screen and what is wrong with them. */
const audit = () => {
  const W = innerWidth, H = innerHeight, bad = [];
  const PIECES = { nota: '.wp-note .ty-say', camino: '.wp-track .ty-track', marcador: '.ty-score', idioma: '.ty-lang', botón: '.wp-top .ty-round', letrero: '.wp-sign .ty-sign', contador: '.wp-count', zoom: '.wp-cam', aviso: '.wp-chip', repisa: '.wp-shelf', leyenda: '.wp-caption', panel: '.wp-side .ty-btn:not(.wp-opt)', 'detrás/delante': '.wp-pair', opción: '.wp-opt', resultado: '.ty-res' };
  const shown = (e) => { for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.display === 'none' || Number(c.opacity) < 0.05) return false; } const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const name = (k, e) => `${k}${e.dataset.testid ? ` [${e.dataset.testid}]` : ''}`;
  const hud = Object.entries(PIECES).flatMap(([k, s]) => [...document.querySelectorAll(s)].filter(shown).map((e) => ({ k: name(k, e), e, r: e.getBoundingClientRect() })));
  // the note is very slightly turned: its box is a couple of pixels taller than what is seen
  const meet = (a, b, m) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > m && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > m;
  for (const { k, r } of hud) if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${k} se sale (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
  for (let i = 0; i < hud.length; i++) for (let j = i + 1; j < hud.length; j++) if (!hud[i].e.contains(hud[j].e) && !hud[j].e.contains(hud[i].e) && meet(hud[i].r, hud[j].r, 2)) bad.push(`${hud[i].k} choca con ${hud[j].k}`);
  for (const e of document.querySelectorAll('.wp button, .wp [data-tray]')) { if (!shown(e)) continue; const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push(`${name(e.textContent.trim().slice(0, 18) || 'botón', e)} mide ${Math.round(r.width)}x${Math.round(r.height)}`); }
  const side = document.querySelector('.wp-side');
  if (side && getComputedStyle(side).overflowY === 'auto' && side.scrollHeight > side.clientHeight + 2) bad.push(`la columna se desplaza (${side.scrollHeight}/${side.clientHeight})`);
  for (const e of document.querySelectorAll('.wp-cell>b,.wp-pair button,.ty-say-t,.ty-res p,.wp-opt .ty-face')) if (shown(e) && e.scrollWidth > e.clientWidth + 2) bad.push(`texto cortado «${e.textContent.slice(0, 24)}»`);
  for (const l of document.querySelectorAll('[data-wii-label]')) { if (!shown(l)) continue; const r = l.getBoundingClientRect(); if (r.right < 0 || r.left > W || r.bottom < 0 || r.top > H) continue; for (const p of hud) if (meet(r, p.r, 2)) bad.push(`«${l.textContent}» queda bajo ${p.k}`); }
  return { bad: [...new Set(bad)], key: JSON.stringify(hud.map((p) => [p.k, Math.round(p.r.left), Math.round(p.r.top), Math.round(p.r.width), Math.round(p.r.height)])) + bad.length, n: hud.length };
};

const base = await server();
const EXE = [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && fs.existsSync(p) && !fs.existsSync(chromium.executablePath()));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(EXE ? { executablePath: EXE } : {}) });
const errors = [];
const HOME = { width: 1366, height: 768 };

/** All sizes × both languages for what is on screen now. */
async function sweep(page, tag, state) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    for (const lang of ['EN', 'ES']) {
      await page.evaluate((l) => [...document.querySelectorAll('.ty-lang button')].find((b) => b.textContent.trim() === l)?.click(), lang);
      let was = '', now = null;
      // until two looks in a row agree (entrance animations, camera, layout after the resize)
      for (let i = 0; i < 24; i++) { await page.waitForTimeout(130); now = await page.evaluate(audit); if (now.key === was && i > 1) break; was = now.key; }
      views++;
      if (now.bad.length) { fail(`${tag} · ${state} · ${width}x${height} ${lang}: ${now.bad.slice(0, 4).join(' | ')}`); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `choque-${tag.replace(/\W+/g, '-')}-${state}-${width}-${lang}.png`) }); }
    }
  }
  await page.evaluate(() => [...document.querySelectorAll('.ty-lang button')].find((b) => b.textContent.trim() === 'EN')?.click());
  await page.setViewportSize(HOME);
  await page.waitForTimeout(400);
}

async function dragTo(page, id, box) {
  const src = await page.locator(`[data-tray="${id}"]`).boundingBox(), r = await page.getByTestId('wii-scene').boundingBox();
  const a = [src.x + src.width / 2, src.y + src.height / 2], b = [Math.round(r.x + (box.x + box.w / 2) * r.width), Math.round(r.y + (box.y + box.h / 2) * r.height)];
  await page.mouse.move(...a); await page.mouse.down();
  for (let i = 1; i <= 5; i++) await page.mouse.move(a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5);
  await page.mouse.up();
}
/** Puts the objects of the question where they go (or all in a corner of the ceiling). */
async function place(page, sc, wrong) {
  const id = await page.locator('[data-item]').getAttribute('data-item'), item = E.DATA.items.find((i) => i.id === id), done = {};
  for (const s of E.stepsOf(item)) {
    const def = sc.objects.find((o) => o.id === s.object), want = E.anchorsForRelation(sc, s.relation, s.anchors), B = want.map((k) => E.anchorBox(sc, k) ?? done[k]);
    const far = { x: 0.45, y: 0.01, z: 9, w: def.w, h: def.h }; // up in the corner, unless the back of the room is the right place
    const p = wrong ? (R.check(s.relation, far, B) ? { ...far, y: 0.95, z: 0 } : far) : R.place(s.relation, def, B, sc.anchors.filter((a) => !want.includes(a.id)).map((a) => E.anchorBox(sc, a.id)));
    done[s.object] = { x: p.x, y: p.y, w: def.w, h: def.h, z: p.z };
    await dragTo(page, s.object, done[s.object]);
    if (!wrong && p.z < Math.max(...B.map((b) => b.z))) await page.getByTestId('wii-back').click();
  }
}
const verdict = async (page, tag, want) => {
  const fb = page.getByTestId('wii-feedback');
  await fb.waitFor({ timeout: 20000 });
  const ok = (await fb.getAttribute('data-ok')) === '1';
  if (ok !== want) fail(`${tag}: se esperaba ${want ? 'acierto' : 'fallo'} («${(await fb.innerText()).slice(0, 70)}»)`);
};

const jobs = [...(MODE === 'people' ? [] : E.ROOMS.map((r) => ['follow', r])), ...(MODE === 'follow' ? [] : PEOPLE_ROOMS.map((r) => ['people', r]))].filter(([, r]) => !ONLY || ONLY.includes(r));
for (const [mode, room] of jobs) {
  const t0 = Date.now(), before = fails, ctx = await browser.newContext({ viewport: HOME });
  // the turn hint stays for the whole test instead of leaving after 7 s
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); localStorage.removeItem('wii:orbit-hint:v1'); } catch { /* */ } const st = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => st(f, ms === 7000 ? 1e8 : ms, ...a); });
  const page = await ctx.newPage(), tag = `${mode === 'follow' ? 'objetos' : 'personas'}/${room}`;
  page.on('console', (m) => { if (m.type() === 'error' && !/supabase|Failed to load resource|ERR_|net::/i.test(m.text())) errors.push(`${tag} ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => errors.push(`${tag} ${String(e).slice(0, 200)}`));
  try {
    await page.goto(`${base}/games/where-is-it?scene=${room}&wiiq=low`, { waitUntil: 'domcontentloaded' });
    await page.getByTestId(`lvl-${LEVEL}`).click({ timeout: 60000 });
    await page.getByTestId(`mode-${mode}`).click();
    await page.getByTestId(`room-${room}`).click();
    await page.getByTestId('wii-start').click();
    for (const id of ['wii-enter', 'wii-loading']) await page.getByTestId(id).waitFor({ state: 'detached', timeout: 90000 });
    const idle = () => mode === 'follow' ? page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: 30000 }).catch(() => undefined) : page.waitForFunction(() => document.querySelector('[data-testid="wii-people"]')?.dataset.ready === '1', null, { timeout: 60000 });
    await idle();
    await sweep(page, tag, 'primera');
    await page.getByTestId('wii-zoom-in').click(); await page.getByTestId('wii-zoom-in').click(); await page.waitForTimeout(500);
    await sweep(page, tag, 'acercada');
    await page.getByTestId('wii-recenter').click(); await page.waitForTimeout(700);
    if (mode === 'follow') {
      const sc = E.DATA.scenes.find((s) => s.id === room);
      await place(page, sc, false); await idle(); await sweep(page, tag, 'colocado');
      await page.getByTestId('wii-check').click(); await verdict(page, tag, true); await idle(); await sweep(page, tag, 'acierto');
      await page.getByTestId('wii-next').click(); await idle();
      await place(page, sc, true); await page.getByTestId('wii-check').click(); await verdict(page, tag, false); await idle(); await sweep(page, tag, 'fallo');
    } else {
      // answer each kind of question, one right and one wrong
      for (const right of [true, false]) {
        await idle();
        const kind = await page.getByTestId('wii-question').getAttribute('data-kind');
        if (kind === 'where') { await sweep(page, tag, 'opciones'); await page.locator(`[data-testid^="wii-opt-"][data-correct="${right ? 1 : 0}"]`).first().click(); } else {
          const at = await page.evaluate((r) => { const s = document.querySelector('[data-testid="wii-scene"]').getBoundingClientRect(), g = window.__wiiPeople.target, b = window.__wii3d.stats().people.boxes.find((x) => (x.i === g) === r); return [s.x + ((b.x0 + b.x1) / 2) * s.width, s.y + (b.y0 + (b.y1 - b.y0) * 0.3) * s.height]; }, right);
          await page.mouse.click(...at);
        }
        await verdict(page, tag, right); await page.waitForTimeout(900); await sweep(page, tag, right ? 'acierto' : 'fallo');
        if (right) await page.getByTestId('wii-next').click();
      }
    }
  } catch (e) { fail(`${tag}: ${String(e).split('\n')[0]}`); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `roto-${tag.replace(/\W+/g, '-')}.png`) }).catch(() => undefined); }
  await ctx.close();
  console.log(`${tag}: ${fails === before ? 'sin choques' : `${fails - before} fallos`} (${Math.round((Date.now() - t0) / 1000)} s)`);
}
await browser.close();
if (errors.length) fail(`errores de consola: ${errors.slice(0, 4).join(' | ')}`);
console.log(`\n${views} pantallas revisadas (nivel ${LEVEL}), ${fails} fallos`);
process.exit(fails ? 1 : 0);
