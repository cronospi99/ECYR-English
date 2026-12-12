#!/usr/bin/env node
/**
 * Pre-A1 en los dos tower defense (Language Defenders y English Defenders). npm run test:defenders-prea1
 *
 * Estático: 450 preguntas (10 temas × 45) y 10 temas en ambos; el banco de English Defenders es idéntico al .ts;
 *           los bancos A1–C1 conservan su tamaño y su cableado; los parches de código están aplicados.
 * Navegador (Playwright, Chromium preinstalado): en /defenders y /modules/english-defenders/index.html se elige
 *           Pre-A1, se entra al tema 1-1, aparece una pregunta del banco Pre-A1 y no hay errores de consola.
 *
 * Variables: DEF_URL (usar un servidor ya levantado), DEF_SHOTS=0 (sin capturas), DEF_OUT (carpeta de capturas).
 */
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TS = path.join(ROOT, 'src/features/defenders/legacy/data');
const ED = path.join(ROOT, 'public/modules/english-defenders');
const OUT = process.env.DEF_OUT || '/tmp/claude-0/s/308035390494/scratchpad/defenders-prea1';
const SHOTS = process.env.DEF_SHOTS !== '0';
const KEYS = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2', '5-1', '5-2'];
// Preguntas por nivel (gramática: base + extra + plus + drills + pasajes + boost) medidas antes de añadir Pre-A1.
const BASELINE = { A1: 517, A2: 576, B1: 512, B2: 464, C1: 385 };

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  ok  ', m); } else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const portBusy = (port) => new Promise((res) => { const s = net.connect(port, '127.0.0.1', () => { s.end(); res(true); }); s.on('error', () => res(false)); });
const freePort = () => new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const count = (o) => (o ? Object.values(o).reduce((a, b) => a + b.length, 0) : 0);
// Los .ts de datos son JS puro: se evalúan como módulo desde un data: URL.
const loadTs = (f) => import('data:text/javascript;base64,' + Buffer.from(readFileSync(path.join(TS, f), 'utf8')).toString('base64'));

/* ------------------------------------------------------------ estático ---- */
async function staticChecks() {
  console.log('Estático');
  const { QUESTIONS_PREA1: tsQ } = await loadTs('questions-prea1.ts');
  const { TOPICS_PREA1: tsT } = await loadTs('topics-prea1.ts');
  ok(JSON.stringify(Object.keys(tsQ)) === JSON.stringify(KEYS), 'banco .ts: claves 1-1..5-2');
  ok(KEYS.every((k) => tsQ[k]?.length === 45), 'banco .ts: 45 preguntas por tema');
  ok(count(tsQ) === 450 && tsT.length === 10, 'banco .ts: 450 preguntas y 10 temas');
  ok(tsT.every((t) => tsQ[`${t.unit}-${t.cls}`]), 'cada tema tiene su clave de banco');

  const edQ = (await import(pathToFileURL(path.join(ED, 'data/questions-prea1.js')).href)).QUESTIONS_PREA1;
  const edT = (await import(pathToFileURL(path.join(ED, 'data/topics-prea1.js')).href)).TOPICS_PREA1;
  ok(JSON.stringify(edQ) === JSON.stringify(tsQ), 'English Defenders: preguntas idénticas al .ts (450)');
  ok(JSON.stringify(edT) === JSON.stringify(tsT), 'English Defenders: temas idénticos al .ts (10)');
  const edTopics = (await import(pathToFileURL(path.join(ED, 'data/topics.js')).href)).TOPICS;
  ok(Object.keys(edTopics)[0] === 'Pre-A1' && edTopics['Pre-A1'].length === 10, 'English Defenders: TOPICS["Pre-A1"] primero y con 10 temas');
  ok(['A1', 'A2', 'B1', 'B2', 'C1'].every((l) => edTopics[l]?.length), 'English Defenders: TOPICS A1–C1 presentes');

  // Niveles A1–C1 intactos
  const m = async (f) => import(pathToFileURL(path.join(ED, 'data', f + '.js')).href);
  const extra = (await m('questions-extra')).EXTRA_QUESTIONS, drills = (await m('questions-drills')).DRILLS;
  for (const [L, expected] of Object.entries(BASELINE)) {
    const l = L.toLowerCase();
    let n = count(extra[L]) + count(drills[L]);
    for (const f of [`questions-${l}`, `questions-plus-${l}`, `questions-boost-${l}`, `passages-${l}`, `passages-plus-${l}`]) {
      try { const mod = await m(f); for (const k in mod) n += count(mod[k]); } catch { /* el nivel no tiene ese banco */ }
    }
    ok(n === expected, `English Defenders ${L}: ${n} preguntas (antes ${expected})`);
  }
  for (const [name, file, ext] of [['English Defenders', path.join(ED, 'src/quiz.js'), 'js'], ['Language Defenders', path.join(ROOT, 'src/features/defenders/legacy/quiz.ts'), 'ts']]) {
    const src = readFileSync(file, 'utf8');
    ok(/'Pre-A1': merge\(QUESTIONS_PREA1\)/.test(src), `${name}: BANKS['Pre-A1'] conectado`);
    ok(/PASSAGE_MIX = \{ 'Pre-A1': 0, A1: 0,/.test(src), `${name}: Pre-A1 sin pasajes (PASSAGE_MIX 0)`);
    ok(/LEVEL_ORDER = \['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1'\]/.test(src), `${name}: LEVEL_ORDER con Pre-A1 primero`);
    ok(src.includes("A1: merge(QUESTIONS_A1, EXTRA_QUESTIONS.A1, PLUS_A1, DRILLS.A1, BOOST_A1)") && src.includes('C1: merge(QUESTIONS_C1, EXTRA_QUESTIONS.C1, PLUS_C1, PASSAGES_C1, PLUS_PASSAGES_C1, BOOST_C1)'), `${name}: bancos A1 y C1 sin cambios`);
  }
  for (const [name, file] of [['English Defenders', path.join(ED, 'src/main.js')], ['Language Defenders', path.join(ROOT, 'src/features/defenders/legacy/main.ts')]]) {
    const src = readFileSync(file, 'utf8');
    ok(src.includes("const LEVELS = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1'];"), `${name}: LEVELS con Pre-A1 primero`);
    ok(!/levelIdx: LEVELS\.indexOf\(/.test(src) && /levelIdx: levelIdxOf\(/.test(src), `${name}: levelIdx no se desplaza (A1 sigue siendo 0)`);
  }
  // los datos A1–C1 originales no se han tocado
  let changed = '';
  try { changed = execFileSync('git', ['status', '--porcelain', '--', 'src/features/defenders/legacy/data', 'public/modules/english-defenders/data'], { cwd: ROOT }).toString(); } catch { /* sin git */ }
  const touched = changed.split('\n').filter(Boolean).map((l) => l.slice(3)).filter((f) => /(questions|passages)-.*\.(ts|js)$/.test(f) && !/prea1/.test(f) && !/vocabulary/.test(f));
  ok(touched.length === 0, `bancos A1–C1 sin modificar (${touched.join(', ') || 'ok'})`);
}

/* ------------------------------------------------------------ navegador ---- */
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

async function playGame(browser, name, url, bank, slug) {
  console.log(`Navegador: ${name}`);
  const ctx = await browser.newContext({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(180000);
  const errors = [];
  // Abrir Modo Clase intenta conectar al relay/PeerJS, que no existe en local/sandbox: no cuenta como error del juego.
  const netNoise = /WebSocket connection to|peerjs|ERR_CONNECTION_REFUSED|Establishing a tunnel/i;
  p.on('console', (m) => { if (m.type() === 'error' && !netNoise.test(m.text())) errors.push(m.text().slice(0, 200)); });
  p.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.waitForFunction(() => document.querySelector('#level-buttons .level-btn'), null, { timeout: 120000 });
  await p.waitForFunction(() => document.querySelector('#screen-menu.visible'), null, { timeout: 120000 });
  await sleep(3000);

  const levels = await p.$$eval('#level-buttons .level-btn', (a) => a.map((x) => x.className.replace(/.*level-/, '')));
  ok(levels.join() === 'Pre-A1,A1,A2,B1,B2,C1', `${name}: selector de niveles = ${levels.join(' ')}`);
  const sub = await p.$$eval('#level-buttons .level-btn', (a) => a.map((x) => x.textContent.match(/(\d+)\/(\d+)/)?.[2]));
  ok(sub.join() === '5,16,16,16,12,12', `${name}: etapas por nivel ${sub.join('/')} (Pre-A1 = 5 unidades)`);
  if (SHOTS) await p.screenshot({ path: path.join(OUT, `${slug}-menu.png`), timeout: 300000 });

  // modales de minijuegos, clase y mezcla incluyen Pre-A1
  await p.evaluate(() => document.getElementById('btn-mini-vase').click());
  const mini = await p.$$eval('#mini-levels .level-btn', (a) => a.map((x) => x.textContent));
  ok(mini[0] === 'Pre-A1' && mini.length === 6, `${name}: minijuegos ${mini.join(' ')}`);
  await p.evaluate(() => document.getElementById('btn-mini-close').click());
  await p.evaluate(() => document.getElementById('btn-class').click());
  await p.waitForSelector('#class-levels .level-btn', { state: 'attached' });
  const cls = await p.$$eval('#class-levels .level-btn', (a) => a.map((x) => x.textContent));
  ok(cls[0] === 'Pre-A1' && cls.length === 6, `${name}: modo clase ${cls.join(' ')}`);
  await p.evaluate(() => document.getElementById('btn-class-close').click());
  await p.evaluate(() => document.getElementById('btn-mix').click());
  const mix = await p.$$eval('#mix-levels .mix-lvl', (a) => a.map((x) => x.textContent));
  ok(mix[0].startsWith('Pre-A1') && mix.length === 6, `${name}: mezcla ${mix.map((s) => s.slice(0, 6)).join(' ')}`);
  await p.evaluate(() => document.querySelector('#mix-levels .mix-lvl').click());
  const units = await p.$$eval('#mix-body .mix-unit', (a) => a.length);
  ok(units === 5, `${name}: mezcla Pre-A1 con 5 unidades × 2 temas (${units})`);
  const topicsTxt = await p.$$eval('#mix-body .mix-unit-head .mu-c', (a) => a.map((x) => x.textContent));
  ok(topicsTxt.every((t) => t.endsWith('/2 topics')), `${name}: ${topicsTxt.join(' ')}`);
  await p.evaluate(() => document.getElementById('btn-mix-close')?.click());
  await p.evaluate(() => { const m = document.getElementById('mix-modal'); m && m.classList.add('hidden'); });

  // Pre-A1 → etapa 1 → solo el tema 1-1 → batalla → pregunta
  const front = await p.$('.edf-prea1'); // English Defenders: portada ilustrada con su propia entrada a Pre-A1
  if (front) {
    ok(await front.isVisible(), `${name}: la portada muestra el botón Pre-A1`);
    await front.click();
    await p.waitForSelector('#screen-stages.visible', { timeout: 60000 });
  } else {
    await p.evaluate(() => document.querySelector('#level-buttons .level-Pre-A1').click());
  }
  const cards = await p.$$eval('.stage-card', (a) => a.map((x) => x.textContent));
  ok(cards.length === 5 && /Unit 1/.test(cards[0]), `${name}: rejilla de 5 etapas (${cards.length})`);
  await p.evaluate(() => document.querySelector('.stage-card').click());
  const tps = await p.$$eval('#topic-row .topic-btn', (a) => a.map((x) => x.textContent.replace(/^[✓＋]/, '')));
  ok(tps.join('|') === 'The Alphabet|Greetings & Goodbyes', `${name}: temas de la unidad 1: ${tps.join(' / ')}`);
  await p.evaluate(() => document.querySelectorAll('#topic-row .topic-btn')[1].click()); // quita 1-2 → solo 1-1
  await p.evaluate(() => document.querySelector('#btn-plants-start').click());
  await sleep(3000);
  await p.evaluate(() => document.querySelector('#card-tray > *').click());
  let shown = false;
  for (const [x, y] of [[300, 300], [300, 250], [350, 350], [250, 300], [400, 280], [450, 330]]) {
    await p.mouse.click(x, y);
    await sleep(900);
    if (await p.evaluate(() => !document.getElementById('quiz-modal').classList.contains('hidden'))) { shown = true; break; }
  }
  ok(shown, `${name}: aparece una pregunta al plantar`);
  if (shown) {
    const info = await p.evaluate(() => ({
      topic: document.getElementById('quiz-topic').textContent, q: document.getElementById('quiz-question').textContent.trim(),
      opts: [...document.querySelectorAll('#quiz-options button')].map((b) => b.textContent.trim()),
    }));
    const hit = bank['1-1'].find((x) => x.q.trim() === info.q);
    ok(!!hit, `${name}: la pregunta "${info.q}" pertenece al banco Pre-A1 tema 1-1`);
    ok(/The Alphabet/.test(info.topic), `${name}: cabecera del quiz "${info.topic.trim()}"`);
    ok(hit && info.opts.length === hit.o.length && hit.o.every((o) => info.opts.includes(o)), `${name}: opciones del banco (${info.opts.length})`);
    if (SHOTS) await p.screenshot({ path: path.join(OUT, `${slug}-question.png`), timeout: 300000 });
  }
  ok(errors.length === 0, `${name}: 0 errores de consola${errors.length ? ' → ' + errors.join(' | ') : ''}`);
  await ctx.close();
}

async function browserChecks() {
  let base = process.env.DEF_URL;
  let srv;
  if (!base) {
    const port = await freePort();
    srv = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(port), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
    for (let i = 0; i < 160 && !(await portBusy(port)); i++) await sleep(250);
    base = `http://localhost:${port}`;
  }
  mkdirSync(OUT, { recursive: true });
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ARGS });
  try {
    const { QUESTIONS_PREA1 } = await loadTs('questions-prea1.ts');
    await playGame(browser, 'Language Defenders', `${base}/defenders`, QUESTIONS_PREA1, 'language-defenders');
    await playGame(browser, 'English Defenders', `${base}/modules/english-defenders/index.html`, QUESTIONS_PREA1, 'english-defenders');
  } finally {
    await browser.close();
    srv?.kill();
  }
}

try {
  await staticChecks();
  if (!process.argv.includes('--static')) await browserChecks();
} catch (e) {
  fail++; console.log('  FAIL', e.stack || e);
}
console.log(`\n${pass} ok, ${fail} fallos`);
process.exit(fail ? 1 : 0);
