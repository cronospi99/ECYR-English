// node lab/lab.mjs <game> <dist> <out>   measures one game on one build
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const [game, dist, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const PORT = 4300, URL = `http://localhost:${PORT}`;
const srv = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(PORT), '--strictPort'], { stdio: 'inherit', detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* */ } await new Promise((r) => setTimeout(r, 500)); }
const PERF = 'window.__ECYR_PERF_QUIET=true;\n' + readFileSync(new globalThis.URL('./perf.js', import.meta.url), 'utf8');
const browser = await chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rows = [], errs = [];
const T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);
async function fresh(size = { width: 960, height: 540 }) {
  const ctx = await browser.newContext({ viewport: size, serviceWorkers: 'block' });
  await ctx.addInitScript(PERF);
  await ctx.addInitScript(() => { try { localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); localStorage.setItem('ecyr:gfxnotice', '1'); } catch { /* */ } });
  const page = await ctx.newPage();
  await page.route(/supabase\.co|workers\.dev|googleapis\.com|gstatic\.com|elevenlabs|openai/i, (r) => r.abort());
  page.on('pageerror', (e) => { if (!/fetch|network|abort|WebSocket/i.test(e.message)) errs.push(e.message.slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error' && /THREE|WebGL|Shader|GL_/i.test(m.text())) errs.push(m.text().slice(0, 300)); });
  return page;
}
const save = () => writeFileSync(`${out}/${game}.json`, JSON.stringify({ game, rows, errs: [...new Set(errs)] }, null, 1));
/** waits for `n` drawn frames from now and reads the meter in the frame that draws */
async function mark(target, name, page, n = 5, max = 60000) {
  const t = await target.evaluate(async ([n, max]) => {
    const P = window.ECYRPerf, t0 = performance.now();
    while (performance.now() - t0 < max) { await new Promise((r) => setTimeout(r, 150)); if (P.read(performance.now() - t0 - 1).frames > n) break; }
    return P.read(performance.now() - t0);
  }, [n, max]).catch((e) => ({ error: String(e).slice(0, 200) }));
  rows.push({ name, ...t }); log(name, JSON.stringify(t)); save();
  await shot(page, name);
}
/** the picture, small, in the log itself (the only way out of the lab from here) */
async function shot(page, name) {
  if (process.env.LAB_SHOTS === '0') return;
  const b = await page.screenshot({ type: 'jpeg', quality: 80, timeout: 60000 }).catch((e) => { log('shot', String(e).slice(0, 100)); return null; });
  if (!b) return;
  const s = b.toString('base64'), n = 30000; for (let i = 0; i < s.length; i += n) console.log(`IMG ${name} ${i / n} ${s.slice(i, i + n)}`); console.log(`IMGEND ${name}`);
}
const go = (page, path) => page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, path);
/** enter and leave the game several times inside the app: what stays alive? */
async function leak(page, path, ready, times = 5) {
  await page.goto(URL + '/games'); await page.waitForTimeout(2500);
  const mem = async (name) => { const m = await page.evaluate(async () => { delete window.__racers; delete window.__run; delete window.__game; for (let i = 0; i < 4; i++) { gc(); await new Promise((r) => setTimeout(r, 250)); } return ECYRPerf.memory(); }); rows.push({ name, ...m }); log(name, JSON.stringify(m)); save(); };
  await mem('salida-0');
  for (let i = 1; i <= times; i++) {
    await go(page, path);
    const ok = await ready(page).then(() => true, (e) => { log('ready', String(e).slice(0, 160)); return false; });
    await page.waitForTimeout(800);
    if (i === 1) { const m = await page.evaluate(() => ECYRPerf.memory()); rows.push({ name: 'dentro', ...m }); log('dentro', JSON.stringify(m)); }
    await go(page, '/games'); await page.waitForTimeout(1500);
    // (no forced gc on the way: what a person's browser would hold)
    const raw = await page.evaluate(() => ECYRPerf.memory()); rows.push({ name: `salida-${i}-sin-gc`, ok, ...raw }); log(`salida-${i}-sin-gc`, ok, JSON.stringify(raw));
  }
  await mem(`salida-${times}`);
}
const until = (page, f, arg, t = 150000) => page.waitForFunction(f, arg, { timeout: t, polling: 300 });
const drew = (page, n = 4, t = 150000) => page.evaluate(async ([n, t]) => { const t0 = performance.now(); while (performance.now() - t0 < t) { await new Promise((r) => setTimeout(r, 200)); if (ECYRPerf.read(performance.now() - t0).frames >= n) return true; } throw new Error('no frames'); }, [n, t]);

const G = {
  async racers(tier = 'high', tracks = ['campus', 'beach', 'roofs', 'neon', 'london', 'newyork', 'tokyo', 'rio', 'splash', 'canyon', 'snow']) {
    const page = await fresh();
    await page.addInitScript(() => localStorage.setItem('racers:settings', JSON.stringify({ mode: 'race', track: 'campus', level: 'A2', difficulty: 'normal', cup: 'classic', laps: 2, bots: 7 })));
    await page.goto(`${URL}/racers?rdebug=1&racersq=${tier}`);
    await until(page, () => window.__racers && window.__racers.state === 'menu' && window.__racers.rivalsReady);
    await mark(page, `${tier}-menu`, page, 3);
    for (const t of tracks) {
      await page.evaluate((id) => {
        const g = window.__racers; g.toMenu?.(); g.state = 'menu'; g.configure({ mode: 'race', track: id });
        g.rng = 1; g.start(); g.look.govern = () => {};
      }, t).catch((e) => log(t, String(e).slice(0, 200)));
      await until(page, () => window.__racers.state === 'countdown' || window.__racers.state === 'race');
      for (const f of [0, 0.3, 0.65]) {
        await page.evaluate((f) => {
          const g = window.__racers, L = g.track.length; g.state = 'race'; g.autoDrive = true;
          g.racers.forEach((r, i) => { r.kart.place(L * f + 14 - i * 5 + (i ? 12 : 0), ((i % 3) - 1) * 2.4); r.prevS = r.kart.s; });
          g.snapCam = true; g.updateCamera(0.016); g.updateCamera(0.5);
          const step = g.step.bind(g); g.__step ??= step; g.step = () => {}; // everybody stays put for the picture
        }, f);
        await mark(page, `${tier}-${t}-${f}`, page, 3);
      }
      await page.evaluate(() => { const g = window.__racers; g.step = g.__step; });
    }
  },
  /** the same frozen moment drawn as the game does and with nothing left out: not one pixel may differ */
  async racerspix() {
    const page = await fresh({ width: 800, height: 450 });
    await page.addInitScript(() => localStorage.setItem('racers:settings', JSON.stringify({ mode: 'race', track: 'campus', level: 'A2', difficulty: 'normal', cup: 'classic', laps: 2, bots: 3 })));
    await page.goto(`${URL}/racers?rdebug=1&racersq=light`);
    await until(page, () => window.__racers && window.__racers.state === 'menu' && window.__racers.rivalsReady);
    for (const t of (process.env.LAB_TRACKS ?? 'campus,beach,roofs,neon,london,newyork,tokyo,rio,splash,canyon,snow').split(',')) {
      const r = await page.evaluate(async (id) => {
        const g = window.__racers; g.look.govern = () => {}; g.toMenu?.(); g.state = 'menu'; g.configure({ mode: 'race', track: id }); g.start(); g.state = 'race'; g.step = () => {};
        await new Promise((r) => setTimeout(r, 1500)); const raf = g.raf; g.frame = () => {}; // (time stops)
        const cv = g.renderer.domElement, c2 = document.createElement('canvas'); c2.width = 400; c2.height = 225; const x = c2.getContext('2d', { willReadFrequently: true });
        const ms = []; g.scene.traverse((o) => { if (o.isMesh) ms.push(o); });
        const pic = () => { g.renderer.shadowMap.needsUpdate = true; g.renderer.render(g.scene, g.camera); g.look.shade?.(false); x.drawImage(cv, 0, 0, 400, 225); return x.getImageData(0, 0, 400, 225).data.slice(); };
        const near = () => ms.forEach((m) => { const d = m.userData.detail; if (d) m.geometry = d[0].shape; });
        const cmp = (a, b) => { let n = 0, mx = 0, sum = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) n++; if (d > mx) mx = d; sum += d; } return [n, mx, +(sum / (a.length / 4)).toFixed(3)]; };
        const out = [], L = g.track.length;
        for (const f of [0.02, 0.2, 0.37, 0.55, 0.72, 0.9]) for (const turn of [0, 1]) {
          const k = g.me.kart; k.place(L * f, 0); k.orient = null; g.snapCam = true; g.lookBack = !!turn; g.updateCamera(0.016); g.updateCamera(0.3); g.sky.position.copy(g.camera.position); g.camera.updateMatrixWorld(); g.look.follow(k.pos, null);
          near(); const a = pic(), culled = g.renderer.info.render.triangles;
          const was = ms.map((m) => m.frustumCulled); ms.forEach((m) => { m.frustumCulled = false; }); const b = pic(), all = g.renderer.info.render.triangles; ms.forEach((m, i) => { m.frustumCulled = was[i]; });
          g.scenery.view?.(g.camera.position); const c = pic(), lod = g.renderer.info.render.triangles;
          out.push({ f, turn, vanish: cmp(a, b), lod: cmp(b, c), tris: [all, culled, lod] });
        }
        delete g.frame; delete g.step; g.lookBack = false; return out;
      }, t).catch((e) => ({ error: String(e).slice(0, 400) }));
      if (r.error) log(t, r.error); else for (const q of r) log('PIX', t, JSON.stringify(q));
    }
  },
  async racerslight() { await G.racers('light', ['campus', 'london', 'newyork', 'canyon', 'snow', 'neon']); },
  async racersa() { await G.racers('high', ['campus', 'beach', 'roofs']); },
  async racersb() { await G.racers('high', ['neon', 'london', 'newyork']); },
  async racersc() { await G.racers('high', ['tokyo', 'rio', 'splash']); },
  async racersd() { await G.racers('high', ['canyon', 'snow']); },
  async racersleak() { const p = await fresh(); await leak(p, '/racers?rdebug=1&racersq=light', async (p) => { await until(p, () => window.__racers && window.__racers.state === 'menu' && window.__racers.rivalsReady && window.__racers.renderer.domElement.isConnected); await drew(p, 2); }); },
  async racerstracks() { // from track to track, back to the first: memory must come back
    const page = await fresh(); await page.goto(`${URL}/racers?rdebug=1&racersq=mid`);
    await page.evaluate(() => 0);
    await until(page, () => window.__racers && window.__racers.state === 'menu');
    for (let k = 0; k < 3; k++) for (const t of ['campus', 'london', 'snow', 'neon']) {
      await page.evaluate((id) => { const g = window.__racers; g.look.govern = () => {}; g.configure({ mode: 'time', track: id }); }, t);
      await mark(page, `vuelta${k}-${t}`, page, 2);
    }
  },
  async run() {
    const page = await fresh(); await page.goto(`${URL}/run`);
    await until(page, () => window.__run && window.__run.state === 'menu');
    for (const [k, id] of [[0, 'city'], [0, 'beach'], [0, 'roofs'], [0, 'neon'], [1, 'city'], [1, 'neon'], [2, 'city'], [2, 'neon']]) {
      await page.evaluate((id) => { const g = window.__run; g.adapt = () => {}; g.setTheme(id); }, id);
      await mark(page, `menu-${k}-${id}`, page, 2);
      if (k) continue;
      for (const z of [40, 420, 1500]) {
        await page.evaluate((z) => { const g = window.__run; g.state = 'run'; g.invUntil = 1e9; if (z > g.pz) { const d = z - g.pz; for (let i = 0; i < d / 4; i++) { g.speed = 80; g.advance(0.05); } } g.speed = 0; g.speedAt = () => 0; }, z).catch((e) => log(String(e).slice(0, 200)));
        await mark(page, `${id}-${z}`, page, 3);
      }
      await page.evaluate(() => { const g = window.__run; delete g.speedAt; g.state = 'over'; g.toMenu(); });
    }
    const p2 = await fresh(); await leak(p2, '/run', async (p) => { await until(p, () => window.__run && window.__run.state === 'menu' && window.__run.renderer.domElement.isConnected); await drew(p, 2); });
  },
  async truths() {
    const page = await fresh({ width: 1280, height: 720 }); await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 16 })); await page.setViewportSize({ width: 1920, height: 1080 }); await page.goto(`${URL}/truths?sphere=fixed`); await until(page, () => !!document.querySelector('canvas') && !document.querySelector('#boot, .boot, [data-boot]'), null, 90000).catch(() => {}); await page.waitForTimeout(25000); await mark(page, 'portada', page, 4);
    for (const [n, m, w] of [['formando', 'form', 6000], ['gira', 'spin', 4800], ['estalla', 'halo', 500], ['piezas', '', 4000]]) { await page.evaluate((m) => { const s = window.__sph; if (m === 'form') { s.clear(); s.setExpected(8); s.mode('form'); ['#ff4d8d', '#4cc9ff', '#3ddc97', '#ffb020'].forEach((c, i) => setTimeout(() => s.addPiece(c), i * 1500)); } else if (m) s.mode(m, 6000); }, m); await page.waitForTimeout(w); await shot(page, n); log(n); }
    log('botones', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('button,a')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40)).filter(Boolean).slice(0, 40))));
  },
  async hop() {
    const page = await fresh({ width: 1280, height: 720 }); await page.goto(`${URL}/border-hop`);
    await page.getByTestId('bh-start').click({ timeout: 60000 }); await page.waitForTimeout(6000); await mark(page, 'planeta', page, 3);
    await page.getByTestId('bh-input').fill('France'); await page.getByTestId('bh-add').click(); await mark(page, 'con-pais', page, 3);
  },
  async mine() {
    const page = await fresh(); await page.setViewportSize({ width: 1600, height: 900 }); await page.addInitScript(() => localStorage.setItem('ld:gfx-mode', 'full'));
    await page.goto(`${URL}/defenders`); await until(page, () => !!window.__game && !!document.querySelector('#screen-menu.visible'), null, 240000);
    const near = async (n) => { const b = await page.screenshot({ type: 'jpeg', quality: 88, timeout: 120000, clip: { x: 250, y: 250, width: 1100, height: 520 } }); const t = b.toString('base64'); for (let i = 0; i < t.length; i += 30000) console.log(`IMG ${n} ${i / 30000} ${t.slice(i, i + 30000)}`); console.log(`IMGEND ${n}`); };
    await page.addStyleTag({ content: '.screen,#screen-menu,#hud,.modal-backdrop,#ld-fade{display:none!important}' });
    await page.evaluate(() => { const g = window.__game; g._govern = () => {}; g.startStage({ level: 'A1', levelIdx: 0, unit: 1, stageIdx: 0, mode: 'classic', difficulty: 'easy' }); g.waveTimer = 9999; });
    await page.waitForTimeout(4000);
    await page.evaluate(() => { const g = window.__game; g.waveTimer = 9999; [0.02, 2, 4, 6, 7.6, 20].forEach((t, i) => { g._placePlant('potato', 2, i); g.grid[2][i].armed = t; g.grid[2][i].def = { ...g.grid[2][i].def, armTime: t >= 8 ? 8 : 1e6, }; g.grid[2][i].armed = t >= 8 ? 20 : t / 8 * 1e6; }); g._placePlant('triplepea', 1, 3); g._placePlant('wintermelon', 3, 3); });
    await page.waitForTimeout(6000);
    await near(`minas`);
    for (const id of ['potato', 'wintermelon', 'coil']) { await page.evaluate((id) => { const g = window.__game, m = g._onMove; g._setGhost(id, { r: id === 'potato' ? 3 : 1, c: 1 }); }, id); await page.waitForTimeout(1500); await near(`previa-${id}`); }
  },
  async defenders() {
    const page = await fresh(); await page.addInitScript(() => localStorage.setItem('ld:gfx-mode', 'full'));
    await page.goto(`${URL}/defenders`);
    await until(page, () => !!window.__game && !!document.querySelector('#screen-menu.visible'), null, 240000);
    await page.evaluate(() => { window.__game._govern = () => {}; });
    await mark(page, 'menu', page, 2);
    await page.evaluate(() => window.__game.startStage({ level: 'A1', levelIdx: 0, unit: 1, stageIdx: 0, mode: 'classic', difficulty: 'easy' }));
    for (const id of ['grave', 'neon', 'toxic', 'ruins2', 'dusk']) {
      await page.evaluate((t) => { const g = window.__game; g.setTheme(t); g.waveTimer = 9999; g.sunAmount = 0; if (!g.plants.length) for (let r = 0; r < 5; r++) for (const [i, p] of ['firepea', 'icepea', 'wintermelon', 'coil', 'triplepea'].entries()) g._placePlant(p, r, i); for (const p of g.plants) p.hp = p.maxHp; for (let i = g.zombies.length; i < 12; i++) g._spawnZombie(['basic', 'cone', 'book', 'bucket', 'football', 'flag', 'prof'][i % 7]); for (const z of g.zombies) z.hp = z.maxHp = 1e6; }, id);
      await mark(page, id, page, 3);
    }
    const p2 = await fresh(); await p2.addInitScript(() => localStorage.setItem('ld:gfx-mode', 'safe'));
    await leak(p2, '/defenders', async (p) => { await until(p, () => !!window.__game && !!document.querySelector('#screen-menu.visible'), null, 240000); await drew(p, 2); }, 4);
  },
  async whereisit() {
    const page = await fresh({ width: 1280, height: 720 });
    for (const s of ['living-room', 'kitchen', 'yard']) {
      await page.goto(`${URL}/games/where-is-it?scene=${s}&wiiq=high`);
      await page.getByTestId('wii-start').click({ timeout: 60000 });
      for (const id of ['wii-enter', 'wii-loading']) await page.getByTestId(id).waitFor({ state: 'detached', timeout: 200000 }).catch(() => {});
      await page.waitForTimeout(1500);
      // it only draws when something moves: turn the view
      await page.evaluate(() => { const c = document.querySelector('[data-testid=wii-stage] canvas'); window.__spin = setInterval(() => { window.__wii3d && 0; }, 100); return !!c; });
      const b = page.viewportSize(); await page.mouse.move(b.width / 2, 60); await page.mouse.down(); for (let i = 0; i < 12; i++) { await page.mouse.move(b.width / 2 + i * 6, 60); await page.waitForTimeout(120); } await page.mouse.up();
      const t = await page.evaluate(() => ({ ...ECYRPerf.read(20000), stats: window.__wii3d?.stats?.() })); rows.push({ name: s, ...t }); log(s, JSON.stringify(t)); save();
      await shot(page, s);
    }
    if (process.env.LAB_PICS !== '0') return;
    await page.goto(`${URL}/games/where-is-it?wiiq=high`); await page.getByTestId('mode-people').click({ timeout: 60000 }); await page.getByTestId('wii-start').click();
    await page.locator('[data-testid="wii-people"][data-ready="1"]').waitFor({ timeout: 200000 }); await page.getByTestId('wii-enter').waitFor({ state: 'detached', timeout: 200000 }).catch(() => {});
    await mark(page, 'personas', page, 3);
    const p2 = await fresh(); await leak(p2, '/games/where-is-it?scene=living-room', async (p) => { await p.getByTestId('wii-start').click({ timeout: 60000 }); for (const id of ['wii-enter', 'wii-loading']) await p.getByTestId(id).waitFor({ state: 'detached', timeout: 200000 }).catch(() => {}); await p.waitForTimeout(800); });
    await p2.waitForTimeout(6000); const m = await p2.evaluate(async () => { for (let i = 0; i < 4; i++) { gc(); await new Promise((r) => setTimeout(r, 250)); } return ECYRPerf.memory(); }); rows.push({ name: 'salida-tarde', ...m }); log('salida-tarde', JSON.stringify(m)); save();
  },
  async whereleak() {
    const p = await fresh(); await p.goto(URL + '/games'); await p.waitForTimeout(2000); const m = async (n) => { const x = await p.evaluate(() => ECYRPerf.memory()); log('salida-' + n, JSON.stringify(x)); };
    for (let i = 1; i <= 3; i++) {
      await go(p, '/games/where-is-it?scene=living-room'); await p.getByTestId('wii-start').click({ timeout: 120000 }).catch((e) => log('start', String(e).slice(0, 80)));
      await until(p, () => ECYRPerf.memory().textures > 4, null, 200000).catch(() => {}); await p.waitForTimeout(4000); await m('dentro-' + i);
      await go(p, '/games'); await p.locator('[data-testid=wii-stage]').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {}); await p.waitForTimeout(9000); await m(i);
    }
  },
  async findthem() {
    const page = await fresh({ width: 1280, height: 720 });
    for (const m of ['park', 'school', 'fair']) {
      if (m !== 'park') continue;
      await page.goto(`${URL}/games/find-them/realistic?webgl=1&lite=0&adaptive=0`);
      await page.getByTestId(`rb-map-${m}`).click({ timeout: 60000 }); await page.getByTestId('rb-start').click();
      await page.getByTestId('rb-prompt').waitFor({ timeout: 300000 });
      await mark(page, `${m}-todo`, page, 3, 90000);
      await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; s.focus(s.agents[3]); }); await page.waitForTimeout(6000);
      await mark(page, `${m}-cerca`, page, 3, 90000);
      await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; s.cam.gpitch = s.cam.pitch = 13 * Math.PI / 180; s.cam.gd = s.cam.d = 16; s.applyCamera(); }); await page.waitForTimeout(5000); await mark(page, `${m}-cielo`, page, 2, 60000);
      const st = await page.evaluate(() => window.__ecyrRocketbox.scene.stats()); log(m, JSON.stringify(st)); rows.push({ name: m + '-stats', ...st }); save();
    }
  },
  async findfps() {
    const page = await fresh({ width: 960, height: 540 }); process.env.LAB_SHOTS = '0';
    for (const m of ['fair', 'park']) {
      await page.goto(`${URL}/games/find-them/realistic?webgl=1&lite=0&adaptive=0`, { timeout: 120000 }); const t0 = Date.now();
      await page.getByTestId(`rb-map-${m}`).click({ timeout: 60000 }); await page.getByTestId('rb-start').click(); await page.getByTestId('rb-prompt').waitFor({ timeout: 300000 }); const load = Date.now() - t0;
      const fps = async () => page.evaluate(async () => { const R = window.__ecyrRocketbox.scene.renderer; let n = 0; const o = R.render.bind(R); R.render = (...a) => { n++; const r = o(...a); const g = R.getContext?.(); g?.finish?.(); return r; }; await new Promise((r) => setTimeout(r, 6000)); n = 0; const t = performance.now(); await new Promise((r) => setTimeout(r, 15000)); const ms = (performance.now() - t) / n; R.render = o; return Math.round(ms); });
      const far = await fps(); await page.evaluate(() => { const s = window.__ecyrRocketbox.scene; s.cam.gpitch = s.cam.pitch = 13 * Math.PI / 180; s.cam.gd = s.cam.d = 16; s.applyCamera(); }); const low = await fps();
      log('AB', m, 'carga', load, 'ms por cuadro: arriba', far, 'calle', low);
    }
  },
  async findthemleak() { const p2 = await fresh(); await leak(p2, '/games/find-them/realistic?webgl=1&lite=1&adaptive=0', async (p) => { await p.getByTestId('rb-map-park').click({ timeout: 60000 }); await p.getByTestId('rb-start').click(); await p.getByTestId('rb-prompt').waitFor({ timeout: 300000 }); await drew(p, 2); }, 4); },
  async wear() {
    const page = await fresh({ width: 1280, height: 720 }); await page.goto(`${URL}/games/find-them`); await page.getByTestId('ft-wear-main').click({ timeout: 60000 });
    await page.waitForTimeout(3000); await page.screenshot({ path: `${out}/${game}-menu.png` });
    await page.getByTestId('wt-main-start').click({ timeout: 20000 }).catch((e) => log(String(e).slice(0, 200)));
    await until(page, () => !!window.__wearStage, null, 200000).catch((e) => log(String(e).slice(0, 200))); await page.waitForTimeout(12000); await mark(page, 'personaje', page, 3);
  },
  async jeopardy() {
    const page = await fresh();
    for (const q of ['high', 'low']) {
      await page.goto(`${URL}/modules/jeopardy/star-medic-jeopardy.html?gfx=${q}`);
      await until(page, () => window.SGTStage && (window.SGTStage.on || window.SGTStage.why)); await mark(page, `${q}-portada`, page, 3);
      await page.locator('.sg-enter').click({ force: true, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(9000); await mark(page, `${q}-tablero`, page, 3);
      await page.evaluate(() => { const c = window.__sgt.state.cards.find((c) => !c.used && !c.isTrap); document.querySelector(`[data-cell="${c.id}"] .sgt-tile`)?.click(); }); await page.waitForTimeout(9000); await mark(page, `${q}-pregunta`, page, 3);
    }
  },
  async sgt() {
    // the same moments, frame by frame, at the size of a projector
    const page = await fresh(); await page.setViewportSize({ width: 1920, height: 1080 });
    const pic = async (n) => { const b = await page.screenshot({ type: 'jpeg', quality: 90, timeout: 120000 }).catch((e) => { log('shot', String(e).slice(0, 80)); return null; }); if (!b) return; const t = b.toString('base64'); for (let i = 0; i < t.length; i += 30000) console.log(`IMG ${n} ${i / 30000} ${t.slice(i, i + 30000)}`); console.log(`IMGEND ${n}`); };
    const st = (s) => page.evaluate((s) => window.SGTStage.step(s), s);
    for (const q of (process.env.SGT_Q || 'high,mid,low').split(',')) {
      await page.goto(`${URL}/modules/jeopardy/star-medic-jeopardy.html?gfx=${q}&clock=manual`);
      await until(page, () => window.SGTStage && (window.SGTStage.on || window.SGTStage.why)); log('on', await page.evaluate(() => JSON.stringify([window.SGTStage.on, window.SGTStage.why])));
      await page.locator('.sg-enter').click({ force: true, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(2500); await st(4); await page.waitForTimeout(1500); await st(0.5); await pic(`${game}-${q}-tablero`);
      log(q, 'tablero', await page.evaluate(() => { const g = window.SGTStage; const t = performance.now(); g.step(0.033); return JSON.stringify([g.info(), performance.now() - t]); }));
      await page.evaluate(() => { const c = window.__sgt.state.cards.find((c) => !c.used && !c.isTrap); document.querySelector(`[data-cell="${c.id}"] .sgt-tile`)?.click(); }); await page.waitForTimeout(1500); await st(3); await page.waitForTimeout(800); await st(0.3);
      await page.addStyleTag({ content: '.sgq-panel,.sgq,[class^=sgq]{visibility:hidden!important}' }); await pic(`${game}-${q}-pregunta`);
      log(q, 'pregunta', await page.evaluate(() => JSON.stringify(window.SGTStage.info())));
      if (q === 'mid') continue;
      await page.evaluate(() => { const S = window.SGTStage; S.cue('trap', {}); }); await page.waitForTimeout(300);
      await page.evaluate(() => { try { window.SGTStage.cue('wheel', { labels: ['+100', '-100', '+200', '-200', '+300', '-300'], index: 1, s: 5 }); } catch (e) { console.log(String(e)); } }); await st(2.5); await pic(`${game}-${q}-rueda`);
      await page.evaluate(() => window.SGTStage.cue('finale', { s1: 900, s2: 600, win: 1 })); await st(4); await pic(`${game}-${q}-final`);
    }
  },
  async taxi() {
    const page = await fresh();
    for (const [shift, q] of [[2, 'high'], [4, 'medium'], [1, 'low']]) {
      await page.addInitScript(([q]) => { localStorage.setItem('da-world:quality', q); localStorage.setItem('taxi.career.v1', JSON.stringify({ 1: { stars: 1, money: 1 }, 2: { stars: 1, money: 1 }, 3: { stars: 1, money: 1 }, 4: { stars: 1, money: 1 } })); localStorage.setItem('taxi.music', '0'); }, [q]);
      await page.goto(`${URL}/modules/da-world/taxi.html?q=${q}`);
      await page.waitForFunction(() => window.__taxi && window.__taxi(), null, { timeout: 200000 });
      await page.waitForTimeout(3000); await mark(page, `${q}-titulo`, page, 3);
      await page.evaluate(() => window.__taxi().openSetup()); await page.waitForTimeout(1500); await mark(page, `${q}-garaje`, page, 3);
      await page.locator(`[data-shift="${shift}"]`).click({ timeout: 30000 }).catch(() => {}); await page.locator('[data-go]').click({ force: true, timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(12000); await mark(page, `${q}-salida`, page, 3);
      await page.keyboard.down('w'); await page.waitForTimeout(12000); await mark(page, `${q}-manejando`, page, 3); await page.keyboard.up('w');
    }
  },
  async citymix() {
    const page = await fresh();
    await page.addInitScript(() => { localStorage.setItem('da-world:quality', 'high'); localStorage.setItem('taxi.career.v1', JSON.stringify({ 1: { stars: 1, money: 1 }, 2: { stars: 1, money: 1 } })); localStorage.setItem('taxi.music', '0'); });
    await page.goto(`${URL}/modules/da-world/taxi.html?q=high`); await page.waitForFunction(() => window.__taxi && window.__taxi(), null, { timeout: 200000 }); await page.waitForTimeout(3000);
    await page.evaluate(() => window.__taxi().openSetup()); await page.waitForTimeout(1500); await page.locator('[data-shift="2"]').click({ timeout: 30000 }).catch(() => {}); await page.locator('[data-go]').click({ force: true, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(12000);
    await page.keyboard.down('w'); await page.waitForTimeout(8000); await page.keyboard.up('w');
    log('mix', await page.evaluate(() => { const t = window.__taxi(), e = t.d?.engine ?? t.deps?.engine ?? t.engine ?? Object.values(t).find((v) => v && v.renderer && v.scene); if (!e) return 'keys ' + Object.keys(t).join(); const r = e.renderer, by = {}; const was = r.renderBufferDirect;
      r.renderBufferDirect = function (c, s, g, m, o, gr) { const k = (c.isOrthographicCamera ? 'sombra ' : 'vista ') + (o.name || o.parent?.name || o.type) + '|' + (m.name || m.type) + (m.side === 2 ? '|2' : ''); const n = (g.index ? Math.min(g.index.count, g.drawRange.count) : g.attributes.position?.count ?? 0) / 3 * (o.isInstancedMesh ? o.count : 1); const x = by[k] ??= [0, 0]; x[0]++; x[1] += Math.round(n); return was.apply(this, arguments); };
      e.render ? e.render(0.016) : e.post.render(); r.renderBufferDirect = was; return JSON.stringify(Object.entries(by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 40)); }));
  },
  async cityleak() {
    const page = await fresh();
    for (const [slug, ready] of [['taxi-rush', '__taxi'], ['da-world', '__world']]) {
      await page.goto(`${URL}/games`); await page.waitForTimeout(2000); await page.evaluate(() => { window.__gl = []; });
      for (let i = 1; i <= 4; i++) {
        await go(page, `/play/${slug}`); let ok = false;
        for (let k = 0; k < 120 && !ok; k++) { await page.waitForTimeout(1000); ok = await page.evaluate((w) => { const f = document.querySelector('iframe'), d = f?.contentDocument, c = d?.querySelector('canvas.webgl'), g = c?.getContext('webgl2'); if (!f?.contentWindow?.[w] || !g) return false; window.__gl.push(new WeakRef(g)); return true; }, ready).catch(() => false); }
        await go(page, '/games'); await page.locator('iframe').waitFor({ state: 'detached', timeout: 60000 }).catch(() => {}); await page.waitForTimeout(3000);
        log('ciudad-' + slug, i, ok, 'vivos', await page.evaluate(() => window.__gl.filter((r) => { const g = r.deref(); return g && !g.isContextLost(); }).length), 'de', await page.evaluate(() => window.__gl.length));
      }
    }
  },
  async daworld() {
    const page = await fresh();
    for (const q of ['high', 'low']) {
      await page.goto(`${URL}/modules/da-world/index.html?q=${q}`);
      await page.waitForFunction(() => window.__world, null, { timeout: 200000 }); await page.waitForTimeout(3000); await mark(page, `${q}-menu`, page, 3);
      await page.locator('[data-mode=vocabulary]').click({ force: true, timeout: 30000 }).catch(() => {}); await page.waitForTimeout(8000); await mark(page, `${q}-ciudad`, page, 3);
      for (const [x, z, f] of [[0, 0, 0], [30, 30, 2], [-40, 20, 4]]) { await page.evaluate(([x, z, f]) => window.__world.goTo?.(x, z, f), [x, z, f]); await page.waitForTimeout(3000); await mark(page, `${q}-${x}.${z}`, page, 3); }
    }
  },
  async olddefenders() { const page = await fresh(); await page.goto(`${URL}/modules/english-defenders/index.html`); await page.waitForTimeout(8000); await mark(page, 'menu', page, 3); },
  async toons() { const page = await fresh(); await page.goto(`${URL}/toons3d`); await drew(page, 3); await mark(page, 'galeria', page, 3); const p2 = await fresh(); await leak(p2, '/toons3d', (p) => drew(p, 2)); },
};
let code = 0;
try { await Promise.race([G[game](), new Promise((_, r) => setTimeout(() => r(new Error('time')), 40 * 60000))]); } catch (e) { log('FAIL', String(e).slice(0, 400)); errs.push('LAB ' + String(e).slice(0, 300)); }
save(); log('errors', errs.length, [...new Set(errs)].slice(0, 5));
await browser.close().catch(() => {}); try { process.kill(-srv.pid); } catch { /* */ }
process.exit(code);
