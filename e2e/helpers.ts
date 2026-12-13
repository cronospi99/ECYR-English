import { expect, type Page } from '@playwright/test';

/** Errores de red esperados: las pruebas corren sin internet a propósito. */
const NETWORK = /Failed to fetch|NetworkError|Load failed|net::ERR|fetch failed|AbortError|WebSocket/i;

/** Bloquea servicios externos y junta los errores de la página (incluidos los iframes). */
export async function guard(page: Page) {
  const errors: string[] = [];
  await page.route(/supabase\.co|workers\.dev|googleapis\.com|gstatic\.com|elevenlabs|openai/i, (r) => r.abort());
  page.on('pageerror', (e) => {
    if (!NETWORK.test(e.message)) errors.push(e.message);
  });
  return errors;
}

/** Abre una ruta y espera a que la página termine de cargar. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(300);
}

/** La página cargó bien: sin pantalla de error ni "This page didn’t load". */
export async function expectHealthy(page: Page, errors: string[]) {
  await expect(page.getByText('Something went wrong')).toHaveCount(0);
  await expect(page.getByTestId('load-error')).toHaveCount(0);
  await expect(page.locator('body')).not.toBeEmpty();
  expect(errors, 'errores de JavaScript en la página').toEqual([]);
}

/** Nada se sale de la pantalla a lo ancho. */
export async function expectNoSideScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra, 'la página se sale de la pantalla a lo ancho (px)').toBeLessThanOrEqual(1);
}
