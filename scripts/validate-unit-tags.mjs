/**
 * Checks the unit / grammar tags of every reading and listening text:
 *   node scripts/validate-unit-tags.mjs [--gaps <file.json>]
 * A tag comes from the text itself (`unit`, `grammar`, `ev`, used by the newer
 * *-units.json files) or else from unit-tags.json. --gaps writes the grammar
 * points that have no reading or no audio yet.
 */
import fs from 'node:fs';
import { quoteProblems } from './lib/quotes.mjs';
import { goldScore } from './lib/gold.mjs';
import { staleIndexFiles } from './build-practice-index.mjs';
import { LEVELS, books, loadTexts, inlineTag, readJson, unitOf } from './lib/unit-data.mjs';

const tags = readJson('unit-tags.json');
const texts = loadTexts();
const errors = [];
const ids = new Set();
const cover = {}; // "A2-12:0" -> { reading, listening }
let own_ = 0;
const pending = []; // own grammar still without hand-picked quotes
const perLevel = {};
let inline = 0;

for (const t of texts) {
  const fail = (msg) => errors.push(`${t.id} (${t.file}): ${msg}`);
  if (ids.has(t.id)) fail('repeated id');
  ids.add(t.id);
  const own = inlineTag(t);
  if (own) inline++;
  const g = own ?? tags[t.id];
  if (!g) {
    fail('no unit: add `unit` and `grammar` to the text, or run scripts/classify-units.mjs');
    continue;
  }
  const unit = unitOf(g.unit);
  if (!unit) {
    fail(`unit ${g.unit} does not exist`);
    continue;
  }
  if (!g.unit.startsWith(`${t.level}-`)) fail(`unit ${g.unit} is not of level ${t.level}`);
  if (t.fileUnit != null && g.unit !== `${t.level}-${t.fileUnit}`) fail(`is written for unit ${t.fileUnit}, tagged ${g.unit}`);
  // No point of the unit: the text must name its own grammar instead.
  if (Array.isArray(g.grammar) && !g.grammar.length) {
    if (!g.own?.trim()) fail('without a unit point it needs its own grammar label (`own`)');
  } else if (!Array.isArray(g.grammar) || g.grammar.length > 3) fail('grammar needs at most 3 points');
  else if (g.grammar.some((i) => !Number.isInteger(i) || !unit.grammar[i]) || new Set(g.grammar).size !== g.grammar.length) fail(`bad grammar index ${g.grammar}`);
  const ev = g.ev ?? [];
  // A text may carry no evidence of its own; a tag of unit-tags.json always quotes the text.
  if (Array.isArray(g.grammar) && (!own || ev.length)) {
    if (!g.grammar.length && !ev.length) pending.push(t.id);
    else for (const problem of quoteProblems(t.chunks, ev, { own: !g.grammar.length, single: g.single })) fail(problem);
  }
  const level = (perLevel[t.level] ??= { point: 0, own: 0 });
  level[g.grammar.length ? 'point' : 'own']++;
  if (!g.grammar.length) own_++;
  for (const i of g.grammar) (cover[`${g.unit}:${i}`] ??= { reading: 0, listening: 0 })[t.kind]++;
}
for (const id of Object.keys(tags)) if (!ids.has(id)) errors.push(`unit-tags.json: ${id} is not a text`);

// The audited sample: what the right main point is for each of those texts.
const gold = JSON.parse(fs.readFileSync(new URL('./unit-tags-gold.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(texts.map((t) => [t.id, inlineTag(t) ?? tags[t.id]]));
const score = goldScore(gold, (id) => byId[id]);
console.log(`Audited sample: ${score.pct.toFixed(1)} % of ${score.n} texts with the right main point`);
if (score.pct < 95) errors.push(`audited sample below 95 %:\n${score.wrong.join('\n')}`);

if (pending.length) errors.unshift(`${pending.length} texts with their own grammar are waiting for hand-picked quotes: ${pending.slice(0, 8).join(', ')}…`);

const gaps = [];
let points = 0;
for (const level of LEVELS)
  for (const u of books[level].units)
    u.grammar.forEach((g, i) => {
      points++;
      const c = cover[`${level}-${u.n}:${i}`] ?? { reading: 0, listening: 0 };
      const missing = ['reading', 'listening'].filter((k) => !c[k]);
      if (missing.length)
        gaps.push({ level, unit: u.n, grammar: i, point: g.name, missing, title: u.title, theme: u.theme, vocab: (u.vocab ?? []).map((v) => v.term) });
    });

const perUnit = {};
for (const t of texts) {
  const g = inlineTag(t) ?? tags[t.id];
  if (g) (perUnit[g.unit] ??= { reading: 0, listening: 0 })[t.kind]++;
}
for (const level of LEVELS) console.log(`${level}: ${perLevel[level].point} texts with a unit point, ${perLevel[level].own} with their own grammar`);
for (const level of LEVELS) {
  const rows = books[level].units.map((u) => perUnit[`${level}-${u.n}`] ?? { reading: 0, listening: 0 });
  const range = (k) => `${Math.min(...rows.map((r) => r[k]))}-${Math.max(...rows.map((r) => r[k]))}`;
  const total = (k) => rows.reduce((n, r) => n + r[k], 0);
  console.log(`${level}: ${total('reading')} readings (${range('reading')} per unit), ${total('listening')} audios (${range('listening')} per unit)`);
}
console.log(
  `${texts.length} texts (${inline} tagged inside the text), ${own_} with their own grammar. Points: ${points}; without a reading ${gaps.filter((g) => g.missing.includes('reading')).length}, without an audio ${gaps.filter((g) => g.missing.includes('listening')).length}.`,
);

const at = process.argv.indexOf('--gaps');
if (at >= 0) fs.writeFileSync(process.argv[at + 1], JSON.stringify(gaps, null, 1));
if (errors.length) {
  console.error(`${errors.length} errors\n${errors.slice(0, 40).join('\n')}`);
  process.exit(1);
}
const stale = staleIndexFiles();
if (stale.length) {
  console.error(`Out of date: ${stale.join(', ')}. Run: node scripts/build-practice-index.mjs`);
  process.exit(1);
}
console.log('Unit tags OK, practice index up to date');
