#!/usr/bin/env node
/**
 * Wear Them! (Find Them!): recorrido automático en navegador del personaje Rocketbox con ropa 3D.
 *
 *  1) Entrar, jugar y salir N veces: 0 errores de consola, sin pantalla "Something went wrong" y sin que
 *     `renderer.info.memory` (geometrías/texturas) crezca entre entradas.
 *  2) Cada prenda y cada accesorio de wearData.ts, uno a uno, sobre la ropa base: se mide cuántos píxeles aporta
 *     (se dibuja con y sin ella en el mismo fotograma) y su caja en el mundo (escala razonable). Captura de cada uno.
 *  3) Cuerpo entero con el conjunto completo de cada estación (mujer y hombre), primeros planos de pies
 *     (tenis, sandalias, botas, botines) y accesorios, poses de animación (clipping) y vista de celular 390×844.
 *  4) Vestir y desvestir todas las estaciones dos veces: la segunda vuelta no debe subir geometrías ni texturas.
 *
 * Necesita el servidor de desarrollo:  npx vite --port 5174 --strictPort
 * Uso: node scripts/test-wear-them.mjs [--base http://localhost:5174] [--out DIR] [--tag after] [--cycles 5]
 *        [--webgpu] [--skip-cycles] [--skip-tour] [--skip-mobile]
 * Sale con código 1 si algo falla.
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const has = (k) => process.argv.includes(`--${k}`);
const BASE = arg('base', 'http://localhost:5174');
const OUT = arg('out', path.resolve('tmp-wear-shots'));
const TAG = arg('tag', 'after');
const CYCLES = Number(arg('cycles', '5'));
const WEBGPU = has('webgpu');
/** Fases del recorrido (por defecto todas): items,seasons,feet,acc,leaks,mem */
const PHASES = new Set(arg('phases', 'items,seasons,feet,acc,leaks,mem').split(','));
fs.mkdirSync(OUT, { recursive: true });

const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const GPU_ARGS = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-unsafe-swiftshader'];

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('  FAIL', m); } };
const log = (...a) => console.log(...a);

async function launch() {
  const args = WEBGPU ? GPU_ARGS : GL_ARGS;
  try { return await chromium.launch({ args }); } catch { return chromium.launch({ args, executablePath: '/opt/pw-browsers/chromium' }); }
}

// Ruido del entorno de pruebas, no de la app: el WebGPU de SwiftShader (Dawn) pierde el dispositivo hasta con un
// cubo de three (la app vuelve a montar con WebGL2) y el proxy del sandbox corta peticiones externas (Supabase).
const ENV_NOISE = /Instance dropped in popErrorScope|WebGPU Device Lost|createBuffer failed, size \(\d+\) is too large|ERR_TUNNEL_CONNECTION_FAILED/;
const envNoise = [];
function watch(page) {
  const errs = [];
  const add = (t) => (ENV_NOISE.test(t) ? envNoise : errs).push(t);
  page.on('console', (m) => { if (m.type() === 'error') add(m.text().split('\n')[0]); });
  page.on('pageerror', (e) => add(`pageerror: ${e.message}`));
  return errs;
}

async function enter(page, season = 'winter') {
  if (!(await page.$('[data-testid=wt-main-start]'))) await page.goto(`${BASE}/games/find-them?mode=wear&season=${season}`, { waitUntil: 'networkidle' });
  await page.click(`[data-testid=wt-main-season-${season}]`);
  await page.click('[data-testid=wt-main-start]');
  await page.waitForSelector('[data-wt-hero=ready]', { timeout: 180000 });
  return page.evaluate(() => { const s = window.__wearStage; return { backend: s.backend, mem: { ...s.renderer.info.memory } }; });
}
const frames = (page, n = 3) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const errorScreen = async (page) => /something went wrong/i.test(await page.evaluate(() => document.body.innerText));

// ───────────────────────────── 1) entrar / jugar / salir ─────────────────────────────
async function cycles(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = watch(page);
  await page.goto(`${BASE}/games/find-them?mode=wear&season=winter`, { waitUntil: 'networkidle' });
  const mems = [];
  for (let i = 0; i < CYCLES; i++) {
    const season = ['winter', 'spring', 'summer', 'autumn', 'all'][i % 5];
    const e = await enter(page, season);
    for (let k = 0; k < 4; k++) {
      const c = await page.$('[data-correct="1"]:not([disabled])');
      if (!c) break;
      // un fallo y luego el acierto (gesto de "shrug" y de alegría)
      if (k === 1) { const w = await page.$('[data-testid=wt-choices] button:not([data-correct]):not([disabled])'); if (w) { await w.click(); await page.waitForTimeout(300); } }
      await c.click();
      await page.waitForTimeout(1900);
    }
    const after = await page.evaluate(() => { const s = window.__wearStage; return { mem: { ...s.renderer.info.memory }, stats: s.stats() }; });
    mems.push({ season, backend: e.backend, enter: e.mem, played: after.mem, garments: after.stats.garments.length });
    log(`  ciclo ${i + 1} ${season} ${e.backend}: entrada geo=${e.mem.geometries} tex=${e.mem.textures} · tras jugar geo=${after.mem.geometries} tex=${after.mem.textures} (${after.stats.garments.length} prendas)`);
    await page.click('[data-testid=wt-quit]');
    await page.waitForTimeout(700);
    const bad = await errorScreen(page);
    ok(!bad, `ciclo ${i + 1}: pantalla de error al salir`);
    if (bad) break;
    await page.waitForSelector('[data-testid=wt-main-start]', { timeout: 15000 });
  }
  // misma estación en la primera y la sexta entrada: misma memoria de partida
  const first = mems[0];
  for (const m of mems.slice(1)) ok(m.enter.textures <= first.enter.textures + 1, `texturas crecen entre entradas: ${first.enter.textures} → ${m.enter.textures}`);
  ok(errs.length === 0, `errores de consola en ciclos: ${errs.length}\n    ${errs.slice(0, 8).join('\n    ')}`);
  log(`  errores de consola (ciclos): ${errs.length}`);
  await page.close();
  return { mems, errors: errs.length, backend: mems[0]?.backend };
}

// ───────────────────────────── 2–4) recorrido de prendas ─────────────────────────────
const STAGE_SLOT = { outer: 'outer', top: 'top', bottoms: 'bottoms', shoes: 'feet', hands: 'hands', hat: 'head', ears: 'head', glasses: 'head', earrings: 'head', scarf: 'neck', tie: 'neck', necklace: 'neck', watch: 'neck', jewel: 'neck', bag: 'carry', umbrella: 'carry', backpack: 'carry' };
const FOCUS = { earmuffs: 'ears', earrings: 'ears', glasses: 'eyes', sunglasses: 'eyes', necklace: 'neck', scarf: 'neck', tie: 'top', bowTie: 'neck', watch: 'watch', bracelet: 'bracelet', headband: 'head', backpack: 'back', handbag: 'carry', umbrella: 'carry' };
const SLOT_FOCUS = { head: 'head', eyes: 'eyes', neck: 'neck', top: 'top', outer: 'outer', bottoms: 'bottoms', feet: 'feet', hands: 'hands', carry: 'carry' };
/** Píxeles mínimos (sobre 360 px de ancho, en primer plano) para dar una prenda por visible. */
const MIN_PX = { watch: 40, earrings: 6, necklace: 30, bracelet: 25 };
/** Píxeles (sobre 360 px de ancho, cuerpo entero) de una capa interior atravesando la exterior que se toleran (bordes). */
const LEAK_MAX = 25;
/** Igual, contra el calzado: la boca de la bota/tenis es una abertura y su borde da más ruido de profundidad. */
const LEAK_MAX_RIM = 45;
/** Tamaño (m) máximo razonable del lado mayor de la caja. */
const MAX_SIZE = { watch: 0.12, bracelet: 0.12, earrings: 0.2, necklace: 0.3, glasses: 0.25, sunglasses: 0.25, earmuffs: 0.3, tie: 0.62, bowTie: 0.16, headband: 0.3 };

async function shot(page, name) {
  const el = await page.$('[data-wt-hero]');
  const file = path.join(OUT, `${TAG}-${name}.png`);
  await el.screenshot({ path: file });
  return file;
}

async function quit(page) {
  await page.click('[data-testid=wt-quit]');
  await page.waitForTimeout(700);
  ok(!(await errorScreen(page)), 'pantalla de error al salir del recorrido');
}

async function tour(browser) {
  const allErrs = [];
  let page, errs;
  // cada fase en su propia página (SwiftShader se queda sin memoria si se visten cientos de prendas seguidas)
  const fresh = async () => {
    if (page) { await quit(page); allErrs.push(...errs); await page.close(); }
    page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    errs = watch(page);
    await page.goto(`${BASE}/games/find-them?mode=wear&season=winter`, { waitUntil: 'networkidle' });
    await enter(page, 'winter');
    await page.waitForTimeout(400);
  };
  const dress = async (who, traits, focus = 'full', yaw = 0.32) => {
    await page.evaluate(async ({ who, traits, focus, yaw }) => { const s = window.__wearStage; s.dress(who, traits); s.freeze(true, { focus, yaw }); await s.settle(); }, { who, traits, focus, yaw });
    await frames(page, 2);
  };
  const results = [];

  // 2) cada prenda y accesorio, uno a uno
  await fresh();
  if (PHASES.has('items')) {
  const items = await page.evaluate(() => Object.values(window.__wear.ITEMS).map((it) => ({ key: it.key, slot: it.slot, layer: it.layer, fem: !!it.fem, colors: it.colors })));
  for (const it of items) {
    for (const who of it.fem ? ['woman'] : ['woman', 'man']) {
      const traits = await page.evaluate(({ key, who }) => {
        const W = window.__wear;
        const base = W.makeOutfit('spring', who, 11).start;
        let t = { ...base, shoes: 'sneakers' };
        const item = W.ITEMS[key];
        if (item.fits && !item.fits(t)) t = { ...t, top: 'shirt', topColor: 'blue' };
        // los accesorios de muñeca se miran con manga corta; la corbata necesita camisa
        const c = item.colors.find((x) => x !== 'white') ?? null;
        return item.apply(t, c);
      }, { key: it.key, who });
      const focus = FOCUS[it.key] ?? SLOT_FOCUS[it.slot] ?? 'full';
      const yaw = it.key === 'backpack' ? Math.PI * 0.8 : it.key === 'watch' ? -0.62 : it.key === 'bracelet' ? 0.72 : it.layer === 'earrings' || it.key === 'earmuffs' ? 0.9 : 0.32;
      await dress(who, traits, focus, yaw);
      const slot = STAGE_SLOT[it.layer];
      const pr = await page.evaluate((slot) => window.__wearStage.probeSlot(slot), slot);
      const file = await shot(page, `item-${it.key}-${who}`);
      // de lado
      await page.evaluate(({ focus, yaw }) => { const s = window.__wearStage; s.freeze(true, { focus, yaw }); }, { focus, yaw: yaw + (it.key === 'backpack' ? -1.1 : 1.35) });
      await frames(page, 2);
      await shot(page, `item-${it.key}-${who}-side`);
      const min = MIN_PX[it.key] ?? 60;
      const maxS = MAX_SIZE[it.key] ?? 2.2;
      ok(pr && pr.px >= min, `${it.key} (${who}) apenas se ve: ${pr ? pr.px : 'sin piezas'} px (mín. ${min})`);
      if (pr) ok(Math.max(...pr.size) <= maxS && Math.max(...pr.size) > 0.01, `${it.key} (${who}) tamaño raro: ${pr.size}`);
      results.push({ key: it.key, who, px: pr?.px ?? 0, size: pr?.size, file });
    }
  }
  log('  prendas:', results.map((r) => `${r.key}/${r.who[0]}=${r.px}px`).join(' '));
  }

  // 3a) cuerpo entero por estación (conjunto completo)
  if (PHASES.has('seasons')) {
  await fresh();
  for (const season of ['winter', 'spring', 'summer', 'autumn']) {
    for (const who of ['woman', 'man']) {
      for (const seed of [3, 8]) {
        const t = await page.evaluate(({ season, who, seed }) => { const o = window.__wear.makeOutfit(season, who, seed); return o.steps[o.steps.length - 1].after; }, { season, who, seed });
        await dress(who, t, 'full', 0.32);
        await shot(page, `season-${season}-${who}-${seed}`);
        if (seed === 3) {
          await dress(who, t, 'full', Math.PI * 0.85);
          await shot(page, `season-${season}-${who}-back`);
          // poses de animación: alegría y vuelta a reposo, capturas a mitad del gesto
          await page.evaluate(() => { const s = window.__wearStage; s.freeze(false, { yaw: 0.6 }); s.celebrate(); });
          for (const ms of [500, 700]) { await page.waitForTimeout(ms); await page.evaluate(() => window.__wearStage.freeze(true)); await frames(page, 2); await shot(page, `pose-${season}-${who}-${ms}`); await page.evaluate(() => window.__wearStage.freeze(false)); }
        }
      }
    }
  }

  }

  // 3b) pies: tenis, sandalias, botas de invierno y botines, con pantalón y con shorts/falda
  if (PHASES.has('feet')) {
  await fresh();
  const feet = [['sneakers', 'jeans'], ['sandals', 'shorts'], ['winterBoots', 'jeans'], ['ankleBoots', 'skirt'], ['sneakers', 'shorts'], ['sandals', 'skirt']];
  for (const [shoe, bottoms] of feet) {
    for (const who of ['woman', 'man']) {
      if (bottoms === 'skirt' && who === 'man') continue;
      const t = await page.evaluate(({ shoe, bottoms, who }) => { const W = window.__wear; const b = W.makeOutfit('spring', who, 5).start; return W.ITEMS[shoe].apply(W.ITEMS[bottoms].apply(b, bottoms === 'jeans' ? 'blue' : 'navy'), 'brown'); }, { shoe, bottoms, who });
      await dress(who, t, 'feet', 0.55);
      const pr = await page.evaluate(() => window.__wearStage.probeSlot('feet'));
      ok(pr && pr.px > 300, `${shoe} (${who}) pies poco visibles: ${pr?.px}`);
      // apoya en el suelo: lo más bajo del calzado a ±1,5 cm de y=0
      if (pr) ok(Math.abs(pr.center[1] - pr.size[1] / 2) < 0.015, `${shoe} (${who}) no apoya en el suelo: base y=${(pr.center[1] - pr.size[1] / 2).toFixed(3)}`);
      await shot(page, `feet-${shoe}-${bottoms}-${who}`);
      await dress(who, t, 'feet', -0.25);
      await shot(page, `feet-${shoe}-${bottoms}-${who}-b`);
    }
  }

  }

  // 3c) accesorios juntos en primer plano
  if (PHASES.has('acc')) {
  await fresh();
  const accs = [
    ['woman', ['glasses', 'earrings', 'necklace'], 'head', 0.5],
    ['woman', ['watch', 'bracelet', 'handbag'], 'hands', 0.3],
    ['man', ['shirt', 'tie', 'watch', 'glasses'], 'top', 0.3],
    ['man', ['shirt', 'bowTie', 'sunglasses', 'cap'], 'head', 0.4],
    ['woman', ['headband', 'earrings', 'sunglasses'], 'head', 0.6],
    ['woman', ['beanie', 'scarf', 'mittens', 'coat'], 'outer', 0.4],
    ['man', ['earmuffs', 'gloves', 'downJacket', 'scarf'], 'outer', 0.4],
    ['man', ['sunHat', 'backpack', 'tshirt'], 'back', Math.PI * 0.8],
    ['woman', ['umbrella', 'rainJacket', 'cap'], 'carry', 0.3],
  ];
  for (const [who, keys, focus, yaw] of accs) {
    const t = await page.evaluate(({ who, keys }) => { const W = window.__wear; let t = { ...W.makeOutfit('spring', who, 5).start, shoes: 'sneakers' }; for (const k of keys) { const it = W.ITEMS[k]; t = it.apply(t, it.colors.find((c) => c !== 'white') ?? null); } return t; }, { who, keys });
    await dress(who, t, focus, yaw);
    await shot(page, `acc-${keys.join('-')}`);
  }

  }

  // 3d) auditoría de capas: en cada paso de cada conjunto (las cuatro estaciones, hombre y mujer), de frente, de
  // lado, de espaldas y en mitad del gesto de alegría, ninguna capa de dentro (piel, camiseta, pantalón) puede
  // salir por encima de la de fuera. probeLeak cuenta los píxeles de la capa de dentro que se ven con la de fuera
  // justo detrás (a menos de 2 cm): eso es tela (o piel) atravesando tela.
  const leaks = [];
  let checks = 0;
  const worst = {};
  if (PHASES.has('leaks')) {
  await fresh();
  for (const season of ['winter', 'spring', 'summer', 'autumn']) for (const who of ['woman', 'man']) for (const seed of [3, 8]) {
    const steps = await page.evaluate(({ season, who, seed }) => window.__wear.makeOutfit(season, who, seed).steps.map((s) => s.after), { season, who, seed });
    for (let k = 0; k < steps.length; k++) {
      const t = steps[k];
      const last = k === steps.length - 1;
      const views = last ? [['front', 0.32], ['side', 1.45], ['back', Math.PI * 0.9], ['pose', 0.6]] : [['front', 0.32], ['side', -1.45]];
      for (const [view, yaw] of views) {
        await dress(who, t, 'full', yaw);
        if (view === 'pose') {
          await page.evaluate(() => { const s = window.__wearStage; s.freeze(false, { yaw: 0.6 }); s.celebrate(); });
          await page.waitForTimeout(550);
          await page.evaluate(() => window.__wearStage.freeze(true));
          await frames(page, 2);
        }
        const r = await page.evaluate(async (t) => {
          const s = window.__wearStage, out = {};
          const pairs = [
            ['body', ['top', 'bottoms', 'outer', 'neck', 'head']],
            ['top', ['outer', 'neck']],
            ['bottoms', ['top', 'outer']],
            ...(t.shoes === 'sandals' ? [] : [['body@feet', ['feet']]]),
            ...(t.winterBoots && t.shoes !== 'sneakers' && t.shoes !== 'sandals' ? [['bottoms@feet', ['feet']]] : []),
          ];
          for (const [key, outers] of pairs) { const q = await s.probeLeak(key.split('@')[0], outers); if (q) out[key] = q.px; }
          return out;
        }, t);
        checks++;
        const over = Object.entries(r).filter(([inner, px]) => px > (inner.includes('@') ? LEAK_MAX_RIM : LEAK_MAX));
        for (const [inner, px] of over) leaks.push({ season, who, seed, step: k, view, inner, px, garments: Object.keys(t).length });
        for (const [inner, px] of Object.entries(r)) worst[inner] = Math.max(worst[inner] ?? 0, px);
        if (over.length) await shot(page, `leak-${season}-${who}-${seed}-${k}-${view}`);
      }
    }
  }
  log(`  auditoría de capas: ${checks} vistas, ${leaks.length} con capas atravesadas (> ${LEAK_MAX} px; calzado > ${LEAK_MAX_RIM} px)`);
  log(`  peor caso por capa (px): ${JSON.stringify(worst)}`);
  for (const l of leaks.slice(0, 12)) log(`    ${l.season}/${l.who}/${l.seed} paso ${l.step} ${l.view}: ${l.inner} ${l.px} px`);
  ok(leaks.length === 0, `capas que atraviesan: ${leaks.length}`);
  }

  // 4) memoria: vestir todas las estaciones dos veces; la segunda vuelta no sube
  let m1 = null, m2 = null;
  if (PHASES.has('mem')) {
  await fresh();
  const memRound = async () => {
    for (const season of ['winter', 'spring', 'summer', 'autumn']) for (const who of ['woman', 'man']) for (const seed of [1, 2, 3]) {
      const o = await page.evaluate(({ season, who, seed }) => window.__wear.makeOutfit(season, who, seed).steps.map((s) => s.after), { season, who, seed });
      for (const t of o) { await page.evaluate(({ who, t }) => { window.__wearStage.dress(who, t); window.__wearStage.tick(); }, { who, t }); await frames(page, 1); } // se dibuja sí o sí: lo que no se dibuja no cuenta en la vuelta 1
    }
    return page.evaluate(() => ({ ...window.__wearStage.renderer.info.memory }));
  };
  m1 = await memRound();
  m2 = await memRound();
  log(`  memoria tras vuelta 1: geo=${m1.geometries} tex=${m1.textures} · vuelta 2: geo=${m2.geometries} tex=${m2.textures}`);
  ok(m2.geometries <= m1.geometries && m2.textures <= m1.textures, `memoria crece al repetir conjuntos: ${JSON.stringify(m1)} → ${JSON.stringify(m2)}`);
  }

  // salida limpia
  await quit(page);
  allErrs.push(...errs);
  await page.close();
  ok(allErrs.length === 0, `errores de consola en el recorrido: ${allErrs.length}\n    ${allErrs.slice(0, 8).join('\n    ')}`);
  log(`  errores de consola (recorrido): ${allErrs.length}`);
  return { results, leaks, checks, mem: [m1, m2], errors: allErrs.length };
}

async function screens(browser) {
  for (const [name, vp] of [['desktop', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: name === 'mobile' ? 2 : 1, isMobile: name === 'mobile', hasTouch: name === 'mobile' });
    const errs = watch(page);
    await page.goto(`${BASE}/games/find-them?mode=wear&season=winter`, { waitUntil: 'networkidle' });
    await enter(page, 'winter');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(OUT, `${TAG}-ui-${name}.png`) });
    const c = await page.$('[data-correct="1"]:not([disabled])');
    if (c) { await c.click(); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, `${TAG}-ui-${name}-solved.png`) }); }
    await page.click('[data-testid=wt-quit]');
    await page.waitForTimeout(600);
    ok(!(await errorScreen(page)), `${name}: pantalla de error al salir`);
    ok(errs.length === 0, `${name}: errores de consola ${errs.length}: ${errs.slice(0, 4).join(' | ')}`);
    await page.close();
  }
}

const browser = await launch();
const report = {};
try {
  if (!has('skip-cycles')) { log(`1) Entrar/jugar/salir ×${CYCLES}${WEBGPU ? ' (WebGPU pedido)' : ''}`); report.cycles = await cycles(browser); }
  if (!has('skip-tour')) { log('2–4) Recorrido de prendas'); report.tour = await tour(browser); }
  if (!has('skip-mobile')) { log('Capturas de escritorio y celular'); await screens(browser); }
} catch (e) {
  fail++;
  console.log('  FAIL excepción:', e.message);
} finally {
  await browser.close();
}
if (envNoise.length) {
  const kinds = [...new Set(envNoise.map((t) => t.match(ENV_NOISE)?.[0] ?? t))];
  log(`  ruido del entorno (no cuenta como fallo): ${envNoise.length} · ${kinds.join(' | ')}`);
}
report.envNoise = envNoise.length;
fs.writeFileSync(path.join(OUT, `${TAG}-report.json`), JSON.stringify(report, null, 1));
console.log(`\n${pass} ok, ${fail} fallos · capturas en ${OUT}`);
process.exit(fail ? 1 : 0);
