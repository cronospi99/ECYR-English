import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy } from './helpers';

/**
 * Class Wars contra bots, sin red (el anfitrión y el jugador viven en la misma pestaña): cada modo abre, se
 * ven la energía y las llaves, una respuesta equivocada deja leer la corrección y una buena recarga.
 */
const shot = async (page: Page, info: TestInfo, tag: string) => {
  const dir = process.env.SHOTS_DIR;
  const body = await page.screenshot({ type: 'jpeg', quality: 82, ...(dir ? { path: `${dir}/${info.project.name}-${tag}.jpg` } : {}) });
  await info.attach(tag, { body, contentType: 'image/jpeg' });
};

for (const mode of ['Classic', 'Top of the Class', 'Splash Recess', 'Sky Detention']) {
  test(`Class Wars, demo: ${mode}`, async ({ page }, info) => {
    test.setTimeout(90_000);
    const errors = await guard(page);
    await open(page, '/classwars/demo');
    await page.getByText('Change', { exact: true }).click();
    await page.getByRole('button', { name: mode }).last().click();
    await page.getByRole('button', { name: 'Play!' }).click();
    const quiz = page.getByRole('button', { name: /Questions|Answer questions/ }).first();
    await expect(quiz).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(3500);
    await shot(page, info, `${mode}-start`);
    await page.keyboard.down('d');
    await page.waitForTimeout(1600);
    await page.keyboard.up('d');
    await shot(page, info, `${mode}-play`);

    // preguntas: se responde hasta ver las dos caras (bien y mal)
    await quiz.click();
    const right = page.getByText(/^Correct!/), wrong = page.getByText(/^Correct answer:/);
    let sawRight = false, sawWrong = false;
    for (let i = 0; i < 14 && !(sawRight && sawWrong); i++) {
      const option = page.locator('button:has(> span:text-is("1"))').first();
      await expect(option).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(1700); // leer
      await option.click();
      await expect(right.or(wrong).first()).toBeVisible();
      if (await wrong.count()) {
        if (!sawWrong) await shot(page, info, `${mode}-wrong`);
        sawWrong = true;
        await expect(wrong).toHaveCount(0, { timeout: 12_000 });
      } else {
        if (!sawRight) await shot(page, info, `${mode}-right`);
        sawRight = true;
        await expect(right).toHaveCount(0, { timeout: 6000 });
      }
    }
    expect(sawRight, 'alguna respuesta buena').toBe(true);
    await expectHealthy(page, errors);
  });
}

test('Class Wars: vista del proyector desde el demo @projector', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'solo en pantallas grandes');
  test.setTimeout(60_000);
  const errors = await guard(page);
  await open(page, '/classwars/demo');
  await page.getByRole('button', { name: 'Play!' }).click();
  await page.getByRole('button', { name: 'See the projector' }).click({ timeout: 30_000 });
  await page.getByRole('button', { name: 'One more minute' }).click();
  await expect(page.getByText('Your teacher added time.')).toBeVisible();
  await page.getByRole('button', { name: 'Players', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Send .* out$/ })).toBeVisible();
  await shot(page, info, 'projector');
  page.on('dialog', (d) => void d.accept());
  await page.getByRole('button', { name: 'End game' }).click();
  await expect(page.getByText('Game over!')).toBeVisible();
  await page.getByRole('button', { name: 'Class report' }).click();
  await expect(page.getByRole('dialog', { name: 'Class report' })).toBeVisible();
  await expectHealthy(page, errors);
});

test('Class Wars: la página del docente abre', async ({ page }) => {
  const errors = await guard(page);
  await open(page, '/classwars/crear');
  await expectHealthy(page, errors);
});
