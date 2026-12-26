// La app publicada, sin ganchos de prueba: una pregunta de Find Them! y la entrada de Taxi Rush.
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/out'; fs.mkdirSync(OUT, { recursive: true });
const B = 'https://ecyr-english.vercel.app';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 852, height: 393 }, hasTouch: true, isMobile: true });
await ctx.addInitScript(() => sessionStorage.setItem('ecyr:intro-seen', '1'));
const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(`${B}/games/find-them`, { timeout: 90000 });
await p.getByRole('button', { name: /^Play ·/ }).click();
await p.waitForSelector('canvas', { timeout: 60000 }); await p.waitForTimeout(45000);
await p.screenshot({ path: `${OUT}/find.jpg`, type: 'jpeg' });
for (let i = 0; i < 5; i++) { await p.mouse.move(420, 260); await p.mouse.wheel(0, -500); await p.waitForTimeout(700); }
await p.waitForTimeout(4000); await p.screenshot({ path: `${OUT}/find-cerca.jpg`, type: 'jpeg' });
const t = await ctx.newPage(); t.on('pageerror', (e) => errs.push(String(e))); await p.close();
await t.goto(`${B}/modules/da-world/taxi.html`, { timeout: 90000 }); await t.waitForTimeout(40000);
await t.screenshot({ path: `${OUT}/taxi.jpg`, type: 'jpeg' });
console.log('errores', errs.length, errs.slice(0, 5)); await b.close(); process.exit(0);
