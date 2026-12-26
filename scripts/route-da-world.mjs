/**
 * El minuto de recorrido de `?perf=1` con un reloj virtual: 60 cuadros por segundo de juego, tarde lo
 * que tarde este navegador sin GPU. Así la ruta entera se recorre siempre igual, y se puede preguntar:
 *
 *   - el PICO de draw calls y triángulos, y quién los gasta en ese cuadro;
 *   - la basura por cuadro, con el mismo contador del panel (`jsKBPerFrame`), ya en marcha;
 *   - qué shaders se compilan en plena partida, y en qué segundo.
 *
 *   node scripts/route-da-world.mjs [--dir <build>] [--game taxi|walk] [--quality low] [--mobile]
 *     --class N     (a pie) N compañeros caminando delante del jugador, todos a la vista
 *     --robots K    K de ellos llevan el robot
 *     --every N     dibuja un cuadro de cada N (por defecto 6; la basura se mide con 1)
 *     --heap        mide la basura: dibuja todos los cuadros en una ventana pequeña
 *     --govern      el gobernador recorre todos sus niveles durante la ruta (por defecto, apagado)
 *     --profile     quién asigna memoria (muestreo de V8)          --parts all   desglose por objeto
 *     --view 960x540  ventana de escritorio (misma proporción, mismos conteos, más rápido)
 *     --shots dir   captura del cuadro más caro
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5405), G = arg('game', 'taxi'), Q = arg('quality', 'low');
const HEAP = !!arg('heap', false), PROFILE = !!arg('profile', false), MOBILE = !!arg('mobile', false), SMALL = HEAP || PROFILE;
const O = { G, every: SMALL ? 1 : +arg('every', 6), kids: +arg('class', 0), robots: +arg('robots', 0), govern: !!arg('govern', false), detail: arg('parts', '') === 'all', seconds: +arg('seconds', 60) };
const VIEW = arg('view', '1920x1080').split('x').map(Number);
const server = await serve(DIR, PORT), browser = await launch();
const ctx = await browser.newContext(SMALL ? { viewport: { width: 320, height: 180 }, ...(MOBILE ? { hasTouch: true } : {}) } : MOBILE ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true } : { viewport: { width: VIEW[0], height: VIEW[1] } });
await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
await ctx.addInitScript(() => { let seed = 20261224; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); });
const p = await ctx.newPage(); p.setDefaultTimeout(290000);
const errors = []; p.on('pageerror', (e) => errors.push(String(e))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_|ReadPixels|KHR_parallel|THREE.Clock|status of 4/.test(m.text())) errors.push(m.text().slice(0, 200)); });
await p.goto(`http://localhost:${PORT}/modules/da-world/${G === 'taxi' ? 'taxi' : 'index'}.html?perf=1&q=${Q}`);
await p.waitForFunction(() => window.__perf); await p.waitForTimeout(1500);

const ready = await p.evaluate(async (O) => {
  const e = window.__engine, w = window.__world, wait = (ms) => new Promise((r) => setTimeout(r, ms)); e.stop(); e.start = () => {};
  let el = 90, clock = performance.now() + 1e6, n = 0;
  const kids = [];
  window.__one = (draw) => {
    clock += 1000 / 60; el += 1 / 60; e.meter.begin(clock);
    if (kids.length && n++ % 6 === 0) {
      const at = w.player.position, f = window.__heading ?? 0, s = Math.sin(f), c = Math.cos(f);
      w.classmates.setPositions(kids.map((id, i) => { const a = 2.2 + ((i / 5) | 0) * 1.7, b = ((i % 5) - 2) * 1.25 + (((i / 5) | 0) % 2) * 0.5; return { id, x: at.x + s * a + c * b, z: at.z + c * a - s * b, facing: f + (i % 7) * 0.4 }; }));
    }
    for (const fn of e.updates) fn(1 / 60, el);
    if (w) { const v = e.camera.matrixWorld.elements; window.__heading = Math.atan2(-v[8], -v[10]); }
    e.post.prepare(1 / 60);
    if (draw) { e.meter.render(e.post.render); e.meter.end(); }
  };
  window.__perf.begin(); for (let i = 0; i < 4000 && window.__perf.testing < 2; i++) { if (i % 20 === 0) await wait(30); window.__one(false); }
  if (O.kids) {
    const outfits = ['cap', 'hat', 'helmet', 'backpack', 'glasses', 'apron', 'none'], shirts = ['#d43c2f', '#2f7fd4', '#3fa34d', '#e0a92f', '#8f5be8'], skins = ['#f0c39a', '#cf9f82', '#8a5a33', '#c78a5c'], hairs = ['#222222', '#5a3a20', '#a8462c', '#dcdcdc'];
    for (let i = 0; i < O.kids; i++) { kids.push('p' + i); w.classmates.add({ id: 'p' + i, name: 'Student ' + (i + 1), role: 'student', x: w.player.position.x, z: w.player.position.z, facing: 0, score: 0, helped: 0, missions: 0, look: i % 9 === 8 ? null : { kind: i < O.robots ? 'robot' : ['person', 'woman', 'human'][i % 3], shirt: shirts[i % 5], pants: ['#223355', '#5a4a7a', '#7a5f3a'][i % 3], skin: skins[i % 4], hair: hairs[(i >> 1) % 4], outfit: outfits[i % 7] } }); }
  }
  for (let i = 0; i < 40; i++) { window.__one(i % 8 === 0); await wait(O.kids ? 250 : 120); }
  if (O.G === 'taxi') { const t = window.__taxi(); window.__gov = t.governor; } else window.__gov = w.governor;
  return { testing: window.__perf.testing, programs: e.renderer.info.programs.length };
}, O);
if (!ready.testing) { console.log('la prueba no arrancó', ready, errors); process.exitCode = 1; }
let cdp = null;
if (PROFILE) { cdp = await ctx.newCDPSession(p); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 8192, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); }
const r = await p.evaluate(async (O) => {
  const e = window.__engine, info = e.renderer.info, wait = (ms) => new Promise((r) => setTimeout(r, ms)), w = window.__world, t = window.__taxi?.();
  const roots = new Map(), put = (o, n) => { if (o) roots.set(o, n); };
  if (w) { put(w.city?.group, 'ciudad'); put(w.traffic?.group, 'autos'); put(w.npcs?.group, 'personas'); put(w.player?.object, 'jugador'); put(w.classmates?.group, 'clase'); }
  const parts = () => {
    const R = e.renderer, real = R.renderBufferDirect, m = new Map();
    R.renderBufferDirect = function (camera, scene, geometry, material, object) {
      const c0 = info.render.calls, t0 = info.render.triangles; real.apply(this, arguments);
      let o = object, kind = ''; while (o) { if (o.userData?.kind) { kind = o.userData.kind; break; } if (roots.has(o)) { kind = roots.get(o); break; } if (!o.parent || o.parent.isScene) { kind = o.name || 'suelto'; break; } o = o.parent; }
      const sh = !!material.isMeshDepthMaterial || !!material.isMeshDistanceMaterial, k = (sh ? 'sombra ' : '') + kind + (O.detail ? ` / ${object.name || object.parent?.name || '-'} ${object.isInstancedMesh ? 'I' + object.count : object.isBatchedMesh ? 'B' : object.isSkinnedMesh ? 'S' : object.isPoints ? 'P' : object.isSprite ? 'sprite' : ''} ${material.name || material.type.replace('Mesh', '').replace('Material', '')}` : '');
      const v = m.get(k) ?? [0, 0]; v[0] += info.render.calls - c0; v[1] += info.render.triangles - t0; m.set(k, v);
    };
    e.post.render(); R.renderBufferDirect = real;
    return [...m].sort((x, y) => y[1][0] - x[1][0] || y[1][1] - x[1][1]).map(([k, v]) => [k, v[0], Math.round(v[1])]);
  };
  document.querySelector('#dwPerf [data-a=reset]').click(); // (the panel's own counters, from here on)
  const known = new Set(info.programs.map((x) => x.id)), out = { frames: 0, drawn: 0, calls: 0, callsMax: 0, tris: 0, trisMax: 0, compiled: [], levels: [] }, name = new Map();
  let worst = null, shot = '', heaviest = null;
  const N = O.seconds * 60, levels = window.__gov?.levels ?? 8;
  for (let i = 0; i < N && window.__perf.testing >= 2; i++) {
    if (O.govern && window.__gov && i % 150 === 149) { const L = [2, 5, levels, 6, 3, 1, 0, 4, 7, levels, 0][((i / 150) | 0) % 11]; window.__gov.level = Math.min(L, levels); window.__gov.apply('down'); out.levels.push(L); }
    const draw = i % O.every === 0; window.__one(draw); out.frames++;
    if (draw) {
      const c = info.render.calls, k = info.render.triangles; out.drawn++; out.calls += c; out.tris += k;
      if (c > out.callsMax || k > out.trisMax) { const dc = c > out.callsMax; if (O.every > 1) { info.reset(); const l = parts(); if (dc) { worst = { second: +(i / 60).toFixed(1), calls: c, tris: Math.round(k), parts: l }; shot = e.renderer.domElement.toDataURL('image/jpeg', 0.88); } else heaviest = { second: +(i / 60).toFixed(1), calls: c, tris: Math.round(k), parts: l }; } out.callsMax = Math.max(out.callsMax, c); out.trisMax = Math.max(out.trisMax, k); }
      for (const x of info.programs) if (!known.has(x.id)) { known.add(x.id); let who = ''; e.scene.traverse((o) => { for (const m of [o.material].flat()) if (m && !who && e.renderer.properties.get(m).currentProgram === x) who = `${o.name || o.parent?.name || '?'} · ${m.name || m.type}${o.visible ? '' : ' (oculto)'}`; }); const K = (q) => String(q.cacheKey).split(','), a = K(x); let near = null; // (what sets it apart from the most alike)
        for (const y of info.programs) if (y !== x) { const b = K(y); if (b.length !== a.length) continue; const d = a.map((v, j) => (v === b[j] ? '' : `${j}:${b[j].slice(0, 24)}→${v.slice(0, 24)}`)).filter(Boolean); if (!near || d.length < near.length) near = d; }
        out.compiled.push([+(i / 60).toFixed(1), x.name, x.type ?? '', `${who} [${(near ?? []).slice(0, 5).join(' ')}]`]); }
    }
    if (i % 60 === 59) await wait(O.every > 1 ? 40 : 0);
  }
  const m = window.__perf.report().memory; out.calls = Math.round(out.calls / out.drawn); out.tris = Math.round(out.tris / out.drawn); out.trisMax = Math.round(out.trisMax);
  return { ...out, memory: m, worst, heaviest, shot };
}, O);
if (cdp) {
  const { profile } = await cdp.send('HeapProfiler.stopSampling'), m = new Map(); let tot = 0;
  const walk = (n, a, b) => { const f = n.callFrame, k = `${f.functionName || '(anónima)'}:${f.lineNumber + 1} < ${a} < ${b}`; tot += n.selfSize; m.set(k, (m.get(k) || 0) + n.selfSize); for (const x of n.children) walk(x, f.functionName || '(anónima)', a); };
  walk(profile.head, '', ''); console.log('perfil de asignaciones: KB por cuadro', (tot / r.frames / 1024).toFixed(1));
  console.log([...m].sort((a, b) => b[1] - a[1]).slice(0, +arg('top', 34)).map(([k, v]) => `  ${(v / r.frames / 1024).toFixed(2).padStart(7)}  ${k}`).join('\n'));
}
const tag = `${G} ${Q}${MOBILE ? ' móvil' : ''}${O.kids ? ` con ${O.kids} compañeros${O.robots ? ` (${O.robots} robots)` : ''}` : ''}${O.govern ? ' con gobernador' : ''}`;
console.log(`${tag}: ${r.frames} cuadros, ${r.drawn} dibujados · draws media ${r.calls} pico ${r.callsMax} · triángulos media ${r.tris} pico ${r.trisMax}${SMALL ? ` · jsKBPerFrame ${r.memory.jsKBPerFrame} · recogidas ${r.memory.collections}` : ''} · texturas ${r.memory.texturesMB} MB · targets ${r.memory.renderTargetsMB} MB`);
console.log('  shaders compilados en ruta:', r.compiled.length, r.compiled.map((x) => `\n    s ${x[0]} ${x[1]} ${x[3]}`).join(''));
if (O.govern) console.log('  niveles', r.levels.join(' '));
for (const [n, x] of [['más draws', r.worst], ['más triángulos', r.heaviest]]) if (x) { console.log(`  cuadro con ${n}: s ${x.second}, ${x.calls} / ${x.tris}`); for (const [k, c, t] of x.parts.slice(0, O.detail ? 60 : 16)) console.log(`    ${String(c).padStart(4)} ${String(t).padStart(8)}  ${k}`); }
if (arg('shots', '') && r.shot) { fs.mkdirSync(arg('shots'), { recursive: true }); const f = path.join(arg('shots'), `pico-${G}-${Q}${MOBILE ? '-movil' : ''}${O.kids ? '-clase' + O.kids : ''}.jpg`); fs.writeFileSync(f, Buffer.from(r.shot.split(',')[1], 'base64')); console.log('  captura', f); }
console.log('  errores', errors.length, errors.slice(0, 3)); if (errors.length) process.exitCode = 1;
await browser.close(); server.close();
