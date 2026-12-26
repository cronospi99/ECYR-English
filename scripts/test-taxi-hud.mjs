/**
 * Taxi Rush en pantalla: avisos, nombres, controles táctiles y mando, en computador y celular.
 *   - los nombres de los 40 y tantos lugares y las frases del GPS caben enteros, sin pisar el mapa
 *   - choque + entrega + llegada + frase del pasajero a la vez: un solo aviso, y nada encima de nada
 *   - la barra de dirección es analógica, no salta si el pulgar se sale, y ningún botón baja de 56 px
 *   - un mando simulado conduce y contesta una pregunta
 *   node scripts/test-taxi-hud.mjs [--only pc|celular|estrecho|vertical] [--shots dir] [--dir <build>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5407), SHOTS = arg('shots', ''), ONLY = arg('only', '');
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ok  ' : '  FALLA', m); };
const VIEWS = [['pc', 1280, 720, false], ['celular', 812, 375, true], ['estrecho', 640, 360, true], ['vertical', 390, 844, true], ['vertical bajo', 360, 640, true], ['vertical medio', 393, 740, true]];
const server = await serve(DIR, PORT), browser = await launch(), errors = [];

/** Everything on the HUD that shows something, and the pairs that touch. */
const look = () => {
  const vis = (e) => { if (!e || !e.isConnected) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05 || r.width < 3 || r.height < 3 ? null : r; };
  const text = (e) => { if (!e || !e.textContent.trim() || !vis(e)) return null; const q = document.createRange(); q.selectNodeContents(e); const r = q.getBoundingClientRect(); return r.width < 2 ? null : r; };
  const $ = (s) => document.querySelector(s), out = {};
  const put = (n, r) => { if (r) out[n] = [r.left, r.top, r.right, r.bottom]; };
  put('mapa', vis($('#txMapBox'))); { const f = vis($('#txArrow')), r = $('#txArrow').offsetWidth * 0.42, x = (f.left + f.right) / 2, y = (f.top + f.bottom) / 2; put('flecha', { left: x - r, right: x + r, top: y - r, bottom: y + r }); } // (it turns: a circle)
  put('título', text($('#txDK'))); put('nombre', text($('#txDN'))); put('tarifa', text($('#txFare'))); put('progreso', text($('#txProg')));
  put('tiempo', text($('#txTimeV'))); put('reloj', text($('#txClock'))); put('dinero', text($('.tx-earn'))); put('gps', text($('#txGpsL'))); put('gps es', text($('#txGpsS')));
  if (+($('#txCombo').style.opacity || 0) > 0 && $('#txCombo').style.visibility !== 'hidden') put('combo', text($('#txCombo')));
  put('aviso', vis($('.tx-call'))); put('frase', vis($('.tx-bubble'))); put('velocidad', text($('#txSpeed'))); put('turbo barra', vis($('.tx-boost'))); put('salir', vis($('.tx-home'))); put('música', vis($('.tx-music')));
  document.querySelectorAll('.tx-pad').forEach((b, i) => put('control ' + (b.getAttribute('aria-label') || i), vis(b)));
  { // the cab itself, as the camera sees it: nobody's words may cover it
    const t = window.__taxi(), c = t.car, m = window.__engine.camera, v = m.matrixWorldInverse.elements, q = m.projectionMatrix.elements, f = [Math.sin(c.yaw), Math.cos(c.yaw)]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, front = true;
    for (const a of [-0.95, 0.95]) for (const b of [-2.1, 2.1]) for (const h of [0.1, 1.6]) { const x = c.x + f[1] * a + f[0] * b, y = c.y + h, z = c.z - f[0] * a + f[1] * b, X = v[0] * x + v[4] * y + v[8] * z + v[12], Y = v[1] * x + v[5] * y + v[9] * z + v[13], Z = v[2] * x + v[6] * y + v[10] * z + v[14]; if (Z > -0.3) front = false; const sx = (q[0] * X / -Z * 0.5 + 0.5) * innerWidth, sy = (0.5 - q[5] * Y / -Z * 0.5) * innerHeight; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    out.cab = front ? [x0, y0, x1, y1] : null;
  }
  const cab = out.cab; delete out.cab;
  const keys = Object.keys(out), bad = [];
  { // and on an upright phone, nor the arrow over it: it makes room for them
    const t = window.__taxi(), a = t.arrow; if (out.frase && innerHeight > innerWidth && a.visible && a.scale.x > 0.05) { const P = (y) => { const v = a.position.clone(); v.y += y * a.scale.x; v.project(window.__engine.camera); return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight]; }, [cx, y0] = P(0.95), [, y1] = P(-0.75), r = out.frase, half = (y1 - y0) * 0.5, w = Math.min(r[2], cx + half) - Math.max(r[0], cx - half), h = Math.min(r[3], y1) - Math.max(r[1], y0); if (w > 2 && h > 4) bad.push(`la frase pisa la flecha (${w.toFixed(0)}×${h.toFixed(0)})`); }
  }
  if (cab && out.frase) { const a = out.frase, w = Math.min(a[2], cab[2]) - Math.max(a[0], cab[0]), h = Math.min(a[3], cab[3]) - Math.max(a[1], cab[1]); if (w > 0 && h > 0) bad.push(`la frase tapa el taxi (${w.toFixed(0)}×${h.toFixed(0)})`); if (out.aviso) { const c = out.aviso, dx = Math.max(a[0] - c[2], c[0] - a[2]), dy = Math.max(a[1] - c[3], c[1] - a[3]); if (Math.max(dx, dy) < 6) bad.push('el aviso está pegado a la frase'); } }
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const a = out[keys[i]], b = out[keys[j]], w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w > 2 && h > 4) bad.push(`${keys[i]} / ${keys[j]} (${w.toFixed(0)}×${h.toFixed(0)})`); }
  for (const k of keys) { const r = out[k]; if (r[0] < -1 || r[1] < -1 || r[2] > innerWidth + 1 || r[3] > innerHeight + 1) bad.push(`${k} se sale de la pantalla (${r.map((v) => v.toFixed(0))})`); }
  return { bad, calls: document.querySelectorAll('.tx-call').length, call: document.querySelector('.tx-call')?.textContent ?? '', rects: out };
};

for (const [name, w, h, touch] of VIEWS) {
  if (ONLY && ONLY !== name) continue;
  console.log(`${name} ${w}×${h}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  // (the game's own letters, when there is a network: they are wider than the stand-ins)
  await ctx.route((u) => u.hostname !== 'localhost' && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), (r) => r.abort());
  await ctx.addInitScript(() => { localStorage.setItem('da-world:quality', 'low'); window.__look = null; });
  const p = await ctx.newPage(); p.setDefaultTimeout(60000);
  p.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/modules/da-world/taxi.html`);
  await p.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
  await p.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 1; t.start(); });
  await p.waitForFunction(() => window.__taxi().active && window.__taxi().street, null, { timeout: 120000 });
  await p.evaluate(() => { const e = window.__engine; e.stop(); e.start = () => {}; e.post.setTransition(1); let el = 9; window.__go = (n, draw = false) => { for (let i = 0; i < n; i++) { el += 1 / 60; for (const f of e.updates) f(1 / 60, el); e.post.prepare(1 / 60); } if (draw) e.post.render(); }; const t = window.__taxi(); t.countdown = 0; t.checkLights = () => {}; });
  const fonts = await p.evaluate(async () => { await Promise.race([Promise.all(['Russo One', 'Rubik', 'Bungee'].map((f) => document.fonts.load(`20px "${f}"`))), new Promise((r) => setTimeout(r, 4000))]); return document.fonts.check('20px "Russo One"') && [...document.fonts].some((f) => /Russo/.test(f.family) && f.status === 'loaded'); });
  console.log(`  letras del juego: ${fonts ? 'sí' : 'no (sin red: las de repuesto)'}`);
  const shot = async (n) => { if (SHOTS) { await p.evaluate(() => window.__go(0, true)); await p.screenshot({ path: path.join(SHOTS, `hud-${name.replace(/ /g, '-')}-${n}.png`) }); } };
  await p.waitForTimeout(600); await p.evaluate(() => window.__go(2));

  // 1. every name, whole; and what the GPS says on the way there
  const names = await p.evaluate(() => {
    const t = window.__taxi(), w = t.world, bad = [], small = { px: 99, name: '' }, gps = { px: 99, text: '' }; let widest = 0, three = 0;
    t.tryPickup = () => {}; t.deliver = () => {}; t.failFare = () => {};
    const rects = (e) => e.getBoundingClientRect(), hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
    const D = document, dn = D.querySelector('#txDN'), map = D.querySelector('#txMapBox'), g = D.querySelector('#txGpsL'), tl = D.querySelector('#txTl');
    w.places.forEach((pl, i) => {
      t.carrying = { id: 1000 + i, x: t.car.x, z: t.car.z, dest: i, clue: '', taker: 'me', look: 1 }; t.destKnown = true; t.fareTime = 50; t.gps.reset(); t.gpsLineId = '';
      t.updateHud(1 / 60);
      const q = D.createRange(); q.selectNodeContents(dn); const r = q.getBoundingClientRect(), px = parseFloat(getComputedStyle(dn).fontSize), lines = Math.round(r.height / parseFloat(getComputedStyle(dn).lineHeight));
      if (!dn.textContent.includes(pl.name)) bad.push(`${pl.name}: no sale`); if (dn.scrollWidth > dn.clientWidth + 1 || lines > 3) bad.push(`${pl.name}: ${lines} líneas, ${dn.scrollWidth}>${dn.clientWidth}`);
      if (hit(rects(tl), rects(map))) bad.push(`${pl.name}: pisa el mapa`); if (px < small.px) { small.px = px; small.name = pl.name; } widest = Math.max(widest, r.width); if (lines > 2) three++;
      q.selectNodeContents(g); const gr = q.getBoundingClientRect(), gp = parseFloat(getComputedStyle(g).fontSize); if (g.textContent) { if (g.scrollWidth > g.clientWidth + 1 || Math.round(gr.height / parseFloat(getComputedStyle(g).lineHeight)) > 3) bad.push(`GPS «${g.textContent}»`); if (hit(gr, rects(map))) bad.push(`GPS «${g.textContent}» pisa el mapa`); if (gp < gps.px) { gps.px = gp; gps.text = g.textContent; } }
    });
    t.carrying = null; t.destKnown = false; t.updateHud(1 / 60);
    if (dn.scrollWidth > dn.clientWidth + 1) bad.push('«' + dn.textContent + '» cortado');
    delete t.tryPickup; delete t.deliver; delete t.failFare;
    return { n: w.places.length, bad, small, gps, three };
  });
  ok(!names.bad.length, `${names.n} nombres enteros (el más pequeño: ${names.small.px.toFixed(0)} px, ${names.small.name}; ${names.three} en tres líneas; GPS ${names.gps.px.toFixed(0)} px, «${names.gps.text}») ${names.bad.slice(0, 4).join(' | ')}`);

  // 2. the worst moment: a combo lost in a crash, at the door, with the GPS saying so and the passenger thanking
  const place = await p.evaluate(() => { const t = window.__taxi(), i = t.world.places.reduce((b, q, k, a) => (q.name.length > a[b].name.length ? k : b), 0), pl = t.world.places[i]; t.passengers.push({ id: 7001, x: pl.x - 60, z: pl.z, dest: i, clue: 'x', taker: 'me', look: 1 }); t.carrying = t.passengers.at(-1); t.destKnown = true; t.fareGiven = 60; t.fareTime = 40; t.model.boardPassengers([t.castOf(t.carrying)]); t.car.reset(pl.x, pl.z, 0); const n = t.world.nearestNode(pl.x, pl.z); void n; t.combo = 4; t.comboTime = 3; t.comboLabel = 'CRAZY THROUGH'; t.shift.goal = 99; t.settings.goal = 99; t.camPos.set(pl.x, 4, pl.z - 8); t.camLook.set(pl.x, 1, pl.z); t.gps.reset(); const D = t.deliver; t.deliver = () => {}; t.camBoom = 1; window.__go(45); t.deliver = D; delete t.deliver; t.combo = 4; t.comboTime = 3; t.updateHud(1 / 60); t.bumpCombo('CRAZY THROUGH'); return pl.name; });
  let seen = []; const steps = [];
  await p.evaluate(() => { const t = window.__taxi(); t.callout('CRAZY DASH!'); t.callout('CRASH! COMBO LOST', '#ff8a3d'); t.updateHud(1 / 60); });
  for (let i = 0; i < 8; i++) {
    if (i === 1) await p.evaluate(() => { const t = window.__taxi(); if (t.carrying) t.deliver(); t.updateHud(1 / 60); });
    if (i === 3) await p.evaluate(() => { const t = window.__taxi(); t.callout('CRASH! COMBO LOST', '#ff8a3d'); t.callout('AIR!', '#7de0ff'); });
    await p.evaluate(() => window.__go(4)); await p.waitForTimeout(i === 1 ? 380 : 300);
    const r = await p.evaluate(look); steps.push(r); seen.push(r.call); if (i === 1 || i === 5) await shot(i === 1 ? 'entrega' : 'despues');
  }
  const bad = [...new Set(steps.flatMap((r) => r.bad))];
  ok(steps.every((r) => r.calls <= 1), 'nunca hay dos avisos a la vez'); ok(!bad.length, `nada encima de nada al entregar en ${place}: ${bad.slice(0, 6).join(' | ')}`);
  ok(seen[1].includes('$'), `el dinero va por delante del choque (${[...new Set(seen)].join(' → ')})`);

  // 3. on the way: combo, GPS and a long name
  await p.evaluate(() => { const t = window.__taxi(), i = t.world.places.reduce((b, q, k, a) => (q.name.length > a[b].name.length ? k : b), 0); t.notices.clear(); t.voices.hush(0); t.caption.hide(); t.camBoom = 1; t.passengers.push({ id: 7002, x: 0, z: 0, dest: i, clue: 'x', taker: 'me', look: 1 }); t.carrying = t.passengers.at(-1); t.destKnown = true; t.fareGiven = 90; t.fareTime = 80; t.car.reset(30.5 - 2.25, 60, 0); t.camPos.set(28, 4, 50); t.combo = 0; t.bumpCombo('CRAZY THROUGH'); t.bumpCombo('CRAZY THROUGH'); t.callout('AIR!', '#7de0ff'); t.caption.show('That was close! Please be careful.', '¡Eso estuvo cerca! Tenga cuidado, por favor.', 'rider', 3, 1); window.__go(6); });
  await p.waitForTimeout(350); await p.evaluate(() => window.__go(30)); const way = await p.evaluate(look); ok(!way.bad.length, `en marcha, con combo, GPS y frase: ${way.bad.slice(0, 6).join(' | ')}`); await shot('en-marcha');
  if (h > w) { // the longest there is, with and without a combo: the arrow and the combo make room, and come back after it
    const run = (combo) => p.evaluate((combo) => { const t = window.__taxi(); t.notices.clear(); t.voices.hush(0); t.combo = combo; t.comboTime = combo ? 3 : 0; t.caption.show('Watch out! That was really close, please slow down a little!', '¡Cuidado! Eso estuvo muy cerca, ¡baje un poco la velocidad, por favor!', 'rider', 9, 1); window.__go(40); }, combo);
    await run(0); const a = await p.evaluate(look); await shot('frase-larga'); await run(3); const b = await p.evaluate(look); await shot('frase-larga-combo');
    ok(!a.bad.length && !b.bad.length, `una frase larga, sola y con combo: ${[...a.bad, ...b.bad].slice(0, 6).join(' | ')}`);
    const back = await p.evaluate(() => { const t = window.__taxi(); t.caption.hide(); window.__go(60); return { size: t.arrow.scale.x, seen: t.arrow.visible, combo: document.querySelector('#txCombo').style.visibility }; });
    ok(back.size === 1 && back.seen && back.combo !== 'hidden', `al terminar de hablar la flecha vuelve a su tamaño (${back.size}) y el combo también`);
  }

  await p.evaluate(() => { document.querySelector('.tx-music').click(); window.__go(1); }); await p.waitForTimeout(450);
  const card = await p.evaluate(() => { const q = document.querySelector('.tx-modal.sound .tx-q').getBoundingClientRect(), b = [...document.querySelectorAll('.tx-modal.sound button')]; return { inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight, small: b.filter((e) => e.offsetWidth < 44 || e.offsetHeight < 44).length, held: window.__taxi().paused }; });
  await shot('sonido'); await p.evaluate(() => document.querySelector('.tx-modal.sound [data-ok]').click()); ok(card.inside && !card.small && card.held && !(await p.evaluate(() => window.__taxi().paused)), 'el panel de sonido cabe entero, con botones de 44 px o más, y detiene la partida mientras está abierto');
  if (touch) {
    const pads = await p.evaluate(() => [...document.querySelectorAll('.tx-pad')].map((b) => { const r = b.getBoundingClientRect(); return [b.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }));
    ok(pads.length === 5 && pads.every((q) => q[1] >= 56 && q[2] >= 56), `controles de 56 px o más: ${pads.map((q) => `${q[0]} ${q[1]}×${q[2]}`).join(', ')}`);
    const cdp = await ctx.newCDPSession(p), box = await p.locator('.tx-strip').boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2, gas = await p.locator('.tx-pad.pd').boundingBox(), rev = await p.locator('.tx-pad.pv').boundingBox();
    const T = async (type, pts) => { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) }); await p.waitForTimeout(90); }, st = () => p.evaluate(() => { const i = window.__taxi().hands.read(); return { ...i }; });
    await T('touchStart', [[cx - box.width * 0.36, cy, 1]]); const l = await st(); await T('touchMove', [[cx + 24, cy, 1]]); const half = await st();
    await T('touchMove', [[cx + box.width, cy - 170, 1]]); const out = await st(); await T('touchStart', [[cx + box.width, cy - 170, 1], [gas.x + gas.width / 2, gas.y + gas.height / 2, 2]]); const both = await st();
    await T('touchMove', [[cx + box.width, cy - 170, 1], [rev.x + rev.width / 2, rev.y + rev.height / 2, 2]]); const slid = await st(); await T('touchEnd', []); const none = await st();
    ok(l.steer === -1 && half.steer > 0.2 && half.steer < 0.8 && out.steer === 1 && none.steer === 0, `barra de dirección: en la flecha ${l.steer}, a medias ${half.steer.toFixed(2)}, con el pulgar fuera de la barra ${out.steer}, al soltar ${none.steer}`);
    ok(both.steer === 1 && both.throttle === 1 && slid.throttle === 0 && slid.brake === 1 && none.brake === 0 && none.throttle === 0, 'dos pulgares a la vez; deslizar del acelerador al freno cambia de pedal, y soltar suelta los dos');
  }
  if (name === 'pc') {
    const pad = await p.evaluate(async () => {
      const t = window.__taxi(), g = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }; navigator.getGamepads = () => [g]; dispatchEvent(new Event('gamepadconnected'));
      const press = (i, v) => { g.buttons[i] = { pressed: v > 0.5, value: v }; }, out = {};
      g.axes[0] = 0.55; press(7, 0.6); out.half = { ...t.hands.read() }; g.axes[0] = 0.1; out.dead = t.hands.read().steer; g.axes[0] = -1; press(7, 0); press(0, 1); press(2, 1); out.full = { ...t.hands.read() }; g.axes[0] = 0; press(2, 0);
      // a card: the gas is still down, and that is not an answer
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let done = null;
      t.ask({ title: 'TEST', q: 'q', options: ['one', 'two', 'three'], correct: 1, explain: '', topic: 't', onDone: (v) => { done = v; } });
      window.__go(1); await wait(500); window.__go(2); out.early = !!document.querySelector('.tx-opt.ok'); press(0, 0); window.__go(1); for (const b of [13, 13]) { press(b, 1); window.__go(1); press(b, 0); window.__go(1); } out.on = document.activeElement.textContent; press(0, 1); window.__go(1); press(0, 0); await wait(1500); out.done = done; return out;
    });
    ok(pad.half.steer > 0.2 && pad.half.steer < 0.75 && Math.abs(pad.half.throttle - 0.6) < 0.01 && pad.dead === 0 && pad.full.steer === -1 && pad.full.throttle === 1 && pad.full.handbrake, `mando: media palanca ${pad.half.steer.toFixed(2)}, gatillo ${pad.half.throttle}, zona muerta ${pad.dead}`);
    // «Normal» is for whoever chooses it on their own: a class drives easy, everybody the same
    const lv = await p.evaluate(async () => { const t = window.__taxi(), out = {}; t.leaveShift(); t.level = 'normal'; t.settings.shift = 1; t.begin(); out.solo = t.car.level; t.liveStart({ r: 1, pace: 'normal', left: 60 }); for (let i = 0; i < 40 && !(t.active && t.liveG && t.car.level === 'easy'); i++) await new Promise((r) => setTimeout(r, 100)); out.clase = t.car.level; t.liveG = null; return out; });
    ok(lv.solo === 'normal' && lv.clase === 'easy', `conducción elegida a solas: ${lv.solo}; en clase, igual para todos: ${lv.clase}`);
    ok(!pad.early && /two/.test(pad.on) && pad.done === true, `mando en una pregunta: elige «${pad.on}» y acierta`);
  }
  await ctx.close();
}
ok(!errors.length, `errores de consola: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`${pass} bien, ${fail} mal`); await browser.close(); server.close(); process.exitCode = fail ? 1 : 0;
