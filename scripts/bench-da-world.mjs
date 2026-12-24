/**
 * Banco de pruebas de Da World y Taxi Rush: cámaras fijas y repetibles, sin contar fps (en un
 * navegador sin GPU no significan nada). Mide lo que sí se puede comparar entre versiones:
 * draw calls, triángulos, pasadas y píxeles a pantalla completa, MB de texturas, render targets
 * y buffers, programas, y milisegundos de JavaScript por subsistema.
 *
 *   node scripts/bench-da-world.mjs                          (todo, sobre public/modules/da-world)
 *     --dir <carpeta>      otra compilación del módulo
 *     --out <carpeta>      dónde dejar resultados (JSON, tabla y capturas)
 *     --game taxi|walk     solo uno de los dos juegos
 *     --quality low,medium,high,ultra     (por defecto medium)
 *     --mobile             844x390, táctil
 *     --only a,b           solo esas cámaras        --noshots   sin capturas
 *     --dark               añade la cámara nocturna con autos negros en sitios fijos
 *     --parts [all]        desglose por familia (con `all`, por objeto)
 *     --proof              compara, en la misma escena, el dibujo directo al canvas con el camino hdr
 *                          (sin bloom): el color se resuelve una sola vez y da lo mismo
 *     --port 5405
 *
 * Necesita playwright (NODE_PATH=$(npm root -g)). Un solo navegador a la vez.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';

const DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world')));
const OUT = path.resolve(arg('out', '/tmp/bench-da-world'));
const PORT = +arg('port', 5405), MOBILE = !!arg('mobile', false), SHOTS = !arg('noshots', false);
const GAMES = arg('game', null) ? [arg('game')] : ['taxi', 'walk'];
const QUALITY = String(arg('quality', 'medium')).split(',');
const ONLY = arg('only', null) ? String(arg('only')).split(',') : null;
fs.mkdirSync(OUT, { recursive: true });

/** Runs in the page before anything else: keeps the books of the GPU. */
function track() {
  let seed = 20261224; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const P = WebGL2RenderingContext.prototype, bound = new WeakMap();
  const g = (window.__gpu = { tex: new Map(), rb: new Map(), buf: new Map(), links: 0, passes: [], fbTex: new WeakMap(), rtTex: new Set() });
  const st = (gl) => { let s = bound.get(gl); if (!s) bound.set(gl, (s = { unit: 0, t: {}, b: {}, r: null, fb: null, vp: [0, 0, 0, 0] })); return s; };
  const BPP = { 0x8058: 4, 0x8c43: 4, 0x881a: 8, 0x8814: 16, 0x8229: 1, 0x822b: 2, 0x822f: 4, 0x8230: 8, 0x822d: 2, 0x822e: 4, 0x8c3a: 4, 0x81a5: 2, 0x81a6: 4, 0x8cac: 4, 0x88f0: 4, 0x8cad: 8, 0x881b: 6, 0x8051: 3, 0x1908: 4, 0x1907: 3 };
  const bpp = (f) => BPP[f] || 4;
  const BC1 = [0x83f0, 0x83f1, 0x8c4c, 0x8c4d, 0x9274, 0x9275, 0x9276, 0x9277], packed = (f) => (f >= 0x83f0 && f <= 0x83f3) || (f >= 0x8c4c && f <= 0x8c4f) || (f >= 0x9270 && f <= 0x9279) || (f >= 0x8e8c && f <= 0x8e8f) || (f >= 0x93b0 && f <= 0x93dd);
  const pre = (n, fn) => { const o = P[n]; P[n] = function (...a) { fn(this, a); return o.apply(this, a); }; };
  const cur = (gl, t) => { const s = st(gl); return s.t[s.unit + ':' + (t >= 0x8515 && t <= 0x851a ? 0x8513 : t)]; };
  pre('activeTexture', (gl, a) => { st(gl).unit = a[0]; });
  pre('bindTexture', (gl, a) => { const s = st(gl); s.t[s.unit + ':' + a[0]] = a[1]; });
  const levels = (f, w, h, l, d = 1) => { let b = 0; const k = packed(f) ? (BC1.includes(f) ? 0.5 : 1) : bpp(f); for (let i = 0; i < l; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * d * k; return b; };
  pre('texStorage2D', (gl, [t, l, f, w, h]) => { const x = cur(gl, t); if (x) g.tex.set(x, new Map([['s', levels(f, w, h, l) * (t === 0x8513 ? 6 : 1)]])); });
  pre('texStorage3D', (gl, [t, l, f, w, h, d]) => { const x = cur(gl, t); if (x) g.tex.set(x, new Map([['s', levels(f, w, h, l, d)]])); });
  pre('texImage2D', (gl, a) => { const [t, l, f] = a; const s = a[a.length - 1]; const w = a.length >= 9 ? a[3] : s.width, h = a.length >= 9 ? a[4] : s.height; const x = cur(gl, t); if (!x) return; let m = g.tex.get(x); if (!m) g.tex.set(x, (m = new Map())); m.set(t + ':' + l, w * h * bpp(f)); });
  pre('generateMipmap', (gl, [t]) => { const x = cur(gl, t), m = x && g.tex.get(x); if (m && !m.has('s') && !m.has('mip')) { let b = 0; for (const v of m.values()) b += v; m.set('mip', b / 3); } });
  pre('deleteTexture', (gl, [x]) => { g.tex.delete(x); g.rtTex.delete(x); });
  pre('bindRenderbuffer', (gl, a) => { st(gl).r = a[1]; });
  pre('renderbufferStorage', (gl, [, f, w, h]) => g.rb.set(st(gl).r, w * h * bpp(f)));
  pre('renderbufferStorageMultisample', (gl, [, n, f, w, h]) => g.rb.set(st(gl).r, w * h * bpp(f) * Math.max(1, n)));
  pre('deleteRenderbuffer', (gl, [x]) => g.rb.delete(x));
  pre('bindBuffer', (gl, a) => { st(gl).b[a[0]] = a[1]; });
  pre('bufferData', (gl, a) => { g.buf.set(st(gl).b[a[0]], typeof a[1] === 'number' ? a[1] : a[1]?.byteLength || 0); });
  pre('deleteBuffer', (gl, [x]) => g.buf.delete(x));
  pre('linkProgram', () => { g.links++; });
  pre('bindFramebuffer', (gl, [t, fb]) => { if (t !== 0x8ca8) st(gl).fb = fb; });
  pre('framebufferTexture2D', (gl, a) => { if (a[3]) g.rtTex.add(a[3]); });
  pre('viewport', (gl, a) => { st(gl).vp = a; });
  // a pass: a run of draws into one framebuffer (and one viewport: cube faces and mips count apart)
  const draw = (tris) => (gl, a) => {
    const s = st(gl), last = g.passes[g.passes.length - 1], key = s.vp.join();
    if (last && last.fb === s.fb && last.key === key) { last.draws++; last.tris += tris(a); } else g.passes.push({ fb: s.fb, key, w: s.vp[2], h: s.vp[3], draws: 1, tris: tris(a), canvas: !s.fb });
  };
  pre('drawArrays', draw((a) => a[2] / 3)); pre('drawElements', draw((a) => a[1] / 3));
  pre('drawArraysInstanced', draw((a) => (a[2] / 3) * a[3])); pre('drawElementsInstanced', draw((a) => (a[1] / 3) * a[4]));
  pre('blitFramebuffer', (gl, a) => { g.passes.push({ blit: true, w: Math.abs(a[2] - a[0]), h: Math.abs(a[3] - a[1]), draws: 0, tris: 0 }); });
  g.sum = () => {
    let t = 0, rt = 0, b = 0;
    for (const [x, m] of g.tex) for (const v of m.values()) if (g.rtTex.has(x)) rt += v; else t += v;
    for (const v of g.rb.values()) rt += v; for (const v of g.buf.values()) b += v;
    const mb = (v) => +(v / 1048576).toFixed(1);
    return { texMB: mb(t), rtMB: mb(rt), bufMB: mb(b) };
  };
}

/** Shared helpers, installed once the game is up and its own loop is stopped. */
function helpers() {
  const e = window.__engine;
  window.__render = (dt = 1 / 30) => { e.post.prepare(dt); if (e.post.render) e.post.render(dt); else e.post.composer.render(dt); };
  window.__frame = () => {
    const r = e.renderer, g = window.__gpu;
    r.info.autoReset = false; r.info.reset(); g.passes.length = 0;
    const a = performance.now(); window.__render(); const ms = performance.now() - a;
    const quads = g.passes.filter((p) => p.blit || (p.draws === 1 && p.tris <= 2)), mp = (l) => +(l.reduce((s, p) => s + p.w * p.h, 0) / 1e6).toFixed(2);
    const sm = r.shadowMap.enabled ? g.passes.filter((p) => p.draws > 1 && p.w === p.h && !p.canvas && p.w >= 512) : [];
    return {
      calls: r.info.render.calls, tris: Math.round(r.info.render.triangles), shadowCalls: sm.reduce((s, p) => s + p.draws, 0),
      passes: g.passes.length, offscreen: g.passes.filter((p) => !p.canvas).length, screenPasses: quads.length, screenMP: mp(quads),
      canvas: r.domElement.width + 'x' + r.domElement.height, programs: r.info.programs.length, renderMs: ms, ...g.sum(),
    };
  };
  window.__median = (n, fn) => { const l = []; for (let i = 0; i < n; i++) l.push(fn()); return l.sort((a, b) => a - b)[n >> 1]; };
  /** ms of JavaScript per frame, in all and per subsystem. */
  window.__cpu = (step, parts, n = 60) => {
    const acc = {}, undo = [];
    for (const [label, obj, key] of parts) { const f = obj?.[key]; if (!f) continue; acc[label] = []; let sum = 0; obj[key] = function (...a) { const s = performance.now(); const r = f.apply(this, a); sum += performance.now() - s; return r; }; undo.push(() => { obj[key] = f; }); acc[label].flush = () => { acc[label].push(sum); sum = 0; }; }
    const tot = [];
    for (let i = 0; i < n; i++) { const a = performance.now(); step(1); tot.push(performance.now() - a); for (const k in acc) acc[k].flush(); }
    undo.forEach((f) => f());
    const med = (l) => +l.sort((a, b) => a - b)[l.length >> 1].toFixed(2), out = { total: med(tot) };
    for (const k in acc) out[k] = med([...acc[k]]);
    return out;
  };
  /** Who draws what, in one frame: by family (set by `kind`), with the shadow pass apart. */
  window.__parts = (detail) => {
    const r = e.renderer, real = r.renderBufferDirect, m = new Map(), w = window.__world, t = window.__taxi?.();
    const roots = new Map(); const put = (o, n) => { if (o) roots.set(o, n); };
    if (w) { put(w.city?.group, 'ciudad'); put(w.traffic?.group, 'autos'); put(w.npcs?.group, 'personas'); put(w.player?.object, 'jugador'); put(w.classmates?.group, 'clase'); }
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const b = r.info.render, c0 = b.calls, t0 = b.triangles; real.apply(this, arguments);
      let o = object, kind = ''; while (o) { if (o.userData?.kind) { kind = o.userData.kind; break; } if (roots.has(o)) { kind = roots.get(o); break; } if (!o.parent || o.parent.isScene) { kind = o.name || 'suelto'; break; } o = o.parent; }
      const sh = scene === null || !!material.isMeshDepthMaterial || !!material.isMeshDistanceMaterial, k = (sh ? 'sombra ' : '') + kind + (detail ? ' / ' + (object.name || object.parent?.name || '-') + ' ' + (object.isInstancedMesh ? 'I' + object.count : object.isSkinnedMesh ? 'S' : object.isPoints ? 'P' : '') + ' ' + (material.name || material.type.replace('Mesh', '').replace('Material', '')) + (material.map ? '+map' : '') : '');
      const v = m.get(k) ?? [0, 0]; v[0] += b.calls - c0; v[1] += b.triangles - t0; m.set(k, v);
    };
    r.info.autoReset = false; r.info.reset(); window.__render(); r.renderBufferDirect = real;
    return [...m].sort((x, y) => y[1][0] - x[1][0] || y[1][1] - x[1][1]).map(([k, v]) => [k, v[0], Math.round(v[1])]);
  };
  /** The same frame by both roads to the screen: mean luminance, p5-p95 contrast, saturation, difference. */
  window.__proof = () => {
    const c = document.createElement('canvas'); c.width = 960; c.height = Math.round((960 * e.renderer.domElement.height) / e.renderer.domElement.width);
    const x = c.getContext('2d', { willReadFrequently: true });
    const grab = () => { window.__render(0); x.drawImage(e.renderer.domElement, 0, 0, c.width, c.height); return x.getImageData(0, 0, c.width, c.height).data; };
    const look = (d) => { const n = d.length / 4, l = new Float32Array(n); let s = 0, m = 0; for (let i = 0; i < n; i++) { const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, hi = Math.max(r, g, b); l[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b; m += l[i]; s += hi > 0.02 ? (hi - Math.min(r, g, b)) / hi : 0; } l.sort(); return { lum: +(m / n).toFixed(4), contrast: +(l[(n * 0.95) | 0] - l[(n * 0.05) | 0]).toFixed(4), sat: +(s / n).toFixed(4) }; };
    const q = e.quality, hdr = () => e.post.configure({ direct: false, samples: 4, bloom: false }), direct = () => e.post.configure({ direct: true, samples: 0, bloom: false });
    // which programs carry the tone curve and the sRGB encoding, by what they were compiled with
    const census = () => { let n = 0, tone = 0, srgb = 0; for (const p of e.renderer.info.programs) { const f = e.renderer.getContext().getShaderSource(p.fragmentShader); if (!/#include|dwGrade|linearToOutputTexel/.test(f) || !/linearToOutputTexel\( ?(vec4|gl_FragColor|pc_frag)/.test(f)) continue; n++; if (/#define TONE_MAPPING/.test(f)) tone++; if (/linearToOutputTexel\( vec4 value \) \{\s*return sRGBTransferOETF/.test(f)) srgb++; } return { programs: n, withTone: tone, withSRGB: srgb }; };
    // a grey card of known value right in front of the lens: what comes out, against the curve applied once and twice
    const card = () => {
      let basic = null, any = null; e.scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh) { any ??= o; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.type === 'MeshBasicMaterial') basic ??= m; } });
      if (!basic) return null;
      let G = any.geometry.constructor; while ('setAttribute' in (Object.getPrototypeOf(G).prototype ?? {})) G = Object.getPrototypeOf(G);
      let M = any.constructor; while ('getVertexPosition' in (Object.getPrototypeOf(M).prototype ?? {})) M = Object.getPrototypeOf(M);
      let F = any.geometry.attributes.position.constructor; while ('setXYZ' in (Object.getPrototypeOf(F).prototype ?? {})) F = Object.getPrototypeOf(F);
      const g = new G(); g.setAttribute('position', new F(new Float32Array([-9, -9, 0, 9, -9, 0, 9, 9, 0, -9, -9, 0, 9, 9, 0, -9, 9, 0]), 3));
      const m = new basic.constructor({ fog: false, depthTest: false, depthWrite: false }), k = new M(g, m); k.renderOrder = 99999; k.frustumCulled = false; k.quaternion.copy(e.camera.getWorldQuaternion(k.quaternion)); e.camera.getWorldDirection(k.position); const cam = e.camera.matrixWorld.elements; k.position.set(k.position.x + cam[12], k.position.y + cam[13], k.position.z + cam[14]);
      k.updateMatrix(); m.side = 2; e.scene.add(k); k.updateMatrixWorld(true); const out = [], X = e.renderer.toneMappingExposure, once = (v) => { const c = (v * X) / 0.6, a = c * (c + 0.0245786) - 0.000090537, b = c * (0.983729 * c + 0.432951) + 0.238081, t = Math.min(1, Math.max(0, a / b)); return t <= 0.0031308 ? t * 12.92 : 1.055 * t ** (1 / 2.4) - 0.055; };
      for (const v of [0.05, 0.18, 0.5]) { m.color.setRGB(v, v, v); const d = grab(), i = ((c.height >> 1) * c.width + (c.width >> 1)) * 4; out.push([v, +((0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255).toFixed(3), +once(v).toFixed(3), +once(once(v)).toFixed(3)]); }
      e.scene.remove(k); g.dispose(); m.dispose(); return out;
    };
    const A = grab(), inDirect = census(), cardDirect = card(); hdr(); const B = grab(); const path = e.post.direct, inHdr = census(), cardHdr = card();
    // and once more without the lights that are added on top (halos, lamp pools): those have their own strength on each road
    const glow = []; e.scene.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && o.visible && m.blending === 2) glow.push(o); }); for (const o of glow) o.visible = false;
    const B2 = grab(); direct(); const A2 = grab(); for (const o of glow) o.visible = true; let s2 = 0; for (let i = 0; i < A2.length; i++) if (i % 4 < 3) s2 += Math.abs(A2[i] - B2[i]);
    e.post.configure({ direct: true, samples: 0, bloom: false }); e.post.configure({ direct: q.direct, samples: q.direct ? 0 : q.samples, bloom: q.bloom });
    let sum = 0, far = 0; for (let i = 0; i < A.length; i++) if (i % 4 < 3) { const d = Math.abs(A[i] - B[i]); sum += d; if (d > 12) far++; }
    return { direct: look(A), hdr: look(B), hdrPathUsed: !path, inDirect, inHdr, cardDirect, cardHdr, glowObjects: glow.length, meanDiffNoGlow: +(s2 / (A2.length * 0.75) / 255).toFixed(5), meanDiff: +(sum / (A.length * 0.75) / 255).toFixed(5), over12: +((100 * far) / (A.length * 0.75)).toFixed(3) + '%' };
  };
  window.__shot = () => { window.__render(); return e.renderer.domElement.toDataURL('image/jpeg', 0.9); };
}

/** [avenue, street, heading, hour, close-up?] */
const TAXI = {
  coast: [null, null, 0, 16.2], downtown: [1, -3, 0, 16.2], centre: [1, 2, Math.PI / 2, 16.2], oldtown: [-3, 1, Math.PI / 2, 16.2],
  'coast-sunset': [null, null, 0, 18.7], 'centre-night': [1, 2, Math.PI / 2, 22.5], 'downtown-night': [1, -3, 0, 22.5], cab: [1, 2, Math.PI / 2, 16.2, true],
  ...(arg('dark', false) ? { 'dark-night': [1, -3, 0, 22.5, false, true], 'dark-sunset': [1, -3, 0, 18.9, false, true] } : {}),
};
/** Next to somebody whose corner never changes: [who, dx, dz, heading, hour] */
const WALK = {
  corner: ['Sofía', 1.4, 2.2, Math.PI, 11], hospital: ['Lucía', 1.4, 2.2, Math.PI, 11], avenue: ['Marta', 1.4, 2.2, Math.PI, 11], square: ['Diego', 1.4, 2.2, 0, 11],
  'avenue-sunset': ['Marta', 1.4, 2.2, Math.PI, 18.7], 'avenue-night': ['Marta', 1.4, 2.2, Math.PI, 22.5],
};

async function run(game, quality) {
  const browser = await launch();
  const vp = MOBILE ? { width: 844, height: 390 } : { width: 1920, height: 1080 };
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: MOBILE ? 2.5 : 1, ...(MOBILE ? { hasTouch: true, isMobile: true } : {}) });
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await ctx.addInitScript(track);
  await ctx.addInitScript((q) => { try { localStorage.setItem('da-world:quality', q); } catch { /* */ } }, quality);
  const page = await ctx.newPage();
  const errors = [], warns = new Set(); let bytes = 0;
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/ERR_FAILED/.test(t)) errors.push(t); if (m.type() === 'warning' && !/ReadPixels|THREE.Clock/.test(t)) warns.add(t.replace(/0x[0-9a-f]+/g, '').slice(0, 160)); });
  page.on('response', async (r) => { try { bytes += (await r.body()).length; } catch { /* */ } });
  page.setDefaultTimeout(240000);
  const t0 = Date.now(), points = {};
  const save = async (name) => { if (!SHOTS) return; const s = await page.evaluate(() => window.__shot()); fs.writeFileSync(path.join(OUT, `${game}-${quality}${MOBILE ? '-mobile' : ''}-${name}.jpg`), Buffer.from(s.split(',')[1], 'base64')); };
  await page.goto(`http://localhost:${PORT}/modules/da-world/${game === 'taxi' ? 'taxi' : 'index'}.html`);
  if (game === 'taxi') {
    await page.waitForFunction(() => window.__taxi?.() && document.querySelector('.tx-title'));
    await page.evaluate(() => { const t = window.__taxi(); t.closePreview(); t.settings.shift = 0; t.settings.goal = 5; const e = window.__engine; e.start = () => {}; e.stop(); t.start(); });
    await page.waitForFunction(() => window.__taxi().active && window.__taxi().street);
    await page.waitForFunction(() => { const w = window.__taxi().walkers; return !('crowd' in w) || w.boxes || w.crowd?.blob; }).catch(() => {});
  } else {
    await page.waitForFunction(() => window.__world);
    await page.evaluate(() => { const e = window.__engine; e.start = () => {}; e.stop(); });
  }
  await page.waitForTimeout(2500);
  await page.evaluate(helpers);
  const readyMs = Date.now() - t0;
  for (const [name, p] of Object.entries(game === 'taxi' ? TAXI : WALK)) {
    if (ONLY && !ONLY.includes(name)) continue;
    if (game === 'taxi') {
      points[name] = await page.evaluate(async (p) => {
        const t = window.__taxi(), e = window.__engine; window.__el ??= 5;
        const step = (n, dt = 1 / 30) => { t.countdown = 0; for (let i = 0; i < n; i++) { window.__el += dt; t.update(dt, window.__el); } };
        t.input = () => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false }); t.ask = () => {}; t.governor.tick = () => {};
        t.deps.dayNight.hours = p[3];
        if (p[0] === null) t.car.reset(window.__home?.x ?? t.car.x, window.__home?.z ?? t.car.z, window.__home?.yaw ?? t.car.yaw);
        else t.car.reset(4 + 22 * p[0] + 4.5 + (Math.abs(Math.sin(p[2])) < 0.5 ? -2.2 : -8), 17 + 20 * p[1] + 4.5 + (Math.abs(Math.sin(p[2])) < 0.5 ? -9 : 2.2), p[2]);
        window.__home ??= { x: t.car.x, z: t.car.z, yaw: t.car.yaw };
        t.car.vx = t.car.vz = 0;
        const c = t.car, gy = t.world.groundAt(c.x, c.z);
        t.camPos.set(c.x - Math.sin(c.yaw) * 8, gy + 4, c.z - Math.cos(c.yaw) * 8); t.camGround = gy;
        step(60); for (let i = 0; i < 8; i++) { window.__render(); step(1); } // (the reflection probe finishes)
        await new Promise((r) => setTimeout(r, 200));
        const cpu = window.__cpu(step, [['physics', t.car, 'update'], ['traffic', t.street, 'update'], ['people', t.walkers, 'update'], ['world', t.world, 'update'], ['cab', t.model, 'animate'], ['hud', t, 'updateHud']]);
        if (p[4]) { // a fare aboard, seen from the bonnet
          const q = t.passengers.find((x) => !x.taker); if (q && !t.carrying) { q.look = 333; q.taker = 'me'; t.board(q); t.destKnown = true; t.fareTime = 9999; t.syncPassengers(); }
          step(5); await new Promise((r) => setTimeout(r, 3000)); step(40);
          t.arrow.visible = false; const g = t.model.group, V = e.camera.position.constructor; g.updateMatrixWorld(true);
          e.camera.position.copy(new V(-1.9, 2.0, 3.4).applyMatrix4(g.matrixWorld)); e.camera.lookAt(new V(0.05, 0.85, -0.3).applyMatrix4(g.matrixWorld)); e.camera.fov = 40; e.camera.updateProjectionMatrix(); e.camera.updateMatrixWorld();
        }
        if (p[5]) { // the same dark cars standing in the same places, whatever the dice say
          const s = t.street, mine = s.cars.slice(0, 4), spots = [[4.4, 3, Math.PI], [0.3, 8, 0], [4.2, 17, Math.PI], [0, 27, Math.PI / 2]], V = mine[0].color.clone(), sn = Math.sin(c.yaw), co = Math.cos(c.yaw);
          for (const q of s.cars) if (!mine.includes(q) && Math.hypot(q.x - c.x, q.z - c.z) < 45) { s.take(q); q.fly = { y: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, wx: 0, wy: 0, wz: 0, t: 99 }; q.x += 400; }
          mine.forEach((q, i) => { q.color.set(['#1c1f24', '#1c1f24', '#3b4a5e', '#1c1f24'][i]); s.take(q); q.fly = { y: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, wx: 0, wy: 0, wz: 0, t: 99 }; const [dx, dz, y] = spots[i]; q.x = c.x + dx * co + dz * sn; q.z = c.z - dx * sn + dz * co; q.yaw = c.yaw + y; V.copy(q.color); s.fleet?.mesh.setColorAt(i, { toArray: (l, o) => { l[o] = V.r; l[o + 1] = V.g; l[o + 2] = V.b; l[o + 3] = 0; } }); });
          s.update(0, c); t.arrow.visible = false;
        }
        window.__render(); const f = window.__frame(); f.renderMs = +window.__median(9, () => window.__frame().renderMs).toFixed(1);
        return { ...f, cpu };
      }, p);
    } else {
      points[name] = await page.evaluate(async (p) => {
        const w = window.__world, e = window.__engine; window.__el ??= 9;
        const step = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) { window.__el += dt; for (const f of e.updates) f(dt, window.__el); } };
        const n = w.npcs.npcs.find((q) => q.name === p[0]);
        w.setHour(p[4]); w.goTo(n.x + p[1], n.y + p[2], p[3]);
        step(20); await new Promise((r) => setTimeout(r, 3500)); step(30); for (let i = 0; i < 8; i++) { window.__render(); step(1); }
        const cpu = window.__cpu(step, [['player', w.player, 'update'], ['people', w.npcs, 'update'], ['city', w.city, 'update']]);
        window.__render(); const f = window.__frame(); f.renderMs = +window.__median(9, () => window.__frame().renderMs).toFixed(1);
        return { ...f, cpu };
      }, p);
    }
    await save(name);
    if (arg('parts', false)) { const l = await page.evaluate((d) => window.__parts(d), arg('parts') === 'all'); points[name].parts = l; for (const x of l.slice(0, 70)) console.log('  parte', name, String(x[1]).padStart(4), String(x[2]).padStart(8), x[0]); }
    if (arg('proof', false)) { points[name].proof = await page.evaluate(() => window.__proof()); console.log('  color', name, JSON.stringify(points[name].proof)); }
    console.log(game, quality, name.padEnd(15), JSON.stringify(points[name]));
  }
  const res = { game, quality, mobile: MOBILE, readyMs, downloadMB: +(bytes / 1048576).toFixed(2), links: await page.evaluate(() => window.__gpu.links), errors, warnings: [...warns], points };
  fs.writeFileSync(path.join(OUT, `${game}-${quality}${MOBILE ? '-mobile' : ''}.json`), JSON.stringify(res, null, 1));
  console.log(game, quality, 'errores:', errors.length, errors.slice(0, 3), 'avisos:', [...warns].slice(0, 4), 'descarga MB', res.downloadMB);
  await browser.close();
  return res;
}

const server = await serve(DIR, PORT);
const rows = [];
try {
  for (const g of GAMES) for (const q of QUALITY) {
    const r = await run(g, q);
    for (const [n, p] of Object.entries(r.points)) rows.push(`| ${g} ${q}${MOBILE ? ' móvil' : ''} · ${n} | ${p.calls} (${p.shadowCalls}) | ${p.tris.toLocaleString('es')} | ${p.passes} / ${p.screenPasses} | ${p.screenMP} | ${p.texMB} | ${p.rtMB} | ${p.programs} | ${p.cpu.total} + ${p.renderMs} |`);
  }
} finally { server.close(); }
const table = ['| Cámara | Draw calls (sombra) | Triángulos | Pasadas / a pantalla | MP a pantalla | Tex MB | RT MB | Prog. | JS ms (lógica + render) |', '|---|---|---|---|---|---|---|---|---|', ...rows].join('\n');
fs.writeFileSync(path.join(OUT, `tabla-${GAMES.join('-')}-${QUALITY.join('-')}${MOBILE ? '-movil' : ''}.md`), table + '\n');
console.log(table);
