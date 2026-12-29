/**
 * Reading and Listening by unit, in the browser. With the dev server running:
 *   npx vite --port 5407 --strictPort
 *   NODE_PATH=$(npm root -g) node scripts/test-units-library.mjs [reading|listening|course]
 * Each part takes under a minute. SHOTS=<dir> saves screenshots.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5407';
const SHOTS = process.env.SHOTS;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const part = process.argv[2];
const index = (kind) => JSON.parse(fs.readFileSync(new URL(`../src/content/generated/practice-index-${kind}.json`, import.meta.url), 'utf8'));

let fail = 0;
const ok = (c, msg) => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${msg}`);
  if (!c) fail++;
};
const errors = [];
const browser = await chromium.launch({ executablePath: fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined });

async function open(viewport, progress) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => localStorage.setItem('ecyr:settings', JSON.stringify({ state: { reduceMotion: true }, version: 1 })));
  if (progress)
    await context.addInitScript((p) => {
      if (!localStorage.getItem('ecyr:progress')) localStorage.setItem('ecyr:progress', p);
    }, progress);
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  // Network failures of outside services (fonts, analytics, voices) are not this page's errors.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text()) && errors.push(`${page.url()}: ${m.text()}`));
  return page;
}
const go = (page, url) => page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const noOverflow = async (page, what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${what}: no horizontal overflow`);
const desktop = { width: 1280, height: 900 };
const phone = { width: 390, height: 844 };

// A reading and a track already done before this change, under the same keys as always.
const saved = (id, ref) =>
  JSON.stringify({ state: { readings: id ? { [`lib-${id}`]: { score: 80, at: '2026-01-01T00:00:00.000Z' } } : {}, activity: ref ? [{ id: 'x1', at: '2026-01-01T00:00:00.000Z', kind: 'listening', title: 't', skill: 'listening', xp: 5, ref: `listening:lib-${ref}` }] : [] }, version: 1 });

async function library(kind) {
  const { items, units } = index(kind);
  const level = 'A2';
  const inUnit = (n) => items.filter((x) => x.level === level && x.unit === n);
  const first = inUnit(1).find((x) => !x.own);
  const progress = kind === 'reading' ? saved(first.id) : saved(null, first.id);
  for (const [viewport, size] of [
    [desktop, 'desktop'],
    [phone, 'mobile'],
  ]) {
    const page = await open(viewport, progress);
    await go(page, `/practice/${kind}`);
    await page.locator('section[id^="unit-"]').first().waitFor();
    ok(await page.getByRole('button', { name: 'A1', exact: true }).isVisible(), `${kind} ${size}: opens by unit`);
    await page.getByRole('button', { name: level, exact: true }).click();
    const unit1 = page.locator('#unit-1');
    await unit1.locator('h3', { hasText: units['A2-1'].grammar[0] }).locator('button[aria-expanded="true"]').waitFor();
    const head = await unit1.locator('h3').innerText();
    ok(head.includes(`1/${inUnit(1).length}`), `${kind} ${size}: saved progress counted in unit 1 (${head.split('\n').pop()})`);
    ok((await page.locator('h3 button[aria-expanded="true"]').count()) === 1, `${kind} ${size}: one unit open`);
    ok(await unit1.getByRole('heading', { level: 4, name: units['A2-1'].grammar[first.grammar[0]] }).isVisible(), `${kind} ${size}: grammar heading shown`);
    await shot(page, `${kind}-${size}-units`);
    await noOverflow(page, `${kind} ${size} units`);
    // Keyboard: open the next unit.
    await page.locator('#unit-2 h3 button').focus();
    await page.keyboard.press('Enter');
    ok((await page.locator('#unit-2 h3 button').getAttribute('aria-expanded')) === 'true', `${kind} ${size}: unit opens with the keyboard`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('section[id^="unit-"]').first().waitFor();
    await go(page, `/practice/${kind}`);
    await page.locator('section[id^="unit-"]').first().waitFor();
    ok((await page.getByRole('button', { name: level, exact: true }).getAttribute('class')).includes('bg-label'), `${kind} ${size}: last level remembered`);

    // Filters.
    await page.getByLabel('Grammar point').selectOption('12.0');
    const filtered = inUnit(12).filter((x) => !x.own && x.grammar.includes(0)).length;
    await page.locator('#unit-12 article').first().waitFor();
    ok((await page.locator('section[id^="unit-"]').count()) === 1 && (await page.locator('article').count()) === filtered, `${kind} ${size}: grammar filter (${filtered})`);
    await page.getByLabel('Grammar point').selectOption('');
    const some = inUnit(12)[0];
    await page.getByLabel('Search').fill(some.title);
    await page.getByRole('button', { name: `Open ${some.title}`, exact: true }).waitFor();
    await page.waitForFunction(() => document.querySelectorAll('article').length <= 3).catch(() => {});
    ok((await page.locator('article').count()) <= 3, `${kind} ${size}: search (${await page.locator('article').count()})`);
    await page.getByLabel('Search').fill('');
    const type = some.type;
    await page.getByLabel('Type').selectOption(type);
    ok((await page.locator('article').count()) > 0, `${kind} ${size}: type filter`);
    await page.getByLabel('Type').selectOption('all');
    await page.getByRole('tab', { name: 'All', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('section[id^="unit-"]'));
    ok((await page.locator('article').count()) === Math.min(60, items.filter((x) => x.level === level).length), `${kind} ${size}: "All" view (${await page.locator('article').count()} at ${page.url()})`);
    await page.getByRole('button', { name: /^Todos ·/ }).click();
    await page.waitForURL((u) => !u.search.includes('lvl='));
    await page.waitForTimeout(500);
    ok((await page.locator('article').count()) === 60, `${kind} ${size}: all levels, first 60 (${await page.locator('article').count()} at ${page.url()})`);
    await noOverflow(page, `${kind} ${size} all`);
    await shot(page, `${kind}-${size}-all`);

    // Open one, see its tag and grammar, answer nothing, go back.
    const pick = inUnit(12).find((x) => !x.own && x.src === 'library');
    await go(page, `/practice/${kind}?lvl=A2&u=12`);
    await page.getByRole('button', { name: `Open ${pick.title}`, exact: true }).click();
    const tag = page.getByRole('link', { name: new RegExp(`Unit 12 ·`) }).first();
    await tag.waitFor();
    ok((await tag.getAttribute('href')) === '/learn/a2/12', `${kind} ${size}: tag links to the unit`);
    if (kind === 'reading') {
      await page.getByRole('button', { name: 'Highlight in the text' }).click();
      ok((await page.locator('span[title="Grammar"]').count()) > 0, `${kind} ${size}: evidence highlighted`);
    } else {
      ok((await page.getByTestId('grammar-block').count()) === 0, `${kind} ${size}: quotes hidden before answering`);
      await page.getByRole('button', { name: 'Show transcript' }).click();
      await page.getByRole('button', { name: 'Highlight in the transcript' }).click();
      ok((await page.locator('mark').count()) > 0, `${kind} ${size}: evidence highlighted in the transcript`);
    }
    await shot(page, `${kind}-${size}-open`);
    await noOverflow(page, `${kind} ${size} open`);
    if (size === 'desktop') {
      await page.getByRole('button', { name: 'PDF task' }).click();
      const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()]);
      if (SHOTS) await download.saveAs(`${SHOTS}/${kind}-sheet.pdf`);
      ok(true, `${kind}: PDF sheet downloads`);
    }
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await page.locator('#unit-12 h3 button[aria-expanded="true"]').waitFor();
    ok(true, `${kind} ${size}: back returns to the open unit`);

    // Old links.
    const unitText = items.find((x) => x.src === 'unit' && x.level === 'B1');
    const links =
      kind === 'reading'
        ? [`?tab=library&lib=${pick.id}`, `?tab=unit&lvl=B1&ur=${unitText.id}`, `?tab=unit&lvl=B1&u=3`, '?tab=story', '?tab=travel']
        : [`?track=${pick.id}`, `?tab=podcasts`, `?tab=dialogues&lvl=A2&d=A2-12-0`];
    if (size === 'desktop')
      for (const link of links) {
        await go(page, `/practice/${kind}${link}`);
        if (link.includes('lib=') || link.includes('track=')) await page.getByRole('heading', { name: new RegExp(pick.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).waitFor();
        else if (link.includes('ur=')) await page.getByRole('heading', { name: new RegExp(unitText.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).waitFor();
        else if (link.includes('u=3')) await page.locator('#unit-3 h3 button[aria-expanded="true"]').waitFor();
        else if (link.includes('story') || link.includes('travel')) await page.getByText(/\d+ readings/).waitFor();
        else if (link.includes('dialogues')) await page.getByRole('button', { name: 'Check' }).waitFor();
        else await page.getByRole('tab', { name: 'Podcasts' }).waitFor();
        ok(true, `${kind}: old link ${link}`);
      }
    await page.context().close();
  }
}

async function course() {
  for (const [viewport, size] of [
    [desktop, 'desktop'],
    [phone, 'mobile'],
  ]) {
    const page = await open(viewport);
    for (const kind of ['reading', 'listening']) {
      const { items } = index(kind);
      const list = items.filter((x) => x.level === 'A2' && x.unit === 12);
      await go(page, `/learn/a2/12?tab=produce&skill=${kind}`);
      await page.locator('article').first().waitFor();
      const shown = await page.locator('article').count();
      ok(shown >= Math.min(6, list.length), `course ${size} ${kind}: ${shown} of ${list.length} shown`);
      if (list.length > 6) {
        await page.getByRole('button', { name: /^View more/ }).click();
        const all = await page.locator('article').evaluateAll((a) => a.map((x) => x.dataset.id));
        ok(all.length >= list.length && new Set(all).size === all.length, `course ${size} ${kind}: view more, ${all.length} without repeats`);
      }
      await noOverflow(page, `course ${size} ${kind}`);
      await shot(page, `course-${size}-${kind}`);
      await page.locator('article button').first().click();
      await page.getByRole('button', { name: /^Unit (readings|listenings)$/ }).waitFor();
      await page.getByRole('link', { name: /Unit 12 ·/ }).first().waitFor();
      ok(true, `course ${size} ${kind}: opens in place`);
    }
    await go(page, '/learn/a2/1?tab=produce&skill=reading');
    await page.getByRole('button', { name: /^View more/ }).click();
    const long = await page.locator('article').evaluateAll((a) => a.map((x) => x.dataset.id));
    ok(long.length > 6 && new Set(long).size === long.length, `course ${size}: a long unit shows ${long.length} without repeats`);
    await shot(page, `course-${size}-long`);
    await page.context().close();
  }
}

if (part === 'course') await course();
else await library(part === 'listening' ? 'listening' : 'reading');
await browser.close();
ok(!errors.length, `no console errors${errors.length ? `: ${errors.slice(0, 5).join(' | ')}` : ''}`);
process.exit(fail ? 1 : 0);
