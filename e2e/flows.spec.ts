import { test, expect } from '@playwright/test';
import { guard, open, expectHealthy } from './helpers';

test('del inicio a una unidad de A1', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/learn');
  await page.locator('a[href="/learn/a1"]').first().click();
  await expect(page).toHaveURL(/\/learn\/a1$/);
  await page.locator('a[href="/learn/a1/1"]').first().click();
  await expect(page).toHaveURL(/\/learn\/a1\/1$/);
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await expectHealthy(page, errors);
});

test('un examen abre y muestra preguntas o su portada', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/exams/a1-cp1');
  await expect(page.locator('h1, h2').first()).toBeVisible();
  const start = page.getByRole('button', { name: /start|begin|empezar|comenzar/i }).first();
  if (await start.isVisible().catch(() => false)) {
    await start.click();
    await page.waitForTimeout(500);
  }
  await expectHealthy(page, errors);
});

test('un juego en iframe carga', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/play/fast-match');
  const frame = page.locator('iframe').first();
  await expect(frame).toBeVisible();
  const body = page.frameLocator('iframe').first().locator('body');
  await expect(body).not.toBeEmpty();
  await expectHealthy(page, errors);
});
