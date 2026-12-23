#!/usr/bin/env node
/**
 * Temporizador de Class Screen y del tablero en vivo: Restart en todos los estilos × estados × tamaños,
 * barra espaciadora, datos dañados, audio roto, plegado/minimizado y lo que reciben los teléfonos.
 * Uso: npm run dev -- --port 5401 && BASE=http://localhost:5401 [CHROME=/ruta] node scripts/test-class-timer.mjs
 * No sale a internet: Supabase se bloquea (HTTP) o se simula (realtime).
 */
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5401';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const STYLES = ['ring', 'pie', 'retro', 'atomic', 'tv', 'sand', 'candy', 'bomb', 'egg', 'rocket', 'balloon', 'popcorn'];

/** A page with the Class Screen of a (fake) teacher. */
async function open({ init, realtime } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|WebSocket/i.test(m.text())) errors.push(m.text()); });
  await page.route(/supabase\.co|workers\.dev|googleapis|gstatic/i, (r) => r.abort());
  await page.routeWebSocket(/supabase\.co|workers\.dev/, (ws) => ws.onMessage((raw) => realtime?.(ws, raw)));
  if (init) await page.addInitScript(init);
  await page.goto(`${BASE}/teacher/screen`);
  await page.waitForFunction(() => document.querySelector('#root')?.textContent?.includes('Teachers only'), null, { timeout: 60_000 });
  await page.evaluate(async () => {
    const { useAuth } = await import('/src/store/auth.ts');
    useAuth.setState({ ready: true, session: null, profile: { id: 't', role: 'teacher', full_name: 'T' } });
  });
  await page.waitForSelector('[aria-label=Tools]');
  await page.waitForSelector('.intro-panels', { state: 'hidden' }); // the boot intro covers the page at first
  await page.waitForFunction(() => !document.querySelector('.intro-panels')?.closest('body > *:not(#root)'));
  return { ctx, page, errors };
}

/** Puts timer widgets on the screen. `spec`: {id, w, h, min, data}; endIn (ms) becomes endAt. */
const put = (page, spec, scenes = 1) =>
  page.evaluate(async ({ spec, scenes }) => {
    const { useScreen } = await import('/src/features/screen/state.ts');
    const widgets = spec.map((s, i) => {
      const { endIn, ...data } = s.data;
      if (endIn) data.endAt = Date.now() + endIn;
      return { id: s.id, kind: 'timer', x: 200, y: 20, w: s.w ?? 420, h: s.h ?? 420, z: i + 1, min: s.min, data };
    });
    const extra = Array.from({ length: scenes - 1 }, (_, i) => ({ id: `e${i}`, bg: 'g:ocean', widgets: [] }));
    useScreen.setState({ scenes: [{ id: 's', bg: 'g:ocean', widgets }, ...extra], cur: 0, focused: null });
  }, { spec, scenes });
const get = (page, id) =>
  page.evaluate(async (id) => {
    const { useScreen } = await import('/src/features/screen/state.ts');
    const s = useScreen.getState();
    const w = s.scenes.flatMap((x) => x.widgets).find((x) => x.id === id);
    return { ...w.data, min: !!w.min, cur: s.cur };
  }, id);
const front = (page, id) =>
  page.evaluate(async (id) => {
    const { useScreen } = await import('/src/features/screen/state.ts');
    useScreen.getState().focus(id);
  }, id);
const timer = (page) => page.locator('[data-widget=timer]');

/* 1. Restart: every style × state × size, with a real click */
{
  const { ctx, page, errors } = await open();
  for (const [w, h] of [[340, 320], [280, 280], [280, 260], [420, 420]]) {
    for (const state of ['running', 'paused', 'done']) {
      const data = state === 'running' ? { endIn: 60_000 } : state === 'paused' ? { left: 30_000 } : { endIn: 300, left: 300 };
      await put(page, STYLES.map((style) => ({ id: `${style}-${state}-${w}x${h}`, w, h, data: { style, total: 60, volume: 'normal', ...data } })));
      await page.waitForTimeout(state === 'done' ? 700 : 150);
      const bad = [];
      for (const style of STYLES) {
        const id = `${style}-${state}-${w}x${h}`;
        await front(page, id);
        const sec = page.locator(`[data-widget=timer][style*="z-index: ${await page.evaluate(async (id) => (await import('/src/features/screen/state.ts')).useScreen.getState().scenes[0].widgets.find((x) => x.id === id).z, id)};"]`);
        const hidden = await sec.evaluate((el) =>
          [...el.querySelectorAll('button:not(:disabled)')]
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            })
            .map((b) => b.getAttribute('aria-label') || b.textContent),
        );
        if (hidden.length) bad.push(`${style}: covered ${hidden}`);
        const box = await sec.getByRole('button', { name: 'Restart', exact: true }).boundingBox();
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        const d = await get(page, id);
        if (d.endAt !== null || d.done || d.left !== 60_000 || (await sec.getByRole('button', { name: 'Up' }).count()) !== 4) bad.push(`${style}: Restart did nothing`);
      }
      ok(!bad.length, `[${w}x${h} ${state}] ${bad.join(' | ')}`);
    }
  }
  ok(!errors.length, `console errors (matrix): ${errors.slice(0, 3)}`);
  await ctx.close();
}

/* 2. Space, 00:00, damaged data */
{
  const { ctx, page, errors } = await open();
  await put(page, [{ id: 'a', data: { total: 60, left: 30_000 } }]);
  await front(page, 'a');
  await page.keyboard.down('Space');
  await page.keyboard.down('Space'); // auto-repeat while held
  await page.keyboard.up('Space');
  ok((await get(page, 'a')).endAt !== null, 'holding Space starts once (auto-repeat ignored)');
  await put(page, [{ id: 'b', data: { total: 60, left: 30_000 } }]);
  await timer(page).getByRole('button', { name: 'Start', exact: true }).click();
  await page.keyboard.press('Space'); // focus is on the button: one toggle (pause), not two
  ok((await get(page, 'b')).endAt === null, 'Space with a focused button toggles once');

  await put(page, [{ id: 'z', data: { total: 0, left: 0 } }]);
  ok(await timer(page).getByRole('button', { name: 'Start', exact: true }).isDisabled(), '00:00: Start is visibly disabled');

  await put(page, [{ id: 'bad', data: { total: 'abc', left: 'x', endAt: 'zzz', span: 'no', style: 'nope', sound: 'zz', volume: 7 } }]);
  await page.waitForTimeout(300);
  ok(!/NaN/.test(await timer(page).innerText()), 'damaged data never shows NaN');
  const start = timer(page).getByRole('button', { name: 'Start', exact: true });
  ok((await start.count()) === 1, 'damaged data: Start is offered');
  if (await start.count()) {
    await start.click();
    await page.waitForTimeout(200);
    ok((await get(page, 'bad')).endAt > Date.now(), 'damaged data: the timer starts');
    await timer(page).getByRole('button', { name: 'Restart' }).click();
    ok((await get(page, 'bad')).endAt === null, 'damaged data: Restart works');
  }

  /* 3. Minimised or on another screen when it ends: it still rings */
  await put(page, [{ id: 'm', min: true, data: { total: 60, endIn: 800 } }]);
  await page.waitForTimeout(2200);
  let d = await get(page, 'm');
  ok(d.done && !d.min && (await page.getByRole('button', { name: 'Stop alarm' }).count()) === 1, 'minimised timer comes back ringing');
  await put(page, [{ id: 'o', data: { total: 60, endIn: 800 } }], 2);
  await page.evaluate(async () => (await import('/src/features/screen/state.ts')).useScreen.getState().go(1));
  await page.waitForTimeout(2200);
  d = await get(page, 'o');
  ok(d.done && d.cur === 0 && (await page.getByRole('button', { name: 'Stop alarm' }).count()) === 1, 'timer of another screen rings and shows that screen');
  if (d.cur !== 0) await page.evaluate(async () => (await import('/src/features/screen/state.ts')).useScreen.getState().go(0));
  await timer(page).getByRole('button', { name: 'Restart' }).click();
  ok(!(await get(page, 'o')).done && (await page.getByRole('button', { name: 'Stop alarm' }).count()) === 0, 'Restart silences the alarm at once');
  ok(!errors.length, `console errors (keys/data/hidden): ${errors.slice(0, 3)}`);
  await ctx.close();
}

/* 4. Broken audio must never block the timer */
{
  const { ctx, page, errors } = await open({
    init: () => {
      AudioContext.prototype.createGain = () => { throw new Error('audio device lost'); };
    },
  });
  await put(page, [{ id: 'x', data: { total: 60, endIn: 500, style: 'bomb', sound: 'nuke' } }]);
  await page.waitForTimeout(1200);
  ok((await get(page, 'x')).done === true && (await timer(page).count()) === 1, 'broken audio: the countdown still ends');
  if (await timer(page).count()) {
    await timer(page).getByRole('button', { name: 'Add 60 seconds' }).click();
    ok((await get(page, 'x')).endAt !== null, 'broken audio: +1 min works');
    await timer(page).getByRole('button', { name: 'Restart' }).click();
    ok((await get(page, 'x')).endAt === null, 'broken audio: Restart works');
  }
  ok(!errors.length, `console errors (broken audio): ${errors.slice(0, 3)}`);
  await ctx.close();
}

/* 5. Live board: folded panel, and what the students' phones receive */
{
  const sent = [];
  const { ctx, page, errors } = await open({
    realtime: (ws, raw) => {
      const text = raw.toString();
      if (text.includes('phx_join')) {
        const [jr, ref, topic] = JSON.parse(text);
        ws.send(JSON.stringify([jr, ref, topic, 'phx_reply', { status: 'ok', response: {} }]));
      } else if (text.includes('"timer"')) sent.push(/"timer":null/.test(text) ? 'empty' : 'timer');
    },
  });
  await page.clock.install();
  await page.evaluate(async () => {
    // The app's own React, as the dev server serves it.
    const main = await (await fetch('/src/main.tsx')).text();
    const panels = await (await fetch('/src/features/boards/Classroom.tsx')).text();
    const dep = (src, name) => import(src.match(new RegExp(`"([^"]*/deps/${name}\\.js[^"]*)"`))[1]).then((m) => m.default ?? m);
    const React = await dep(panels, 'react');
    const { createRoot } = await dep(main, 'react-dom_client');
    const { ClassroomPanels } = await import('/src/features/boards/Classroom.tsx');
    const { useRoomHost } = await import('/src/features/boards/useClassroom.ts');
    function Board() {
      const host = useRoomHost('test-board', true);
      window.__host = host;
      const [open, setOpen] = React.useState({ timer: true, wheel: false, poll: false });
      return React.createElement(ClassroomPanels, { host, open, setOpen: (k, v) => setOpen((o) => ({ ...o, [k]: v })), names: [] });
    }
    document.getElementById('root').style.display = 'none';
    const el = document.body.appendChild(document.createElement('div'));
    createRoot(el).render(React.createElement(Board));
  });
  const panel = page.locator('[data-board-panel=timer]');
  const host = () => page.evaluate(() => ({ ...window.__host.timer, phone: window.__host.room.timer }));
  await panel.getByRole('button', { name: 'Up' }).first().waitFor();
  await panel.getByRole('button', { name: '1′' }).click();
  await panel.getByRole('button', { name: 'Start', exact: true }).click();
  await panel.getByRole('button', { name: 'Fold', exact: true }).click();
  await page.clock.runFor(62_000);
  ok((await host()).done === true, 'folded panel: the countdown ends on time');
  await page.waitForTimeout(300);
  const unfold = panel.getByRole('button', { name: 'Unfold' });
  ok((await unfold.count()) === 0 && (await panel.getByRole('button', { name: 'Stop alarm' }).count()) === 1, 'folded panel unfolds and rings');
  if (await unfold.count()) await unfold.click();

  await panel.getByRole('button', { name: 'Restart' }).click();
  sent.length = 0;
  await page.clock.runFor(35_000);
  await page.waitForTimeout(300);
  ok((await host()).phone === null && sent.filter((s) => s === 'empty').length >= 2, `after Restart the empty state is repeated to the phones (${sent.join(',')})`);
  sent.length = 0;
  await page.clock.runFor(60_000);
  await page.waitForTimeout(300);
  ok(!sent.length, `…and then stops (${sent.length} more)`);

  await panel.getByRole('button', { name: '1′' }).click();
  await panel.getByRole('button', { name: 'Start', exact: true }).click();
  await page.clock.runFor(30_000);
  await panel.getByRole('button', { name: 'Pause' }).click();
  await panel.getByRole('button', { name: 'Add 30 seconds' }).click();
  ok((await host()).phone !== null, 'paused at the initial time after +30″: the phones still show it');
  ok(!errors.length, `console errors (board): ${errors.slice(0, 3)}`);
  await ctx.close();
}

await browser.close();
console.log(`${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
