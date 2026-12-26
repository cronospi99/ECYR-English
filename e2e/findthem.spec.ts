import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/** Escena de Find Them! que la página expone para pruebas (src/features/findthem/realistic/Play.tsx). */
const W = 'window.__ecyrRocketbox';

/**
 * Find Them!: el inicio ofrece los tres juegos, la multitud 3D de un lugar arranca y al tocar a la persona de la
 * pista responde "Yes!" y pasa a la siguiente pregunta. Guarda capturas en el informe.
 */
async function playRound(page: Page, info: TestInfo, mode: 'do' | 'look', place: string, people: number) {
  const errors = await guard(page);
  await open(page, '/games/find-them');
  for (const id of ['ft-realistic', 'ft-realistic-look', 'ft-wear-main', 'rb-maps', 'rb-start']) await expect(page.getByTestId(id)).toBeVisible();
  await info.attach(`${place}-menu`, { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' });
  await page.getByTestId(mode === 'look' ? 'ft-realistic-look' : 'ft-realistic').click();
  await page.getByTestId(`rb-map-${place}`).click();
  await expect(page.getByTestId(`rb-map-${place}`)).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('rb-start').click();
  await expect(page.getByTestId('rb-prompt')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId('rb-loading')).toHaveCount(0);
  expect(await page.evaluate(`${W}.scene.agents.length`)).toBeGreaterThanOrEqual(people);
  await info.attach(`${place}-round`, { body: await page.screenshot(), contentType: 'image/png' });
  // acercarse a la persona de la pista y tocarla (camina: se prueba unas cuantas veces)
  const first = await page.getByTestId('rb-prompt').getAttribute('data-target');
  // el aviso se anota en cuanto sale: dura 2,4 s y con el dibujo por software se iba antes de mirarlo
  await page.evaluate(() => {
    const w = window as unknown as { __yes?: string };
    new MutationObserver(() => { w.__yes ??= document.querySelector('[data-testid=rb-msg][data-kind=yes]')?.textContent ?? undefined; }).observe(document.body, { childList: true, subtree: true });
  });
  const yes = () => page.evaluate(() => (window as unknown as { __yes?: string }).__yes ?? '');
  for (let i = 0; i < 8 && !(await yes()); i++) {
    await page.evaluate(`${W}.scene.focus(${W}.scene.agents[${Number(first)}])`);
    // con el dibujo por software la cámara tarda en llegar: se espera a que pare y a que la persona quede a la vista
    await page.waitForFunction(`(() => { const s = ${W}.scene, c = s.cam, p = s.screenPoint(${Number(first)}); return Math.hypot(c.x - c.gx, c.z - c.gz, c.d - c.gd) < 0.3 && !!p && s.pick(p.x, p.y)?.hit?.idx === ${Number(first)}; })()`, null, { timeout: 12_000 }).catch(() => undefined);
    const pt = (await page.evaluate(`${W}.scene.screenPoint(${Number(first)})`)) as { x: number; y: number } | null;
    if (pt) await page.mouse.click(pt.x, pt.y);
    await page.waitForTimeout(400);
  }
  await expect.poll(yes).toMatch(/^Yes! That's/);
  await info.attach(`${place}-yes`, { body: await page.screenshot(), contentType: 'image/png' });
  await expect(page.getByTestId('rb-score')).toContainText('1');
  await expect(page.getByTestId('rb-prompt')).not.toHaveAttribute('data-target', first!, { timeout: 20_000 });
  await expectHealthy(page, errors);
  await expectNoSideScroll(page);
}

test('Find Them: una pregunta por lo que hacen, en el parque', async ({ page }, info) => {
  test.setTimeout(240_000);
  await playRound(page, info, 'do', 'park', 30);
});

test('Find Them: una pregunta por cómo son, en la feria @projector', async ({ page }, info) => {
  test.setTimeout(240_000);
  await playRound(page, info, 'look', 'fair', 50);
});

test('Find Them: enlaces viejos abren el inicio', async ({ page }) => {
  const errors = await guard(page);
  for (const path of ['/games/find-them/live', '/games/find-them/gallery', '/teams/find-them/join/ABCD', '/games/find-them?unit=a1-9']) {
    await open(page, path);
    await expect(page.getByTestId('ft-menu')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/games/find-them');
  }
  await expectHealthy(page, errors);
});

test('Where Is It: sin modo por equipos', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/games/where-is-it');
  await expect(page.getByTestId('wii-teams')).toHaveCount(0);
  await open(page, '/games/where-is-it/live');
  await expect(page).toHaveURL(/\/games\/where-is-it$/);
  await expectHealthy(page, errors);
});
