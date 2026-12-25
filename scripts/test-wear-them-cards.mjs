#!/usr/bin/env node
/**
 * Wear Them! — tarjetas y frases, SIN render (Node + jiti).
 *   node scripts/test-wear-them-cards.mjs      (npm run test:wear-cards)
 *
 * Las cuatro estaciones, hombre y mujer, 400 conjuntos de cada uno: seis tarjetas distintas por paso, una sola
 * correcta y ninguna otra que también cumpla la frase (una "red rain jacket" también es "a red jacket"; azul marino
 * y negro casi no se distinguen en la pantalla), cada prenda aparece una vez por conjunto y la frase la nombra.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const W = await jiti.import(path.join(ROOT, 'src/features/findthem/wear/wearData.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 25) console.log('  FAIL', m); } };
const seen = new Set();
let cards = 0;
for (const season of W.SEASONS) for (const who of ['woman', 'man']) for (let seed = 1; seed <= 400; seed++) {
  const o = W.makeOutfit(season, who, seed);
  ok(o.steps.length >= 4, `${season}/${who}/${seed}: ${o.steps.length} pasos`);
  ok(new Set(o.steps.map((s) => s.item.key)).size === o.steps.length, `${season}/${who}/${seed}: prenda repetida`);
  o.steps.forEach((s, k) => {
    const tag = `${season}/${who}/${seed}/${k}`;
    seen.add(s.item.key);
    const c = W.choicesFor(s, season, who, seed * 31 + k);
    cards += c.length;
    ok(c.length === 6, `${tag}: ${c.length} tarjetas`);
    ok(new Set(c.map((x) => W.label(x.item, x.color))).size === c.length, `${tag}: tarjetas repetidas (${c.map((x) => W.label(x.item, x.color)).join(', ')})`);
    ok(c.filter((x) => x.correct).length === 1, `${tag}: una correcta`);
    const also = c.filter((x) => !x.correct && W.alsoTrue(s, x.item, x.color));
    ok(also.length === 0, `${tag}: "${W.label(s.item, s.color)}" también vale con ${also.map((x) => W.label(x.item, x.color))}`);
    ok(c.every((x) => x.color === null ? x.item.colors.length === 0 : x.item.colors.includes(x.color)), `${tag}: color que no existe en la prenda`);
    ok(who === 'woman' || c.every((x) => !x.item.fem), `${tag}: prenda de mujer`);
    const t = W.sentence(who, s.item, s.color);
    ok(t.includes(s.item.en) && (!s.color || t.includes(s.color)) && !/undefined|null/.test(t), `${tag}: frase "${t}"`);
  });
}
const all = new Set(W.SEASONS.flatMap((s) => W.seasonItems(s).map((i) => i.key)));
ok([...all].every((k) => seen.has(k)), `prendas que nunca salen: ${[...all].filter((k) => !seen.has(k))}`);
console.log(`${pass} ok, ${fail} fallos (${cards} tarjetas, ${seen.size} prendas)`);
process.exit(fail ? 1 : 0);
