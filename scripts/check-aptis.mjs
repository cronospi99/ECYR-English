#!/usr/bin/env node
/**
 * Validates the APTIS practice bank (src/content/aptis/*.json): shapes, counts,
 * answer keys, word limits and picture paths.
 *
 *   node scripts/check-aptis.mjs            every file
 *   node scripts/check-aptis.mjs grammar    only those files
 *
 * Errors fail the run (exit 1); warnings are advice (answer balance, lengths).
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src/content/aptis');

const TARGET = {
  grammar: 150,
  vocab: 30,
  'reading-sentences': 12,
  'reading-order': 18,
  'reading-opinions': 10,
  'reading-long': 8,
  'listening-info': 80,
  'listening-speakers': 10,
  'listening-opinions': 10,
  'listening-monologues': 16,
  writing: 8,
  speaking: 8,
};
const LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);
const VOICES = new Set(['female', 'male']);

const only = process.argv.slice(2);
const files = only.length ? only : Object.keys(TARGET);
let errors = 0;
let warnings = 0;
const err = (f, id, m) => { errors++; console.log(`  ✗ ${f} ${id ?? ''}: ${m}`); };
const warn = (f, id, m) => { warnings++; console.log(`  ! ${f} ${id ?? ''}: ${m}`); };
const words = (s) => String(s ?? '').trim().split(/\s+/).filter(Boolean).length;
const str = (x) => typeof x === 'string' && x.trim().length > 0;
const ids = new Map();

function choice(f, id, o, n = 3) {
  if (!Array.isArray(o.options) || o.options.length !== n) err(f, id, `needs ${n} options`);
  else if (new Set(o.options.map((x) => String(x).trim().toLowerCase())).size !== n) err(f, id, 'repeated options');
  if (!Number.isInteger(o.answer) || o.answer < 0 || o.answer >= n) err(f, id, 'answer out of range');
  if (!str(o.explain_es)) err(f, id, 'explain_es missing');
}
function lines(f, id, ls) {
  if (!Array.isArray(ls) || !ls.length) return err(f, id, 'lines missing');
  for (const l of ls) {
    if (typeof l.speaker !== 'string') err(f, id, 'line.speaker must be a string');
    if (!VOICES.has(l.voice)) err(f, id, `line.voice "${l.voice}"`);
    if (!str(l.text)) err(f, id, 'empty line');
  }
}
function balance(f, keys, n) {
  if (keys.length < 12) return;
  const c = Array(n).fill(0);
  keys.forEach((k) => c[k]++);
  const max = Math.max(...c) / keys.length;
  if (max > 1 / n + 0.17) warn(f, '', `answer key unbalanced ${c.join('/')}`);
}
function picture(f, id, p) {
  if (!p || !str(p.image) || !str(p.alt)) return err(f, id, 'picture needs image and alt');
  if (!p.image.startsWith('/')) err(f, id, `image path must start with / (${p.image})`);
  else if (!existsSync(join(root, 'public', p.image))) err(f, id, `image not found ${p.image}`);
}

const CHECK = {
  grammar(f, it) {
    if ((it.sentence.match(/___/g) ?? []).length !== 1) err(f, it.id, 'sentence needs exactly one ___');
    choice(f, it.id, it);
    return [it.answer];
  },
  vocab(f, it) {
    if (!['synonym', 'definition', 'usage', 'collocation'].includes(it.type)) err(f, it.id, 'bad type');
    if (!str(it.instruction)) err(f, it.id, 'instruction missing');
    if (it.prompts?.length !== 5) err(f, it.id, 'needs 5 prompts');
    if (it.options?.length !== 10) err(f, it.id, 'needs 10 options');
    if (it.answers?.length !== 5 || it.answers.some((a) => !Number.isInteger(a) || a < 0 || a > 9)) err(f, it.id, 'needs 5 answers 0–9');
    else if (new Set(it.answers).size !== 5) err(f, it.id, 'answers must differ');
    if (it.explain_es?.length !== 5) err(f, it.id, 'needs 5 explain_es');
    if (it.type === 'usage' && it.prompts?.some((p) => !p.includes('___'))) err(f, it.id, 'usage prompts need ___');
    return [];
  },
  'reading-sentences'(f, it) {
    if (!str(it.title) || !str(it.greeting) || !str(it.signoff)) err(f, it.id, 'title, greeting, signoff');
    if (it.sentences?.length !== 5) err(f, it.id, 'needs 5 sentences');
    for (const s of it.sentences ?? []) {
      if ((s.text.match(/___/g) ?? []).length !== 1) err(f, it.id, `sentence needs one ___: ${s.text}`);
      choice(f, it.id, s);
    }
    return (it.sentences ?? []).map((s) => s.answer);
  },
  'reading-order'(f, it) {
    if (!str(it.title)) err(f, it.id, 'title');
    if (it.sentences?.length !== 6 || it.sentences.some((s) => !str(s))) err(f, it.id, 'needs 6 sentences');
    if (!str(it.explain_es)) err(f, it.id, 'explain_es');
    return [];
  },
  'reading-opinions'(f, it) {
    if (!str(it.topic) || !str(it.question)) err(f, it.id, 'topic, question');
    if (it.people?.length !== 4) err(f, it.id, 'needs 4 people');
    for (const p of it.people ?? []) {
      if (!str(p.name)) err(f, it.id, 'person name');
      const w = words(p.text);
      if (w < 45 || w > 140) warn(f, it.id, `${p.name} text ${w} words (aim 60–110)`);
    }
    if (it.statements?.length !== 7) err(f, it.id, 'needs 7 statements');
    const used = new Set();
    for (const s of it.statements ?? []) {
      if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer > 3) err(f, it.id, 'statement answer 0–3');
      used.add(s.answer);
      if (!str(s.explain_es)) err(f, it.id, 'statement explain_es');
    }
    if (used.size < 4) err(f, it.id, 'every person should match at least one statement');
    return [];
  },
  'reading-long'(f, it) {
    if (it.paragraphs?.length !== 7) err(f, it.id, 'needs 7 paragraphs');
    if (it.headings?.length !== 8) err(f, it.id, 'needs 8 headings');
    if (it.answers?.length !== 7 || new Set(it.answers).size !== 7 || it.answers.some((a) => a < 0 || a > 7)) err(f, it.id, 'needs 7 different answers 0–7');
    if (it.explain_es?.length !== 7) err(f, it.id, 'needs 7 explain_es');
    const w = (it.paragraphs ?? []).reduce((a, p) => a + words(p), 0);
    if (w < 550 || w > 900) warn(f, it.id, `${w} words (aim ≈750)`);
    return [];
  },
  'listening-info'(f, it) {
    if (!str(it.context) || !str(it.q)) err(f, it.id, 'context, q');
    lines(f, it.id, it.lines);
    choice(f, it.id, it);
    return [it.answer];
  },
  'listening-speakers'(f, it) {
    if (!str(it.topic) || !str(it.question)) err(f, it.id, 'topic, question');
    if (it.speakers?.length !== 4) err(f, it.id, 'needs 4 speakers');
    for (const s of it.speakers ?? []) {
      if (!str(s.name) || !VOICES.has(s.voice) || !str(s.text)) err(f, it.id, 'speaker shape');
      const w = words(s.text);
      if (w < 40 || w > 130) warn(f, it.id, `${s.name} ${w} words (aim 50–100)`);
    }
    if (it.options?.length !== 6) err(f, it.id, 'needs 6 options');
    if (it.answers?.length !== 4 || new Set(it.answers).size !== 4 || it.answers.some((a) => a < 0 || a > 5)) err(f, it.id, 'needs 4 different answers 0–5');
    if (it.explain_es?.length !== 4) err(f, it.id, 'needs 4 explain_es');
    return [];
  },
  'listening-opinions'(f, it) {
    if (!str(it.topic) || !str(it.context)) err(f, it.id, 'topic, context');
    lines(f, it.id, it.lines);
    const v = new Set((it.lines ?? []).map((l) => l.voice));
    if (v.size !== 2) err(f, it.id, 'needs a man (male) and a woman (female)');
    if (it.statements?.length !== 4) err(f, it.id, 'needs 4 statements');
    for (const s of it.statements ?? []) {
      if (![0, 1, 2].includes(s.answer)) err(f, it.id, 'statement answer 0|1|2');
      if (!str(s.explain_es)) err(f, it.id, 'statement explain_es');
    }
    return (it.statements ?? []).map((s) => s.answer);
  },
  'listening-monologues'(f, it) {
    if (!str(it.context)) err(f, it.id, 'context');
    lines(f, it.id, it.lines);
    if (new Set((it.lines ?? []).map((l) => l.voice)).size !== 1) err(f, it.id, 'one speaker only');
    if (it.questions?.length !== 2) err(f, it.id, 'needs 2 questions');
    for (const q of it.questions ?? []) {
      if (!str(q.q)) err(f, it.id, 'q');
      choice(f, it.id, q);
    }
    const w = (it.lines ?? []).reduce((a, l) => a + words(l.text), 0);
    if (w < 120 || w > 320) warn(f, it.id, `${w} words (aim 150–260)`);
    return (it.questions ?? []).map((q) => q.answer);
  },
  writing(f, it) {
    if (!str(it.club)) err(f, it.id, 'club');
    const p1 = it.part1 ?? {};
    if (p1.questions?.length !== 5 || p1.models?.length !== 5) err(f, it.id, 'part1 needs 5 questions and 5 models');
    (p1.models ?? []).forEach((m) => words(m) > 5 && err(f, it.id, `part1 model over 5 words: ${m}`));
    if (!str(it.part2?.prompt)) err(f, it.id, 'part2 prompt');
    const w2 = words(it.part2?.model);
    if (w2 < 20 || w2 > 30) err(f, it.id, `part2 model ${w2} words (20–30)`);
    if (it.part3?.questions?.length !== 3 || it.part3?.models?.length !== 3) err(f, it.id, 'part3 needs 3 questions and 3 models');
    (it.part3?.questions ?? []).forEach((q) => (!str(q.from) || !str(q.text)) && err(f, it.id, 'part3 question shape'));
    (it.part3?.models ?? []).forEach((m) => { const w = words(m); if (w < 30 || w > 40) err(f, it.id, `part3 model ${w} words (30–40)`); });
    const p4 = it.part4 ?? {};
    if (!str(p4.situation) || !str(p4.informal?.prompt) || !str(p4.formal?.prompt)) err(f, it.id, 'part4 situation and prompts');
    const wi = words(p4.informal?.model);
    const wf = words(p4.formal?.model);
    if (wi < 40 || wi > 50) err(f, it.id, `part4 informal model ${wi} words (40–50)`);
    if (wf < 120 || wf > 150) err(f, it.id, `part4 formal model ${wf} words (120–150)`);
    if (!Array.isArray(it.useful) || it.useful.length < 6) err(f, it.id, 'useful needs 6+ phrases');
    return [];
  },
  speaking(f, it) {
    if (!str(it.theme)) err(f, it.id, 'theme');
    if (it.part1?.questions?.length !== 3 || it.part1?.models?.length !== 3) err(f, it.id, 'part1 needs 3 questions and 3 models');
    picture(f, it.id, it.part2);
    if (it.part2?.questions?.length !== 3 || !str(it.part2?.model)) err(f, it.id, 'part2 needs 3 questions and a model');
    if (it.part3?.pictures?.length !== 2) err(f, it.id, 'part3 needs 2 pictures');
    (it.part3?.pictures ?? []).forEach((p) => picture(f, it.id, p));
    if (it.part3?.questions?.length !== 3 || !str(it.part3?.model)) err(f, it.id, 'part3 needs 3 questions and a model');
    picture(f, it.id, it.part4);
    if (it.part4?.questions?.length !== 3 || !str(it.part4?.model)) err(f, it.id, 'part4 needs 3 questions and a model');
    if (!Array.isArray(it.useful) || it.useful.length < 6) err(f, it.id, 'useful needs 6+ phrases');
    return [];
  },
};

for (const name of files) {
  const path = join(dir, `${name}.json`);
  if (!CHECK[name]) { err(name, '', 'unknown file'); continue; }
  if (!existsSync(path)) { warn(name, '', 'missing'); continue; }
  let data;
  try { data = JSON.parse(readFileSync(path, 'utf8')); } catch (e) { err(name, '', `bad JSON: ${e.message}`); continue; }
  if (!Array.isArray(data)) { err(name, '', 'must be an array'); continue; }
  console.log(`${name}: ${data.length} (target ${TARGET[name]})`);
  if (data.length < TARGET[name]) warn(name, '', `only ${data.length} of ${TARGET[name]}`);
  const keys = [];
  const levels = {};
  for (const it of data) {
    if (!str(it.id)) { err(name, '', 'item without id'); continue; }
    if (ids.has(it.id)) err(name, it.id, `duplicate id (also in ${ids.get(it.id)})`);
    ids.set(it.id, name);
    if (!['writing', 'speaking'].includes(name)) {
      if (!LEVELS.has(it.level)) err(name, it.id, `level "${it.level}"`);
      levels[it.level] = (levels[it.level] ?? 0) + 1;
    }
    try { keys.push(...CHECK[name](name, it)); } catch (e) { err(name, it.id, `shape: ${e.message}`); }
  }
  if (Object.keys(levels).length) console.log(`  levels ${Object.entries(levels).map(([k, v]) => `${k}:${v}`).join(' ')}`);
  balance(name, keys, name === 'listening-opinions' ? 3 : 3);
}
console.log(`\n${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
