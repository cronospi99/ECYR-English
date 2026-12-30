// Medidas de Language Defenders en el mismo combate: node lab/lab.mjs <dist> <salida> <etiqueta>
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [dist, out, tag] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const port = 4300 + Math.floor(Math.random() * 500);
const srv = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch { } await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const DEV = { pc: { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 }, cel: { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2.625, hasTouch: true, isMobile: true } };
for (const [dev, opts] of Object.entries(DEV)) {
  if (process.env.SOLO && process.env.SOLO !== dev) continue;
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('  ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) console.log('  consola:', m.text().slice(0, 300)); });
  await page.route(/supabase\.co|workers\.dev|googleapis\.com|gstatic\.com|elevenlabs|openai/i, (r) => r.abort());
  await page.addInitScript(() => { localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); });
  await page.goto(`http://localhost:${port}/defenders`);
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000, polling: 250 });
  await page.evaluate(() => { const g = window.__game; g._realDraw = g._draw.bind(g); g._draw = () => {}; g._realGov = g._govern.bind(g); g._govern = () => {}; });
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible') && !document.querySelector('#ld-fade.on'), null, { timeout: 120000, polling: 250 });
  await page.evaluate(async () => {
    const z = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#level-buttons .level-A1').click(); await z(300);
    document.querySelectorAll('.stage-card')[0].click(); await z(300);
    document.querySelector('#btn-plants-start').click();
  });
  await page.waitForFunction(() => window.__game.state === 'playing', null, { timeout: 60000, polling: 250 });
  for (const theme of dev === 'pc' ? (process.env.TEMAS || 'dusk').split(',') : ['dusk']) {
    const res = await page.evaluate(async ([theme, tag]) => {
      const g = window.__game, gl = g.renderer.getContext(), px = new Uint8Array(4);
      cancelAnimationFrame(g._raf);
      let s = 12345; const rnd = Math.random; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      g.setTheme(theme); g.scenery.t = 40; g.time = 0; g.waveTimer = 9999; g.sunAmount = 0; g.turn.cur = g.turn.to = 0;
      for (const z of g.zombies.slice()) z.hp = 0;
      for (const [i, t] of ['firepea', 'icepea', 'wintermelon', 'coil', 'triplepea'].entries()) for (let r = 0; r < 5; r++) if (!g.plants.some((p) => p.r === r && p.c === i)) g._placePlant(t, r, i);
      const ids = ['basic', 'cone', 'book', 'bucket', 'football', 'flag', 'prof'];
      for (let i = 0; i < 12; i++) g._spawnZombie(ids[i % 7]);
      const dt = g._dt; g._dt = () => 1 / 30;
      for (let i = 0; i < 30 * 7; i++) { for (const z of g.zombies) z.hp = Math.max(z.hp, 60); g.waveTimer = 9999; g._animate(); cancelAnimationFrame(g._raf); }
      g._dt = dt; Math.random = rnd;
      const draw = () => { g._realDraw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      const size = () => `${g.canvas.width}x${g.canvas.height}`;
      const time = (n = 6) => { draw(); const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); draw(); a.push(performance.now() - t); } return Math.round(a.reduce((x, y) => x + y, 0) / n); };
      const rows = [], now = performance.now.bind(performance);
      const shot = () => { performance.now = () => 1234; g._realDraw(); performance.now = now; return g.canvas.toDataURL('image/png'); };
      const shots = {};
      for (let l = 0; l <= (tag === 'antes' ? 6 : 5); l++) { g._quality(l); g._applySize(true); g._draw = () => {}; if (l === 0 || l === 5) rows.push([`nivel ${l}`, size(), time()]); if (l === 0 || l === 5) shots[l] = shot(); }
      g._quality(0);
      rows.push(['nivel 0 otra vez', size(), time()]);
      return { rows, shots, calls: g.renderer.info.render.calls, z: g.zombies.length, css: `${g.canvas.clientWidth}x${g.canvas.clientHeight}`, dpr: devicePixelRatio };
    }, [theme, tag.split('-')[0]]);
    console.log(`\n## ${tag} · ${dev} · ${theme} · css ${res.css} · dpr ${res.dpr} · zombis ${res.z}`);
    for (const r of res.rows) console.log(r.join(' | '));
    for (const [l, d] of Object.entries(res.shots)) fs.writeFileSync(`${out}/${tag}-${dev}-${theme}-n${l}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  await ctx.close();
}
await browser.close(); process.kill(-srv.pid);
