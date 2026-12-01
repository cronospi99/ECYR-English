#!/usr/bin/env node
/**
 * Auditoria del Vocabulary Bank (docs/plan-vocabulary-bank.md, secciones 5.4 y 7).
 *
 *   node scripts/audit-vocab-bank.mjs [--level a1|prea1|...] [--allow-missing] [--verbose]
 *   npm run audit:vocab-bank -- --level a1 --allow-missing
 *
 * Imprime: (1) los totales reales de cada fuente, (2) la tabla de cobertura (total / en lecciones / faltan /
 * repetidas) y (3) errores y avisos de validacion de los archivos src/content/generated/vocab-bank-<lvl>.json.
 * Codigo de salida 1 si hay algun error o falta alguna palabra. --allow-missing no falla por palabras que faltan
 * (se usa mientras los niveles se escriben). --level audita solo ese archivo (las fuentes sin nivel,
 * como Fast Match, verbos y Taxi, solo se miden con todos los niveles).
 * Usa src/content/vocabBankCore.ts (el mismo resolver que la app); Node >= 22.18 lo importa directo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSnapshots } from './lib/bank-snapshots.mjs';
import {
  ACTIVITIES, BANK_LEVELS, cefrFromSlug, findWordIn, lemmaOf, levelSlug, resolveLesson, resolveLevel, sourceItems,
} from '../src/content/vocabBankCore.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GEN = path.join(ROOT, 'src/content/generated');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const ONLY = opt('--level') ? cefrFromSlug(opt('--level').toLowerCase().replace('-', '')) : undefined;
if (opt('--level') && !ONLY) { console.error(`Nivel desconocido: ${opt('--level')}`); process.exit(2); }
const ALLOW_MISSING = flag('--allow-missing');
const VERBOSE = flag('--verbose');

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(GEN, f), 'utf8'));
const exists = (f) => fs.existsSync(path.join(GEN, f));

const errors = [];
const warns = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warns.push(`${where}: ${msg}`);

// ------------------------------------------------------------------ fuentes --
const visualTopics = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'].filter((l) => exists(`vocab-visual-${l}.json`)).flatMap((l) => readJson(`vocab-visual-${l}.json`).topics);
const raw = {
  adjectives: readJson('vocab-adjectives.json'),
  adverbs: readJson('vocab-adverbs.json'),
  linking: readJson('vocab-linking.json'),
  phrasal: readJson('phrasal-verbs.json'),
  phrasalExamples: readJson('phrasal-examples.json'),
  verbLab: readJson('verb-lab.json'),
  verbExamples: readJson('verb-examples.json'),
  verbExtra: readJson('verb-lab-extra.json'),
  academic: readJson('academic-verbs.json'),
  fastmatch: readJson('fastmatch-words.json'),
  places: readJson('taxi-places.json'),
  visual: visualTopics.map((t) => ({ id: t.id, level: t.level, items: t.items })),
};

// Instantaneas al dia (Fast Match y Taxi no son JSON en la app).
{
  const fresh = await buildSnapshots();
  if (JSON.stringify(fresh.fastmatch) !== JSON.stringify(raw.fastmatch)) err('fastmatch-words.json', 'desactualizado: ejecuta node scripts/build-bank-snapshots.mjs');
  if (JSON.stringify(fresh.taxi) !== JSON.stringify(raw.places)) err('taxi-places.json', 'desactualizado: ejecuta node scripts/build-bank-snapshots.mjs');
}

const SOURCES = ['adjectives', 'adverbs', 'linking', 'phrasal', 'verbs', 'fastmatch', 'places', 'visual'];
const items = Object.fromEntries(SOURCES.map((s) => [s, sourceItems(s, raw)]));
const itemsOf = (s) => items[s];

// Filas de cobertura: cada una es un subconjunto de items "obligatorios".
const ROWS = [
  { name: 'fastmatch (10 packs)', list: items.fastmatch },
  { name: 'adjectives (18 categorias)', list: items.adjectives },
  { name: 'adverbs', list: items.adverbs },
  { name: 'linking', list: items.linking },
  { name: 'verb-lab', list: items.verbs.filter((i) => i.group === 'verb-lab') },
  { name: 'verb-lab-extra', list: items.verbs.filter((i) => i.group === 'verb-lab-extra') },
  { name: 'academic-verbs', list: items.verbs.filter((i) => i.group === 'academic-verbs') },
  { name: 'phrasal-verbs', list: items.phrasal },
  { name: 'places (tipos unicos)', list: items.places },
  { name: 'visual A1 countries', list: items.visual.filter((i) => i.group === 'countries' && i.level === 'A1') },
  { name: 'visual A1 weather', list: items.visual.filter((i) => i.group === 'weather' && i.level === 'A1') },
];

// ------------------------------------------------------------- totales reales --
const count = (list, f) => list.filter(f).length;
console.log('\n== Totales reales de cada fuente ==');
const byLevel = (list) => {
  const m = {};
  for (const i of list) m[i.level ?? '-'] = (m[i.level ?? '-'] ?? 0) + 1;
  return Object.entries(m).sort().map(([k, v]) => `${k} ${v}`).join(' · ');
};
for (const r of ROWS) console.log(`  ${r.name.padEnd(28)} ${String(r.list.length).padStart(5)}   ${byLevel(r.list)}`);
const pv = raw.phrasal;
console.log(`  (phrasal: ${pv.length} entradas, ${new Set(pv.map((p) => p.pv)).size} `+`phrasal verbs distintos; ${pv.length - new Set(pv.map((p) => `${p.family}|${p.pv}`)).size} repetidos en la misma familia con otro significado llevan clave #2, #3...)`);
console.log(`  (places: ${raw.places.types.reduce((n, t) => n + t.places.length, 0)} lugares de Taxi Rush en ${raw.places.types.length} tipos unicos)`);
const verbNames = (g) => new Set(items.verbs.filter((i) => i.group === g).map((i) => i.w.toLowerCase()));
const vl = verbNames('verb-lab'), ve = verbNames('verb-lab-extra'), va = verbNames('academic-verbs');
console.log(`  (verbos distintos entre los 3 archivos: ${new Set([...vl, ...ve, ...va]).size}; academic-verbs repetidos en verb-lab/-extra: ${[...va].filter((x) => vl.has(x) || ve.has(x)).length})`);
console.log(`  sin ejemplo (la actividad "completar" los omite): ${ROWS.map((r) => `${r.name.split(' ')[0]} ${count(r.list, (i) => !i.ex)}`).join(' · ')}`);

// ------------------------------------------------------------------ unidades --
const unitCount = { 'Pre-A1': readJson('foundations-prea1.json').length };
const unitVocab = new Set();
for (const l of ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']) {
  const book = readJson(`level-${l}.json`);
  unitCount[l.toUpperCase()] = book.units.length;
  for (const u of book.units) for (const v of u.vocab ?? []) unitVocab.add(String(v.term).toLowerCase());
}

// ----------------------------------------------------------------- lecciones --
const files = BANK_LEVELS.filter((c) => (!ONLY || c === ONLY) && exists(`vocab-bank-${levelSlug(c)}.json`));
const lessons = [];
for (const c of files) {
  const f = readJson(`vocab-bank-${levelSlug(c)}.json`);
  const w = `vocab-bank-${levelSlug(c)}.json`;
  if (f.level !== c) err(w, `level "${f.level}" no coincide con el archivo (${c})`);
  if (f.version !== 1) err(w, 'version debe ser 1');
  if (!Array.isArray(f.lessons)) { err(w, 'lessons no es una lista'); continue; }
  for (const l of f.lessons) lessons.push({ file: w, lesson: l });
}
console.log(`\n== Lecciones: ${lessons.length} en ${files.length} archivo(s) (${files.map(levelSlug).join(', ') || 'ninguno'})${ONLY ? ` · solo ${ONLY}` : ''} ==`);
if (VERBOSE && exists('vocab-bank-levels.json')) console.log(`  vocab-bank-levels.json: ${Object.keys(readJson('vocab-bank-levels.json')).length} verbos etiquetados`);

const ID_RE = /^(pre|a1|a2|b1|b2|c1|c2)-vb-\d{2}$/;
const seenIds = new Map();
const covered = new Map(); // key -> [lessonId]
const newSeen = new Map(); // palabra nueva -> lessonId
const allSourceWords = new Set(Object.values(items).flat().map((i) => i.w.toLowerCase()));
// Proper nouns (months, days) may share a lemma with a common word (March / march): compare them case-sensitively.
const allSourceWordsCased = new Set(Object.values(items).flat().map((i) => i.w));
const resolvedByLesson = [];

for (const { file, lesson: l } of lessons) {
  const at = `${file} ${l.id ?? '(sin id)'}`;
  if (!ID_RE.test(l.id ?? '')) err(at, 'id no cumple ^(pre|a1|a2|b1|b2|c1|c2)-vb-\\d{2}$');
  else if (cefrFromSlug(l.id.split('-vb-')[0].replace(/^pre$/, 'prea1')) !== l.cefr) err(at, `el id no corresponde al nivel ${l.cefr}`);
  if (seenIds.has(l.id)) err(at, `id duplicado (tambien en ${seenIds.get(l.id)})`);
  seenIds.set(l.id, file);
  if (!l.title?.en?.trim() || !l.title?.es?.trim()) err(at, 'title.en o title.es vacio');
  if (!l.theme?.trim()) err(at, 'theme vacio');
  if (!BANK_LEVELS.includes(l.unit?.level) || !Number.isInteger(l.unit?.n) || l.unit.n < 1 || l.unit.n > (unitCount[l.unit.level] ?? 0)) err(at, `unit.n invalido (${JSON.stringify(l.unit)}); ${l.unit?.level} tiene ${unitCount[l.unit?.level] ?? '?'} unidades`);
  if (!Array.isArray(l.activities) || !l.activities.length) err(at, 'activities vacio');
  else {
    for (const a of l.activities) if (!ACTIVITIES.includes(a)) err(at, `actividad desconocida "${a}"`);
    if (!l.activities.includes('quiz')) err(at, 'falta la actividad "quiz" (sin quiz no se puede completar la leccion)');
  }
  if (!Array.isArray(l.refs)) { err(at, 'refs no es una lista'); continue; }

  const { words, unknown } = resolveLesson(l, itemsOf);
  resolvedByLesson.push({ l, words });
  for (const u of unknown) err(at, `ref sin resolver: ${u}`);
  if (!Number.isInteger(l.size) || l.size < 12 || l.size > 30) err(at, `size ${l.size} fuera de 12-30`);
  if (words.length !== l.size) err(at, `size ${l.size} no coincide con las palabras resueltas (${words.length})`);
  if (words.length < 12 || words.length > 30) err(at, `${words.length} palabras resueltas (deben ser 12-30)`);

  const lemmas = new Map();
  for (const w of words) {
    if (!w.w?.trim()) err(at, `palabra vacia (${w.key})`);
    if (!w.es?.trim()) err(at, `sin traduccion al espanol: ${w.key}${w.source === 'places' ? ' (los lugares de Taxi necesitan examples[].es)' : ''}`);
    const lk = w.w.toLowerCase();
    if (lemmas.has(lk) && !w.twin) warn(at, `"${w.w}" aparece dos veces en la leccion (${lemmas.get(lk)} y ${w.key})`);
    lemmas.set(lk, w.key);
    if (w.ex && w.source !== 'places' && !findWordIn(w.ex, w)) (w.isNew ? err : warn)(at, `el ejemplo de "${w.w}" no contiene la palabra ni una forma flexionada: "${w.ex}"`);
    if (!w.ex && !w.isNew) { /* informativo: la actividad "completar" la omite */ }
    if (!w.isNew) { const c = covered.get(w.key) ?? []; c.push(l.id); covered.set(w.key, c); }
  }

  const seenWordIds = new Set();
  for (const nw of l.words ?? []) {
    const wat = `${at} word ${nw.id}`;
    if (!nw.id?.startsWith(`${l.id}:`)) err(wat, `el id debe empezar por "${l.id}:"`);
    if (seenWordIds.has(nw.id)) err(wat, 'id de palabra repetido');
    seenWordIds.add(nw.id);
    for (const f of ['w', 'es', 'ex']) if (!nw[f]?.trim()) err(wat, `campo "${f}" vacio`);
    if (!['n', 'v', 'adj', 'adv', 'prep', 'phr'].includes(nw.pos)) err(wat, `pos invalido "${nw.pos}"`);
    if (!BANK_LEVELS.includes(nw.level)) err(wat, `level invalido "${nw.level}"`);
    if (nw.pos === 'n' && /^(a|an|the)\s/i.test(nw.w ?? '')) err(wat, `sustantivo con articulo ("${nw.w}"): escribe el sustantivo solo`);
    const lw = String(nw.w ?? '').toLowerCase();
    const properNoun = /^[A-Z][a-z]/.test(nw.w) && !allSourceWordsCased.has(nw.w);
    if (allSourceWords.has(lw) && !properNoun) err(wat, `"${nw.w}" ya existe en una fuente de la app`);
    if (unitVocab.has(lw)) err(wat, `"${nw.w}" ya esta en el vocab de una unidad`);
    if (newSeen.has(lw)) err(wat, `"${nw.w}" ya es palabra nueva de ${newSeen.get(lw)}`);
    newSeen.set(lw, l.id);
  }
  for (const ex of l.examples ?? []) {
    if (!ex.key || !(ex.ex || ex.es)) err(at, `examples con key o texto vacio (${JSON.stringify(ex)})`);
    else if (!words.some((w) => w.key === ex.key)) err(at, `examples: la clave ${ex.key} no esta en la leccion`);
  }
}

// Tamano efectivo: lo que queda al quitar lo que ensena una leccion anterior del mismo nivel.
for (const c of files) {
  const ls = lessons.filter((x) => x.lesson.cefr === c && Array.isArray(x.lesson.refs)).map((x) => x.lesson);
  for (const [id, r] of resolveLevel(ls, itemsOf)) if (r.words.length < 10) warn(`${id}`, `tamano efectivo ${r.words.length} (< 10): ${r.dropped.length} palabras ya estan en lecciones anteriores del nivel${VERBOSE ? ': ' + r.dropped.map((w) => w.key).join(', ') : ''}`);
}

// ------------------------------------------------------------------ cobertura --
const coveredLemma = new Set();
for (const { words } of resolvedByLesson) for (const w of words) coveredLemma.add(lemmaOf(w));
console.log('\n== Cobertura (seccion 7) ==');
console.log('  ' + ['Fuente'.padEnd(28), 'Total'.padStart(6), 'En lecc.'.padStart(8), 'Equiv.'.padStart(7), 'Faltan'.padStart(7), 'Repetidas'.padStart(10)].join(' '));
let missingTotal = 0;
for (const r of ROWS) {
  const list = ONLY ? r.list.filter((i) => i.level && cefrFromSlug(String(i.level).toLowerCase().replace('-', '')) === ONLY) : r.list;
  if (ONLY && !list.length) { console.log(`  ${r.name.padEnd(28)} (sin nivel: se audita sin --level)`); continue; }
  const direct = list.filter((i) => covered.has(i.key));
  // Misma palabra ensenada desde otra fuente (p. ej. "clean" en Fast Match y adjetivos): cuenta como equivalente, no falta.
  const equiv = list.filter((i) => !covered.has(i.key) && r.name !== 'phrasal-verbs' && i.source !== 'places' && coveredLemma.has(lemmaOf(i)));
  const missing = list.filter((i) => !covered.has(i.key) && !equiv.includes(i));
  const repeated = list.filter((i) => (covered.get(i.key)?.length ?? 0) > 1);
  missingTotal += missing.length;
  console.log('  ' + [r.name.padEnd(28), String(list.length).padStart(6), String(direct.length).padStart(8), String(equiv.length).padStart(7), String(missing.length).padStart(7), String(repeated.length).padStart(10)].join(' '));
  if (missing.length) warn(`cobertura ${r.name}`, `${missing.length} sin leccion${VERBOSE ? ': ' + missing.map((i) => i.key).join(', ') : ' (usa --verbose para ver las claves)'}`);
  if (repeated.length && VERBOSE) warn(`cobertura ${r.name}`, `repetidas: ${repeated.map((i) => `${i.key} (${covered.get(i.key).join(', ')})`).join('; ')}`);
}
const newTotal = [...newSeen.keys()].length;
console.log(`  palabras nuevas escritas: ${newTotal}`);
// Claves fuera de las filas obligatorias (visual de otros temas): informativo.
const known = new Set(ROWS.flatMap((r) => r.list.map((i) => i.key)));
const extraKeys = [...covered.keys()].filter((k) => !known.has(k));
if (extraKeys.length) console.log(`  (${extraKeys.length} palabras de fuentes opcionales, p. ej. visual de otros temas, usadas en lecciones)`);

// -------------------------------------------------------------------- resumen --
if (warns.length) { console.log(`\n== Avisos (${warns.length}) ==`); warns.slice(0, VERBOSE ? undefined : 40).forEach((w) => console.log('  ! ' + w)); if (!VERBOSE && warns.length > 40) console.log(`  ... ${warns.length - 40} mas (--verbose)`); }
if (errors.length) { console.log(`\n== Errores (${errors.length}) ==`); errors.slice(0, VERBOSE ? undefined : 80).forEach((e) => console.log('  x ' + e)); if (!VERBOSE && errors.length > 80) console.log(`  ... ${errors.length - 80} mas (--verbose)`); }
const failMissing = missingTotal > 0 && !ALLOW_MISSING;
console.log(`\n${errors.length} error(es), ${warns.length} aviso(s), ${missingTotal} palabra(s) sin leccion${ALLOW_MISSING ? ' (--allow-missing: no falla)' : ''}.`);
process.exit(errors.length || failMissing ? 1 : 0);
