#!/usr/bin/env node
/**
 * Validates the extra vocabulary files (linking / adverbs / adjectives "-more", idioms,
 * prepositions, verb-lab-more) against their data contract.
 *
 *   node scripts/validate-vocab-extra.mjs [--only linking|adverbs|adjectives|idioms|prepositions|verbs] [--all] [--quiet]
 *
 * Errors are grouped by file: "file [category] item: problem". Exit code 1 when there are errors.
 * Needs Node >= 22.18 (imports the .ts phrase matcher the app uses).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPhrase, gapSpan } from '../src/features/vocabulary/phrase.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const ONLY = opt('--only');
const GEN = opt('--dir') ? path.resolve(opt('--dir')) : path.join(ROOT, 'src/content/generated');
const BASE = path.join(ROOT, 'src/content/generated');
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

const errors = new Map();
const warnings = new Map();
const push = (m, file, msg) => (m.get(file) ?? m.set(file, []).get(file)).push(msg);
const err = (file, msg) => push(errors, file, msg);
const warn = (file, msg) => push(warnings, file, msg);

const files = (prefix) => fs.existsSync(GEN)
  ? fs.readdirSync(GEN).filter((f) => f.startsWith(prefix) && f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  : [];
function read(file, dir = GEN) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')); }
  catch (e) { err(file, `JSON ilegible: ${e.message}`); return null; }
}
const base = (file) => read(file, BASE);

const str = (v) => typeof v === 'string' && v.trim().length > 0;
const key = (w) => String(w).toLowerCase().replace(/[’‘]/g, "'").replace(/…|\.\.\./g, ' ').replace(/[.,;:!?]/g, '').replace(/\s+/g, ' ').trim();

function fields(file, at, o, required, optional = []) {
  for (const f of required) if (!str(o[f])) err(file, `${at}: falta "${f}"`);
  for (const f of Object.keys(o)) if (!required.includes(f) && !optional.includes(f)) warn(file, `${at}: campo no previsto "${f}"`);
}
const level = (file, at, v) => LEVELS.includes(v) || err(file, `${at}: level invalido "${v}"`);
const color = (file, at, v) => /^#([0-9a-f]{3}){1,2}$/i.test(v ?? '') || err(file, `${at}: color debe ser #hex (es "${v}")`);
const oneOf = (file, at, o, f, list) => list.includes(o[f]) || err(file, `${at}: ${f} "${o[f]}" debe ser ${list.join('|')}`);
function example(file, at, ex, w, loose) {
  if (!str(ex) || !str(w)) return;
  if (!findPhrase(ex, w, loose)) err(file, `${at}: ex no contiene "${w}" -> "${ex}"`);
  const n = ex.split(/\s+/).length;
  if (n < 5 || n > 20) warn(file, `${at}: ex de ${n} palabras (6-16)`);
}

const counts = {};
const count = (kind, cat, lv) => {
  const k = (counts[kind] ??= { total: 0, level: {}, cat: {} });
  k.total++; k.level[lv] = (k.level[lv] ?? 0) + 1; k.cat[cat] = (k.cat[cat] ?? 0) + 1;
};

/** Walks the groups of a family of files; a group id may repeat across files (items are appended). */
function groups(kind, prefix, prop, { known = new Map(), meta, item, optionalMeta = [] }) {
  for (const file of files(prefix)) {
    const data = read(file);
    if (!data) continue;
    if (!Array.isArray(data[prop])) { err(file, `falta la lista "${prop}"`); continue; }
    let n = 0;
    for (const g of data[prop]) {
      if (!str(g.id)) { err(file, `grupo sin id`); continue; }
      if (!known.has(g.id)) {
        for (const f of meta) if (!str(g[f])) err(file, `[${g.id}] categoria nueva: falta "${f}"`);
        color(file, `[${g.id}]`, g.color);
        known.set(g.id, g);
      }
      for (const f of Object.keys(g)) if (!['id', 'items', 'contrasts', ...meta, ...optionalMeta].includes(f)) warn(file, `[${g.id}] campo no previsto "${f}"`);
      if (!Array.isArray(g.items)) { if (!g.contrasts) err(file, `[${g.id}] falta "items"`); }
      for (const [i, x] of (g.items ?? []).entries()) { n++; item(file, g, x, `[${g.id}] #${i + 1} "${x.w ?? x.en}"`); }
      if (g.contrasts !== undefined) contrasts(file, g);
    }
    if (n > 130) warn(file, `${n} elementos (maximo ~100 por archivo)`);
  }
}
function contrasts(file, g) {
  if (!Array.isArray(g.contrasts)) return err(file, `[${g.id}] contrasts no es una lista`);
  for (const c of g.contrasts) {
    if (!str(c.title) || !Array.isArray(c.rows) || !c.rows.length) { err(file, `[${g.id}] contraste sin title o rows`); continue; }
    for (const r of c.rows) {
      for (const f of ['p', 'use_es', 'ex']) if (!str(r[f])) err(file, `[${g.id}] contraste "${c.title}": fila sin "${f}"`);
      if (str(r.p) && str(r.ex) && !findPhrase(r.ex, r.p)) warn(file, `[${g.id}] contraste "${c.title}": "${r.ex}" no contiene "${r.p}"`);
    }
  }
}

/** Connectors / adverbs / adjectives: the same word is allowed only in another category with another meaning. */
function uniqueWord(file, at, seen, x, cat) {
  const prev = seen.get(key(x.w));
  if (!prev) return seen.set(key(x.w), { where: `${file} [${cat}]`, cat, es: key(x.es ?? '') });
  if (prev.cat !== cat && prev.es !== key(x.es ?? '')) warn(file, `${at}: repetida con otro sentido (ya en ${prev.where})`);
  else err(file, `${at}: DUPLICADO (ya en ${prev.where})`);
}

/** Duplicate detector: `seen` maps key -> where. */
function unique(file, at, seen, k) {
  if (seen.has(k)) err(file, `${at}: DUPLICADO (ya en ${seen.get(k)})`);
  else seen.set(k, file);
}
function originals(file, prop) {
  const data = base(file);
  const seen = new Map();
  const known = new Map();
  for (const g of data?.[prop] ?? []) { known.set(g.id, g); for (const x of g.items) seen.set(key(x.w), { where: `${file} [${g.id}]`, cat: g.id, es: key(x.es) }); }
  return { seen, known };
}

const wanted = (k) => !ONLY || ONLY === k;

// ------------------------------------------------------------------ linking --
if (wanted('linking')) {
  const { seen, known } = originals('vocab-linking.json', 'categories');
  groups('linking', 'vocab-linking-more-', 'categories', {
    known, meta: ['en', 'es', 'emoji', 'color', 'use_es', 'tip_es'],
    item(file, g, x, at) {
      fields(file, at, x, ['w', 'es', 'ex', 'pos', 'register', 'level'], ['note_es']);
      oneOf(file, at, x, 'pos', ['start', 'mid', 'both']);
      oneOf(file, at, x, 'register', ['formal', 'neutral', 'informal']);
      level(file, at, x.level);
      example(file, at, x.ex, x.w, false);
      if (str(x.w)) uniqueWord(file, at, seen, x, g.id);
      count('linking', g.id, x.level);
    },
  });
}

// ----------------------------------------------------- adverbs / adjectives --
if (wanted('adverbs')) {
  const { seen, known } = originals('vocab-adverbs.json', 'types');
  groups('adverbs', 'vocab-adverbs-more-', 'types', {
    known, meta: ['en', 'es', 'emoji', 'color', 'q', 'q_es', 'rule_es'], optionalMeta: ['formation_es'],
    item(file, g, x, at) {
      fields(file, at, x, ['w', 'es', 'ex', 'level'], ['from', 'expr']);
      level(file, at, x.level);
      example(file, at, x.ex, x.w, false);
      if (str(x.w)) uniqueWord(file, at, seen, x, g.id);
      count('adverbs', g.id, x.level);
    },
  });
}
if (wanted('adjectives')) {
  const { seen, known } = originals('vocab-adjectives.json', 'categories');
  groups('adjectives', 'vocab-adjectives-more-', 'categories', {
    known, meta: ['en', 'es', 'emoji', 'color'], optionalMeta: ['tip_es'],
    item(file, g, x, at) {
      fields(file, at, x, ['w', 'es', 'emoji', 'ex', 'level'], ['opp', 'comp']);
      level(file, at, x.level);
      example(file, at, x.ex, x.w, false);
      if (str(x.w)) uniqueWord(file, at, seen, x, g.id);
      count('adjectives', g.id, x.level);
    },
  });
}

// ------------------------------------------------------------------- idioms --
if (wanted('idioms')) {
  const seen = new Map();
  groups('idioms', 'vocab-idioms-', 'categories', {
    meta: ['en', 'es', 'emoji', 'color', 'tip_es'],
    item(file, g, x, at) {
      fields(file, at, x, ['w', 'def', 'es', 'lit_es', 'ex', 'emoji', 'level', 'register'], ['variety', 'note_es', 'art']);
      oneOf(file, at, x, 'register', ['informal', 'neutral', 'formal']);
      if (x.variety !== undefined) oneOf(file, at, x, 'variety', ['UK', 'US']);
      level(file, at, x.level);
      example(file, at, x.ex, x.w, true);
      if (str(x.emoji) && [...new Intl.Segmenter().segment(x.emoji.replace(/\s/g, ''))].length > 3) warn(file, `${at}: mas de 3 emojis`);
      if (str(x.w)) unique(file, at, seen, key(x.w).replace(/^(to|be) /, ''));
      count('idioms', g.id, x.level);
    },
  });
}

// ------------------------------------------------------------- prepositions --
/** The ids drawn by PrepositionScene.tsx (bundled with esbuild); null while the file is not there. */
async function sceneIds() {
  const entry = '/src/components/visuals/PrepositionScene.tsx';
  if (!fs.existsSync(path.join(ROOT, entry))) return null;
  let server;
  try {
    const { createServer } = await import('vite');
    server = await createServer({ root: ROOT, configFile: false, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false, watch: null }, resolve: { alias: { '@': path.join(ROOT, 'src') } }, optimizeDeps: { noDiscovery: true, include: [] } });
    return (await server.ssrLoadModule(entry)).SCENE_IDS;
  } catch (e) {
    warn('PrepositionScene.tsx', `no se pudo leer SCENE_IDS: ${e.message.split('\n')[0]}`);
    return null;
  } finally {
    await server?.close();
  }
}
const CONTRACT_SCENES = `in on under above below over next-to between behind in-front-of near far-from opposite among inside outside against at by on-top-of underneath at-the-top-of at-the-bottom-of in-the-middle-of in-the-corner-of on-the-left-of on-the-right-of on-the-edge-of within beyond upon-surface
to into out-of onto off through across along up down past around over-move under-move towards away-from from from-to back-to via round-corner
at-time on-day in-month before after during until by-deadline since for-duration from-until between-times within-time throughout past-hour to-hour around-time ahead-of`.split(/\s+/);

if (wanted('prepositions')) {
  const drawn = await sceneIds();
  if (!drawn) warn('PrepositionScene.tsx', 'aun no disponible: los "scene" se comprueban contra la lista del contrato');
  else {
    const missing = CONTRACT_SCENES.filter((s) => !drawn.has(s));
    if (missing.length) warn('PrepositionScene.tsx', `sin dibujo (${missing.length}): ${missing.join(' ')}`);
  }
  const seen = new Map();
  const combos = new Map();
  groups('prepositions', 'vocab-prepositions-', 'types', {
    meta: ['en', 'es', 'emoji', 'color', 'rule_es'], optionalMeta: ['tip_es'],
    item(file, g, x, at) {
      fields(file, at, x, ['w', 'es', 'ex', 'level'], ['scene', 'emoji', 'head', 'note_es', 'wrong', 'right', 'art']);
      level(file, at, x.level);
      // Dependent combinations only need their preposition in the example ("blame the driver for").
      if (str(x.ex) && str(x.w)) {
        const dependent = !!x.head || /\s(somebody|someone|something|sb|sth)\b/.test(x.w);
        if (dependent ? !gapSpan(x) : !findPhrase(x.ex, x.w)) err(file, `${at}: ex no contiene ${dependent ? 'la preposicion de ' : ''}"${x.w}" -> "${x.ex}"`);
      }
      if (!str(x.scene) && !str(x.emoji)) err(file, `${at}: falta "scene" o "emoji"`);
      if (str(x.scene) && !(drawn ? drawn.has(x.scene) : CONTRACT_SCENES.includes(x.scene))) {
        if (!CONTRACT_SCENES.includes(x.scene)) err(file, `${at}: scene "${x.scene}" no existe`);
        else if (!str(x.emoji)) err(file, `${at}: scene "${x.scene}" sin dibujo todavia y sin "emoji"`);
      }
      if (!!x.wrong !== !!x.right) err(file, `${at}: "wrong" y "right" van juntos`);
      if (x.wrong && x.wrong === x.right) err(file, `${at}: wrong y right son iguales`);
      if (str(x.head) && str(x.w) && !key(x.w).split(' ').includes(key(x.head).split(' ')[0])) warn(file, `${at}: head "${x.head}" no esta en w`);
      if (str(x.w)) {
        // One preposition may appear once per use (in: room / month): same meaning = duplicate.
        unique(file, at, seen, `${g.id}|${key(x.w)}|${key(x.es ?? '')}`);
        if (key(x.w).includes(' ')) { const k = key(x.w); if (combos.has(k) && combos.get(k) !== g.id) warn(file, `${at}: tambien en el tipo "${combos.get(k)}"`); combos.set(k, g.id); }
      }
      count('prepositions', g.id, x.level);
    },
  });
}

// -------------------------------------------------------------------- verbs --
/** Accepted regular past forms of a base verb. */
function regularPasts(en) {
  const [head, ...rest] = en.split(' ');
  const out = [`${head}ed`];
  if (head.endsWith('e')) out.push(`${head}d`);
  if (/[^aeiou]y$/.test(head)) out.splice(0, out.length, `${head.slice(0, -1)}ied`);
  if (/[^aeiou][aeiou][^aeiouwxy]$|qu[aeiou][^aeiouwxy]$|[aeiou]l$/.test(head)) out.push(`${head}${head.slice(-1)}ed`);
  if (head.endsWith('c')) out.push(`${head}ked`);
  return out.map((h) => [h, ...rest].join(' '));
}
/** The -ed sound when the spelling decides it; null when it does not. */
function edSound(en) {
  const w = en.split(' ')[0];
  // French spellings with a silent t.
  if (/^(crochet|ricochet|ballet|debut|buffet)$/.test(w)) return 'd';
  if (/(t|d|te|de)$/.test(w)) return 'id';
  if (/(gh|th|the|se|s|ge|g)$/.test(w) && !/ss$/.test(w)) return /(g|ge)$/.test(w) && !/gh$/.test(w) ? 'd' : null;
  if (/(p|pe|k|ke|f|fe|ph|ss|x|ch|che|sh|ce|que)$/.test(w)) return 't';
  return 'd';
}
if (wanted('verbs')) {
  const seen = new Map();
  for (const f of ['verb-lab.json', 'verb-lab-extra.json']) for (const v of base(f)?.verbs ?? []) seen.set(key(v.en), f);
  const academic = base('academic-verbs.json');
  for (const v of Array.isArray(academic) ? academic : []) if (!seen.has(key(v.en))) seen.set(key(v.en), 'academic-verbs.json');
  const list = files('verb-lab-more-').map((file) => [file, read(file)]).filter(([, d]) => d);
  for (const [file, data] of list) {
    if (!Array.isArray(data.verbs)) { err(file, 'falta la lista "verbs"'); continue; }
    if (data.verbs.length > 130) warn(file, `${data.verbs.length} verbos (maximo ~100 por archivo)`);
    const own = new Set(data.verbs.map((v) => v.en));
    for (const en of Object.keys(data.examples ?? {})) if (!own.has(en)) warn(file, `examples "${en}" sin verbo en este archivo`);
    for (const [i, v] of data.verbs.entries()) {
      const at = `#${i + 1} "${v.en}"`;
      fields(file, at, v, ['en', 'past', 'part', 'es', 'emoji', 'type'], ['sound']);
      oneOf(file, at, v, 'type', ['regular', 'irregular']);
      if (!str(v.en) || !str(v.past) || !str(v.part)) continue;
      unique(file, at, seen, key(v.en));
      const us = key(v.en).replace(/ise$/, 'ize'), uk = key(v.en).replace(/ize$/, 'ise');
      for (const alt of [us, uk]) if (alt !== key(v.en) && seen.has(alt)) warn(file, `${at}: variante de "${alt}" (${seen.get(alt)})`);
      if (v.type === 'regular') {
        const ok = regularPasts(v.en);
        for (const f of ['past', 'part']) if (!v[f].split(/\s*\/\s*/).every((p) => ok.includes(p))) err(file, `${at}: ${f} "${v[f]}" no es regular bien formado (esperado ${ok.join(' | ')})`);
        oneOf(file, at, v, 'sound', ['t', 'd', 'id']);
        const s = edSound(v.en);
        if (s && v.sound && v.sound !== s) err(file, `${at}: sound "${v.sound}" deberia ser "${s}"`);
      } else {
        if (v.sound) err(file, `${at}: irregular no lleva "sound"`);
        if (regularPasts(v.en).includes(v.past) && regularPasts(v.en).includes(v.part)) warn(file, `${at}: marcado irregular pero las formas parecen regulares`);
      }
      const e = data.examples?.[v.en];
      if (!e) { err(file, `${at}: sin examples`); continue; }
      for (const f of ['base', 'past', 'part']) if (!str(e[f])) err(file, `${at}: examples.${f} vacio`);
      const has = (s, forms) => forms.split(/\s*\/\s*/).some((p) => new RegExp(`(^|[^\\p{L}])${p.split(' ').join('\\b.{0,30}?\\b')}($|[^\\p{L}])`, 'iu').test(s));
      if (str(e.base) && !findPhrase(e.base, v.en, true)) err(file, `${at}: examples.base sin "${v.en}" -> "${e.base}"`);
      if (str(e.past) && !has(e.past, v.past)) err(file, `${at}: examples.past sin "${v.past}" -> "${e.past}"`);
      if (str(e.part)) {
        if (!has(e.part, v.part)) err(file, `${at}: examples.part sin "${v.part}" -> "${e.part}"`);
        else if (!/\b(have|has|had|having|am|is|are|was|were|be|been|being|get|gets|got|feel|feels|felt|look|looks|looked|seem|seems|seemed|become|became|remain|remains|remained)\b|'(s|ve|d|re|m)\b|n't\b/i.test(e.part)) err(file, `${at}: examples.part sin have/has/had ni pasiva -> "${e.part}"`);
      }
      count('verbs', v.type, 'all');
    }
  }
  if (counts.verbs) counts.verbs.note = `banco: ${new Set([...seen.keys()]).size} verbos distintos con academicos`;
}

// ------------------------------------------------------------------- report --
const print = (title, map, limit) => {
  const total = [...map.values()].reduce((n, l) => n + l.length, 0);
  if (!total) return 0;
  console.log(`\n== ${title} (${total}) ==`);
  for (const [file, list] of map) {
    console.log(`  ${file} (${list.length})`);
    for (const m of list.slice(0, limit)) console.log(`    - ${m}`);
    if (list.length > limit) console.log(`    ... ${list.length - limit} mas (--all)`);
  }
  return total;
};
const all = argv.includes('--all');
if (!argv.includes('--quiet')) print('Avisos', warnings, all ? Infinity : 12);
const bad = print('Errores', errors, all ? Infinity : 60);
console.log('\n== Recuento de lo nuevo ==');
for (const [kind, c] of Object.entries(counts)) {
  console.log(`  ${kind}: ${c.total}${c.note ? ` (${c.note})` : ''}`);
  console.log(`    niveles: ${Object.entries(c.level).sort().map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  console.log(`    categorias (${Object.keys(c.cat).length}): ${Object.entries(c.cat).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
}
if (!Object.keys(counts).length) console.log('  (todavia no hay archivos)');
console.log(`\n${bad} error(es).`);
process.exit(bad ? 1 : 0);
