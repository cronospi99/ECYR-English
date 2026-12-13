import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/**
 * Find Them!: el deslizador de dificultad cambia el tamaño de la multitud, la ronda arranca con la gente
 * en pantalla y la capa de "vida" (pájaros, pelota, hojas) se monta sin errores. Guarda capturas en el informe.
 */
async function playRound(page: Page, info: TestInfo, stars: string, scene: RegExp, tag: string) {
  const errors = await guard(page);
  await open(page, '/games/find-them?seed=4242&level=B1');
  await page.getByTestId('mode-who').click();
  await page.getByTestId('ft-diff-range').fill(stars);
  const size = Number(await page.getByTestId('ft-diff-size').textContent());
  expect(size).toBeGreaterThanOrEqual(20);
  await info.attach(`${tag}-menu`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByRole('button', { name: scene }).click();
  await page.getByTestId('ft-start').click();
  await expect(page.locator('[data-cid]')).toHaveCount(size, { timeout: 120_000 });
  await expect(page.getByTestId('ft-loading')).toHaveCount(0, { timeout: 120_000 });
  await page.waitForTimeout(2500);
  await info.attach(`${tag}-round`, { body: await page.screenshot(), contentType: 'image/png' });
  // un toque en la escena (onda de choque) no rompe nada
  const vp = await page.getByTestId('ft-viewport').boundingBox();
  if (vp) await page.mouse.click(vp.x + vp.width * 0.5, vp.y + vp.height * 0.8);
  await page.waitForTimeout(800);
  await info.attach(`${tag}-tap`, { body: await page.screenshot(), contentType: 'image/png' });
  await expectHealthy(page, errors);
  await expectNoSideScroll(page);
  return size;
}

test('Find Them: deslizador y ronda con vida en el parque', async ({ page }, info) => {
  test.setTimeout(180_000);
  await playRound(page, info, '2', /Park/, 'park');
  const life = await page.getByTestId('ft-life-back').count();
  info.annotations.push({ type: 'life', description: String(life) });
});

test('Find Them: ronda grande en la playa @projector', async ({ page }, info) => {
  test.setTimeout(240_000);
  const n = await playRound(page, info, '4', /Beach/, 'beach-projector');
  expect(n).toBe(84);
});

test('Where Is It: sin modo por equipos', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/games/where-is-it');
  await expect(page.getByTestId('wii-teams')).toHaveCount(0);
  await open(page, '/games/where-is-it/live');
  await expect(page).toHaveURL(/\/games\/where-is-it$/);
  await expectHealthy(page, errors);
});
