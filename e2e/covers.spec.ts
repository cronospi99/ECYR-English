import { test, expect } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/** Portadas de los juegos de dibujo en la página de juegos y en Favoritos. */
test('portadas de Pass the Doodle y You Draw', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/games');
  for (const name of ['Pass the Doodle', 'You Draw']) {
    const img = page.getByRole('img', { name, exact: true });
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('button', { name: `Add ${name} to favorites` }).click();
    await expect(page.getByTestId('fav-card').getByRole('img', { name, exact: true })).toHaveCount(1);
  }
  await expectNoSideScroll(page);
  await expectHealthy(page, errors);
});
