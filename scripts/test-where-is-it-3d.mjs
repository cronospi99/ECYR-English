#!/usr/bin/env node
/**
 * "Where Is It?" 3D — prueba en Node + navegador (Playwright + Chromium preinstalado; headless usa el backend
 * WebGL2 de WebGPURenderer sobre SwiftShader: sirve para errores, conteos y capturas, no para fps).
 *   npm run test:whereisit3d                    (arranca Vite si hace falta)
 *   WII_URL=http://localhost:5393 npm run test:whereisit3d
 *   WII_SHOTS=/ruta  → guarda capturas (5 escenas escritorio DSF 2, 1 móvil, secuencia de caída)
 *
 * Comprueba:
 *  1. (Node) la proyección de cada ancla 3D coincide con su caja 2D; las poses de reposo de place() caen sobre su
 *     caja; la física termina EXACTAMENTE en la pose de reposo (con y sin movimiento reducido).
 *  2. (Navegador) 0 errores de consola; las 5 escenas en 3D con ≤ 250 draw calls; rondas Follow (arrastrar desde la
 *     bandeja, "Detrás", Comprobar) con el mismo veredicto que la lógica 2D calculada aquí con relations.ts; un fallo
 *     a propósito y su corrección en arco; Describe (acierto y fallo); miniaturas 3D en la bandeja; el objeto
 *     sostenido durante el arrastre; sin fugas (renderers / geometrías / texturas estables al cambiar de escena 5
 *     veces) y el renderer se libera al salir; fallback 2D con ?wii3d=0.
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
const L = await jiti.import(path.join(ROOT, 'src/features/whereisit/gfx/layout.ts'));
const PH = await jiti.import(path.join(ROOT, 'src/features/whereisit/gfx/physics.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; if (process.env.WII_VERBOSE) console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const info = (m) => console.log('  ·', m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCENES = process.env.WII_SCENES ? process.env.WII_SCENES.split(',') : E.DATA.scenes.map((s) => s.id);

// ------------------------------------------------------------------------------------------- 1. Node
console.log('1) proyección y física (Node)');
{
  let worst = 0, n = 0, near = 0;
  for (const sc of E.DATA.scenes) {
    const w = L.buildWorld(sc);
    for (const f of w.frames) {
      if (f.mount === 'floor') {
        const fb = L.project(w.cam, [(f.x0 + f.x1) / 2, 0, f.zf]);
        const tm = L.project(w.cam, [(f.x0 + f.x1) / 2, f.y1, (f.zf + f.zb) / 2]);
        const l = L.project(w.cam, [f.x0, 0, f.zf]), r = L.project(w.cam, [f.x1, 0, f.zf]);
        const e = Math.max(Math.abs(fb.sy - (f.box.y + f.box.h)), Math.abs(tm.sy - f.box.y), Math.abs(l.sx - f.box.x), Math.abs(r.sx - (f.box.x + f.box.w)));
        worst = Math.max(worst, e);
        ok(e < 0.01 || f.y1 <= 0.15, `${sc.id}/${f.id}: el ancla 3D proyecta sobre su caja 2D (error ${e.toFixed(4)})`);
      }
    }
    // every Describe / correction position: the rest pose lands on (or right by) its 2D box
    for (const it of E.DATA.items.filter((i) => i.scene === sc.id)) {
      for (const st of E.stepsOf(it)) {
        const def = sc.objects.find((o) => o.id === st.object);
        const ids = E.anchorsForRelation(sc, st.relation, st.anchors).filter((id) => id === 'room' || sc.anchors.some((a) => a.id === id));
        if (!def || !ids.length) continue;
        const boxes = ids.map((id) => E.anchorBox(sc, id));
        const others = sc.anchors.filter((a) => !ids.includes(a.id)).map((a) => E.anchorBox(sc, a.id));
        const p = R.place(st.relation, def, boxes, others);
        const box = { x: p.x, y: p.y, w: def.w, h: def.h, z: p.z };
        const rest = L.solve(w, box, { w: 0.6, d: 0.6 }, { rel: st.relation, anchors: ids });
        const rb = L.restBox(w, rest, { w: 0.6, d: 0.6 });
        const dx = Math.abs((rb.x0 + rb.x1) / 2 - (box.x + box.w / 2)), dy = Math.abs(rb.y1 - (box.y + box.h));
        n++;
        if (dx <= 0.06 && dy <= 0.08) near++;
        ok(Number.isFinite(rest.x + rest.y + rest.z + rest.s) && rest.s > 0, `${it.id}: pose 3D válida (${st.relation})`);
      }
    }
  }
  info(`error máx. de proyección de anclas: ${worst.toFixed(4)} (fracción de pantalla)`);
  info(`poses de reposo junto a su caja 2D (≤ 0.06 en x, ≤ 0.08 en la base): ${near}/${n}`);
  ok(near / n >= 0.85, `≥ 85 % de las poses de reposo caen sobre su caja 2D (${near}/${n})`);
  // physics always ends exactly on the rest pose, with or without reduced motion
  for (const reduced of [false, true]) {
    const target = { x: 1.2, y: 0.5, z: -6, s: 0.3, support: 'top' };
    const b = PH.newBody(target, [0.8, 1.4, -5.5]);
    PH.drop(b, target);
    let t = 0, bounced = false, minY = Infinity;
    while (PH.step(b, 1 / 60, reduced) && t < 10) { t += 1 / 60; minY = Math.min(minY, b.p[1]); if (b.v[1] > 0.01) bounced = true; }
    ok(b.mode === 'rest' && b.p[0] === target.x && b.p[1] === target.y && b.p[2] === target.z, `física (${reduced ? 'reducida' : 'normal'}): se asienta exactamente en la pose (${t.toFixed(2)} s)`);
    ok(minY >= target.y - 1e-9, `física (${reduced ? 'reducida' : 'normal'}): nunca atraviesa la superficie`);
    ok(reduced ? !bounced : bounced, `física (${reduced ? 'reducida' : 'normal'}): ${reduced ? 'sin rebotes' : 'rebota'}`);
    const a = PH.newBody(target);
    PH.arcTo(a, { ...target, x: 2, z: -7 }, reduced);
    let k = 0;
    while (PH.step(a, 1 / 60, reduced) && k < 600) k++;
    ok(a.mode === 'rest' && a.p[0] === 2 && a.p[2] === -7, `arco (${reduced ? 'reducido' : 'normal'}): llega a la pose`);
  }
}

// things put "on" a seat rest on its cushion: between the arms, at the cushion's height, never in an armrest
{
  const SEATS = new Set(['sofa', 'armchair', 'bench', 'chair']);
  let n = 0, bad = 0;
  for (const sc of E.DATA.scenes) {
    const w = L.buildWorld(sc);
    for (const f of w.frames) {
      if (!SEATS.has(f.type) || f.mount !== 'floor') continue;
      const [a, b] = L.restSpanX(f);
      for (const def of sc.objects) for (let i = 0; i <= 20; i++) {
        const cx = f.box.x + (f.box.w * i) / 20;
        const box = { x: cx - def.w / 2, y: f.box.y - def.h, w: def.w, h: def.h, z: f.box.z + 0.01 };
        const dims = { w: 0.9, d: 0.8 };
        const r = L.solve(w, box, dims);
        if (r.anchor !== f.id || (r.support !== 'top' && r.support !== 'in')) continue;
        n++;
        const hw = (r.s * dims.w) / 2;
        const inside = r.x - hw >= a - 0.005 && r.x + hw <= b + 0.005 && Math.abs(r.y - (r.support === 'top' ? f.top : r.y)) < 1e-6;
        if (!inside) { bad++; if (bad <= 5) console.log('  FAIL', `${sc.id}/${f.id}/${def.id}: fuera del cojín (x ${r.x.toFixed(2)})`); }
      }
    }
  }
  info(`objetos soltados sobre asientos que quedan en el cojín: ${n - bad}/${n}`);
  ok(bad === 0, 'lo que va "on" un sofá, sillón, banca o silla queda sobre el cojín, sin meterse en los brazos');
}

// ------------------------------------------------------------------------------------------- 2. browser
const procs = [];
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
async function server() {
  if (process.env.WII_URL) return process.env.WII_URL;
  const port = 5394;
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
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const SHOTS = process.env.WII_SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const errors = [];
const IGNORE = /supabase|Failed to load resource|ERR_|net::|GPU stall|No available adapters|WebGL2 backend|peerjs/i;

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, ...opts });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e.stack || e)));
  return page;
}
const stats = (page) => page.evaluate(() => window.__wii3d?.stats() ?? null);
async function waitIdle(page, ms = 60000) {
  await page.waitForFunction(() => window.__wii3d?.stats().idle, null, { timeout: ms }).catch(() => undefined);
}
async function startRound(page, base, mode, scene, extra = '') {
  await page.goto(`${base}/games/where-is-it?scene=${scene}${extra}`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId(`mode-${mode}`).click();
  await page.getByTestId('wii-start').click();
  await page.getByTestId('wii-scene').waitFor();
}
async function wait3D(page) {
  return page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 90000 }).then(() => true, () => false);
}

/** Same maths as Follow's drop (WhereIsItPage end()) + verify(), with integer pointer coordinates. */
function expectFollow(sc, it, drops) {
  const placed = {};
  const anchorPlaced = sc.anchors.map((a) => ({ anchor: E.anchorBox(sc, a.id), surface: a.surface, container: a.container }));
  for (const d of drops) {
    const def = sc.objects.find((o) => o.id === d.id);
    const x = Math.max(0, Math.min(1 - def.w, (d.px - d.rect.x) / d.rect.width - def.w / 2));
    const y = Math.max(0, Math.min(1 - def.h, (d.py - d.rect.y) / d.rect.height - def.h / 2));
    const s = R.snapDrop({ x, y, w: def.w, h: def.h, z: 0 }, anchorPlaced);
    placed[d.id] = { x: s.x, y: s.y, layer: d.back ? 'back' : 'auto' };
  }
  const boxOf = (id) => {
    const p = placed[id], def = sc.objects.find((o) => o.id === id);
    if (!p || !def) return null;
    const b = { x: p.x, y: p.y, w: def.w, h: def.h, z: 0 };
    return { ...b, z: R.depthFor(b, sc.anchors.map((a) => E.anchorBox(sc, a.id)), p.layer) };
  };
  for (const s of E.stepsOf(it)) {
    const box = boxOf(s.object);
    const A = s.anchors.map((id) => E.anchorBox(sc, id) ?? boxOf(id));
    if (!box || A.some((a) => !a)) continue;
    if (!R.check(s.relation, box, A)) return false;
  }
  return true;
}

/** Drag a tray object to the centre of `box` (scene fractions). Returns the pointer used. */
async function dragTo(page, id, box, back) {
  await page.getByTestId('wii-tray').scrollIntoViewIfNeeded();
  const rect = await page.getByTestId('wii-scene').evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  const src = await page.locator(`[data-tray="${id}"]`).boundingBox();
  const px = Math.round(rect.x + (box.x + box.w / 2) * rect.width), py = Math.round(rect.y + (box.y + box.h / 2) * rect.height);
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  const steps = 6;
  for (let i = 1; i <= steps; i++) await page.mouse.move(src.x + src.width / 2 + ((px - src.x - src.width / 2) * i) / steps, src.y + src.height / 2 + ((py - src.y - src.height / 2) * i) / steps);
  const heldNow = await stats(page);
  await page.mouse.up();
  if (back) await page.getByTestId('wii-back').click();
  return { id, px, py, rect, back, held: heldNow?.objects?.find((o) => o.id === id)?.mode };
}

async function playFollow(page, sc, wrong) {
  const itemId = await page.locator('[data-item]').getAttribute('data-item');
  const it = E.DATA.items.find((i) => i.id === itemId);
  const placedBoxes = {};
  const drops = [];
  for (const s of E.stepsOf(it)) {
    const def = sc.objects.find((o) => o.id === s.object);
    const want = E.anchorsForRelation(sc, s.relation, s.anchors);
    const B = s.anchors.map((id) => E.anchorBox(sc, id) ?? placedBoxes[id]).filter(Boolean);
    let p = R.place(s.relation, def, B, sc.anchors.filter((a) => !want.includes(a.id)).map((a) => E.anchorBox(sc, a.id)));
    if (wrong) p = { x: 0.02, y: 0.02, z: 10 };
    const box = { x: p.x, y: p.y, w: def.w, h: def.h, z: p.z };
    placedBoxes[s.object] = box;
    const back = !wrong && B.length > 0 && p.z < Math.max(...B.map((b) => b.z));
    drops.push(await dragTo(page, s.object, box, back));
  }
  if (await page.getByTestId('wii-check').isDisabled()) {
    const objs = await page.locator('[data-obj]').evaluateAll((els) => els.map((e) => e.getAttribute('data-obj')));
    console.log('    (depuración) Comprobar desactivado', it.id, JSON.stringify(E.stepsOf(it)), 'colocados', objs, JSON.stringify(drops.map((d) => [d.id, d.px, d.py])));
  }
  await page.getByTestId('wii-check').click({ timeout: 90000 });
  const fb = page.getByTestId('wii-feedback');
  await fb.waitFor();
  const okUI = (await fb.getAttribute('class')).includes('d8f8e4');
  return { it, okUI, expected: expectFollow(sc, it, drops), drops };
}

const base = await server();
// the Chromium that ships with this Playwright version, or the preinstalled one when that build is not downloaded
const EXE = [process.env.PW_CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && fs.existsSync(p) && !fs.existsSync(chromium.executablePath()));
const browser = await chromium.launch({ args: ARGS, ...(EXE ? { executablePath: EXE } : {}) });
try {
  // warm-up: Vite pre-bundles three/webgpu on first use
  {
    const page = await newPage(browser);
    await startRound(page, base, 'describe', 'park');
    await wait3D(page);
    await page.context().close();
  }

  console.log('2) Follow / Describe en las 5 escenas (3D)');
  const page = await newPage(browser);
  const perScene = {};
  for (const id of SCENES) {
    const sc = E.DATA.scenes.find((s) => s.id === id);
    await startRound(page, base, 'follow', id);
    ok(await wait3D(page), `${id}: la escena se dibuja en 3D`);
    await waitIdle(page);
    const st0 = await stats(page);
    ok(st0?.renderers === 1, `${id}: un solo renderer (${st0?.renderers})`);
    ok(st0 && st0.drawCalls > 0 && st0.drawCalls <= 250, `${id}: draw calls ≤ 250 (${st0?.drawCalls})`);
    perScene[id] = { drawCalls: st0?.drawCalls, triangles: st0?.triangles, backend: st0?.backend, quality: st0?.quality };
    // 3D thumbnails in the tray
    await page.waitForFunction(() => document.querySelectorAll('[data-tray] img[data-thumb3d]').length > 0, null, { timeout: 30000 }).catch(() => undefined);
    ok((await page.locator('[data-tray] img[data-thumb3d]').count()) > 0, `${id}: miniaturas 3D en la bandeja`);
    // round 1: right answer
    const r1 = await playFollow(page, sc, false);
    ok(r1.okUI === r1.expected, `${id}/${r1.it.id}: Follow mismo veredicto que la lógica 2D (UI ${r1.okUI}, 2D ${r1.expected}, "${r1.it.relation}")`);
    ok(r1.drops.every((d) => d.held === 'held'), `${id}: el objeto se sostiene en 3D durante el arrastre (${r1.drops.map((d) => d.held).join(',')})`);
    await waitIdle(page);
    const st1 = await stats(page);
    ok(st1.objects.length === E.stepsOf(r1.it).length && st1.objects.every((o) => o.mode === 'rest' || o.mode === 'hover'), `${id}: tras soltar, los objetos se asientan (${st1.objects.map((o) => `${o.id}:${o.support}/${o.mode}`).join(' ')})`);
    ok(st1.objects.every((o) => o.p.every((v, i) => Math.abs(v - o.target[i]) < 0.02 * o.s + 1e-6)), `${id}: pose final = pose de reposo`);
    perScene[id].drawCallsPlaced = st1.drawCalls;
    ok(st1.drawCalls <= 250, `${id}: draw calls con objetos ≤ 250 (${st1.drawCalls})`);
    if (SHOTS) await page.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, `follow-${id}-dsf1.png`) });
    // round 2: wrong on purpose → corrected with an arc
    await page.getByTestId('wii-next').click();
    await page.waitForFunction(() => document.querySelector('[data-testid=wii-scene]')?.getAttribute('data-3d') === '1', null, { timeout: 30000 }).catch(() => undefined);
    await waitIdle(page);
    const r2 = await playFollow(page, sc, true);
    ok(r2.okUI === r2.expected, `${id}/${r2.it.id}: fallo a propósito, mismo veredicto (UI ${r2.okUI}, 2D ${r2.expected})`);
    if (!r2.okUI) {
      await page.waitForTimeout(200);
      const mid = await stats(page);
      ok(mid.objects.some((o) => o.mode === 'arc' || o.mode === 'fall' || o.mode === 'hover' || o.mode === 'rest'), `${id}: la corrección viaja en arco (${mid.objects.map((o) => o.mode).join(',')})`);
      await waitIdle(page);
    }
  }

  console.log('3) Describe');
  for (const id of SCENES) {
    await startRound(page, base, 'describe', id);
    await wait3D(page);
    await waitIdle(page);
    const before = (await stats(page)).objects[0];
    const wrong = page.locator('[data-testid^=wii-opt-][data-correct="0"]').first();
    await wrong.click();
    const fb = page.getByTestId('wii-feedback');
    await fb.waitFor();
    ok(!(await fb.getAttribute('class')).includes('d8f8e4'), `${id}: Describe, opción incorrecta → fallo`);
    await page.waitForTimeout(400);
    const moved = (await stats(page)).objects[0];
    ok(!!before && !!moved && moved.target.some((v, i) => Math.abs(v - before.target[i]) > 1e-3) || (before?.target.join() === moved?.target.join()), `${id}: el objeto muestra la opción elegida (${before?.support} → ${moved?.support})`);
    await page.getByTestId('wii-next').click();
    await wait3D(page);
    await waitIdle(page);
    await page.locator('[data-testid^=wii-opt-][data-correct="1"]').first().click();
    ok((await page.getByTestId('wii-feedback').getAttribute('class')).includes('d8f8e4'), `${id}: Describe, opción correcta → acierto`);
  }

  console.log('4) fugas al cambiar de escena (5 veces) y liberación');
  const seq = [];
  for (const id of [...SCENES, SCENES[0]]) {
    await startRound(page, base, 'follow', id);
    await wait3D(page);
    await waitIdle(page);
    const s = await stats(page);
    seq.push({ id, renderers: s.renderers, created: s.created, geometries: s.geometries, textures: s.textures });
  }
  info(seq.map((s) => `${s.id}: r${s.renderers} g${s.geometries} t${s.textures}`).join(' · '));
  ok(seq.every((s) => s.renderers === 1), 'siempre 1 renderer vivo');
  ok(seq[0].geometries === seq[seq.length - 1].geometries, `geometrías estables al volver a la misma escena (${seq[0].geometries} → ${seq[seq.length - 1].geometries})`);
  ok(Math.max(...seq.map((s) => s.textures)) - Math.min(...seq.map((s) => s.textures)) <= 1, `texturas estables (${seq.map((s) => s.textures).join(',')})`);
  ok(seq[seq.length - 1].created === seq[0].created, `no se crean renderers nuevos al cambiar de escena (${seq[0].created} → ${seq[seq.length - 1].created})`);
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4800);
  const gone = await stats(page);
  ok(!gone || (!gone.alive && gone.renderers === 0), `al salir del juego el renderer se libera (${JSON.stringify(gone && { alive: gone.alive, renderers: gone.renderers })})`);
  await page.context().close();

  console.log('5) fallback 2D (?wii3d=0)');
  {
    const p2 = await newPage(browser);
    await startRound(p2, base, 'follow', 'kitchen', '&wii3d=0');
    await p2.waitForLoadState('networkidle').catch(() => undefined);
    await p2.waitForTimeout(1500);
    ok((await p2.getByTestId('wii-scene').getAttribute('data-3d')) === '0' && (await p2.locator('canvas[data-wii3d]').count()) === 0, 'sin 3D: escena DOM/SVG');
    const r = await playFollow(p2, E.DATA.scenes.find((s) => s.id === 'kitchen'), false);
    ok(r.okUI === r.expected, `2D: mismo veredicto (UI ${r.okUI}, 2D ${r.expected})`);
    await p2.context().close();
  }

  if (SHOTS) {
    console.log('6) capturas');
    const p3 = await newPage(browser, { deviceScaleFactor: 2 });
    for (const id of SCENES) {
      await startRound(p3, base, 'follow', id);
      await wait3D(p3);
      await waitIdle(p3);
      await playFollow(p3, E.DATA.scenes.find((s) => s.id === id), false);
      await waitIdle(p3, 120000);
      await p3.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, `desktop-${id}.png`) });
    }
    // fall sequence: hold a cup high over the living-room table and let go
    await startRound(p3, base, 'follow', 'living-room');
    await wait3D(p3);
    await waitIdle(p3);
    const sc = E.DATA.scenes.find((s) => s.id === 'living-room');
    const firstTray = await p3.locator('[data-tray]').first().getAttribute('data-tray');
    const def = sc.objects.find((o) => o.id === firstTray);
    const table = sc.anchors.find((a) => a.id === 'table');
    const rect = await p3.getByTestId('wii-scene').evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    const src = await p3.locator(`[data-tray="${firstTray}"]`).boundingBox();
    const px = rect.x + (table.x + table.w / 2) * rect.width, py = rect.y + (table.y - def.h / 2) * rect.height;
    await p3.mouse.move(src.x + 30, src.y + 30);
    await p3.mouse.down();
    for (let i = 1; i <= 8; i++) await p3.mouse.move(src.x + 30 + ((px - src.x - 30) * i) / 8, src.y + 30 + ((py - src.y - 30) * i) / 8);
    // held over the table (the drop is already snapped onto it): wait until the held pose is reached
    await p3.waitForFunction(() => { const o = window.__wii3d?.stats().objects[0]; return o && o.mode === 'held' && o.p[1] > o.target[1] + o.s * 0.4; }, null, { timeout: 60000 }).catch(() => undefined);
    await p3.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, 'fall-0-held.png') });
    // slow motion so the captures catch the fall (SwiftShader frames are slow); capture by progress, not by clock
    await p3.evaluate(() => window.__wii3d?.slowmo(0.12));
    await p3.mouse.up();
    const ys = [];
    const y0 = (await stats(p3)).objects[0];
    const lift = y0.p[1] - y0.target[1];
    let shot = 1;
    for (const frac of [0.7, 0.35, 0.02]) {
      await p3.waitForFunction(([f, l]) => { const o = window.__wii3d?.stats().objects[0]; return !o || o.p[1] - o.target[1] <= f * l; }, [frac, lift], { timeout: 60000 }).catch(() => undefined);
      await p3.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, `fall-${shot++}.png`) });
      ys.push((await stats(p3)).objects[0]);
    }
    // the bounce and the wobble while it settles
    for (let i = 0; i < 2; i++) {
      await p3.waitForTimeout(600);
      await p3.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, `fall-${shot++}.png`) });
      ys.push((await stats(p3)).objects[0]);
    }
    info(`caída: altura sobre la mesa ${[y0, ...ys].map((o) => (o.p[1] - o.target[1]).toFixed(3)).join(' → ')} (${[y0, ...ys].map((o) => o.mode).join(',')})`);
    ok(ys.some((o) => o.p[1] - o.target[1] > 0.01) && ys.some((o) => o.p[1] - o.target[1] < 0.02), 'la secuencia de caída se captura en el aire y al aterrizar');
    await p3.evaluate(() => window.__wii3d?.slowmo(1));
    await waitIdle(p3);
    await p3.getByTestId('wii-scene').screenshot({ path: path.join(SHOTS, 'fall-6-rest.png') });
    await p3.screenshot({ path: path.join(SHOTS, 'desktop-living-room-page.png') });
    await p3.context().close();
    // phone (lite: no shadow map, contact shadows, ≤ 1.5x pixels)
    const p4 = await newPage(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36' });
    await startRound(p4, base, 'describe', 'park');
    await wait3D(p4);
    await waitIdle(p4);
    const sm = await stats(p4);
    ok(sm?.lite === true, `móvil: versión ligera (${sm?.quality}, ${sm?.drawCalls} draw calls)`);
    perScene['park (móvil)'] = { drawCalls: sm?.drawCalls, triangles: sm?.triangles };
    await p4.screenshot({ path: path.join(SHOTS, 'mobile-park.png'), fullPage: false });
    await p4.context().close();
  }
  console.log('  cifras por escena:', JSON.stringify(perScene));
} finally {
  await browser.close();
  cleanup();
}

ok(errors.length === 0, `0 errores de consola${errors.length ? `:\n    ${errors.slice(0, 5).join('\n    ')}` : ''}`);
console.log(`\n${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
