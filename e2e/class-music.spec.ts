import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { guard } from './helpers';

/**
 * Música y efectos de los juegos de clase: se anota cada sonido que el juego programa (qué archivo, en qué instante se
 * oye y desde qué segundo) y se compara con lo que pasa en la pantalla: la rueda, la cuenta y los golpes.
 */
interface Snd { u: string; at: number; off: number; loop: boolean }
declare global { interface Window { __snd: Snd[]; __marks: Record<string, number> } }
async function ears(page: Page) {
  await page.addInitScript(() => {
    window.__snd = []; window.__marks = {};
    const ab = Response.prototype.arrayBuffer; Response.prototype.arrayBuffer = async function () { const b = await ab.call(this); (b as unknown as { u: string }).u = this.url; return b; };
    for (const C of [BaseAudioContext]) { const d = C.prototype.decodeAudioData; C.prototype.decodeAudioData = async function (this: BaseAudioContext, b: ArrayBuffer) { const u = (b as unknown as { u: string }).u, r = await d.call(this, b); (r as unknown as { u: string }).u = u; return r; } as typeof d; }
    const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (t = 0, off = 0, len?: number) {
      const c = this.context as AudioContext, u = ((this.buffer as unknown as { u?: string })?.u ?? '').split('/').pop() ?? '';
      if (u) window.__snd.push({ u, at: performance.now() + (t - c.currentTime + (c.outputLatency || c.baseLatency || 0)) * 1000, off, loop: this.loop });
      return len === undefined ? s.call(this, t, off) : s.call(this, t, off, len);
    };
  });
}
type Frame = { evaluate: Page['evaluate'] };
const heard = (f: Frame) => f.evaluate(() => window.__snd.map((x) => ({ ...x })));
const lastOf = async (f: Frame, re: RegExp) => (await heard(f)).filter((x) => re.test(x.u)).pop();
/** Espera a que suene (o quede programado) un archivo. */
const waitFor = async (f: Frame, re: RegExp, after = 0) => { await expect.poll(async () => (await heard(f)).some((x) => re.test(x.u) && x.at > after), { timeout: 25_000 }).toBe(true); return (await heard(f)).filter((x) => re.test(x.u) && x.at > after).pop()!; };
/** Una sesión de docente de mentira, sin servidor: Bingo y Clue Hunt solo abren para docentes. */
async function asTeacher(page: Page) {
  const id = '00000000-0000-4000-8000-000000000001', exp = Math.floor(Date.now() / 1000) + 36_000, b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const user = { id, aud: 'authenticated', role: 'authenticated', email: 'docente@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.x`, refresh_token: 'x', token_type: 'bearer', expires_in: 36_000, expires_at: exp, user };
  await page.route(/supabase\.co\/rest\/v1\/profiles/, (r) => { const row = { id, email: user.email, full_name: 'Docente', role: 'teacher', teacher_id: null, class_code: 'TEST' }; return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(/pgrst\.object/.test(r.request().headers().accept ?? '') ? row : [row]) }); });
  await page.addInitScript((s) => { for (const k of ['sb-eecqfbxisquimaowhbmg-auth-token']) localStorage.setItem(k, s); }, JSON.stringify(session));
}
const now = (f: Frame) => f.evaluate(() => performance.now());
/** El instante en que se cumple algo en la página, cuadro a cuadro. */
const moment = (f: Frame, js: string, max = 30_000) => f.evaluate(([src, m]) => new Promise<number>((r) => { const fn = new Function(`return (${src})`) as () => unknown, t0 = performance.now(); const go = () => { if (fn()) r(performance.now()); else if (performance.now() - t0 > (m as number)) r(-1); else requestAnimationFrame(go); }; go(); }), [js, max] as const);
const only = (info: TestInfo) => test.skip(info.project.name !== 'desktop', 'el reloj es el mismo en cualquier pantalla');

test('Phrasal Verb Roulette: la rueda para en el golpe y la cuenta termina en cero', async ({ page }, info) => {
  only(info); test.setTimeout(120_000); const errors = await guard(page); await ears(page);
  await page.goto('/roulette'); await page.waitForTimeout(1500); await page.mouse.click(5, 5);
  await waitFor(page, /^theme/);
  const e = await page.evaluate(() => { const f = (window as unknown as { __pvr?: unknown }).__pvr; return !!f; });
  expect(e).toBe(true);
  await page.evaluate(() => { const g = (window as unknown as { __pvr: { setState(s: unknown): void; startGame(): void; state: { students: unknown[] } } }).__pvr; g.setState({ front: false, students: ['Ana', 'Beto', 'Caro'].map((name) => ({ name, score: 0, aids: 3, team: 0 })) }); g.startGame(); });
  await waitFor(page, /^board/);
  await page.waitForTimeout(400);
  const n = (await heard(page)).length;
  // se sigue la rueda cuadro a cuadro: cuándo pasa cada raya bajo la flecha
  const track = await page.evaluate(() => new Promise<{ t0: number; cross: number[]; card: number }>((res) => {
    const g = (window as unknown as { __pvr: { spin(): void; state: { segments: unknown[]; card: unknown } } }).__pvr, k = 360 / g.state.segments.length;
    const el = document.querySelector('.pvr-wheel svg')!.parentElement!; const ang = () => { const m = new DOMMatrix(getComputedStyle(el).transform); return (Math.atan2(m.b, m.a) * 180) / Math.PI; };
    let turns = 0, last = ang(), total = last; const cross: number[] = []; const t0 = performance.now(); g.spin();
    const go = () => { const t = performance.now(), a = ang(); let d = a - last; while (d < -180) d += 360; while (d > 180) d -= 360; const was = total; total += d; last = a; turns++;
      for (let b = Math.floor(was / k) + 1; b * k <= total + 1e-6; b++) cross.push(t);
      if (g.state.card || t - t0 > 9000) res({ t0, cross, card: t }); else requestAnimationFrame(go); };
    requestAnimationFrame(go);
  }));
  const spin = (await heard(page)).slice(n).find((x) => /^sheet/.test(x.u))!, land = spin.at + 4000, pins = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1].map((p) => land + p * (1000 / 3)), seen = track.cross.slice(-10);
  console.log('roulette pins ms', seen.map((t, i) => Math.round(t - pins[i]!)).join(' '), 'card', Math.round(track.card - land));
  seen.forEach((t, i) => expect(Math.abs(t - pins[i]!)).toBeLessThan(70));
  expect(Math.abs(track.card - land)).toBeLessThan(220);
  await waitFor(page, /^think/);
  await page.evaluate(() => { const g = (window as unknown as { __pvr: { setState(s: unknown): void; toggleTimer(): void } }).__pvr; g.setState({ time: 7 }); g.toggleTimer(); });
  const h = await waitFor(page, /^hurry/), zero = await moment(page, 'window.__pvr.state.time === 0');
  console.log('roulette zero', Math.round(zero - (h.at + 5000))); expect(Math.abs(zero - (h.at + 5000))).toBeLessThan(90);
  await page.evaluate(() => (window as unknown as { __pvr: { goPodium(): void } }).__pvr.goPodium());
  await waitFor(page, /^results/); const p = await waitFor(page, /^prize/), shown = await moment(page, "window.__pvr.state.endPhase === 'prize'");
  console.log('roulette prize', Math.round(shown - (p.at + 4000 / 3))); expect(Math.abs(shown - (p.at + 4000 / 3))).toBeLessThan(120);
  expect(errors).toEqual([]);
});

test('Border Hop: su música suena desde el menú', async ({ page }, info) => {
  only(info); test.setTimeout(90_000); const errors = await guard(page); await ears(page);
  await page.addInitScript(() => localStorage.setItem('events:music', '1'));
  await page.goto('/border-hop'); await page.waitForTimeout(2500); await page.mouse.click(5, 400);
  await waitFor(page, /^theme/);
  expect(errors).toEqual([]);
});

test('Bingo clásico: la carta elegida para en el golpe de la música', async ({ page }, info) => {
  only(info); test.setTimeout(120_000); const errors = await guard(page); await ears(page); await asTeacher(page);
  await page.addInitScript(() => localStorage.setItem('bingo:host:travel-a1', JSON.stringify({ code: 'TEST', set: {}, phase: 'live', called: [], current: null, calledAt: 0, revealed: false, players: [], winners: [], winQueue: [], winner: null, lastCallAt: 0 })));
  await page.goto('/bingo/travel-a1/classic'); await page.waitForTimeout(2500);
  test.skip(await page.getByText('The live server is not configured').count() > 0, 'sin servidor en vivo');
  await page.mouse.click(5, 300); await waitFor(page, /^calm/);
  const n = (await heard(page)).length; await page.keyboard.press('a');
  const cross = await page.evaluate(() => new Promise<number[]>((res) => { const out: number[] = []; let k = ''; const t0 = performance.now(); const go = () => { const c = document.querySelector('.center[data-k]') as HTMLElement | null; if (c && c.dataset.k !== k) { k = c.dataset.k!; out.push(performance.now()); } if (document.querySelector('.center.hit') || performance.now() - t0 > 15_000) { out.push(performance.now()); res(out); } else requestAnimationFrame(go); }; go(); }));
  const spin = (await heard(page)).slice(n).find((x) => /^sheet/.test(x.u))!, beat = 60_000 / 116, land = spin.at + 12 * beat, pins = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1].map((p) => land + p * beat), seen = cross.slice(-11);
  console.log('bingo pins ms', seen.slice(0, 10).map((t, i) => Math.round(t - pins[i]!)).join(' '), 'land', Math.round(seen[10]! - land));
  // sin tarjeta gráfica algún cuadro llega tarde: cuenta la mitad de los pines, y el golpe final
  expect(seen.slice(0, 10).map((t, i) => Math.abs(t - pins[i]!)).sort((x, y) => x - y)[5]!).toBeLessThan(60); expect(Math.abs(seen[10]! - land)).toBeLessThan(110);
  await expect(page.locator('.cl-rv-ov')).toBeVisible({ timeout: 5000 }); expect(errors).toEqual([]);
});

test('Two Truths: la esfera estalla en el golpe y la votación termina en cero', async ({ page }, info) => {
  only(info); test.setTimeout(120_000); const errors = await guard(page); await ears(page); await asTeacher(page);
  // un servidor en vivo de mentira, con dos estudiantes y las frases de uno
  await page.routeWebSocket(/\/room\//, (ws) => { const say = (f: string, d: unknown) => ws.send(JSON.stringify({ f, d })); let sent = false;
    ws.onMessage((m) => { const d = JSON.parse(String(m)) as { d?: { k?: string; st?: { ph?: string } } }; if (!sent && /"write"/.test(JSON.stringify(d))) { sent = true; say('p1', { k: 'send', seq: 1, truths: ['I have two dogs', 'I play the guitar'], lies: ['I have five brothers'] }); } });
    setTimeout(() => { say('p1', { k: 'hi', name: 'Ana' }); say('p2', { k: 'hi', name: 'Beto' }); }, 300); });
  await page.goto('/truths/host'); await page.getByRole('button', { name: '20s' }).click(); await waitFor(page, /^theme/);
  await page.getByRole('button', { name: /Start writing|Empezar a escribir/ }).click(); await waitFor(page, /^write/);
  await page.getByRole('button', { name: /Light up the sphere|Encender la esfera/ }).click();
  const is = (ph: string) => `JSON.parse(localStorage.getItem('truths:host')).phase === '${ph}'`;
  const voting = await moment(page, is('vote')), v = await waitFor(page, /^vote/), h = await waitFor(page, /^hurry/);
  console.log('truths burst', Math.round(voting - v.at)); expect(Math.abs(voting - v.at)).toBeLessThan(120);
  // sin tarjeta gráfica la esfera en 3D tarda en dibujarse: se mide cuándo cambia el juego y se descuenta un cuadro
  await page.waitForTimeout(Math.max(0, h.at + 8500 - await now(page)));
  const z = await page.evaluate(() => new Promise<{ at: number; frame: number }>((r) => { const set = Storage.prototype.setItem; let last = performance.now(), frame = 0, done = false; const go = () => { const t = performance.now(); frame = Math.max(frame, t - last); last = t; if (!done) requestAnimationFrame(go); }; requestAnimationFrame(go);
    Storage.prototype.setItem = function (k: string, v: string) { set.call(this, k, v); if (!done && k === 'truths:host' && JSON.parse(v).phase === 'reveal') { done = true; r({ at: performance.now(), frame: Math.max(frame, performance.now() - last) }); } }; }));
  console.log('truths zero', Math.round(z.at - (h.at + 10_000)), 'longest frame', Math.round(z.frame)); expect(z.at - (h.at + 10_000)).toBeGreaterThan(-60); expect(z.at - (h.at + 10_000)).toBeLessThan(80 + z.frame);
  await waitFor(page, /^reveal/); await moment(page, is('podium')); await waitFor(page, /^podium/); expect(errors).toEqual([]);
});

test('Bingo y Clue Hunt: la sala abre con su música', async ({ page }, info) => {
  only(info); test.setTimeout(90_000); const errors = await guard(page); await ears(page); await asTeacher(page);
  await page.goto('/bingo/diwali-a1/host'); await expect(page.getByTestId('music-btn')).toBeVisible({ timeout: 20_000 }); await page.mouse.click(5, 300); await waitFor(page, /^theme/);
  await page.getByTestId('track-btn').click(); await page.waitForTimeout(1500);
  for (const p of ['short-circuit-a1', 'diwali-a1']) { await page.goto(`/hunt/${p}/host`); const b = page.getByRole('button', { name: /^Music/ }); await expect(b).toBeVisible({ timeout: 20_000 }); await b.click(); await waitFor(page, /^theme/); }
  expect(errors).toEqual([]);
});

const frame = async (page: Page, path: string, f?: string) => { const errors = await guard(page); await ears(page); await page.goto(path); await page.waitForTimeout(900); await page.mouse.click(f ? 3 : 4, 300); return errors; };

test('Would You Rather: la cuenta cae en FREEZE y el nombre elegido en el golpe', async ({ page }, info) => {
  only(info); test.setTimeout(90_000); const errors = await frame(page, '/modules/would-you-rather/would-you-rather-arena.html');
  await waitFor(page, /^theme/);
  const g = 'window.__wyr';
  await page.evaluate(() => { const c = (window as unknown as { __wyr: { setState(s: unknown): void; confirmLevels(): void } }).__wyr; c.setState({ levels: ['A1'] }); });
  await page.evaluate(`${g}.confirmLevels()`); await page.waitForTimeout(1200); await page.evaluate(`${g}.startWithCats()`); await page.waitForTimeout(1800);
  await waitFor(page, /^think/); await page.evaluate(`${g}.main()`);
  const h = await waitFor(page, /^hurry/), zero = await moment(page, `${g}.state.phase === 'freeze'`);
  console.log('wyr freeze', Math.round(zero - (h.at + 5000))); expect(Math.abs(zero - (h.at + 5000))).toBeLessThan(90);
  await waitFor(page, /^talk/);
  // una pausa a mitad de la cuenta: al volver, sigue terminando en cero
  await page.waitForTimeout(700); await page.evaluate(`${g}.repeat()`); await page.waitForTimeout(1700); await page.evaluate(`${g}.repeat()`); await page.waitForTimeout(900); const t = await now(page); await page.evaluate(`${g}.repeat()`);
  const h2 = await waitFor(page, /^hurry/, t - 20), z2 = await moment(page, `${g}.state.phase === 'freeze'`), end2 = h2.at + 5000 - (h2.off - 0.25) * 1000;
  console.log('wyr after pause', Math.round(z2 - end2)); expect(Math.abs(z2 - end2)).toBeLessThan(110); expect(z2 - t).toBeGreaterThan(2500);
  await page.evaluate(`${g}.setState({ roster: ['Ana','Beto','Caro','Dani'] })`); await page.waitForTimeout(100); const n = (await heard(page)).length; await page.evaluate(`${g}.spin()`);
  const done = await moment(page, `${g}.state.chosen`), spin = (await heard(page)).slice(n).find((x) => /^sheet/.test(x.u))!;
  console.log('wyr spin', Math.round(done - (spin.at + 2000))); expect(Math.abs(done - (spin.at + 2000))).toBeLessThan(110);
  expect(errors).toEqual([]);
});

test('Too Good to Be True: el turno termina con la música', async ({ page }, info) => {
  only(info); test.setTimeout(90_000); const errors = await frame(page, '/modules/two-truths/too-good-to-be-true.html');
  await waitFor(page, /^theme/); await page.locator('[data-act="start"]').click();
  await expect(page.locator('[data-tm="toggle"]')).toBeVisible({ timeout: 15_000 }); await waitFor(page, /^play/);
  const who = await page.locator('.tmr').count(); expect(who).toBeGreaterThan(0);
  await page.locator('[data-tm="toggle"]').click();
  const h = await waitFor(page, /^hurry/); const zero = await moment(page, "document.querySelector('#tgtmr.idle')", 25_000);
  console.log('tgtbt zero', Math.round(zero - (h.at + 5000))); expect(Math.abs(zero - (h.at + 5000))).toBeLessThan(110);
  // con «sin respuesta = −50», el aviso y su golpe caen en el mismo cero
  await page.locator('[data-tog="late"]').first().click(); await page.waitForTimeout(400); const t = await now(page); await page.locator('[data-tm="toggle"]').click();
  const h2 = await waitFor(page, /^hurry/, t), up = await moment(page, "document.querySelector('.tup')", 25_000), hit = (await heard(page)).filter((x) => /^sheet/.test(x.u) && Math.abs(x.off - 18) < 1).pop()!;
  console.log('tgtbt −50', Math.round(up - (h2.at + 5000)), Math.round(hit.at - (h2.at + 5000))); expect(Math.abs(up - (h2.at + 5000))).toBeLessThan(110); expect(Math.abs(hit.at - (h2.at + 5000))).toBeLessThan(130);
  await page.locator('[data-card]').first().click(); await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test('Fast Match: GO cae en el golpe y los últimos diez segundos terminan en cero', async ({ page }, info) => {
  only(info); test.setTimeout(130_000); const errors = await frame(page, '/modules/fast-match/index.html');
  await waitFor(page, /^theme/); await page.locator('#startBtn').click();
  const [p, go] = await Promise.all([waitFor(page, /^play1/), moment(page, "document.querySelectorAll('#opts button').length === 4")]);
  console.log('fast go', Math.round(go - p.at)); expect(Math.abs(go - p.at)).toBeLessThan(120);
  const h = await waitFor(page, /^hurry/), t0 = await now(page); expect(h.at - p.at).toBeGreaterThan(49_000); expect(h.at - p.at).toBeLessThan(51_000);
  await page.waitForTimeout(Math.max(0, h.at - t0));
  const zero = await moment(page, "!document.querySelector('#end').hidden", 20_000);
  console.log('fast zero', Math.round(zero - (h.at + 10_000))); expect(Math.abs(zero - (h.at + 10_000))).toBeLessThan(120);
  expect(errors).toEqual([]);
});

for (const [slug, cue, play] of [['word-rain', /^rain1/, async (p: Page) => { await p.keyboard.type('zzz'); await p.keyboard.press('Enter'); }], ['sentence-builder', /^play/, async (p: Page) => { for (let i = 0; i < 3; i++) await p.locator('#bank .tile:not(.used)').first().click(); }], ['spelling-bee', /^play/, async (p: Page) => { await p.locator('#input').fill('x'); await p.keyboard.press('Enter'); }]] as const) {
  test(`${slug}: música del menú, música de la partida y efectos a compás`, async ({ page }, info) => {
    test.setTimeout(60_000); const errors = await frame(page, `/modules/${slug}/index.html`);
    await waitFor(page, /^theme/); await page.locator('#startBtn').click(); const p = await waitFor(page, cue);
    await page.waitForTimeout(2600); const n = (await heard(page)).length; await play(page); await page.waitForTimeout(500);
    const fx = (await heard(page)).slice(n).filter((x) => /^sheet/.test(x.u)); expect(fx.length).toBeGreaterThan(0);
    // cada efecto cae en una semicorchea de la música (125 ms). Un toque que llega hasta 45 ms después de ella suena
    // enseguida (más lo que tarda la tarjeta de sonido); nunca suena antes
    const late = fx.map((x) => ((x.at - p.at + 10) % 125 + 125) % 125 - 10); console.log(slug, info.project.name, 'fx ms after the beat', late.map((e) => Math.round(e)).join(' '));
    late.forEach((e) => expect(e).toBeLessThan(95));
    await page.locator('#muteBtn').click(); await page.waitForTimeout(200); await page.locator('#muteBtn').click(); expect(errors).toEqual([]);
  });
}

test('sin los archivos, cada juego vuelve a sus primeros sonidos', async ({ page }, info) => {
  only(info); const errors = await guard(page); await page.route(/\/audio\/(too-good|word-rain|would-you-rather)\//, (r) => r.abort());
  await page.addInitScript(() => { const w = window as unknown as { __osc: number }; w.__osc = 0; const s = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (t?: number) { w.__osc++; return s.call(this, t); }; });
  await page.goto('/modules/two-truths/too-good-to-be-true.html'); await page.waitForTimeout(1200); await page.mouse.click(4, 300);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __osc: number }).__osc), { timeout: 10_000 }).toBeGreaterThan(5);
  await page.goto('/modules/word-rain/index.html'); await page.waitForTimeout(900); await page.locator('#startBtn').click(); await page.waitForTimeout(600); await page.keyboard.type('zzz'); await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => (window as unknown as { __osc: number }).__osc)).toBeGreaterThan(0); expect(errors).toEqual([]);
});
