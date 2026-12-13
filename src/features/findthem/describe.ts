/**
 * "Find Them!" — cláusulas de descripción (predicado + frase inglesa + vocabulario),
 * generador de descripciones por nivel MCER y solver de unicidad.
 * Pura (sin React): la usa también scripts/test-find-them.mjs.
 */
import {
  mulberry32, randomTraits, normalizeTraits, VOCAB,
  type Cefr, type Rng, type Traits,
} from './traits';

export type Level = Cefr;
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
const RANK: Record<Cefr, number> = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };
export const rankOf = (l: Level): number => RANK[l];

/** Una condición sobre un personaje: sabe comprobarse, decirse en inglés y preguntarse. */
export interface Clause {
  id: string;
  /** Una cláusula por slot en cada descripción. */
  slot: string;
  /** Datos para componer la frase (se fusionan por slot de grupo). */
  part: Record<string, string>;
  rank: number;
  /** Legible en pantalla grande (spec §3). */
  safe: boolean;
  neg?: boolean;
  /** Pareja de preguntas "Guess who" (solo cláusulas simples). */
  simple: boolean;
  /** Palabras inglesas para el glosario. */
  words: string[];
  test: (t: Traits) => boolean;
  /** Pregunta sí/no: kind + texto sin sujeto. */
  q: { kind: 'has' | 'is' | 'wearing'; text: string };
  /** Qué rasgo tiene en realidad la persona (para "No — she has straight hair"). */
  actual: (t: Traits, p: Pron) => string;
}

export interface Pron { subj: 'she' | 'he'; poss: 'her' | 'his'; Subj: 'She' | 'He' }
export const pronOf = (t: Traits): Pron =>
  t.gender === 'female' ? { subj: 'she', poss: 'her', Subj: 'She' } : { subj: 'he', poss: 'his', Subj: 'He' };

const cr = (...ws: Cefr[]): number => Math.max(...ws.map((x) => RANK[x]));
const an = (w: string): string => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;

// ───────────────────────── tabla de cláusulas ─────────────────────────

const ALL: Clause[] = [];
function add(c: Omit<Clause, 'simple'> & { simple?: boolean }): void {
  ALL.push({ simple: true, ...c });
}

const V = VOCAB;
const hairWord = (t: Traits) => (t.hairStyle === 'bald' ? 'bald' : `${t.hairColor} ${V.hairStyle[t.hairStyle].word} hair`);

// altura
for (const h of ['short', 'tall', 'average'] as const) {
  const wd = V.height[h];
  add({
    id: `height:${h}`, slot: 'height', part: { height: h === 'average' ? 'of average height' : wd.word }, rank: cr(wd.cefr), safe: true, words: [wd.word],
    test: (t) => t.height === h, q: { kind: 'is', text: h === 'average' ? 'of average height' : wd.word },
    actual: (t, p) => `${p.subj}'s ${t.height === 'average' ? 'of average height' : V.height[t.height].word}`,
  });
}
// edad
const ageActual = (t: Traits, p: Pron) =>
  t.age === 'child' ? `${p.subj}'s a child` : t.age === 'teen' ? `${p.subj}'s a teenager` : t.age === 'adult' ? `${p.subj}'s young` : t.age === 'middle' ? `${p.subj}'s middle-aged` : `${p.subj}'s old`;
add({ id: 'age:child', slot: 'age', part: { age: 'child' }, rank: 0, safe: true, words: ['child'], test: (t) => t.age === 'child', q: { kind: 'is', text: 'a child' }, actual: ageActual });
add({ id: 'age:teen', slot: 'age', part: { age: 'teen' }, rank: 1, safe: false, words: ['teenage', 'girl', 'boy'], test: (t) => t.age === 'teen', q: { kind: 'is', text: 'a teenager' }, actual: ageActual });
add({ id: 'age:young', slot: 'age', part: { age: 'young' }, rank: 0, safe: false, words: ['young'], test: (t) => t.age === 'adult' || t.age === 'teen', q: { kind: 'is', text: 'young' }, actual: ageActual });
add({ id: 'age:twenties', slot: 'age', part: { age: 'twenties' }, rank: 2, safe: false, words: ['in his/her twenties'], test: (t) => t.age === 'adult', q: { kind: 'is', text: 'in the twenties' }, actual: ageActual, simple: false });
add({ id: 'age:middle', slot: 'age', part: { age: 'middle' }, rank: 4, safe: false, words: ['middle-aged'], test: (t) => t.age === 'middle', q: { kind: 'is', text: 'middle-aged' }, actual: ageActual });
add({ id: 'age:old', slot: 'age', part: { age: 'old' }, rank: 0, safe: false, words: ['old'], test: (t) => t.age === 'senior', q: { kind: 'is', text: 'old' }, actual: ageActual });
// complexión
const buildAdj = (t: Traits, p: Pron) =>
  `${p.subj}'s ${t.build === 'medium' ? 'of medium build' : V.build[t.build].word}`;
const B = (id: string, word: string, ws: string[], rank: number, test: (t: Traits) => boolean, simple = true) =>
  add({ id: `build:${id}`, slot: 'build', part: { build: word }, rank, safe: true, words: ws, test, q: { kind: 'is', text: word }, actual: buildAdj, simple });
B('slim', 'slim', ['slim'], cr('B1'), (t) => t.build === 'slim');
B('medium', 'of medium build', ['medium build'], cr('A2'), (t) => t.build === 'medium');
B('muscular', 'muscular', ['muscular'], cr('B2'), (t) => t.build === 'muscular');
B('wellbuilt', 'well-built', ['well-built'], cr('B1'), (t) => t.build === 'muscular', false);
B('broad', 'broad-shouldered', ['broad-shouldered'], cr('B2'), (t) => t.build === 'muscular' || t.build === 'stocky', false);
B('overweight', 'overweight', ['overweight'], cr('B1'), (t) => t.build === 'stocky', false);
B('stocky', 'stocky', ['stocky'], cr('C1'), (t) => t.build === 'stocky');
B('lanky', 'lanky', ['lanky'], cr('C1'), (t) => t.build === 'lanky');
B('slender', 'slender', ['slender'], cr('C1'), (t) => t.build === 'slim' || t.build === 'lanky', false);
// piel
for (const s of ['fair', 'light', 'olive', 'tan', 'brown', 'dark'] as const) {
  const wd = V.skin[s];
  add({
    id: `skin:${s}`, slot: 'skin', part: { skin: wd.word }, rank: cr(wd.cefr), safe: false, words: [`${wd.word} skin`],
    test: (t) => t.skin === s, q: { kind: 'has', text: `${wd.word} skin` }, actual: (t, p) => `${p.subj} has ${V.skin[t.skin].word} skin`,
  });
}
// pelo: estilo
const hairActual = (t: Traits, p: Pron) =>
  t.hairStyle === 'bald' ? `${p.subj}'s bald` : t.hairStyle === 'receding' ? `${p.subj} has a receding hairline` : `${p.subj} has ${hairWord(t)}`;
const HS = (style: Traits['hairStyle'], word: string, ws: string[], rank: number, test: (t: Traits) => boolean, safe: boolean, simple = true) =>
  add({ id: `hairStyle:${style}`, slot: 'hairStyle', part: { hairStyle: style }, rank, safe, words: ws, test, q: { kind: style === 'bald' ? 'is' : 'has', text: style === 'bald' ? 'bald' : word }, actual: hairActual, simple });
HS('bald', 'bald', ['bald'], cr('B1'), (t) => t.hairStyle === 'bald', true);
HS('short', 'short hair', ['short', 'hair'], cr('A1'), (t) => ['short', 'spiky', 'receding'].includes(t.hairStyle), true);
HS('long', 'long hair', ['long', 'hair'], cr('A1'), (t) => t.hairStyle === 'long' || t.hairStyle === 'wavy', true);
HS('curly', 'curly hair', ['curly', 'hair'], cr('A2'), (t) => t.hairStyle === 'curly', false);
HS('straight', 'straight hair', ['straight', 'hair'], cr('A2'), (t) => t.hairStyle === 'straight' || t.hairStyle === 'long', false);
HS('wavy', 'wavy hair', ['wavy', 'hair'], cr('B2'), (t) => t.hairStyle === 'wavy', false);
HS('ponytail', 'a ponytail', ['ponytail', 'hair'], cr('B1'), (t) => t.hairStyle === 'ponytail', false);
HS('bun', 'a bun', ['bun', 'hair'], cr('B2'), (t) => t.hairStyle === 'bun', false);
HS('spiky', 'spiky hair', ['spiky', 'hair'], cr('B2'), (t) => t.hairStyle === 'spiky', false);
HS('receding', 'a receding hairline', ['receding hairline'], cr('C1'), (t) => t.hairStyle === 'receding', false);
for (const c of ['black', 'brown', 'blond', 'red', 'grey', 'white'] as const) {
  const wd = V.hairColor[c];
  add({
    id: `hairColor:${c}`, slot: 'hairColor', part: { hairColor: wd.word }, rank: cr(wd.cefr), safe: true, words: [wd.word, 'hair'],
    test: (t) => t.hairColor === c, q: { kind: 'has', text: `${wd.word} hair` }, actual: (t, p) => (t.hairStyle === 'bald' ? `${p.subj}'s bald` : `${p.subj} has ${t.hairColor} hair`),
  });
}
// vello facial
const facialActual = (t: Traits, p: Pron) =>
  t.facialHair === 'none' ? `${p.subj} hasn't got a beard or a moustache` : `${p.subj} has ${t.facialHair === 'stubble' ? 'stubble' : an(V.facialHair[t.facialHair].word)}`;
for (const f of ['beard', 'moustache', 'stubble'] as const) {
  const wd = V.facialHair[f];
  add({
    id: `facial:${f}`, slot: 'facial', part: { facial: f === 'stubble' ? 'stubble' : an(wd.word) }, rank: cr(wd.cefr), safe: false, words: [wd.word],
    test: (t) => t.facialHair === f, q: { kind: 'has', text: f === 'stubble' ? 'stubble' : an(wd.word) }, actual: facialActual,
  });
}
// gafas
const glassesActual = (t: Traits, p: Pron) =>
  t.glasses === 'none' ? `${p.subj} isn't wearing glasses` : `${p.subj}'s wearing ${t.glasses === 'sun' ? 'sunglasses' : `${t.glasses} glasses`}`;
add({ id: 'glasses:any', slot: 'glasses', part: { glasses: 'glasses' }, rank: cr('A2'), safe: false, words: ['glasses'], test: (t) => t.glasses !== 'none', q: { kind: 'wearing', text: 'glasses' }, actual: glassesActual });
for (const g of ['round', 'square', 'sun'] as const) {
  const wd = V.glasses[g];
  add({ id: `glasses:${g}`, slot: 'glasses', part: { glasses: wd.word }, rank: cr(wd.cefr), safe: false, words: [wd.word], test: (t) => t.glasses === g, q: { kind: 'wearing', text: wd.word }, actual: glassesActual, simple: g === 'sun' });
}
// sombrero
const hatName = (h: string) => (h === 'cap' ? 'cap' : h === 'beanie' ? 'woolly hat' : h === 'sunhat' ? 'sun hat' : 'hat');
const hatActual = (t: Traits, p: Pron) => (t.hat === 'none' ? `${p.subj} isn't wearing a hat` : `${p.subj}'s wearing ${an(`${t.hatColor} ${hatName(t.hat)}`)}`);
add({ id: 'hat:any', slot: 'hat', part: { hat: 'hat' }, rank: 0, safe: true, words: ['hat'], test: (t) => t.hat !== 'none', q: { kind: 'wearing', text: 'a hat' }, actual: hatActual });
for (const h of ['cap', 'beanie', 'sunhat'] as const) {
  const wd = V.hat[h];
  add({ id: `hat:${h}`, slot: 'hat', part: { hat: wd.word }, rank: cr(wd.cefr), safe: true, words: [wd.word], test: (t) => t.hat === h, q: { kind: 'wearing', text: an(wd.word) }, actual: hatActual, simple: h === 'cap' });
}
for (const c of Object.keys(V.hatColor) as (keyof typeof V.hatColor)[]) {
  add({ id: `hatColor:${c}`, slot: 'hatColor', part: { hatColor: c }, rank: 0, safe: true, words: [c, 'hat'], test: (t) => t.hat !== 'none' && t.hatColor === c, q: { kind: 'wearing', text: `${an(`${c} hat`)}` }, actual: hatActual, simple: false });
}
// parte de arriba
const topName = (k: string) => V.top[k as keyof typeof V.top].word;
const topActual = (t: Traits, p: Pron) =>
  `${p.subj}'s wearing ${an([t.topColor, t.topPattern === 'plain' ? '' : V.topPattern[t.topPattern].word, topName(t.top)].filter(Boolean).join(' '))}`;
for (const k of ['tshirt', 'shirt', 'hoodie', 'jacket', 'dress', 'sweater'] as const) {
  const wd = V.top[k];
  add({ id: `topType:${k}`, slot: 'topType', part: { topType: wd.word }, rank: cr(wd.cefr), safe: false, words: [wd.word], test: (t) => t.top === k, q: { kind: 'wearing', text: an(wd.word) }, actual: topActual, simple: k !== 'hoodie' && k !== 'jacket' && k !== 'sweater' });
}
for (const c of Object.keys(V.topColor) as (keyof typeof V.topColor)[]) {
  add({ id: `topColor:${c}`, slot: 'topColor', part: { topColor: c }, rank: 0, safe: true, words: [c], test: (t) => t.topColor === c, q: { kind: 'wearing', text: an(`${c} top`) }, actual: topActual });
}
for (const pt of ['stripes', 'dots', 'checks', 'flowers'] as const) {
  const wd = V.topPattern[pt];
  add({ id: `topPattern:${pt}`, slot: 'topPattern', part: { topPattern: wd.word }, rank: cr(wd.cefr), safe: wd.safe, words: [wd.word], test: (t) => t.topPattern === pt, q: { kind: 'wearing', text: an(`${wd.word} top`) }, actual: topActual });
}
// parte de abajo
const BOT_ES: Record<string, string> = { blue: 'blue', black: 'black', grey: 'grey', brown: 'brown', khaki: 'khaki', navy: 'navy blue' };
const botNoun = (b: string) => (b === 'jeans' ? 'jeans' : b === 'trousers' ? 'trousers' : b === 'shorts' ? 'shorts' : 'skirt');
const botActual = (t: Traits, p: Pron) =>
  t.bottoms === 'none' ? `${p.subj}'s wearing a dress` : `${p.subj}'s wearing ${t.bottoms === 'skirt' ? 'a ' : ''}${BOT_ES[t.bottomsColor ?? 'blue']} ${botNoun(t.bottoms)}`;
for (const b of ['jeans', 'trousers', 'shorts', 'skirt'] as const) {
  add({
    id: `bottoms:${b}`, slot: 'bottoms', part: { bottoms: botNoun(b) }, rank: 0, safe: b === 'shorts' || b === 'skirt', words: [botNoun(b)],
    test: (t) => (b === 'trousers' ? t.bottoms === 'trousers' || t.bottoms === 'jeans' : t.bottoms === b), q: { kind: 'wearing', text: b === 'skirt' ? 'a skirt' : botNoun(b) }, actual: botActual,
  });
  for (const c of ['blue', 'black', 'grey', 'brown', 'khaki', 'navy'] as const) {
    add({
      id: `bottoms:${b}:${c}`, slot: 'bottoms', part: { bottoms: botNoun(b), bottomsColor: BOT_ES[c] as string }, rank: cr(V.bottomsColor[c].cefr), safe: false,
      words: [BOT_ES[c] as string, botNoun(b)], simple: false,
      test: (t) => (b === 'trousers' ? t.bottoms === 'trousers' || t.bottoms === 'jeans' : t.bottoms === b) && t.bottomsColor === c,
      q: { kind: 'wearing', text: `${BOT_ES[c]} ${botNoun(b)}` }, actual: botActual,
    });
  }
}
// accesorios
for (const a of ['scarf', 'backpack', 'umbrella'] as const) {
  const wd = V.accessories[a];
  const acc = (t: Traits, p: Pron) => (t.accessories.includes(a) ? `${p.subj}'s got ${an(`${t.accessoryColor} ${a}`)}` : `${p.subj} hasn't got ${an(a)}`);
  add({ id: `acc:${a}`, slot: a, part: { [a]: a }, rank: cr(wd.cefr), safe: wd.safe, words: [a], test: (t) => t.accessories.includes(a), q: { kind: 'has', text: an(a) }, actual: acc });
  for (const c of Object.keys(V.accessoryColor) as (keyof typeof V.accessoryColor)[]) {
    add({ id: `acc:${a}:${c}`, slot: `${a}Color`, part: { [`${a}Color`]: c }, rank: 1, safe: true, words: [c, a], simple: false, test: (t) => t.accessories.includes(a) && t.accessoryColor === c, q: { kind: 'has', text: an(`${c} ${a}`) }, actual: acc });
  }
}
add({ id: 'acc:scarf:striped', slot: 'scarfPattern', part: { scarfPattern: 'striped' }, rank: 2, safe: true, words: ['striped', 'scarf'], simple: false, test: (t) => t.accessories.includes('scarf') && t.accessoryPattern === 'stripes', q: { kind: 'has', text: 'a striped scarf' }, actual: (t, p) => (t.accessories.includes('scarf') ? `${p.subj}'s got a scarf, but it isn't striped` : `${p.subj} hasn't got a scarf`) });
// rasgos finos
const flag = (k: 'freckles' | 'scar' | 'tattoo' | 'earrings' | 'watch', phrase: string, text: string) => {
  const wd = V[k].true;
  add({
    id: `flag:${k}`, slot: k, part: { [k]: phrase }, rank: cr(wd.cefr), safe: false, words: [wd.word], test: (t) => t[k], q: { kind: 'has', text },
    actual: (t, p) => (t[k] ? `${p.subj} has ${text}` : `${p.subj} hasn't got ${text === 'freckles' ? 'freckles' : text}`),
  });
};
flag('freckles', 'freckles', 'freckles');
flag('scar', 'a scar on {poss} face', 'a scar');
flag('tattoo', 'a tattoo on {poss} arm', 'a tattoo');
flag('earrings', 'earrings', 'earrings');
flag('watch', 'a watch', 'a watch');
// negativas
const neg = (id: string, slot: string, phrase: string, word: string, rank: number, test: (t: Traits) => boolean, text: string): void =>
  add({
    id, slot, neg: true, part: { [slot]: phrase }, rank, safe: slot === 'neg:hat', words: [word], simple: false, test,
    q: { kind: 'has', text },
    actual: (t, p) =>
      slot === 'neg:hat' ? `${p.subj}'s wearing ${an(`${t.hatColor} ${hatName(t.hat)}`)}`
      : slot === 'neg:glasses' ? `${p.subj}'s wearing glasses`
      : `${p.subj} has a beard`,
  });
neg('neg:hat', 'neg:hat', "isn't wearing a hat", 'hat', cr('A2'), (t) => t.hat === 'none', 'a hat');
neg('neg:glasses', 'neg:glasses', "isn't wearing glasses", 'glasses', cr('A2'), (t) => t.glasses === 'none', 'glasses');
neg('neg:beard', 'neg:beard', "hasn't got a beard", 'beard', cr('B1'), (t) => t.facialHair !== 'beard', 'a beard');

export const ALL_CLAUSES: readonly Clause[] = ALL;
// ───────────────────────── composición de la frase ─────────────────────────

const list = (xs: string[]): string => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function describeClauses(cs: Clause[], t: Traits): string {
  const p = pronOf(t);
  const P: Record<string, string> = {};
  for (const c of cs) Object.assign(P, c.part);
  const poss = (s: string) => s.replace('{poss}', p.poss);
  const adjs: string[] = [];
  let noun = '';
  if (P.age === 'child') noun = 'child';
  else if (P.age === 'teen') noun = t.gender === 'female' ? 'teenage girl' : 'teenage boy';
  if (P.height) adjs.push(P.height);
  if (P.build) adjs.push(P.build);
  if (P.hairStyle === 'bald') adjs.push('bald');
  if (P.age === 'young' || P.age === 'middle' || P.age === 'old') adjs.push(P.age === 'middle' ? 'middle-aged' : P.age);
  if (P.age === 'twenties') adjs.push(`in ${p.poss} twenties`);
  const withs: string[] = [];
  const hairTail = P.hairStyle === 'ponytail' ? ' in a ponytail' : P.hairStyle === 'bun' ? ' in a bun' : '';
  if (P.hairStyle && P.hairStyle !== 'bald') {
    if (P.hairStyle === 'receding') {
      if (P.hairColor) withs.push(`${P.hairColor} hair`);
      withs.push('a receding hairline');
    } else if (P.hairStyle === 'ponytail' || P.hairStyle === 'bun') {
      withs.push(`${P.hairColor ? P.hairColor + ' ' : ''}hair${hairTail}`);
    } else withs.push(`${P.hairColor ? P.hairColor + ' ' : ''}${P.hairStyle} hair`);
  } else if (P.hairColor) withs.push(`${P.hairColor} hair`);
  if (P.facial) withs.push(P.facial);
  if (P.glasses) withs.push(P.glasses);
  if (P.freckles) withs.push(P.freckles);
  if (P.scar) withs.push(poss(P.scar));
  if (P.skin) withs.push(`${P.skin} skin`);
  if (P.tattoo) withs.push(poss(P.tattoo));
  if (P.earrings) withs.push(P.earrings);
  if (P.watch) withs.push(P.watch);
  if (P.scarf || P.scarfColor || P.scarfPattern) withs.push(an([P.scarfColor, P.scarfPattern, 'scarf'].filter(Boolean).join(' ')));
  if (P.backpack || P.backpackColor) withs.push(an([P.backpackColor, 'backpack'].filter(Boolean).join(' ')));

  const out: string[] = [];
  let first = '';
  if (noun) {
    const mods = adjs.filter((a) => !a.startsWith('in ') && !a.startsWith('of '));
    const ofs = adjs.filter((a) => a.startsWith('of '));
    first = `${p.Subj}'s ${an(`${mods.length ? mods.join(', ') + ' ' : ''}${noun}`)}`;
    if (ofs.length) first += ` ${list(ofs.map((o, i) => (i ? o.replace(/^of /, '') : o)))}`;
    const inn = adjs.find((a) => a.startsWith('in '));
    if (inn) first += ' ' + inn;
  } else if (adjs.length) first = `${p.Subj}'s ${list(adjs)}`;
  if (first && withs.length) out.push(`${first}, with ${list(withs)}.`);
  else if (first) out.push(`${first}.`);
  else if (withs.length) out.push(`${p.Subj} has ${list(withs)}.`);

  const wear: string[] = [];
  if (P.topType || P.topColor || P.topPattern) {
    const topN = P.topType ?? 'top';
    const w = [P.topColor, P.topPattern, topN].filter(Boolean).join(' ');
    wear.push(an(w));
  }
  if (P.bottoms) {
    const noun2 = P.bottoms;
    const plural = noun2 !== 'skirt';
    const w = [P.bottomsColor, noun2].filter(Boolean).join(' ');
    wear.push(plural ? w : an(w));
  }
  if (P.hat || P.hatColor) wear.push(an([P.hatColor, P.hat ?? 'hat'].filter(Boolean).join(' ')));
  if (wear.length) out.push(`${p.Subj}'s wearing ${list(wear)}.`);
  if (P.umbrella || P.umbrellaColor) out.push(`${p.Subj}'s carrying ${an([P.umbrellaColor, 'umbrella'].filter(Boolean).join(' '))}.`);
  for (const k of ['neg:hat', 'neg:glasses', 'neg:beard']) if (P[k]) out.push(`${p.Subj} ${P[k]}.`);
  return out.join(' ');
}

export const matches = (cs: Clause[], t: Traits): boolean => cs.every((c) => c.test(t));
export const genderOk = (target: Traits, t: Traits): boolean => target.gender === t.gender;
const matchAll = (cs: Clause[], target: Traits, t: Traits): boolean => genderOk(target, t) && matches(cs, t);

// ───────────────────────── generación y solver ─────────────────────────

export type Difficulty = 'easy' | 'medium' | 'hard';
export const CROWD_SIZE: Record<Difficulty, number> = { easy: 30, medium: 60, hard: 100 };
export const defaultDifficulty = (l: Level): Difficulty => (RANK[l] <= 1 ? 'easy' : RANK[l] === 2 ? 'medium' : 'hard');

export interface Puzzle {
  seed: number;
  level: Level;
  difficulty: Difficulty;
  /** El primero es el objetivo. */
  crowd: Traits[];
  target: Traits;
  clauses: Clause[];
  text: string;
}

const shuffle = <T,>(rng: Rng, a: T[]): T[] => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j] as T, r[i] as T];
  }
  return r;
};

const COUNT: Record<Level, [number, number]> = { A1: [3, 3], A2: [3, 4], B1: [4, 5], B2: [4, 6], C1: [5, 6] };

function pickClauses(rng: Rng, target: Traits, level: Level, diff: Difficulty): Clause[] {
  const lr = RANK[level];
  const pool = ALL.filter((c) => c.rank <= lr && c.test(target) && (!c.neg || (lr >= 2 && (c.id !== 'neg:beard' || target.gender === 'male'))));
  const pos = pool.filter((c) => !c.neg);
  // prioridad: las del propio nivel (para practicar) y, en easy, las legibles de lejos
  const score = (c: Clause) => (diff === 'easy' && c.safe ? 2 : 0) + (c.rank >= lr - 1 ? 1 : 0) + rng() * 1.6 + (c.simple ? 0.3 : 0);
  const sorted = pos.map((c) => [c, score(c)] as const).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  const [lo, hi] = COUNT[level];
  const n = lo + Math.floor(rng() * (hi - lo + 1));
  const chosen: Clause[] = [];
  const slots = new Set<string>();
  for (const c of sorted) {
    if (chosen.length >= n) break;
    if (slots.has(c.slot)) continue;
    if (c.id.startsWith('age:twenties') && slots.has('age')) continue;
    chosen.push(c);
    slots.add(c.slot);
  }
  if (lr >= 3) {
    const negs = shuffle(rng, pool.filter((c) => c.neg && !slots.has(c.slot)));
    if (negs[0]) chosen.push(negs[0]);
  }
  return chosen;
}

function bestExtra(target: Traits, others: Traits[], cur: Clause[], level: Level, diff: Difficulty, rng: Rng): Clause | null {
  const slots = new Set(cur.map((c) => c.slot));
  const lr = RANK[level];
  let best: Clause | null = null;
  let bestScore = 0;
  for (const c of ALL) {
    if (c.rank > lr || slots.has(c.slot) || !c.test(target)) continue;
    if (c.neg && (lr < 2 || (c.id === 'neg:beard' && target.gender !== 'male'))) continue;
    let kill = 0;
    for (const o of others) if (!c.test(o)) kill++;
    if (!kill) continue;
    const s = kill + (diff === 'easy' && c.safe ? 0.5 : 0) + rng() * 0.2;
    if (s > bestScore) { bestScore = s; best = c; }
  }
  return best;
}

/** Opciones del deslizador de dificultad (difficulty.ts). Sin ellas el puzzle es idéntico al de siempre. */
export interface PuzzleOpts {
  /** Tamaño de la multitud (por defecto, CROWD_SIZE[difficulty]). */
  size?: number;
  /** Parte de la multitud que se parece al objetivo: cumple toda la descripción menos UNA cláusula. */
  near?: number;
}

/** Rasgos que se pueden re-sortear para crear un "casi gemelo" (mismo género). */
const LOOK_FIELDS: (keyof Traits)[] = [
  'age', 'height', 'build', 'skin', 'hairStyle', 'hairColor', 'facialHair', 'beardColor', 'glasses', 'hat', 'hatColor',
  'top', 'topColor', 'topPattern', 'bottoms', 'bottomsColor', 'shoes', 'accessories', 'accessoryColor',
];

/** Persona que cumple todas las cláusulas menos una (o null si no sale en pocos intentos). */
function lookalike(rng: Rng, target: Traits, clauses: Clause[]): Traits | null {
  for (let att = 0; att < 90; att++) {
    const r = randomTraits(rng, { gender: target.gender });
    const cand: Traits = { ...target, accessories: [...target.accessories] };
    const k = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < k; i++) {
      const f = LOOK_FIELDS[Math.floor(rng() * LOOK_FIELDS.length)] as keyof Traits;
      (cand as unknown as Record<string, unknown>)[f] = (r as unknown as Record<string, unknown>)[f];
    }
    const t = normalizeTraits(cand);
    if (t.gender !== target.gender) continue;
    if (clauses.filter((c) => !c.test(t)).length === 1) return t;
  }
  return null;
}

/** Genera un puzzle: multitud + descripción que identifica a UN solo personaje. */
export function makePuzzle(seed: number, level: Level, difficulty: Difficulty = defaultDifficulty(level), opts: PuzzleOpts = {}): Puzzle {
  const rng = mulberry32(seed);
  const N = Math.max(8, Math.min(140, Math.round(opts.size ?? CROWD_SIZE[difficulty])));
  const target = randomTraits(rng);
  const others: Traits[] = Array.from({ length: N - 1 }, () => randomTraits(rng));
  let clauses = pickClauses(rng, target, level, difficulty);
  const maxClauses = COUNT[level][1] + 2;
  let twins = others.filter((o) => matchAll(clauses, target, o));
  while (twins.length && clauses.length < maxClauses) {
    const extra = bestExtra(target, twins, clauses, level, difficulty, rng);
    if (!extra) break;
    clauses = [...clauses, extra];
    twins = others.filter((o) => matchAll(clauses, target, o));
  }
  // restantes: se vuelven a sortear hasta que dejen de coincidir
  for (let i = 0; i < others.length; i++) {
    if (!matchAll(clauses, target, others[i] as Traits)) continue;
    let tries = 0;
    let repl = randomTraits(rng);
    while (matchAll(clauses, target, repl) && tries++ < 400) repl = randomTraits(rng);
    if (matchAll(clauses, target, repl)) {
      const c = clauses.find((x) => !x.neg) as Clause;
      repl = normalizeTraits({ ...repl, gender: target.gender === 'male' ? 'female' : 'male' });
      if (matchAll(clauses, target, repl) && c) repl = { ...repl, gender: target.gender === 'male' ? 'female' : 'male' };
    }
    others[i] = repl;
  }
  // deslizador: parte de la multitud se vuelve "casi gemela" (falla exactamente una cláusula); rng aparte → sin
  // opciones, la multitud es la misma de siempre
  if (opts.near && opts.near > 0) {
    const r2 = mulberry32((seed ^ 0x51ab1e5) >>> 0);
    const want = Math.round(others.length * Math.min(0.9, opts.near));
    const have = others.filter((o) => genderOk(target, o) && clauses.filter((c) => !c.test(o)).length === 1).length;
    let need = want - have;
    for (let i = 0; i < others.length && need > 0; i++) {
      const o = others[i] as Traits;
      if (genderOk(target, o) && clauses.filter((c) => !c.test(o)).length <= 1) continue;
      const la = lookalike(r2, target, clauses);
      if (!la) break;
      others[i] = la;
      need--;
    }
  }
  const order: Clause[] = clauses.slice().sort((a, b) => ALL.indexOf(a) - ALL.indexOf(b));
  return { seed, level, difficulty, crowd: [target, ...others], target, clauses: order, text: describeClauses(order, target) };
}

/** Cuenta cuántos de la multitud cumplen la descripción (debe ser 1). */
export function countMatches(p: Puzzle): number {
  return p.crowd.filter((t) => matchAll(p.clauses, p.target, t)).length;
}

/** Primera cláusula de la descripción que incumple `t`: "No — she has straight hair". */
export function mismatch(p: { clauses: Clause[]; target: Traits }, t: Traits): string {
  const pr = pronOf(t);
  if (t.gender !== p.target.gender) return `No — that's ${t.gender === 'male' ? 'a man' : 'a woman'}.`;
  const c = p.clauses.find((x) => !x.test(t));
  return c ? `No — ${c.actual(t, pr)}.` : 'No.';
}

/** Palabras (en inglés) usadas por los rasgos de la ronda, sin repetir. */
export function wordsOf(cs: Clause[], t: Traits): string[] {
  const set = new Set<string>(['wearing']);
  set.add(t.gender === 'female' ? 'woman' : 'man');
  for (const c of cs) for (const w of c.words) set.add(w);
  return [...set];
}

export const ES: Record<string, string> = {
  woman: 'mujer', man: 'hombre', girl: 'chica', boy: 'chico', child: 'niño/a', teenage: 'adolescente', young: 'joven',
  'middle-aged': 'de mediana edad', old: 'mayor', 'in his/her twenties': 'de unos veinte años', tall: 'alto/a', short: 'bajo/a · corto',
  'average height': 'estatura media', slim: 'delgado/a', 'medium build': 'complexión media', muscular: 'musculoso/a', 'well-built': 'corpulento/a',
  'broad-shouldered': 'de hombros anchos', overweight: 'con sobrepeso', stocky: 'robusto/a', lanky: 'larguirucho/a', slender: 'esbelto/a',
  'fair skin': 'piel muy clara', 'light skin': 'piel clara', 'olive skin': 'piel aceitunada', 'tanned skin': 'piel bronceada', 'brown skin': 'piel morena', 'dark skin': 'piel oscura',
  hair: 'pelo', bald: 'calvo/a', long: 'largo', curly: 'rizado', wavy: 'ondulado', straight: 'liso', spiky: 'de punta', ponytail: 'coleta', bun: 'moño',
  'receding hairline': 'entradas (en el pelo)', red: 'rojo', orange: 'naranja', yellow: 'amarillo', green: 'verde', blue: 'azul', purple: 'morado',
  pink: 'rosa', white: 'blanco', black: 'negro', brown: 'marrón / castaño', blond: 'rubio', grey: 'gris', khaki: 'caqui', 'navy blue': 'azul marino',
  beard: 'barba', moustache: 'bigote', stubble: 'barba incipiente', glasses: 'gafas', 'round glasses': 'gafas redondas', 'square glasses': 'gafas cuadradas',
  sunglasses: 'gafas de sol', hat: 'sombrero / gorro', cap: 'gorra', 'woolly hat': 'gorro de lana', 'sun hat': 'sombrero de sol', 'T-shirt': 'camiseta',
  shirt: 'camisa', hoodie: 'sudadera con capucha', jacket: 'chaqueta', dress: 'vestido', jumper: 'jersey', striped: 'de rayas', spotted: 'de lunares',
  checked: 'de cuadros', flowery: 'de flores', jeans: 'vaqueros', trousers: 'pantalones', shorts: 'pantalones cortos', skirt: 'falda',
  scarf: 'bufanda', backpack: 'mochila', umbrella: 'paraguas', freckles: 'pecas', scar: 'cicatriz', tattoo: 'tatuaje', earrings: 'pendientes',
  watch: 'reloj', wearing: 'llevar puesto',
};
