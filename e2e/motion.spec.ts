import { test, expect, type Page } from '@playwright/test';
import { guard, open } from './helpers';

/**
 * Las animaciones no dependen del computador: con las animaciones de Windows apagadas (prefers-reduced-motion) los juegos
 * se ven igual de vivos que siempre, y solo «Reduce motion» del Perfil los calma. Se comparan las animaciones en bucle y
 * los cuadros de la pantalla, no solo que no haya errores.
 */
type Mode = 'normal' | 'windows' | 'perfil';
async function prepare(page: Page, mode: Mode) {
  await page.emulateMedia({ reducedMotion: mode === 'windows' ? 'reduce' : 'no-preference' });
  if (mode === 'perfil') await page.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })));
}
/** Nombres de las animaciones que siguen en marcha sin fin, también dentro del marco del juego. */
async function loops(page: Page) {
  const all = new Set<string>();
  for (const f of page.frames()) {
    const names = await f.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && Number(a.effect.getComputedTiming().duration) > 50).map((a) => (a as CSSAnimation).animationName ?? 'js')).catch(() => []);
    names.forEach((n) => all.add(n));
  }
  return [...all].sort();
}
/** Las distintas posturas que se le ven a un elemento durante un segundo y medio. */
const poses = (page: Page, sel: string) => page.evaluate(async (s) => {
  const out = new Set<string>();
  for (let i = 0; i < 15; i++) { const el = document.querySelector(s); if (el) out.add(getComputedStyle(el).transform); await new Promise((r) => setTimeout(r, 100)); }
  return out.size;
}, sel);

for (const [game, path] of [['Pass the Doodle', '/doodle'], ['You Draw', '/youdraw']] as const) {
  test(`${game}: Pío se mueve aunque Windows tenga las animaciones apagadas`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    const errors = await guard(page);
    await prepare(page, 'windows'); await open(page, path);
    await expect(page.locator('.pio').first()).toBeVisible();
    expect(await poses(page, '.pio .p-all'), 'posturas del cuerpo').toBeGreaterThan(6);
    expect(await loops(page)).toContain('pio-blink');
    expect(errors).toEqual([]);
  });
  test(`${game}: «Reduce motion» del Perfil lo deja quieto`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await prepare(page, 'perfil'); await open(page, path);
    await expect(page.locator('.pio').first()).toBeVisible();
    expect(await poses(page, '.pio .p-all')).toBe(1);
    expect(await loops(page)).toEqual([]);
  });
}

test('los juegos en un marco siguen el interruptor del Perfil y no el de Windows', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await prepare(page, 'windows'); await open(page, '/play/too-good-to-be-true');
  const game = () => page.frames().find((f) => f.url().includes('too-good-to-be-true.html'))!;
  await expect.poll(() => game().evaluate(() => window.ECYRMotion.less())).toBe(false);
  // se enciende en el Perfil (la misma tienda de ajustes) y el juego abierto se entera
  await page.evaluate(() => { document.documentElement.classList.add('reduce-motion'); window.dispatchEvent(new Event('ecyr:motion')); });
  await expect.poll(() => game().evaluate(() => window.ECYRMotion.less())).toBe(true);
});

/** Como cuando Windows reinicia la tarjeta gráfica: el lienzo 3D se queda sin nada. */
const loseGpu = (page: Page, sel: string) => page.evaluate((s) => { const c = document.querySelector(s) as HTMLCanvasElement & { old?: boolean }; c.old = true; c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(); }, sel);

test('Two Truths: si la tarjeta gráfica se reinicia, la esfera 3D vuelve sola', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop'); test.setTimeout(120_000);
  const errors = await guard(page);
  await open(page, '/truths');
  const sel = 'canvas[data-engine]';
  await expect(page.locator(sel).first()).toBeVisible({ timeout: 30_000 });
  await loseGpu(page, sel);
  await expect.poll(() => page.evaluate((s) => { const c = document.querySelector(s) as (HTMLCanvasElement & { old?: boolean }) | null; return !!c && !c.old; }, sel), { timeout: 30_000 }).toBe(true);
  await expect(page.locator('.tt-orb')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Star Galactic Trivia: si la tarjeta gráfica se reinicia, el escenario 3D vuelve solo', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop'); test.setTimeout(240_000);
  const errors = await guard(page);
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto('/modules/jeopardy/star-medic-jeopardy.html?gfx=low');
  const on = () => page.evaluate(() => (window as unknown as { SGTStage: { on: boolean } }).SGTStage.on);
  await expect.poll(on, { timeout: 90_000 }).toBe(true);
  await loseGpu(page, '#sgt-3d');
  await expect.poll(on, { timeout: 10_000 }).toBe(false);
  await expect.poll(on, { timeout: 90_000 }).toBe(true);
  await expect(page.locator('#sgt-3d')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('aviso de aceleración gráfica: sale en un juego 3D, se cierra y no vuelve', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const errors = await guard(page);
  await open(page, '/border-hop?gfxnotice=1');
  const note = page.getByTestId('graphics-notice');
  await expect(note).toBeVisible();
  await info.attach('aviso', { body: await page.screenshot(), contentType: 'image/png' });
  await note.getByRole('button').click();
  await expect(note).toHaveCount(0);
  await page.waitForTimeout(3000);
  await expect(note).toHaveCount(0);
  await open(page, '/doodle?gfxnotice=1'); await page.waitForTimeout(3000);
  await expect(note).toHaveCount(0);
  expect(errors).toEqual([]);
});

declare global { interface Window { ECYRMotion: { less(): boolean } } }
