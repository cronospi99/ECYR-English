import { test, expect, type Page } from '@playwright/test';
import { expectHealthy, expectNoSideScroll, guard, open } from './helpers';

/**
 * Impostor, modo videojuego, en la demo contra bots: todo pasa en una sola pestaña (proyector, celular y cinco bots),
 * así que se prueba una partida real sin red. Deja capturas de los tres mapas, de los desafíos y de las herramientas.
 */
type Hook = {
  mine: { current: { x: number; y: number; v?: string } };
  secret: { role: string; tasks: string[]; done: string[]; jobs: Record<string, string> } | null;
  stations: { id: string; x: number; y: number }[];
  pub: { phase: string; tasksDone: number; settings: { map: string }; sabotage: { kind: string } | null; players: { id: string; name: string; alive: boolean }[] } | null;
};
declare global { interface Window { __impostor: Hook } }

const shot = async (page: Page, name: string) => { await page.screenshot({ path: `test-results/impostor/${test.info().project.name}-${name}.png` }); };
const phase = (page: Page) => page.evaluate(() => window.__impostor?.pub?.phase);

async function start(page: Page, map: RegExp, unit?: RegExp) {
  await open(page, '/impostor/demo');
  await page.locator('input.field').first().fill('Sofi');
  await page.getByRole('button', { name: /join the shift|entrar al turno/i }).click();
  await expect(page.getByText(/^6 (players|jugadores)$/i)).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: map }).click();
  if (unit) {
    await page.getByRole('button', { name: 'B1', exact: true }).click();
    await page.getByRole('button', { name: unit }).click();
    await page.getByRole('button', { name: /only the unit|solo la unidad/i }).click();
  }
  await page.waitForTimeout(2500);
  await shot(page, `lobby-${map.source.replace(/\W/g, '')}`);
  await page.getByRole('button', { name: /start the shift|empezar el turno/i }).click();
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('reveal');
  await page.waitForTimeout(900);
  await shot(page, 'role');
  await expect.poll(() => phase(page), { timeout: 25_000 }).toBe('play');
}

/* stand next to one of my missions, give it the challenge we want to see, and open it */
async function openChallenge(page: Page, job: string): Promise<boolean> {
  const panel = page.getByRole('button', { name: 'Close' });
  for (let i = 0; i < 60; i++) {
    const at = await phase(page);
    if (at === 'end') return false;
    if (at === 'play') {
      const placed = await page.evaluate((j) => {
        const h = window.__impostor, id = h.secret?.tasks.find((t) => !h.secret!.done.includes(t));
        if (!id) return false;
        const st = h.stations.find((x) => x.id === id)!;
        h.secret!.jobs[id] = j;
        h.mine.current.x = st.x; h.mine.current.y = st.y + 20;
        return true;
      }, job);
      if (!placed) return false;
      await page.waitForTimeout(350);
      await page.keyboard.press('e');
      if (await panel.first().isVisible({ timeout: 1500 }).catch(() => false)) return true;
    }
    await page.waitForTimeout(1500);
  }
  return false;
}

test('Impostor: partida con unidad, desafíos y mapa del campus', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = await guard(page);
  await start(page, /the campus|el campus/i, /docking ring/i);
  const jobs = await page.evaluate(() => Object.values(window.__impostor.secret!.jobs));
  expect(jobs.length).toBeGreaterThan(0);
  expect(jobs.every((j) => /@B1-3$|^errand@/.test(j)), `desafíos fuera de la unidad: ${jobs}`).toBe(true);

  // caminar mueve al personaje y no se sale del mapa
  const before = await page.evaluate(() => ({ ...window.__impostor.mine.current }));
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('ArrowDown'); await page.waitForTimeout(1200); await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowDown');
  const after = await page.evaluate(() => ({ ...window.__impostor.mine.current }));
  if ((await phase(page)) === 'play') expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(60);
  await page.waitForTimeout(1200);
  await shot(page, 'campus');
  await expectNoSideScroll(page);

  // los nueve tipos de desafío abren y muestran la unidad
  let seen = 0;
  for (const f of ['fix', 'build', 'judge', 'dialogue', 'match', 'gap', 'spell', 'listen']) {
    if (!(await openChallenge(page, `${f}@B1-3`))) break;
    await expect(page.getByText(/B1 · (Unit|Unidad) 3/)).toBeVisible();
    await page.waitForTimeout(350);
    await shot(page, `challenge-${f}`);
    await page.getByRole('button', { name: 'Close' }).first().click();
    seen++;
  }
  // la prueba de la unidad se puede terminar y cuenta como misión (o como misión fingida)
  if (await openChallenge(page, 'exam@B1-3')) {
    for (let i = 0; i < 3; i++) {
      await page.locator('[data-ui] .btn-s[style*="white-space"]').first().click();
      if (i === 0) await shot(page, 'challenge-exam');
      await page.getByRole('button', { name: /^(continue|continuar)$/i }).click();
    }
    await expect(page.getByText(/mission (complete|faked)|misión (completa|fingida)/i)).toBeVisible();
    await shot(page, 'mission-complete');
    await page.getByRole('button', { name: 'OK' }).click();
    seen++;
  }
  expect(seen, 'desafíos que se pudieron abrir').toBeGreaterThan(3);
  await expectHealthy(page, errors);
});

for (const [name, map] of [['airport', /airport|aeropuerto/i], ['academy', /^(the academy|la academia)/i]] as const) {
  test(`Impostor: mapa ${name}`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = await guard(page);
    await start(page, map);
    await page.waitForTimeout(1500);
    await shot(page, name);
    await page.keyboard.press('m');
    await page.waitForTimeout(3500);
    await shot(page, `${name}-map`);
    await page.keyboard.press('m');
    await page.locator('button', { hasText: /projector|proyector/i }).click();
    await page.getByText(/teacher view|vista profesor/i).click();
    await page.waitForTimeout(3500);
    await shot(page, `${name}-host`);
    if (name === 'academy' && (await phase(page)) === 'play') {
      // reunión: discutir, estar listo para votar, y el final con lo que hay que repasar
      await page.getByRole('button', { name: /call meeting|convocar reunión/i }).click();
      await page.waitForTimeout(6000);
      await shot(page, 'meeting-host');
      await page.locator('button', { hasText: /^\s*(phone|móvil)\s*$/i }).click();
      await shot(page, 'meeting-phone');
      await page.locator('button', { hasText: /projector|proyector/i }).click();
      await page.getByRole('button', { name: /home|inicio/i }).first().waitFor();
    }
    await expectHealthy(page, errors);
  });
}
