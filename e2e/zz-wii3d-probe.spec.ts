import { test } from '@playwright/test';
import { open } from './helpers';

// Sonda temporal (rama de prueba, no va a main): ¿responde la habitación 3D de Where Is It en el diseño anterior?
test('Where Is It 3D: sonda de respuesta (diseño anterior)', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '/games/where-is-it?scene=living-room');
  await page.getByTestId('wii-start').click();
  await page.waitForTimeout(3000);
  for (let i = 0; i < 3; i++) {
    const t0 = Date.now();
    const ok = await Promise.race([page.evaluate(() => document.querySelectorAll('canvas').length).then((n) => `canvas=${n}`), new Promise<string>((r) => setTimeout(() => r('SIN RESPUESTA'), 15_000))]);
    console.log(`[wii3d-probe-old] ${test.info().project.name} intento ${i}: ${ok} en ${Date.now() - t0} ms`);
    if (ok === 'SIN RESPUESTA') break;
    await page.waitForTimeout(1000);
  }
});
