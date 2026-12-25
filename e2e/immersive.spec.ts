import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy } from './helpers';

/**
 * Pantalla completa de los juegos: al jugar Border Hop, Where Is It y Find Them el juego ocupa toda la
 * pantalla (sin barras de la app encima), no hay scroll de la página y los botones y menús quedan DENTRO
 * de la escena. Se prueba en el teléfono vertical y acostado, en escritorio y en el proyector.
 */

const LANDSCAPE = { width: 915, height: 412 };

/** El juego cubre toda la ventana, nada de la app queda encima y la página no se desplaza. */
async function expectImmersive(page: Page, root: string) {
  const vp = page.viewportSize()!;
  const box = await page.getByTestId(root).boundingBox();
  expect(box, `${root} en pantalla`).not.toBeNull();
  expect(Math.round(box!.x)).toBe(0);
  expect(Math.round(box!.y)).toBe(0);
  expect(Math.abs(box!.width - vp.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(box!.height - vp.height)).toBeLessThanOrEqual(1);
  // las cuatro esquinas y el centro pertenecen al juego (la barra de pestañas y la superior quedan debajo)
  const owned = await page.evaluate((id) => {
    const r = document.querySelector(`[data-testid="${id}"]`);
    const pts: [number, number][] = [[4, 4], [innerWidth - 4, 4], [4, innerHeight - 4], [innerWidth - 4, innerHeight - 4], [innerWidth / 2, innerHeight / 2], [innerWidth / 2, innerHeight - 30]];
    return pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && !!r && (r === e || r.contains(e)); });
  }, root);
  expect(owned, 'todo lo que se ve es del juego').toEqual(owned.map(() => true));
  const scroll = await page.evaluate(() => ({ y: document.documentElement.scrollHeight - innerHeight, x: document.documentElement.scrollWidth - innerWidth }));
  expect(scroll.x, 'sin scroll lateral').toBeLessThanOrEqual(1);
}

/** Un elemento se ve completo dentro de la ventana. */
async function expectInView(page: Page, testId: string) {
  const vp = page.viewportSize()!;
  const b = await page.getByTestId(testId).first().boundingBox();
  expect(b, `${testId} visible`).not.toBeNull();
  const out = b!.x < -1 || b!.y < -1 || b!.x + b!.width > vp.width + 1 || b!.y + b!.height > vp.height + 1;
  // si algo se sale, el mensaje dice qué contenedor lo empuja (desplazamiento o tamaño)
  const why = out ? await page.evaluate((id) => {
    const lines: string[] = [];
    for (let e = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null; e; e = e.parentElement) {
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      lines.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ').slice(0, 3).join('.')} x=${Math.round(r.x)} y=${Math.round(r.y)} w=${Math.round(r.width)} h=${Math.round(r.height)} sl=${e.scrollLeft} st=${e.scrollTop} sw=${e.scrollWidth} ov=${cs.overflowX}/${cs.overflowY} tf=${cs.transform}`);
    }
    return lines.join('\n');
  }, testId) : '';
  expect(b!.x, `${testId} x\n${why}`).toBeGreaterThanOrEqual(-1);
  expect(b!.y, `${testId} y\n${why}`).toBeGreaterThanOrEqual(-1);
  expect(b!.x + b!.width, `${testId} cabe a lo ancho`).toBeLessThanOrEqual(vp.width + 1);
  expect(b!.y + b!.height, `${testId} cabe a lo alto`).toBeLessThanOrEqual(vp.height + 1);
}

async function shot(page: Page, info: TestInfo, tag: string) {
  await info.attach(tag, { body: await page.screenshot(), contentType: 'image/png' });
}

async function borderHop(page: Page, info: TestInfo, tag: string) {
  const errors = await guard(page);
  await open(page, '/border-hop');
  await expect(page.getByTestId('bh-start')).toBeEnabled({ timeout: 30_000 });
  await page.getByTestId('bh-start').click();
  await expect(page.getByTestId('bh-play')).toBeVisible();
  await page.waitForTimeout(1500);
  await expectImmersive(page, 'bh-root');
  for (const id of ['bh-route', 'bh-menu', 'bh-input', 'bh-add', 'bh-left']) await expectInView(page, id);
  // el globo llena la pantalla detrás de los menús
  const globe = await page.getByTestId('bh-globe').boundingBox();
  const vp = page.viewportSize()!;
  expect(globe!.height, 'el globo usa casi todo el alto').toBeGreaterThan(vp.height * 0.45);
  await shot(page, info, `${tag}-border-hop`);
  // con el planeta 3D hay brújula para volver a encuadrar con el norte arriba
  if ((await page.getByTestId('bh-globe').getAttribute('data-mode')) === '3d') {
    await expectInView(page, 'bh-compass');
    await page.getByTestId('bh-compass').click();
    await page.waitForTimeout(400);
  }
  await page.getByTestId('bh-input').fill('Fra');
  await page.waitForTimeout(300);
  await shot(page, info, `${tag}-border-hop-typing`);
  // un país deja una burbuja junto al mapa; la tarjeta solo se abre al tocarla
  const route = await page.getByTestId('bh-route').innerText();
  const pick = ['France', 'Brazil', 'Japan'].find((c) => !route.includes(c))!;
  await page.getByTestId('bh-input').fill(pick);
  await page.getByTestId('bh-add').click();
  await expect(page.getByTestId('bh-bubble')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(600);
  await expect(page.getByTestId('bh-card')).toHaveCount(0);
  await expectInView(page, 'bh-bubble-open');
  await shot(page, info, `${tag}-border-hop-bubble`);
  // la burbuja flota y sigue al planeta, así que nunca queda "quieta" para Playwright
  await page.getByTestId('bh-bubble-open').click({ force: true });
  await expect(page.getByTestId('bh-card')).toBeVisible();
  await expect(page.getByTestId('bh-bubble')).toHaveCount(0);
  await shot(page, info, `${tag}-border-hop-card`);
  await expectHealthy(page, errors);
}

async function whereIsIt(page: Page, info: TestInfo, tag: string) {
  const errors = await guard(page);
  await open(page, '/games/where-is-it?scene=living-room');
  await page.getByTestId('wii-start').click();
  await expect(page.getByTestId('wii-stage')).toBeVisible();
  for (const id of ['wii-enter', 'wii-loading']) await expect(page.getByTestId(id)).toHaveCount(0, { timeout: 120_000 });
  await page.waitForTimeout(800);
  await expectImmersive(page, 'wii-stage');
  for (const id of ['wii-hud', 'wii-text', 'wii-check', 'wii-back', 'wii-quit']) await expectInView(page, id);
  const tray = await page.getByTestId('wii-tray').boundingBox();
  expect(tray!.y, 'la bandeja empieza dentro de la pantalla').toBeLessThan(page.viewportSize()!.height - 40);
  // la habitación entera se ve, sin cortes
  await expectInView(page, 'wii-slot');
  await shot(page, info, `${tag}-where-is-it`);
  // salir devuelve al menú normal de la app
  await page.getByTestId('wii-quit').click();
  await expect(page.getByTestId('wii-stage')).toHaveCount(0);
  await expect(page.getByTestId('wii-start')).toBeVisible();
  // modo de buscar personas: la pregunta también queda dentro
  await page.getByTestId('mode-people').click();
  await page.getByTestId('wii-start').click();
  await expect(page.locator('[data-testid="wii-people"][data-ready="1"]')).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId('wii-enter')).toHaveCount(0, { timeout: 120_000 });
  await expectImmersive(page, 'wii-stage');
  await expectInView(page, 'wii-question');
  await shot(page, info, `${tag}-where-is-it-people`);
  await expectHealthy(page, errors);
}

async function findThem(page: Page, info: TestInfo, tag: string) {
  const errors = await guard(page);
  // gráficos ligeros: la misma pantalla, y el dibujo por software no tarda segundos por imagen
  await open(page, '/games/find-them/realistic?webgl=1&lite=1&adaptive=0');
  await page.getByTestId('rb-map-park').click();
  await page.getByTestId('rb-start').click();
  await expect(page.getByTestId('rb-stage')).toBeVisible();
  await expect(page.getByTestId('rb-prompt')).toBeVisible({ timeout: 120_000 });
  await page.waitForTimeout(1200);
  await expectImmersive(page, 'rb-stage');
  // en celular vertical los botones de girar se abren con la brújula
  if (await page.getByTestId('rb-compass').isVisible()) await page.getByTestId('rb-compass').click();
  for (const id of ['rb-prompt', 'rb-score', 'rb-exit', 'rb-drag-mode', 'rb-view']) await expectInView(page, id);
  // la multitud ocupa toda la pantalla
  const crowd = await page.getByTestId('rb-canvas').locator('canvas').boundingBox();
  const vp = page.viewportSize()!;
  expect(Math.abs(crowd!.width - vp.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(crowd!.height - vp.height)).toBeLessThanOrEqual(1);
  // los botones de la cámara se ven (icono claro sobre fondo oscuro o al revés)
  const tilt = await page.getByTestId('rb-view').evaluate((b) => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
  expect(tilt[0], 'el icono de la cámara no es del mismo color que su fondo').not.toBe(tilt[1]);
  await shot(page, info, `${tag}-find-them`);
  // dos fallos: aparece la pista, y su botón también cabe
  const target = Number(await page.getByTestId('rb-prompt').getAttribute('data-target'));
  for (const n of [1, 2]) {
    await page.evaluate(`(() => { const s = window.__ecyrRocketbox.scene, a = s.agents.filter((x) => x.idx !== ${target})[${n}]; s.onTap({ hit: a, exact: true, near: [a], small: false }); })()`);
    await expect(page.getByTestId('rb-msg')).toContainText('Try again');
    await page.waitForTimeout(300);
  }
  // el aviso primero: se va solo a los 6,5 s
  for (const id of ['rb-msg', 'rb-hint', 'rb-view']) await expectInView(page, id);
  await page.getByTestId('rb-hint').click();
  await shot(page, info, `${tag}-find-them-hint`);
  await expectHealthy(page, errors);
}

test.describe('pantalla completa', () => {
  // el planeta 3D se dibuja por software en CI (sin GPU): en computador la prueba ronda los 90 s
  test('Border Hop: el globo ocupa todo y los menús van encima', async ({ page }, info) => {
    test.setTimeout(180_000);
    await borderHop(page, info, 'up');
  });
  test('Border Hop: celular acostado', async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize(LANDSCAPE);
    await borderHop(page, info, 'side');
  });
  test('Where Is It: la habitación y la bandeja dentro de la pantalla', async ({ page }, info) => {
    test.setTimeout(90_000);
    await whereIsIt(page, info, 'up');
  });
  test('Where Is It: celular acostado', async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize(LANDSCAPE);
    await whereIsIt(page, info, 'side');
  });
  test('Find Them: la multitud a pantalla completa', async ({ page }, info) => {
    test.setTimeout(180_000);
    await findThem(page, info, 'up');
  });
  test('Find Them: celular acostado', async ({ page }, info) => {
    test.setTimeout(180_000);
    await page.setViewportSize(LANDSCAPE);
    await findThem(page, info, 'side');
  });
  test('Los tres juegos en el proyector @projector', async ({ page }, info) => {
    test.setTimeout(300_000);
    await borderHop(page, info, 'projector');
    await whereIsIt(page, info, 'projector');
    await findThem(page, info, 'projector');
  });
});
