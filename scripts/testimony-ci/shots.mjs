/* Temporary: pictures of the records room for this branch. */
import fs from 'node:fs'; import { chromium } from '@playwright/test'; import { createServer } from 'vite';
fs.mkdirSync('shots', { recursive: true }); const list = JSON.parse(fs.readFileSync('scripts/testimony-ci/list.json', 'utf8')), log = [];
const server = await createServer({ logLevel: 'error', server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const s of list) {
  const page = await browser.newPage({ viewport: { width: s.w ?? 1366, height: s.h ?? 768 } }); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(`${s.name} ${m.type()}: ${m.text().slice(0, 600)}`); }); page.on('pageerror', (e) => log.push(`${s.name} page: ${e.message}`));
  try {
    await page.goto(`${server.resolvedUrls.local[0]}scripts/conditionals-testimony-lab.html?still&q=${s.q ?? 'medium'}&case=${s.case ?? 'bell'}${s.safe ? `&safe=${JSON.stringify(s.safe)}` : ''}`); await page.waitForFunction('window.ready', null, { timeout: 60000 });
    const st = await page.evaluate(async (s) => { const w = lab.world; await lab.still(); w.set(lab.room(s.case ?? 'bell', s.room), true); w.setFocus(s.focus ?? 'all', true); if (s.act) { w.finish(); w[s.act[0]](...s.act.slice(1)); } w.skip(s.skip ?? 1.5); return lab.still(1 / 30, 2); }, s);
    const png = await page.screenshot({ path: `shots/${s.name}.png`, timeout: 90000 });
    const lum = await page.evaluate(async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); const c = Object.assign(document.createElement('canvas'), { width: i.width >> 1, height: i.height >> 1 }), g = c.getContext('2d'); g.drawImage(i, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, l = []; for (let k = 0; k < d.length; k += 4) l.push(0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]); l.sort((a, b) => a - b); return [10, 50, 90, 99].map((p) => Math.round(l[Math.floor(l.length * p / 100)])); }, png.toString('base64'));
    log.push(`${s.name} calls ${st.calls} tris ${st.triangles} lum ${lum}`);
  } catch (e) { log.push(`${s.name} FAILED ${String(e).slice(0, 500)}`); }
  await page.close();
}
fs.writeFileSync('shots/log.txt', log.join('\n')); console.log(log.join('\n')); await browser.close(); await server.close(); process.exit(0);
