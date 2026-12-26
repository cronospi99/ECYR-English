import { test, expect, type Page } from '@playwright/test';
import { guard } from './helpers';

/**
 * Language Defenders: partidas de principio a fin en los cinco escenarios, con el reloj del juego adelantado
 * (sin dibujar cada cuadro). Se comprueba que se gana, que se pierde, que los modos rápidos terminan, que nada
 * queda en el tablero al volver al menú y que el tablero entero cabe en la pantalla de un teléfono.
 */
type V = { x: number; y: number; z: number };
type Unit = { hp: number; maxHp: number; dying: number; mesh: { position: V } };
type Game = {
  state: string; mode: string; themeId: string; sunAmount: number; killed: number; time: number; waveTimer: number;
  zombies: Unit[]; plants: Unit[]; projectiles: unknown[]; suns: unknown[]; leaving: unknown[]; cards: { id: string; cd: number }[];
  camera: { position: V & { clone(): V & { set(x: number, y: number, z: number): { project(c: unknown): V } } } };
  renderer: { setPixelRatio(n: number): void; info: { memory: { geometries: number; textures: number } } };
  quiz: { ask: () => Promise<{ correct: boolean }> };
  setTheme(id: string): void; selectCard(id: string): void; startStage(cfg: Record<string, unknown>): void; quitToMenu(): void;
  _placePlant(id: string, r: number, c: number): void; _spawnZombie(id: string): void; _updateSpawning(dt: number): void;
  turn: { cur: number; to: number }; turnMax: number; _updateTurn(dt: number): void;
  _animate(): void; _raf: number; _dt: () => number; _draw: () => void; _applySize(force: boolean): void; _govern: () => void;
};
declare global { interface Window { __game: Game } }

async function enter(page: Page) {
  await page.addInitScript(() => { localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); localStorage.setItem('ld:gfx-mode', 'safe'); });
  await page.goto('/defenders');
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120_000, polling: 250 });
  // sin tarjeta gráfica cada cuadro cuesta mucho: aquí se dibuja en pequeño y de vez en cuando (la lógica corre igual)
  await page.evaluate(() => { const g = window.__game; g.renderer.setPixelRatio(0.25); g._applySize(true); const draw = g._draw.bind(g); let next = 0; g._draw = () => { const t = performance.now(); if (t < next) return; draw(); const e = performance.now(); next = e + 3000 + (e - t) * 8; }; g._govern = () => {}; });
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible') && !document.querySelector('#ld-fade.on'), null, { timeout: 60_000, polling: 250 });
}

/** Adelanta la partida `seconds` segundos de juego sin dibujar, o hasta que deje de estar en curso. */
const run = (page: Page, seconds: number) => page.evaluate((secs) => {
  const g = window.__game, draw = g._draw, dt = g._dt, gov = g._govern;
  cancelAnimationFrame(g._raf);
  g._draw = () => {}; g._govern = () => {}; g._dt = () => 1 / 30;
  for (let i = 0; i < secs * 30 && g.state === 'playing'; i++) { g._animate(); cancelAnimationFrame(g._raf); }
  g._draw = draw; g._dt = dt; g._govern = gov;
  g._raf = requestAnimationFrame(g._animate);
  return { state: g.state, killed: g.killed, zombies: g.zombies.length, plants: g.plants.length };
}, seconds);

const start = async (page: Page, unit = 0) => {
  await page.evaluate(async (u) => {
    (document.querySelector('#level-buttons .level-A1') as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 200));
    (document.querySelectorAll('.stage-card')[u] as HTMLElement).click();
    await new Promise((r) => setTimeout(r, 200));
    (document.querySelector('#btn-plants-start') as HTMLElement).click();
  }, unit);
  await page.waitForFunction(() => window.__game.state === 'playing' && !document.getElementById('hud')!.classList.contains('hidden'), null, { polling: 250 });
};

test('Language Defenders: se siembra con una respuesta y se gana la partida', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = await guard(page);
  await enter(page);
  await start(page);

  // el tablero entero (los libros de la izquierda y el final de los carriles) cabe en la pantalla
  const edges = await page.evaluate(() => { const g = window.__game, at = (x: number, z: number) => { const p = g.camera.position.clone().set(x, 0, z).project(g.camera); return [p.x, p.y]; }; return [at(-5.4, 2), at(4.6, 2), at(0, 2.5), at(0, -2.5)]; });
  for (const [x, y] of edges) { expect(Math.abs(x)).toBeLessThan(1); expect(Math.abs(y)).toBeLessThan(1); }

  // una defensora de verdad: carta, casilla, pregunta y respuesta tocando la pantalla
  await page.evaluate(() => { const g = window.__game; g.sunAmount = 500; g.waveTimer = 9999; });
  await page.locator('.plant-card[data-id="shooter"]').click({ force: true });
  const spot = await page.evaluate(() => { const g = window.__game, p = g.camera.position.clone().set(0, 0, 0).project(g.camera), b = document.getElementById('game-canvas')!.getBoundingClientRect(); return { x: b.left + (p.x + 1) / 2 * b.width, y: b.top + (1 - p.y) / 2 * b.height }; });
  await page.locator('#game-canvas').click({ position: spot, force: true });
  await expect(page.locator('.quiz-opt').first()).toBeVisible({ timeout: 20_000 });
  // (la pregunta ignora los toques de los primeros instantes, para no responderse sola)
  await expect(async () => {
    await page.evaluate(() => (document.querySelector('.quiz-opt') as HTMLElement).click());
    await expect(page.locator('#quiz-feedback')).toHaveClass(/good|bad/, { timeout: 500 });
  }).toPass({ timeout: 30_000 });
  const right = await page.locator('#quiz-feedback.good').count() > 0;
  await page.evaluate(() => document.getElementById('quiz-continue')!.click());
  await expect.poll(() => page.evaluate(() => window.__game.plants.length), { timeout: 20_000 }).toBe(right ? 1 : 0);

  // y la partida completa: cinco carriles defendidos hasta la última oleada
  await page.evaluate(() => { const g = window.__game; for (let r = 0; r < 5; r++) { g._placePlant('repeater', r, 1); g._placePlant('shooter', r, 2); g._placePlant('laserbean', r, 0); g._placePlant('nut', r, 5); } g.waveTimer = 0.1; });
  let s = await run(page, 60);
  for (let i = 0; i < 12 && s.state === 'playing'; i++) s = await run(page, 60);
  expect(s.state).toBe('won');
  expect(s.killed).toBeGreaterThan(10);
  await expect(page.locator('#end-modal')).toContainText('VICTORY');
  await page.locator('#btn-end-menu').click();
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible'), null, { polling: 250 });
  expect(await page.evaluate(() => { const g = window.__game; return g.plants.length + g.zombies.length + g.projectiles.length + g.suns.length + g.leaving.length; })).toBe(0);
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: arrastrar gira la arena con suavidad y con tope, y no siembra nada', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await guard(page);
  await enter(page);
  await start(page);
  await page.evaluate(() => { const g = window.__game; g.sunAmount = 500; g.waveTimer = 9999; });
  await page.locator('.plant-card[data-id="shooter"]').click({ force: true });
  const drag = (from: number, to: number) => page.evaluate(([a, b]) => {
    const c = document.getElementById('game-canvas')!, r = c.getBoundingClientRect(), y = r.top + r.height * 0.55;
    const send = (type: string, f: number) => c.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, clientX: r.left + r.width * f, clientY: y }));
    send('pointerdown', a!);
    for (let i = 1; i <= 10; i++) send('pointermove', a! + (b! - a!) * i / 10);
    send('pointerup', b!);
  }, [from, to]);
  const seen = () => page.evaluate(() => {
    const g = window.__game, at = (x: number, z: number) => { const p = g.camera.position.clone().set(x, 0, z).project(g.camera); return [p.x, p.y]; };
    return { cur: g.turn.cur, to: g.turn.to, max: g.turnMax, edges: [at(-5.4, 2), at(-5.4, -2), at(4.6, 2), at(4.6, -2)] };
  });
  for (const [a, b, side] of [[0.1, 0.95, -1], [0.95, 0.05, 1], [0.95, 0.05, 1]] as const) {
    const before = await seen();
    await drag(a, b);
    // en un cuadro apenas se mueve: nada de giros bruscos
    const step = await page.evaluate((was) => { const g = window.__game, t = g.turn; t.cur = was; g._updateTurn(1 / 30); return Math.abs(t.cur - was); }, before.cur);
    expect(step).toBeLessThan(0.02);
    await run(page, 3);
    const s = await seen();
    expect(Math.abs(s.to)).toBeLessThanOrEqual(s.max + 1e-6);
    expect(s.cur).toBeCloseTo(s.to, 2);
    if (a !== 0.95 || before.to > 0) expect(Math.sign(s.cur)).toBe(side);
    for (const [x, y] of s.edges) { expect(Math.abs(x!)).toBeLessThan(1); expect(Math.abs(y!)).toBeLessThan(1); }
  }
  expect((await seen()).to).toBeCloseTo((await seen()).max, 3);
  // arrastrar no abre preguntas; un toque sí, también con la arena girada
  await expect(page.locator('.quiz-opt')).toHaveCount(0);
  // (una idea que caiga justo ahí se recogería antes que sembrar: aquí se quitan las que haya)
  await page.evaluate(() => { window.__game.suns.length = 0; });
  const spot = await page.evaluate(() => { const g = window.__game, p = g.camera.position.clone().set(0, 0, 0).project(g.camera), b = document.getElementById('game-canvas')!.getBoundingClientRect(); return { x: b.left + (p.x + 1) / 2 * b.width, y: b.top + (1 - p.y) / 2 * b.height }; });
  const under = await page.evaluate((p) => { const g = window.__game as Game & { selectedCard: string }, b = document.getElementById('game-canvas')!.getBoundingClientRect(); return [document.elementFromPoint(b.left + p.x, b.top + p.y)?.id, g.selectedCard, g.state]; }, spot);
  expect(under).toEqual(['game-canvas', 'shooter', 'playing']);
  await page.locator('#game-canvas').click({ position: spot, force: true });
  await expect(page.locator('.quiz-opt').first()).toBeVisible({ timeout: 20_000 });
  // al salir, la vista vuelve a estar derecha
  await page.evaluate(() => window.__game.quitToMenu());
  expect((await seen()).cur).toBe(0);
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: sin defensa se pierde, y los modos rápidos llegan al final', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = await guard(page);
  await enter(page);
  await start(page, 1);
  await page.evaluate(() => { window.__game.waveTimer = 0.1; });
  let s = await run(page, 60);
  for (let i = 0; i < 12 && s.state === 'playing'; i++) s = await run(page, 60);
  expect(s.state).toBe('lost');
  await expect(page.locator('#end-modal')).toBeVisible();
  await page.locator('#btn-end-menu').click();

  for (const mode of ['blitz', 'boss']) {
    await page.evaluate((m) => { const g = window.__game; g.startStage({ level: 'A1', levelIdx: 0, unit: 1, stageIdx: 0, mode: m, difficulty: 'easy' }); }, mode);
    // cada pregunta se responde bien al momento
    for (let i = 0; i < 80; i++) {
      const st = await page.evaluate(() => { window.__game.quiz.ask = async () => ({ correct: true }); return window.__game.state; });
      if (st === 'won' || st === 'lost') break;
      await run(page, 4);
      await page.waitForTimeout(20);
    }
    expect(await page.evaluate(() => window.__game.state), mode).toBe('won');
    await page.evaluate(() => { document.getElementById('end-modal')!.classList.add('hidden'); window.__game.quitToMenu(); });
  }
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: los cinco escenarios aguantan un combate largo sin acumular memoria', async ({ page }) => {
  test.setTimeout(420_000);
  test.skip(test.info().project.name === 'phone', 'basta con una pantalla');
  const errors = await guard(page);
  await enter(page);
  await start(page);
  for (const id of ['grave', 'neon', 'toxic', 'ruins2', 'dusk']) {
    await page.evaluate((t) => window.__game.setTheme(t), id);
    const fight = () => page.evaluate(() => {
      const g = window.__game; g.waveTimer = 9999; g.sunAmount = 0;
      if (!g.plants.length) for (let r = 0; r < 5; r++) for (const [i, t] of ['firepea', 'icepea', 'wintermelon', 'coil', 'triplepea'].entries()) g._placePlant(t, r, i);
      for (const p of g.plants) p.hp = p.maxHp;
      for (let i = g.zombies.length; i < 12; i++) g._spawnZombie(['basic', 'cone', 'book', 'bucket', 'football', 'flag', 'prof'][i % 7]);
      for (const z of g.zombies) z.hp = Math.min(z.hp, 120);
    });
    for (let i = 0; i < 2; i++) { await fight(); await run(page, 6); }
    expect(await page.evaluate(() => window.__game.themeId)).toBe(id);
  }
  const mem = () => page.evaluate(() => { const g = window.__game; g._draw(); return { ...g.renderer.info.memory }; });
  const a = await mem();
  for (let i = 0; i < 5; i++) { await page.evaluate(() => { const g = window.__game; for (let k = g.zombies.length; k < 12; k++) g._spawnZombie(['basic', 'cone', 'book', 'bucket', 'football', 'flag', 'prof'][k % 7]); for (const p of g.plants) p.hp = p.maxHp; for (const z of g.zombies) z.hp = Math.min(z.hp, 120); }); await run(page, 6); }
  const b = await mem();
  expect(b.geometries - a.geometries, 'geometrías nuevas en el mismo combate').toBeLessThan(40);
  expect(b.textures - a.textures, 'texturas nuevas en el mismo combate').toBeLessThan(40);
  expect(errors, 'errores de JavaScript').toEqual([]);
});
