#!/usr/bin/env node
/**
 * Browser test of the Vocabulary tabs (and the new Verb Lab verbs), phone and desktop.
 *
 *   NODE_PATH=$(npm root -g) node scripts/test-vocabulary-page.mjs [--only linking,idioms] [--view mobile|desktop] [--shots <dir>]
 *
 * Uses the dev server on port 5408 (starts one if there is none and stops it at the end).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require(path.join(process.env.NODE_PATH ?? '', 'playwright')));
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const PORT = 5408;
const BASE = `http://localhost:${PORT}`;
const SHOTS = path.resolve(opt('--shots', path.join(ROOT, 'node_modules/.cache/vocabulary-shots')));
const ONLY = opt('--only')?.split(',');
const VIEWS = { mobile: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } };
fs.mkdirSync(SHOTS, { recursive: true });

const up = () => fetch(BASE).then((r) => r.ok, () => false);
let server;
if (!(await up())) {
  server = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) pass++;
  else {
    fail++;
    console.log('  FAIL', msg);
  }
};

/** Thousands of generated quizzes: always four different options, never two of one synonym group. */
async function checkQuizzes() {
  const { createServer } = await import('vite');
  const vite = await createServer({ root: ROOT, configFile: false, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const q = await vite.ssrLoadModule('/src/features/vocabulary/quizzes.ts');
    const p = await vite.ssrLoadModule('/src/features/vocabulary/prepQuiz.ts');
    const G = path.join(ROOT, 'src/content/generated');
    const groups = (prefix, prop) => {
      const out = new Map();
      const files = fs.readdirSync(G).filter((f) => new RegExp(`^vocab-${prefix}(-more)?(-\\d+)?\\.json$`).test(f)).sort();
      for (const f of files) for (const g of JSON.parse(fs.readFileSync(path.join(G, f), 'utf8'))[prop]) {
        if (!out.has(g.id)) out.set(g.id, { ...g, items: [] });
        out.get(g.id).items.push(...(g.items ?? []));
      }
      return [...out.values()];
    };
    const bad = [];
    let total = 0;
    /** `words` maps an option back to the expressions compared (a definition → its idiom). */
    const inspect = (where, list, words = (o) => o) => {
      for (const x of list) {
        total++;
        const o = x.options.map(words);
        if (x.options.length !== 4 || new Set(x.options.map((s) => s.toLowerCase())).size !== 4 || x.answer < 0) bad.push(`${where}: ${x.options.join(' / ')} | ${x.q}`);
        else if (o.some((a, i) => o.some((b, j) => j > i && q.clash(a, b)))) bad.push(`${where} (synonyms): ${o.join(' / ')} | ${x.q}`);
      }
    };
    const linking = groups('linking', 'categories');
    for (const c of linking) for (let i = 0; i < 40; i++) inspect(`linking ${c.id}`, q.linkingQuiz(linking, c.id, c.items, 8));
    const idioms = groups('idioms', 'categories').flatMap((c) => c.items);
    const byDef = new Map(idioms.map((x) => [x.def, x.w]));
    for (let i = 0; i < 60; i++) {
      inspect('idiom meaning', q.meaningQuiz(idioms, idioms, 40), (o) => byDef.get(o) ?? o);
      inspect('idiom example', q.exampleQuiz(idioms, idioms, 40));
    }
    const preps = groups('prepositions', 'types');
    for (const t of preps) {
      for (let i = 0; i < 20; i++) {
        const gap = p.prepGapQuiz(preps, t, t.items, 10);
        inspect(`prep ${t.id}`, gap, (o) => o.toLowerCase());
        for (const x of gap) if (x.options.some((o, k) => k !== x.answer && p.similar(o, x.options[x.answer]))) bad.push(`prep ${t.id}: similar options ${x.options.join(' / ')}`);
        if (t.id === 'order') inspect('prep needs', p.needsQuiz(preps, t.items, 9), (o) => o);
      }
      ok(p.prepGapQuiz(preps, t, t.items, 8).length >= 3, `prepositions ${t.id}: fewer than 3 gap questions`);
    }
    ok(!bad.length, `quizzes: ${bad.length} bad of ${total}\n    ${[...new Set(bad)].slice(0, 8).join('\n    ')}`);
    console.log(`quizzes: ${total} questions checked`);
  } finally {
    await vite.close();
  }
}
if (!ONLY || ONLY.includes('quizzes')) await checkQuizzes();

const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});

async function open(page, url) {
  await page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').first().waitFor({ timeout: 60_000 });
  // The launch screen covers the first page load.
  await page.getByText('Go For It!').first().waitFor({ state: 'hidden', timeout: 20_000 }).catch(() => {});
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const noOverflow = async (page, where) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${where}: horizontal overflow`);
const text = (page, s) => page.getByText(s).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);

/** Answers every question of the quiz titled `title` and checks it. */
async function solve(page, title, where) {
  const card = page.locator('.rounded-card').filter({ has: page.getByText(title) }).last();
  if (!(await card.count())) return ok(false, `${where}: no quiz "${title}"`);
  // Each question is one group of option buttons; click the first option of each.
  const answered = await card.evaluate((el) => {
    let n = 0;
    // One rounded box per question.
    for (const box of el.querySelectorAll('.space-y-3 > div > div')) {
      const b = [...box.querySelectorAll('button')].find((x) => !x.getAttribute('aria-label'));
      if (b) {
        b.click();
        n++;
      }
    }
    return n;
  });
  ok(answered >= 3, `${where}: only ${answered} questions in "${title}"`);
  const check = card.getByRole('button', { name: /Comprobar|Check/ });
  await check.click();
  ok(await card.getByRole('button', { name: /Comprobar|Check/ }).count() === 0, `${where}: "${title}" was not marked`);
}

const tests = {
  async linking(page, v) {
    await open(page, '/practice/vocabulary?tab=linking');
    ok(await text(page, 'Which connector fits?'), `${v} linking: quiz`);
    ok((await page.getByRole('tab').count()) >= 7, `${v} linking: seven section tabs`);
    for (const t of await page.getByRole('tab').all()) ok(await t.isVisible(), `${v}: a tab is hidden`);
    await noOverflow(page, `${v} linking`);
    await shot(page, `${v}-linking`);
    await solve(page, /Which connector fits/, `${v} linking`);
    await page.getByRole('searchbox').fill('however');
    ok(await text(page, /results in all categories/), `${v} linking: search`);
    ok(await page.getByText('however', { exact: false }).count() > 0, `${v} linking: however found`);
    await shot(page, `${v}-linking-search`);
    await page.getByRole('searchbox').fill('');
    await page.getByRole('group', { name: 'Level' }).getByRole('button', { name: 'C2' }).click();
    await page.getByRole('group', { name: 'Register' }).getByRole('button', { name: 'formal', exact: true }).click();
    await noOverflow(page, `${v} linking filtered`);
  },
  async prepositions(page, v) {
    await open(page, '/practice/vocabulary?tab=prepositions');
    await page.getByTestId('prep-card').first().waitFor({ timeout: 30_000 });
    ok((await page.getByTestId('prep-card').first().locator('svg').count()) > 0, `${v} prepositions: drawing on the card`);
    ok(await page.locator('table').count() > 0, `${v} prepositions: contrast table`);
    await noOverflow(page, `${v} place`);
    await shot(page, `${v}-prepositions`);
    await page.getByTestId('prep-card').first().scrollIntoViewIfNeeded();
    await shot(page, `${v}-prepositions-cards`);
    await solve(page, /Fill the gap/, `${v} place`);
    const pq = page.getByTestId('picture-quiz');
    await pq.scrollIntoViewIfNeeded();
    await shot(page, `${v}-prepositions-picture`);
    for (let i = 0; i < 6 && (await pq.getByRole('button', { name: 'Picture 1' }).count()); i++) await pq.getByRole('button', { name: 'Picture 1' }).click();
    ok(await pq.getByText(/\d\/\d correct/).count() === 1, `${v}: picture quiz score`);
    for (const cat of ['movement', 'time', 'adjective', 'verb', 'noun', 'fixed', 'order', 'compound']) {
      await open(page, `/practice/vocabulary?tab=prepositions&cat=${cat}`);
      await page.getByTestId('prep-card').first().waitFor({ timeout: 30_000 });
      ok(await text(page, /Fill the gap/), `${v} ${cat}: gap quiz`);
      await noOverflow(page, `${v} ${cat}`);
      if (cat === 'order') {
        await solve(page, 'Does it need a preposition?', `${v} order`);
        await page.getByText('Does it need a preposition?').first().scrollIntoViewIfNeeded();
        await shot(page, `${v}-prepositions-needs`);
      }
      if (cat === 'verb') await shot(page, `${v}-prepositions-verb`);
    }
    await page.getByRole('searchbox').fill('depend');
    ok(await text(page, /results in all types/), `${v} prepositions: search`);
    ok(await page.getByTestId('prep-card').count() > 0, `${v} prepositions: depend found`);
  },
  async idioms(page, v) {
    await open(page, '/practice/vocabulary?tab=idioms');
    ok(await text(page, 'Idiom of the day'), `${v} idioms: idiom of the day`);
    await shot(page, `${v}-idioms`);
    const card = page.getByTestId('idiom-card').nth(1);
    await card.click();
    ok((await card.getAttribute('aria-pressed')) === 'true', `${v} idioms: card flips`);
    await page.waitForTimeout(700);
    await card.scrollIntoViewIfNeeded();
    await shot(page, `${v}-idioms-flipped`);
    await noOverflow(page, `${v} idioms`);
    await page.getByRole('searchbox').fill('break the ice');
    ok(await text(page, /results in all categories/), `${v} idioms: search`);
    ok(await page.getByTestId('idiom-card').count() >= 2, `${v} idioms: break the ice found`);
    await page.getByRole('searchbox').fill('');
    await page.getByRole('group', { name: 'Category' }).getByRole('button').nth(1).click();
    await solve(page, /Meaning and idiom/, `${v} idioms`);
    await solve(page, /Complete the example/, `${v} idioms`);
  },
  async adjectives(page, v) {
    await open(page, '/practice/vocabulary?tab=adjectives');
    ok(await text(page, /Complete with the adjective/), `${v} adjectives: quiz`);
    await noOverflow(page, `${v} adjectives`);
    await shot(page, `${v}-adjectives`);
    await solve(page, /Complete with the adjective/, `${v} adjectives`);
    await page.getByRole('searchbox').fill('happy');
    ok(await text(page, 'happy'), `${v} adjectives: search`);
  },
  async adverbs(page, v) {
    await open(page, '/practice/vocabulary?tab=adverbs');
    ok(await text(page, /Which adverb fits/), `${v} adverbs: quiz`);
    await noOverflow(page, `${v} adverbs`);
    await shot(page, `${v}-adverbs`);
    await solve(page, /Which adverb fits/, `${v} adverbs`);
  },
  async others(page, v) {
    for (const tab of ['visual', 'bank']) {
      await open(page, `/practice/vocabulary?tab=${tab}`);
      await page.waitForTimeout(1500);
      await noOverflow(page, `${v} ${tab}`);
    }
  },
  async verbs(page, v) {
    await open(page, '/practice/verbs');
    const box = page.getByPlaceholder(/Search a verb/);
    await box.waitFor({ timeout: 30_000 });
    const total = Number((await page.getByRole('button', { name: /^All · / }).textContent()).split('·')[1]);
    ok(total >= 2000, `${v} verbs: ${total} in the list`);
    const files = fs.readdirSync(path.join(ROOT, 'src/content/generated')).filter((f) => /^verb-lab-more-\d+\.json$/.test(f));
    const verb = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/generated', files.sort().at(-1)), 'utf8')).verbs[0];
    await box.fill(verb.en);
    const hit = page.getByRole('button', { name: `${verb.en}: ${verb.past}, ${verb.part}` });
    ok(await hit.waitFor({ timeout: 10_000 }).then(() => true, () => false), `${v} verbs: ${verb.en} not found`);
    await hit.click();
    await page.waitForTimeout(800);
    await shot(page, `${v}-verb-new`);
  },
  async search(page, v) {
    await open(page, '/');
    const box = page.getByRole('combobox', { name: /Find a topic/ });
    await box.fill('break the ice');
    const option = page.getByRole('option').filter({ hasText: 'Idioms' }).first();
    ok(await option.waitFor({ timeout: 15_000 }).then(() => true, () => false), `${v} search: idiom in the home search`);
    await option.getByRole('button').click();
    ok(await text(page, 'Idiom of the day'), `${v} search: opens the Idioms tab`);
  },
};

for (const [view, viewport] of Object.entries(VIEWS)) {
  if (opt('--view') && opt('--view') !== view) continue;
  const context = await browser.newContext({ viewport, hasTouch: view === 'mobile' });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  for (const [name, run] of Object.entries(tests)) {
    if (ONLY && !ONLY.includes(name)) continue;
    const t = Date.now();
    try {
      await run(page, view);
    } catch (e) {
      ok(false, `${view} ${name}: ${e.message.split('\n')[0]}`);
      await shot(page, `${view}-${name}-error`);
    }
    console.log(`${view} ${name} (${Math.round((Date.now() - t) / 1000)} s)`);
  }
  ok(!errors.length, `${view}: ${errors.length} console errors\n    ${[...new Set(errors)].slice(0, 6).join('\n    ')}`);
  await context.close();
}

await browser.close();
server?.kill();
console.log(`\n${pass} passed, ${fail} failed. Screenshots in ${SHOTS}`);
process.exit(fail ? 1 : 0);
