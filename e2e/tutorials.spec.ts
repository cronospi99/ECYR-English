import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy } from './helpers';

/**
 * Tutoriales animados (Two Truths y Too Good to Be True): se abren solo con su botón, la barra adelanta y
 * devuelve, Reiniciar vuelve al principio y todo cabe en el celular y en el proyector. Aquí no hay voz (sin
 * internet ni sesión): el tutorial sigue con los subtítulos y lo avisa.
 */
const shot = async (page: Page, info: TestInfo, tag: string) => {
  const dir = process.env.SHOTS_DIR; // para revisarlas sueltas
  const body = await page.screenshot({ type: 'jpeg', quality: 82, ...(dir ? { path: `${dir}/${info.project.name}-${tag}.jpg` } : {}) });
  await info.attach(tag, { body, contentType: 'image/jpeg' });
};

async function drive(page: Page, info: TestInfo, tag: string) {
  const tu = page.getByTestId('tutorial');
  await expect(tu).toBeVisible();
  await expect(tu).toHaveAttribute('data-status', 'playing', { timeout: 25_000 });
  await expect(tu).toContainText(/voice is not available/);
  const t0 = await page.getByTestId('tutorial-time').innerText();
  await expect(page.getByTestId('tutorial-time')).not.toHaveText(t0, { timeout: 5000 }); // avanza
  await page.getByTestId('tutorial-play').click();
  await expect(tu).toHaveAttribute('data-status', 'paused');

  const vp = page.viewportSize()!;
  for (const id of ['tutorial-close', 'tutorial-restart', 'tutorial-play', 'tutorial-bar', 'tutorial-time', 'tutorial-caption']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.x, `${id} x`).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, `${id} cabe a lo ancho`).toBeLessThanOrEqual(vp.width + 1);
    expect(b.y + b.height, `${id} cabe a lo alto`).toBeLessThanOrEqual(vp.height + 1);
  }
  const seg = page.locator('.tu-seg'), n = await seg.count();
  const go = async (i: number, k: number) => { const b = (await seg.nth(i).boundingBox())!; await page.mouse.click(b.x + b.width * k, b.y + b.height / 2); await page.mouse.move(2, 2); await page.waitForTimeout(120); };
  const steps: string[] = [];
  for (let i = 0; i < n; i++) {
    for (const k of [0.45, 0.88]) {
      await go(i, k);
      if (k > 0.5) steps.push((await tu.getAttribute('data-step'))!);
      await shot(page, info, `${tag}-${String(i).padStart(2, '0')}-${Math.round(k * 100)}`);
    }
  }
  expect(new Set(steps).size, 'cada tramo de la barra es un paso').toBe(n);
  // hacia atrás con la barra y con el teclado
  await go(1, 0.5);
  expect(await tu.getAttribute('data-step')).toBe(steps[1]);
  await page.getByTestId('tutorial-bar').focus();
  await page.keyboard.press('Home');
  await expect(page.getByTestId('tutorial-time')).toHaveText(/^0:00/);
  // reiniciar desde el final
  await go(n - 1, 0.6);
  await page.getByTestId('tutorial-restart').click();
  await expect(tu).toHaveAttribute('data-step', steps[0]!);
  await expect(tu).toHaveAttribute('data-status', 'playing', { timeout: 25_000 });
  await page.getByTestId('tutorial-close').click();
  await expect(tu).toHaveCount(0);
}

const truths = (q = '') => async ({ page }: { page: Page }, info: TestInfo) => {
  test.setTimeout(180_000);
  const errors = await guard(page);
  await open(page, `/truths/tutorial${q}`);
  await drive(page, info, `truths${q.replace(/\W+/g, '-')}`);
  await expect(page).toHaveURL(/\/truths$/);
  await expectHealthy(page, errors);
};
const tgtbt = async ({ page }: { page: Page }, info: TestInfo) => {
  test.setTimeout(180_000);
  const errors = await guard(page);
  await open(page, '/play/too-good-to-be-true');
  const game = page.frameLocator('iframe').first();
  const btn = game.locator('[data-act="tutorial"]');
  await expect(btn).toBeVisible();
  await expect(page.getByTestId('tutorial'), 'no se abre solo').toHaveCount(0);
  await shot(page, info, 'tgtbt-button');
  await btn.click();
  await drive(page, info, 'tgtbt');
  await expect(btn).toBeVisible();
  await expectHealthy(page, errors);
};

test('tutorial de Two Truths', truths());
test('tutorial de Two Truths con 4 verdades y 2 mentiras', truths('?truths=4&lies=2'));
test('tutorial de Too Good to Be True', tgtbt);
test('tutorial de Two Truths en el proyector @projector', truths());
test('tutorial de Too Good to Be True en el proyector @projector', tgtbt);
