import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const PORT = +(process.env.PORT || 4180); const OUT = process.env.OUT || '/tmp/out'; fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.json': 'application/json', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join('public', decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); } }); }).listen(PORT);
const log = []; const say = (...a) => { const l = a.join(' '); console.log(l); log.push(l); };
const only = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function game(name, w, h, q, touch) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!touch });
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) say(name, m.type(), m.text().slice(0, 1500)); }); p.on('pageerror', (e) => say(name, 'PAGEERROR', e.message, (e.stack || '').slice(0, 500)));
  await p.goto(`http://localhost:${PORT}/modules/jeopardy/star-medic-jeopardy.html?${q}`); await p.waitForSelector('.sg-enter');
  if (!/gfx=off/.test(q)) await p.waitForFunction(() => document.body.classList.contains('sgt3d') || window.SGTStage.why, null, { timeout: 120000 }).catch(() => say(name, 'no arena'));
  say(name, 'why:', await p.evaluate(() => String(window.SGTStage.why)));
  const api = {
    p, name,
    shot: async (n) => { const t = Date.now(); await p.screenshot({ path: `${OUT}/${name}-${n}.jpg`, type: 'jpeg', quality: 82, timeout: 60000 }); say(name, n, Date.now() - t + 'ms', JSON.stringify(await p.evaluate(() => window.SGTStage.info && window.SGTStage.info()))); },
    step: (s) => p.evaluate((s) => window.SGTStage.step(s), s),
    comp: (f, a) => p.evaluate(`(${f})(window.__sgt, ${JSON.stringify(a ?? null)})`),
    wait: (ms) => p.waitForTimeout(ms),
    enter: async () => { await p.click('.sg-enter', { force: true }); await p.waitForFunction(() => !document.querySelector('.sg-front')); await p.waitForFunction(() => !document.querySelector('.ecyr-veil')); await p.evaluate(() => clearInterval(window.__sgt._trapIv)); },
    tile: async (trap) => { const id = await p.evaluate((trap) => { const c = window.__sgt.state.cards.find((c) => !c.used && c.isTrap === trap && (trap || c.value >= 300)); return c && c.id; }, trap); await p.click(`[data-cell="${id}"] .sgt-tile`, { force: true }); return id; }
  };
  return api;
}
const run = async (n, f) => { if (only.length && !only.includes(n)) return; const t = Date.now(); try { await f(); } catch (e) { say(n, 'FAILED', e.message.slice(0, 700)); } say(n, 'took', Date.now() - t); };
export { game, run, say, browser };
await (await import('./plan.mjs')).default({ game, run, say });
fs.writeFileSync(`${OUT}/log-${process.env.ONLY || 'all'}.txt`, log.join('\n')); await browser.close(); srv.close();
