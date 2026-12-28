import { test, expect, type Page } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/**
 * Música de los juegos de acción y 3D: suena después del primer toque, el botón ♪ la apaga del todo y la página lo
 * recuerda. Se cuentan las notas que el juego manda a la tarjeta de sonido.
 */
async function countNotes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __notes: number }; w.__notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { w.__notes++; return start.apply(this, a); };
  });
}
const notes = (page: Page) => page.evaluate(() => (window as unknown as { __notes: number }).__notes);
const grows = async (page: Page) => { const a = await notes(page); await page.waitForTimeout(1500); return (await notes(page)) - a; };

for (const [name, path, tap] of [['Find Them', '/games/find-them', 'ft-realistic-look'], ['Wear Them', '/games/find-them?mode=wear', 'ft-wear-main'], ['Where Is It', '/games/where-is-it', 'lvl-A2']] as const) {
  test(`${name}: la música suena, se apaga y se recuerda`, async ({ page }, info) => {
    const errors = await guard(page); await countNotes(page);
    await open(page, path);
    await page.getByTestId(tap).click();
    const button = page.getByTestId('ty-tune');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => notes(page), { timeout: 15_000 }).toBeGreaterThan(20);
    await info.attach(`${name}-menu`, { body: await page.screenshot(), contentType: 'image/png' });
    await expectNoSideScroll(page);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(300);
    expect(await grows(page), 'apagada no manda notas').toBe(0);
    await page.reload(); await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.click();
    await expect.poll(() => grows(page), { timeout: 15_000 }).toBeGreaterThan(5);
    await expectHealthy(page, errors);
  });
}
