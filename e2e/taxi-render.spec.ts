import { test, expect, type Page } from '@playwright/test';
import { guard } from './helpers';

/**
 * Taxi Rush renders and drives: a shift starts, the taxi accelerates with turbo, drifts, and no
 * shader or WebGL error shows up (the effects are custom shaders: a typo would only show here).
 * Screenshots are attached to the report so the look can be checked without a GPU at hand.
 */
const GL_ERROR = /Shader Error|WebGLProgram|THREE\.WebGLRenderer.*(Error|error)|CONTEXT_LOST/;

async function shot(page: Page, name: string) {
  await test.info().attach(name, { body: await page.screenshot(), contentType: 'image/png' });
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

async function drive(page: Page, shift: number, quality: string, tag: string) {
  test.skip(test.info().project.name !== 'desktop', 'solo en computador');
  const errors = await guard(page);
  const gl: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && GL_ERROR.test(m.text())) gl.push(m.text().slice(0, 300)); });
  await page.addInitScript(([q]) => {
    localStorage.setItem('da-world:quality', q);
    localStorage.setItem('taxi.career.v1', JSON.stringify({ 1: { stars: 1, money: 1 }, 2: { stars: 1, money: 1 }, 3: { stars: 1, money: 1 }, 4: { stars: 1, money: 1 } }));
    localStorage.setItem('taxi.music', '0');
  }, [quality]);
  await page.goto('/modules/da-world/taxi.html');
  const failed = page.getByText('could not start');
  const go = page.locator('[data-go]');
  await expect(go.or(failed)).toBeVisible({ timeout: 30_000 });
  test.skip(await failed.isVisible(), 'este navegador no tiene WebGL');
  await page.locator(`[data-shift="${shift}"]`).click();
  await page.locator('[data-go]').click({ force: true }); // the button pulses forever, so it never reads as stable
  await page.waitForTimeout(4200); // 3-2-1-GO
  await shot(page, `${tag}-1-start`);
  await page.keyboard.down('w');
  await page.keyboard.down('Shift');
  await page.waitForTimeout(3500);
  await shot(page, `${tag}-2-turbo`);
  await page.keyboard.up('Shift');
  await page.keyboard.down('a');
  await page.keyboard.down(' ');
  await page.waitForTimeout(1200);
  await shot(page, `${tag}-3-drift`);
  await page.keyboard.up(' ');
  await page.keyboard.up('a');
  // frames a second on this machine (software GPU in CI: only reported, not judged)
  const fps = await page.evaluate(() => new Promise<number>((done) => {
    let n = 0; const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else done(n / ((performance.now() - t0) / 1000)); };
    requestAnimationFrame(tick);
  }));
  await test.info().attach(`${tag}-fps`, { body: `${fps.toFixed(1)} fps`, contentType: 'text/plain' });
  await page.keyboard.up('w');
  expect(gl, 'errores de WebGL o de shaders').toEqual([]);
  expect(errors, 'errores de JavaScript').toEqual([]);
}

test.describe('Taxi Rush en pantalla', () => {
  // CI draws with a software GPU: high and medium quality are slow there, so a smaller window and
  // more time. A real phone or computer is many times faster; this test checks errors, not speed.
  test.use({ viewport: { width: 960, height: 540 } });
  test.setTimeout(240_000);
  test('turno de día en calidad alta', async ({ page }) => { await drive(page, 2, 'high', 'day-high'); });
  test('turno de noche en calidad media', async ({ page }) => { await drive(page, 4, 'medium', 'night-medium'); });
  test('calidad baja', async ({ page }) => { await drive(page, 1, 'low', 'low'); });
});
