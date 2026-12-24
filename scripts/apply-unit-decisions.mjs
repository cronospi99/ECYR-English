/**
 * Applies the labels decided by reading each text:
 *   node scripts/apply-unit-decisions.mjs <folder with decision-1.json … decision-3.json> [--check]
 * Each file is a list of
 *   { "id", "unit": "C1-12", "point": 0, "ev": [literal quotes] }
 *   { "id", "own": "Third conditional", "ev": [...], "unit"?: "C1-3", "single"?: true }
 * Everything is validated first; with any problem nothing is written. Then the entries go to
 * scripts/unit-tags-review.json and the tags and the practice index are generated again.
 * --check only validates.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, loadTexts, inlineTag, readJson, unitOf } from './lib/unit-data.mjs';
import { quoteProblems } from './lib/quotes.mjs';

const folder = process.argv[2];
if (!folder) throw new Error('usage: node scripts/apply-unit-decisions.mjs <folder> [--check]');
const texts = new Map(loadTexts().map((t) => [t.id, t]));
const tags = readJson('unit-tags.json');
const entries = {};
const errors = [];
for (const n of [1, 2, 3, 4]) {
  const file = path.join(folder, `decision-${n}.json`);
  if (!fs.existsSync(file)) {
    console.warn(`decision-${n}.json is not there yet`);
    continue;
  }
  for (const d of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    const fail = (msg) => errors.push(`${path.basename(file)} ${d.id}: ${msg}`);
    const t = texts.get(d.id);
    if (!t) { fail('unknown id'); continue; }
    if (inlineTag(t)) { fail('this text carries its tag inside: edit the text'); continue; }
    if (entries[d.id]) fail('decided twice');
    const own = typeof d.own === 'string' ? d.own.trim() : '';
    const unit = d.unit ?? tags[d.id]?.unit;
    const u = unitOf(unit);
    if (!u || !String(unit).startsWith(`${t.level}-`)) { fail(`unit ${unit} is not a unit of ${t.level}`); continue; }
    if (t.fileUnit != null && unit !== `${t.level}-${t.fileUnit}`) fail(`is written for unit ${t.level}-${t.fileUnit}`);
    if (!own === (d.point == null)) fail('give either "point" (with "unit") or "own"');
    else if (!own && (!d.unit || !u.grammar[d.point])) fail(`unit ${d.unit} has no point ${d.point}`);
    for (const problem of quoteProblems(t.chunks, d.ev, { own: !!own, single: d.single === true })) fail(problem);
    entries[d.id] = own ? { unit, own, ...(d.single ? { single: true } : {}), ev: d.ev } : { unit, point: d.point, ev: d.ev };
  }
}
if (errors.length) {
  console.error(`${errors.length} problems, nothing written:\n${errors.join('\n')}`);
  process.exit(1);
}
console.log(`${Object.keys(entries).length} decisions are valid`);
if (process.argv.includes('--check')) process.exit(0);

const reviewFile = path.join(ROOT, 'scripts/unit-tags-review.json');
const review = { ...JSON.parse(fs.readFileSync(reviewFile, 'utf8')), ...entries };
fs.writeFileSync(reviewFile, `{\n${Object.entries(review).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
for (const script of ['classify-units.mjs', 'build-practice-index.mjs', 'validate-unit-tags.mjs', 'test-unit-detectors.mjs'])
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', script)], { stdio: 'inherit' });
