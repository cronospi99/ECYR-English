// Temporary. node scripts/lock-ci/film.mjs name case fault|good part parts [lead] [tail]  -> out/name-00000.jpg at 24 fps
import path from 'node:path'; import fs from 'node:fs'; import { createServer } from 'vite'; import { chromium } from 'playwright';
const [name, id, fault, part, parts, lead = '0', tail = '6.2'] = process.argv.slice(2), ROOT = process.cwd(), W = 1280, H = 720;
const server = await createServer({ configFile: false, root: ROOT, logLevel: 'error', cacheDir: `/tmp/v-${name}-${part}`, server: { port: 0, hmr: false }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { entries: ['scripts/conditionals-lock-lab.html'], include: ['three'] } });
await server.listen(); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on('pageerror', (e) => console.log('!!', String(e)));
await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-lock-lab.html?still&q=high&case=${id}&safe=${encodeURIComponent(JSON.stringify({ x: 0, y: 0, width: W, height: H }))}`); await page.waitForFunction(() => window.ready, null, { timeout: 60000 });
const total = await page.evaluate(async ([fault, lead, tail]) => { await lab.world.loading; window.reel = lab.film(fault === 'good' ? null : fault); window.PACE = 0.9; window.lead = lead; return Math.round((lead + reel.length * PACE + tail) * 24) - 0; }, [fault, +lead, +tail]);
const skip = Math.max(0, +lead < 0 ? 0 : 0), a = Math.floor((total * part) / parts), b = Math.floor((total * (+part + 1)) / parts); console.log(name, total, a, b);
for (let f = skip; f < b; f++) {
  const png = await page.evaluate(([f, on]) => { const t = (f / 24 - lead) / PACE; if (t >= 0) lab.world.setMoment(lab.momentAt(reel, t >= reel.length ? reel.length + 1 : t)); if (!on) { lab.world.advance(1 / 24); return null; } lab.world.render(1 / 24); return lab.world.renderer.domElement.toDataURL('image/jpeg', 0.93); }, [f, f >= a]);
  if (png) fs.writeFileSync(`out/${name}-${String(f).padStart(5, '0')}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
