import { test, expect, type Page } from '@playwright/test';
import { guard, open } from './helpers';

/**
 * Los juegos 3D: el medidor aparece solo si se pide (?medir=1), y al salir de un juego no queda nada en la tarjeta
 * gráfica (los navegadores solo aguantan unos pocos lienzos 3D: antes, tras varias partidas, alguno quedaba en negro).
 */
interface Meter { memory(): { contexts: number; textures: number; buffers: number }; read(ms?: number): { frames: number; calls: number } }
const meter = (page: Page) => page.evaluate(() => (window as unknown as { ECYRPerf: Meter }).ECYRPerf.memory());
const go = (page: Page, path: string) => page.evaluate((p) => { history.pushState({}, '', p); dispatchEvent(new PopStateEvent('popstate', { state: {} })); }, path);

test('los estudiantes no ven el medidor 3D', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, '/run');
  await expect(page.locator('canvas').first()).toBeAttached();
  expect(await page.evaluate(() => 'ECYRPerf' in window)).toBe(false);
});

for (const [game, path] of [['English Run', '/run']] as const) {
  test(`${game}: el medidor cuenta, y al salir tres veces no queda nada`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop'); test.setTimeout(240_000);
    await page.setViewportSize({ width: 640, height: 400 }); // sin tarjeta gráfica cada cuadro lo dibuja el procesador: en grande no deja tiempo ni para cambiar de página
    const errors = await guard(page), canvas = page.locator('canvas[data-engine]');
    await open(page, `${path}?medir=1`);
    await expect(page.locator('[data-ecyr-perf]')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-ecyr-perf]')).toContainText('Draw calls');
    for (let i = 0; i < 3; i++) {
      await expect.poll(async () => (await meter(page)).contexts, { timeout: 30_000 }).toBe(1);
      await go(page, '/games');
      await expect(canvas).toHaveCount(0, { timeout: 60_000 });
      await expect.poll(() => meter(page), { timeout: 45_000 }).toMatchObject({ contexts: 0, textures: 0, buffers: 0 });
      await go(page, path);
    }
    expect(errors).toEqual([]);
  });
}

test('el medidor también llega a los juegos que van en un marco', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await open(page, '/games?medir=1');
  await page.goto('/modules/jeopardy/star-medic-jeopardy.html');
  expect(await page.evaluate(() => typeof (window as unknown as { ECYRPerf?: Meter }).ECYRPerf?.memory)).toBe('function');
});
