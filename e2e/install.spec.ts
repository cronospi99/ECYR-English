import { test, expect } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/** Tarjeta "Instala ECYR" de Inicio (src/features/home/InstallHint.tsx). */
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const card = '[aria-label="Instalar ECYR como app"]';

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'phone', 'solo en celular');
});

test.describe('iPhone', () => {
  test.use({ userAgent: IPHONE_UA });

  test('no aparece en la primera visita', async ({ page }) => {
    const errors = await guard(page);
    await open(page, '/');
    await expect(page.locator(card)).toHaveCount(0);
    await expectHealthy(page, errors);
  });

  test('desde la segunda visita explica los dos toques y se puede ocultar', async ({ page }) => {
    const errors = await guard(page);
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('e2e-seeded')) {
        localStorage.setItem('ecyr:visits', '1');
        sessionStorage.setItem('e2e-seeded', '1');
      }
    });
    await open(page, '/');
    const hint = page.locator(card);
    await expect(hint).toBeVisible();
    await expect(hint).toContainText('Instala ECYR en tu iPhone');
    await expect(hint).toContainText('Compartir');
    await expect(hint).toContainText('Agregar a inicio');
    await expectNoSideScroll(page);
    await hint.getByRole('button', { name: 'Ocultar por ahora' }).click();
    await expect(hint).toHaveCount(0);
    await page.reload();
    await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
    await expect(page.locator(card)).toHaveCount(0);
    await expectHealthy(page, errors);
  });
});

test('Android: botón Instalar con la oferta del navegador', async ({ page }) => {
  const errors = await guard(page);
  await page.addInitScript(() => localStorage.setItem('ecyr:visits', '5'));
  await open(page, '/');
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & Record<string, unknown>;
    e.prompt = async () => {};
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  const hint = page.locator(card);
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Instala ECYR en tu celular');
  await hint.getByRole('button', { name: 'Instalar' }).click();
  await expect(hint).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('ecyr:pwa-installed'))).toBe('1');
  await expectHealthy(page, errors);
});

test('el manifiesto y la pantalla de arranque del iPhone existen', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.short_name).toBe('ECYR');
  expect(m.background_color).toBe('#0b1026');
  const splash = await request.get('/icon-splash/1179x2556.png');
  expect(splash.ok()).toBe(true);
  expect(splash.headers()['content-type']).toContain('image/png');
});
