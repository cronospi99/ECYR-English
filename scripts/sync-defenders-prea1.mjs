#!/usr/bin/env node
/**
 * Pre-A1 de English Defenders: una sola fuente de verdad.
 *
 *   src/features/defenders/legacy/data/questions-prea1.ts  (QUESTIONS_PREA1)
 *   src/features/defenders/legacy/data/topics-prea1.ts     (TOPICS_PREA1)
 *
 * Genera public/modules/english-defenders/data/{questions,topics}-prea1.js con el mismo
 * contenido (los .ts son JS puro con `// @ts-nocheck`, así que el módulo ES es idéntico).
 *
 *   node scripts/sync-defenders-prea1.mjs            # solo regenera los datos
 *   node scripts/sync-defenders-prea1.mjs --patch    # además aplica los parches de código (idempotente)
 *
 * import-defenders.mjs llama a applyPrea1Patches() + syncPrea1Data() tras importar.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DATA = join(root, 'src/features/defenders/legacy/data');
const DEFAULT_OUT = join(root, 'public/modules/english-defenders');

export function syncPrea1Data(out = DEFAULT_OUT) {
  mkdirSync(join(out, 'data'), { recursive: true });
  for (const name of ['questions', 'topics']) {
    const from = join(SRC_DATA, `${name}-prea1.ts`);
    if (!existsSync(from)) throw new Error(`[sync-defenders-prea1] falta ${from}`);
    const body = readFileSync(from, 'utf8').replace(/^\/\/ @ts-nocheck\r?\n/, '');
    const banner = `// GENERADO por scripts/sync-defenders-prea1.mjs desde src/features/defenders/legacy/data/${name}-prea1.ts — no editar a mano.\n`;
    writeFileSync(join(out, 'data', `${name}-prea1.js`), banner + body);
    console.log(`  ✓ data/${name}-prea1.js`);
  }
}

const NOTES = `  'Pre-A1': {
    1: 'El alfabeto inglés tiene 26 letras; deletrear (spell) sirve para dar tu nombre. Saludos: "Hello", "Good morning/afternoon/evening"; despedidas: "Goodbye", "See you".',
    2: 'Verbo "to be": I am, you/we/they are, he/she/it is. Adjetivos posesivos: my, your, his, her, our, their (van antes del sustantivo); pronombres: mine, yours, his, hers.',
    3: 'Números cardinales (one, two, three) y ordinales (first, second, third). Puntuación: punto, coma, signo de interrogación; se escribe con mayúscula el inicio de la frase y los nombres propios.',
    4: 'This/these (cerca) y that/those (lejos). Preguntas con Wh-: what, who, where, when, why, how.',
    5: 'Vocabulario básico de ropa y colores: shirt, jeans, shoes, hat. Se usa "wear" para la ropa que llevamos puesta ("She wears a red dress").',
  },
`;

// Portada ilustrada (front.js): el arte pintado solo trae A1–C1, así que Pre-A1 es una píldora visible junto a "Choose your CEFR level".
const FRONT_BTN = '<button type=\\"button\\" class=\\"edf-hot edf-prea1\\" data-act=\\"lv-Pre-A1\\" aria-label=\\"Pre-A1 level\\" title=\\"Pre-A1 level\\" style=\\"left:60.4%;top:48.6%;width:17.2%;height:4.2%;\\">Pre-A1 &middot; Starter</button>';
const FRONT_CSS = `
.edf-prea1 { display:flex; align-items:center; justify-content:center; font:800 1.55cqw/1 'Nunito',sans-serif; color:#fff; background:linear-gradient(#b48be8,#7a4fc4); border-radius:99px; box-shadow:0 .3cqw 0 #3d2275, inset 0 .15cqw 0 rgba(255,255,255,.35); text-shadow:0 .15cqw 0 rgba(0,0,0,.35); }
`;

const CSS = `
/* Pre-A1 (ECYR): nivel previo a A1 */
.level-Pre-A1 { background:linear-gradient(#b48be8,#7a4fc4); }
.mix-lvl.lvl-Pre-A1.selected { background:linear-gradient(#b48be8,#7a4fc4); }
`;

/** Aplica los parches de código de Pre-A1 sobre un directorio english-defenders. Idempotente; falla si falta un ancla. */
export function applyPrea1Patches(out = DEFAULT_OUT) {
  const read = (f) => readFileSync(join(out, f), 'utf8');
  const write = (f, s) => writeFileSync(join(out, f), s);
  const MARK = 'Pre-A1';
  function patch(file, label, find, replace, { marker, min = 1 } = {}) {
    const s = read(file);
    if (marker && s.includes(marker)) return console.log(`  = ${label} (ya aplicado)`);
    const hits = typeof find === 'string' ? (s.includes(find) ? 1 : 0) : (s.match(find) || []).length;
    if (hits < min) throw new Error(`[prea1] ancla no encontrada para "${label}" en ${file} (${hits} < ${min})`);
    write(file, s.replace(find, replace));
    console.log(`  ✓ ${label}`);
  }

  patch('src/main.js', 'main.js: LEVELS + nombre', "const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];\nconst LEVEL_NAMES = { A1:",
    "const LEVELS = ['Pre-A1', 'A1', 'A2', 'B1', 'B2', 'C1'];\n// Pre-A1 comparte el escalón de dificultad/plantas de A1 (índice 0): A1–C1 no se desplazan.\nconst levelIdxOf = (l) => Math.max(0, LEVELS.indexOf(l) - 1);\nconst LEVEL_NAMES = { 'Pre-A1': 'Starter', A1:",
    { marker: 'levelIdxOf' });
  patch('src/main.js', 'main.js: levelIdx sin desplazar', /levelIdx: LEVELS\.indexOf\((\w+)\)/g, 'levelIdx: levelIdxOf($1)',
    { marker: 'levelIdx: levelIdxOf(', min: 5 });

  patch('src/quiz.js', 'quiz.js: import banco', "import { QUESTIONS_A1 } from '../data/questions-a1.js';",
    "import { QUESTIONS_PREA1 } from '../data/questions-prea1.js';\nimport { QUESTIONS_A1 } from '../data/questions-a1.js';", { marker: 'QUESTIONS_PREA1' });
  patch('src/quiz.js', 'quiz.js: BANKS', 'const BANKS = {\n', "const BANKS = {\n  'Pre-A1': merge(QUESTIONS_PREA1),\n", { marker: "'Pre-A1': merge(" });
  patch('src/quiz.js', 'quiz.js: PASSAGE_MIX', 'const PASSAGE_MIX = { A1: 0,', "const PASSAGE_MIX = { 'Pre-A1': 0, A1: 0,", { marker: "PASSAGE_MIX = { 'Pre-A1'" });
  patch('src/quiz.js', 'quiz.js: LEVEL_ORDER', "export const LEVEL_ORDER = ['A1',", "export const LEVEL_ORDER = ['Pre-A1', 'A1',", { marker: "LEVEL_ORDER = ['Pre-A1'" });

  patch('data/topics.js', 'topics.js: Pre-A1', 'export const TOPICS = {',
    "import { TOPICS_PREA1 } from './topics-prea1.js';\nexport const TOPICS = {\n \"Pre-A1\": TOPICS_PREA1,", { marker: 'TOPICS_PREA1' });
  patch('data/grammar-notes.js', 'grammar-notes.js: Pre-A1', 'export const GRAMMAR_NOTES = {\n', 'export const GRAMMAR_NOTES = {\n' + NOTES, { marker: "'Pre-A1': {" });
  patch('src/front.js', 'front.js: botón Pre-A1', '<button type=\\"button\\" class=\\"edf-hot\\" data-act=\\"mix\\"', (m) => FRONT_BTN + m, { marker: 'lv-Pre-A1' });
  patch('css/front.css', 'front.css: píldora Pre-A1', '.edf-hot {', (m) => m, { marker: '.edf-prea1' });
  if (!read('css/front.css').includes('.edf-prea1')) write('css/front.css', read('css/front.css') + FRONT_CSS);
  patch('css/style.css', 'style.css: colores Pre-A1', '.level-A1 {', (m) => m, { marker: '.level-Pre-A1' });
  if (!read('css/style.css').includes('.level-Pre-A1')) write('css/style.css', read('css/style.css') + CSS);
  void MARK;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = DEFAULT_OUT;
  if (process.argv.includes('--patch')) applyPrea1Patches(out);
  syncPrea1Data(out);
}
