import { test, type Page, type Frame } from '@playwright/test';
import { guard } from './helpers';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const OUT = path.resolve('audit-out');
fs.mkdirSync(OUT, { recursive: true });
const outPath = (f: string) => path.join(OUT, f);

/**
 * Auditoría visual en celular vertical (solo en ramas e2e/auditoria-*).
 * Recorre páginas y juegos, guarda capturas y un informe de problemas de diseño.
 */
test.use({ viewport: { width: 390, height: 844 } });
test.describe.configure({ retries: 0 });

const ROUTES = [
  '/', '/learn', '/learn/a1', '/learn/a1/1', '/learn/c1/3', '/learn/a1/bank', '/learn/grammar', '/learn/grammar/time-machine',
  '/learn/grammar/modals', '/learn/grammar/do-make', '/learn/grammar/tenses', '/learn/grammar/time-family',
  '/learn/grammar/animations', '/learn/foundations', '/learn/visuals', '/exams/a1-cp1',
  '/practice', '/practice/verbs', '/practice/phrasal-verbs', '/practice/reading', '/practice/listening', '/practice/speaking',
  '/practice/writing', '/practice/vocabulary', '/practice/review', '/practice/pronunciation', '/practice/quick-listening',
  '/practice/workshops', '/practice/draw', '/placement', '/notes', '/portfolio', '/plan', '/tasks', '/progress',
  '/progress?tab=achievements', '/profile', '/legal', '/ielts', '/toefl', '/toefl/academic-passage?set=ap-01',
  '/games', '/games?tab=progress', '/games/where-is-it', '/games/find-them', '/games/find-them/gallery', '/games/cards',
  '/border-hop', '/classwars', '/impostor', '/doodle', '/youdraw', '/run', '/hunt', '/events', '/teams', '/bingo',
  '/racers', '/racers/class', '/defenders', '/roulette', '/toons3d', '/teacher', '/boards',
];

/** Busca problemas de composición dentro de un documento (página o iframe). */
async function inspect(target: Page | Frame) {
  return target.evaluate(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const out: Record<string, unknown[]> = { offscreen: [], textSpill: [], fixedOverlap: [], tapSmall: [], inputZoom: [], ctrlOverlap: [] };
    const vis = (el: Element) => {
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const name = (el: Element) => {
      const id = el.id ? '#' + el.id : '';
      const cls = typeof (el as HTMLElement).className === 'string' ? '.' + (el as HTMLElement).className.trim().split(/\s+/).slice(0, 4).join('.') : '';
      const txt = (el.textContent || (el as HTMLElement).getAttribute?.('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      return `${el.tagName.toLowerCase()}${id}${cls} «${txt}»`;
    };
    const inScroller = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
        if (/(hidden|clip)/.test(s.overflowX)) return true;
      }
      return false;
    };
    const all = Array.from(document.querySelectorAll('body *')).filter(vis);
    for (const el of all) {
      const r = el.getBoundingClientRect();
      if ((r.right > W + 2 || r.left < -2) && !inScroller(el) && r.width < W * 3) (out.offscreen as unknown[]).push({ el: name(el), left: Math.round(r.left), right: Math.round(r.right) });
      const s = getComputedStyle(el);
      if (el.children.length === 0 && s.overflow === 'visible' && el.scrollWidth > el.clientWidth + 2 && (el.textContent || '').trim()) (out.textSpill as unknown[]).push({ el: name(el), sw: el.scrollWidth, cw: el.clientWidth });
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && parseFloat(s.fontSize) < 16 && (el as HTMLInputElement).type !== 'range' && (el as HTMLInputElement).type !== 'checkbox' && (el as HTMLInputElement).type !== 'radio') (out.inputZoom as unknown[]).push({ el: name(el), fs: s.fontSize });
    }
    const ctrls = all.filter((el) => el.matches('button, a[href], input, select, textarea, [role=button], [role=slider], [role=tab]'));
    for (const el of ctrls) {
      const r = el.getBoundingClientRect();
      if ((r.width < 28 || r.height < 28) && r.top < H * 4) (out.tapSmall as unknown[]).push({ el: name(el), w: Math.round(r.width), h: Math.round(r.height) });
    }
    const hit = (a: DOMRect, b: DOMRect) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const fixed = all.filter((el) => /fixed|sticky/.test(getComputedStyle(el).position));
    for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) {
      const a = fixed[i]!, b = fixed[j]!;
      if (a.contains(b) || b.contains(a)) continue;
      const area = hit(a.getBoundingClientRect(), b.getBoundingClientRect());
      if (area > 64) (out.fixedOverlap as unknown[]).push({ a: name(a), b: name(b), area: Math.round(area) });
    }
    // Controles que se tapan entre sí (o tapados por algo fijo encima).
    for (const el of ctrls) {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      const cx = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(H - 1, Math.max(0, r.top + r.height / 2));
      const top = document.elementFromPoint(cx, cy);
      if (!top || top === el || el.contains(top) || top.contains(el)) continue;
      let barCover = false;
      for (let q: Element | null = top; q; q = q.parentElement) if (/fixed|sticky/.test(getComputedStyle(q).position) && q.getBoundingClientRect().height < H * 0.35) { barCover = true; break; }
      if (barCover) continue;
      if (getComputedStyle(top).pointerEvents === 'none') continue;
      (out.ctrlOverlap as unknown[]).push({ el: name(el), coveredBy: name(top) });
    }
    for (const k of Object.keys(out)) out[k] = (out[k] as unknown[]).slice(0, 25);
    return { W, H, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight, ...out };
  });
}

async function shoot(page: Page, file: string, report: Record<string, unknown>, key: string) {
  await page.screenshot({ path: outPath(`${file}-${key}.jpg`), type: 'jpeg', quality: 70, timeout: 20_000 }).catch((e) => (report[`${key}-shotErr`] = String(e)));
  const h = await page.evaluate(() => document.documentElement.scrollHeight).catch(() => 0);
  if (h > 900) await page.screenshot({ path: outPath(`${file}-${key}-full.jpg`), type: 'jpeg', quality: 55, fullPage: true, timeout: 20_000, clip: { x: 0, y: 0, width: 390, height: Math.min(h, 3400) } }).catch(() => {});
  report[key] = await cap(inspect(page), 15_000).catch((e) => String(e));
  const frames = page.frames().filter((f) => f !== page.mainFrame() && f.url().startsWith('http://localhost'));
  for (const [i, f] of frames.entries()) report[`${key}-frame${i}`] = { url: f.url(), ...(await cap(inspect(f), 15_000).catch((e) => ({ err: String(e) }))) };
}

const slugify = (p: string) => p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';

const cap = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error(`más de ${ms} ms`)), ms))]);

async function audit(page: Page, path: string, isGame: boolean) {
  test.setTimeout(150_000);
  test.skip(test.info().project.name !== 'phone');
  page.setDefaultTimeout(15_000);
  const t0 = Date.now();
  try {
    await cap(auditInner(page, path, isGame, t0), 110_000);
  } catch (e) {
    fs.writeFileSync(outPath(`${slugify(path)}.err.txt`), `${String(e)}\nms=${Date.now() - t0}`);
  }
}

async function auditInner(page: Page, path: string, isGame: boolean, t0: number) {
  await guard(page);
  await page.goto(path, { timeout: 30_000 });
  const domMs = Date.now() - t0;
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(isGame ? 3500 : 800);
  const file = slugify(path);
  const report: Record<string, unknown> = { path, domMs, idleMs: Date.now() - t0 };
  const fps = await page.evaluate(() => new Promise<number>((res) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 1000) requestAnimationFrame(f); else res(n); }; requestAnimationFrame(f); })).catch(() => -1);
  report.fps = fps;
  await shoot(page, file, report, 'a');
  if (isGame) {
    // Entra al juego: primer botón de empezar dentro del iframe.
    const frame = page.frames().find((f) => f !== page.mainFrame());
    const target = frame ?? page.mainFrame();
    const btn = target.locator('button, [role=button], a').filter({ hasText: /^\s*(play|start|jugar|empezar|comenzar|go!?|let'?s go|solo|single|begin|new game|practice)\b/i }).first();
    if (await btn.count()) {
      await btn.click({ timeout: 4000 }).catch(() => {});
      await page.waitForTimeout(2500);
      await shoot(page, file, report, 'b');
    }
  }
  fs.writeFileSync(outPath(`${file}.json`), JSON.stringify(report, null, 1));
}

for (const path of ROUTES) test(`auditoría ${path}`, ({ page }) => audit(page, path, false));

test('auditoría de todos los juegos', async ({ page, browser }) => {
  test.setTimeout(1_200_000);
  test.skip(test.info().project.name !== 'phone');
  await guard(page);
  await page.goto('/games', { timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
  const links = await page.$$eval('a[href]', (as) => Array.from(new Set(as.map((a) => a.getAttribute('href') || '').filter((h) => h.startsWith('/play/')))));
  const books = ['/learn/a1', '/learn/a2', '/learn/b1'];
  for (const lv of books) {
    await page.goto(lv);
    await page.waitForTimeout(800);
    links.push(...(await page.$$eval('a[href^="/play/"]', (as) => as.map((a) => a.getAttribute('href') || ''))));
  }
  fs.writeFileSync(outPath('game-links.json'), JSON.stringify(Array.from(new Set(links))));
  for (const href of Array.from(new Set(links))) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', baseURL: 'http://localhost:4173' });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15_000);
    try {
      await cap((async () => {
      await guard(p);
      await p.goto(href);
      await p.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 8000 }).catch(() => {});
      await p.waitForLoadState('networkidle', { timeout: 12_000 }).catch(() => {});
      await p.waitForTimeout(3500);
      const file = slugify(href);
      const report: Record<string, unknown> = { path: href };
      await shoot(p, file, report, 'a');
      const frame = p.frames().find((f) => f !== p.mainFrame());
      if (frame) {
        const btn = frame.locator('button, [role=button], a, .btn').filter({ hasText: /^\s*(play|start|jugar|empezar|comenzar|go!?|let'?s go|solo|single|begin|new game|practice|play solo)\b/i }).first();
        if (await btn.count().catch(() => 0)) {
          await btn.click({ timeout: 4000 }).catch(() => {});
          await p.waitForTimeout(2500);
          await shoot(p, file, report, 'b');
        }
      }
      fs.writeFileSync(outPath(`${file}.json`), JSON.stringify(report, null, 1));
      })(), 60_000);
    } catch (e) {
      fs.writeFileSync(outPath(`${slugify(href)}.err.txt`), String(e));
    } finally {
      await ctx.close();
    }
  }
});

