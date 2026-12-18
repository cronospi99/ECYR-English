#!/usr/bin/env node
/**
 * Aceptación de la clase mezclada con tema central (Hilo de la clase v3), sin IA y sin red.
 *   node scripts/validate-central.mjs [--print]
 * 1) Cada tema × cada familia produce textos completos (sin "undefined", negritas cerradas, 4 escalones).
 * 2) Cada punto gramatical real de level-*.json arma una clase válida (minutos que suman la duración, cadena completa).
 * 3) Los ejemplos de aceptación: los 4 temas de Esteban (to be, in/on, would you like, WH) y una clase mixta difícil.
 * Código de salida 1 si algo falla. --print imprime las dos clases de ejemplo completas.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true });
const lib = (f) => jiti.import(path.join(ROOT, 'src/lib/thread/central', f));
const [eng, fam, th] = await Promise.all(['engine.ts', 'families.ts', 'themes.ts'].map(lib));
const print = process.argv.includes('--print');

let fails = 0;
const check = (ok, msg) => {
  if (!ok) {
    fails++;
    if (fails <= 60) console.log('  FAIL', msg);
  }
};

const textsOf = (o) => {
  const out = [];
  const walk = (v) => {
    if (typeof v === 'string') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(o);
  return out;
};
const badText = (s) => /undefined|null|NaN|\[object|\s{2,}|\.\.\.\.|\s[,.!?](?!\.)/.test(s) || (s.match(/\*\*/g) ?? []).length % 2 === 1;

// 1) temas × familias
const all = [...fam.FAMILIES, fam.GENERIC];
for (const t of th.THEMES) {
  for (const f of all) {
    const out = f.build({ t, who: 'Ana', label: f.name_es, examples: ['She is here.', 'Is he at home?', 'They are friends.'], text: f.name_es });
    for (const s of textsOf(out)) check(!badText(s), `${t.id}/${f.id}: texto raro → ${s.slice(0, 120)}`);
    check(out.ladder.length === 4, `${t.id}/${f.id}: escalera de ${out.ladder.length}`);
    check(/\*\*/.test(out.scene), `${t.id}/${f.id}: la escena no marca la estructura en negrita`);
    check(out.model.length >= 3, `${t.id}/${f.id}: menos de 3 frases modelo`);
  }
}
console.log(`Temas × familias: ${th.THEMES.length} × ${all.length}`);

// 2) todos los puntos del libro
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const points = [];
for (const L of LEVELS) {
  const book = JSON.parse(fs.readFileSync(path.join(ROOT, `src/content/generated/level-${L.toLowerCase()}.json`), 'utf8'));
  for (const u of book.units) (u.grammar ?? []).forEach((g, i) => points.push({ L, u: u.n, i, g }));
}
const seat = (id, who, L, topic) => ({ id, who, level: L, topic });
const gseat = (id, who, p) => seat(id, who, p.L, { kind: 'grammar', level: p.L, unit: p.u, point: p.i, name: p.g.name, examples: [...(p.g.examples ?? []), ...(p.g.more ?? [])].slice(0, 4) });
let lessons = 0;
for (let k = 0; k < points.length; k += 3) {
  const group = points.slice(k, k + 4);
  for (const variant of [0, 3]) {
    const seats = group.map((p, j) => gseat(`s${j}`, `E${j + 1}`, p));
    const l = eng.buildCentral({ seats, duration: 60 + (k % 4) * 15, variant });
    lessons++;
    const total = l.flow.reduce((a, f) => a + f.minutes, 0);
    check(total === l.duration, `${group.map((p) => p.g.name).join(' | ')}: flujo suma ${total} ≠ ${l.duration}`);
    check(l.routes.length === seats.length, 'una ruta por estudiante');
    check(l.chain.filter((c) => c.kind === 'relay').length === seats.length, 'cadena: una línea por estudiante');
    check(seats.every((s) => l.scenes.some((sc) => sc.seatId === s.id)), 'cada estudiante tiene su escena');
    check(l.scenes[0].seatId === null && l.scenes.some((s) => s.id === 'beat-4'), 'apertura y final para todos');
    for (const s of textsOf({ scenes: l.scenes, routes: l.routes, chain: l.chain, hook: l.hookAnswers, closing: l.closing })) check(!badText(s), `${l.themeId}: texto raro → ${s.slice(0, 120)}`);
  }
}
const generic = points.filter((p) => fam.matchFamily(p.g.name).generic);
console.log(`Puntos del libro: ${points.length} · clases armadas: ${lessons} · sin familia (genérico, se puede mejorar con IA): ${generic.length}`);
for (const L of LEVELS) {
  const n = points.filter((p) => p.L === L).length;
  const g = generic.filter((p) => p.L === L).length;
  console.log(`  ${L}: ${n - g}/${n} con conexión propia`);
}

// 3) ejemplos de aceptación
const free = (id, who, L, text) => seat(id, who, L, { kind: 'free', text });
const esteban = [
  free('a', 'Laura', 'A1', 'verbo to be'),
  free('b', 'Andrés', 'A1', 'preposiciones in o on'),
  free('c', 'Camilo', 'A1', 'invitaciones con would you like'),
  free('d', 'Sara', 'A1', 'WH questions'),
];
const expect = { a: 'be', b: 'prep_place', c: 'invite', d: 'wh' };
for (const s of esteban) check(eng.familyOf(s).id === expect[s.id], `"${s.topic.text}" debería ser ${expect[s.id]} y es ${eng.familyOf(s).id}`);
const byName = (L, re) => {
  const p = points.find((x) => x.L === L && re.test(x.g.name));
  if (!p) throw new Error(`No encuentro ${re} en ${L}`);
  return p;
};
const hard = [
  gseat('h1', 'Valeria', byName('A1', /Can and can/)),
  gseat('h2', 'Juan', byName('A2', /Past continuous vs simple past/)),
  gseat('h3', 'Daniela', byName('B1', /Passive to describe a process/i)),
  gseat('h4', 'Felipe', byName('B2', /Wishes and regrets/)),
  gseat('h5', 'Mariana', byName('C1', /^Phrasal verbs$/)),
  free('h6', 'Tomás', 'A2', 'vocabulario de la ropa'),
];
const L1 = eng.buildCentral({ seats: esteban, duration: 60 });
const L2 = eng.buildCentral({ seats: hard, duration: 90 });
check(L1.routes.every((r) => !r.generic), 'el ejemplo de Esteban no debe tener rutas genéricas');
check(L2.routes.filter((r) => r.generic).length === 1, 'la clase difícil solo debe tener genérico el tema libre');
for (const l of [L1, L2]) for (const s of textsOf(l)) check(!badText(s), `ejemplo: texto raro → ${s.slice(0, 120)}`);
for (const v of [1, 2, 3, 4, 5, 6, 7]) {
  const l = eng.buildCentral({ seats: esteban, duration: 60, variant: v });
  for (const s of textsOf(l)) check(!badText(s), `variante ${v}: texto raro → ${s.slice(0, 120)}`);
}
check(eng.buildCentral({ seats: esteban, duration: 60, userContext: 'fútbol' }).themeId === 'final', 'el contexto "fútbol" debe elegir la final');
if (print) {
  console.log('\n================ EJEMPLO 1 (Esteban) ================\n');
  console.log(eng.lessonToText(L1));
  console.log('\n================ EJEMPLO 2 (mixto difícil) ================\n');
  console.log(eng.lessonToText(L2));
}

console.log(fails ? `\n${fails} fallo(s)` : '\nTodo OK');
process.exit(fails ? 1 : 0);
