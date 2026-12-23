import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard, open, expectHealthy } from './helpers';

/**
 * Tutoriales animados (Two Truths y Too Good to Be True): se abren solo con su botón, la barra adelanta y
 * devuelve, Reiniciar vuelve al principio y todo cabe en el celular y en el proyector. Aquí no hay voz (sin
 * internet ni sesión): el tutorial sigue con los subtítulos y lo avisa.
 */
const shot = async (page: Page, info: TestInfo, tag: string) => {
  const dir = process.env.SHOTS_DIR; // para revisarlas sueltas
  const body = await page.screenshot({ type: 'jpeg', quality: 82, ...(dir ? { path: `${dir}/${info.project.name}-${tag}.jpg` } : {}) });
  await info.attach(tag, { body, contentType: 'image/jpeg' });
};

async function drive(page: Page, info: TestInfo, tag: string) {
  const tu = page.getByTestId('tutorial');
  await expect(tu).toBeVisible();
  await expect(tu).toHaveAttribute('data-status', 'playing', { timeout: 25_000 });
  await expect(tu).toContainText(/voice is not available/);
  const t0 = await page.getByTestId('tutorial-time').innerText();
  await expect(page.getByTestId('tutorial-time')).not.toHaveText(t0, { timeout: 5000 }); // avanza
  await page.getByTestId('tutorial-play').click();
  await expect(tu).toHaveAttribute('data-status', 'paused');

  const vp = page.viewportSize()!;
  for (const id of ['tutorial-close', 'tutorial-restart', 'tutorial-play', 'tutorial-bar', 'tutorial-time', 'tutorial-caption']) {
    const b = (await page.getByTestId(id).boundingBox())!;
    expect(b.x, `${id} x`).toBeGreaterThanOrEqual(-1);
    expect(b.x + b.width, `${id} cabe a lo ancho`).toBeLessThanOrEqual(vp.width + 1);
    expect(b.y + b.height, `${id} cabe a lo alto`).toBeLessThanOrEqual(vp.height + 1);
  }
  const seg = page.locator('.tu-seg'), n = await seg.count();
  const go = async (i: number, k: number) => { const b = (await seg.nth(i).boundingBox())!; await page.mouse.click(b.x + b.width * k, b.y + b.height / 2); await page.mouse.move(2, 2); await page.waitForTimeout(120); };
  const steps: string[] = [];
  for (let i = 0; i < n; i++) {
    for (const k of [0.45, 0.88]) {
      await go(i, k);
      if (k > 0.5) steps.push((await tu.getAttribute('data-step'))!);
      await shot(page, info, `${tag}-${String(i).padStart(2, '0')}-${Math.round(k * 100)}`);
    }
  }
  expect(new Set(steps).size, 'cada tramo de la barra es un paso').toBe(n);
  // hacia atrás con la barra y con el teclado
  await go(1, 0.5);
  expect(await tu.getAttribute('data-step')).toBe(steps[1]);
  await page.getByTestId('tutorial-bar').focus();
  await page.keyboard.press('Home');
  await expect(page.getByTestId('tutorial-time')).toHaveText(/^0:00/);
  // reiniciar desde el final
  await go(n - 1, 0.6);
  await page.getByTestId('tutorial-restart').click();
  await expect(tu).toHaveAttribute('data-step', steps[0]!);
  await expect(tu).toHaveAttribute('data-status', 'playing', { timeout: 25_000 });
  await page.getByTestId('tutorial-close').click();
  await expect(tu).toHaveCount(0);
}

const truths = (q = '') => async ({ page }: { page: Page }, info: TestInfo) => {
  test.setTimeout(180_000);
  const errors = await guard(page);
  await open(page, `/truths/tutorial${q}`);
  await drive(page, info, `truths${q.replace(/\W+/g, '-')}`);
  await expect(page).toHaveURL(/\/truths$/);
  await expectHealthy(page, errors);
};
/** `teams`: lo que manda el juego cuando el docente juega con equipos (sin sesión el juego abre en modo individual). */
const tgtbt = (teams?: string[]) => async ({ page }: { page: Page }, info: TestInfo) => {
  test.setTimeout(180_000);
  const errors = await guard(page);
  await open(page, '/play/too-good-to-be-true');
  const game = page.frameLocator('iframe').first();
  const btn = game.locator('[data-act="tutorial"]');
  await expect(btn).toBeVisible();
  await expect(page.getByTestId('tutorial'), 'no se abre solo').toHaveCount(0);
  await shot(page, info, 'tgtbt-button');
  if (teams) await game.locator('body').evaluate((_, t) => window.parent.postMessage({ source: 'ecyr-game', v: 1, type: 'tutorial', slug: 'too-good-to-be-true', teams: t, boards: 3, fakes: 3, next: 5, solo: false }, location.origin), teams);
  else await btn.click();
  await drive(page, info, teams ? `tgtbt${teams.length}` : 'tgtbt');
  await expect(btn).toBeVisible();
  await expectHealthy(page, errors);
};

/**
 * La voz y el dibujo van juntos. Se dejan grabaciones de duración conocida en la caché de voces del navegador
 * (donde la app guarda las de Ava) y se mira en qué segundo de cada una arranca el sonido al mover la barra.
 */
test('la barra mueve la voz al mismo punto que el dibujo', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await guard(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __starts: { when: number; now: number; offset: number; dur: number }[] };
    w.__starts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when = 0, offset = 0) {
      w.__starts.push({ when, now: this.context.currentTime, offset, dur: this.buffer?.duration ?? 0 });
      start.call(this, when, offset);
    };
  });
  await open(page, '/truths/tutorial');
  const says = await page.locator('.tu-cap p').evaluateAll((e) => e.map((x) => x.textContent ?? ''));
  const VOICE = 1.2, PRE = 0.2, POST = 0.8; // como las de Microsoft: silencio, voz y un silencio largo al final
  await page.evaluate(async ({ texts, voice, pre, post }) => {
    const cache = await caches.open('ecyr-tts-v1');
    for (const text of texts) for (const how of ['0', '5|8Hz', '2|5Hz', '-5|-6Hz']) {
      const rate = 8000, n = Math.round((pre + voice + post) * rate), b = new DataView(new ArrayBuffer(44 + n * 2));
      const str = (o: number, s: string) => [...s].forEach((c, k) => b.setUint8(o + k, c.charCodeAt(0)));
      str(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
      b.setUint32(24, rate, true); b.setUint32(28, rate * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); str(36, 'data'); b.setUint32(40, n * 2, true);
      for (let k = Math.round(pre * rate); k < (pre + voice) * rate; k++) b.setInt16(44 + k * 2, 6000 * Math.sin(k / 4), true);
      const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`en-US-AvaMultilingualNeural|${how}|${text}`));
      const hash = [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
      await cache.put(new Request(`${location.origin}/__tts-cache/${hash}.mp3`), new Response(new Blob([b.buffer])));
    }
  }, { texts: says, voice: VOICE, pre: PRE, post: POST });

  await page.reload();
  const tu = page.getByTestId('tutorial');
  await expect(tu).toContainText('Voice: Ava (Microsoft)', { timeout: 20_000 });
  if ((await tu.getAttribute('data-status')) !== 'playing') await page.getByTestId('tutorial-play').click(); // sin toque previo, el navegador espera uno
  await expect(tu).toHaveAttribute('data-status', 'playing');
  await page.getByTestId('tutorial-play').click();
  await page.keyboard.press('Home');
  const starts = () => page.evaluate(() => { const w = window as unknown as { __starts: { when: number; now: number; offset: number; dur: number }[] }; const s = w.__starts; w.__starts = []; return s; });
  await starts();
  await page.getByTestId('tutorial-play').click();
  expect((await starts()).length, 'todas las frases quedan programadas').toBe(says.length);

  // a mitad de un paso, mientras suena: la frase de ese paso arranca en el segundo que toca
  const bar = (await page.locator('.tu-track').boundingBox())!, seg = (await page.locator('.tu-seg').nth(5).boundingBox())!;
  const total = Number(await page.getByTestId('tutorial-bar').getAttribute('aria-valuemax'));
  await page.mouse.click(seg.x + seg.width * 0.4, seg.y + seg.height / 2);
  await expect(tu).toHaveAttribute('data-step', 'vote');
  await expect(tu).toHaveAttribute('data-status', 'playing');
  const after = await starts(), first = after[0]!;
  // el paso «vote»: 0,1 s + tres frases con 0,16 s entre ellas + 0,32 s; el 40 % cae en la segunda frase
  const said = VOICE + 0.14, second = 0.1 + said + 0.16, stepLen = 0.1 + said * 3 + 0.16 * 2 + 0.32;
  expect(Math.abs(first.offset - (PRE - 0.04 + stepLen * 0.4 - second)), 'la voz entra donde quedó la barra').toBeLessThan(0.2);
  expect(first.when - first.now).toBeLessThan(0.05);
  const heard = await page.locator('.tu-cap p').evaluateAll((e) => e.findIndex((x) => x.getAttribute('data-testid') === 'tutorial-caption'));
  expect(after.length, 'y siguen las demás').toBe(says.length - heard);
  expect(after[1]!.when - first.when, 'la siguiente entra al acabar la voz, sin el silencio de la grabación').toBeCloseTo(PRE - 0.04 + said - first.offset + 0.16, 1);
  expect(total).toBeGreaterThan(30);
  // el reloj del dibujo es el de la voz
  const pos = async () => page.locator('.tu-knob').evaluate((e, b) => (e.getBoundingClientRect().x + 14 - b.x) / b.width, bar);
  const p0 = await pos(), c0 = await page.evaluate(() => performance.now());
  await page.waitForTimeout(1500);
  const p1 = await pos(), c1 = await page.evaluate(() => performance.now());
  expect(Math.abs((p1 - p0) * total - (c1 - c0) / 1000), 'avanza a la velocidad de la voz').toBeLessThan(0.4);
  await page.getByTestId('tutorial-play').click();
  await expect(tu).toHaveAttribute('data-status', 'paused');
  await page.getByTestId('tutorial-restart').click();
  await expect(tu).toHaveAttribute('data-step', 'truths');
  await expectHealthy(page, errors);
});

test('tutorial de Two Truths', truths());
test('tutorial de Two Truths con 4 verdades y 2 mentiras', truths('?truths=4&lies=2'));
test('tutorial de Too Good to Be True', tgtbt());
test('tutorial de Too Good to Be True con equipos', tgtbt(['Tigers', 'Dragons']));
test('tutorial de Two Truths en el proyector @projector', truths());
test('tutorial de Two Truths con 6 verdades y 3 mentiras en el proyector @projector', truths('?truths=6&lies=3'));
test('tutorial de Too Good to Be True en el proyector @projector', tgtbt(['Tigers', 'Dragons', 'Los Compadres']));
