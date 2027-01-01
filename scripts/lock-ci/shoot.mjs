// Temporary. node scripts/lock-ci/shoot.mjs 'name|query|js to run|w|h' ...   (js has lab; must leave the picture drawn)
import path from 'node:path'; import fs from 'node:fs';
import { createServer } from 'vite'; import { chromium } from 'playwright';
const ROOT = process.cwd();
const server = await createServer({ configFile: false, root: ROOT, logLevel: 'error', server: { port: 0, hmr: false }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { entries: ['scripts/conditionals-lock-lab.html'], include: ['three'] } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const shots = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/lock-ci/shots.json'), 'utf8')).filter((s) => process.argv.slice(2).some((p) => s.name.startsWith(p)));
const seen = new Set();
for (const s of shots) {
  const t0 = Date.now(), page = await browser.newPage({ viewport: { width: s.w ?? 1366, height: s.h ?? 768 } });
  const say = (m) => { const k = s.name + m; if (!seen.has(k)) { seen.add(k); console.log('  !!', s.name, m.slice(0, 1500)); } };
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/i.test(m.text())) say(m.text()); }); page.on('pageerror', (e) => say(String(e.stack)));
  try {
    await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lock-lab.html?still&${s.q}`); await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
    for (const [i, js] of (Array.isArray(s.js) ? s.js : [s.js]).entries()) {
      const r = await page.evaluate(`(async()=>{ ${js} })()`);
      const png = await page.evaluate(() => { const { world } = lab; world.setPaused(false); world.render(1e-5); return world.renderer.domElement.toDataURL('image/jpeg', 0.9); });
      fs.writeFileSync(`out/${s.name}${Array.isArray(s.js) ? `-${i}` : ''}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
      console.log(s.name, i, JSON.stringify(r ?? null), `${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  } catch (e) { say(String(e)); }
  await page.close();
}
await browser.close(); await server.close();
