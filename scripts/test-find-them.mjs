#!/usr/bin/env node
/**
 * Find Them! — prueba en navegador de los tres juegos por fuera y por dentro (Playwright + Chromium, SwiftShader).
 *   node scripts/test-find-them.mjs                                  (arranca Vite si hace falta)
 *   FT_URL=http://localhost:5393 node scripts/test-find-them.mjs --only=links,exit,taps --maps=park,fair
 *
 *  links  enlaces viejos (equipos, galería, unidad 9, niveles) → inicio del juego sin error; los tres juegos y los seis
 *         lugares en el inicio; abrir directo un modo y un lugar por la dirección; idioma y pantalla completa a la vista
 *  exit   doble toque en Jugar, «atrás» en plena partida, salir cargando, recargar: sin voz, sin motores vivos
 *  gpu    perder la GPU a mitad de partida y justo tras acertar; girar el celular
 *  taps   en cada lugar, tocar a cada persona visible (en su centro y con el dedo 6 px al lado) nunca responde "No";
 *         y la pista deja a cada persona a la vista y tocable
 *  late   un toque que empezó antes de cambiar la pregunta, o de más sobre quien se acaba de encontrar, no es un "No"
 *  play   una partida de un lugar en cada modo, con un fallo y dobles toques, contando el puntaje
 *  wear   Wear Them!: atrás en plena partida, doble toque, arrastre soltado fuera y pérdida de la GPU
 * Sale con código 1 si algo falla.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = require('playwright');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const ONLY = arg('only', 'links,exit,gpu,taps,late,play,wear').split(',');
const MAPS = arg('maps', 'park,fair,amusement,hospital,school,livingRoom').split(',');
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ok  ' : '  FAIL', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });

let vite = null;
async function server() {
  if (process.env.FT_URL) return process.env.FT_URL;
  const port = 5393;
  if (!(await portBusy(port))) {
    vite = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
    for (let i = 0; i < 120 && !(await portBusy(port)); i++) await sleep(500);
  }
  return `http://localhost:${port}`;
}
const BASE = await server();
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** Página nueva de celular que anota errores y si hay voz sonando (voz del navegador o audio). */
async function newPage() {
  const ctx = await browser.newContext(PHONE);
  await ctx.addInitScript(() => {
    try { sessionStorage.setItem('ecyr:intro-seen', '1'); } catch { /* */ }
    window.__voice = new Set();
    const S = window.speechSynthesis;
    if (S) {
      const say = S.speak.bind(S), stop = S.cancel.bind(S);
      S.speak = (u) => { window.__voice.add('tts'); say(u); };
      S.cancel = () => { window.__voice.delete('tts'); stop(); };
    }
    const { play, pause } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () { window.__voice.add(this); return play.call(this); };
    HTMLMediaElement.prototype.pause = function () { window.__voice.delete(this); return pause.call(this); };
  });
  const p = await ctx.newPage();
  p.errs = [];
  // la red externa (Supabase, voz) puede no existir donde se corre la prueba
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_TUNNEL|ERR_CONNECTION|ERR_NAME|Failed to load resource/.test(m.text())) p.errs.push(m.text().slice(0, 250)); });
  p.on('pageerror', (e) => p.errs.push(`pageerror ${e.message.slice(0, 250)}`));
  return p;
}
const Q = 'webgl=1&adaptive=0&lite=1';
async function start(p, map, mode = 'do') {
  await p.goto(`${BASE}/games/find-them/realistic?${Q}${mode === 'look' ? '&mode=look' : ''}`);
  await p.click(`[data-testid=rb-map-${map}]`, { timeout: 60000 });
  await p.click('[data-testid=rb-start]');
  await p.waitForSelector('[data-testid=rb-prompt], [data-testid=rb-error]', { timeout: 120000 });
  await p.waitForFunction(() => window.__ecyrRocketbox?.current());
}
const engines = (p) => p.evaluate(() => ({ ...window.__ecyrRocketboxDebug?.counts(), cache: window.__ecyrRocketboxDebug?.cache().entries }));
const clean = async (p, m) => { const c = await engines(p); ok(c.created > 0 && c.created === c.disposed && c.cache === 0, `${m}: motores creados ${c.created} = liberados ${c.disposed}, caché ${c.cache}`); };
const broken = (p) => p.evaluate(() => /something went wrong|algo salió mal/i.test(document.body.innerText));

// ───────────────────────────── partes ─────────────────────────────
async function links(p) {
  for (const u of ['/games/find-them/live', '/games/find-them/gallery', '/games/find-them?unit=a1-9', '/games/find-them?mode=who&level=B1', '/teams/find-them/join', '/teams/find-them/join/ABCD', '/teams/find-them/play/ABCD']) {
    await p.goto(BASE + u);
    const menu = await p.waitForSelector('[data-testid=ft-menu]', { timeout: 60000 }).catch(() => null);
    ok(!!menu && !(await broken(p)) && new URL(p.url()).pathname === '/games/find-them', `${u} → inicio del juego`);
  }
  // el inicio lo presenta todo: tres juegos y seis lugares, sin otra pantalla de menú en medio
  for (const id of ['ft-realistic', 'ft-realistic-look', 'ft-wear-main']) ok(await p.isVisible(`[data-testid=${id}]`), `el inicio ofrece ${id}`);
  const seen = await p.locator('[data-testid^=rb-map-]').evaluateAll((l) => l.filter((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44 && b.innerText.trim(); }).length);
  await p.click('[data-testid=ft-how-top]');
  const text = await p.textContent('[data-testid=ft-how-sheet]');
  await p.keyboard.press('Escape');
  ok(seen === 6 && new RegExp(`${seen} (places|lugares)`, 'i').test(text), `el inicio muestra los ${seen} lugares que hay y la ayuda los cuenta bien`);
  ok(!(await p.$('[data-testid=ft-how-sheet]')), 'Escape cierra la ayuda');
  await p.click('[data-testid=ft-wear-main]');
  await p.waitForSelector('[data-testid=wt-main-start]', { timeout: 5000 }).catch(() => null);
  ok(await p.locator('[data-testid^=wt-main-season-]').count() === 5 && await p.isVisible('[data-testid=wt-main-start]'), 'Wear Them! cambia los lugares por las estaciones');
  // enlace directo a un modo y un lugar (el de la unidad 9 y los que comparta el profe)
  await p.goto(`${BASE}/games/find-them/realistic?mode=look&${Q}`);
  await p.waitForSelector('[data-testid=ft-menu]', { timeout: 60000 });
  ok(await p.getAttribute('[data-testid=ft-realistic-look]', 'aria-checked') === 'true', '/realistic?mode=look deja elegido "What do they look like?"');
  await p.goto(`${BASE}/games/find-them/realistic?mode=look&map=hospital&${Q}`);
  await p.waitForSelector('[data-testid=rb-prompt]', { timeout: 120000 });
  await p.waitForFunction(() => window.__ecyrRocketbox?.current());
  const at = await p.evaluate(() => ({ mode: window.__ecyrRocketbox.mode, map: window.__ecyrRocketbox.scene.stats().map }));
  ok(at.mode === 'look' && at.map === 'hospital', `/realistic?mode=look&map=hospital empieza ahí (${at.mode}, ${at.map})`);
  const es = async () => /Encuentra/.test(await p.textContent('[data-testid=rb-prompt]'));
  const before = await es();
  await p.click('[data-testid=ft-stage] .ty-lang button:last-child'); await sleep(200);
  ok(!before && await es(), 'el idioma se cambia en plena partida');
  await p.click('[data-testid=ft-stage] .ty-lang button:first-child');
  await p.click('[data-testid=rb-exit]'); await sleep(400);
  ok(await p.isVisible('[data-testid=ft-menu]') && await p.getAttribute('[data-testid=rb-map-hospital]', 'aria-checked') === 'true', 'al salir, el inicio queda en ese lugar');
}

async function exit(p) {
  await p.goto(`${BASE}/games/find-them/realistic?mode=look&${Q}`);
  await p.waitForSelector('[data-testid=rb-start]', { timeout: 60000 });
  const h0 = await p.evaluate(() => history.length);
  await p.evaluate(() => { const b = document.querySelector('[data-testid=rb-start]'); b.click(); b.click(); });
  await p.waitForSelector('[data-testid=rb-prompt]', { timeout: 120000 });
  ok(await p.evaluate(() => history.length) === h0 + 1, 'doble toque en Jugar: una sola partida');
  await p.goBack(); await sleep(600);
  ok(!!(await p.$('[data-testid=ft-menu]')) && !(await p.$('[data-testid=rb-stage]')), '«atrás» en plena partida vuelve al menú del juego');
  ok(await p.evaluate(() => window.__voice.size) === 0, 'sin voz después de salir');
  await clean(p, 'tras salir');
  await p.click('[data-testid=rb-start]'); await sleep(250); await p.click('[data-testid=rb-exit]'); await sleep(200);
  ok(!(await p.$('[data-testid=rb-stage]')), 'salir mientras carga');
  await sleep(9000);
  await clean(p, 'tras salir cargando');
  await p.click('[data-testid=rb-start]'); await p.waitForSelector('[data-testid=rb-prompt]', { timeout: 120000 });
  await p.reload(); await p.waitForSelector('[data-testid=ft-menu]'); await sleep(500);
  ok(!(await p.$('[data-testid=rb-stage]')), 'recargar vuelve al menú');
}

async function gpu(p) {
  await start(p, 'school');
  const prompt = () => p.textContent('[data-testid=rb-sentence]');
  const lose = async () => {
    await p.evaluate(() => window.__ecyrRocketbox.scene.renderer.domElement.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await sleep(500);
    await p.waitForFunction(() => window.__ecyrRocketbox?.current() && !window.__ecyrRocketbox.scene.lost, null, { timeout: 120000 });
  };
  const before = await prompt();
  await lose();
  ok(await prompt() === before, `GPU perdida: la escena vuelve sola con la misma pregunta (${before})`);
  await p.evaluate(() => { const w = window.__ecyrRocketbox, a = w.scene.agents[w.current().target]; w.scene.onTap({ hit: a, exact: true, near: [a], small: false }); });
  await sleep(300);
  await lose();
  ok(/2 (of|de) 4/.test(await p.textContent('[data-testid=rb-prompt]')) && /1/.test(await p.textContent('[data-testid=rb-score]')), 'GPU perdida tras acertar: sigue en la pregunta 2 con 1 punto');
  // (algunos Chromium sin pantalla no dejan cambiar la ventana: entonces se gira por el protocolo, como hace el emulador)
  await p.setViewportSize({ width: 844, height: 390 }).catch(async () => { const c = await p.context().newCDPSession(p); await c.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } }); });
  await p.waitForFunction(() => Math.abs(window.__ecyrRocketbox.scene.camera.aspect - 844 / 390) < 0.01, null, { timeout: 8000 }).catch(() => {});
  const r = await p.evaluate(() => {
    const c = window.__ecyrRocketbox.scene.renderer.domElement.getBoundingClientRect();
    const out = [...document.querySelectorAll('[data-testid=rb-stage] button')].map((b) => b.getBoundingClientRect()).filter((q) => q.width && (q.top < -1 || q.left < -1 || q.bottom > innerHeight + 1 || q.right > innerWidth + 1)).length;
    return { w: c.width, h: c.height, aspect: window.__ecyrRocketbox.scene.camera.aspect, out };
  });
  ok(r.w === 844 && r.h === 390 && Math.abs(r.aspect - 844 / 390) < 0.01 && r.out === 0, `celular acostado: lienzo ${r.w}×${r.h} (cámara ${r.aspect.toFixed(2)}), ${r.out} botones fuera`);
  await p.click('[data-testid=rb-exit]'); await sleep(400);
  await clean(p, 'tras perder la GPU dos veces');
}

async function taps(p) {
  await start(p, MAPS[0]);
  for (const map of MAPS) {
    const r = await p.evaluate((map) => {
      const s = window.__ecyrRocketbox.scene, cv = s.renderer.domElement, V3 = s.camera.position.constructor, R = cv.getBoundingClientRect();
      s.onTap = null; s.renderer.setAnimationLoop(null);
      // tallas creíbles: ninguna persona se ensancha o adelgaza más de lo que pide su apariencia (llegaban a ×2,7)
      s.setMap(map, 78, { looks: true });
      const widths = s.agents.map((x) => x.c.widthScale), wide = [Math.min(...widths), Math.max(...widths)];
      s.setMap(map, 77, { looks: false });
      const draw = s.renderer.render; s.renderer.render = () => {};
      // un paso de la escena sin dibujar, con los huesos al día (es lo que mira la selección)
      const step = () => { s.tick(); s.scene.updateMatrixWorld(true); for (const a of s.agents) a.c.model.traverse((o) => o.isSkinnedMesh && o.skeleton.update()); };
      const spots = (a) => {
        const at = a.c.root.position, sit = a.action === 'sitting', h = (a.info.child ? 0.72 : 1) * a.c.heightScale, out = [];
        for (const k of [5, 4, 6, 3, 7, 2, 8]) {
          const v = new V3(at.x, at.y + (sit ? 0.5 + k * 0.1 : 0.15 + k * 0.19) * h, at.z).project(s.camera);
          const x = Math.fround(R.left + ((v.x + 1) / 2) * R.width), y = Math.fround(R.top + ((1 - v.y) / 2) * R.height);
          if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1) out.push([x, y]);
        }
        return out;
      };
      // la misma regla de la página: "no" solo si el dedo no tapa a la persona buscada o se ve clarísimo que es otra
      const says = (t, a) => (t && (t.hit === a || (t.near.includes(a) && !t.exact)) ? 'yes' : t?.near.includes(a) && t.small ? 'closer' : 'no');
      const out = { people: s.agents.length, tried: 0, centerNo: 0, slipped: 0, slipNo: 0, closer: 0, unreachable: [], wide };
      s.overview(); for (let i = 0; i < 3; i++) step();
      for (const a of s.agents) for (const [x, y] of spots(a)) {
        const t = s.pick(x, y, 14);
        // delante hay otra persona: ese punto no es de `a`
        if (t?.exact && t.hit !== a) continue;
        out.tried++;
        if (says(t, a) === 'no') out.centerNo++;
        if (!t?.exact) continue;
        for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) { const v = says(s.pick(x + dx, y + dy, 14), a); out.slipped++; if (v === 'no') out.slipNo++; if (v === 'closer') out.closer++; }
      }
      for (const a of s.agents) {
        s.overview(); s.focus(a);
        Object.assign(s.cam, { x: s.cam.gx, z: s.cam.gz, d: s.cam.gd, yaw: s.cam.gyaw, pitch: s.cam.gpitch }); step();
        if (!spots(a).some(([x, y]) => s.pick(x, y, 14)?.hit === a && document.elementFromPoint(x, y) === cv)) out.unreachable.push(`${a.idx}:${a.action}`);
      }
      s.renderer.render = draw;
      return out;
    }, map);
    ok(r.tried > r.people * 2 && r.centerNo === 0, `${map}: ${r.tried} toques en el centro de ${r.people} personas, ${r.centerNo} respuestas "No"`);
    ok(r.slipNo === 0, `${map}: ${r.slipped} toques con el dedo 6 px al lado, ${r.slipNo} "No" (${r.closer} piden mirar de cerca)`);
    ok(r.wide[0] > 0.7 && r.wide[1] < 1.4, `${map}: tallas creíbles (ancho ×${r.wide.map((w) => w.toFixed(2)).join(' a ×')})`);
    ok(r.unreachable.length === 0, `${map}: con la pista, todas las personas se ven y se tocan${r.unreachable.length ? ` → ${r.unreachable.join(', ')}` : ''}`);
  }
}

/** Toques atrasados: el fallo raro de «respondió No a la persona correcta» (un equipo trabado los atiende tarde). */
async function late(p) {
  await start(p, 'park');
  const r = await p.evaluate(async () => {
    const w = window.__ecyrRocketbox, s = w.scene, wait = (f) => new Promise((ok, no) => { const t0 = performance.now(); (function again() { if (f()) ok(); else if (performance.now() - t0 > 60000) no(new Error('no llegó')); else setTimeout(again, 20); })(); });
    const kind = () => document.querySelector('[data-testid=rb-msg]')?.dataset.kind ?? null, rest = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const first = w.current().target, a = s.agents[first], tap = (at, down) => s.onTap({ hit: a, exact: true, near: [a], small: false }, 0, 0, at, down);
    const other = s.agents.find((b) => b.idx !== first && !w.questions().some((q) => q.target === b.idx));
    tap(performance.now(), performance.now());
    await wait(() => kind() === 'yes');
    const down = performance.now();
    await wait(() => w.current()?.target !== first && !kind());
    s.onTap({ hit: other, exact: true, near: [other], small: false }, 0, 0, performance.now(), down); await rest(120);
    const stale = kind();
    tap(performance.now(), performance.now()); await rest(120);
    const again = kind();
    await rest(1300);
    tap(performance.now(), performance.now()); await rest(250);
    return { stale, again, later: kind() };
  });
  ok(r.stale === null, `un toque que empezó en la pregunta anterior no se responde (${r.stale})`);
  ok(r.again === null, `tocar otra vez a quien se acaba de encontrar no es un fallo (${r.again})`);
  ok(r.later === 'no', `más tarde, esa persona ya cuenta como cualquier otra (${r.later})`);
}

/** Punto del lienzo donde se ve a la persona `idx` y no lo tapa la interfaz. */
const where = (p, idx) => p.evaluate((idx) => {
  const s = window.__ecyrRocketbox.scene, a = s.agents[idx], cv = s.renderer.domElement, V3 = s.camera.position.constructor, R = cv.getBoundingClientRect();
  const at = a.c.root.position, sit = a.action === 'sitting', h = (a.info.child ? 0.72 : 1) * a.c.heightScale;
  for (const k of [5, 4, 6, 3, 7, 2, 8]) {
    const v = new V3(at.x, at.y + (sit ? 0.5 + k * 0.1 : 0.15 + k * 0.19) * h, at.z).project(s.camera);
    const x = R.left + ((v.x + 1) / 2) * R.width, y = R.top + ((1 - v.y) / 2) * R.height;
    const t = s.pick(x, y, 4);
    if (document.elementFromPoint(x, y) === cv && t?.hit === a && t.exact) return { x, y };
  }
  return null;
}, idx);

/**
 * Toca a la persona `idx`. Si está quieta, con un toque de verdad; si camina, el punto se calcula y se toca en la misma
 * tarea del navegador: con una máquina lenta, entre mirar y tocar daría tiempo a que ya se hubiera ido. Devuelve si pudo.
 */
async function tapOn(p, idx, times = 1) {
  if (!(await p.evaluate((i) => window.__ecyrRocketbox.scene.agents[i].moving, idx))) {
    const pt = await where(p, idx);
    // los toques salen seguidos, sin esperar a que la página atienda el primero
    if (pt) await Promise.all(Array.from({ length: times }, () => p.touchscreen.tap(pt.x, pt.y)));
    return !!pt;
  }
  return p.evaluate(({ idx, times }) => {
    const s = window.__ecyrRocketbox.scene, a = s.agents[idx], cv = s.renderer.domElement, V3 = s.camera.position.constructor, R = cv.getBoundingClientRect(), at = a.c.root.position, h = (a.info.child ? 0.72 : 1) * a.c.heightScale;
    for (const k of [5, 4, 6, 3, 7]) {
      const v = new V3(at.x, at.y + (0.15 + k * 0.19) * h, at.z).project(s.camera), x = R.left + ((v.x + 1) / 2) * R.width, y = R.top + ((1 - v.y) / 2) * R.height, t = s.pick(x, y, 4);
      if (document.elementFromPoint(x, y) !== cv || t?.hit !== a || !t.exact) continue;
      const o = { clientX: x, clientY: y, pointerId: 7, isPrimary: true, pointerType: 'touch', button: 0, bubbles: true, cancelable: true };
      for (let n = 0; n < times; n++) { cv.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 })); cv.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); }
      return true;
    }
    return false;
  }, { idx, times });
}

async function play(p) {
  // --plays=all: los lugares de --maps en los dos modos
  for (const [mode, map] of arg('plays', '') === 'all' ? MAPS.flatMap((m) => [['do', m], ['look', m]]) : [['do', 'fair'], ['look', 'livingRoom']]) {
    await start(p, map, mode); await sleep(800);
    // cada toque que llega al juego queda anotado: a quién dio, a quién rodea y a quién se buscaba
    await p.evaluate(() => { const s = window.__ecyrRocketbox.scene, f = s.onTap; window.__taps = []; window.__all = []; s.onTap = (t, x, y, at, down) => { const r = { a: t.hit.idx, busca: window.__ecyrRocketbox.current()?.target, justo: t.exact, cerca: t.near.map((a) => a.idx), chica: t.small, anda: t.hit.moving, hace: Math.round(performance.now() - down) }; window.__taps.push(r); window.__all.push(r); f(t, x, y, at, down); }; });
    const kind = () => p.getAttribute('[data-testid=rb-msg]', 'data-kind', { timeout: 400 }).catch(() => null);
    let expect = 0, solved = 0, late = 0, found = -1; // `found`: a quien se acaba de encontrar, el juego le perdona un toque de más (parte «late»)
    for (let k = 0; k < 4; k++) {
      const q = await p.evaluate(() => { const q = window.__ecyrRocketbox.current(); return { target: q.target, en: q.en }; });
      let missed = false;
      if (k === 1) {
        const people = await p.evaluate(() => window.__ecyrRocketbox.scene.agents.length);
        for (let i = 0; i < people && !missed; i++) {
          const pt = i === q.target || i === found ? null : await where(p, i);
          if (!pt || await p.evaluate(([x, y, t]) => window.__ecyrRocketbox.scene.pick(x, y, 14).near.some((a) => a.idx === t), [pt.x, pt.y, q.target])) continue;
          await p.evaluate(() => { window.__taps = []; });
          if (!(await tapOn(p, i, 2))) continue;
          await sleep(250);
          const said = await kind();
          // la persona buscada pasó por debajo del dedo entre mirar y tocar: el juego acerca la cámara, y se prueba con otra
          if (said === 'closer') { await sleep(1300); continue; }
          // la persona se movió antes de que la página atendiera el toque: cayó en el suelo, y se prueba con otra
          if (said === null && !(await p.evaluate(() => window.__taps.length))) continue;
          missed = true;
          ok(said === 'no', `${mode}/${map}: tocar a otra persona responde "No"${said === 'no' ? '' : ` (${said}; tocada ${i}, buscada ${q.target}, encontrada ${found}, toques ${JSON.stringify(await p.evaluate(() => window.__taps))})`}`);
          ok(!(await p.$('[data-testid=rb-hint]')), `${mode}/${map}: un doble toque cuenta un solo fallo`);
        }
      }
      const before = await p.evaluate(() => window.__all.length);
      for (let tries = 0; tries < 6; tries++) {
        if (!(await tapOn(p, q.target))) { await p.evaluate((i) => { const s = window.__ecyrRocketbox.scene; s.focus(s.agents[i]); }, q.target); await sleep(1300); continue; }
        // con el dibujo por software la respuesta tarda en salir: se espera a verla (antes, a veces se tocaba otra vez)
        const r = await p.waitForSelector('[data-testid=rb-msg]:is([data-kind=yes],[data-kind=closer])', { timeout: 1500 }).then((m) => m.getAttribute('data-kind')).catch(() => null);
        if (r === 'yes') {
          solved++;
          // con el dibujo por software el toque se atiende hasta 2 s tarde: si para entonces cayó junto a otra persona, el «No» es correcto
          const slow = await p.evaluate(([n, t]) => window.__all.slice(n).some((r) => r.busca === t && r.a !== t && !r.justo && !r.cerca.includes(t) && r.hace > 300), [before, q.target]);
          if (!missed) { if (slow) late++; else expect++; }
          await tapOn(p, q.target); break; }
        await sleep(1300);
      }
      found = q.target;
      if (k < 3) await p.waitForFunction((t) => window.__ecyrRocketbox.current()?.target !== t && !document.querySelector('[data-testid=rb-msg]'), q.target, { timeout: 15000 }).catch(async () => {
        const at = await p.evaluate((i) => { const s = window.__ecyrRocketbox.scene, a = s.agents[i], c = s.cam; return JSON.stringify({ accion: a.action, camina: a.moving, x: a.x, z: a.z, cam: c, msg: document.querySelector('[data-testid=rb-msg]')?.textContent }); }, q.target);
        throw new Error(`${mode}/${map}, pregunta ${k + 1} (${q.en}): resueltas ${solved}, no avanza ${at}`);
      });
    }
    await p.waitForSelector('[data-testid=rb-between]', { timeout: 15000 });
    const score = Number((await p.textContent('[data-testid=rb-score]')).replace(/\D/g, ''));
    ok(solved === 4 && score === expect && expect + late === 3, `${mode}/${map}: 4 preguntas resueltas, puntaje ${score} (un fallo a propósito${late ? `, ${late} por toque atendido tarde` : ''})${score === expect ? '' : ` ${JSON.stringify(await p.evaluate(() => window.__all))}`}`);
  }
}

async function wear(p) {
  await p.goto(`${BASE}/games/find-them?season=summer`);
  await p.waitForSelector('[data-testid=wt-main-start]', { timeout: 60000 });
  const h0 = await p.evaluate(() => history.length);
  await p.evaluate(() => { const b = document.querySelector('[data-testid=wt-main-start]'); b.click(); b.click(); });
  await p.waitForSelector('[data-wt-hero=ready]', { timeout: 180000 });
  ok(await p.evaluate(() => history.length) === h0 + 1, 'Wear Them!: doble toque en Vestir abre una sola partida');
  // arrastrar para girar y soltar fuera del lienzo: después de soltar, mover el ratón ya no gira
  const box = await (await p.$('[data-wt-hero] canvas')).boundingBox();
  const drag = await p.evaluate(({ x, y }) => {
    const c = document.querySelector('[data-wt-hero] canvas'), s = window.__wearStage;
    const ev = (t, dx, buttons) => c.dispatchEvent(new PointerEvent(t, { clientX: x + dx, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons, bubbles: true }));
    ev('pointerdown', 0, 1); ev('pointermove', 30, 1); const on = !!s.dragging;
    ev('pointermove', 60, 0);
    return { on, after: !!s.dragging };
  }, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  ok(drag.on && !drag.after, 'Wear Them!: soltar fuera del lienzo termina el giro');
  const step = await p.evaluate(() => window.__wearStage.renderer.domElement.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext() ?? document.querySelector('[data-correct="1"]')?.textContent);
  await sleep(400);
  await p.waitForSelector('[data-wt-hero=ready]', { timeout: 180000 });
  ok(await p.evaluate(() => !window.__wearStage.lost && !!document.querySelector('[data-wt-hero] canvas') && document.querySelector('[data-correct="1"]')?.textContent) === step, 'Wear Them!: tras perder la GPU se vuelve a montar en el mismo paso');
  await p.goBack(); await sleep(700);
  ok(!!(await p.$('[data-testid=ft-menu]')) && !(await p.$('[data-testid=ft-stage]')) && !(await broken(p)), 'Wear Them!: «atrás» vuelve al inicio del juego');
  ok(await p.evaluate(() => window.__voice.size) === 0, 'Wear Them!: sin voz después de salir');
}

const PARTS = { links, exit, gpu, taps, late, play, wear };
try {
  for (const name of ONLY) {
    console.log(`\n${name}`);
    const p = await newPage();
    try { await PARTS[name](p); } catch (e) { ok(false, `${name}: excepción ${e.message.split('\n')[0]}`); }
    ok(p.errs.length === 0, `${name}: ${p.errs.length} errores de consola ${p.errs.slice(0, 3).join(' | ')}`);
    await p.context().close();
  }
} finally {
  await browser.close();
  if (vite) try { process.kill(-vite.pid); } catch { /* ya terminó */ }
}
console.log(`\n${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
