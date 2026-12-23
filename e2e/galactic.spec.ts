import { test, expect, type Page } from '@playwright/test';
import { guard } from './helpers';

/**
 * Star Galactic Trivia: una pregunta completa (reloj, suspenso, respuesta, puntos y turno), la trampa y el final,
 * con el tablero plano (sin WebGL) y con el escenario 3D en calidad baja. Las reglas deben dar lo mismo en los dos.
 */
type Card = { id: string; value: number; used: boolean; isTrap: boolean };
type Game = { state: { cards: Card[]; open: string | null; phase: string | null; timer: number; active: number; t1: { score: number }; t2: { score: number }; finale: boolean }; setState: (s: unknown) => void; _trapIv: number };
declare global { interface Window { __sgt: Game; SGTStage: { on: boolean; why: string | null } } }

const state = (page: Page) => page.evaluate(() => { const s = window.__sgt.state; return { open: s.open, phase: s.phase, timer: s.timer, active: s.active, s1: s.t1.score, s2: s.t2.score, used: s.cards.filter((c) => c.used).length, finale: s.finale }; });
const pick = async (page: Page, trap: boolean) => {
  const card = await page.evaluate((t) => window.__sgt.state.cards.find((c) => !c.used && c.isTrap === t)!, trap);
  await expect(page.locator('body.sgt-away')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.ecyr-veil')).toHaveCount(0, { timeout: 30_000 });
  await page.locator(`[data-cell="${card.id}"] .sgt-tile`).click({ force: true });
  await expect(page.locator('.sgq-panel')).toBeVisible({ timeout: 30_000 });
  return card;
};

for (const gfx of ['off', 'low']) {
  test(`Star Galactic Trivia: ronda completa (gráficos ${gfx})`, async ({ page }) => {
    test.setTimeout(240_000);
    test.skip(test.info().project.name === 'phone', 'el tamaño lo pone la prueba');
    const errors = await guard(page);
    await page.setViewportSize(gfx === 'low' ? { width: 640, height: 400 } : { width: 1280, height: 720 });
    await page.goto(`/modules/jeopardy/star-medic-jeopardy.html?gfx=${gfx}`);
    await expect(page.locator('.sg-enter')).toBeVisible({ timeout: 30_000 });
    if (gfx === 'low') await expect.poll(() => page.evaluate(() => window.SGTStage.on || window.SGTStage.why), { timeout: 90_000 }).toBeTruthy();
    await page.locator('.sg-enter').click({ force: true });
    await expect(page.locator('.sg-front')).toHaveCount(0, { timeout: 30_000 });
    await page.evaluate(() => clearInterval(window.__sgt._trapIv)); // las trampas no cambian de sitio durante la prueba

    // pregunta: el reloj solo arranca cuando ya se puede leer, y la respuesta queda tapada hasta revelarla
    const q = await pick(page, false);
    await expect(page.locator('.sgq-at')).toBeHidden();
    await expect.poll(async () => (await state(page)).timer, { timeout: 40_000 }).toBeLessThan(30);
    await page.getByText('REVEAL ANSWER').click();
    await expect(page.locator('.sgq-a[data-s="open"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.sgq-at')).toBeVisible();
    await page.locator('.sgq-b.t1').click();
    await expect.poll(() => state(page)).toMatchObject({ open: null, s1: q.value, s2: 0, active: 2, used: 1 });

    // trampa: el destino siempre suma puntos al equipo del turno
    await pick(page, true);
    await page.getByText('REVEAL YOUR FATE').click();
    await expect(page.getByText('CONTINUE')).toBeVisible({ timeout: 30_000 });
    expect((await state(page)).s2).toBeGreaterThan(0);
    await page.getByText('CONTINUE').click();
    await expect.poll(async () => (await state(page)).open).toBeNull();

    // sin puntos: la ficha se gasta y pasa el turno
    const before = await state(page);
    await pick(page, false);
    await page.getByText('NO POINTS').click();
    await expect.poll(() => state(page)).toMatchObject({ s1: before.s1, s2: before.s2, used: before.used + 1, active: before.active === 1 ? 2 : 1 });

    // final: al jugar la última ficha sale la ceremonia y PLAY AGAIN deja el tablero nuevo
    await page.evaluate(() => { const g = window.__sgt, last = g.state.cards.find((c) => !c.used)!.id; g.setState((s: Game['state']) => ({ cards: s.cards.map((c) => ({ ...c, used: c.id !== last, isTrap: false })) })); });
    await pick(page, false);
    await page.locator('.sgq-b.t2').click();
    await expect(page.locator('.sgf')).toBeVisible({ timeout: 30_000 });
    await page.getByText('PLAY AGAIN').click();
    await expect.poll(() => state(page)).toMatchObject({ s1: 0, s2: 0, used: 0, finale: false });
    expect(errors, 'errores de JavaScript').toEqual([]);
  });
}
