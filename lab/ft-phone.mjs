/** Capturas de Find Them! en iPhone horizontal, modo apariencia: --maps park,fair --seeds 1,2 --close */
import fs from 'node:fs'; import { spawn } from 'node:child_process';
import { launch, arg } from '../scripts/da-world-tools/lab.mjs';
const OUT = '/tmp/out'; fs.mkdirSync(OUT, { recursive: true });
const v = spawn('node', ['node_modules/vite/bin/vite.js', '--port', '5188', '--strictPort'], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 6000));
const b = await launch(); const [W, H] = String(arg('view', '852x393')).split('x').map(Number);
for (const seed of String(arg('seeds', '1')).split(',')) for (const map of String(arg('maps', 'park')).split(',')) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: +arg("dpr", 2) });
  await ctx.addInitScript((s) => { let q = +s * 7919 + 5; Math.random = () => ((q = (q * 16807) % 2147483647) / 2147483647); localStorage.setItem('ecyr-lang', 'en'); }, seed);
  await ctx.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(240000); p.on('pageerror', (e) => console.log('ERROR', String(e).slice(0, 300)));
  await p.goto(`http://localhost:5188/games/find-them/realistic?mode=${arg('mode', 'look')}&map=${map}`);
  await p.waitForSelector('[data-testid=rb-prompt]'); await p.waitForTimeout(3000);
  console.log(map, seed, await p.textContent('[data-testid=rb-prompt]'), JSON.stringify(await p.evaluate(() => { const A = window.__ecyrRocketbox.scene.agents, n = {}; for (const a of A) n[a.info.id] = (n[a.info.id] ?? 0) + 1; return { gente: A.length, rep: Object.values(n).sort((x, y) => y - x).slice(0, 8), tallas: A.filter((a) => a.c.widthScale !== 1).length }; })));
  await p.screenshot({ path: `${OUT}/${map}-${seed}.jpg`, type: 'jpeg', quality: 88 });
  // vista baja y de cerca, como su captura: seis miradas a la altura de la gente
  const n = +arg('views', 6);
  for (let i = 0; i < n; i++) {
    await p.evaluate(([i, n]) => { const s = window.__ecyrRocketbox.scene, c = s.cam, still = s.agents.filter((a) => !a.info.role), a = still[Math.floor((i / n) * still.length)]; c.gx = a.x; c.gz = a.z; c.gd = 7; c.gpitch = 0.16; c.gyaw = i * 1.1; for (const k of ['x', 'z', 'd', 'yaw', 'pitch']) c[k] = c['g' + k]; }, [i, n]);
    await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/${map}-${seed}-v${i}.jpg`, type: 'jpeg', quality: 86 });
  }
  await ctx.close();
}
await b.close(); v.kill(); process.exit(0);
