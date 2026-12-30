// Imágenes de la partida: node lab/fotos.mjs <dist> <salida>
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [dist, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const port = 4300 + Math.floor(Math.random() * 500);
const srv = spawn('npx', ['vite', 'preview', '--outDir', dist, '--port', String(port), '--strictPort'], { stdio: 'ignore', detached: true });
for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch { } await new Promise((r) => setTimeout(r, 500)); }
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const DEV = { pc: { viewport: { width: 1366, height: 768 } }, cel: { viewport: { width: 412, height: 839 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, hor: { viewport: { width: 839, height: 412 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } };
for (const [dev, opts] of Object.entries(DEV)) {
  const page = await (await browser.newContext({ ...opts, serviceWorkers: 'block' })).newPage();
  page.on('pageerror', (e) => console.log('  ERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/net::|Failed to load/.test(m.text())) console.log('  consola:', m.text().slice(0, 300)); });
  await page.route(/supabase\.co|workers\.dev|elevenlabs|openai/i, (r) => r.abort());
  await page.addInitScript(() => { localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); localStorage.setItem('ld:turn-tip', '1'); });
  await page.goto(`http://localhost:${port}/defenders`);
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000, polling: 250 });
  await page.evaluate(() => { const g = window.__game; g._real = g._draw.bind(g); g._draw = () => {}; g._govern = () => {}; });
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible') && !document.querySelector('#ld-fade.on'), null, { timeout: 120000, polling: 250 });
  const shot = async (n) => { await page.evaluate(() => { const g = window.__game; cancelAnimationFrame(g._raf); g._real(); }); await page.screenshot({ path: `${out}/${dev}-${n}.png` }); await page.evaluate(() => { const g = window.__game; g._raf = requestAnimationFrame(g._animate); }); };
  await page.waitForTimeout(4000);
  await page.evaluate(() => { document.getElementById('btn-mini-bowl').click(); [...document.querySelectorAll('#mini-boss-row .diff-btn')][1].click(); });
  await shot('elegir-jefe');
  await page.evaluate(() => document.getElementById('btn-mini-close').click());
  await page.evaluate(async () => {
    const z = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#level-buttons .level-A1').click(); await z(300);
    document.querySelectorAll('.stage-card')[2].click(); await z(300);
    document.querySelector('#btn-plants-start').click();
  });
  await page.waitForFunction(() => window.__game.state === 'playing', null, { timeout: 60000, polling: 250 });
  const run = (s) => page.evaluate((s) => { const g = window.__game, d = g._dt; cancelAnimationFrame(g._raf); g._dt = () => 1 / 30; for (let i = 0; i < s * 30; i++) { g.waveTimer = 9999; g._animate(); cancelAnimationFrame(g._raf); } g._dt = d; }, s);
  await page.evaluate(() => { const g = window.__game; g.sunAmount = 300; g.hooks.onSun(300); for (const [i, t] of ['firepea', 'icepea', 'repeater'].entries()) for (let r = 0; r < 5; r++) g._placePlant(t, r, i); for (const p of g.plants) p.fireTimer = 1e9; g.waveState = 'spawning'; g.waveNum = 2; g.waveTotal = 9; g.waveSpawned = 9; g.spawnTimer = 1e9; });
  await page.evaluate(() => { const g = window.__game; g._spawnZombie('addict', 1, 2.2); g._spawnZombie('boss', 3, 3.6); g._spawnZombie('basic', 0, 1.6); g.zombies[0].nextVideo = 1e9; g.setWaves(6); });
  await run(1.4);
  await shot('partida');
  await page.evaluate(() => document.getElementById('btn-units-hud').click());
  await shot('unidades');
  await page.evaluate(() => { document.querySelector('.mix-lvl.lvl-A2').click(); document.getElementById('btn-mix-play').click(); });
  // el jefe de cerca en cada momento
  if (dev === 'pc') {
    const near = async (n) => {
      await page.evaluate(() => { document.getElementById('hud').style.visibility = 'hidden'; const g = window.__game, z = g.zombies[0], c = g.camera; for (const q of g.suns) q.mesh.visible = false; g._cam = [c.position.clone(), c.quaternion.clone(), c.fov]; g._near = () => { const p = z.mesh.position; c.position.set(p.x - 2.3, 2.05, p.z + 3.1); c.lookAt(p.x, 1.12, p.z); c.fov = 40; c.updateProjectionMatrix(); }; g._near(); });
      await shot(n);
      await page.evaluate(() => { const g = window.__game, c = g.camera; c.position.copy(g._cam[0]); c.quaternion.copy(g._cam[1]); c.fov = g._cam[2]; c.updateProjectionMatrix(); document.getElementById('hud').style.visibility = ''; });
    };
    await page.evaluate(() => { const g = window.__game; g._speech?.(); for (const z of g.zombies.slice(1)) z.mesh.position.x += 40; });
    await run(0.1); await near('jefe-camina');
    await page.evaluate(() => { const z = window.__game.zombies[0]; z.nextVideo = 0; }); await run(1); await near('jefe-video');
    await run(1.5); await page.evaluate(() => { const g = window.__game; g._damageZombie(g.zombies[0], 50); }); await run(1.7); await near('jefe-mira');
    await run(2); await page.evaluate(() => { const g = window.__game, z = g.zombies[0]; z.hp = z.maxHp * 0.3; }); await run(1.2); await near('jefe-sin-bateria');
    await page.evaluate(() => { const g = window.__game, z = g.zombies[0], b = g.zombies[1]; b.mesh.position.x = z.mesh.position.x; b.mesh.position.z = z.mesh.position.z; z.mesh.position.x += 40; g.zombies[0] = b; g.zombies[1] = z; }); await run(0.1); await near('jefe-el-duro');
    for (const id of ['e_dnd', 'e_boss']) { const d = await page.evaluate((i) => [...document.querySelectorAll('img')].map((x) => x.src).find((s, k, a) => s.startsWith('data:') && document.querySelectorAll('#mini-boss-row img')[i]?.src === s), id === 'e_dnd' ? 1 : 0); if (d) fs.writeFileSync(`${out}/retrato-${id}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  }
  await page.evaluate(() => { const g = window.__game; for (const z of g.zombies) { z.hp = 0; z.dying = 0.8; } });
  await run(1);
  await page.evaluate(() => { const g = window.__game; g.state = 'playing'; g._win(); });
  await shot('final');
  await page.context().close();
}
await browser.close(); process.kill(-srv.pid);
