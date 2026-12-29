import { test, type Page } from '@playwright/test';
import { appendFileSync } from 'node:fs';
import { guard } from './helpers';
const MODES = (process.env.MODES ?? 'normal,windows,perfil').split(',');
async function asTeacher(page: Page) {
  const id = '00000000-0000-4000-8000-000000000001', exp = Math.floor(Date.now() / 1000) + 36_000, b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const user = { id, aud: 'authenticated', role: 'authenticated', email: 'docente@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated' })}.x`, refresh_token: 'x', token_type: 'bearer', expires_in: 36_000, expires_at: exp, user };
  await page.route(/supabase\.co\/rest\/v1\/profiles/, (r) => { const row = { id, email: user.email, full_name: 'Docente', role: 'teacher', teacher_id: null, class_code: 'TEST' }; return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(/pgrst\.object/.test(r.request().headers().accept ?? '') ? row : [row]) }); });
  await page.addInitScript((s) => { localStorage.setItem('sb-eecqfbxisquimaowhbmg-auth-token', s); }, JSON.stringify(session));
}
const BINGO = JSON.stringify({ code: 'TEST', set: {}, phase: 'live', called: [], current: null, calledAt: 0, revealed: false, players: [], winners: [], winQueue: [], winner: null, lastCallAt: 0 });
const T = (id: string) => async (p: Page) => { await p.getByTestId(id).first().click({ timeout: 30_000 }); };
const GAMES: [string, string, ((p: Page) => Promise<void>)?][] = [
  ['pass-the-doodle', '/doodle'], ['doodle-crear', '/doodle/create'], ['you-draw', '/youdraw'], ['juegos', '/games'], ['eventos', '/events'],
  ['bingo', '/bingo/travel-a1/classic', async (p) => { await p.keyboard.press('a'); await p.waitForTimeout(8000); }], ['bingo-real', '/bingo/british-royal/classic'],
  ['two-truths', '/truths'], ['two-truths-docente', '/truths/host'], ['two-truths-tutorial', '/truths/tutorial'], ['clue-hunt', '/hunt/diwali'], ['clue-hunt-sala', '/hunt/diwali/host'],
  ['border-hop', '/border-hop'], ['border-hop-juego', '/border-hop', T('bh-start')], ['where-is-it', '/games/where-is-it'], ['find-them', '/games/find-them'],
  ['roulette', '/roulette'], ['you-draw-sala', '/youdraw/host'], ['bingo-sala', '/bingo/travel-a1/host'], ['bingo-familia', '/bingo/royal-family-tree'], ['find-them-vestir', '/games/find-them?mode=wear'], ['racers-clase', '/racers/class'], ['racers', '/racers'], ['run', '/run'], ['defenders', '/defenders'], ['classwars', '/classwars'], ['classwars-demo', '/classwars/demo'], ['impostor', '/impostor'], ['impostor-demo', '/impostor/demo'],
  ['pantalla-clase', '/teacher/screen'], ['taxi-clase', '/taxi'],
  ['jeopardy', '/modules/jeopardy/star-medic-jeopardy.html?gfx=low'], ['jeopardy-plano', '/play/jeopardy'], ['too-good', '/play/too-good-to-be-true'], ['would-you-rather', '/play/would-you-rather'], ['fast-match', '/play/fast-match'], ['word-rain', '/play/word-rain'],
  ['spelling-bee', '/play/spelling-bee'], ['sentence-builder', '/play/sentence-builder'], ['da-world', '/play/da-world'], ['taxi-rush', '/play/taxi-rush'], ['english-defenders', '/play/english-defenders'], ['diwali-bingo', '/modules/diwali/diwali-bingo.html'],
];
const loops = async (page: Page) => { const all = new Set<string>(); for (const f of page.frames()) (await f.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().iterations === Infinity && Number(a.effect.getComputedTiming().duration) > 50).map((a) => (a as CSSAnimation).animationName ?? 'js')).catch(() => [])).forEach((n) => all.add(n)); return [...all].sort(); };
test('foto del aviso · normal', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop'); await guard(page);
  for (const [k, u] of [['aviso', '/border-hop?gfxnotice=1'], ['aviso-es', '/truths?gfxnotice=1']] as const) { if (k === 'aviso-es') await page.addInitScript(() => localStorage.setItem('games:lang', 'es')); await page.goto(u); await page.getByTestId('graphics-notice').waitFor(); await page.waitForTimeout(800); const b = (await page.screenshot({ type: 'jpeg', quality: 55 })).toString('base64'); for (let i = 0; i < b.length; i += 6000) console.log(`IMG ${k} ${String(i).padStart(7, '0')} ${b.slice(i, i + 6000)}`); }
});
for (const [name, path, act] of GAMES.filter((g) => !process.env.ONLY || new RegExp(process.env.ONLY).test(g[1]))) for (const mode of MODES) {
  test(`${name} · ${mode}`, async ({ page, context }, info) => {
    test.skip(info.project.name !== 'desktop'); test.setTimeout(240_000);
    const errors = await guard(page); await asTeacher(page);
    await page.emulateMedia({ reducedMotion: mode === 'windows' ? 'reduce' : 'no-preference' });
    await page.addInitScript(([calm, b]) => { sessionStorage.setItem('ecyr:intro-seen', '1'); localStorage.setItem('da-world:quality', 'low'); for (const k of ['travel-a1', 'british-royal']) localStorage.setItem('bingo:host:' + k, b!); if (calm) localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })); }, [mode === 'perfil' ? '1' : '', BINGO]);
    await page.addInitScript(() => { const now = Date.now(), t = (style: string, i: number, done = false) => ({ id: 't' + i, kind: 'timer', x: 20 + (i % 4) * 300, y: 20 + Math.floor(i / 4) * 330, w: 290, h: 320, z: i, data: { total: 60, left: 60000, endAt: done ? now - 200000 : now + 55000, done, style, span: 60000 } });
      localStorage.setItem('ecyr.screen.v1', JSON.stringify({ cur: 0, scenes: [{ id: 'a', bg: 'g:ocean', widgets: [...['sand', 'bomb', 'egg', 'rocket', 'tv', 'retro'].map((x, i) => t(x, i)), { id: 'w', kind: 'random', x: 620, y: 350, w: 420, h: 420, z: 9, data: { mode: 'number', min: 1, max: 9, skin: 'neon', removed: [], custom: '', source: 'custom', noRepeat: false, last: null } }] }] })); });
    await page.goto(path); await page.waitForLoadState('networkidle', { timeout: 40_000 }).catch(() => {}); await page.waitForTimeout(6000);
    let note = ''; if (act) await act(page).catch((e) => { note = String(e).slice(0, 120); }); await page.waitForTimeout(act ? 4000 : 0);
    const shots: Buffer[] = []; for (let i = 0; i < 5; i++) { shots.push(await page.screenshot({ type: 'jpeg', quality: 90, timeout: 60_000 })); await page.waitForTimeout(450); }
    const names = await loops(page);
    // cuánto cambia la pantalla entre cuadros (‰ de píxeles)
    const tool = await context.newPage(); await tool.goto('about:blank');
    const diff = await tool.evaluate(async (list) => { const px = await Promise.all(list.map(async (s) => { const im = new Image(); im.src = 'data:image/jpeg;base64,' + s; await im.decode(); const c = document.createElement('canvas'); c.width = 320; c.height = 200; const g = c.getContext('2d')!; g.drawImage(im, 0, 0, 320, 200); return g.getImageData(0, 0, 320, 200).data; })); return px.slice(1).map((d, i) => { const p = px[i]!; let n = 0; for (let k = 0; k < d.length; k += 4) if (Math.abs(d[k]! - p[k]!) + Math.abs(d[k + 1]! - p[k + 1]!) + Math.abs(d[k + 2]! - p[k + 2]!) > 24) n++; return Math.round((n / 64) ) ; }); }, shots.map((b) => b.toString('base64')));
    const row = { ref: process.env.REF ?? 'nuevo', name, mode, diff, loops: names, errors: errors.slice(0, 3), note, url: new URL(page.url()).pathname };
    console.log('ROW ' + JSON.stringify(row)); appendFileSync('motion-rows.jsonl', JSON.stringify(row) + '\n');
    const { mkdirSync, writeFileSync } = await import('node:fs'); mkdirSync('lab-shots', { recursive: true }); writeFileSync(`lab-shots/${name}-${mode}-${process.env.REF ?? 'nuevo'}.jpg`, shots[4]!);
  });
}
