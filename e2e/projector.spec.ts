import { test } from '@playwright/test';
import { guard, open, expectHealthy, expectNoSideScroll } from './helpers';

/** Pantalla grande: Class Screen y juegos de clase en 1920×1080 (proyecto "projector"). */
for (const path of ['/teacher/screen', '/events', '/teams', '/border-hop', '/games/where-is-it/live', '/games/find-them/live']) {
  test(`proyector ${path} @projector`, async ({ page }) => {
    const errors = await guard(page);
    await open(page, path);
    await expectHealthy(page, errors);
    await expectNoSideScroll(page);
  });
}
