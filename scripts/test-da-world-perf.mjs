/**
 * Prueba de la detección de equipo y del panel ?perf=1 de Da World y Taxi Rush.
 *   node scripts/test-da-world-perf.mjs [--dir <build>] [--out <carpeta>] [--part detect|panel|kinds]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5405), OUT = arg('out', null), PART = arg('part', null);
const server = await serve(DIR, PORT), browser = await launch();
let bad = 0;
const ok = (c, what, more = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'MAL ', what, more); };
const url = (page, q) => `http://localhost:${PORT}/modules/da-world/${page}.html${q}`;
/** `gpu`: what the browser says the card is called (undefined: the truth; null: hidden). */
async function open(page, q, { gpu, mobile, store, view } = {}) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2.5, hasTouch: true, isMobile: true } : { viewport: view ?? { width: 640, height: 360 } });
  await ctx.addInitScript(({ gpu, set, store }) => {
    for (const [k, v] of Object.entries(store ?? {})) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
    if (!set) return;
    const P = WebGL2RenderingContext.prototype, g = P.getParameter, x = P.getExtension;
    P.getExtension = function (n) { return n === 'WEBGL_debug_renderer_info' && gpu === null ? null : x.call(this, n); };
    P.getParameter = function (p) { return p === 0x9246 || p === 0x1f01 ? gpu ?? 'WebKit WebGL' : g.call(this, p); };
  }, { gpu, set: gpu !== undefined, store });
  const p = await ctx.newPage(), errors = []; p.setDefaultTimeout(150000);
  p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|status of 4/.test(m.text())) errors.push(m.text()); });
  await p.goto(url(page, q));
  return { p, ctx, errors };
}
const choice = async (p) => { await p.waitForFunction(() => window.__gfx); return p.evaluate(() => { const c = window.__gfx.choice; return { tier: c.tier, source: c.source, why: c.why, bench: c.bench, hint: c.caps.hint, gpu: c.caps.gpu }; }); };

if (!PART || PART === 'detect') {
  // made-up machines through the very function that decides
  const { p, ctx } = await open('taxi', '');
  await p.waitForFunction(() => window.__gfx);
  const rows = await p.evaluate(() => {
    const { decideTier, nameHint, RULES } = window.__gfx, base = window.__gfx.choice.caps, D = [1920, 1080, 1], M = [844, 390, 2.6];
    const pc = (gpu, o = {}) => ({ ...base, gpu, hint: nameHint(gpu), maxTexture: 16384, cores: 8, memory: 8, phone: false, touch: false, ios: false, ...o }), ph = (gpu, o = {}) => pc(gpu, { phone: true, touch: true, ...o });
    const b = (ms, calls = 2) => (ms === null ? null : { msPerMP: ms, msPerKCalls: calls, method: 'timer', samples: 7, tookMs: 300 });
    const vega = 'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)', rtx = 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)';
    return [
      ['Vega 8 (8 hilos), medida', pc(vega), b(0.4), D, 'medium'], ['Vega 8, nombre oculto', pc(''), b(0.4), D, 'medium'], ['Vega 8, "ANGLE (Unknown)"', pc('ANGLE (Unknown)'), b(0.4), D, 'medium'],
      ['Vega 8 sin medida', pc(vega), null, D, 'medium'], ['oculta y sin medida', pc(''), null, D, 'medium'],
      ['RTX 3060', pc(rtx), b(0.03), D, 'high'], ['RTX 3060, nombre oculto', pc(''), b(0.03), D, 'high'], ['RTX 3060 en ahorro (lenta)', pc(rtx), b(0.35), D, 'medium'], ['GTX 1050, dudosa', pc('NVIDIA GeForce GTX 1050'), b(0.17), D, 'high'], ['dudosa, sin nombre', pc(''), b(0.17), D, 'medium'],
      ['Intel HD antigua', pc('Intel(R) HD Graphics 520'), b(1.6), D, 'low'], ['Intel UHD 620', pc('Intel(R) UHD Graphics 620'), b(0.9), D, 'medium'], ['PC con dibujo lento en CPU', pc(''), b(0.3, 14), D, 'low'],
      ['Snapdragon 680', ph('Adreno (TM) 610'), b(2.1), M, 'low'], ['Snapdragon 695', ph('Adreno (TM) 619'), b(1.0), M, 'medium'], ['Helio G99', ph('Mali-G57 MC2'), b(1.9), M, 'low'], ['Dimensity 700, oculta', ph(''), b(1.9), M, 'low'], ['Apple A13', ph('Apple GPU', { ios: true, cores: 4 }), b(0.35), M, 'medium'], ['móvil sin medida', ph('Mali-G57 MC2'), null, M, 'low'], ['gama alta, tope en medium', ph('Adreno (TM) 740'), b(0.1), M, 'medium'],
      ['2 GB de memoria', pc('', { memory: 2 }), b(0.1), D, 'low'], ['texturas de 2048', pc('', { maxTexture: 2048 }), b(0.1), D, 'low'],
    ].map(([n, c, m, v, want]) => { const r = decideTier(c, m, v); return [n, want, r.tier, r.why]; });
  });
  for (const [n, want, got, why] of rows) ok(want === got, n, `-> ${got} (${why})`);
  await ctx.close();
  // the real thing, with the name faked or hidden: it measures (this machine has no GPU: slow), and does not hang
  for (const [n, gpu] of [['nombre oculto', null], ['"ANGLE (Unknown)"', 'ANGLE (Unknown)'], ['dice ser una RTX', 'NVIDIA GeForce RTX 4090']]) {
    const o = await open('taxi', '', { gpu }), c = await choice(o.p);
    ok(c.source === 'benchmark' && c.tier === 'low' && c.bench.tookMs < 700, `micro-benchmark con ${n}`, JSON.stringify(c.bench) + ' ' + c.tier);
    await o.p.reload(); const d = await choice(o.p); ok(d.source === 'benchmark (saved)' && d.bench.msPerMP === c.bench.msPerMP, '  guardado para la siguiente vez');
    if (gpu === null) { await o.p.evaluate(() => { const s = JSON.parse(localStorage.getItem('da-world:gpu')); s.key += 'x'; localStorage.setItem('da-world:gpu', JSON.stringify(s)); }); await o.p.reload(); ok((await choice(o.p)).source === 'benchmark', '  otro equipo o pantalla: se repite'); }
    await o.ctx.close();
  }
}
if (!PART || PART === 'kinds') {
  // by hand: the address wins over the menu, the menu over the machine
  for (const [q, store, tier, source] of [['?q=medium', { 'da-world:quality': 'high' }, 'medium', 'url'], ['', { 'da-world:quality': 'medium' }, 'medium', 'menu'], ['?q=auto', { 'da-world:quality': 'high' }, 'low', 'capabilities']]) {
    const o = await open('index', q, { store }), c = await choice(o.p);
    ok(c.tier === tier && c.source === source, `a mano: ${q || 'menú'} + ${JSON.stringify(store)}`, `${c.tier} por ${c.source}`);
    await o.ctx.close();
  }
}
if (!PART || PART === 'panel') {
  for (const page of ['taxi', 'index']) for (const mobile of [false, true]) {
    const name = `${page}${mobile ? '-movil' : ''}`, o = await open(page, '?perf=1&q=' + (mobile ? 'low' : 'medium'), { mobile });
    await o.p.waitForFunction(() => window.__perf); await o.p.waitForTimeout(3000);
    if (OUT) await o.p.screenshot({ path: path.join(OUT, `perf-${name}-1.png`) });
    if (mobile) await o.p.tap('#dwPerf [data-a=run]'); else await o.p.click('#dwPerf [data-a=run]');
    await o.p.waitForFunction(() => window.__perf.testing === 3);
    await o.p.waitForTimeout(6000);
    if (OUT) await o.p.screenshot({ path: path.join(OUT, `perf-${name}-2.png`) });
    if (arg('full', false)) await o.p.waitForFunction(() => window.__perf.done, null, { timeout: 900000 }); else { await o.p.click('#dwPerf .pill'); await o.p.click('#dwPerf [data-a=run]'); }
    const r = await o.p.evaluate(() => window.__perf.report());
    if (OUT) { await o.p.waitForTimeout(700); await o.p.screenshot({ path: path.join(OUT, `perf-${name}-3.png`) }); fs.writeFileSync(path.join(OUT, `perf-${name}.json`), JSON.stringify(r, null, 1)); }
    ok(r.session.frames > 5 && r.session.drawCallsAverage > 10 && r.memory.texturesMB > 5, `${name}: mide`, JSON.stringify({ ...r.session, ...r.memory }).slice(0, 420));
    ok(r.overlayMsPerFrame < 0.3, `${name}: el panel cuesta`, r.overlayMsPerFrame + ' ms por cuadro');
    // no clipboard: the text is there, selected
    await o.p.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); }); await o.p.click('#dwPerf [data-a=copy]');
    ok(await o.p.evaluate(() => { const a = document.querySelector('#dwPerf textarea'); return !!a && JSON.parse(a.value).app && a.selectionEnd > 100; }), `${name}: copiar sin portapapeles`);
    const small = await o.p.evaluate(() => [...document.querySelectorAll('#dwPerf .row button')].filter((b) => b.getBoundingClientRect().height < 44).length); ok(!small, `${name}: botones de 44 px`);
    ok(!o.errors.length, `${name}: sin errores`, o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  const o = await open('taxi', ''); await o.p.waitForFunction(() => window.__taxi?.()); ok(!(await o.p.evaluate(() => !!window.__perf || performance.getEntriesByType('resource').some((r) => /perf-/.test(r.name)))), 'sin ?perf=1 no se descarga'); await o.ctx.close();
}
if (PART === 'full') {
  // the whole minute as a person would do it: tap once, wait, copy. One page, one device, one tier per call:
  //   --part full --page taxi|index --device pc|phone --q low|medium|high
  const page = arg('page', 'taxi'), mobile = arg('device', 'pc') === 'phone', q = arg('q', 'medium'), name = `${page}-${mobile ? 'movil' : '1080p'}-${q}`;
  // things that must never come out in the report
  const secret = { name: 'Zutana Prueba', mail: 'zutana.prueba@example.com', token: 'eyJTOKENSECRETO' };
  const o = await open(page, `?perf=1&q=${q}&room=SALA99`, { mobile, view: { width: 1920, height: 1080 }, store: { 'sb-test-auth-token': JSON.stringify({ access_token: secret.token, user: { email: secret.mail } }), 'ecyr:player': secret.name, 'taxi:name': secret.name } });
  const outside = new Set(); o.p.on('request', (r) => { const h = new URL(r.url()); if (/^(https?|wss?):$/.test(h.protocol) && h.hostname !== 'localhost') outside.add(h.hostname); }); o.p.on('websocket', (w) => outside.add('ws ' + new URL(w.url()).host));
  await o.p.reload(); await o.p.waitForFunction(() => window.__perf); await o.p.waitForTimeout(3000);
  const at = Date.now(); if (mobile) await o.p.tap('#dwPerf [data-a=run]'); else await o.p.click('#dwPerf [data-a=run]');
  await o.p.waitForFunction(() => window.__perf.testing === 3, null, { timeout: 200000 }); await o.p.waitForTimeout(12000);
  if (OUT) await o.p.screenshot({ path: path.join(OUT, `prueba-${name}.png`) });
  await o.p.waitForFunction(() => window.__perf.done, null, { timeout: 300000 }); ok(true, `${name}: la prueba termina sola`, `${((Date.now() - at) / 1000).toFixed(0)} s con la carga`);
  await o.p.waitForTimeout(800); if (OUT) await o.p.screenshot({ path: path.join(OUT, `panel-${name}.png`) });
  const r = await o.p.evaluate(() => window.__perf.report());
  ok(r.test && r.quality.tier === q && r.quality.chosenBy === 'url', `${name}: informe con prueba y nivel pedido`, JSON.stringify({ test: r.test, tier: r.quality.tier, canvas: r.picture.canvas, path: r.picture.path }).slice(0, 700));
  await o.ctx.grantPermissions(['clipboard-read', 'clipboard-write']); await o.p.click('#dwPerf [data-a=copy]'); await o.p.waitForTimeout(500);
  const copied = await o.p.evaluate(() => navigator.clipboard.readText()); let json = null; try { json = JSON.parse(copied); } catch { /* */ }
  ok(json?.app && json.test, `${name}: Copy JSON llega al portapapeles`, `${copied.length} caracteres`);
  if (OUT) fs.writeFileSync(path.join(OUT, `informe-${name}.json`), copied);
  const leaks = [...Object.values(secret), 'SALA99', '@', 'token', 'localhost', 'http'].filter((x) => copied.toLowerCase().includes(x.toLowerCase())); ok(!leaks.length, `${name}: sin datos personales, sala ni direcciones`, leaks.join(', ') + ' campos: ' + Object.keys(json ?? {}).join(', '));
  await o.p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('no', 'NotAllowedError')); }); await o.p.click('#dwPerf [data-a=copy]'); await o.p.waitForTimeout(400);
  ok(await o.p.evaluate(() => { const a = document.querySelector('#dwPerf textarea'); return !!a && !!JSON.parse(a.value).test && a.selectionEnd > 100; }), `${name}: portapapeles denegado: texto a la vista y seleccionado`);
  const [file] = await Promise.all([o.p.waitForEvent('download', { timeout: 15000 }).catch(() => null), o.p.click('#dwPerf [data-a=save]').catch(() => {})]); ok(file && /\.json$/.test(file.suggestedFilename()), `${name}: descarga`, file?.suggestedFilename() ?? 'nada');
  ok(!o.errors.length, `${name}: 0 errores de consola`, o.errors.slice(0, 3).join(' | ')); console.log('     conexiones fuera de la página:', [...outside].join(', ') || 'ninguna');
  await o.ctx.close();
}
await browser.close(); server.close();
console.log(bad ? `${bad} fallos` : 'todo bien'); process.exitCode = bad ? 1 : 0;
