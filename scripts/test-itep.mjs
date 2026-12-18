#!/usr/bin/env node
/**
 * iTEP practice bank (src/content/itep): every file parses, ids are unique,
 * set sizes match the real test (13 + 12 grammar, 4 short conversations…),
 * there are enough items for every full practice test, multiple-choice keys
 * are valid and balanced, error-identification sentences have exactly four
 * underlined parts and fill-in-the-blank sentences exactly one blank.
 * Full practice tests cut every bank by position (test n = set n of each
 * part), so the items that already existed must never change: the start of
 * every bank is checked against a frozen fingerprint, and so are the items of
 * Practice Tests 1–4 (their refs and history depend on them).
 * npm run test:itep
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/content/itep');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, `${f}.json`), 'utf8'));
const INDEX = fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8');
const MOCKS = Number(/ITEP_MOCKS = (\d+)/.exec(INDEX)?.[1] ?? 0);
const EXPECTED_MOCKS = 6;
const TASKS = ['fill-blank', 'error-id', 'short-talks', 'conversation', 'lecture', 'reading-1', 'reading-2', 'writing-1', 'writing-2', 'speaking-1', 'speaking-2'];
/** Same cut as itepSets() in index.ts: flat banks by the real part size, the rest one item per set. */
const SET_SIZE = { 'fill-blank': 13, 'error-id': 12, 'short-talks': 4 };
const hash = (v) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
/** Items that existed before Practice Tests 5 and 6: [how many, fingerprint of that prefix]. Never edit these. */
const FROZEN = {
  'fill-blank': [52, '78246f60cb9f80ae'],
  'error-id': [48, '999033063af5e006'],
  'short-talks': [24, 'b29ca61f2bfa26ff'],
  conversation: [6, '48807d54e0511b39'],
  lecture: [6, 'bdb11971a73aac15'],
  'reading-1': [6, 'e7cc2bea793511e7'],
  'reading-2': [6, '307563e0ce842dca'],
  'writing-1': [8, '7c4b86077d4026b3'],
  'writing-2': [8, 'c3f94478be523a72'],
  'speaking-1': [12, '5f2cae9c02ecbdcd'],
  'speaking-2': [8, '4a69e224b30f37ea'],
};
/** Item ids of Practice Tests 1–4, part by part (refs itep:mock:test-1…4). */
const FROZEN_MOCKS = { 1: '45cca4e849ea171c', 2: '04d06c20f27500f1', 3: 'b3049a75dbdea403', 4: 'c2c129ada09bfdc1' };
let errors = 0;
const fail = (m) => (errors++, console.error(`✗ ${m}`));
const ids = new Set();
const words = (t) => t.trim().split(/\s+/).length;

function id(file, x) {
  if (!x.id) fail(`${file}: falta id`);
  else if (ids.has(x.id)) fail(`${file}: id repetido ${x.id}`);
  ids.add(x.id);
}
function mcq(where, q, keys) {
  if (!q.q?.trim() || !q.explain_es?.trim()) fail(`${where}: falta la pregunta o la explicación`);
  if (!Array.isArray(q.options) || q.options.length !== 4) fail(`${where}: debe tener 4 opciones`);
  else if (new Set(q.options).size !== 4) fail(`${where}: opciones repetidas`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) fail(`${where}: clave fuera de rango`);
  keys?.push(q.answer);
}
function balance(file, keys) {
  const n = [0, 0, 0, 0];
  keys.forEach((k) => n[k]++);
  if (keys.length >= 12 && Math.max(...n) / keys.length > 0.4) fail(`${file}: claves desbalanceadas ${n.join('/')}`);
}
function enough(file, list, perSet) {
  if (list.length < MOCKS * perSet) fail(`${file}: ${list.length} ítems, hacen falta ${MOCKS * perSet} para ${MOCKS} simulacros`);
  if (list.length % perSet) fail(`${file}: ${list.length} ítems no se dividen en grupos de ${perSet}`);
}
const lines = (where, ls) => {
  if (!Array.isArray(ls) || ls.length < 2) return fail(`${where}: faltan líneas`);
  for (const l of ls) if (!l.text?.trim() || !['female', 'male'].includes(l.voice)) fail(`${where}: línea sin texto o con voz inválida`);
};

if (MOCKS < 1) fail('index.ts: no se encontró ITEP_MOCKS');
if (MOCKS !== EXPECTED_MOCKS) fail(`index.ts: ITEP_MOCKS = ${MOCKS}, se esperan ${EXPECTED_MOCKS} simulacros`);
const sizes = /ITEP_SET_SIZE[^=]*=\s*\{([^}]*)\}/.exec(INDEX)?.[1] ?? '';
for (const [t, n] of Object.entries(SET_SIZE)) if (!new RegExp(`'${t}':\\s*${n}\\b`).test(sizes)) fail(`index.ts: ITEP_SET_SIZE de ${t} debe seguir siendo ${n}`);

// Existing items unchanged and every full practice test complete
{
  const banks = Object.fromEntries(TASKS.map((t) => [t, load(t)]));
  for (const t of TASKS) {
    const [n, h] = FROZEN[t];
    if (banks[t].length < n) fail(`${t}: tiene ${banks[t].length} ítems, antes tenía ${n} (no se pueden borrar)`);
    else if (hash(banks[t].slice(0, n)) !== h) fail(`${t}: cambió alguno de los primeros ${n} ítems (solo se puede agregar al final)`);
  }
  const used = new Map();
  for (let test = 1; test <= MOCKS; test++) {
    const parts = TASKS.map((t) => {
      const size = SET_SIZE[t] ?? 1;
      const items = banks[t].slice((test - 1) * size, test * size);
      if (items.length !== size) fail(`Practice Test ${test}: a ${t} le faltan ítems (${items.length} de ${size})`);
      return items.map((x) => x.id);
    });
    for (const i of parts.flat()) {
      if (used.has(i)) fail(`Practice Test ${test}: ${i} ya está en el Practice Test ${used.get(i)}`);
      used.set(i, test);
    }
    if (FROZEN_MOCKS[test] && hash(parts) !== FROZEN_MOCKS[test]) fail(`Practice Test ${test}: cambiaron sus ítems (su historial dejaría de corresponder)`);
  }
}

// Grammar
{
  const fb = load('fill-blank');
  const keys = [];
  enough('fill-blank', fb, 13);
  for (const x of fb) {
    id('fill-blank', x);
    if (x.sentence.split('___').length !== 2) fail(`${x.id}: debe tener exactamente un "___"`);
    mcq(x.id, { q: x.sentence, ...x }, keys);
  }
  balance('fill-blank', keys);

  const ei = load('error-id');
  const ek = [];
  enough('error-id', ei, 12);
  for (const x of ei) {
    id('error-id', x);
    const parts = x.sentence.match(/\[[^\]]+\]/g) ?? [];
    if (parts.length !== 4) fail(`${x.id}: debe tener 4 partes subrayadas, tiene ${parts.length}`);
    if (/\[[^\]]*\[|\][^[]*\]/.test(x.sentence)) fail(`${x.id}: corchetes mal cerrados`);
    if (!Number.isInteger(x.answer) || x.answer < 0 || x.answer > 3) fail(`${x.id}: clave fuera de rango`);
    if (!x.fix?.trim() || !x.explain_es?.trim()) fail(`${x.id}: falta la corrección o la explicación`);
    if (parts[x.answer] && parts[x.answer].slice(1, -1).trim() === x.fix.trim()) fail(`${x.id}: la corrección es igual al texto original`);
    ek.push(x.answer);
  }
  balance('error-id', ek);
}

// Listening
{
  const st = load('short-talks');
  const keys = [];
  enough('short-talks', st, 4);
  for (const x of st) {
    id('short-talks', x);
    lines(x.id, x.lines);
    mcq(x.id, x.q, keys);
  }
  balance('short-talks', keys);
  for (const [file, n, min, max] of [
    ['conversation', 4, 250, 450],
    ['lecture', 6, 480, 700],
  ]) {
    const list = load(file);
    const k = [];
    enough(file, list, 1);
    for (const x of list) {
      id(file, x);
      lines(x.id, x.lines);
      const w = words(x.lines.map((l) => l.text).join(' '));
      if (w < min || w > max) fail(`${x.id}: ${w} palabras (se esperan ${min}–${max})`);
      if (x.questions?.length !== n) fail(`${x.id}: debe tener ${n} preguntas`);
      x.questions?.forEach((q, i) => mcq(`${x.id} P${i + 1}`, q, k));
    }
    balance(file, k);
  }
}

// Reading
for (const [file, n, min, max] of [
  ['reading-1', 4, 200, 300],
  ['reading-2', 6, 400, 500],
]) {
  const list = load(file);
  const k = [];
  enough(file, list, 1);
  for (const x of list) {
    id(file, x);
    const w = words(x.paragraphs.join(' '));
    if (w < min || w > max) fail(`${x.id}: ${w} palabras (se esperan ${min}–${max})`);
    if (x.questions?.length !== n) fail(`${x.id}: debe tener ${n} preguntas`);
    x.questions?.forEach((q, i) => mcq(`${x.id} P${i + 1}`, q, k));
  }
  balance(file, k);
}

// Writing and speaking
for (const [file, min, max] of [
  ['writing-1', 80, 140],
  ['writing-2', 220, 330],
  ['speaking-1', 60, 130],
  ['speaking-2', 100, 180],
]) {
  const list = load(file);
  enough(file, list, 1);
  for (const x of list) {
    id(file, x);
    if (!x.prompt?.trim() || !x.model?.trim() || !x.tips_es?.length) fail(`${x.id}: falta el enunciado, el modelo o los consejos`);
    const w = words(x.model ?? '');
    if (w < min || w > max) fail(`${x.id}: el modelo tiene ${w} palabras (se esperan ${min}–${max})`);
  }
}

if (errors) {
  console.error(`\n${errors} error(es) en el banco iTEP`);
  process.exit(1);
}
console.log(`iTEP: ${ids.size} ítems, ${MOCKS} simulacros completos, todo en orden`);
console.log(`  ${TASKS.map((t) => `${t} ${load(t).length}`).join(' · ')}`);
