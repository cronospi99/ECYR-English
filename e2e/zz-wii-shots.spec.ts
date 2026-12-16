import { test } from '@playwright/test';
import { open } from './helpers';

// Solo para ramas de prueba (no va a main): foto de cada escena 3D de Where Is It, impresa en el registro. Nunca falla.
const SCENES = ['living-room', 'kitchen', 'bedroom', 'park'];
for (const sc of SCENES) {
  test(`foto 3D ${sc}`, async ({ page }, info) => {
    test.setTimeout(150_000);
    const proj = info.project.name;
    if (proj === 'desktop') await page.setViewportSize({ width: 640, height: 420 });
    const logs: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || /wii3d/.test(m.text())) logs.push(m.text().slice(0, 160)); });
    try {
      await open(page, `/games/where-is-it?scene=${sc}${proj === 'desktop' ? '&wiifx=hq' : ''}`);
      await page.getByTestId('wii-start').click();
      await page.locator('canvas[data-wii3d]').first().waitFor({ state: 'attached', timeout: 40_000 });
      await page.waitForTimeout(7000);
      const buf = await Promise.race([
        page.getByTestId('wii-slot').screenshot({ type: 'jpeg', quality: 80, scale: 'css', timeout: 60_000 }),
        new Promise<null>((r) => setTimeout(() => r(null), 70_000)),
      ]);
      if (!buf) { console.log(`SHOTERR ${proj} ${sc} sin respuesta`); return; }
      const b64 = buf.toString('base64');
      const n = Math.ceil(b64.length / 6000);
      for (let i = 0; i < n; i++) console.log(`SHOT ${proj} ${sc} ${i}/${n} ${b64.slice(i * 6000, (i + 1) * 6000)}`);
      const st = await page.evaluate(() => (window as unknown as { __wiiStats?: unknown }).__wiiStats ?? null);
      console.log(`STATS ${proj} ${sc} ${JSON.stringify(st)} ${logs.filter((l) => !/Service Worker|requestFullscreen/.test(l)).slice(0, 8).join(' | ')}`);
    } catch (e) {
      console.log(`SHOTERR ${proj} ${sc} ${String(e).slice(0, 200)} ${logs.filter((l) => !/Service Worker|requestFullscreen/.test(l)).slice(0, 8).join(' | ')}`);
    }
  });
}
