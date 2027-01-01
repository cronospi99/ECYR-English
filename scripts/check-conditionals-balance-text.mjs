#!/usr/bin/env node
/** The texts of Balance: every key has words, nothing is ambiguous, cards are short.
    node scripts/check-conditionals-balance-text.mjs [table.md]   (the table lists a sample of every kind for the audit) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals/modes/balance', f));
const B = await at('index.ts'), T = await at('text.ts'), Y = await at('story.ts');
let checks = 0, failed = 0;
const ok = (yes, what) => { checks++; if (!yes && ++failed <= 40) console.log('  FAIL', what); };
const full = (l) => !!l?.en?.trim() && !!l?.es?.trim() && !/undefined|null|NaN|\s\s|\s[.,?]/.test(`${l.en} | ${l.es}`);
const table = [];
let right = 0, broken = 0, longest = '';
for (const c of B.CASES) {
  const st = Y.storyOf(c.id);
  ok(st && [st.title, st.story, st.goal, st.won].every(full), `${c.id} story`);
  ok(Object.keys(st.known).sort().join() === [...c.known].sort().join() && Object.values(st.known).every(full), `${c.id} known`);
  for (const p of c.room.pieces) ok(full(T.pieceName(c.id, p)), `${c.id} ${p}`);
  for (const p of c.room.places) ok(full(Y.plateOf(c.id, p.id)) && full(Y.LOAD_TITLE[p.id]), `${c.id} plate ${p.id}`);
  for (const t of B.toolsOf(c)) ok(full(Y.toolLine(t)), `${c.id} tool`);
  // a sample is enough where there are thousands of measures: every size of group
  const all = B.measuresOf(c.room), step = Math.max(1, Math.floor(all.length / 260)), claims = new Map();
  for (let i = 0; i < all.length; i += step) for (const k of B.claimsFor(c, all[i])) claims.set(k.id, k);
  const seen = new Map(), shown = new Set(), wrongs = [];
  table.push(`\n## ${c.id} (${c.level})\n`, '| right | es |', '|---|---|');
  for (const k of claims.values()) {
    const l = T.balanceLine(c.id, k.id), sample = `${k.say} ${k.a.length} ${k.b.length}`;
    right++;
    ok(full(l) && l.en.length <= 105, `${c.id} ${k.id}: ${l.en} (${l.en.length})`);
    ok(!seen.has(l.en) || B.meaning(c, k).toString() && seen.get(l.en).split(':')[0] === k.say, `${c.id}: "${l.en}" twice`);
    ok(/^[A-Z].*\.$/.test(l.en) && (k.a.length < 2 || l.en.startsWith('Together, ')) && (k.a.length !== 1 || k.b.length < 2 || l.en.endsWith(' together.')), `${c.id} ${k.id}: groups are weighed together: ${l.en}`);
    seen.set(l.en, k.id);
    if (l.en.length > longest.length) longest = l.en;
    if (!shown.has(sample)) { shown.add(sample); table.push(`| ${l.en} | ${l.es} |`); }
  }
  for (const k of claims.values()) for (const slip of B.slipsOf(k)) {
    const b = T.brokenLine(c.id, k.id, slip), sample = `${k.say} ${slip}`;
    broken++;
    ok(full(b) && b.why.every(Boolean) && b.en !== b.fix.en && b.fix.en === T.balanceLine(c.id, k.id).en, `${c.id} ${k.id} ${slip}: ${b.en}`);
    ok(!seen.has(b.en), `${c.id} ${k.id} ${slip} is a right sentence: ${b.en}`);
    if (!shown.has(sample)) { shown.add(sample); wrongs.push(`| ${slip} | ${b.en} | ${b.fix.en} | ${b.why[0]} |`); }
  }
  table.push('', '| slip | broken | fixed | why |', '|---|---|---|---|', ...wrongs);
  const w = B.caseRules(c.id).solver.worlds[0];
  ok(Y.worldLines(c.id, w).every((x) => full(x.name) && full(x.kg)), `${c.id} example`);
}
for (const t of [{ fault: 'gives-way', place: 'top' }, { fault: 'gives-way', place: 'middle' }, { fault: 'bobs', place: 'keel' }, { fault: 'crooked', place: 'left', side: 'left' }, { fault: 'crooked', place: 'right', side: 'right' }]) ok(full(Y.troubleLine(t)), t.fault);
for (const h of [{ k: 'check', entry: 0 }, { k: 'poor', entry: 1 }, { k: 'blank', entry: 2 }, { k: 'load' }, ...['top', 'middle', 'keel', 'left', 'right', 'quay'].map((place) => ({ k: 'place', place })), ...[[1, 1], [1, 2], [2, 2], [3, 3], [4, 4], [4, 3]].map(([left, r]) => ({ k: 'weigh', tool: { k: 'scale' }, left, right: r })), { k: 'weigh', tool: { k: 'long' }, left: 1, right: 1 }, { k: 'weigh', tool: { k: 'load', place: 'top', limit: 'most' }, left: 1, right: 0 }, { k: 'weigh', tool: { k: 'load', place: 'keel', limit: 'least' }, left: 2, right: 0 }]) ok(full(Y.hintLine(h)), JSON.stringify(h));
ok(Object.values(Y.RULES).every((r) => r.shape && full(r.means) && full(r.example)) && Y.WORDS.every(full), 'notebook');
const out = process.argv[2];
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, [`# Balance: samples of ${right} sentences and ${broken} broken forms`, ...table, ''].join('\n')); console.log(`table written to ${out}`); }
console.log(`balance texts: ${right} sentences, ${broken} broken forms, longest ${longest.length} ("${longest}"); ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
