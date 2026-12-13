#!/usr/bin/env node
/**
 * "Find Them!" 3D — prueba en navegador (Playwright + Chromium preinstalado, SwiftShader).
 *   node scripts/test-find-them-3d.mjs            (arranca Vite y el relay local si hace falta)
 *   FT_URL=http://localhost:5317 node scripts/test-find-them-3d.mjs   (usa un servidor ya arrancado)
 *   FT_SWEEP=300  FT_SKIP_TIMING=1
 *
 * Comprueba: 0 errores de consola; galería y Guess Who con sprites; barrido de ≥ 300 combinaciones
 * de rasgos sin excepciones ni sprites vacíos; tiempos 30/60/100 sprites (referencia relativa: en
 * SwiftShader la GPU es la CPU); modos who / describe / guess; toque, zoom y arrastre; modo por
 * equipos (móvil real contra un anfitrión simulado por el relay local); y que el renderer se libera
 * al salir del juego. Fase 3: manos con dedos sin draw calls extra, bloom solo en el fondo del
 * festival (los sprites no cambian), celebración 3D al acertar sin contextos WebGL nuevos ni fugas,
 * y fallback con prefers-reduced-motion. Fase 4: los 14 objetos ancla como sprites 3D (sin fugas), anclas
 * visibles (≥ 48 px a zoom normal) y ordenadas por profundidad con las personas, gente sentada sobre bancas y
 * tumbonas, rayos X para quien queda detrás de un objeto, atrezo de bandas sin tipos de ancla, retrato 3D
 * "Look closer" con iris de color legible, y en equipos la celebración solo tras confirmar el acierto.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createJiti } from 'jiti';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = require('playwright');
const WebSocket = require('ws');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });

const SWEEP = Number(process.env.FT_SWEEP || 300);
const procs = [];
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => {
  const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); });
  s.on('error', () => res(false));
});

async function startServers() {
  let base = process.env.FT_URL;
  if (!base) {
    const port = 5391;
    const p = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
    procs.push(p);
    for (let i = 0; i < 120 && !(await portBusy(port)); i++) await sleep(250);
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
async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  // cuenta los lienzos que piden un contexto WebGL (la celebración no debe crear contextos nuevos)
  await ctx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    window.__glCtx = 0;
    HTMLCanvasElement.prototype.getContext = function (type, ...a) {
      if (/webgl/.test(String(type)) && !this.__ftCounted) { this.__ftCounted = true; window.__glCtx++; }
      return orig.call(this, type, ...a);
    };
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/supabase|Failed to load resource|ERR_|net::/i.test(t)) return; // red externa (sin conexión en CI)
    errors.push(t);
  });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  return { ctx, page };
}
const waitCrowd = (page) => page.waitForFunction(() => !document.querySelector('[data-testid="ft-loading"]') && document.querySelectorAll('[data-cid] img').length > 0, null, { timeout: 300000 });
/** Punto del objetivo que no tapa nadie: busca en su caja un píxel cuyo elemento sea él mismo. */
async function tapPerson(page, id) {
  const pt = await page.evaluate((cid) => {
    const el = document.querySelector(`[data-cid="${cid}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    for (const fy of [0.3, 0.45, 0.2, 0.6, 0.15, 0.75]) for (const fx of [0.5, 0.35, 0.65]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      const hit = document.elementFromPoint(x, y)?.closest('[data-cid]');
      if (hit === el) return { x, y };
    }
    return null;
  }, id);
  if (!pt) return false;
  await page.mouse.click(pt.x, pt.y);
  return true;
}

async function main() {
  const base = await startServers();
  console.log('servidor', base);
  const browser = await chromium.launch({ args: ARGS });
  const report = {};

  // ── 1. galería: sprites, barrido y tiempos ──
  {
    const { ctx, page } = await newPage(browser);
    const t0 = Date.now();
    await page.goto(`${base}/games/find-them/gallery`);
    await page.waitForFunction(() => window.__ft3d && document.querySelectorAll('[data-testid="random"] img').length >= 60 && !document.querySelector('[data-ft-pending]'), null, { timeout: 600000 });
    report.galleryMs = Date.now() - t0;
    const st = await page.evaluate(() => window.__ft3d.stats());
    report.gallery = st;
    ok(st.alive && st.sprites > 100 && !st.failed, `galería con sprites 3D (${st.sprites} sprites, ${report.galleryMs} ms)`);
    ok(await page.locator('svg[viewBox="0 -16 100 236"]').count() === 0, 'galería sin fallback SVG');
    const sw = await page.evaluate((n) => window.__ft3d.sweep(n, 99), SWEEP);
    report.sweep = sw;
    ok(sw.n === SWEEP && (sw.n >= 300 || !!process.env.FT_SWEEP) && sw.errors.length === 0 && sw.blank === 0 && sw.ok === sw.n, `barrido de ${sw.n} combinaciones: ${sw.ok} ok, ${sw.errors.length} excepciones, ${sw.blank} vacíos (${sw.ms} ms)`);
    if (!process.env.FT_SKIP_TIMING) {
      report.timing = {};
      for (const n of [30, 60, 100]) {
        const r = await page.evaluate((k) => window.__ft3d.time(k, k + 3), n);
        const ph = await page.evaluate(() => window.__ft3d.stats().phaseMs);
        report.timing[n] = { ...r, phaseMs: ph };
        console.log(`        ${n} sprites: ${r.ms} ms (${r.msPerSprite} ms/sprite) fases ${JSON.stringify(ph)}`);
      }
      ok(true, 'tiempos medidos');
    }
    // fugas WebGL: generar más sprites y hornear el fondo no debe dejar geometrías/texturas vivas
    const m0 = await page.evaluate(() => window.__ft3d.memory());
    await page.evaluate(() => window.__ft3d.time(30, 991));
    const m1 = await page.evaluate(() => window.__ft3d.memory());
    const h0 = await page.evaluate(() => window.__ft3d.spriteHash(window.__ft3d.uniform(4242)));
    const bakes = {};
    for (const sc of ['park', 'station', 'festival', 'beach']) bakes[sc] = await page.evaluate((sc) => window.__ft3dBake(5, 2900, 1450, sc), sc);
    const h1 = await page.evaluate(() => window.__ft3d.spriteHash(window.__ft3d.uniform(4242)));
    const m2 = await page.evaluate(() => window.__ft3d.memory());
    report.leak = { m0, m1, m2, bakes };
    ok(m1.geometries <= m0.geometries + 2 && m1.textures <= m0.textures + 2, `sin fugas al generar sprites (geo ${m0.geometries}→${m1.geometries}, tex ${m0.textures}→${m1.textures})`);
    ok(m2.geometries <= m1.geometries + 2 && m2.textures <= m1.textures + 2, `sin fugas al hornear las 4 escenas (geo ${m1.geometries}→${m2.geometries}, tex ${m1.textures}→${m2.textures})`);
    for (const [sc, b] of Object.entries(bakes)) ok(!!b && b.tiles > 0, `horneado ${sc}: ${b?.ms} ms, ${b?.tiles} teselas, ${b?.calls} draw calls, ${b?.triangles} triángulos`);
    // bloom real solo en el fondo del festival; los sprites de personas salen idénticos antes y después
    const fb = bakes.festival?.bloom;
    ok(!!fb && fb.threshold > 0 && fb.w > 0 && !bakes.park.bloom && !bakes.station.bloom && !bakes.beach.bloom, `bloom con umbral solo en el fondo del festival (${JSON.stringify(fb)})`);
    report.spriteHash = { h0, h1 };
    ok(!!h0 && h0.hash === h1.hash && h1.rt && h1.toneMapping === h0.toneMapping && h1.exposure === h0.exposure && h1.autoShadow, `el bloom no toca los sprites: misma huella de píxeles antes/después de hornear (${h0?.hash} = ${h1?.hash}), estado del renderer restaurado`);
    // manos: 4 dedos + pulgar fusionados con la piel (sin draw calls extra)
    const anat = await page.evaluate(() => Array.from({ length: 24 }, (_, i) => window.__ft3d.anatomy(window.__ft3d.uniform(500 + i))));
    const dMax = Math.max(...anat.map((a) => a.meshes - a.meshesNoHands));
    report.anatomy = { meshesAvg: Math.round((anat.reduce((a, b) => a + b.meshes, 0) / anat.length) * 10) / 10, meshesMax: Math.max(...anat.map((a) => a.meshes)), extraForHands: dMax };
    ok(anat.every((a) => a.fingers === 10) && dMax <= 6, `manos con dedos: 10 dedos por persona, +${dMax} draw calls por pase (mallas ${report.anatomy.meshesAvg} de media, máx ${report.anatomy.meshesMax})`);
    // fase 5 — peinados: coste en draw calls frente a calvo (misma persona) y 3 subvariantes estables por estilo
    const hair = await page.evaluate(() => {
      const X = window.__ft3d;
      const STY = ['bald', 'short', 'long', 'ponytail', 'bun', 'curly', 'wavy', 'straight', 'spiky', 'receding'];
      const out = {};
      for (const k of [0, 1, 2]) {
        const b = X.uniform(700 + k);
        const bald = X.anatomy(X.normalize({ ...b, gender: 'male', age: 'adult', hat: 'none', hairStyle: 'bald' })).meshes;
        for (const s of STY) {
          const t = X.normalize({ ...b, gender: ['long', 'ponytail', 'bun', 'wavy', 'straight'].includes(s) ? 'female' : 'male', age: 'adult', hat: 'none', hairStyle: s, hairColor: s === 'bald' ? null : 'brown' });
          const a = X.anatomy(t);
          const vars = new Set();
          for (const c of ['red', 'blue', 'green', 'yellow', 'purple', 'pink', 'orange', 'black', 'white']) vars.add(X.anatomy({ ...t, accessoryColor: c }).hairVariant);
          out[s] = { extra: Math.max(out[s]?.extra ?? -9, a.meshes - bald), vars: Math.max(out[s]?.vars ?? 0, vars.size), kept: t.hairStyle === s };
        }
      }
      return out;
    });
    report.hair = hair;
    const hx = Math.max(...Object.values(hair).map((h) => h.extra));
    ok(Object.values(hair).every((h) => h.kept) && hx <= 4, `peinados 3D: los 10 estilos, +${hx} draw calls por pase como máximo frente a calvo (límite +4)`);
    ok(Object.entries(hair).every(([s, h]) => s === 'bald' || h.vars >= 2), `peinados: subvariantes estables por persona (${Object.entries(hair).filter(([s]) => s !== 'bald').map(([s, h]) => `${s} ${h.vars}`).join(', ')})`);
    // celebración 3D: hoja de fotogramas en el mismo renderer, sin fugas ni contextos nuevos
    const gl0 = await page.evaluate(() => window.__glCtx);
    const mc0 = await page.evaluate(() => window.__ft3d.memory());
    const cel = [];
    for (const k of [11, 12, 13]) cel.push(await page.evaluate((k) => window.__ft3d.celebrate(window.__ft3d.uniform(k), 'std', false), k));
    await page.evaluate(() => window.__ft3d.dropCelebrations());
    const mc1 = await page.evaluate(() => window.__ft3d.memory());
    const gl1 = await page.evaluate(() => window.__glCtx);
    report.celebration = cel;
    const c0 = cel[cel.length - 1];
    ok(cel.every((c) => c.frames >= 20 && c.durMs <= 1200), `celebración: ${c0.frames} fotogramas en ${c0.durMs} ms (${c0.fw}×${c0.fh}, ${c0.callsPerFrame} draw calls y ${c0.trianglesPerFrame} triángulos por fotograma, ${c0.ms} ms, ${(c0.bytes / 1048576).toFixed(1)} MB)`);
    ok(gl1 === gl0 && mc1.geometries <= mc0.geometries + 1 && mc1.textures <= mc0.textures + 2, `celebración sin contextos WebGL nuevos (${gl0}→${gl1}) ni fugas (geo ${mc0.geometries}→${mc1.geometries}, tex ${mc0.textures}→${mc1.textures})`);
    // fase 4: objetos ancla (14 tipos) y atrezo como sprites, sin fugas
    const TYPES = ['bench', 'sun_lounger', 'tree', 'lamppost', 'bin', 'fountain', 'bus_stop', 'ticket_machine', 'kiosk', 'stage', 'flag', 'table', 'beach_umbrella', 'palm_tree'];
    const anc = await page.evaluate((T) => T.map((t) => { const r = window.__ft3d.anchorRaw(t, 'std'); return { t, ms: r.ms, calls: r.calls, tris: r.triangles, meshes: r.meshes, w: r.w, h: r.h }; }), TYPES);
    const dec = await page.evaluate(() => ['bike_rack', 'ice_cream_cart', 'planter', 'vending', 'luggage_cart', 'hay', 'balloons', 'surfboards', 'sandcastle', 'cooler', 'kayak', 'shower'].map((t) => { const r = window.__ft3d.anchorRaw(t, 'std'); return { t, calls: r.calls, meshes: r.meshes, h: r.h }; }));
    // segunda pasada: las texturas procedurales compartidas ya están en caché → no debe crecer nada
    const ma0 = await page.evaluate(() => window.__ft3d.memory());
    await page.evaluate((T) => T.forEach((t) => window.__ft3d.anchorRaw(t, 'std')), [...TYPES, 'bike_rack', 'ice_cream_cart', 'planter', 'vending', 'luggage_cart', 'hay', 'balloons', 'surfboards', 'sandcastle', 'cooler', 'kayak', 'shower']);
    const ma1 = await page.evaluate(() => window.__ft3d.memory());
    report.anchors = anc;
    const aMax = anc.reduce((a, b) => (b.calls > a.calls ? b : a));
    ok(anc.every((a) => a.calls > 0 && a.h > 100 && a.meshes > 0), `14 anclas 3D renderizadas (máx ${aMax.calls} draw calls [${aMax.t}], ${Math.round(anc.reduce((a, b) => a + b.ms, 0))} ms en total)`);
    ok(dec.every((d) => d.calls > 0 && d.h > 20), `atrezo de bandas renderizado (${dec.length} tipos)`);
    ok(ma1.geometries <= ma0.geometries + 2 && ma1.textures <= ma0.textures + 2, `anclas y atrezo sin fugas al repetir (geo ${ma0.geometries}→${ma1.geometries}, tex ${ma0.textures}→${ma1.textures})`);
    // retrato "Look closer": iris de color legible (camiseta roja para no confundir el azul/verde)
    const por = await page.evaluate(async () => {
      const base = window.__ft3d.normalize({ ...window.__ft3d.uniform(77), top: 'tshirt', topColor: 'red', topPattern: 'plain', glasses: 'none', hat: 'none', hatColor: null, hairColor: 'black', skin: 'light', accessories: [] });
      const out = {};
      for (const eyes of ['brown', 'blue', 'green']) {
        const url = await window.__ft3d.portrait({ ...base, eyes }, 520);
        const img = new Image(); img.src = url; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let blue = 0, green = 0, opaque = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 200) continue;
          opaque++;
          const [r, gg, b] = [d[i], d[i + 1], d[i + 2]];
          if (b > 120 && b > r + 50 && b > gg + 20) blue++;
          if (gg > 100 && gg > r + 30 && gg > b + 30) green++;
        }
        out[eyes] = { w: img.width, blue, green, opaque };
      }
      return out;
    });
    report.portrait = por;
    ok(por.blue.blue > 150 && por.green.green > 150 && por.brown.blue < 40 && por.brown.green < 40 && por.blue.w === 520, `retrato 3D: iris legible (px azules ${por.blue.blue} / verdes ${por.green.green} / marrón ${por.brown.blue + por.brown.green})`);
    const ma2 = await page.evaluate(() => window.__ft3d.memory());
    ok(ma2.geometries <= ma1.geometries + 2 && ma2.textures <= ma1.textures + 2, `retratos sin fugas (geo ${ma1.geometries}→${ma2.geometries}, tex ${ma1.textures}→${ma2.textures})`);
    report.galleryAfter = await page.evaluate(() => window.__ft3d.stats());
    await ctx.close();
  }

  // ── 1b. preset A1-9: ronda T4 en el parque (gente sentada en bancas), anclas y atrezo ──
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${base}/games/find-them?unit=a1-9&seed=4067`);
    await page.getByTestId('mode-who').click();
    await page.getByRole('button', { name: /Park/ }).click();
    await page.getByTestId('ft-start').click();
    for (let r = 0; r <= 2; r++) {
      if (await page.getByTestId('ft-warm-go').isVisible().catch(() => false)) await page.getByTestId('ft-warm-go').click();
      await waitCrowd(page);
      if (r < 2) { await page.getByTestId('ft-giveup').click(); await page.getByTestId('ft-next').click(); await sleep(300); }
    }
    await page.waitForFunction(() => document.querySelectorAll('[data-anchor] img').length === document.querySelectorAll('[data-anchor]').length, null, { timeout: 120000 });
    const u9 = await page.evaluate(() => {
      const ANCH = ['bench', 'sun_lounger', 'tree', 'lamppost', 'bin', 'fountain', 'bus_stop', 'ticket_machine', 'kiosk', 'stage', 'flag', 'table', 'beach_umbrella', 'palm_tree'];
      const els = [...document.querySelectorAll('[data-anchor]')];
      const an = Object.fromEntries(els.map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.anchor, { el: e, ground: r.top + r.height * Number(e.dataset.ground), cx: r.x + r.width / 2, w: r.width, objH: r.height * Number(e.dataset.objh) }]; }));
      const minH = Math.min(...Object.values(an).map((a) => a.objH));
      const people = [...document.querySelectorAll('[data-on]')].map((e) => {
        const r = e.getBoundingClientRect(); const a = an[e.dataset.on];
        return { id: e.dataset.cid, on: e.dataset.on, posture: e.dataset.posture, dy: Math.abs(r.bottom - a.ground), dx: Math.abs(r.x + r.width / 2 - a.cx), half: a.w / 2, before: !!(a.el.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) };
      });
      const decor = [...document.querySelectorAll('[data-decor]')].map((e) => e.dataset.type);
      return { n: els.length, minH: Math.round(minH), people, decor, decorAnchorTypes: decor.filter((t) => ANCH.includes(t)).length, xray: document.querySelectorAll('[data-xray]').length, desc: document.querySelector('[data-testid="ft-desc"]')?.textContent };
    });
    report.unit9 = { ...u9, people: u9.people.length };
    const sit = u9.people.filter((p) => p.posture === 'sitting_on');
    ok(u9.n === 14 && u9.minH >= 48, `A1-9 parque: 14 anclas 3D visibles (objeto más pequeño ${u9.minH} px de alto a zoom normal)`);
    ok(u9.people.length > 0 && u9.people.every((p) => p.before && p.dy <= 3), `anclas ordenadas por profundidad: ${u9.people.length} personas ancladas dibujadas encima de su objeto y con el mismo suelo (|dy| ≤ 3 px)`);
    ok(sit.length >= 2 && sit.every((p) => /^(bench|sun_lounger)-/.test(p.on) && p.dx < p.half), `sentados sobre las bancas: ${sit.length} personas (${u9.desc})`);
    ok(u9.decor.length >= 4 && u9.decorAnchorTypes === 0, `atrezo en las bandas: ${u9.decor.length} objetos (${[...new Set(u9.decor)].join(', ')}), ninguno de tipo ancla`);
    await ctx.close();
  }

  // ── 1c. Guess who A1-9: retrato "Look closer" en 3D ──
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${base}/games/find-them?unit=a1-9&seed=4067`);
    await page.getByTestId('mode-guess').click();
    await page.getByTestId('ft-start').click();
    await page.getByTestId('gw-closer-0').click({ timeout: 120000 });
    await page.waitForFunction(() => document.querySelector('[data-portrait="3d"] img')?.complete, null, { timeout: 60000 });
    const sz = await page.evaluate(() => { const i = document.querySelector('[data-portrait="3d"] img'); return { w: i.naturalWidth, h: i.naturalHeight, svg: !!document.querySelector('[data-testid="gw-portrait"] svg[viewBox]:not(.lucide)') }; });
    ok(sz.w === 520 && sz.h === 520 && !sz.svg, `guess A1-9: retrato "Look closer" en 3D (${sz.w}×${sz.h}, sin SVG)`);
    await ctx.close();
  }

  // ── 2. modo "who" en el parque (60): toque correcto/incorrecto, zoom, arrastre, dispose al salir ──
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${base}/games/find-them?seed=4242&level=B1`);
    await page.getByTestId('mode-who').click();
    await page.getByTestId('ft-diff-range').fill('3'); // 3★ = 60 personas
    await page.getByRole('button', { name: /Park/ }).click();
    const t0 = Date.now();
    await page.getByTestId('ft-start').click();
    const sawLoading = await page.getByTestId('ft-loading').isVisible().catch(() => false);
    await waitCrowd(page);
    report.parkReadyMs = Date.now() - t0;
    ok(sawLoading, 'indicador de carga visible mientras se generan los sprites');
    ok(await page.locator('[data-cid]').count() === 60 && await page.locator('[data-cid] img').count() === 60, '60 personas con sprite');
    report.park = await page.evaluate(() => ({ stats: window.__ft3d.stats(), scene: window.__ft3dScene }));
    ok(!!report.park.scene && report.park.scene.tiles > 0, `fondo 3D del parque horneado (${JSON.stringify(report.park.scene)})`);
    const timer0 = await page.getByTestId('ft-time').textContent();
    ok(/0:0[0-2]/.test(timer0 || ''), `el reloj arranca al estar lista la multitud (${timer0})`);
    // ── fase 5: anclaje al suelo (escala continua, sombra de contacto por persona, hierba en los pies) ──
    await page.waitForFunction(() => { const s = document.querySelector('[data-testid="ft-shadows"]'); return s && s.complete && s.naturalWidth > 0; }, null, { timeout: 60000 });
    const ground = await page.evaluate(() => {
      const num = (v) => parseFloat(v);
      const ppl = [...document.querySelectorAll('[data-cid]')].map((e) => ({ id: e.dataset.cid, x: num(e.style.left), y: num(e.style.top), w: num(e.style.width), h: num(e.style.height), walker: e.dataset.walk !== undefined, on: e.dataset.on }));
      const sh = document.querySelector('[data-testid="ft-shadows"]');
      const k = sh.naturalWidth / num(sh.style.width);
      const c = document.createElement('canvas'); c.width = sh.naturalWidth; c.height = sh.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(sh, 0, 0);
      const st = ppl.filter((p) => !p.walker);
      const dark = st.filter((p) => { const d = g.getImageData(Math.round((p.x + p.w / 2) * k) - 1, Math.round((p.y + p.h) * k) - 2, 3, 3).data; let a = 0; for (let i = 3; i < d.length; i += 4) a = Math.max(a, d[i]); return a > 40; }).length;
      const by = [...ppl].sort((a, b) => a.y + a.h - (b.y + b.h));
      let bad = 0;
      for (let i = 1; i < by.length; i++) if (by[i].y + by[i].h > by[i - 1].y + by[i - 1].h + 0.5 && by[i].h < by[i - 1].h - 0.5) bad++;
      const img = document.querySelector('[data-cid] img');
      return { n: ppl.length, statics: st.length, dark, casters: Number(sh.dataset.casters), drawn: Number(sh.dataset.n), ms: Number(sh.dataset.ms), bad, distinct: new Set(ppl.map((p) => p.h.toFixed(1))).size, hMin: Math.min(...ppl.map((p) => p.h)), hMax: Math.max(...ppl.map((p) => p.h)), feet: document.querySelectorAll('[data-feet="grass"]').length, grade: img?.style.filter, walkers: ppl.filter((p) => p.walker).map((p) => p.id), walkersOn: ppl.filter((p) => p.walker && p.on).length };
    });
    report.ground = ground;
    ok(ground.drawn === ground.casters && ground.dark === ground.statics, `sombra de contacto bajo cada persona quieta: ${ground.dark}/${ground.statics} (capa de sombras: ${ground.drawn} siluetas proyectadas, ${ground.ms} ms)`);
    ok(ground.bad === 0 && ground.distinct > 20, `escala continua y monótona con la profundidad: ${ground.distinct} altos distintos (${ground.hMin.toFixed(0)}–${ground.hMax.toFixed(0)} px), 0 inversiones`);
    ok(ground.feet > 10, `hierba delante de los pies en el parque (${ground.feet} personas)`);
    ok(ground.walkers.length >= 0.25 * ground.n && ground.walkers.length <= 0.4 * ground.n && !ground.walkers.includes('0') && ground.walkersOn === 0, `caminantes: ${ground.walkers.length}/${ground.n} (${Math.round((100 * ground.walkers.length) / ground.n)} %), nunca el objetivo ni gente anclada`);
    // caminata: fotogramas que cambian, desplazamiento a la velocidad de la zancada y en la dirección en que miran
    const glW0 = await page.evaluate(() => window.__glCtx);
    const mW0 = await page.evaluate(() => window.__ft3d.memory());
    await page.waitForFunction(() => document.querySelectorAll('[data-walk="1"]').length >= 3, null, { timeout: 300000 });
    // (las hojas se preparan en segundo plano; se mide la velocidad cuando ya no compiten por la CPU)
    await page.waitForFunction(() => window.__ft3d.stats().walkQueue === 0 && document.querySelectorAll('[data-walk="0"]').length === 0, null, { timeout: 400000 }).catch(() => {});
    const walkSample = () => page.evaluate(() => ({ t: performance.now(), w: [...document.querySelectorAll('[data-walk="1"]')].map((e) => ({ id: e.dataset.cid, m: e.dataset.mode, f: e.dataset.frame, x: Number(e.dataset.wx), v: Number(e.dataset.speed), flip: /scaleX\(-1\)/.test(e.querySelector('[data-walk-sheet]')?.style.transform || '') })) }));
    let coherent = 0, wrongDir = 0, frames = 0, moving = 0;
    for (let rep = 0; rep < 6 && coherent < 3; rep++) {
      const a = await walkSample();
      await page.waitForTimeout(500);
      const b = await walkSample();
      const dt = (b.t - a.t) / 1000;
      for (const p of a.w) {
        const q = b.w.find((o) => o.id === p.id);
        if (!q || p.m !== 'walk' || q.m !== 'walk') continue;
        moving++;
        const dx = q.x - p.x;
        if (q.f !== p.f) frames++;
        if (Math.abs(dx) > 0.5 && (dx < 0) !== q.flip) wrongDir++;
        const r = Math.abs(dx) / (p.v * dt);
        if (r > 0.6 && r < 1.4) coherent++;
      }
    }
    report.walk = { coherent, wrongDir, frames, moving };
    ok(moving > 0 && frames > 0 && coherent >= 1 && wrongDir === 0, `caminata: ${moving} muestras andando, ${frames} con fotograma nuevo, ${coherent} a la velocidad de su zancada (±40 %), ${wrongDir} mirando al revés`);
    const wst = await page.evaluate(() => window.__ft3d.stats());
    const mW1 = await page.evaluate(() => window.__ft3d.memory());
    const glW1 = await page.evaluate(() => window.__glCtx);
    report.walkSheets = { n: wst.walks, mb: wst.walkMB, blobKB: wst.walkBlobKB, msAvg: wst.walkMsAvg, last: wst.lastWalk };
    ok(wst.walks >= ground.walkers.length && glW1 === glW0 && mW1.geometries <= mW0.geometries + 3 && mW1.textures <= mW0.textures + 2, `hojas de caminata: ${wst.walks} (${wst.walkMsAvg} ms de media cada una, ${wst.walkMB} MB decodificadas, ${wst.walkBlobKB} KB comprimidas), sin contextos nuevos (${glW0}→${glW1}) ni fugas (geo ${mW0.geometries}→${mW1.geometries}, tex ${mW0.textures}→${mW1.textures})`);
    // toque erróneo
    const wrongId = await page.evaluate(() => [...document.querySelectorAll('[data-cid]')].map((e) => Number(e.getAttribute('data-cid'))).find((i) => i !== 0));
    ok(await tapPerson(page, wrongId), `toque sobre la persona ${wrongId}`);
    await page.waitForTimeout(300);
    ok(/^\s*No\b/.test((await page.getByTestId('ft-msg').textContent()) || ''), 'toque incorrecto → mensaje "No…"');
    ok(await page.locator(`[data-cid="${wrongId}"][data-mark="wrong"] .ft-shake`).count() === 1, 'fallo: la persona se sacude y queda marcada');
    const heights = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-cid] img')].map((i) => i.naturalHeight))].sort());
    report.spriteHeights = heights;
    ok(heights.length >= 2 && heights.includes(264), `sprites a resolución según la franja (altos ${heights.join(', ')} px)`);
    // zoom (botón) y arrastre
    const tf0 = await page.evaluate(() => document.querySelector('[data-testid="ft-viewport"] > div').style.transform);
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await page.getByRole('button', { name: 'Zoom in' }).click();
    const tf1 = await page.evaluate(() => document.querySelector('[data-testid="ft-viewport"] > div').style.transform);
    ok(tf0 !== tf1 && /scale/.test(tf1), `zoom cambia la transformación (${tf0} → ${tf1})`);
    const vb = await page.getByTestId('ft-viewport').boundingBox();
    await page.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
    await page.mouse.down();
    await page.mouse.move(vb.x + vb.width / 2 - 120, vb.y + vb.height / 2 - 40, { steps: 6 });
    await page.mouse.up();
    const tf2 = await page.evaluate(() => document.querySelector('[data-testid="ft-viewport"] > div').style.transform);
    ok(tf2 !== tf1, 'arrastre desplaza la vista');
    await page.getByRole('button', { name: 'Fit' }).click();
    await page.waitForTimeout(200);
    // la celebración del objetivo se prepara en reposo al estar lista la multitud
    const prewarmed = await page.waitForFunction(() => window.__ft3d.stats().celebrations > 0, null, { timeout: 60000 }).then(() => true).catch(() => false);
    ok(prewarmed, 'celebración 3D del objetivo preparada en reposo');
    const gl0 = await page.evaluate(() => window.__glCtx);
    const mem0 = await page.evaluate(() => window.__ft3d.memory());
    await page.evaluate(() => { window.__ft3dCelebHold = 6; }); // congela un fotograma para comprobarlo con calma
    ok(await tapPerson(page, 0), 'toque sobre el objetivo');
    await page.waitForTimeout(300);
    ok(/Found|Encontrado/.test((await page.getByTestId('ft-msg').textContent()) || ''), 'toque correcto → "Found!"');
    ok(await page.locator('[data-cid="0"][data-mark="right"] canvas[data-celebrate="3d"]').count() === 1 && await page.locator('[data-cid="0"] .ft-ring').count() >= 1 && await page.locator('[data-cid="0"] .ft-jump').count() === 0, 'acierto: celebración 3D (salto con giro, brazos arriba y confeti) + anillo en el suelo');
    await page.evaluate(() => { window.__ft3dCelebHold = null; });
    await page.waitForTimeout(1500);
    const gl1 = await page.evaluate(() => window.__glCtx);
    const mem1 = await page.evaluate(() => window.__ft3d.memory());
    ok(await page.locator('canvas[data-celebrate]').count() === 0 && await page.locator('[data-cid="0"] .ft-jump').count() === 0 && await page.locator('[data-cid="0"] .ft-ring').count() >= 1, 'la celebración termina (≤ 1,2 s) y vuelve al sprite sin repetir el salto CSS');
    ok(gl1 === gl0 && mem1.geometries <= mem0.geometries + 1 && mem1.textures <= mem0.textures, `celebración en partida sin contextos nuevos (${gl0}→${gl1}) ni fugas (geo ${mem0.geometries}→${mem1.geometries}, tex ${mem0.textures}→${mem1.textures})`);
    ok(await page.getByTestId('ft-hud').isVisible(), 'barra de ronda visible');
    // salir: navegación SPA fuera del juego → el renderer se libera
    const aliveBefore = await page.evaluate(() => window.__ft3d.stats().alive);
    await page.getByRole('link', { name: /Games/ }).first().click();
    await page.waitForTimeout(5500);
    const after = await page.evaluate(() => window.__ft3d.stats());
    report.afterExit = after;
    ok(aliveBefore && !after.alive && after.textures === 0 && after.materials === 0, `renderer liberado al salir (alive ${aliveBefore}→${after.alive}, texturas ${after.textures}, materiales ${after.materials})`);
    await ctx.close();
  }

  // ── 2b. estación, festival y playa: fondo 3D horneado y multitud jugable ──
  for (const [label, sc] of [['Station', 'station'], ['Festival', 'festival'], ['Beach', 'beach']]) {
    const reduce = sc === 'station'; // prefers-reduced-motion: sin celebración 3D (fallback actual)
    const { ctx, page } = await newPage(browser, reduce ? { reducedMotion: 'reduce' } : {});
    await page.goto(`${base}/games/find-them?seed=99&level=A2`);
    await page.getByTestId('mode-who').click();
    await page.getByTestId('ft-diff-range').fill('1'); // 1★ = 24 personas
    await page.getByRole('button', { name: new RegExp(label) }).click();
    await page.getByTestId('ft-start').click();
    await waitCrowd(page);
    const info = await page.evaluate(() => window.__ft3dScene);
    report[sc] = info;
    ok(!!info && info.scene === sc && info.tiles > 0 && await page.locator('[data-cid] img').count() === 24, `${sc}: fondo 3D (${info?.ms} ms, ${info?.calls} draw calls) y 24 personas con sprite`);
    if (sc === 'festival') ok(info.bloom && info.bloom.ms >= 0, `festival: bloom real en el fondo (${JSON.stringify(info.bloom)})`);
    await page.waitForFunction(() => document.querySelector('[data-testid="ft-shadows"]')?.complete, null, { timeout: 60000 }).catch(() => {});
    const g5 = await page.evaluate(() => {
      const img = document.querySelector('[data-cid] img');
      const grade = img?.style.filter || 'none';
      const c = document.createElement('canvas'); c.width = c.height = 4;
      const x = c.getContext('2d'); x.filter = grade; x.fillStyle = '#d0312d'; x.fillRect(0, 0, 4, 4);
      const [r, g, b] = x.getImageData(1, 1, 1, 1).data;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = d === 0 ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      return { grade, rgb: [r, g, b], hue: Math.round(h), sat: Math.round((d / mx) * 100) / 100, feet: [...new Set([...document.querySelectorAll('[data-feet]')].map((e) => e.dataset.feet))], shadows: Number(document.querySelector('[data-testid="ft-shadows"]')?.dataset.n || 0), walkers: document.querySelectorAll('[data-walk]').length };
    });
    report[`${sc}Ground`] = g5;
    ok((g5.hue <= 12 || g5.hue >= 348) && g5.sat >= 0.65 && g5.shadows > 0, `${sc}: gradación de color sin cambiar la lectura de la ropa (rojo → hue ${g5.hue}°, sat ${g5.sat}; ${g5.grade}) y ${g5.shadows} sombras`);
    if (sc === 'beach') ok(g5.feet.includes('sand'), 'playa: pies hundidos en la arena');
    if (reduce) ok(g5.walkers === 0, 'station con prefers-reduced-motion: nadie camina');
    else ok(g5.walkers > 0, `${sc}: ${g5.walkers} caminantes`);
    if (!reduce) await page.waitForFunction(() => window.__ft3d.stats().celebrations > 0, null, { timeout: 60000 }).catch(() => {});
    ok(await tapPerson(page, 0), `${sc}: toque sobre el objetivo`);
    await page.waitForTimeout(150);
    const cel = await page.locator('canvas[data-celebrate="3d"]').count();
    ok(/Found|Encontrado/.test((await page.getByTestId('ft-msg').textContent()) || ''), `${sc}: encontrado`);
    if (reduce) ok(cel === 0 && await page.locator('[data-cid="0"] .ft-ring').count() >= 1, 'station con prefers-reduced-motion: sin celebración 3D, anillo estático (fallback)');
    else ok(cel === 1, `${sc}: celebración 3D al acertar`);
    await ctx.close();
  }

  // ── 3. modo "describe" (30) y "guess" ──
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${base}/games/find-them?seed=777&level=A1`);
    await page.getByTestId('mode-describe').click();
    await page.getByTestId('ft-diff-range').fill('1'); // 1★ = 24 personas
    await page.getByRole('button', { name: /Park/ }).click();
    await page.getByTestId('ft-start').click();
    await page.getByTestId('ft-reveal').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="ft-show"] img'), null, { timeout: 120000 });
    ok(true, 'describe: el descriptor ve a la persona en 3D');
    await page.getByTestId('ft-hide').click();
    await waitCrowd(page);
    ok(await tapPerson(page, 0), 'describe: toque sobre el objetivo');
    await page.waitForTimeout(300);
    ok(/Found|Encontrado/.test((await page.getByTestId('ft-msg').textContent()) || ''), 'describe: encontrado');
    await page.goto(`${base}/games/find-them?level=A2`);
    await page.getByTestId('mode-guess').click();
    await page.getByTestId('ft-start').click();
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="gw-cards"] img').length === 16, null, { timeout: 300000 });
    ok(true, 'guess: 16 cartas con sprite 3D');
    await page.locator('[data-testid^="chip-"]').first().click();
    ok((await page.getByTestId('gw-asked').textContent())?.includes('1'), 'guess: pregunta registrada');
    await ctx.close();
  }

  // ── 4. modo por equipos: móvil real + anfitrión simulado en el relay local ──
  {
    const { makePuzzle } = await jiti.import(path.join(ROOT, 'src/features/findthem/describe.ts'));
    const { planFt } = await jiti.import(path.join(ROOT, 'src/features/findthem/team.ts'));
    const q = planFt({ scene: 'park', level: 'A1', rounds: 1 }, 31337)[0];
    ok(makePuzzle(q.seed, q.level, q.diff).text === q.text, 'equipos: plan determinista');
    const code = 'FTQA' + Math.floor(Math.random() * 9000 + 1000);
    const hostId = 'host-qa' + Date.now();
    const host = new WebSocket(`ws://127.0.0.1:8787/room/${code}?id=${hostId}&role=host`);
    let answer = null;
    const teams = [];
    const pub = (peer) => ({ game: 'find-them', phase: 'round', set: { scene: 'park', level: 'A1', rounds: 1 }, round: 0, total: 1, q, limitMs: 60000, left: 60000, teams: teams.map((t) => ({ peer: t.peer, name: t.name, online: true, score: 0, answered: !!answer })), res: [], rev: null });
    host.on('message', (raw) => {
      const env = JSON.parse(String(raw));
      const d = env.d;
      if (env.f === '_sys' || !d) return;
      if (d.k === 'hi') { teams.push({ peer: env.f, name: d.name }); host.send(JSON.stringify({ t: env.f, d: { k: 'pub', st: pub(env.f) } })); }
      if (d.k === 'ans') { answer = d.a; host.send(JSON.stringify({ t: env.f, d: { k: 'ack', r: 0 } })); }
    });
    await new Promise((r, j) => { host.on('open', r); host.on('error', j); });
    const { ctx, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.goto(`${base}/teams/find-them/join/${code}`);
    await page.getByTestId('tj-name').fill('QA Team');
    await page.getByTestId('tj-go').click();
    await page.getByTestId('ft-phone').waitFor({ timeout: 60000 });
    await waitCrowd(page);
    ok(await page.locator('[data-cid] img').count() === 30, 'equipos (móvil 390×844): 30 personas con sprite');
    ok(await page.getByTestId('ft-confirm').isDisabled(), 'equipos: confirmar desactivado hasta tocar');
    // en móvil la vista arranca ampliada (2,6×): aleja del todo para que el objetivo esté en pantalla
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.waitForFunction(() => window.__ft3d.stats().celebrations > 0, null, { timeout: 60000 }).catch(() => {});
    await page.evaluate(() => { window.__ft3dCelebHold = 4; });
    const tapped = await tapPerson(page, 0);
    ok(tapped, 'equipos: toque sobre el objetivo');
    await page.waitForTimeout(300);
    ok(await page.locator('canvas[data-celebrate]').count() === 0 && await page.locator('[data-cid="0"] .ft-jump').count() === 0 && await page.locator('[data-cid="0"][data-mark="right"] .ft-ring').count() >= 1, 'equipos (móvil): al seleccionar solo se marca (anillo), sin celebración que revele si es correcto');
    ok(await page.getByTestId('ft-confirm').isEnabled(), 'equipos: el toque selecciona a la persona');
    await page.getByTestId('ft-confirm').click();
    for (let i = 0; i < 40 && !answer; i++) await sleep(100);
    ok(answer && answer.id === 0, `equipos: el anfitrión recibe la respuesta ${JSON.stringify(answer)}`);
    await sleep(400);
    ok(await page.locator('canvas[data-celebrate]').count() === 0, 'equipos: tras enviar (sin resultado aún) tampoco hay celebración');
    const t0 = teams[0];
    host.send(JSON.stringify({ t: t0.peer, d: { k: 'pub', st: { ...pub(t0.peer), phase: 'reveal', res: [{ peer: t0.peer, name: t0.name, ans: { id: 0 }, ok: true, pts: 100, ms: 1200, rank: 1 }] } } }));
    await page.getByTestId('tp-result').waitFor({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(400);
    ok(await page.locator('[data-testid="tp-result"][data-ok="1"]').count() === 1 && await page.locator('[data-cid="0"] canvas[data-celebrate="3d"]').count() === 1, 'equipos (móvil): celebración 3D solo cuando el resultado confirmado es correcto');
    await page.evaluate(() => { window.__ft3dCelebHold = null; });
    host.close();
    await ctx.close();
  }

  // ── 5. host de equipos (pantalla de profesor) carga sin errores ──
  {
    const { ctx, page } = await newPage(browser);
    await page.goto(`${base}/games/find-them/live`);
    await page.waitForTimeout(1500);
    ok(true, '/games/find-them/live carga');
    await ctx.close();
  }

  ok(errors.length === 0, `0 errores de consola${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
  console.log('\nINFORME', JSON.stringify(report, null, 1));
  await browser.close();
}

main()
  .catch((e) => { fail++; console.error(e); })
  .finally(() => {
    procs.forEach((p) => p.kill());
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
  });
