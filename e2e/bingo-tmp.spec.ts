import { test, expect, devices, type Page, type Browser } from '@playwright/test';
import fs from 'node:fs';

const DIR = 'src/content/event-bingo';
type Raw = { theme: string; title: string | { en: string }; items: { id: string; name: string | { en: string; fr?: string }; img?: string; call: string | { en: string } }[] };
const en = (v: unknown) => (typeof v === 'string' ? v : (v as { en: string }).en);
const slugs = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).sort();
const read = (s: string) => JSON.parse(fs.readFileSync(`${DIR}/${s}.json`, 'utf8')) as Raw;
const SHOTS = 'shots';
fs.mkdirSync(SHOTS, { recursive: true });
const shot = (p: Page, n: string) => p.screenshot({ path: `${SHOTS}/${n}.jpg`, type: 'jpeg', quality: 70 });
type W = { __auth?: { setState: (s: unknown) => void }; __bh?: { current: string | null; called: string[]; winners: string[] }; __bc?: { card: string[]; marks: string[]; place: number } };

async function room(browser: Browser, slug: string, layout: 'host' | 'classic') {
  const errors: string[] = [];
  const mk = async (tag: string, opt: object) => {
    const c = await browser.newContext({ serviceWorkers: 'block', ...opt });
    const p = await c.newPage();
    await p.route(/supabase\.co|workers\.dev|elevenlabs|openai/i, (r) => r.abort());
    p.on('pageerror', (e) => { if (!/Failed to fetch|NetworkError|Load failed|net::ERR|fetch failed|AbortError/i.test(e.message)) errors.push(`${tag}: ${e.message}`); });
    p.on('response', (r) => { if (r.status() >= 400 && /\/modules\//.test(r.url())) errors.push(`${tag}: ${r.status()} ${r.url()}`); });
    p.on('dialog', (d) => void d.accept());
    return p;
  };
  const base = 'http://localhost:5173';
  const host = await mk('host', { viewport: { width: 1440, height: 810 }, baseURL: base });
  await host.goto(`/bingo/${slug}/${layout}`);
  await host.waitForFunction(() => !!(window as unknown as W).__auth, null, { timeout: 60_000 });
  await expect(async () => {
    await host.evaluate(() => (window as unknown as W).__auth!.setState({ ready: true, session: { user: { id: 'prueba' }, access_token: 'x' }, profile: { id: 'prueba', role: 'teacher', full_name: 'Prueba' } }));
    await expect(host.locator('.bh-code')).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 40_000 });
  const code = (await host.locator('.bh-code').innerText()).trim();
  const join = async (tag: string, name: string, opt: object) => {
    const p = await mk(tag, { ...opt, baseURL: base });
    await p.goto(`/bingo/join/${code}`);
    await p.getByLabel('Your name').fill(name);
    await p.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(p.locator('.bc-cell').first()).toBeVisible({ timeout: 40_000 });
    return p;
  };
  const phone = await join('celular', 'Ana', devices['Pixel 7']);
  const pc = await join('pc', 'Beto', { viewport: { width: 1280, height: 720 } });
  return { host, phone, pc, errors };
}
const cell = (p: Page, name: string) => p.locator('.bc-grid .bc-cell').and(p.locator(`[aria-label^=${JSON.stringify(name)}]`));
const cardOf = (p: Page) => p.evaluate(() => (window as unknown as W).__bc!.card);
async function checkLook(p: Page, pack: Raw, tag: string) {
  expect(await p.locator('.bg').first().getAttribute('data-theme'), `${tag}: tema`).toBe(pack.theme);
  await expect.poll(() => p.locator('.bc-grid img').evaluateAll((els) => els.filter((e) => !(e as HTMLImageElement).complete || !(e as HTMLImageElement).naturalWidth).map((e) => (e as HTMLImageElement).src)), { message: `${tag}: imágenes rotas` }).toEqual([]);
  const extra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(extra, `${tag}: se sale a lo ancho`).toBeLessThanOrEqual(1);
}

for (const [i, slug] of slugs.entries()) {
  test(`partida completa ${slug}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const pack = read(slug), by = new Map(pack.items.map((it) => [it.id, it]));
    const { host, phone, pc, errors } = await room(browser, slug, 'host');
    const def = i % 2 === 1 && pack.theme !== 'british-royal';
    if (def) await host.getByRole('button', { name: 'Definition' }).click();
    const [ca, cb] = [await cardOf(phone), await cardOf(pc)];
    expect(ca.length).toBe(12); expect(new Set(ca).size).toBe(12); expect([...ca].sort()).not.toEqual([...cb].sort());
    await host.getByRole('button', { name: /^Start game \(2\)/ }).click();
    await checkLook(phone, pack, 'celular'); await checkLook(pc, pack, 'pc');
    // una casilla que no ha salido se rechaza
    await cell(phone, en(by.get(ca[0]!)!.name)).first().click();
    await expect(phone.getByText('Not called yet!')).toBeVisible();
    await phone.waitForTimeout(700);
    let calls = 0;
    const claimed = new Set<Page>();
    while (claimed.size < 2) {
      const next = host.getByRole('button', { name: /^Call next/ });
      await expect(next).toBeEnabled(); await next.click(); calls++;
      const id = (await host.evaluate(() => (window as unknown as W).__bh!.current))!;
      const it = by.get(id)!;
      const clue = pack.theme !== 'british-royal' && !def ? en(it.name) : en(it.call);
      for (const [p, card] of [[phone, ca], [pc, cb]] as const) {
        await expect(p.locator('.bp-clue')).toContainText(clue, { timeout: 15_000 });
        if (!card.includes(id)) continue;
        const idx = card.indexOf(id);
        await p.locator('.bc-grid .bc-cell').nth(idx).click();
        await expect(p.locator('.bc-grid .bc-cell').nth(idx)).toHaveAttribute('aria-pressed', 'true');
      }
      if (calls === 6) { await host.waitForTimeout(900); await host.getByRole('button', { name: /^Reveal/ }).click({ timeout: 1500 }).catch(() => {}); await host.waitForTimeout(500); await shot(host, `${slug}-1-pantalla`); await shot(phone, `${slug}-2-celular`); await shot(pc, `${slug}-3-pc`);
        const broken = await host.locator('.bh img').evaluateAll((e) => e.filter((x) => !(x as HTMLImageElement).naturalWidth).map((x) => (x as HTMLImageElement).src)); expect(broken).toEqual([]); }
      for (const p of [phone, pc]) {
        if (claimed.has(p)) continue;
        if ((await p.locator('.bc-cell[aria-pressed="true"]').count()) === 12) {
          await p.getByRole('button', { name: 'BINGO!' }).click(); claimed.add(p);
          await expect(p.getByText(`You are number ${claimed.size}!`).first()).toBeVisible();
          await expect(host.getByRole('dialog', { name: 'Bingo winner' })).toBeVisible();
          if (claimed.size === 1) { await host.waitForTimeout(800); await shot(host, `${slug}-4-ganador`); await host.getByRole('button', { name: 'Keep playing' }).click(); }
          else await host.getByRole('button', { name: 'End game' }).last().click();
        }
      }
      expect(calls).toBeLessThanOrEqual(pack.items.length);
    }
    await expect(host.getByRole('dialog', { name: 'Final podium' })).toBeVisible();
    await expect(phone.getByText(/Game over/)).toBeVisible();
    await host.getByRole('button', { name: 'Play again' }).click();
    await expect(phone.getByText('Waiting for the teacher to start…')).toBeVisible();
    console.log(`OK ${slug} ${pack.theme} ${def ? 'definición' : 'palabra'} ${calls}/${pack.items.length}`);
    expect(errors).toEqual([]);
  });
}

for (const slug of slugs.filter((s) => /-a1$/.test(s))) {
  test(`pantalla clásica ${slug}`, async ({ browser }) => {
    test.setTimeout(420_000);
    const pack = read(slug);
    const { host, phone, errors } = await room(browser, slug, 'classic');
    await host.getByRole('button', { name: '6', exact: true }).click();
    await expect.poll(async () => (await cardOf(phone)).length).toBe(6);
    const card = await cardOf(phone);
    await host.getByRole('button', { name: /^Start game/ }).click();
    await expect(host.locator('.cl-stage')).toBeVisible();
    expect(await host.locator('.bg').first().getAttribute('data-theme')).toBe(pack.theme);
    let calls = 0, marked = 0;
    while (marked < 6) {
      await host.keyboard.press('a'); calls++;
      await expect.poll(() => host.evaluate(() => (window as unknown as W).__bh!.called.length), { timeout: 30_000 }).toBe(calls);
      await expect(host.locator('.cl-rv-ov')).toBeVisible();
      const id = (await host.evaluate(() => (window as unknown as W).__bh!.current))!;
      if (calls === 2) { await host.waitForTimeout(1200); await shot(host, `${slug}-5-clasica`); }
      const k = card.indexOf(id);
      if (k >= 0) { await phone.locator('.bc-grid .bc-cell').nth(k).click(); await expect(phone.locator('.bc-grid .bc-cell').nth(k)).toHaveAttribute('aria-pressed', 'true'); marked++; }
      await host.keyboard.press('b'); await expect(host.locator('.cl-rv-ov')).toHaveCount(0);
      await host.waitForTimeout(150);
    }
    await phone.getByRole('button', { name: 'BINGO!' }).click();
    await expect(host.getByRole('dialog', { name: 'Bingo winner' })).toBeVisible();
    console.log(`OK clásica ${slug} ${calls}/${pack.items.length}`);
    expect(errors).toEqual([]);
  });
}

const VPS = [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [915, 412], [1280, 720], [1366, 650], [1920, 1080]] as const;
const NICE: Record<string, string[]> = { 'jobs-a1': ['photographer', 'hairdresser', 'police officer'], 'medical-c1': [], 'medical-b2': [], 'animals-c1': [], 'british-family': [], 'diwali-c1': [] };
for (const slug of slugs) {
  test(`palabras ${slug}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const pack = read(slug), ids = pack.items.map((i) => i.id);
    const { host, phone, errors } = await room(browser, slug, 'host');
    await host.getByRole('button', { name: /^Start game/ }).click();
    const bad: string[] = [];
    let min = 99;
    for (const [w, h] of VPS) {
      await phone.setViewportSize({ width: w, height: h });
      for (let k = 0; k < ids.length; k += 12) {
        const part = ids.slice(k, k + 12); while (part.length < 12) part.push(ids[part.length]!);
        await phone.evaluate((c) => { (window as unknown as W).__bc!.card = c; }, [...new Set(part)]);
        await expect.poll(() => phone.locator('.bc-cell').first().getAttribute('aria-label'), { timeout: 5000 }).toContain(en(pack.items.find((i) => i.id === part[0])!.name));
        await phone.evaluate(() => document.fonts.ready);
        const r = await phone.evaluate(() => {
          const out: string[] = []; let min = 99;
          for (const cell of document.querySelectorAll('.bc-grid .bc-cell')) {
            const cb = cell.getBoundingClientRect();
            const pic = cell.querySelector('.bc-disc,.bc-frame')!.getBoundingClientRect();
            if (pic.top < cb.top - 1 || pic.height < 25) out.push(`${cell.getAttribute('aria-label')}: imagen ${Math.round(pic.height)}px arriba ${Math.round(pic.top - cb.top)}`);
            for (const el of cell.querySelectorAll('.bc-word > span, .bc-word em, .bc-name')) {
              min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
              const t = el.firstChild as Text, s = t.data, box = el.getBoundingClientRect();
              for (const m of s.matchAll(/[^\s-]+-?/g)) {
                const g = document.createRange(); g.setStart(t, m.index!); g.setEnd(t, m.index! + m[0].length);
                const rs = [...g.getClientRects()]; const b = g.getBoundingClientRect();
                if (rs.length > 1) out.push(`${m[0]}: partida`);
                else if (b.left < box.left - 1 || b.right > box.right + 1 || b.right > cb.right || b.top < box.top - 3 || b.bottom > box.bottom + 3 || b.bottom > cb.bottom + 1) out.push(`${m[0]}: cortada`);
              }
            }
          }
          return { out, min };
        });
        min = Math.min(min, r.min);
        bad.push(...r.out.map((o) => `${w}x${h} ${o}`));
        if (slug in NICE && (w === 1366 || w === 360 || w === 390 || w === 320)) await shot(phone, `palabras-${slug}-${w}-${k / 12}`);
      }
      const extra = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (extra > 1) bad.push(`${w}x${h} scroll lateral ${extra}`);
    }
    const fonts = await phone.evaluate(() => [document.fonts.check("600 12px 'Barlow'"), document.fonts.check("700 12px 'Cinzel'"), document.fonts.size].join());
    console.log(`PAL ${slug} malas=${bad.length} letra_min=${min} fuentes=${fonts} ${[...new Set(bad)].slice(0, 14).join(' | ')}`);
    expect(errors).toEqual([]);
    if (!process.env.VIEJO) expect(bad).toEqual([]);
  });
}
