#!/usr/bin/env node
/** Event bingo packs (src/content/event-bingo/*.json): shape, levels A1-C2, unique ids, clues, images. npm run test:bingo */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'src/content/event-bingo');
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const THEMES = ['british-royal', 'diwali', 'medical'];
/** Packs that predate the rule (the original Diwali A2 has 19 pictures). Remove the entry once it has 20. */
const LEGACY_MIN = { diwali: 19 };
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const en = (v) => (typeof v === 'string' ? v : v?.en ?? '');

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
ok(files.length > 0, 'no packs found');
const bySeries = {};
for (const f of files) {
  const slug = f.replace(/\.json$/, '');
  let raw;
  try { raw = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { ok(false, `${f}: invalid JSON ${e.message}`); continue; }
  const items = Array.isArray(raw) ? raw : raw.items;
  const m = slug.match(/-(a1|a2|b1|b2|c1|c2)$/);
  const level = String(raw.level ?? (m ? m[1].toUpperCase() : 'A2')).toUpperCase();
  const series = raw.series || slug.replace(/-(a1|a2|b1|b2|c1|c2)$/, '');
  ok(LEVELS.includes(level), `${f}: level "${raw.level}" is not A1-C2`);
  if (m) ok(m[1].toUpperCase() === level, `${f}: file level ${m[1]} != level field ${level}`);
  ok(raw.theme === undefined || THEMES.includes(raw.theme), `${f}: unknown theme ${raw.theme}`);
  ok(!!en(raw.title), `${f}: title.en empty`);
  const min = LEGACY_MIN[slug] ?? 20;
  ok(Array.isArray(items) && items.length >= min, `${f}: ${items?.length ?? 0} items (need >= ${min})`);
  const ids = new Set();
  for (const it of items ?? []) {
    ok(it.id && !ids.has(it.id), `${f}: duplicate or missing id "${it.id}"`);
    ids.add(it.id);
    ok(en(it.name).trim() !== '' || raw.theme === 'british-royal', `${f}/${it.id}: name.en empty`);
    ok(en(it.call).trim().length > 0, `${f}/${it.id}: call.en empty`);
    if (it.img) {
      const rel = it.img.startsWith('/') ? it.img : `/modules/diwali/img/${it.img.replace(/\.webp$/, '')}.webp`; // same rule as packs.ts
      ok(it.img.startsWith('http') || fs.existsSync(path.join(ROOT, 'public', rel)), `${f}/${it.id}: image ${it.img} not found in public/`);
    }
  }
  const s = (bySeries[series] ??= {});
  ok(!s[level], `${f}: series "${series}" already has a ${level} pack (${s[level]})`);
  s[level] = f;
}
for (const [s, v] of Object.entries(bySeries)) console.log(`${s}: ${Object.keys(v).sort().join(' ')}`);
console.log(`bingo packs: ${files.length} files, ${pass} ok, ${fail} fail`);
process.exit(fail ? 1 : 0);
