// Temporary: plays the river up to the crossing, looks at the names and checks that they fit. river.mjs <size> <level> [en|es] [2d|grey|real] [quality]
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
const [size, level, lang = 'en', view = 'real', quality = 'low'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const tag = `${size}-${level}-${lang}-${view}`, out = 'shots'; fs.mkdirSync(out, { recursive: true });
const server = await createServer({ logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null }, optimizeDeps: { entries: ['scripts/nombres-ci/river.html'] } });
await server.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: w < 900, isMobile: w < 900 });
let bad = 0; const fail = (m) => { bad++; console.log(`::error title=${tag}::${m}`); };
const errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
await page.addInitScript(([q, l]) => { localStorage.setItem('conditionals:settings', JSON.stringify({ quality: q, lessMotion: true, musicOn: false, sfxOn: false })); localStorage.setItem('conditionals:tutorial', 'true'); localStorage.setItem('games:lang', l); window.__lang = l; }, [quality, lang]);
await page.goto(`${server.resolvedUrls.local[0]}scripts/nombres-ci/river.html${view === '2d' ? '?view=2d' : view === 'grey' ? '?scene=grey' : ''}`);
if (lang === 'es') await page.evaluate(async () => (await import('/src/lib/gameLang.ts')).setGameLang('es'));
const tap = (sel) => page.locator(sel).first().evaluate((e) => e.click());
const has = (sel) => page.locator(sel).count();
const shot = (n) => page.screenshot({ path: `${out}/${tag}-${n}.jpg`, type: 'jpeg', quality: 82, timeout: 120000 });
await page.waitForSelector('[data-testid="play"]', { timeout: 60000 }); await tap('[data-testid="play"]');
for (let i = 0; i < 40 && !(await has(`[data-level="${level}"]`)); i++) await page.waitForTimeout(500);
await tap(`[data-level="${level}"]`); await page.waitForTimeout(800);
if (await has('[data-case="0"]')) await tap('[data-case="0"]');
await page.waitForSelector('[data-action]', { timeout: 60000 });
if (view !== 'real') await page.waitForTimeout(800); else { await page.waitForFunction(() => !document.querySelector('.cnd-loading'), null, { timeout: 150000 }).catch(() => fail('the scene did not load')); await page.waitForTimeout(2500); }
await shot('0-plan');
const PLAN = ['place-crank', 'close-gate', 'untie-rope', 'recover-rope', 'tie-guide', 'collect-planks', 'reinforce', 'board'];
for (let i = 0; i < 160 && !(await has('.cnd-cross .cnd-crew')); i++) {
  if (await has('[data-kind="yes"]')) await tap('[data-kind="yes"]');
  else if (await has('[data-testid="experiment"]')) await tap('[data-testid="experiment"]');
  else if (await has('[data-testid="continue"]')) await tap('[data-testid="continue"]');
  else { let done = false; for (const a of PLAN) if (await has(`[data-action="${a}"]`)) { await tap(`[data-action="${a}"]`); done = true; break; } if (!done && await has('[data-action]')) await tap('[data-action]'); }
  await page.waitForTimeout(120);
}
if (view === 'real') await page.waitForFunction(() => !document.querySelector('.cnd-loading'), null, { timeout: 150000 }).catch(() => fail('the scene did not load'));
const settle = async () => {
  if (view !== 'real') return page.waitForTimeout(1500);
  await page.waitForFunction(() => [...document.querySelectorAll('.cnd-who > span')].filter((e) => e.style.visibility === 'visible').length > 0, null, { timeout: 120000 }).catch(() => fail('no labels'));
  await page.waitForTimeout(2500);
};
const look = async (n) => {
  const r = await page.evaluate(() => {
    const box = (e) => { const b = e.getBoundingClientRect(); return { t: e.textContent, l: b.left, r: b.right, a: b.top, b: b.bottom }; };
    const who = [...document.querySelectorAll('.cnd-who > span')].filter((e) => e.style.visibility === 'visible').map((e) => box(e.querySelector('b')));
    const texts = [...document.querySelectorAll('.cnd-token strong, .cnd-token small, .cnd-seat > span, .cnd-legend span')].filter((e) => e.offsetWidth);
    const scroll = document.querySelector('.cnd-scroll');
    return { who, hud: [...document.querySelectorAll('.cnd-gauge, .cnd-tubes, .cnd-tool')].map(box), cut: texts.filter((e) => { const p = (e.closest('.cnd-token, .cnd-seat, .cnd-legend') ?? e).getBoundingClientRect(), b = e.getBoundingClientRect(); return b.left < p.left - 1 || b.right > p.right + 1 || b.left < 0 || b.right > innerWidth + 1; }).map((e) => e.textContent), texts: texts.map((e) => e.textContent), scrolls: scroll ? scroll.scrollHeight - scroll.clientHeight : 0, W: innerWidth };
  });
  console.log(`::notice title=${tag} ${n}::${JSON.stringify({ texts: r.texts, who: r.who.map((x) => x.t), scrolls: r.scrolls })}`);
  const over = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.a < b.b - 1 && b.a < a.b - 1;
  r.who.forEach((a, i) => { if (a.l < -1 || a.r > r.W + 1) fail(`${n}: ${a.t} out of the screen`); r.who.slice(i + 1).forEach((b) => { if (over(a, b)) fail(`${n}: ${a.t} over ${b.t}`); }); r.hud.forEach((b) => { if (over(a, b)) console.log(`::warning title=${tag}::${n}: ${a.t} under the HUD`); }); });
  if (r.cut.length) fail(`${n}: cut ${r.cut.join(' | ')}`);
  await shot(n);
};
await settle(); await look('1-choose');
await tap('[data-kind-person="X"]'); await tap('[data-kind-person="Y"]'); await settle(); await look('2-aboard');
await tap('[data-testid="cross"]'); await page.waitForTimeout(300);
if (await has('[data-kind="yes"]')) await tap('[data-kind="yes"]');
await page.waitForSelector('.cnd-cross .cnd-crew', { timeout: 60000 }); await page.waitForTimeout(6000); await settle(); await look('3-far');
await tap('[data-kind-person="Y"]'); await settle(); await look('4-back');
await tap('[data-testid="cross"]'); await page.waitForTimeout(300);
if (await has('[data-kind="yes"]')) await tap('[data-kind="yes"]');
await page.waitForSelector('.cnd-cross .cnd-crew', { timeout: 60000 }); await page.waitForTimeout(6000); await settle(); await look('5-near');
if (errors.length) console.log(`::warning title=${tag} console::${[...new Set(errors)].join(' / ').slice(0, 900)}`);
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
