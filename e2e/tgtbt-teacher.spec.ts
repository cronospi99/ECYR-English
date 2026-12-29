import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard } from './helpers';

/** Too Good to Be True, lo que maneja el docente: 15 s sin respuesta = −50 (opción), dar el turno con un clic y corregir puntos. */
const URL_ = '/modules/two-truths/too-good-to-be-true.html';
const SETUP = { level: 'B1', nTeams: 2, names: ['Los Tigres', 'Las Águilas', 'Team C', 'Team D'], members: ['Ana, Luis, Sofía', 'Beto, Caro', '', ''], fakes: 3, boards: 2, diff: 'easy' };
async function game(page: Page, setup: object, q = '') {
  const errors = await guard(page);
  await page.addInitScript((s) => { if (!localStorage.getItem('tgtbt:setup')) localStorage.setItem('tgtbt:setup', JSON.stringify(s)); }, setup);
  await page.goto(URL_ + q); await page.waitForTimeout(400);
  return errors;
}
const start = async (page: Page) => { await page.locator('[data-act="start"]').click(); await expect(page.locator('.tmr').first()).toBeVisible(); await page.waitForTimeout(900); };
const shot = (page: Page, info: TestInfo, name: string, fullPage = false) => page.screenshot({ path: info.outputPath(`${name}.jpg`), type: 'jpeg', quality: 60, fullPage });
const pts = (page: Page) => page.evaluate(() => [0, 1, 2, 3].map((i) => document.querySelector(`.tm.c${i} .ts`)).filter(Boolean).map((e) => parseInt(e!.firstChild!.textContent!)));
const turn = (page: Page) => page.evaluate(() => { const o = document.querySelector('.tm.on'); return o ? `${/c(\d)/.exec(o.className)![1]}:${o.querySelector('li.me')?.textContent?.trim() ?? ''}` : ''; });
const clock = (page: Page) => page.locator('[data-tm="toggle"]').click();
const player = (page: Page, i: number, k: number) => page.locator(`[data-turn="${i}"][data-mem="${k}"]`).click();
const team = (page: Page, i: number) => page.locator(`.tm.c${i} .tm-go`).click();
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);

test('sin respuesta en 15 s: apagada solo pasa el turno, encendida resta 50 justos', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = await game(page, SETUP);
  await shot(page, info, 'setup', true);
  await expect(page.locator('.chip.tog i')).toHaveText('OFF');
  await start(page); await shot(page, info, 'play', true); await fits(page);
  expect(await turn(page)).toBe('0:Ana');
  await clock(page); await page.waitForTimeout(15_600);
  expect(await pts(page)).toEqual([0, 0]); expect(await turn(page)).toBe('1:Beto');
  await page.locator('.tmr-late').click(); await expect(page.locator('.tmr-late i')).toHaveText('ON');
  await clock(page); await page.waitForTimeout(12_600); await shot(page, info, 'low');
  await expect(page.locator('.tup')).toBeVisible({ timeout: 5000 }); await page.waitForTimeout(450); await shot(page, info, 'timeup');
  expect(await pts(page)).toEqual([0, -50]); expect(await turn(page)).toBe('0:Luis');
  await expect(page.locator('.tmr.idle')).toHaveCount(1);
  await expect(page.locator('.tup')).toHaveCount(0, { timeout: 4000 });
  // la opción se recuerda la próxima vez
  await page.reload(); await expect(page.locator('.chip.tog i')).toHaveText('ON');
  expect(errors).toEqual([]);
});

test('dar el turno con un clic: con el reloj corriendo, con un resultado abierto y a quien llega tarde', async ({ page }, info) => {
  const errors = await game(page, SETUP); await start(page);
  await clock(page); await page.waitForTimeout(2300); await player(page, 1, 1);
  expect(await turn(page)).toBe('1:Caro'); await expect(page.locator('#tgtimer')).toHaveText(/15 s/); await expect(page.locator('.tmr.idle')).toHaveCount(1);
  await team(page, 0); expect(await turn(page), 'Ana no había jugado: sigue siendo su turno').toBe('0:Ana');
  await clock(page); await page.waitForTimeout(1300); await player(page, 0, 0); await team(page, 0);
  await expect(page.locator('.tmr.idle'), 'tocar a quien ya juega no mueve el reloj').toHaveCount(0);
  await player(page, 0, 2); expect(await turn(page)).toBe('0:Sofía');
  await page.locator('[data-card="3"]').click(); await expect(page.locator('.panel')).toBeVisible(); await shot(page, info, 'result', true);
  const won = /caught/.test((await page.locator('.panel h2').textContent())!) ? 100 : -50;
  await player(page, 0, 1); await expect(page.locator('.panel')).toHaveCount(0); expect(await turn(page)).toBe('0:Luis');
  expect(await pts(page)).toEqual([won, 0]);
  await page.locator('[data-np="open"]').click(); await page.locator('#npnames').fill('Zoe'); await page.locator('[data-npt="0"]').click(); await page.locator('[data-np="add"]').click();
  await player(page, 0, 3); expect(await turn(page)).toBe('0:Zoe');
  // el orden sigue desde ahí
  await page.locator('[data-card]:not(:disabled)').first().click(); await page.locator('[data-act="ok"]').click(); expect(await turn(page)).toMatch(/^1:/);
  expect(errors).toEqual([]);
});

test('corregir puntos: sumar, restar, escribir y deshacer; el reloj espera y el podio sale igual', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors = await game(page, SETUP); await start(page);
  const open = () => page.locator('[data-fix="open"]').click(), add = (i: number, d: number) => page.locator(`[data-fixt="${i}"][data-fixd="${d}"]`).click(), box = (i: number) => page.locator(`[data-fixi="${i}"]`), undo = page.locator('.undo');
  await clock(page); await page.waitForTimeout(1100); await open(); const t0 = await page.locator('#tgtimer').textContent();
  await expect(undo).toBeDisabled();
  await add(0, 50); await add(0, 50); await add(1, 100); await add(1, -50); expect(await pts(page)).toEqual([100, 50]);
  await box(1).click(); await page.keyboard.type('325'); await page.waitForTimeout(400); await shot(page, info, 'fix');
  expect(await page.locator('.np').evaluate((e) => Math.max(...[...e.querySelectorAll('button, input')].map((b) => b.getBoundingClientRect().right)) - e.getBoundingClientRect().right), 'todo cabe en la ventana').toBeLessThan(0);
  await page.locator('.np .go').click(); await expect(page.locator('.np')).toHaveCount(0); expect(await pts(page), 'lo escrito queda con un solo toque en Done').toEqual([100, 325]);
  expect(await page.locator('#tgtimer').textContent()).toBe(t0);
  await open(); await undo.click(); expect(await pts(page)).toEqual([100, 50]);
  await box(0).fill(''); await page.keyboard.press('Tab'); await expect(box(0)).toHaveValue('100');
  await box(0).fill('999'); await page.keyboard.press('Escape'); await expect(page.locator('.np')).toHaveCount(0); expect(await pts(page), 'Escape no guarda lo que se estaba escribiendo').toEqual([100, 50]);
  await open(); for (let i = 0; i < 4; i++) await undo.click(); expect(await pts(page)).toEqual([0, 0]); await expect(undo).toBeDisabled();
  await box(1).fill('-120'); await page.keyboard.press('Enter'); expect(await pts(page)).toEqual([0, -120]);
  await page.mouse.click(4, 300); await expect(page.locator('.np')).toHaveCount(0);
  for (const b of [0, 1]) {
    for (let i = 0; i < 60; i++) if (!(await page.evaluate(() => { const o = document.querySelector<HTMLElement>('[data-act="ok"]') ?? document.querySelector<HTMLElement>('[data-card]:not(:disabled)'); o?.click(); return !!o; }))) break;
    await expect(page.locator('[data-fix="open"]')).toBeVisible(); await shot(page, info, `board-${b}`, true);
    if (!b) await page.locator('[data-act="next"]').click();
  }
  await open(); await box(0).fill('5000'); await page.locator('.np .go').click(); await expect(page.locator('.podium')).toContainText('5000 pts');
  await page.locator('[data-act="finish"]').click(); await expect(page.locator('h1')).toContainText('Los Tigres wins!'); await expect(page.locator('.pod')).toContainText('5000 pts');
  await page.locator('[data-act="again"]').click(); await open(); await expect(undo, 'partida nueva, sin correcciones viejas').toBeDisabled();
  expect(errors).toEqual([]);
});

for (const [name, q] of [['toda la clase', ''], ['un estudiante solo', '?mode=solo']] as const)
  test(`sin equipos (${name}): también resta 50`, async ({ page }, info) => {
    const errors = await game(page, { ...SETUP, nTeams: 1, late: true }, q); await start(page); await clock(page);
    await expect(page.locator('.tup')).toBeVisible({ timeout: 18_000 }); await page.waitForTimeout(450); await shot(page, info, 'one');
    expect(await page.locator('.team-box .s').evaluate((e) => e.firstChild!.textContent)).toBe('-50');
    await expect(page.locator('[data-fix="open"]'), 'un estudiante no se corrige los puntos').toHaveCount(q ? 0 : 1);
    await fits(page); expect(errors).toEqual([]);
  });

test('cuatro equipos en el proyector @projector', async ({ page }, info) => {
  test.setTimeout(90_000);
  const errors = await game(page, { ...SETUP, nTeams: 4, late: true, members: ['Ana, Luis, Sofía, Mateo, Valentina, Juan Camilo, Daniela, Pablo', 'Beto, Caro', '', ''] });
  await shot(page, info, 'setup4'); await start(page);
  await team(page, 2); expect(await turn(page)).toBe('2:'); await shot(page, info, 'play4');
  await page.locator('[data-tm="5"]').click(); await clock(page); await page.waitForTimeout(15_700); expect((await pts(page))[2], '+5 s corre el cero').toBe(0);
  await expect(page.locator('.tup')).toBeVisible({ timeout: 6000 }); await page.waitForTimeout(450); await shot(page, info, 'timeup4');
  expect(await pts(page)).toEqual([0, 0, -50, 0]); expect(await turn(page)).toBe('3:');
  await page.locator('[data-fix="open"]').click(); await page.waitForTimeout(500); await shot(page, info, 'fix4'); expect(errors).toEqual([]);
});
