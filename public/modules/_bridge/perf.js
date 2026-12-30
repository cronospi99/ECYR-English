/*
 * The 3D meter: what a game asks of the graphics card, counted from outside, at the WebGL / WebGPU calls themselves.
 * It works the same in every game (the ones inside the app, the ones in a frame, and Da World, which comes built), so a
 * "before" and an "after" are always the same measure. Nobody sees it: it is only loaded after opening any page with
 * ?medir=1 (src/lib/gfx/meter.ts), in that tab and until it is closed or a page is opened with ?medir=0.
 *
 *   frame   draw calls, triangles, changes of program, and the time the page's own code took
 *   memory  textures and buffers alive (MB, estimated from their sizes), programs, and 3D contexts not yet released
 *
 * window.ECYRPerf.read() gives the numbers of the last second; .mark() keeps them as "antes" for this game.
 * Load it before the game creates its canvas: what was uploaded earlier cannot be counted.
 */
(function () {
  'use strict';
  if (window.ECYRPerf) return;
  var now = function () { return performance.now(); };
  var T = { calls: 0, tris: 0, lines: 0, points: 0, programs: 0, uploads: 0 }; // running totals
  var ctxs = []; // one per context: { ref, kind, lost, tex: Map, buf: Map, rb: Map, prog: Set, bound… }

  /* ------------------------------------------------ WebGL */
  var SIZE = {}, sized = function (n, list) { list.forEach(function (f) { SIZE[f] = n; }); };
  sized(1, [0x8229, 0x1903, 0x1909, 0x1906, 0x8D48]); // R8, RED, LUMINANCE, ALPHA, STENCIL8
  sized(2, [0x8D62, 0x8056, 0x8057, 0x81A5, 0x822B, 0x822D, 0x190A]); // RGB565, RGBA4, RGB5_A1, D16, RG8, R16F, LUMINANCE_ALPHA
  sized(8, [0x881A, 0x8230, 0x8D76, 0x8D88, 0x881B, 0x8CAD]); // RGBA16F, RG32F, RGBA16UI/I, RGB16F, D32F_S8
  sized(12, [0x8815]); sized(16, [0x8814, 0x8D82, 0x8D70]); // RGB32F · RGBA32F/I/UI
  function bytesOf(gl, f, type) { // the rest: 4 (RGBA8, SRGB8_A8, R11G11B10F, RG16F, D24S8…); unsized RGBA by its type
    return f === 0x1908 || f === 0x1907 ? (type === 0x1406 ? 16 : type === 0x140B || type === 0x8D61 ? 8 : 4) : SIZE[f] || 4;
  }
  // resources are remembered by number, never by the object: the meter must not keep alive what the game let go
  var ids = 0, id = function (o) { return o ? o.__ecyrId || (o.__ecyrId = ++ids) : 0; };
  function track(gl) {
    var c = { ref: typeof WeakRef === 'function' ? new WeakRef(gl) : { deref: function () { return gl; } }, kind: 'webgl', lost: false, tex: new Map(), buf: new Map(), rb: new Map(), prog: new Set(), unit: 0, bound: {}, binds: {}, rbBound: null };
    gl.__ecyr = c; ctxs.push(c);
    var el = gl.canvas;
    if (el && el.addEventListener) {
      el.addEventListener('webglcontextlost', function () { c.lost = true; c.tex.clear(); c.buf.clear(); c.rb.clear(); c.prog.clear(); });
      el.addEventListener('webglcontextrestored', function () { c.lost = false; });
    }
    return c;
  }
  var of = function (gl) { return gl.__ecyr || track(gl); };
  function count(mode, n, k) {
    k = k == null ? 1 : k; T.calls++;
    if (mode === 4) T.tris += (n / 3 | 0) * k; else if (mode === 5 || mode === 6) T.tris += Math.max(0, n - 2) * k; else if (mode === 0) T.points += n * k; else T.lines += (mode === 1 ? n / 2 | 0 : n) * k;
  }
  function hook(proto, name, before) {
    var f = proto[name];
    if (typeof f !== 'function') return;
    proto[name] = function () { try { before.call(this, arguments); } catch (e) { /* never the game's problem */ } return f.apply(this, arguments); };
  }
  function after(proto, name, then) {
    var f = proto[name];
    if (typeof f !== 'function') return;
    proto[name] = function () { var r = f.apply(this, arguments); try { then.call(this, r, arguments); } catch (e) { /* idem */ } return r; };
  }
  var baseTarget = function (t) { return t >= 0x8515 && t <= 0x851A ? 0x8513 : t; };
  var boundTex = function (c, t) { return c.bound[c.unit + ':' + baseTarget(t)]; };
  function level(gl, target, lvl, bytes) {
    var c = of(gl), tex = boundTex(c, target); if (!tex) return;
    var e = c.tex.get(tex) || { b: 0, l: {} }; var key = target + ':' + lvl;
    e.b += bytes - (e.l[key] || 0); e.l[key] = bytes; c.tex.set(tex, e); T.uploads++;
  }
  [window.WebGLRenderingContext, window.WebGL2RenderingContext].forEach(function (C) {
    if (!C) return;
    var p = C.prototype;
    hook(p, 'drawArrays', function (a) { count(a[0], a[2]); });
    hook(p, 'drawElements', function (a) { count(a[0], a[1]); });
    hook(p, 'drawArraysInstanced', function (a) { count(a[0], a[2], a[3]); });
    hook(p, 'drawElementsInstanced', function (a) { count(a[0], a[1], a[4]); });
    hook(p, 'drawRangeElements', function (a) { count(a[0], a[3]); });
    hook(p, 'useProgram', function (a) { if (a[0]) T.programs++; });
    hook(p, 'activeTexture', function (a) { of(this).unit = a[0] - 0x84C0; });
    hook(p, 'bindTexture', function (a) { var c = of(this); var k = id(a[1]); c.bound[c.unit + ':' + a[0]] = k; if (k && !c.tex.has(k)) c.tex.set(k, { b: 0, l: {} }); });
    hook(p, 'deleteTexture', function (a) { of(this).tex.delete(id(a[0])); });
    after(p, 'createProgram', function (r) { of(this).prog.add(id(r)); });
    hook(p, 'deleteProgram', function (a) { of(this).prog.delete(id(a[0])); });
    hook(p, 'bindBuffer', function (a) { of(this).binds[a[0]] = id(a[1]); });
    hook(p, 'bufferData', function (a) { var c = of(this), b = c.binds[a[0]]; if (!b) return; var n = typeof a[1] === 'number' ? a[1] : a[1] ? (a[4] ? a[4] * (a[1].BYTES_PER_ELEMENT || 1) : a[1].byteLength) : 0; c.buf.set(b, n); });
    hook(p, 'deleteBuffer', function (a) { of(this).buf.delete(id(a[0])); });
    // three binds index buffers through vertex arrays: the last bindBuffer(ELEMENT_ARRAY) before bufferData is the one that counts
    hook(p, 'bindRenderbuffer', function (a) { of(this).rbBound = id(a[1]); });
    hook(p, 'renderbufferStorage', function (a) { var c = of(this); if (c.rbBound) c.rb.set(c.rbBound, a[2] * a[3] * bytesOf(this, a[1])); });
    hook(p, 'renderbufferStorageMultisample', function (a) { var c = of(this); if (c.rbBound) c.rb.set(c.rbBound, a[3] * a[4] * bytesOf(this, a[2]) * Math.max(1, a[1])); });
    hook(p, 'deleteRenderbuffer', function (a) { of(this).rb.delete(id(a[0])); });
    hook(p, 'texImage2D', function (a) {
      var w, h, f = a[2], ty = 0x1401;
      if (a.length >= 9) { w = a[3]; h = a[4]; ty = a[7]; } else { var s = a[5] || {}; w = s.naturalWidth || s.videoWidth || s.width || 0; h = s.naturalHeight || s.videoHeight || s.height || 0; ty = a[4]; }
      level(this, a[0], a[1], w * h * bytesOf(this, f, ty));
    });
    hook(p, 'texImage3D', function (a) { level(this, a[0], a[1], a[3] * a[4] * a[5] * bytesOf(this, a[2], a[8])); });
    hook(p, 'compressedTexImage2D', function (a) { var d = a[6]; level(this, a[0], a[1], d ? d.byteLength || d : 0); });
    hook(p, 'texStorage2D', function (a) { store(this, a[0], a[1], a[2], a[3], a[4], 1, a[0] === 0x8513 ? 6 : 1); });
    hook(p, 'texStorage3D', function (a) { store(this, a[0], a[1], a[2], a[3], a[4], a[5], 1); });
    hook(p, 'generateMipmap', function (a) { var c = of(this), t = boundTex(c, a[0]), e = t && c.tex.get(t); if (e && !e.mip && !e.st) { e.mip = 1; e.b *= 4 / 3; } });
  });
  var PACKED = { 0x9278: 1, 0x9279: 1, 0x93B0: 1, 0x93D0: 1, 0x8E8C: 1, 0x8E8D: 1, 0x83F3: 1, 0x83F2: 1, 0x8C4F: 1, 0x8C4E: 1, 0x9274: 0.5, 0x9275: 0.5, 0x83F0: 0.5, 0x83F1: 0.5, 0x8C4C: 0.5, 0x8C4D: 0.5 };
  function store(gl, target, levels, f, w, h, d, faces) {
    var c = of(gl), tex = boundTex(c, target); if (!tex) return;
    var per = PACKED[f] || bytesOf(gl, f), b = 0;
    for (var i = 0; i < levels; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * d * faces * per;
    c.tex.set(tex, { b: b, l: {}, st: 1 }); T.uploads++;
  }
  [window.HTMLCanvasElement, window.OffscreenCanvas].forEach(function (C) {
    if (C) after(C.prototype, 'getContext', function (r, a) { if (r && /webgl/.test(String(a[0])) && !r.__ecyr) track(r); });
  });

  /* ------------------------------------------------ WebGPU */
  if (window.GPUDevice) {
    var devs = new WeakMap();
    var dev = function (d) { var c = devs.get(d); if (!c) { c = { ref: new WeakRef(d), kind: 'webgpu', lost: false, tex: new Map(), buf: new Map(), rb: new Map(), prog: new Set() }; devs.set(d, c); ctxs.push(c); d.lost.then(function () { c.lost = true; c.tex.clear(); c.buf.clear(); c.prog.clear(); }); } return c; };
    var GPUB = function (f) { return /32float$|32uint$|32sint$/.test(f) ? (/^rgba/.test(f) ? 16 : /^rg/.test(f) ? 8 : 4) : /^rgba16|^depth32float-/.test(f) ? 8 : /^bc[1-4]|etc2-rgb8unorm|^eac-r11/.test(f) ? 0.5 : /^bc|^etc2|^astc|^eac/.test(f) ? 1 : /^r8/.test(f) ? 1 : /^rg8|^r16|^depth16/.test(f) ? 2 : 4; };
    after(GPUDevice.prototype, 'createTexture', function (r, a) {
      var o = a[0], s = o.size, w = s.width || s[0], h = s.height || s[1] || 1, d = s.depthOrArrayLayers || s[2] || 1, b = 0;
      for (var i = 0; i < (o.mipLevelCount || 1); i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * d * GPUB(o.format) * (o.sampleCount || 1);
      var c = dev(this); c.tex.set(id(r), { b: b }); r.__ecyr = c; T.uploads++;
    });
    after(GPUDevice.prototype, 'createBuffer', function (r, a) { var c = dev(this); c.buf.set(id(r), a[0].size); r.__ecyr = c; });
    ['createRenderPipeline', 'createRenderPipelineAsync'].forEach(function (n) { hook(GPUDevice.prototype, n, function (a) { dev(this).prog.add(++ids); }); });
    hook(GPUTexture.prototype, 'destroy', function () { if (this.__ecyr) this.__ecyr.tex.delete(id(this)); });
    hook(GPUBuffer.prototype, 'destroy', function () { if (this.__ecyr) this.__ecyr.buf.delete(id(this)); });
    hook(GPUDevice.prototype, 'destroy', function () { var c = dev(this); c.lost = true; c.tex.clear(); c.buf.clear(); c.prog.clear(); });
    [window.GPURenderPassEncoder, window.GPURenderBundleEncoder].forEach(function (C) {
      if (!C) return;
      hook(C.prototype, 'draw', function (a) { count(4, a[0], a[1]); });
      hook(C.prototype, 'drawIndexed', function (a) { count(4, a[0], a[1]); });
      hook(C.prototype, 'setPipeline', function () { T.programs++; });
    });
  }

  /* ------------------------------------------------ frames */
  var cpu = 0, raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (f) { return raf(function (t) { var a = now(); try { f(t); } finally { cpu += now() - a; } }); };
  var log = [], prev = { calls: 0, tris: 0, lines: 0, points: 0, programs: 0 }, lastDraw = 0, seen = false;
  (function tick() {
    var t = now(), calls = T.calls - prev.calls;
    if (calls > 0) {
      log.push({ t: t, dt: lastDraw ? t - lastDraw : 0, calls: calls, tris: T.tris - prev.tris, lines: T.lines - prev.lines, points: T.points - prev.points, programs: T.programs - prev.programs, cpu: cpu });
      lastDraw = t; seen = true;
    }
    cpu = 0;
    prev = { calls: T.calls, tris: T.tris, lines: T.lines, points: T.points, programs: T.programs };
    while (log.length > 1800 || (log.length > 5 && log[0].t < t - 30000)) log.shift();
    raf(tick);
  })();
  var mid = function (a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; };
  function memory() {
    var m = { contexts: 0, textures: 0, texMB: 0, buffers: 0, bufMB: 0, programs: 0 };
    ctxs = ctxs.filter(function (c) { return c.ref.deref(); });
    ctxs.forEach(function (c) {
      var g = c.ref.deref(); if (c.lost || (g && g.isContextLost && g.isContextLost())) return;
      m.contexts++; m.textures += c.tex.size; m.buffers += c.buf.size; m.programs += c.prog.size;
      c.tex.forEach(function (e) { m.texMB += e.b; }); c.rb.forEach(function (b) { m.texMB += b; }); c.buf.forEach(function (b) { m.bufMB += b; });
    });
    m.texMB = +(m.texMB / 1048576).toFixed(1); m.bufMB = +(m.bufMB / 1048576).toFixed(1);
    if (performance.memory) m.heapMB = Math.round(performance.memory.usedJSHeapSize / 1048576);
    return m;
  }
  function read(ms) {
    var since = now() - (ms || 1000), f = log.filter(function (x) { return x.t >= since; }), d = f.map(function (x) { return x.dt; }).filter(function (x) { return x > 0; }), pick = function (k) { return Math.round(mid(f.map(function (x) { return x[k]; }))); };
    var sum = d.reduce(function (a, b) { return a + b; }, 0), slow = d.slice().sort(function (a, b) { return b - a; })[Math.floor(d.length * 0.02)] || 0;
    return Object.assign({ frames: f.length, fps: sum ? Math.round(1000 * d.length / sum) : 0, slowMs: Math.round(slow), cpuMs: +mid(f.map(function (x) { return x.cpu; })).toFixed(1), calls: pick('calls'), tris: pick('tris'), lines: pick('lines'), points: pick('points'), switches: pick('programs') }, memory());
  }

  /* ------------------------------------------------ the panel */
  var KEY = 'ecyr:perf:antes:', place = function () { return location.pathname.replace(/\/index\.html$|\/$/, ''); };
  var box = null, ROWS = [['fps', 'FPS', 1], ['slowMs', 'Cuadro lento (ms)'], ['cpuMs', 'Código por cuadro (ms)'], ['calls', 'Draw calls'], ['tris', 'Triángulos'], ['texMB', 'Texturas (MB)'], ['textures', 'Texturas'], ['bufMB', 'Geometría (MB)'], ['programs', 'Sombreadores'], ['contexts', 'Lienzos 3D vivos'], ['heapMB', 'Memoria JS (MB)']];
  var saved = function () { try { return JSON.parse(localStorage.getItem(KEY + place()) || 'null'); } catch (e) { return null; } };
  var fmt = function (n) { return n == null ? '–' : Number(n).toLocaleString('es-CO'); };
  function mark() { var r = read(3000); try { localStorage.setItem(KEY + place(), JSON.stringify(r)); } catch (e) { /* full */ } draw(); return r; }
  function draw() {
    if (!box) return;
    var r = read(1000), was = saved(), body = '';
    ROWS.forEach(function (x) {
      if (r[x[0]] == null) return;
      var a = was && was[x[0]], v = r[x[0]], good = x[2] ? v >= a : v <= a, ch = was && a ? Math.round((v / a - 1) * 100) : null;
      body += '<tr><td>' + x[1] + '</td>' + (was ? '<td>' + fmt(a) + '</td>' : '') + '<td><b>' + fmt(v) + '</b></td>' + (was ? '<td style="color:' + (ch === 0 || ch == null ? '#aab' : good ? '#7ee29a' : '#ffb27a') + '">' + (ch == null ? '' : (ch > 0 ? '+' : '') + ch + '%') + '</td>' : '') + '</tr>';
    });
    box.querySelector('table').innerHTML = (was ? '<tr style="color:#aab"><td></td><td>antes</td><td>ahora</td><td></td></tr>' : '') + body;
    box.querySelector('[data-k=clear]').style.display = was ? '' : 'none';
  }
  function show(on) {
    if (!on) { if (box) box.remove(); box = null; return; }
    if (box || !document.body) return;
    box = document.createElement('div');
    box.setAttribute('data-ecyr-perf', '');
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;background:rgba(14,18,28,.9);color:#fff;font:12px/1.45 ui-monospace,Consolas,monospace;padding:8px 10px;border-radius:10px;pointer-events:auto;user-select:none;text-align:left';
    box.innerHTML = '<table style="border-spacing:8px 0;margin:0 -8px"></table><div style="margin-top:6px;display:flex;gap:6px"></div>';
    [['mark', 'Guardar como «antes»', mark], ['clear', 'Borrar «antes»', function () { localStorage.removeItem(KEY + place()); draw(); }], ['hide', 'Ocultar', function () { show(false); }]].forEach(function (b) {
      var e = document.createElement('button'); e.textContent = b[1]; e.setAttribute('data-k', b[0]);
      e.style.cssText = 'font:inherit;color:#fff;background:#2c3650;border:0;border-radius:6px;padding:3px 8px;cursor:pointer';
      e.onclick = function (ev) { ev.stopPropagation(); b[2](); }; box.lastChild.appendChild(e);
    });
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown'].forEach(function (n) { box.addEventListener(n, function (e) { e.stopPropagation(); }); });
    document.body.appendChild(box); draw();
  }
  var wanted = !window.__ECYR_PERF_QUIET;
  setInterval(function () { if (wanted && seen && !box) { wanted = false; show(true); } else draw(); }, 500);
  window.ECYRPerf = { read: read, memory: memory, mark: mark, show: show, toggle: function () { wanted = false; show(!box); }, totals: T };
})();
