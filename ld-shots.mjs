// Temporal: capturas y medidas de Language Defenders (rama claude/ld-shots). No va a main.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const GROUP = process.env.GROUP || 'themes', OUT = '/tmp/out';
mkdirSync(OUT, { recursive: true });
const log = (...a) => { console.log(...a); };
const srv = spawn('npx', ['vite', '--port', '5199', '--strictPort'], { stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 5000));
const URL = 'http://localhost:5199/defenders';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'] });
const errors = [];
const result = {};
async function boot(vp, theme, extra = {}) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: extra.dpr || 1, isMobile: !!extra.mobile, hasTouch: !!extra.mobile });
  const p = await ctx.newPage(); p.setDefaultTimeout(240000);
  p.on('pageerror', (e) => errors.push(`${theme}: ${e.message}`));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/WebSocket|supabase|GPU stall|ReadPixels|GL Driver/i.test(m.text())) errors.push(`${theme} [${m.type()}]: ${m.text().slice(0, 300)}`); });
  await p.addInitScript(([t, mode]) => { localStorage.setItem('ld:theme', t); localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); if (mode) localStorage.setItem('ld:gfx-mode', mode); let s = 7; Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }, [theme, extra.mode || 'full']);
  await p.goto(URL);
  await p.waitForFunction(() => window.__game && document.querySelector('#screen-menu.visible'), null, { timeout: 240000 });
  await p.waitForTimeout(1500); await p.addStyleTag({ content: '.ld-fade{display:none!important}' });
  // manual clock
  await p.evaluate(() => {
    const g = window.__game;
    g._govern = () => {};
    cancelAnimationFrame(g._raf);
    const draw = g._draw.bind(g);
    window.__step = (n, dt = 1 / 30, render = true) => {
      g._dt = () => dt;
      for (let i = 0; i < n; i++) { const last = i === n - 1; g._draw = render && last ? draw : () => {}; g._animate(); cancelAnimationFrame(g._raf); }
      g._draw = draw;
    };
    window.__drawNow = draw;
    window.requestAnimationFrame = ((raf) => (f) => (f === g._animate ? 0 : raf(f)))(window.requestAnimationFrame.bind(window));
  });
  return { p, ctx };
}
const battle = async (p, stage = 0) => {
  await p.evaluate(async (st) => {
    document.querySelector('#level-buttons .level-C1').click();
    await new Promise((r) => setTimeout(r, 300));
    document.querySelectorAll('.stage-card')[st].click();
    await new Promise((r) => setTimeout(r, 300));
    document.querySelector('#btn-plants-start').click();
    const g = window.__game; g.sunAmount = 900; g.hooks.onSun(900); g.waveTimer = 9999;
    const P = [['sunny', 0, 0], ['dblsunny', 2, 0], ['sunny', 4, 0], ['shooter', 0, 1], ['repeater', 1, 1], ['icepea', 2, 1], ['firepea', 3, 1], ['cactus', 4, 1], ['laserbean', 0, 2], ['electricpea', 1, 2], ['wintermelon', 2, 2], ['corn', 3, 2], ['triplepea', 4, 2], ['nurse', 2, 3], ['coil', 1, 3], ['drum', 3, 3], ['turret', 0, 3], ['wallnut', 1, 5], ['nut', 2, 5], ['garlic', 3, 5], ['spikeweed', 4, 4], ['potato', 0, 5]];
    for (const [t, r, c] of P) g._placePlant(t, r, c);
    const Z = [['basic', 0, 3.2], ['flag', 0, 4.4], ['cone', 1, 2.6], ['book', 2, 2.4], ['bucket', 3, 3.0], ['football', 4, 2.2], ['balloon', 1, 4.2], ['prof', 4, 3.9], ['basic', 2, 4.0]];
    for (const [t, r, x] of Z) { g._spawnZombie(t, r, x); const z = g.zombies[g.zombies.length - 1]; z.hp = z.maxHp = 1e6; }
  }, stage);
};
const shot = async (p, name) => { await p.evaluate(() => window.__drawNow()); await p.waitForTimeout(120); await p.evaluate(() => window.__drawNow()); await p.waitForTimeout(150); for (let k = 0; ; k++) { try { await p.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88, timeout: 40000 }); break; } catch (e) { if (k > 2) throw e; } } log('shot', name); };
const cam = (p, pos, at, fov) => p.evaluate(([a, b, f]) => { const g = window.__game; g._camBase = null; g.camera.position.set(...a); g.camera.fov = f; g.camera.lookAt(...b); g.camera.updateProjectionMatrix(); }, [pos, at, fov]);

try {
  if (GROUP.startsWith('themes')) {
    const list = (process.env.THEMES || 'dusk,grave,neon,toxic,ruins2').split(',');
    for (const t of list) {
      const { p, ctx } = await boot({ width: 1600, height: 900 }, t);
      if (t === list[0] && process.env.MENU) { await p.evaluate(() => window.__step(20)); await shot(p, `${t}-menu`); }
      await battle(p);
      await p.evaluate(() => window.__step(45));
      await shot(p, `${t}-battle`);
      await p.evaluate(() => { document.getElementById('hud').style.opacity = 0; for (const e of document.querySelectorAll('.streak-pop,.card-dock')) e.style.opacity = 0; });
      await shot(p, `${t}-thumb`);
      for (const [n, s] of [['L', -1], ['R', 1]]) { await p.evaluate((k) => { const g = window.__game; g.turn.to = g.turnMax * k; window.__step(90, 1 / 30, false); window.__step(1); }, s); await shot(p, `${t}-turn${n}`); }
      await p.evaluate(() => window.__game._straighten());
      await cam(p, [-4.5, 2.6, 4.2], [-7.2, 1.2, -1], 42); await p.evaluate(() => window.__step(2)); await shot(p, `${t}-z-casa`);
      await cam(p, [3.2, 2.4, 4.4], [6.4, 1.3, 0], 42); await p.evaluate(() => window.__step(2)); await shot(p, `${t}-z-portal`);
      await cam(p, [1, 2.2, 1.5], [0.4, 1.5, -6], 46); await p.evaluate(() => window.__step(2)); await shot(p, `${t}-z-fondo`);
      await ctx.close();
    }
  }
  if (GROUP === 'devices') {
    for (const [n, vp, ex] of [['projector', { width: 1920, height: 1080 }, {}], ['phone-land', { width: 844, height: 390 }, { dpr: 2, mobile: true }], ['phone-port', { width: 390, height: 844 }, { dpr: 2, mobile: true }], ['ipad-safe', { width: 1180, height: 820 }, { mobile: true, mode: 'safe' }]]) {
      if (process.env.THEMES && process.env.THEMES !== n) continue;
      const { p, ctx } = await boot(vp, 'dusk', ex);
      await p.evaluate(() => window.__step(10)); if (!process.env.THEMES) await shot(p, `${n}-menu`);
      await battle(p); await p.evaluate(() => window.__step(40)); await shot(p, `${n}-battle`);
      for (const [m, s] of [['L', -1], ['R', 1]]) { await p.evaluate((k) => { const g = window.__game; g.turn.to = g.turnMax * k; window.__step(90, 1 / 30, false); window.__step(1); }, s); await shot(p, `${n}-turn${m}`); }
      await ctx.close();
    }
  }
  if (GROUP === 'fx') {
    const { p, ctx } = await boot({ width: 1600, height: 900 }, 'dusk');
    await battle(p);
    await p.evaluate(() => { document.getElementById('hud').style.opacity = 0; window.__step(10); });
    await cam(p, [1.6, 3.0, 5.2], [1.6, 0.6, 0], 40);
    const frames = async (name, n, every) => { for (let i = 0; i < n; i++) { await p.evaluate((e) => window.__step(e, 1 / 60), every); await shot(p, `${name}-${i}`); } };
    await p.evaluate(() => { const g = window.__game; for (const z of g.zombies.slice(0, 3)) z.hp = 1; });
    await frames('hits', 4, 8);
    await p.evaluate(() => { const g = window.__game; const V = g.camera.position.constructor; g.fx.explosion(new V(2, 0.5, 0), 1.2, 0xffa040); });
    await frames('boom', 5, 4);
    await p.evaluate(() => { const g = window.__game; g._spawnZombie('basic', 2); });
    await cam(p, [2.4, 2.6, 5], [5.6, 1.2, 0], 42);
    await frames('gate', 9, 7);
    await p.evaluate(() => { const g = window.__game; g._fitCamera(); g._spawnZombie('cone', 1); });
    await frames('gateplay', 5, 10);
    await ctx.close();
  }
  if (GROUP === 'metrics') {
    for (const [n, vp, ex, theme] of [['pc', { width: 1280, height: 720 }, {}, 'dusk'], ['celular', { width: 844, height: 390 }, { dpr: 2, mobile: true, mode: 'full' }, 'dusk']]) {
      const { p, ctx } = await boot(vp, theme, ex);
      await battle(p);
      result[n] = await p.evaluate(async () => {
        const g = window.__game, info = g.renderer.info, out = {};
        window.__step(30);
        info.autoReset = false; info.reset(); window.__drawNow();
        out.calls = info.render.calls; out.triangles = info.render.triangles; out.points = info.render.points;
        // shadow pass share
        g.renderer.shadowMap.autoUpdate = false; info.reset(); window.__drawNow(); out.callsNoShadow = info.render.calls; out.trisNoShadow = info.render.triangles; g.renderer.shadowMap.autoUpdate = true;
        const gl = g.renderer.getContext(), px = new Uint8Array(4);
        const timed = (n) => { const t = []; for (let i = 0; i < n; i++) { const a = performance.now(); window.__drawNow(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } t.sort((x, y) => x - y); return +t[n >> 1].toFixed(1); };
        out.drawMs = timed(7);
        let objs = 0; g.scene.traverse((o) => { if (o.visible) objs++; }); out.objects = objs;
        const mem = () => ({ geo: info.memory.geometries, tex: info.memory.textures, prog: info.programs.length });
        out.mem0 = mem();
        // a real wave fight for 90 simulated seconds: no drawing except once a second (uploads the resources)
        for (const z of g.zombies) z.hp = z.maxHp = 150;
        let mut = 0; const mo = new MutationObserver((l) => { mut += l.length; }); mo.observe(document.getElementById('hud'), { subtree: true, childList: true, attributes: true, characterData: true });
        const steps = [], draw = window.__drawNow; let hitch = 0; const progs = [];
        window.gc?.(); const h0 = performance.memory?.usedJSHeapSize || 0; let grown = 0, last = h0;
        for (let s = 0; s < 45; s++) {
          for (let i = 0; i < 6 - g.zombies.length; i++) { const T = ['basic', 'cone', 'book', 'bucket', 'football', 'flag']; g._spawnZombie(T[(s + i) % 6]); const z = g.zombies[g.zombies.length - 1]; z.hp = z.maxHp = 150; }
          for (const c of g.cards) if (c.cd <= 0) c.cd = 6;
          for (const pl of g.plants) pl.hp = pl.maxHp;
          for (let f = 0; f < 60; f++) { const a = performance.now(); window.__step(1, 1 / 60, false); steps.push(performance.now() - a); const h = performance.memory?.usedJSHeapSize || 0; if (h > last) grown += h - last; last = h; }
          const n0 = info.programs.length; draw(); if (info.programs.length > n0) { hitch++; progs.push(s); }
          await new Promise((r) => setTimeout(r, 0));
        }
        steps.sort((a, b) => a - b);
        out.updMs = { med: +steps[steps.length >> 1].toFixed(3), p95: +steps[Math.floor(steps.length * 0.95)].toFixed(3), p99: +steps[Math.floor(steps.length * 0.99)].toFixed(3), max: +steps[steps.length - 1].toFixed(2) };
        out.hudMutationsPerSec = +(mut / 45).toFixed(1); out.hudMutationsPerFrame = +(mut / 2700).toFixed(2);
        out.allocMBperMin = +(grown / 1048576 / 0.75).toFixed(1);
        out.shaderHitches = hitch; out.hitchAt = progs; out.killed = g.killed; out.state = g.state;
        out.mem1 = mem();
        return out;
      });
      log(n, JSON.stringify(result[n]));
      await ctx.close();
    }
    writeFileSync(`${OUT}/metrics.json`, JSON.stringify(result, null, 1));
  }
  if (GROUP === 'prof') {
    for (const [n, vp, ex] of [['pc', { width: 1280, height: 720 }, {}], ['celular', { width: 844, height: 390 }, { dpr: 2, mobile: true, mode: 'full' }]]) {
      const { p, ctx } = await boot(vp, 'dusk', ex);
      await battle(p);
      result[n] = await p.evaluate(async () => {
        const g = window.__game, out = {}, gl = g.renderer.getContext(), px = new Uint8Array(4);
        window.__step(30);
        const one = () => { const a = performance.now(); g.renderer.shadowMap.needsUpdate = true; if (g.post) g.post.render(); else g.renderer.render(g.scene, g.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
        const timed = () => { one(); return Math.round(Math.min(one(), one())); };
        out.all = timed();
        const S = g.scenery, kids = S ? [...S.group.children] : [];
        const groups = { sky: [g.bgWall], units: [...g.plants, ...g.zombies].map((o) => o.mesh), ground: [g.groundMesh, g.boardMesh].filter(Boolean) };
        kids.forEach((k, i) => { groups['s' + i + ':' + (k.name || k.type) + ':' + (k.material?.type || '') + ':' + (k.geometry?.attributes?.position?.count || '')] = [k]; });
        for (const [k, list] of Object.entries(groups)) { const v = list.map((o) => o.visible); list.forEach((o) => { o.visible = false; }); out['-' + k] = out.all - timed(); list.forEach((o, i) => { o.visible = v[i]; }); }
        if (g.post) { g.post.enabled = false; out['-post'] = out.all - timed(); g.post.enabled = true; }
        g.renderer.shadowMap.enabled = false; g.renderer.shadowMap.autoUpdate = false; const need = g.renderer.shadowMap.needsUpdate; out['-shadow(mapa)'] = out.all - timed(); g.renderer.shadowMap.enabled = true;
        const lights = []; g.scene.traverse((o) => { if (o.isPointLight && o.visible) lights.push(o); }); out.pointLights = lights.length;
        const dl = []; g.scene.traverse((o) => { if (o.isDirectionalLight && o.visible) dl.push(o); }); out.dirLights = dl.length;
        lights.forEach((l) => { l.visible = false; }); out['-pointLights'] = out.all - timed(); lights.forEach((l) => { l.visible = true; }); timed();
        const pr = g.renderer.getPixelRatio(); g.renderer.setPixelRatio(pr * 0.25); g._applySize(true); out.quarterRes = timed(); g.renderer.setPixelRatio(pr); g._applySize(true);
        return out;
      });
      log(n, JSON.stringify(result[n], null, 1));
      writeFileSync(`${OUT}/prof.json`, JSON.stringify(result, null, 1));
      await ctx.close();
    }
  }
  if (GROUP === 'models') {
    const { p, ctx } = await boot({ width: 1600, height: 900 }, 'dusk');
    const info = await p.evaluate(async () => { const g = window.__game; const out = {}; g.scene.traverse((o) => { if (o.isMesh && o.parent && o.geometry?.index) { } }); return out; });
    await battle(p);
    await p.evaluate(() => { document.getElementById('hud').style.opacity = 0; window.__step(20); });
    for (const [i, [a, b]] of [[[-2.6, 2.2, 3.4], [-3.0, 0.5, 0]], [[0.2, 2.2, 3.6], [0.2, 0.5, 0]], [[3.2, 2.2, 3.8], [3.2, 0.6, 0]]].entries()) { await cam(p, a, b, 44); await p.evaluate(() => window.__step(1)); await shot(p, `cast-${i}`); }
    await ctx.close();
  }
} catch (e) { errors.push('HARNESS ' + (e.stack || e)); }
writeFileSync(`${OUT}/errors.txt`, errors.join('\n') || 'sin errores');
log('ERRORES:', errors.slice(0, 20).join('\n'));
await browser.close(); srv.kill(); process.exit(0);
