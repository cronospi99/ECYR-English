import { test } from '@playwright/test';
import { open } from './helpers';

// Solo para la rama de prueba de las habitaciones (no va a main): saca una foto de cada habitación 3D y la imprime
// en el registro para revisarla. Nunca falla.
const ROOMS = ['living-room', 'bedroom', 'kitchen', 'bathroom', 'classroom', 'office'];
for (const room of ROOMS) {
  test(`foto 3D ${room}`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const proj = info.project.name;
    if (proj === 'desktop') await page.setViewportSize({ width: 900, height: 560 });
    try {
      await open(page, `/games/where-is-it?scene=${room}`);
      await page.getByTestId('wii-start').click();
      await page.locator('canvas[data-wii3d]').first().waitFor({ state: 'attached', timeout: 40_000 });
      await page.waitForTimeout(6000);
      const buf = await Promise.race([
        page.getByTestId('wii-slot').screenshot({ type: 'jpeg', quality: 62, scale: 'css', timeout: 60_000 }),
        new Promise<null>((r) => setTimeout(() => r(null), 70_000)),
      ]);
      if (!buf) { console.log(`SHOTERR ${proj} ${room} sin respuesta`); return; }
      const b64 = buf.toString('base64');
      const n = Math.ceil(b64.length / 6000);
      for (let i = 0; i < n; i++) console.log(`SHOT ${proj} ${room} ${i}/${n} ${b64.slice(i * 6000, (i + 1) * 6000)}`);
    } catch (e) {
      console.log(`SHOTERR ${proj} ${room} ${String(e).slice(0, 200)}`);
    }
  });
}
