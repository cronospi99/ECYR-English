import { test } from '@playwright/test';
import { guard, open } from './helpers';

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
    await info.attach('pantalla', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
    const start = page.getByRole('button', { name: /empezar|comenzar|iniciar/i }).first();
    if (await start.isVisible().catch(() => false)) {
      await start.click().catch(() => {});
      await page.waitForTimeout(1500);
      await info.attach('despues', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
    }
  });
}
