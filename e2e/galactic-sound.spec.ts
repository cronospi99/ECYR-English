import { test, expect, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { guard } from './helpers';

/**
 * Sonido de Star Galactic Trivia: la música y los efectos salen en su momento exacto. Se graba lo que suena de verdad
 * (la salida del juego) y se compara con el reloj, el suspenso y la rueda.
 */
type Entry = { name: string; t: number; played?: boolean; due?: number };
type Audio = { log: Entry[]; state(): { ready: string[]; failed: boolean; unlocked: boolean; scene: string; playing: string | null; ctx: string; time: number; skew: number[]; latency: number }; context(): AudioContext; output(): AudioNode };
type Card = { id: string; used: boolean; isTrap: boolean };
type Game = { props: Record<string, unknown>; state: { cards: Card[]; phase: string | null; timer: number; t1: { score: number }; wagerAmount: number }; setState: (s: unknown) => void; _trapIv: number };
declare global { interface Window { SGTAudio: Audio; __rec: { on: boolean; b: Float32Array[]; t: number[] } } }

const game = `window.__sgt`;
const snd = (page: Page) => page.evaluate(() => window.SGTAudio.state());
const log = (page: Page) => page.evaluate(() => window.SGTAudio.log.map((e) => ({ ...e })));
const last = (l: Entry[], name: string) => l.filter((e) => e.name === name).pop()!;

/** Nivel (dB) de lo grabado entre dos instantes del reloj de audio. */
const levelAt = (page: Page, from: number, to: number) => page.evaluate(([a, b]) => {
  const r = window.__rec, sr = window.SGTAudio.context().sampleRate; let s = 0, c = 0; // cada bloque guarda su hora: si el equipo se atrasa, no se corre la cuenta
  r.b.forEach((x, k) => { if (r.t[k] > b || r.t[k] + x.length / sr < a) return; for (let i = 0; i < x.length; i++) { const t = r.t[k] + i / sr; if (t >= a && t < b) { s += x[i] * x[i]; c++; } } });
  return c ? 10 * Math.log10(s / c + 1e-12) : NaN;
}, [from, to]);

async function record(page: Page) {
  await page.evaluate(() => {
    const c = window.SGTAudio.context(), p = c.createScriptProcessor(2048, 2, 1), r = (window.__rec = { on: true, b: [] as Float32Array[], t: [] as number[] });
    p.onaudioprocess = (e) => { if (!r.on) return; r.t.push(e.playbackTime - 2048 / c.sampleRate); const l = e.inputBuffer.getChannelData(0), q = e.inputBuffer.getChannelData(1), m = new Float32Array(l.length); for (let i = 0; i < l.length; i++) m[i] = (l[i] + q[i]) / 2; r.b.push(m); };
    window.SGTAudio.output().connect(p); p.connect(c.destination);
  });
}
async function saveWav(page: Page, path: string) {
  const { b64, sr } = await page.evaluate(() => { const r = window.__rec, n = r.b.length * 2048, o = new Int16Array(n); r.on = false; r.b.forEach((x, k) => x.forEach((v, i) => { o[k * 2048 + i] = Math.max(-1, Math.min(1, v)) * 32767; })); const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { b64: btoa(s), sr: window.SGTAudio.context().sampleRate }; });
  const d = Buffer.from(b64, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  writeFileSync(path, Buffer.concat([h, d]));
}
const openCard = async (page: Page, trap: boolean) => {
  const id = await page.evaluate((t) => (window as unknown as { __sgt: Game }).__sgt.state.cards.find((c) => !c.used && c.isTrap === t)!.id, trap);
  await page.locator(`[data-cell="${id}"] .sgt-tile`).click({ force: true });
  await expect(page.locator('.sgq-panel')).toBeVisible({ timeout: 30_000 });
};

for (const gfx of ['off', 'low']) test(`Star Galactic Trivia: sonido a compás (gráficos ${gfx})`, async ({ page }, info) => {
  test.setTimeout(180_000);
  const errors = await guard(page), late = gfx === 'low' ? 2 : 0.12; // el 3D sin tarjeta gráfica atrasa toda la página: ahí solo se revisa el orden
  if (gfx === 'low') await page.setViewportSize({ width: 640, height: 400 });
  await page.goto(`/modules/jeopardy/star-medic-jeopardy.html?gfx=${gfx}`);
  await expect(page.locator('.sg-enter')).toBeVisible({ timeout: 30_000 });
  await expect.poll(async () => (await snd(page)).ready.length, { timeout: 60_000 }).toBe(6);
  const s0 = await snd(page);
  console.log('sound', info.project.name, JSON.stringify(s0));
  expect(s0.failed).toBe(false);
  s0.skew.forEach((k) => expect(Math.abs(k)).toBeLessThan(0.09));
  await page.evaluate(`clearInterval(${game}._trapIv); ${game}.dur = () => 8`);

  // portada: suena tras el primer toque; al entrar, la fanfarria y luego el tema
  await page.mouse.click(8, 300);
  await expect.poll(async () => (await snd(page)).playing, { timeout: 30_000 }).toBe('cover');
  await record(page);
  await page.waitForTimeout(700);
  await page.locator('.sg-enter').click({ force: true });
  await expect(page.locator('.sg-front')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('.ecyr-veil')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('body.sgt-away')).toHaveCount(0, { timeout: 60_000 });
  expect((await snd(page)).playing).toBe('board');

  // pregunta: la cuenta final termina justo cuando se acaba el tiempo
  await openCard(page, false);
  await expect.poll(() => page.evaluate(`${game}.state.timeUp`), { timeout: 40_000 }).toBe(true);
  let l = await log(page);
  const think = last(l, 'scene:think'), up = last(l, 'timeup');
  console.log('clock vs music (ms)', ((up.t - think.t - 8) * 1000).toFixed(1));
  expect(Math.abs(up.t - think.t - 8)).toBeLessThan(late);

  // suspenso: sube, calla antes de la respuesta y la respuesta entra con fuerza
  await page.waitForTimeout(600);
  await page.getByText('REVEAL ANSWER').click();
  await expect(page.locator('.sgq-a[data-s="open"]')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(900);
  l = await log(page);
  const roll = last(l, 'drumroll'), burst = last(l, 'burst');
  const [mid, gap, hit] = [await levelAt(page, roll.t + 0.7, roll.t + 1.2), await levelAt(page, roll.t + 1.37, Math.min(burst.t, roll.t + 1.5) - 0.05), await levelAt(page, burst.t + 0.03, burst.t + 0.33)];
  console.log('suspense dB', mid.toFixed(1), gap.toFixed(1), hit.toFixed(1), 'reveal after', (burst.t - roll.t).toFixed(3));
  // el 3D sin tarjeta gráfica hace que la grabación pierda pedazos (no el sonido): los niveles se miden con el tablero plano
  if (gfx === 'off') { expect(gap).toBeLessThan(-40); expect(mid).toBeGreaterThan(-35); expect(hit).toBeGreaterThan(-30); }
  await page.locator('.sgq-b.t1').click();
  await expect(page.locator('body.sgt-away')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('.sgq-panel')).toHaveCount(0, { timeout: 30_000 });

  // rueda: los clics se van separando y el resultado cae a los 4,5 s
  await page.evaluate(`${game}.setState({ active: 1, t1: { ...${game}.state.t1, score: 1000 } })`);
  await openCard(page, true);
  await page.waitForTimeout(2600);
  await page.evaluate(`${game}.chooseBet()`);
  await page.waitForTimeout(400);
  await page.evaluate(`${game}.spinTrapBet()`);
  await expect.poll(() => page.evaluate(`${game}.state.phase`), { timeout: 20_000 }).toBe('trapResult');
  await page.waitForTimeout(700);
  l = await log(page);
  const w = last(l, 'wheel'), res = l.filter((e) => e.name === 'wagerWin' || e.name === 'wagerLose').pop()!, pegs = l.filter((e) => e.name === 'spinTick' && e.t >= w.t).map((e) => +(e.t - w.t).toFixed(3));
  console.log('wheel result at', (res.t - w.t).toFixed(3), 'clicks', pegs.length, pegs.join(' '));
  expect(Math.abs(res.t - w.t - 4.5)).toBeLessThan(late);
  expect(pegs.length).toBeGreaterThan(5); expect(pegs[0]).toBeGreaterThan(0.45); expect(pegs[pegs.length - 1]).toBeLessThan(4.1);
  if (gfx === 'off') expect(pegs[pegs.length - 1] - pegs[pegs.length - 2]).toBeGreaterThan(2 * (pegs[2] - pegs[1]));
  await page.waitForTimeout(1500);

  // silencio: el botón lo apaga todo y al volver la música sigue
  await page.locator('#sgt-music').click(); // con la pregunta abierta: el botón queda al frente
  await expect(page.locator('#sgt-music')).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(1200);
  const t = (await snd(page)).time; if (gfx === 'off') expect(await levelAt(page, t - 0.5, t - 0.2)).toBeLessThan(-60);
  await page.locator('#sgt-music').click();
  await page.waitForTimeout(400);
  await saveWav(page, info.outputPath(`galactic-${gfx}-${info.project.name}.wav`));
  expect(errors, 'errores de JavaScript').toEqual([]);
});

test('Star Galactic Trivia: sin los archivos de música suena la banda anterior', async ({ page }) => {
  const errors = await guard(page);
  await page.route(/jeopardy\/audio\//, (r) => r.abort());
  await page.goto('/modules/jeopardy/star-medic-jeopardy.html?gfx=off');
  await expect.poll(async () => (await snd(page)).failed, { timeout: 30_000 }).toBe(true);
  await page.locator('.sg-enter').click({ force: true });
  await expect(page.locator('.sg-front')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('#sgt-music')).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { SGTClassic: { log: Entry[] } }).SGTClassic.log.some((e) => e.name === 'start' && e.played))).toBe(true);
  expect(errors, 'errores de JavaScript').toEqual([]);
});
