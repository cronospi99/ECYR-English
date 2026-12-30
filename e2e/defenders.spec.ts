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
  maxPR: number; quality?: number; canvas: HTMLCanvasElement;
  renderer: { setPixelRatio(n: number): void; getPixelRatio(): number; getContext(): WebGL2RenderingContext; info: { memory: { geometries: number; textures: number } } };
  totalWaves: number; waveNum: number; selectedCard: string | null;
  quiz: { ask: () => Promise<{ correct: boolean }>; next(): { level?: string; unit: number }; stats: { asked: number; correct: number } };
  setTheme(id: string): void; selectCard(id: string): void; startStage(cfg: Record<string, unknown>): void; quitToMenu(): void;
  _placePlant(id: string, r: number, c: number): void; _spawnZombie(id: string): void; _updateSpawning(dt: number): void;
  turn: { cur: number; to: number }; turnMax: number; _updateTurn(dt: number): void;
  _animate(): void; _raf: number; _dt: () => number; _draw: () => void; _applySize(force: boolean): void; _govern: () => void; _quality(level: number): void; _gov?: { last: number; hold: number; level: number };
};
declare global { interface Window { __game: Game } }

async function enter(page: Page, gfx = 'safe') {
  await page.addInitScript((mode) => { localStorage.setItem('ld:sound', 'off'); localStorage.setItem('ld:music', 'off'); localStorage.setItem('ld:gfx-mode', mode); }, gfx);
  await page.goto('/defenders');
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120_000, polling: 250 });
  // sin tarjeta gráfica cada cuadro cuesta mucho: aquí se dibuja en pequeño y de vez en cuando (la lógica corre igual)
  await page.evaluate(() => { const g = window.__game; g.maxPR = 0.25; g._applySize(true); const draw = g._draw.bind(g); let next = 0; g._draw = () => { const t = performance.now(); if (t < next) return; draw(); const e = performance.now(); next = e + 3000 + (e - t) * 8; }; g._govern = () => {}; });
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible') && !document.querySelector('#ld-fade.on'), null, { timeout: 150_000, polling: 250 });
  await page.waitForFunction(() => window.__game.canvas.clientHeight > 0, null, { timeout: 60_000, polling: 250 });   // la cortina de entrada ya se quitó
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

test('Language Defenders: la nitidez no baja nunca, ni aunque el equipo vaya lento', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = await guard(page);
  await enter(page, 'full');
  // el lienzo a tamaño real, pero sin dibujar: aquí importa cuántos píxeles pide el juego, no la imagen
  await page.evaluate(() => { const g = window.__game; g._draw = () => {}; g.maxPR = 2; g._applySize(true); });
  const sharp = () => page.evaluate(() => {
    const g = window.__game, c = g.canvas, gl = g.renderer.getContext(), pr = Math.min(devicePixelRatio, 2);
    return { ancho: c.width / Math.floor(c.clientWidth * pr), alto: c.height / Math.floor(c.clientHeight * pr), real: gl.drawingBufferWidth === c.width && gl.drawingBufferHeight === c.height, nivel: g.quality ?? 0 };
  });
  const full = { ancho: 1, alto: 1, real: true };
  expect(await sharp(), 'menú').toMatchObject(full);
  await start(page);
  await page.evaluate(() => { const g = window.__game; for (let r = 0; r < 5; r++) { g._placePlant('repeater', r, 1); g._placePlant('shooter', r, 2); g._placePlant('laserbean', r, 0); g._placePlant('nut', r, 5); } g.waveTimer = 0.1; });
  // combate entero a ~20 cuadros por segundo: el juego aligera todo lo que puede, y el lienzo sigue igual en cada escalón
  const slow = await page.evaluate(() => {
    const g = window.__game, proto = Object.getPrototypeOf(g), now = performance.now, seen: string[] = [];
    cancelAnimationFrame(g._raf);
    g._govern = proto._govern.bind(g); g._dt = () => 1 / 20;
    let t = now.call(performance);
    performance.now = () => t;
    for (let i = 0; i < 20 * 60 && g.state === 'playing'; i++) {
      t += 48 + (i % 5);
      g._animate(); cancelAnimationFrame(g._raf);
      const k = `${g.quality ?? 0}: ${g.canvas.width}x${g.canvas.height}`;
      if (seen[seen.length - 1] !== k) seen.push(k);
    }
    performance.now = now; delete (g as Partial<Game>)._dt;
    g._govern = () => {};
    return seen;
  });
  expect(slow.length, `el juego se aligeró: ${slow.join(' · ')}`).toBeGreaterThan(4);
  expect(new Set(slow.map((s) => s.split(': ')[1])).size, slow.join(' · ')).toBe(1);
  expect(await sharp(), 'en pleno combate').toMatchObject(full);
  let s = await run(page, 60);
  for (let i = 0; i < 12 && s.state === 'playing'; i++) s = await run(page, 60);
  expect(s.state).toBe('won');
  expect(await sharp(), 'al terminar').toMatchObject(full);
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: más oleadas y otras unidades con la partida empezada, sin perder nada', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = await guard(page);
  await enter(page);
  await start(page, 2);
  const press = (id: string) => page.evaluate((i) => (document.getElementById(i) as HTMLElement).click(), id);
  await page.evaluate(() => { const g = window.__game; for (let r = 0; r < 5; r++) { g._placePlant('repeater', r, 1); g._placePlant('shooter', r, 2); g._placePlant('laserbean', r, 0); g._placePlant('nut', r, 5); } g.sunAmount = 777; g.quiz.stats.asked = 5; g.quiz.stats.correct = 4; });

  // − y + caben en la pantalla y cambian el total; nunca se baja de la oleada que se juega
  for (const id of ['wave-less', 'wave-more', 'btn-units-hud', 'btn-pause']) {
    const box = (await page.locator('#' + id).boundingBox())!, view = page.viewportSize()!;
    expect(box.x, id).toBeGreaterThanOrEqual(0); expect(box.x + box.width, id).toBeLessThanOrEqual(view.width); expect(box.y, id).toBeGreaterThanOrEqual(0);
  }
  expect(await page.evaluate(() => window.__game.totalWaves)).toBe(5);
  for (let i = 0; i < 3; i++) await press('wave-less');
  expect(await page.evaluate(() => window.__game.totalWaves)).toBe(2);
  await page.evaluate(() => { window.__game.waveTimer = 0.1; });
  await run(page, 2);
  for (let i = 0; i < 4; i++) await press('wave-less');
  expect(await page.evaluate(() => [window.__game.waveNum, window.__game.totalWaves])).toEqual([1, 1]);
  await expect(page.locator('#wave-label')).toContainText('Wave 1/1');
  await press('wave-more');
  await expect(page.locator('#wave-label')).toContainText('Wave 1/2');

  // las unidades: la partida espera, lo que se juega ya viene marcado, y se suma otro nivel
  const kept = () => page.evaluate(() => { const g = window.__game; return { plants: g.plants.length, sun: g.sunAmount, asked: g.quiz.stats.asked, correct: g.quiz.stats.correct, wave: g.waveNum, total: g.totalWaves, killed: g.killed }; });
  const before = await kept();
  await press('btn-units-hud');
  await expect(page.locator('#mix-modal')).toBeVisible();
  await expect(page.locator('#mix-title')).toContainText('Change the units');
  await expect(page.locator('.mix-unit.selected')).toHaveCount(1);
  expect(await page.evaluate(() => window.__game.state)).toBe('paused');
  await press('btn-mix-close');
  expect(await page.evaluate(() => window.__game.state)).toBe('playing');
  await press('btn-units-hud');
  await page.evaluate(() => {
    const click = (e: Element | null | undefined) => (e as HTMLElement).click();
    click([...document.querySelectorAll('.mix-unit-head')].find((b) => b.querySelector('.mu-n')!.textContent === 'Unit 3'));   // fuera la de antes
    click([...document.querySelectorAll('.mix-unit-head')].find((b) => b.querySelector('.mu-n')!.textContent === 'Unit 5'));
    click(document.querySelector('.mix-lvl.lvl-A2'));
    click([...document.querySelectorAll('.mix-mini')].find((b) => b.textContent === 'None'));
    click([...document.querySelectorAll('.mix-unit-head')].find((b) => b.querySelector('.mu-n')!.textContent === 'Unit 2'));
  });
  await press('btn-mix-play');
  await expect(page.locator('#mix-modal')).toBeHidden();
  await expect(page.locator('#topic-banner')).toContainText('A1 + A2');
  expect(await kept()).toEqual(before);
  const from = await page.evaluate(() => [...new Set(Array.from({ length: 60 }, () => { const q = window.__game.quiz.next(); return `${q.level}-${q.unit}`; }))].sort());
  expect(from).toEqual(['A1-5', 'A2-2']);

  // se gana, se sigue con tres oleadas más y se vuelve a ganar, con lo mismo en el tablero
  let s = await run(page, 60);
  for (let i = 0; i < 12 && s.state === 'playing'; i++) s = await run(page, 60);
  expect(s.state).toBe('won');
  const won = await kept();
  await expect(page.locator('#btn-keep')).toBeVisible();
  await press('btn-keep');
  await expect(page.locator('#end-modal')).toBeHidden();
  expect(await kept()).toEqual({ ...won, sun: won.sun + 25, total: won.wave + 3 });
  s = await run(page, 60);
  for (let i = 0; i < 16 && s.state === 'playing'; i++) s = await run(page, 60);
  expect(s.state).toBe('won');
  expect(s.killed).toBeGreaterThan(won.killed);
  expect((await kept()).wave).toBe(won.wave + 3);
  await page.locator('#btn-end-menu').click();
  // en el menú, "Build your own mix" sigue siendo el de siempre
  await page.waitForFunction(() => !!document.querySelector('#screen-menu.visible'), null, { polling: 250 });
  await page.evaluate(() => (document.getElementById('btn-mix') as HTMLElement).click());
  await expect(page.locator('#mix-title')).toContainText('Build your own mix');
  await expect(page.locator('#btn-mix-play')).toContainText('Continue');
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: dos dedos a la vez, y nunca el menú de clic derecho', async ({ page }) => {
  test.setTimeout(300_000);
  test.skip(test.info().project.name !== 'phone', 'hace falta una pantalla táctil');
  const errors = await guard(page);
  await enter(page);
  await start(page);
  await page.evaluate(() => {
    const g = window.__game; g.waveTimer = 9999; g.sunAmount = 500; g.suns.length = 0;
    const w = window as unknown as { __log: string[] }; w.__log = [];
    for (const id of ['wave-less', 'wave-more', 'shovel']) document.getElementById(id)!.addEventListener('click', () => w.__log.push(id));
    window.addEventListener('contextmenu', (e) => w.__log.push(e.defaultPrevented ? 'menu bloqueado' : 'MENU ABIERTO'));
  });
  const log = () => page.evaluate(() => { const w = window as unknown as { __log: string[] }; const l = w.__log; w.__log = []; return l; });
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const mid = async (id: string, n: number) => { const b = (await page.locator('#' + id).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: n }; };
  const cell = (x: number, z: number, id: number) => page.evaluate(([a, b, n]) => { const g = window.__game, p = g.camera.position.clone().set(a!, 0, b!).project(g.camera), r = document.getElementById('game-canvas')!.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height, id: n! }; }, [x, z, id]);

  // dos botones a la vez: cada uno, una sola vez
  const a = await mid('wave-more', 1), b = await mid('wave-less', 2);
  await touch('touchStart', [a, b]);
  await touch('touchEnd', []);
  await page.waitForTimeout(400);
  expect((await log()).filter((l) => l !== 'menu bloqueado').sort()).toEqual(['wave-less', 'wave-more']);
  // un dedo solo sigue siendo un clic normal, uno solo
  await touch('touchStart', [a]); await touch('touchEnd', []);
  await page.waitForTimeout(400);
  expect(await log()).toEqual(['wave-more']);
  // un dedo quieto en el tablero mientras otro toca un botón
  const rest = await cell(0, 0, 1);
  await touch('touchStart', [rest]);
  await touch('touchStart', [rest, b]);
  await touch('touchEnd', [rest]);
  await page.waitForTimeout(900);
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const held = await log();
  expect(held.filter((l) => l === 'wave-less')).toHaveLength(1);
  expect(held).not.toContain('MENU ABIERTO');
  // uno gira la arena y el otro, a la vez, siembra con un toque
  await page.evaluate(() => { const g = window.__game; g.quiz.ask = async () => ({ correct: true }); g.selectCard('shooter'); });
  const l0 = await cell(-3, 2, 1);
  await touch('touchStart', [l0]);
  for (let i = 1; i <= 8; i++) await touch('touchMove', [{ ...l0, x: l0.x + i * 14 }]);
  expect(await page.evaluate(() => window.__game.turn.to)).not.toBe(0);
  const turned = { ...l0, x: l0.x + 112 }, spot = await cell(1, -1, 2);
  await page.evaluate(() => { window.__game.suns.length = 0; });
  await touch('touchStart', [turned, spot]);
  await touch('touchEnd', [spot]);                   // según la versión de Chrome, el punto es el que se levanta o el que queda
  await page.waitForTimeout(300);
  await touch('touchEnd', []);
  await expect.poll(() => page.evaluate(() => window.__game.plants.length)).toBe(1);
  expect(await page.evaluate(() => window.__game.plants.length)).toBe(1);
  // el clic derecho pedido por el sistema no abre nada ni siembra
  const blocked = await page.evaluate(() => {
    const g = window.__game, c = document.getElementById('game-canvas')!; g.selectCard('shooter');
    const at = { bubbles: true, cancelable: true, clientX: innerWidth / 2, clientY: innerHeight / 2, button: 2, pointerId: 9, pointerType: 'mouse' };
    c.dispatchEvent(new PointerEvent('pointerdown', at)); c.dispatchEvent(new PointerEvent('pointerup', at));
    return !c.dispatchEvent(new PointerEvent('contextmenu', at));
  });
  expect(blocked).toBe(true);
  expect(await page.evaluate(() => window.__game.plants.length)).toBe(1);
  expect(await log()).not.toContain('MENU ABIERTO');
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Language Defenders: el jefe Do Not Disturb se distrae, reacciona tarde y corre sin batería', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await guard(page);
  await enter(page);
  // se elige en Boss Exam; El Duro sigue siendo el de siempre
  await page.evaluate(() => (document.getElementById('btn-mini-bowl') as HTMLElement).click());
  await expect(page.locator('#mini-boss-row .diff-btn')).toHaveCount(2);
  await expect(page.locator('#mini-boss-row .diff-btn.selected')).toContainText('El Duro');
  await page.evaluate(() => { (document.querySelectorAll('#mini-boss-row .diff-btn')[1] as HTMLElement).click(); });
  await expect(page.locator('#mini-desc')).toContainText('Do Not Disturb');
  await page.evaluate(() => { (document.querySelector('#mini-levels .level-A1') as HTMLElement).click(); });
  type Boss = Unit & { type: string; low?: boolean; up?: number };
  expect(await page.evaluate(() => (window.__game.zombies[0] as unknown as Boss).type)).toBe('addict');
  await run(page, 1);
  await expect(page.locator('#wave-label')).toContainText('Do Not Disturb');
  await page.evaluate(() => window.__game.quitToMenu());

  // en la batalla: se para a ver un video, levanta la cabeza un segundo tarde y corre cuando se queda sin batería
  await start(page);
  await page.evaluate(() => { const g = window.__game; g.waveTimer = 9999; (g as unknown as { _spawnZombie(t: string, r: number, x: number): void })._spawnZombie('addict', 1, 3); });
  const step = (secs: number) => page.evaluate((n) => {
    const g = window.__game, dt = g._dt, draw = g._draw, z = g.zombies[0] as unknown as Boss, x = z.mesh.position.x; let still = 0, up = 0;
    cancelAnimationFrame(g._raf); g._draw = () => {}; g._dt = () => 1 / 30; g.waveTimer = 9999;
    for (let i = 0; i < n * 30; i++) { const a = z.mesh.position.x; g._animate(); cancelAnimationFrame(g._raf); if (z.mesh.position.x === a) still++; if (z.up) up++; }
    g._dt = dt; g._draw = draw; g._raf = requestAnimationFrame(g._animate);
    return { moved: x - z.mesh.position.x, still: still / 30, up: up / 30, low: !!z.low };
  }, secs);
  const calm = await step(12);
  expect(calm.still).toBeGreaterThan(1.8); expect(calm.moved).toBeGreaterThan(0.5); expect(calm.up).toBe(0);
  await page.evaluate(() => { const g = window.__game as unknown as { _damageZombie(z: unknown, d: number): void; zombies: { nextVideo: number }[]; time: number }; g.zombies[0]!.nextVideo = g.time + 60; g._damageZombie(g.zombies[0], 50); });
  expect((await step(0.9)).up).toBe(0);
  expect((await step(2)).up).toBeGreaterThan(1.2);
  const walk = await step(2);
  await page.evaluate(() => { const z = window.__game.zombies[0]!; z.hp = z.maxHp * 0.3; });
  const run2 = await step(2);
  expect(run2.low).toBe(true); expect(run2.moved).toBeGreaterThan(walk.moved * 1.4);
  expect(errors, 'errores de JavaScript').toEqual([]);
});

