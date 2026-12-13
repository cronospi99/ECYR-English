#!/usr/bin/env node
/**
 * iTEP practice bank (src/content/itep): every file parses, ids are unique,
 * set sizes match the real test (13 + 12 grammar, 4 short conversations…),
 * there are enough items for every full practice test, multiple-choice keys
 * are valid and balanced, error-identification sentences have exactly four
 * underlined parts and fill-in-the-blank sentences exactly one blank.
 * npm run test:itep
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/content/itep');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, `${f}.json`), 'utf8'));
const MOCKS = Number(/ITEP_MOCKS = (\d+)/.exec(fs.readFileSync(path.join(DIR, 'index.ts'), 'utf8'))?.[1] ?? 0);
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
