#!/usr/bin/env node
/**
 * TOEFL practice bank (src/content/toefl): every task file parses, ids are
 * unique, multiple-choice keys are valid and balanced, Complete the Words
 * paragraphs leave room for ten blanks, Build a Sentence items are well formed.
 * npm run test:toefl
 */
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

const MIN = { 'complete-words': 10, 'daily-life': 10, 'academic-passage': 6, 'choose-response': 20, conversation: 6, announcement: 6, 'academic-talk': 6, 'build-sentence': 20, email: 6, discussion: 6, 'listen-repeat': 6, interview: 6 };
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
