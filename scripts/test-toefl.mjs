#!/usr/bin/env node
/**
 * TOEFL practice bank (src/content/toefl): every task file parses, ids are
 * unique, multiple-choice keys are valid and balanced, Complete the Words
 * paragraphs leave room for ten blanks, Build a Sentence items are well formed,
 * every full practice test (TOEFL_MOCKS in mock.tsx) has its whole slice, and
 * the items that existed before are unchanged (the tests cut the bank by
 * position, so new items may only be appended).
 * npm run test:toefl
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/content/toefl');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, `${f}.json`), 'utf8'));
let errors = 0;
const fail = (m) => (errors++, console.error(`✗ ${m}`));
const ids = new Set();

function mcq(where, q) {
  if (!q.q?.trim() || !q.explain_es?.trim()) fail(`${where}: falta la pregunta o la explicación`);
  if (!Array.isArray(q.options) || q.options.length !== 4) fail(`${where}: debe tener 4 opciones`);
  else if (new Set(q.options).size !== 4) fail(`${where}: opciones repetidas`);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) fail(`${where}: clave fuera de rango`);
}
function balance(file, keys) {
  const n = [0, 0, 0, 0];
  keys.forEach((k) => n[k]++);
  const max = Math.max(...n) / keys.length;
  if (keys.length >= 12 && max > 0.4) fail(`${file}: claves desbalanceadas ${n.join('/')}`);
}
function id(file, x) {
  if (!x.id) fail(`${file}: elemento sin id`);
  if (ids.has(x.id)) fail(`${file}: id repetido ${x.id}`);
  ids.add(x.id);
}

const MIN = { 'complete-words': 16, 'daily-life': 17, 'academic-passage': 12, 'choose-response': 50, conversation: 12, announcement: 12, 'academic-talk': 12, 'build-sentence': 60, email: 10, discussion: 10, 'listen-repeat': 10, interview: 12 };

/**
 * Fingerprint of the items each bank had before the December 2026 expansion
 * (count, first 16 hex of sha256 of JSON.stringify of those items). Mocks 1–3
 * and saved progress refs depend on them, so they must never change.
 */
const FROZEN = {
  'academic-passage': [8, 'd10c99a0faa38370'],
  'academic-talk': [8, 'd581ef53f5d89d8a'],
  announcement: [8, '9e3a5af15349af63'],
  'build-sentence': [30, 'dc64830fb02cdf8a'],
  'choose-response': [30, 'af9ec020a710341b'],
  'complete-words': [12, '6e55490f7841a509'],
  conversation: [8, 'deb49e8b5cbcdc09'],
  'daily-life': [14, '65e1e49e7703a064'],
  discussion: [8, 'c335697b4d7778be'],
  email: [8, 'e8c8d6cc6ac7d146'],
  interview: [10, 'dcfd15d573706da3'],
  'listen-repeat': [8, 'b57167d7f3c4eec4'],
};
for (const [file, [n, hash]] of Object.entries(FROZEN)) {
  const got = crypto.createHash('sha256').update(JSON.stringify(load(file).slice(0, n))).digest('hex').slice(0, 16);
  if (got !== hash) fail(`${file}: cambió alguno de los ${n} ítems originales (solo se puede agregar al final)`);
}

/** Every full test must find its whole slice: PER and TOEFL_MOCKS are read from mock.tsx. */
const MOCK_SRC = fs.readFileSync(path.resolve(DIR, '../../features/toefl/mock.tsx'), 'utf8');
const MOCKS = Number(MOCK_SRC.match(/export const TOEFL_MOCKS = (\d+);/)?.[1]);
const PER = Object.fromEntries([...(MOCK_SRC.match(/const PER[^{]*\{([^}]*)\}/)?.[1] ?? '').matchAll(/'?([\w-]+)'?:\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
if (!MOCKS || Object.keys(PER).length !== 12) fail('no se pudieron leer TOEFL_MOCKS y PER de mock.tsx');
for (let n = 0; n < MOCKS; n++)
  for (const [file, per] of Object.entries(PER)) if (load(file).length < (n + 1) * per) fail(`simulacro ${n + 1}: faltan ítems de ${file} (necesita ${(n + 1) * per})`);
console.log(`simulacros completos: ${MOCKS}`);
for (const [file, min] of Object.entries(MIN)) {
  const d = load(file);
  if (!Array.isArray(d) || d.length < min) fail(`${file}: se esperaban al menos ${min} elementos`);
  const keys = [];
  for (const x of d) {
    id(file, x);
    if (file !== 'interview') for (const [k, q] of (x.questions ?? []).entries()) (mcq(`${x.id} #${k + 1}`, q), keys.push(q.answer));
  }
  if (file === 'choose-response') d.forEach((x) => (mcq(x.id, { ...x, q: x.prompt }), keys.push(x.answer), !['female', 'male'].includes(x.voice) && fail(`${x.id}: voz`)));
  if (keys.length) balance(file, keys);
  if (['conversation', 'announcement', 'academic-talk'].includes(file))
    d.forEach((x) => {
      if (!x.lines?.length || x.lines.some((l) => !l.text?.trim() || !['female', 'male'].includes(l.voice) || /[[\]*<>]/.test(l.text))) fail(`${x.id}: líneas de audio inválidas`);
      if (!x.context_es?.trim()) fail(`${x.id}: falta context_es`);
    });
  if (file === 'complete-words')
    d.forEach((x) => {
      const cut = x.text.search(/[.!?]\s/);
      const rest = x.text.slice(cut + 1).split(/\s+/).filter((w) => /^[A-Za-z]{2,}[^A-Za-z]*$/.test(w));
      if (cut < 0 || rest.length < 20) fail(`${x.id}: el párrafo no deja 10 palabras para completar`);
    });
  if (file === 'build-sentence')
    d.forEach((x) => {
      if (!x.prompt?.trim() || !Array.isArray(x.answer) || x.answer.length < 3 || !/^[.?!]$/.test(x.end ?? '')) fail(`${x.id}: forma inválida`);
      if (x.extra && x.answer.includes(x.extra)) fail(`${x.id}: la palabra que sobra también está en la respuesta`);
      if (!x.explain_es?.trim()) fail(`${x.id}: falta la explicación`);
    });
  if (file === 'email') d.forEach((x) => (x.bullets?.length !== 3 || !x.model?.trim()) && fail(`${x.id}: correo incompleto`));
  if (file === 'discussion') d.forEach((x) => (x.posts?.length !== 2 || !x.model?.trim() || !x.professor?.trim()) && fail(`${x.id}: discusión incompleta`));
  if (file === 'listen-repeat') d.forEach((x) => (x.sentences?.length !== 7 || x.sentences.some((s) => /\d/.test(s))) && fail(`${x.id}: deben ser 7 frases sin cifras`));
  if (file === 'interview') d.forEach((x) => (x.questions?.length !== 4 || !x.intro?.trim()) && fail(`${x.id}: deben ser 4 preguntas`));
  console.log(`${file}: ${d.length}`);
}
console.log(errors ? `\n${errors} error(es)` : '\nTOEFL: todo en orden');
process.exit(errors ? 1 : 0);
