#!/usr/bin/env node
/**
 * GEP practice tests (src/content/gep): Examen 1 (<level>.json) and Examen 2
 * (<level>-2.json) for A1–C1. Checks that every file parses and follows the
 * schema in types.ts, ids are unique across all tests, multiple-choice keys are
 * valid (3 options at A1–A2, 4 from B1) and not lopsided, "sentences" items
 * have exactly one "___", cloze texts number their gaps {1}…{n}, each Examen 2
 * has the same parts, item counts and question counts as Examen 1 of its level
 * with texts of a similar length, no question or text is copied from Examen 1,
 * and the Examen 1 files are byte for byte the originals.
 * node scripts/test-gep.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src/content/gep');
const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1'];
/** sha256 of the original Examen 1 files: they must never change. */
const ORIGINAL = {
  a1: 'ad6c214606e1e228537f6032f6c1798337046d181c4aa0c2896e6d39cb422e72',
  a2: '3a6eaf922451996f8645c55e49da0d829a0b42e5abeefc1fbc7cec264fef2f7b',
  b1: '2ef0ca7115573e2d08cf9969e193471ac5d9576dd4e31200705b1e0ab143e462',
  b2: '5a4cf477e0ff222f98112e54db73cdebddbdda89febc0b950ff9d649d716d62d',
  c1: 'efb520a97eb5471335d606eae09f41be5392697ee8960c08fc5066dfbc31ff0d',
};

let errors = 0;
let warnings = 0;
const fail = (m) => (errors++, console.error(`✗ ${m}`));
const warn = (m) => (warnings++, console.warn(`! ${m}`));
const words = (t) => t.trim().split(/\s+/).filter(Boolean).length;
const ids = new Map();
const str = (v) => typeof v === 'string' && v.trim().length > 0;

function id(where, x, prefix) {
  if (!str(x?.id)) return fail(`${where}: falta id`);
  if (ids.has(x.id)) fail(`${where}: id repetido ${x.id} (también en ${ids.get(x.id)})`);
  ids.set(x.id, where);
  if (prefix && !x.id.startsWith(prefix)) fail(`${where}: el id ${x.id} debería empezar por ${prefix}`);
}

function mcq(where, q, nOpts, keys, prefix, { gap = false } = {}) {
  id(where, q, prefix);
  if (!gap && !str(q.q)) fail(`${where}: falta la pregunta`);
  if (!str(q.explain_es)) fail(`${where}: falta explain_es`);
  if (!Array.isArray(q.options) || q.options.length !== nOpts) fail(`${where}: debe tener ${nOpts} opciones`);
  else {
    if (q.options.some((o) => !str(o))) fail(`${where}: opción vacía`);
    if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== nOpts) fail(`${where}: opciones repetidas`);
  }
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= nOpts) fail(`${where}: clave fuera de rango`);
  else keys.push(q.answer);
  if (q.focus !== undefined && typeof q.focus !== 'string') fail(`${where}: focus debe ser texto`);
}

function balance(where, keys, nOpts) {
  const n = Array(nOpts).fill(0);
  keys.forEach((k) => n[k]++);
  if (keys.length >= 20 && Math.max(...n) / keys.length > 0.45) fail(`${where}: claves desbalanceadas ${n.join('/')}`);
  if (keys.length >= 20 && Math.min(...n) / keys.length < 0.15) warn(`${where}: pocas claves en una posición ${n.join('/')}`);
}

/** Validates one test against the schema; returns its shape and texts for comparisons. */
function check(file, t, level, prefix) {
  const nOpts = ['a1', 'a2'].includes(level) ? 3 : 4;
  const keys = [];
  const shape = { listening: [], reading: [], language: [], writing: [], speaking: [] };
  const lengths = [];
  const questions = [];
  const texts = [];
  if (t.level !== level.toUpperCase()) fail(`${file}: level debería ser ${level.toUpperCase()}`);
  if (!str(t.title)) fail(`${file}: falta title`);
  for (const k of ['listening', 'reading', 'languageUse', 'writing', 'speaking']) if (!Array.isArray(t[k]) || !t[k].length) fail(`${file}: falta ${k}`);

  for (const p of t.listening ?? []) {
    if (!str(p.id) || !str(p.title) || !str(p.instructions) || !Array.isArray(p.items)) fail(`${file} ${p.id}: parte de listening incompleta`);
    shape.listening.push(`${p.id}:${(p.items ?? []).map((i) => i.questions?.length).join(',')}`);
    for (const it of p.items ?? []) {
      const w = `${file} ${it.id}`;
      id(w, it, prefix);
      if (!str(it.context)) fail(`${w}: falta context`);
      if (!Array.isArray(it.lines) || !it.lines.length) fail(`${w}: faltan lines`);
      for (const ln of it.lines ?? []) {
        if (typeof ln.speaker !== 'string' || !['female', 'male'].includes(ln.voice) || !str(ln.text)) fail(`${w}: línea inválida ${JSON.stringify(ln).slice(0, 80)}`);
      }
      const script = (it.lines ?? []).map((x) => x.text).join(' ');
      lengths.push({ key: `L ${p.id} ${it.id.split('-').pop()}`, n: words(script), part: `L:${p.id}` });
      texts.push(script);
      for (const q of it.questions ?? []) {
        mcq(`${w} ${q.id}`, q, nOpts, keys, prefix);
        questions.push(q.q);
      }
    }
  }

  for (const p of t.reading ?? []) {
    if (!str(p.id) || !str(p.title) || !str(p.instructions) || !Array.isArray(p.texts)) fail(`${file} ${p.id}: parte de reading incompleta`);
    shape.reading.push(`${p.id}:${(p.texts ?? []).map((x) => x.questions?.length).join(',')}`);
    for (const tx of p.texts ?? []) {
      const w = `${file} ${tx.id}`;
      id(w, tx, prefix);
      if (!str(tx.title) || !str(tx.genre) || !str(tx.text)) fail(`${w}: faltan title, genre o text`);
      lengths.push({ key: `R ${p.id}`, n: words(tx.text ?? ''), part: `R:${p.id}` });
      texts.push(tx.text ?? '');
      for (const q of tx.questions ?? []) {
        mcq(`${w} ${q.id}`, q, nOpts, keys, prefix);
        questions.push(q.q);
      }
    }
  }

  for (const p of t.languageUse ?? []) {
    const w = `${file} ${p.id}`;
    if (!str(p.id) || !str(p.title) || !str(p.instructions) || !['sentences', 'cloze'].includes(p.kind)) fail(`${w}: parte de language use incompleta`);
    if (p.kind === 'sentences') {
      if (!Array.isArray(p.items)) fail(`${w}: faltan items`);
      shape.language.push(`${p.id}:sentences:${p.items?.length}`);
      for (const q of p.items ?? []) {
        mcq(`${w} ${q.id}`, q, nOpts, keys, prefix);
        if ((q.q ?? '').split('___').length !== 2) fail(`${w} ${q.id}: debe tener exactamente un "___"`);
        questions.push(q.q);
      }
    } else {
      if (!Array.isArray(p.texts)) fail(`${w}: faltan texts`);
      shape.language.push(`${p.id}:cloze:${(p.texts ?? []).map((c) => c.gaps?.length).join(',')}`);
      for (const c of p.texts ?? []) {
        const wc = `${file} ${c.id}`;
        id(wc, c, prefix);
        if (!str(c.title) || !str(c.text)) fail(`${wc}: faltan title o text`);
        const marks = [...(c.text ?? '').matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
        const want = (c.gaps ?? []).map((_, i) => i + 1);
        if (marks.join(',') !== want.join(',')) fail(`${wc}: huecos ${marks.join(',')} no coinciden con ${want.length} gaps`);
        lengths.push({ key: `U ${p.id}`, n: words(c.text ?? ''), part: `U:${p.id}` });
        texts.push(c.text ?? '');
        for (const g of c.gaps ?? []) mcq(`${wc} ${g.id}`, g, nOpts, keys, prefix, { gap: true });
      }
    }
  }

  (t.writing ?? []).forEach((wr, i) => {
    const w = `${file} ${wr.id}`;
    id(w, wr, prefix);
    if (wr.task !== i + 1) fail(`${w}: task debería ser ${i + 1}`);
    for (const k of ['title', 'genre', 'prompt', 'model']) if (!str(wr[k])) fail(`${w}: falta ${k}`);
    for (const k of ['points', 'tips_es', 'useful']) if (!Array.isArray(wr[k]) || !wr[k].length || wr[k].some((x) => !str(x))) fail(`${w}: falta ${k}`);
    for (const k of ['minWords', 'maxWords', 'minutes']) if (!Number.isInteger(wr[k]) || wr[k] <= 0) fail(`${w}: ${k} inválido`);
    const m = words(wr.model ?? '');
    if (m < wr.minWords || m > wr.maxWords) fail(`${w}: el modelo tiene ${m} palabras, fuera de ${wr.minWords}–${wr.maxWords}`);
    shape.writing.push(`${wr.task}:${wr.minWords}-${wr.maxWords}:${wr.minutes}:${wr.points?.length}`);
    texts.push(wr.prompt ?? '');
  });

  (t.speaking ?? []).forEach((sp, i) => {
    const w = `${file} ${sp.id}`;
    id(w, sp, prefix);
    if (sp.part !== i + 1) fail(`${w}: part debería ser ${i + 1}`);
    if (!['interview', 'longTurn', 'discussion'].includes(sp.kind)) fail(`${w}: kind inválido`);
    for (const k of ['title', 'instructions_es', 'model']) if (!str(sp[k])) fail(`${w}: falta ${k}`);
    for (const k of ['tips_es', 'useful']) if (!Array.isArray(sp[k]) || !sp[k].length) fail(`${w}: falta ${k}`);
    if (sp.kind === 'longTurn') {
      if (!str(sp.topic) || !Array.isArray(sp.bullets) || !sp.bullets.length) fail(`${w}: longTurn necesita topic y bullets`);
      texts.push(sp.topic ?? '');
    } else {
      if (!Array.isArray(sp.questions) || !sp.questions.length) fail(`${w}: faltan questions`);
      questions.push(...(sp.questions ?? []));
    }
    if (!Number.isInteger(sp.prep) || !Number.isInteger(sp.talk)) fail(`${w}: prep y talk deben ser enteros`);
    shape.speaking.push(`${sp.part}:${sp.kind}:${sp.prep}/${sp.talk}:${(sp.questions ?? sp.bullets ?? []).length}`);
  });

  balance(file, keys, nOpts);
  return { shape, lengths, questions, texts, total: keys.length };
}

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

for (const level of LEVELS) {
  const f1 = `${level}.json`;
  const f2 = `${level}-2.json`;
  const raw1 = fs.readFileSync(path.join(DIR, f1));
  const sha = crypto.createHash('sha256').update(raw1).digest('hex');
  if (sha !== ORIGINAL[level]) fail(`${f1}: el Examen 1 cambió (sha256 ${sha.slice(0, 12)}…); debe quedar idéntico`);
  if (!fs.existsSync(path.join(DIR, f2))) {
    fail(`${f2}: no existe`);
    continue;
  }
  let t1, t2;
  try {
    t1 = JSON.parse(raw1.toString('utf8'));
    t2 = JSON.parse(fs.readFileSync(path.join(DIR, f2), 'utf8'));
  } catch (e) {
    fail(`${level}: JSON inválido: ${e.message}`);
    continue;
  }
  const a = check(f1, t1, level, null);
  const b = check(f2, t2, level, `gep-${level}-t2-`);
  if (!/Practice test 2$/.test(t2.title ?? '')) fail(`${f2}: el título debería terminar en "Practice test 2"`);
  for (const k of Object.keys(a.shape)) {
    if (a.shape[k].join(' | ') !== b.shape[k].join(' | ')) fail(`${f2}: ${k} no tiene la misma estructura que el Examen 1\n    E1: ${a.shape[k].join(' | ')}\n    E2: ${b.shape[k].join(' | ')}`);
  }
  if (a.total !== b.total) fail(`${f2}: ${b.total} preguntas objetivas; el Examen 1 tiene ${a.total}`);

  // Length per part: the Examen 2 average must be close to Examen 1's.
  const avg = (list, part) => {
    const xs = list.filter((x) => x.part === part).map((x) => x.n);
    return xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
  };
  for (const part of new Set(a.lengths.map((x) => x.part))) {
    const m1 = avg(a.lengths, part);
    const m2 = avg(b.lengths, part);
    const r = m2 / m1;
    if (r < 0.75 || r > 1.3) fail(`${f2}: ${part} mide ${Math.round(m2)} palabras de media; el Examen 1, ${Math.round(m1)}`);
    else if (r < 0.85 || r > 1.18) warn(`${f2}: ${part} mide ${Math.round(m2)} palabras de media; el Examen 1, ${Math.round(m1)}`);
  }

  // Nothing copied from Examen 1.
  const q1 = new Set(a.questions.map(norm));
  const copies = b.questions.filter((q) => q1.has(norm(q)) && norm(q).split(' ').length > 6);
  if (copies.length) warn(`${f2}: ${copies.length} preguntas iguales al Examen 1: ${copies.slice(0, 3).join(' / ')}`);
  const t1set = new Set(a.texts.map(norm));
  for (const tx of b.texts) if (t1set.has(norm(tx))) fail(`${f2}: texto copiado del Examen 1: ${tx.slice(0, 60)}…`);
  const dupe = b.questions.map(norm).filter((q, i, arr) => arr.indexOf(q) !== i && q.split(' ').length > 6);
  if (dupe.length) warn(`${f2}: preguntas repetidas dentro del examen: ${dupe.slice(0, 3).join(' / ')}`);

  console.log(`${level.toUpperCase()}: Examen 1 ${a.total} preguntas · Examen 2 ${b.total} preguntas · ${t2.writing?.length} tareas de writing · ${t2.speaking?.length} partes de speaking`);
}

if (errors) {
  console.error(`\n${errors} error(es), ${warnings} aviso(s)`);
  process.exit(1);
}
console.log(`\nGEP OK · ${ids.size} ids únicos${warnings ? ` · ${warnings} aviso(s)` : ''}`);
