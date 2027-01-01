#!/usr/bin/env node
/** The texts of Sequence: every key has words, nothing is ambiguous, cards are short.
    node scripts/check-conditionals-sequence-text.mjs [table.md]   (the table lists every sentence for the audit) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals/modes/sequence', f));
const S = await at('index.ts');
const T = await at('text.ts');
const Y = await at('story.ts');

let checks = 0, failed = 0;
const ok = (yes, what) => { checks++; if (!yes && ++failed <= 40) console.log('  FAIL', what); };
const full = (l) => !!l?.en?.trim() && !!l?.es?.trim() && !/undefined|null|NaN|\s\s|\s[.,]/.test(`${l.en} | ${l.es}`);
const table = [];
let total = 0, broken = 0, longest = '';

for (const c of S.CASES) {
  const story = Y.storyOf(c.id);
  ok(story && [story.title, story.story, story.start, story.won].every(full), `${c.id} story`);
  ok(Object.keys(story.known).sort().join() === [...c.known].sort().join() && Object.values(story.known).every(full), `${c.id} known`);
  const lines = S.sentencesOf(c), seen = new Map();
  total += lines.length;
  table.push(`\n## ${c.id} (${c.level}): ${lines.length} sentences\n`, '| id | front | back | es |', '|---|---|---|---|');
  const wrong = ['', `### ${c.id}: broken forms (front / back)`, '| id | slip | front | back |', '|---|---|---|---|'];
  for (const s of lines) {
    const right = T.ORDERS.map((o) => T.sequenceLine(c.id, s.id, o));
    table.push(`| ${s.id} | ${right[0].en} | ${right[1].en} | ${right[0].es} |`);
    for (const l of right) {
      ok(full(l) && l.en.length <= 80, `${c.id} ${s.id}: ${l.en} (${l.en.length})`);
      ok(!seen.has(l.en) || seen.get(l.en) === s.id, `${c.id} ${s.id} reads the same as ${seen.get(l.en)}`);
      if (s.say === 'until') ok(!/^until/i.test(l.en), `${c.id} ${s.id}: "until" first also says when it starts`);
      ok((l.en.match(/the cabin/gi) ?? []).length < 2 && (l.es.match(/la cabina/gi) ?? []).length < 2, `${c.id} ${s.id}: two cabins`);
      ok(!/(Antes|antes|Después|después) de que (soltemos|abramos|cerremos|llenemos|enganchemos|calentemos|saquemos|dejemos|extendamos)/.test(l.es), `${c.id} ${s.id}: ${l.es}`);
      seen.set(l.en, s.id);
      if (l.en.length > longest.length) longest = l.en;
    }
    for (const slip of S.slipsOf(s)) {
      const bad = T.ORDERS.map((o) => T.brokenLine(c.id, s.id, slip, o));
      broken++;
      wrong.push(`| ${s.id} | ${slip} | ${bad[0].en} | ${bad[1].en} |`);
      bad.forEach((b, i) => {
        ok(full(b) && b.en.length <= 80 && b.why.every(Boolean), `${c.id} ${s.id} ${slip}: ${b.en} (${b.en.length})`);
        ok(b.en !== right[i].en && b.fix.en === right[i].en, `${c.id} ${s.id} ${slip} is not broken`);
        if (b.en.length > longest.length) longest = b.en;
      });
    }
  }
  for (const s of lines) for (const o of T.ORDERS) for (const slip of S.slipsOf(s)) ok(!seen.has(T.brokenLine(c.id, s.id, slip, o).en), `${c.id} ${s.id} ${slip} is a right sentence`);
  table.push(...wrong);
  for (const f of S.FAULTS) ok(full(Y.faultLine(c.id, f)), `${c.id} fault ${f}`);
  for (const step of c.steps) {
    ok(full(Y.stepLabel(c.id, step)), `${c.id} label ${step}`);
    ok(full(Y.hintLine(c.id, { k: 'check', step })), `${c.id} hint check`);
    for (const about of ['order', 'signal', 'end', 'deadline']) ok(full(Y.hintLine(c.id, { k: 'say', step, about })), `${c.id} hint ${about}`);
  }
  ok(full(Y.hintLine(c.id, { k: 'pull' })), 'hint pull');
  for (const line of lines) ok(full(Y.reasonLine(c.id, { why: 'unsaid', line })), `${c.id} unsaid ${line.id}`);
  const ids = lines.slice(0, 2).map((s) => s.id);
  for (const r of [{ why: 'said', lines: ids.slice(0, 1) }, { why: 'said', lines: ids }, { why: 'silence', lines: ids.slice(0, 1), signal: c.signals[0] }, { why: 'clash', lines: ids }])
    ok(full(Y.reasonLine(c.id, r)), `${c.id} ${r.why}`);
}
ok([...Object.values(Y.UI), ...Object.values(Y.PARTS), ...Object.values(Y.SIGNAL_LABELS), ...Y.LOCK_RULES].every(full), 'interface');
ok(Object.values(Y.NOTEBOOK).every((n) => full(n.rule) && full(n.contrast)), 'notebook');

const out = process.argv[2];
if (out) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, [`# Sequence: ${total} sentences, ${broken} broken forms`, ...table, ''].join('\n'));
  console.log(`table written to ${out}`);
}
console.log(`sequence texts: ${total} sentences, ${broken} broken forms, longest ${longest.length}; ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
