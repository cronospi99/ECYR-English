#!/usr/bin/env node
/**
 * Find Them! realista · capturas y comprobaciones en navegador del modo "What do they look like?" (y del modo de
 * acciones, para ver que sigue igual). Playwright + Chromium con SwiftShader (WebGL2).
 *   node scripts/shots-find-them-looks.mjs            (arranca Vite si hace falta)
 *   RB_URL=http://localhost:5393 RB_MAPS=park,livingRoom node scripts/shots-find-them-looks.mjs
 *
 * Capturas en .cache/rocketbox/looks/: vista general, acercamiento a la persona de la pista, acierto.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, '.cache/rocketbox/looks');
const { chromium } = require('playwright');
let pass = 0, fail = 0;
const log = [];
const ok = (c, m) => { const line = `${c ? '  ok  ' : '  FAIL'} ${m}`; console.log(line); log.push(line); if (c) pass++; else fail++; };
/**
 * Captura por CDP (Page.captureScreenshot): no espera a las fuentes ni a un fotograma "tranquilo", que con
 * SwiftShader y una escena 3D animada puede no llegar nunca.
 */
async function shot(page, file) {
  try {
    const cdp = await page.context().newCDPSession(page);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(path.join(SHOTS, file), Buffer.from(data, 'base64'));
    await cdp.detach();
  } catch (e) { console.log('    (sin captura', file, String(e.message).split('\n')[0], ')'); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });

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

const SIZES = [{ name: 'desktop', viewport: { width: 1440, height: 900 } }, { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }];
const MAPS = (process.env.RB_MAPS || 'park').split(',');

async function main() {
  const base = await server();
  mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    for (const mode of ['look', 'do']) for (const size of SIZES) for (const map of MAPS) {
      if (mode === 'do' && size.name === 'phone') continue;
      const tag = `${mode}-${map}-${size.name}`;
      console.log(`\n${tag}`);
      const ctx = await browser.newContext({ viewport: size.viewport, isMobile: size.isMobile, hasTouch: size.hasTouch, deviceScaleFactor: size.isMobile ? 2 : 1 });
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      await page.goto(`${base}/games/find-them/realistic?adaptive=0&stats=1&webgl=1${mode === 'look' ? '&mode=look' : ''}`);
      await page.waitForSelector('[data-testid=ft-menu]');
      if (size.name === 'desktop' && map === MAPS[0]) await shot(page, `${mode}-menu.png`);
      const checked = await page.getAttribute(`[data-testid=${mode === 'look' ? 'ft-realistic-look' : 'ft-realistic'}]`, 'aria-checked');
      ok(checked === 'true', `${tag}: el menú marca el modo ${mode}`);
      await page.click(`[data-testid=rb-map-${map}]`);
      await page.click('[data-testid=rb-start]');
      await page.waitForFunction(() => !!window.__ecyrRocketbox || !!document.querySelector('[data-testid=rb-error]') || !!document.querySelector('[data-testid=rb-nogpu]'), null, { timeout: 240000 });
      if (await page.$('[data-testid=rb-error], [data-testid=rb-nogpu]')) {
        ok(false, `${tag}: la escena no arrancó (${await page.textContent('[data-testid=rb-error-detail]').catch(() => '')})`);
        await shot(page, `${tag}-error.png`);
        await ctx.close();
        continue;
      }
      await page.waitForSelector('[data-testid=rb-prompt]', { timeout: 60000 });
      await sleep(3000);
      const info = await page.evaluate(() => {
        const r = window.__ecyrRocketbox;
        const s = r.scene;
        const q = r.current();
        const a = s.agents;
        return {
          mode: r.mode, map: s.stats().map, people: a.length, pieces: s.wearPieces(), q: q?.en, qs: r.questions().map((x) => x.en),
          withLook: a.filter((x) => x.appearance).length,
          hats: a.filter((x) => x.appearance?.hat && x.appearance.hat !== 'own').length,
          glasses: a.filter((x) => x.appearance && x.appearance.glasses !== 'none').length,
          tall: a.filter((x) => x.appearance?.height === 'tall').length, short: a.filter((x) => x.appearance?.height === 'short').length,
          slim: a.filter((x) => x.appearance?.build === 'slim').length, heavy: a.filter((x) => x.appearance?.build === 'heavy').length,
          actions: [...new Set(a.map((x) => x.action))].join(','), moving: a.filter((x) => x.moving).length,
          st: s.stats(),
        };
      });
      ok(info.mode === mode, `${tag}: modo ${info.mode}, ${info.people} personas, ${info.moving} en movimiento`);
      console.log('    pistas:', info.qs.join(' | '));
      console.log(`    ${info.st.backend} · ${info.st.drawCalls} draws · ${info.st.triangles} tris · fps ${info.st.fps} · acciones: ${info.actions}`);
      if (mode === 'look') {
        ok(info.withLook === info.people, `${tag}: todos con apariencia`);
        ok(info.pieces > 0, `${tag}: piezas de Wear Them! puestas: ${info.pieces} (gorros ${info.hats}, gafas ${info.glasses})`);
        ok(info.tall + info.short > 0 && info.slim + info.heavy > 0, `${tag}: altos ${info.tall}, bajos ${info.short}, delgados ${info.slim}, robustos ${info.heavy}`);
        ok(info.qs.length === 4 && info.qs.every((x) => /^Find /.test(x)), `${tag}: 4 pistas de apariencia`);
      } else {
        ok(info.withLook === 0 && info.pieces === 0, `${tag}: modo acciones sin piezas ni apariencia`);
      }
      writeFileSync(path.join(SHOTS, `${tag}.json`), JSON.stringify(info, null, 2));
      await shot(page, `${tag}-overview.png`);
      // vista baja girando: se ven caras, gorros y gafas
      await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; s.toggleLowView?.(); });
      await sleep(1500);
      await shot(page, `${tag}-low.png`);
      await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; s.toggleLowView?.(); });
      // sala: de cerca y de lado, la gente sentada en el sofá y el sillón (las piernas por fuera del asiento)
      if (map === 'livingRoom' && size.name === 'desktop') {
        const seated = await page.evaluate(() => window.__ecyrRocketbox.scene.agents.filter((a) => a.action === 'sitting').map((a) => ({ i: a.idx, place: a.place })));
        console.log('    sentados:', JSON.stringify(seated));
        // medida: qué tan adelante del sitio (en la dirección a la que mira) quedan rodilla, tobillo y punta del pie.
        // El borde del asiento va 0,19 m delante del sitio; por debajo de 0,19 m la pierna estaría dentro del mueble.
        await page.waitForFunction(() => window.__ecyrRocketbox.scene.seatFitInfo().every((f) => f.n >= 8), null, { timeout: 20000 }).catch(() => {});
        const fits = await page.evaluate(() => window.__ecyrRocketbox.scene.seatFitInfo());
        console.log('    acomodo en el asiento:', JSON.stringify(fits));
        ok(fits.length > 0 && fits.every((f) => f.n >= 8), `${tag}: cada quien en el sofá o el sillón se acomodó (${fits.length})`);
        const legs = await page.evaluate(() => {
          const s = window.__ecyrRocketbox.scene;
          return s.agents.filter((a) => a.action === 'sitting').map((a) => {
            const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
            const m = a.c.root; m.updateMatrixWorld(true);
            const out = { place: a.place };
            for (const side of ['L', 'R']) for (const [k, bone] of [['knee', 'Calf'], ['ankle', 'Foot'], ['toe', 'Toe0']]) {
              const o = m.getObjectByName(`Bip01_${side}_${bone}`) ?? m.getObjectByName(`Bip01 ${side} ${bone}`);
              if (!o) continue;
              const v = o.getWorldPosition(o.position.clone());
              out[`${k}${side}`] = [+(((v.x - a.x) * fx + (v.z - a.z) * fz)).toFixed(2), +v.y.toFixed(2)];
            }
            return out;
          });
        });
        for (const l of legs) console.log('    piernas', JSON.stringify(l));
        const SEAT = { sofa: { edge: 0.19, top: 0.48, base: 0.05 }, armchair: { edge: 0.15, top: 0.47, base: 0.05 } };
        for (const l of legs) {
          const st = SEAT[l.place]; if (!st) continue;
          const kf = Math.min(l.kneeL?.[0] ?? 9, l.kneeR?.[0] ?? 9), ky = Math.min(l.kneeL?.[1] ?? 9, l.kneeR?.[1] ?? 9);
          const af = Math.min(l.ankleL?.[0] ?? 9, l.ankleR?.[0] ?? 9);
          ok(kf >= st.edge + 0.05 && ky >= st.top - 0.06 && af >= st.base, `${tag}: piernas por fuera del ${l.place} (rodilla ${kf.toFixed(2)} m adelante y ${ky.toFixed(2)} m de alto, tobillo ${af.toFixed(2)} m)`);
        }
        writeFileSync(path.join(SHOTS, `${tag}-legs.json`), JSON.stringify(legs, null, 2));
        for (const [k, sd] of seated.slice(0, 3).entries()) {
          const view = async (off, name) => {
            await page.evaluate(([i, o]) => {
              const s = window.__ecyrRocketbox.scene, a = s.agents[i], c = s.cam;
              s.focus(a, 0.16); if (!s.isLowView) s.toggleLowView();
              const want = a.yaw + o, d = Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw));
              c.gyaw = c.yaw + d;
            }, [sd.i, off]);
            await sleep(2200);
            await shot(page, `${tag}-seat${k}-${sd.place}-${name}.png`);
          };
          await view(0, 'front');
          await view(Math.PI / 2.6, 'side');
        }
        await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; if (s.isLowView) s.toggleLowView(); });
        await page.evaluate(() => window.__ecyrRocketbox.scene.overview());
        await sleep(1500);
      }
      // acercamiento a la persona de la pista
      const target = Number(await page.getAttribute('[data-testid=rb-prompt]', 'data-target'));
      await page.evaluate((tg) => { const s = window.__ecyrRocketbox.scene; s.focus(s.agents[tg], 0.28); }, target);
      await sleep(2200);
      await shot(page, `${tag}-target.png`);
      const p = await page.evaluate((tg) => window.__ecyrRocketbox.scene.screenPoint(tg), target);
      if (p?.visible) {
        await (size.hasTouch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
        await sleep(500);
        const m = (await page.textContent('[data-testid=rb-msg]').catch(() => '')) ?? '';
        ok(/Yes/.test(m), `${tag}: tocar a la persona de la pista → "${m.slice(0, 90)}"`);
        await shot(page, `${tag}-yes.png`);
      } else ok(false, `${tag}: la persona de la pista no quedó en pantalla`);
      ok(errors.length === 0, `${tag}: 0 errores de consola${errors.length ? ' → ' + errors.slice(0, 3).join(' | ') : ''}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    vite?.kill();
  }
  writeFileSync(path.join(SHOTS, 'log.txt'), log.join('\n'));
  console.log(`\n${pass} ok, ${fail} fallos — capturas en ${path.relative(ROOT, SHOTS)}/`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); vite?.kill(); process.exit(1); });
