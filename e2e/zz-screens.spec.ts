import { test } from '@playwright/test';
import { guard, open } from './helpers';

async function dump(page: import('@playwright/test').Page, tag: string) {
  const b64 = (await page.screenshot({ fullPage: true, type: 'jpeg', quality: 55 })).toString('base64');
  const n = Math.ceil(b64.length / 50000);
  for (let i = 0; i < n; i++) console.log(`SHOT|${tag}|${i}|${n}|${b64.slice(i * 50000, (i + 1) * 50000)}`);
}

/** Temporal: capturas para revisar a ojo Linguaskill, GEP, TOEFL e iTEP. */
const SHOTS = [
  '/linguaskill',
  '/linguaskill/notice?set=b1-1',
  '/linguaskill/reading-test',
  '/linguaskill/email?set=ls-we-01',
  '/linguaskill/recommendation?set=ls-sr-01',
  '/gep',
  '/gep/b1',
  '/gep/b1/listening',
  '/gep/b1/exam',
  '/gep/c1/writing-2',
  '/international',
  '/toefl',
  '/itep',
];

for (const path of SHOTS) {
  test(`captura ${path}`, async ({ page }, info) => {
    await guard(page);
    await open(page, path);
    await page.waitForTimeout(1200);
    const tag = `${info.project.name}${path.replace(/[^a-z0-9]+/gi, '_')}`;
    await dump(page, tag);
    const start = page.getByRole('button', { name: /empezar|comenzar|iniciar/i }).first();
    if (await start.isVisible().catch(() => false)) {
      await start.click().catch(() => {});
      await page.waitForTimeout(1500);
      await dump(page, `${tag}__start`);
    }
  });
}
