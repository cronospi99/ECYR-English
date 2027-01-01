/* The six cases of Testimony on paper: what is said, every way to write it and every mistake. For whoever checks the English.
   `node scripts/print-conditionals-testimony.mjs [case]` */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv[2];
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } }), at = (f) => jiti.import(path.join(ROOT, 'src/features/conditionals/modes/testimony', f));
const { CASES } = await at('cases.ts'), { caseRules } = await at('solver.ts'), { forms, slipsOf, broken } = await at('text.ts');
for (const c of CASES) {
  if (only && only !== 'short' && only !== c.id) continue;
  const r = caseRules(c.id), pair = (a, b) => r.clash({ line: a.id, told: 0 }, { line: b.id, told: 0 });
  console.log(`\n=== ${c.id} (${c.level}): ${r.worlds.length} worlds, ${r.truth.length} at the end, best ${r.optimum}: ${r.proofs.map((p) => p.join('+')).join(' or ')}`);
  console.log(`    ${r.tellEnd ?? c.tell(r.truth[0]).en} ${JSON.stringify(r.verdict(r.truth[0]))}`);
  console.log(`    clashes: ${c.lines.flatMap((a, i) => c.lines.slice(i + 1).filter((b) => pair(a, b)).map((b) => `${a.id}-${b.id}`)).join(' ')}`);
  if (only === 'short') continue;
  for (const l of c.lines) {
    console.log(`\n  ${l.id}  ${l.ask[0]}  “${l.quote[0]}”  (${l.ask[1]} ${l.quote[1]})`);
    for (const t of l.told) {
      console.log(`    ${(t.twist ?? 'RIGHT').padEnd(7)}${forms(t.report).map((f) => f.en).join(' / ')}  [${forms(t.report)[0].es}]`);
      for (const s of slipsOf(t.report)) console.log(`           x ${broken(t.report, s).en}`);
    }
  }
}
