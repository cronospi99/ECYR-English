/**
 * Aguante de Taxi Rush y Da World: un minuto de ruta fija con el gobernador subiendo y bajando de
 * nivel, midiendo basura por cuadro, recogidas de memoria, shaders compilados en marcha y cuadros
 * largos de JavaScript (la ruta avanza con un reloj virtual de 60 Hz, tarde lo que tarde este
 * navegador; hasta el 25-dic-2026 iba con el real y la mayoría de los cuadros caían fuera de ella); después, entrar y salir varias veces (fugas), cambiar de calidad en
 * caliente y perder y recuperar el contexto WebGL.
 *   node scripts/soak-da-world.mjs [--dir <build>] [--quality medium] [--frames 1800] [--game taxi|walk]
 */
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5405), Q = arg('quality', 'medium'), N = +arg('frames', 1800), G = arg('game', 'taxi');
const server = await serve(DIR, PORT), browser = await launch();
const p = await (await browser.newContext({ viewport: { width: 320, height: 180 } })).newPage(); p.setDefaultTimeout(280000);
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_|ReadPixels|KHR_parallel|THREE.Clock|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${PORT}/modules/da-world/${G === 'taxi' ? 'taxi' : 'index'}.html?perf=1&q=${Q}`);
await p.waitForFunction(() => window.__perf); await p.waitForTimeout(1500);
const drive = await p.evaluate(async ({ N, G }) => {
  const e = window.__engine, start = e.start.bind(e); e.stop(); e.start = () => {}; window.__start = start;
  let el = 90, clock = performance.now() + 1e6; const wait = (ms) => new Promise((r) => setTimeout(r, ms)), heap = () => performance.memory.usedJSHeapSize, one = (render) => { clock += 1000 / 60; el += 1 / 60; e.meter.begin(clock); for (const f of e.updates) f(1 / 60, el); e.post.prepare(1 / 60); if (render) { e.meter.render(e.post.render); e.meter.end(); } };
  window.__perf.begin(); for (let i = 0; i < 4000 && window.__perf.testing < 2; i++) { if (i % 20 === 0) await wait(30); one(false); }
  for (let i = 0; i < 40; i++) { one(i % 8 === 0); await wait(120); }
  const gov = G === 'taxi' ? window.__taxi().governor : window.__world.governor;
  const progs = e.renderer.info.programs.length, ms = [], out = { programsBefore: progs }; let inside = 0, grown = 0, collections = 0, worstWithGc = 0;
  for (let i = 0; i < N; i++) {
    if (e.renderer.info.programs.length !== (out.last ?? progs)) { (out.compiled ??= []).push([i, gov.level, e.renderer.info.programs.length, e.renderer.info.programs.at(-1).name]); out.last = e.renderer.info.programs.length; }
    if (window.__perf.testing >= 2) inside++;
    if (i % 150 === 149) { gov.level = [2, 5, 8, 6, 3, 1, 0][((i / 150) | 0) % 7]; gov.apply('down'); }
    const h0 = heap(), a = performance.now(); one(i % 3 === 0); const d = performance.now() - a, h1 = heap();
    if (h1 >= h0) grown += h1 - h0; else { collections++; worstWithGc = Math.max(worstWithGc, d); }
    if (i % 3) ms.push(d); if (i % 60 === 59) await new Promise((r) => setTimeout(r, 0));
  }
  ms.sort((a, b) => a - b);
  return { ...out, frames: N, insideTheRoute: inside, kbPerFrame: +(grown / N / 1024).toFixed(1), collections, worstFrameWithGcMs: +worstWithGc.toFixed(1), programsAfter: e.renderer.info.programs.length, logicMsMedian: +ms[ms.length >> 1].toFixed(2), logicMsP99: +ms[(ms.length * 0.99) | 0].toFixed(2), geometries: e.renderer.info.memory.geometries, textures: e.renderer.info.memory.textures };
}, { N, G });
console.log('recorrido', JSON.stringify(drive), 'errores', errors.length, errors.splice(0).slice(0, 3));
if (G === 'taxi') {
  // in and out of the garage: what stays behind
  const trips = await p.evaluate(async () => {
    const e = window.__engine, t = window.__taxi(), list = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)); t.endTest(); t.governor.off = false;
    for (let k = 0; k < 5; k++) {
      t.closePreview(); t.settings.shift = 0; t.start(); while (!t.active) await wait(50); await wait(900);
      let el = 200; for (let i = 0; i < 30; i++) { el += 1 / 30; t.countdown = 0; t.update(1 / 30, el); if (i % 6 === 0) { e.post.prepare(0.03); e.post.render(); } }
      const m = window.__perf.report().memory; list.push([m.geometries, m.textures, m.programs, m.texturesMB, m.buffersMB, m.renderTargetsMB]); t.openSetup();
    }
    return list;
  });
  console.log('entrar y salir [geometrías, texturas, programas, MB texturas, MB buffers, MB targets]\n ', trips.map((x) => x.join(' / ')).join('\n  '), '\n  errores', errors.splice(0).slice(0, 3));
}
// every tier, live, then back
const tiers = await p.evaluate(async (q) => { const e = window.__engine, out = []; for (const n of ['high', 'low', 'ultra', 'medium', q]) { e.setQuality(n); e.post.prepare(0.03); e.post.render(); out.push(`${n}: ${e.post.direct ? 'direct' : 'hdr'} ${window.__perf.report().memory.renderTargetsMB} MB`); await new Promise((r) => setTimeout(r, 60)); } return out; }, Q);
console.log('calidad en caliente', tiers.join(' · '), 'errores', errors.splice(0).slice(0, 3));
const lost = await p.evaluate(async () => {
  const e = window.__engine, x = e.renderer.getContext().getExtension('WEBGL_lose_context'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  x.loseContext(); await wait(300); x.restoreContext(); await wait(600); e.post.prepare(0.03); e.post.render(); e.post.render();
  const c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d'); g.drawImage(e.renderer.domElement, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return +(s / (d.length * 0.75) / 255).toFixed(3);
});
console.log('contexto perdido y recuperado: luminancia', lost);
console.log('errores', errors.length, errors.slice(0, 4));
await browser.close(); server.close();
