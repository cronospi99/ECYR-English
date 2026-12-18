#!/usr/bin/env node
/**
 * Linguaskill practice bank (src/content/linguaskill): every task file
 * parses and follows its schema (types.ts), ids are unique, answer keys are
 * valid, each part has its minimum size and enough items per CEFR level for
 * the adaptive test, the original items are unchanged (the bank only grows at
 * the end of each array, so progress refs and practice set ids stay put) and
 * sentence-completion keys are really said in the recording.
 * node scripts/test-linguaskill.mjs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/content/linguaskill');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, `${f}.json`), 'utf8'));
let errors = 0;
const fail = (m) => (errors++, console.error(`✗ ${m}`));
const ids = new Set();
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const str = (v) => typeof v === 'string' && v.trim().length > 0;
const strs = (v, n) => Array.isArray(v) && v.length >= n && v.every(str);

// --------------------------------------------------------------- files --

/** file → [practice key, id prefix, minimum size, levels it uses, minimum items per level]. */
const PARTS = {
  'reading-notice': ['notice', 'ls-rn-', 25, LEVELS, 5],
  'reading-gap': ['gap', 'ls-rg-', 30, LEVELS, 6],
  'reading-cloze': ['cloze', 'ls-rc-', 16, LEVELS, 3],
  'reading-open-cloze': ['open-cloze', 'ls-ro-', 16, LEVELS, 3],
  'reading-short': ['short', 'ls-rs-', 16, LEVELS, 3],
  'reading-long': ['long', 'ls-rl-', 12, LEVELS, 2],
  'reading-gapped': ['gapped', 'ls-rx-', 12, ['A2', 'B1', 'B2', 'C1'], 3],
  'reading-matching': ['matching', 'ls-rm-', 12, ['A2', 'B1', 'B2', 'C1'], 3],
  'listening-one': ['one', 'ls-l1-', 30, LEVELS, 6],
  'listening-two': ['two', 'ls-l2-', 10, LEVELS, 2],
  'listening-five': ['five', 'ls-l5-', 12, LEVELS, 2],
  'listening-sentence': ['sentence', 'ls-ls-', 12, ['A2', 'B1', 'B2', 'C1'], 2],
  'listening-match-one': ['match-one', 'ls-lm-', 12, ['A2', 'B1', 'B2', 'C1'], 3],
  'listening-match-two': ['match-two', 'ls-lt-', 12, ['A2', 'B1', 'B2', 'C1'], 2],
  'speaking-warmup': ['warmup', 'ls-sw-', 10],
  'speaking-presentation': ['presentation', 'ls-sp-', 10],
  'speaking-summary': ['summary', 'ls-su-', 10],
  'speaking-recommendation': ['recommendation', 'ls-sr-', 10],
  'speaking-argument': ['argument', 'ls-sa-', 10],
  'writing-email': ['email', 'ls-we-', 12],
  'writing-essay': ['essay', 'ls-ws-', 12],
};

/** The bank before it was extended: item count and a hash of those items, which must never change. */
const ORIGINAL = {
  'listening-five': [5, 'c91699ae1c19190d'],
  'listening-match-one': [5, '1483f74f060bbe80'],
  'listening-match-two': [5, 'b3c3376781ccc270'],
  'listening-one': [30, '834cdd07c5f12856'],
  'listening-sentence': [5, '933f55f958e2a89b'],
  'listening-two': [10, 'c862c58c7bf90454'],
  'reading-cloze': [10, 'c58b428686665df1'],
  'reading-gap': [30, '75a19f0c6022b890'],
  'reading-gapped': [6, '436714a90be75512'],
  'reading-long': [5, 'ffdd2dd77a66f1a8'],
  'reading-matching': [5, 'a647285a7df06b39'],
  'reading-notice': [25, 'd6128f21a9baa1fc'],
  'reading-open-cloze': [10, '90d6101be9c6629e'],
  'reading-short': [10, '3bbdaf8b278be680'],
  'speaking-argument': [6, '3aca67452384539b'],
  'speaking-presentation': [8, '17ccb3fdb3e238bf'],
  'speaking-recommendation': [6, 'afd241b8f8235f83'],
  'speaking-summary': [6, 'fd3df83ea432a29c'],
  'speaking-warmup': [5, '713b9e683dcdfd7d'],
  'writing-email': [8, '609b079249e39f14'],
  'writing-essay': [8, 'e63de4440c1f3022'],
};

const onDisk = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
for (const f of onDisk) if (!PARTS[f]) fail(`${f}.json no está en la lista de partes del test`);

// ------------------------------------------------------------- helpers --

function mcq(where, q, n) {
  if (!str(q.q) || !str(q.explain_es)) fail(`${where}: falta la pregunta o la explicación`);
  const opts = Array.isArray(n) ? n : [n];
  if (!Array.isArray(q.options) || !opts.includes(q.options.length)) fail(`${where}: se esperaban ${opts.join(' o ')} opciones`);
  else {
    if (!q.options.every(str)) fail(`${where}: opción vacía`);
    if (new Set(q.options.map(norm)).size !== q.options.length) fail(`${where}: opciones repetidas`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) fail(`${where}: clave fuera de rango`);
  }
}
function lines(where, ls) {
  if (!Array.isArray(ls) || !ls.length) return fail(`${where}: sin guion de audio`);
  ls.forEach((l, i) => {
    if (typeof l.speaker !== 'string') fail(`${where} línea ${i + 1}: falta speaker`);
    if (l.voice !== 'female' && l.voice !== 'male') fail(`${where} línea ${i + 1}: voice debe ser female o male`);
    if (!str(l.text)) fail(`${where} línea ${i + 1}: texto vacío`);
  });
}
/** Gaps {1}…{n}, each once and in order. */
function markers(where, text, n) {
  const found = [...text.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
  if (found.join(',') !== Array.from({ length: n }, (_, i) => i + 1).join(',')) fail(`${where}: huecos ${found.join(',')} (se esperaban 1…${n} en orden)`);
}
function distinctKeys(where, answers, n, size) {
  if (!Array.isArray(answers) || answers.length !== n) return fail(`${where}: se esperaban ${n} claves`);
  if (!answers.every((a) => Number.isInteger(a) && a >= 0 && a < size)) fail(`${where}: clave fuera de rango`);
  if (new Set(answers).size !== answers.length) fail(`${where}: claves repetidas`);
}
function balance(file, keys, size) {
  if (keys.length < 12) return;
  const n = Array(size).fill(0);
  keys.forEach((k) => n[k]++);
  if (Math.max(...n) / keys.length > 0.5) fail(`${file}: claves desbalanceadas ${n.join('/')}`);
}
function productive(where, x) {
  if (!strs(x.tips_es, 3)) fail(`${where}: tips_es incompletos`);
  if (!strs(x.useful, 4)) fail(`${where}: useful incompleto`);
  if (!str(x.model) || words(x.model) < 80) fail(`${where}: el modelo es demasiado corto`);
}

// --------------------------------------------------------------- items --

const CHECK = {
  notice(w, x, keys) {
    if (!['notice', 'label', 'message', 'email', 'sign', 'note'].includes(x.kind)) fail(`${w}: kind inválido`);
    if (!str(x.text)) fail(`${w}: sin texto`);
    mcq(w, x, 3);
    keys.push(x.answer);
  },
  gap(w, x, keys) {
    if ((x.sentence.match(/___/g) ?? []).length !== 1) fail(`${w}: la oración debe tener un solo ___`);
    mcq(w, { ...x, q: x.sentence }, [3, 4]);
    keys.push(x.answer);
  },
  cloze(w, x, keys) {
    if (!str(x.title) || !str(x.text)) fail(`${w}: falta título o texto`);
    markers(w, x.text, x.gaps.length);
    if (x.gaps.length !== 5) fail(`${w}: se esperaban 5 huecos`);
    x.gaps.forEach((g, i) => {
      mcq(`${w} hueco ${i + 1}`, { ...g, q: 'gap' }, 4);
      keys.push(g.answer);
    });
  },
  'open-cloze'(w, x) {
    if (!str(x.title) || !str(x.text)) fail(`${w}: falta título o texto`);
    markers(w, x.text, x.gaps.length);
    if (x.gaps.length !== 5) fail(`${w}: se esperaban 5 huecos`);
    x.gaps.forEach((g, i) => {
      if (!strs(g.answers, 1)) fail(`${w} hueco ${i + 1}: sin respuestas`);
      else if (!g.answers.every((a) => a === a.toLowerCase() && !/\s/.test(a.trim()))) fail(`${w} hueco ${i + 1}: las respuestas deben ser una palabra en minúscula`);
      if (!str(g.explain_es)) fail(`${w} hueco ${i + 1}: sin explicación`);
    });
  },
  short(w, x, keys) {
    if (!str(x.title) || !strs(x.paragraphs, 1)) fail(`${w}: falta título o texto`);
    if (x.questions.length !== 2) fail(`${w}: se esperaban 2 preguntas`);
    x.questions.forEach((q, i) => (mcq(`${w} P${i + 1}`, q, 3), keys.push(q.answer)));
  },
  long(w, x, keys) {
    if (!str(x.title) || !strs(x.paragraphs, 3)) fail(`${w}: falta título o párrafos`);
    if (x.questions.length !== 5) fail(`${w}: se esperaban 5 preguntas`);
    x.questions.forEach((q, i) => (mcq(`${w} P${i + 1}`, q, 4), keys.push(q.answer)));
  },
  gapped(w, x) {
    if (x.kind !== 'sentence' && x.kind !== 'paragraph') fail(`${w}: kind inválido`);
    markers(w, x.paragraphs.join('\n'), 5);
    if (x.kind === 'paragraph' && x.paragraphs.filter((p) => /^\{\d\}$/.test(p.trim())).length !== 5) fail(`${w}: en kind paragraph cada hueco es un párrafo solo`);
    const size = x.kind === 'sentence' ? 8 : 6;
    if (!strs(x.options, size) || x.options.length !== size) fail(`${w}: se esperaban ${size} opciones`);
    if (new Set(x.options).size !== x.options.length) fail(`${w}: opciones repetidas`);
    distinctKeys(w, x.answers, 5, size);
    if (!strs(x.explain_es, 5) || x.explain_es.length !== 5) fail(`${w}: se esperaban 5 explicaciones`);
  },
  matching(w, x) {
    if (!str(x.title) || !str(x.question)) fail(`${w}: falta título o instrucción`);
    if (x.texts?.length !== 4 || !x.texts.every((t) => str(t.title) && str(t.text))) fail(`${w}: se esperaban 4 textos con título`);
    if (!Array.isArray(x.prompts) || x.prompts.length < 5) fail(`${w}: se esperaban al menos 5 afirmaciones`);
    x.prompts.forEach((p, i) => {
      if (!str(p.q) || !str(p.explain_es)) fail(`${w} afirmación ${i + 1}: incompleta`);
      if (!Number.isInteger(p.answer) || p.answer < 0 || p.answer > 3) fail(`${w} afirmación ${i + 1}: clave fuera de rango`);
    });
    if (new Set(x.prompts.map((p) => p.answer)).size !== 4) fail(`${w}: cada texto debe ser la respuesta al menos una vez`);
  },
  one(w, x, keys) {
    if (!str(x.context)) fail(`${w}: sin contexto`);
    lines(w, x.lines);
    mcq(w, x.q, 3);
    keys.push(x.q.answer);
  },
  two(w, x, keys) {
    if (!str(x.title) || !str(x.context)) fail(`${w}: falta título o contexto`);
    lines(w, x.lines);
    if (x.questions.length !== 2) fail(`${w}: se esperaban 2 preguntas`);
    x.questions.forEach((q, i) => (mcq(`${w} P${i + 1}`, q, 3), keys.push(q.answer)));
  },
  five(w, x, keys) {
    if (!str(x.title) || !str(x.context)) fail(`${w}: falta título o contexto`);
    lines(w, x.lines);
    if (x.questions.length !== 5) fail(`${w}: se esperaban 5 preguntas`);
    x.questions.forEach((q, i) => (mcq(`${w} P${i + 1}`, q, 3), keys.push(q.answer)));
  },
  sentence(w, x) {
    if (!str(x.title) || !str(x.context)) fail(`${w}: falta título o contexto`);
    lines(w, x.lines);
    if (x.sentences.length !== 5) fail(`${w}: se esperaban 5 oraciones`);
    const heard = ` ${norm(x.lines.map((l) => l.text).join(' '))} `;
    x.sentences.forEach((s, i) => {
      const at = `${w} oración ${i + 1}`;
      if ((s.text.match(/___/g) ?? []).length !== 1) fail(`${at}: debe tener un solo ___`);
      if (!strs(s.answers, 1)) return fail(`${at}: sin respuestas`);
      if (!s.answers.every((a) => a === a.toLowerCase())) fail(`${at}: las respuestas deben ir en minúscula`);
      if (words(s.answers[0]) > 3) fail(`${at}: la clave tiene más de tres palabras`);
      if (!s.answers.some((a) => heard.includes(` ${norm(a)} `))) fail(`${at}: ninguna respuesta aparece tal cual en el audio`);
      if (!str(s.explain_es)) fail(`${at}: sin explicación`);
    });
  },
  'match-one'(w, x) {
    if (!str(x.title) || !str(x.context) || !str(x.question)) fail(`${w}: falta título, contexto o pregunta`);
    if (x.speakers?.length !== 5) fail(`${w}: se esperaban 5 hablantes`);
    x.speakers.forEach((sp, i) => lines(`${w} hablante ${i + 1}`, sp));
    if (!strs(x.options, 8) || x.options.length !== 8) fail(`${w}: se esperaban 8 opciones`);
    distinctKeys(w, x.answers, 5, 8);
    if (!strs(x.explain_es, 5) || x.explain_es.length !== 5) fail(`${w}: se esperaban 5 explicaciones`);
  },
  'match-two'(w, x) {
    if (!str(x.title) || !str(x.context)) fail(`${w}: falta título o contexto`);
    if (x.speakers?.length !== 3) fail(`${w}: se esperaban 3 hablantes`);
    x.speakers.forEach((sp, i) => lines(`${w} hablante ${i + 1}`, sp));
    if (x.tasks?.length !== 2) fail(`${w}: se esperaban 2 tareas`);
    x.tasks.forEach((t, i) => {
      if (!str(t.question) || !strs(t.options, 5) || t.options.length !== 5) fail(`${w} tarea ${i + 1}: pregunta y 5 opciones`);
      distinctKeys(`${w} tarea ${i + 1}`, t.answers, 3, 5);
    });
    if (!strs(x.explain_es, 6) || x.explain_es.length !== 6) fail(`${w}: se esperaban 6 explicaciones`);
  },
  warmup(w, x) {
    if (!strs(x.questions, 3) || x.questions.length !== 3) fail(`${w}: se esperaban 3 preguntas`);
  },
  presentation(w, x) {
    if (!str(x.topic) || !strs(x.bullets, 3) || x.bullets.length !== 3) fail(`${w}: tema y 3 viñetas`);
    productive(w, x);
  },
  summary(w, x) {
    if (!str(x.title) || !str(x.context)) fail(`${w}: falta título o contexto`);
    lines(w, x.lines);
    if (new Set(x.lines.map((l) => l.speaker)).size < 2) fail(`${w}: la reunión necesita al menos dos voces`);
    if (!strs(x.keyPoints, 4) || x.keyPoints.length !== 4) fail(`${w}: se esperaban 4 puntos clave`);
    if (!strs(x.questions, 3) || x.questions.length !== 3) fail(`${w}: se esperaban 3 preguntas`);
    productive(w, x);
  },
  recommendation(w, x) {
    if (!str(x.message?.from) || !str(x.message?.text)) fail(`${w}: mensaje incompleto`);
    if (x.options?.length !== 3 || !x.options.every((o) => str(o.name) && strs(o.details, 3))) fail(`${w}: 3 opciones con detalles`);
    if (!str(x.task)) fail(`${w}: sin consigna`);
    productive(w, x);
  },
  argument(w, x) {
    if (!str(x.statement) || !strs(x.for, 2) || !strs(x.against, 2)) fail(`${w}: afirmación y argumentos`);
    productive(w, x);
  },
  email(w, x) {
    if (x.part !== 1 || x.minWords !== 50) fail(`${w}: part 1 y minWords 50`);
    if (!str(x.input?.from) || !str(x.input?.subject) || !str(x.input?.text)) fail(`${w}: falta el email recibido`);
    writing(w, x);
  },
  essay(w, x) {
    if (x.part !== 2 || x.minWords !== 250 || x.input) fail(`${w}: part 2, minWords 250 y sin input`);
    writing(w, x);
  },
};
function writing(w, x) {
  if (!str(x.title) || !str(x.prompt)) fail(`${w}: falta título o consigna`);
  if (!strs(x.points, 3) || x.points.length !== 3) fail(`${w}: se esperaban 3 puntos`);
  if (!strs(x.tips_es, 3) || !strs(x.useful, 4)) fail(`${w}: tips o frases útiles incompletos`);
  if (!str(x.model) || words(x.model) < x.minWords) fail(`${w}: el modelo no llega a ${x.minWords} palabras`);
}

/** Practice set ids, as src/features/linguaskill/convert.ts builds them. */
function practiceSets(key, items) {
  const per = key === 'notice' || key === 'gap' || key === 'one' ? 5 : key === 'short' || key === 'two' ? 2 : 1;
  const out = new Map();
  for (const lv of LEVELS) {
    const idx = items.map((x, i) => [x, i]).filter(([x]) => x.level === lv);
    for (let k = 0; k < idx.length; k += per) out.set(`${lv.toLowerCase()}-${Math.floor(k / per) + 1}`, idx.slice(k, k + per).map(([x]) => x.id).join(','));
  }
  return out;
}

// ----------------------------------------------------------------- run --

let total = 0;
for (const [file, [key, prefix, min, levels, perLevel]] of Object.entries(PARTS)) {
  if (!onDisk.includes(file)) {
    fail(`${file}.json no existe`);
    continue;
  }
  const items = load(file);
  if (!Array.isArray(items)) {
    fail(`${file}: no es un arreglo`);
    continue;
  }
  total += items.length;
  if (items.length < min) fail(`${file}: ${items.length} elementos, se esperaban al menos ${min}`);

  const [n, hash] = ORIGINAL[file];
  const got = crypto.createHash('sha256').update(JSON.stringify(items.slice(0, n))).digest('hex').slice(0, 16);
  if (got !== hash) fail(`${file}: los ${n} ítems originales cambiaron (solo se puede agregar al final)`);

  const keys = [];
  items.forEach((x, i) => {
    const w = `${file}[${i}] ${x.id ?? ''}`;
    if (!str(x.id) || !x.id.startsWith(prefix)) fail(`${w}: el id debe empezar por ${prefix}`);
    if (ids.has(x.id)) fail(`${w}: id repetido`);
    ids.add(x.id);
    if (levels) {
      if (!levels.includes(x.level)) fail(`${w}: nivel ${x.level} fuera de ${levels.join('/')}`);
    } else if (x.level !== undefined) fail(`${w}: esta parte no lleva nivel`);
    try {
      CHECK[key](w, x, keys);
    } catch (e) {
      fail(`${w}: estructura inválida (${e.message})`);
    }
  });
  balance(file, keys, key === 'long' || key === 'cloze' ? 4 : 3);

  if (levels) {
    const count = Object.fromEntries(levels.map((l) => [l, items.filter((x) => x.level === l).length]));
    for (const l of levels) if (count[l] < perLevel) fail(`${file}: solo ${count[l]} ítem(s) de ${l} (mínimo ${perLevel} para el test adaptativo)`);
    const before = practiceSets(key, items.slice(0, n));
    const after = practiceSets(key, items);
    for (const [sid, list] of before) if (after.get(sid) !== list) fail(`${file}: el set de práctica ${sid} cambió de contenido`);
    console.log(`  ${file.padEnd(24)} ${String(items.length).padStart(3)}  ${levels.map((l) => `${l}:${count[l]}`).join(' ')}`);
  } else console.log(`  ${file.padEnd(24)} ${String(items.length).padStart(3)}`);
}

if (errors) {
  console.error(`\n${errors} error(es) en el banco Linguaskill.`);
  process.exit(1);
}
console.log(`\n✓ Banco Linguaskill: ${Object.keys(PARTS).length} partes, ${total} ítems, ${ids.size} ids únicos, originales intactos.`);
