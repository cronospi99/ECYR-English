#!/usr/bin/env node
/** The names of the characters: nobody is called by a letter, and labels agree with how many they speak of.
 *  node scripts/test-conditionals-names.mjs [--list]   (--list prints every Deduction text with a name in it) */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'src/features/conditionals');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const load = (f) => jiti.import(path.join(DIR, f));
const { CREW, crewName } = await load('crew.ts'), C = await load('ui/crewText.ts'), { setGameLang } = await load('../../lib/gameLang.ts'), { RIVER } = await load('maps/river.ts');
const S = await load('modes/deduction/sentences.ts');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };

const names = Object.values(CREW).flatMap((g) => g.people);
ok(new Set(names).size === 6 && new Set(names.map((n) => n[0])).size === 6, 'six names, six initials (the plain boards show only the initial)');
ok(Object.values(CREW).every((g) => g.name === g.people[0]), 'the one who speaks for a group is its first person');
for (const d of Object.values(RIVER.difficulties)) for (const { people } of [d, ...(d.cases ?? [])]) for (const k of ['X', 'Y', 'Z']) ok(people[k] <= CREW[k].people.length, 'everybody in the river has a name');
const plain = (s) => s.replaceAll('\u00a0', ' ');
for (const [lang, two, one, last] of [['en', 'Patrick & Simon · guards · row', 'Patrick · guard · rows', 'Jessica · lamp'], ['es', 'Patrick y Simon · vigilantes · reman', 'Patrick · vigilante · rema', 'Jessica · lámpara']]) {
  setGameLang(lang);
  ok(C.crewChip('Y') === two && C.crewChip('Y', 1) === one && plain(C.crewTitle('X', 1)) === last, `labels in ${lang}`);
}

// every text of Deduction, in both languages
const texts = [];
(function walk(o) { if (typeof o === 'string') texts.push(o); else if (o && typeof o === 'object') Object.values(o).forEach(walk); })(S.CASE_TEXT);
ok(texts.length > 300, 'the texts are there');
ok(!texts.some((x) => /(^|[^\p{L}])[XYZ]([^\p{L}]|$)/u.test(x)), 'no letter is left');
ok(['X', 'Y', 'Z'].every((k) => texts.some((x) => x.includes(crewName(k)))), 'the three are named');
if (process.argv.includes('--list')) console.log([...new Set(texts.filter((x) => names.some((n) => x.includes(n)) && x.includes(' ')))].join('\n'));
console.log(`names: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
