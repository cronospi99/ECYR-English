import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
/* La página para oír la música, solo en esta rama. */
test('demo', async ({ page }, info) => {
  const errs: string[] = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.route('**/zz-demo/a/**', async (r) => { const res = await page.request.get(r.request().url().replace('/zz-demo/a/', '/audio/')); await r.fulfill({ response: res }); });
  mkdirSync('playwright-report/demo', { recursive: true }); const shot = (n: string, fullPage = false) => page.screenshot({ path: `playwright-report/demo/${info.project.name}-${n}.png`, fullPage });
  await page.goto('/zz-demo/index.html'); await page.waitForTimeout(800); await shot('top'); await shot('full', true);
  const n = await page.locator('[data-m]').count(); const said: string[] = [];
  for (let i = 0; i < n; i++) { const b = page.locator('[data-m]').nth(i); await b.click(); await expect(page.locator('#st')).not.toHaveText('Cargando…', { timeout: 9000 }); said.push((await page.locator('#st').textContent())!); }
  expect(said.filter((s) => /No cargó/.test(s))).toEqual([]);
  await page.locator('#stop').click(); await page.locator('#spin').click(); await expect(page.locator('#st')).toContainText('Salió', { timeout: 9000 }); await shot('spun');
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); expect(w[0]).toBeLessThanOrEqual(w[1]); expect(errs).toEqual([]);
});
