#!/usr/bin/env node
/**
 * Find Them! preset "A1 · Clases 37–38 (Unit 9)": 500 rondas por modo con exactamente 1 solución, lista cerrada de
 * cláusulas, preposiciones, cobertura de términos, plantillas por partida, anclas/posturas, feedback ES y regresión
 * de semilla fija en A1–C1. npm run test:findthem-unit9
 */
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const F = (f) => path.join(ROOT, 'src/features/findthem', f);
const u9 = await jiti.import(F('unit9.ts'));
const anc = await jiti.import(F('anchors.ts'));
const lay = await jiti.import(F('layout.ts'));
const desc = await jiti.import(F('describe.ts'));
const team = await jiti.import(F('team.ts'));
const render = await jiti.import(F('render.ts'));

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; if (fail < 30) console.log('  FAIL', m); } };
const SCENES = ['park', 'station', 'festival', 'beach'];
const N = 500;
const FORBIDDEN = /\b(beside|opposite|against|behind|by the|in the middle of|stocky|lanky|medium build|average height|moustache?d?s? ?hair)\b/i;
const checkPreps = (text, m) => {
  ok(!FORBIDDEN.test(text), `${m}: forbidden word in "${text}"`);
  for (const mt of text.matchAll(/\b(at|on|under|near|next to|in front of)\b(?: the)?(?: ([a-z ]+?))?[.,]/g)) {
    const prep = mt[1];
    if (prep === 'at') ok(/waiting at the bus stop/.test(text), `${m}: "at" outside bus stop: ${text}`);
  }
  ok(!/\b(under|near)\b/.test(text), `${m}: under/near not expected in generated text: ${text}`);
};

// ───────── 1) 500 rondas por modo ─────────
const stats = { near: 0, decoys: 0, byTpl: {}, eyesRole: 0, forbiddenIds: 0, wb: 0 };
const roles = new Set();
for (const mode of ['who', 'describe', 'challenge']) {
  for (let i = 0; i < N; i++) {
    const scene = SCENES[i % 4];
    const round = i % 10;
    const seed = i * 7919 + 13;
    const o = mode === 'challenge'
      ? { scene, template: ['T1', 'T2', 'T3', 'T4', 'T5'][i % 5], n: 3, size: 20 + (seed % 11) }
      : { scene, round };
    const p = u9.makePuzzle9(seed, o);
    const tag = `${mode} ${scene} r${round} seed ${seed}`;
    ok(u9.countMatches9(p) === 1, `${tag}: ${u9.countMatches9(p)} solutions -> ${p.text}`);
    ok(p.crowd[0] === p.target && p.clauses.every((c) => c.test(p.target)), `${tag}: target satisfies clauses`);
    ok(p.clauses.every((c) => u9.ALLOWED_UNIT9.has(c.id)), `${tag}: clause outside list`);
    ok(p.clauses.every((c) => c.role !== 'eyes'), `${tag}: eyes clause in ${mode}`);
    ok(p.text.length > 12 && !/undefined|\{|null|NaN/.test(p.text), `${tag}: text "${p.text}"`);
    checkPreps(p.text, tag);
    ok(u9.checkSentence9(p.text).length === 0, `${tag}: own text flagged as error: ${p.text} ${JSON.stringify(u9.checkSentence9(p.text))}`);
    if (mode === 'challenge') ok(p.crowd.length >= 20 && p.crowd.length <= 30 && p.clauses.length === 3, `${tag}: challenge size ${p.crowd.length}/${p.clauses.length}`);
    else {
      ok(p.crowd.length === u9.crowdSizeFor(round), `${tag}: crowd ${p.crowd.length}`);
      ok(p.clauses.length === u9.clauseCount(round, p.template), `${tag}: ${p.clauses.length} clauses`);
    }
    const g = p.crowd.slice(1);
    const near = g.filter((d) => (d.gender === p.target.gender) && p.clauses.filter((c) => !c.poss(d)).length === 1).length;
    stats.near += near; stats.decoys += g.length;
    ok(near / g.length >= 0.5, `${tag}: only ${near}/${g.length} near-miss decoys`);
    stats.byTpl[p.template] = (stats.byTpl[p.template] ?? 0) + 1;
    for (const c of p.clauses) roles.add(c.role);
    for (const t of p.crowd) {
      ok(t.build !== 'stocky' && t.build !== 'lanky' && t.age !== 'teen', `${tag}: stocky/lanky/teen`);
      ok(t.build !== 'muscular' || (t.gender === 'male' && t.age !== 'child'), `${tag}: well-built only adult men`);
      ok(!(t.hairStyle === 'bald' && t.hat !== 'none'), `${tag}: bald with hat`);
      ok(['short', 'long', 'curly', 'straight', 'bald'].includes(t.hairStyle) && t.hairColor !== 'white', `${tag}: hair mapping ${t.hairStyle}/${t.hairColor}`);
      ok(t.age !== 'senior' || t.hairStyle === 'bald' || t.hairColor === 'grey', `${tag}: old hair`);
      ok(t.age !== 'middle' && t.age !== 'adult' || t.hairColor !== 'grey', `${tag}: grey hair on non-old`);
      ok(!t.freckles && !t.scar && !t.tattoo && !t.earrings && !t.watch && t.topPattern === 'plain', `${tag}: disabled traits`);
      ok(t.accessories.every((a) => a === 'backpack'), `${tag}: accessories`);
    }
    if (p.clauses.some((c) => c.role === 'hairLen' || c.role === 'hairShape' || c.role === 'bald')) ok(p.target.hat === 'none', `${tag}: hair clause with hat`);
    // mensaje EN + ES de toque erróneo
    for (const d of g.slice(0, 6)) {
      const m = u9.mismatch9(p, d);
      ok(/^Not this one/.test(m.en) && m.es.length > 6 && !/undefined/.test(m.en + m.es), `${tag}: mismatch ${JSON.stringify(m)}`);
    }
    // glosario ES completo
    for (const w of u9.wordsOf9(p)) ok(u9.glossEs(w), `${tag}: glossary missing "${w}"`);
  }
}
ok(stats.near / stats.decoys >= 0.55, `global near-miss ${(stats.near / stats.decoys).toFixed(2)}`);
console.log(`near-miss decoys: ${(100 * stats.near / stats.decoys).toFixed(1)} %`, JSON.stringify(stats.byTpl));

// guess: 500 repartos
const chips = u9.chips9();
for (let i = 0; i < N; i++) {
  const { cards, secret } = u9.dealGuess9(i * 104729 + 7);
  const sigs = new Set(cards.map((c) => chips.map((x) => (x.test(c) ? 1 : 0)).join('')));
  ok(cards.length >= 8 && cards.length <= 12, `guess ${i}: ${cards.length} cards`);
  ok(sigs.size === cards.length, `guess ${i}: duplicate signatures`);
  ok(u9.guessDepth(cards, chips) <= u9.GUESS_QUESTIONS, `guess ${i}: needs ${u9.guessDepth(cards, chips)} questions`);
  ok(secret >= 0 && secret < cards.length, `guess ${i}: secret`);
  ok(cards.every((c) => c.eyes && !c.posture), `guess ${i}: eyes/posture`);
}
ok(chips.every((c) => !c.id.startsWith('posture') && u9.questionText9(c, null).endsWith('?')), 'guess chips');
ok(u9.GOOD_LOOKING_REPLY.startsWith("I can't say"), 'good-looking reply');

// ───────── 2) plantillas por partida ─────────
const plan = u9.TEMPLATE_PLAN;
const cnt = (t) => plan.filter((x) => x === t).length;
ok(plan.length === 10 && plan[9] === 'TF' && cnt('T1') >= 2 && cnt('T3') >= 2 && cnt('T4') >= 2 && cnt('T2') >= 1 && cnt('T5') >= 1 && cnt('T6') >= 1, 'template plan');
for (const scene of SCENES) {
  const used = new Set(), posts = new Set(['standing']);
  for (let g = 0; g < 30; g++) {
    const seen = {};
    for (let r = 0; r < 10; r++) {
      const p = u9.makePuzzle9(g * 1000 + r * 7919 + 5, { scene, round: r });
      seen[p.template] = (seen[p.template] ?? 0) + 1;
      if (g < 3) for (const t of p.crowd) if (t.posture) { posts.add(t.posture); used.add(anc.anchorTypeOf(t.anchorId)); }
      if (r === 9) ok(p.template === 'TF' && p.parentIdx === 1 && !p.crowd[1].hairStyle.includes('bald') && p.crowd[1].hairColor === p.target.hairColor && p.crowd[1].hairStyle === p.target.hairStyle && /takes after|looks like/.test(p.text) && /^This is M(rs|r) /.test(p.text), `${scene}: TF ${p.text}`);
    }
    ok(seen.T1 >= 2 && seen.T3 >= 2 && seen.T4 >= 2 && seen.T2 >= 1 && seen.T5 >= 1 && seen.T6 >= 1 && seen.TF === 1, `${scene} game ${g}: templates ${JSON.stringify(seen)}`);
  }
  ok(used.size >= 3 && posts.size >= 3, `${scene}: ${used.size} object types, ${posts.size} postures`);
}

// ───────── 3) cobertura de términos de la unidad ─────────
{
  const all = new Set(u9.GLOSSARY9);
  for (const term of u9.UNIT9_TERMS) ok(all.has(term) && u9.ES9[term], `term "${term}" missing in glossary`);
  // "take after" y "the one wearing" también salen en rondas reales; ojos solo en guess
  let ta = 0, looks = 0, tow = 0, ing = 0;
  for (let i = 0; i < 200; i++) {
    const f = u9.makePuzzle9(i + 1, { scene: 'park', round: 9 });
    if (/takes after/.test(f.text)) ta++; if (/looks like/.test(f.text)) looks++;
    const w = u9.wordsOf9(f); ok(w.includes('take after'), 'TF words');
    const t3 = u9.makePuzzle9(i + 1, { scene: 'park', round: 1 }); if (/The one wearing/.test(t3.text)) tow++;
    const t4 = u9.makePuzzle9(i + 1, { scene: 'park', round: 2 }); if (/(sitting|standing|waiting)/.test(t4.text) && u9.wordsOf9(t4).includes('noun + -ing')) ing++;
  }
  ok(ta > 20 && looks > 20 && tow === 200 && ing === 200, `coverage take after ${ta}/${looks}, the one wearing ${tow}, -ing ${ing}`);
  ok(u9.wordsOf9(u9.makePuzzle9(5, { scene: 'park', round: 0 })).includes('look like'), 'look like in T1');
  ok(u9.warmupFor(0).items.length === 2 && u9.warmupFor(5).items[0].options.includes('takes after') && u9.warmupFor(3) === undefined, 'warmups');
  ok(Object.values(u9.warmupFor(0).items[0].bad).every((s) => s.length > 10) && /Who pregunta/.test(u9.warmupFor(0).items[0].bad.Who) && /take after = parecerse/.test(u9.warmupFor(5).items[0].bad['looks after']) && /no existe/.test(u9.warmupFor(5).items[0].bad['takes like']), 'warmup feedback');
}

// ───────── 4) errores típicos: errorId -> texto ES ─────────
{
  const samples = {
    looks_like_adj: 'She looks like tall.', what_is_look_like: 'What is she look like?', how_is_like: 'How is she like?', what_does_like: 'What does she like?',
    standing_there_is: 'The man is standing there is my uncle.', one_who_wearing: 'The one who wearing a hat.', one_with_red: 'The one with the red is my sister.',
    a_dark_long_hair: 'She has a dark long hair.', hair_adj_after: 'She has the hair long.', young_tall: 'She is a young tall woman.', blue_eye: 'She has blue eye.',
    a_glasses: 'He is wearing a glasses.', in_the_bench: 'The woman in the bench.',
  };
  for (const [id, s] of Object.entries(samples)) {
    ok(u9.ERRORS9[id] && u9.ERRORS9[id].length > 20, `error ${id} has ES text`);
    ok(u9.checkSentence9(s).some((e) => e.id === id), `error ${id} detected in "${s}" -> ${JSON.stringify(u9.checkSentence9(s))}`);
  }
  ok(Object.keys(u9.ERRORS9).every((k) => u9.ERRORS9[k].length > 0) && u9.ERRORS9.wrong_tap, 'ERRORS9 non-empty');
  for (const s of ['She is tall and slim with long black hair.', 'The one wearing a hat.', 'The man sitting on the bench.', 'He has a beard.', 'She has blue eyes.', 'He is wearing glasses.', 'What does she look like?']) ok(u9.checkSentence9(s).length === 0, `false positive: "${s}" ${JSON.stringify(u9.checkSentence9(s))}`);
}

// ───────── 5) rasgos graduables: nunca descartan a un solo escalón ─────────
{
  const base = u9.makePuzzle9(1, { scene: 'park', round: 3 }).target;
  const mk = (o) => ({ ...base, ...o });
  const c = (id) => u9.clause9(id);
  ok(c('height:tall').poss(mk({ height: 'average' })) && !c('height:tall').poss(mk({ height: 'short' })) && c('height:short').poss(mk({ height: 'average' })) && !c('height:short').poss(mk({ height: 'tall' })), 'height graded');
  ok(c('age:young').poss(mk({ age: 'middle' })) && !c('age:young').poss(mk({ age: 'senior' })) && c('age:old').poss(mk({ age: 'middle' })) && !c('age:old').poss(mk({ age: 'adult' })), 'age graded');
  ok(c('build:slim').poss(mk({ build: 'medium' })) && !c('build:slim').poss(mk({ build: 'muscular' })) && c('build:wellbuilt').poss(mk({ build: 'medium' })) && !c('build:wellbuilt').poss(mk({ build: 'slim' })), 'build graded');
  ok(!c('bottoms:trousers').poss(mk({ bottoms: 'jeans' })) && !c('bottoms:jeans').poss(mk({ bottoms: 'trousers' })), 'trousers != jeans');
  ok(c('hairColor:dark').poss(mk({ hairColor: 'brown', hairStyle: 'short' })) && c('hairColor:dark').poss(mk({ hairColor: 'black', hairStyle: 'short' })) && !c('hairColor:dark').poss(mk({ hairColor: 'blond', hairStyle: 'short' })) && c('hairColor:black').poss(mk({ hairColor: 'brown', hairStyle: 'short' })), 'dark/black/brown never contrasted');
  ok(c('hairStyle:long').poss(mk({ hat: 'cap', hairStyle: 'short' })) && c('hairStyle:curly').poss(mk({ hat: 'cap', hairStyle: 'straight' })), 'hat hides hairStyle');
  for (const id of u9.ALLOWED_UNIT9) ok(!/stocky|lanky|medium|average/.test(id), `bad id ${id}`);
}

// ───────── 6) anclas, layout y posturas ─────────
for (const scene of SCENES) {
  const as = anc.anchorsOf(scene);
  const total = Object.values(anc.SCENE_ANCHOR_COUNTS[scene]).reduce((a, b) => a + b, 0);
  ok(as.length === total && new Set(as.map((a) => a.id)).size === total, `${scene}: anchors ${as.length}/${total}`);
  for (const a of as) {
    ok(a.x > 0 && a.x < 1 && [0.57, 0.75].every(() => true) && a.y >= lay.BAND_Y[a.band][0] && a.y <= lay.BAND_Y[a.band][1], `${scene} ${a.id}: position`);
    ok(a.slots.length >= 1 && a.slots.every((s) => (s.facing === 1 || s.facing === -1) && Number.isFinite(s.dx)) && a.postures.length >= 1 && a.en && a.es, `${scene} ${a.id}: slots`);
  }
  for (const a of as) for (const b of as) if (a !== b && a.band === b.band) ok(Math.abs(a.x - b.x) * 2200 > (a.width + b.width) * lay.BAND_SCALE[a.band] * 0.45, `${scene}: ${a.id}/${b.id} too close`);
  let anchored = 0, people = 0;
  for (let i = 0; i < 120; i++) {
    const r = i % 10, seed = i * 31 + 3;
    const p = u9.makePuzzle9(seed, { scene, round: r });
    const w = lay.layoutCrowd(p.crowd, seed, { scene });
    const w2 = lay.layoutCrowd(p.crowd, seed, { scene });
    ok(JSON.stringify(w.items.map((x) => [x.id, x.x, x.y])) === JSON.stringify(w2.items.map((x) => [x.id, x.x, x.y])), `${scene}: layout deterministic`);
    ok(w.items.length === p.crowd.length && w.items.find((x) => x.id === 0).isTarget, `${scene}: layout`);
    const anchoredHere = w.items.filter((x) => x.anchorId);
    anchored += anchoredHere.length; people += w.items.length;
    ok(anchoredHere.length / w.items.length <= 0.4, `${scene} ${seed}: ${anchoredHere.length}/${w.items.length} anchored`);
    // máx. 1 persona objetivo por ancla; capacidad respetada
    const per = {};
    for (const x of anchoredHere) per[x.anchorId] = (per[x.anchorId] ?? 0) + 1;
    const tgt = w.items.find((x) => x.id === 0);
    for (const [id, n] of Object.entries(per)) ok(n <= anc.anchorById(scene, id).slots.length, `${scene}: capacity ${id}`);
    for (const x of anchoredHere) {
      const a = anc.anchorById(scene, x.anchorId);
      ok(a && a.postures.includes(x.posture) && Math.abs(x.x + x.w / 2 - a.x * w.w) <= (a.width * 0.6 + 120) * lay.BAND_SCALE[a.band] + 20 && Math.abs(x.y + x.h - a.y * w.h) < 1, `${scene} ${seed}: ${x.id} placed at anchor`);
    }
    // sin solapar entre personas ancladas
    for (let a = 0; a < anchoredHere.length; a++) for (let b = a + 1; b < anchoredHere.length; b++) {
      const A = anchoredHere[a], B = anchoredHere[b];
      const ix = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), iy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      ok(!(ix > 0 && iy > 0 && ix * iy / Math.min(A.w * A.h, B.w * B.h) > 0.35), `${scene} ${seed}: anchored overlap`);
    }
    if (p.template === 'T4') {
      ok(tgt.anchorId && p.clauses.some((c) => c.role === 'posture' && c.test(tgt.traits)), `${scene} ${seed}: T4 target anchored (${p.text})`);
      ok(w.items.filter((x) => x.id !== 0 && x.anchorId === tgt.anchorId).every((x) => !(p.clauses.every((c) => c.poss(x.traits)))), `${scene}: another match at the target's anchor`);
    }
  }
  ok(anchored / people <= 0.35, `${scene}: ${(100 * anchored / people).toFixed(0)} % anchored`);
}
// layout sin escena = igual que antes (sin anclas)
{
  const p = u9.makePuzzle9(9, { scene: 'park', round: 2 });
  ok(lay.layoutCrowd(p.crowd, 9).items.every((i) => i.anchorId === undefined), 'layout without scene ignores anchors');
}
// SVG de respaldo: sentado distinto de de pie; retrato con ojos
{
  const p = u9.makePuzzle9(21, { scene: 'park', round: 2 });
  const t = { ...p.target, posture: 'sitting_on', anchorId: 'bench-0' };
  const a = render.renderCharacterSVG(t, { id: 'a' }), b = render.renderCharacterSVG({ ...t, posture: undefined, anchorId: undefined }, { id: 'a' });
  ok(a !== b && a.includes('scale(1 .56)') && a.length < 8000, 'sitting SVG');
  ok(render.renderCharacterSVG({ ...p.target, eyes: 'blue' }, { id: 'e', portrait: true }).includes('#3f8fe0') && !render.renderCharacterSVG({ ...p.target, eyes: 'blue' }, { id: 'e' }).includes('#3f8fe0'), 'eyes only in portrait');
}

// ───────── 7) modo equipos ─────────
{
  const plan1 = team.planFt({ scene: 'random', level: 'A1', rounds: 10, unit: 'a1-9' }, 4242);
  const plan2 = team.planFt({ scene: 'random', level: 'A1', rounds: 10, unit: 'a1-9' }, 4242);
  ok(plan1.length === 10 && JSON.stringify(plan1) === JSON.stringify(plan2) && plan1.every((q) => q.unit === 'a1-9' && q.level === 'A1') && plan1[9].template === 'TF' && ['park', 'festival'].includes(plan1[9].scene), 'team plan unit9');
  for (const q of plan1) {
    const p = u9.makePuzzle9(q.seed, { scene: q.scene, round: q.round });
    ok(p.text === q.text && u9.countMatches9(p) === 1, `team q ${q.seed}`);
    const w1 = lay.layoutCrowd(p.crowd, q.seed, { scene: q.scene }), w2 = lay.layoutCrowd(u9.makePuzzle9(q.seed, { scene: q.scene, round: q.round }).crowd, q.seed, { scene: q.scene });
    ok(JSON.stringify(w1.items.map((i) => [i.id, i.x, i.y])) === JSON.stringify(w2.items.map((i) => [i.id, i.x, i.y])), 'team same crowd');
  }
  ok(team.planFt({ scene: 'beach', level: 'B1', rounds: 3 }, 1).every((q) => q.unit === undefined), 'normal plan has no unit');
}

// ───────── 8) regresión de semilla fija A1–C1 (puzzles y layout idénticos a antes del preset) ─────────
{
  const h = crypto.createHash('sha1');
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1']) for (let seed = 1; seed <= 60; seed++) {
    const p = desc.makePuzzle(seed * 7919 + level.charCodeAt(1), level);
    h.update(JSON.stringify([p.text, p.crowd, p.clauses.map((c) => c.id)]));
    if (seed <= 10) h.update(JSON.stringify(lay.layoutCrowd(p.crowd, seed).items.map((i) => [i.id, i.x, i.y, i.band, i.walker])));
  }
  const GOLDEN = '3c634bd73ca1b9c7d28712b56f6490141c6ace82';
  ok(h.digest('hex') === GOLDEN, 'A1–C1 seed regression changed');
  ok(!desc.ALL_CLAUSES.some((c) => /^(eyes|posture)|hairColor:dark/.test(c.id)), 'normal levels do not see preset clauses');
}

// deslizador de dificultad en el preset de las clases 37–38: tamaño y una sola solución en todas las estrellas
{
  const df = await jiti.import(F('difficulty.ts'));
  for (const st of [1, 2, 3, 4, 5]) for (const mobile of [false, true]) {
    const d = df.diffSpec(st, mobile);
    for (let i = 0; i < 60; i++) {
      const scene = ['park', 'station', 'festival', 'beach'][i % 4], round = i % 10;
      const o = i % 3 === 2
        ? { scene, template: ['T1', 'T2', 'T3', 'T4', 'T5'][i % 5], n: 3, size: d.sizeChallenge + ((i * 7) % 7) - 3, near: d.near }
        : { scene, round, size: df.size9For(d, round), near: d.near };
      const p = u9.makePuzzle9(i * 104729 + st, o);
      ok(u9.countMatches9(p) === 1 && p.crowd.length === o.size, `${st}★ ${mobile ? 'phone' : 'big'} ${i}: ${u9.countMatches9(p)} solutions, size ${p.crowd.length}/${o.size}`);
      if (i < 8) {
        const w = lay.layoutCrowd(p.crowd, i + 1, { scene });
        ok(w.items.length === p.crowd.length, `${st}★ ${i}: layout fits`);
      }
    }
  }
}
console.log(`${pass} ok, ${fail} fail`);
process.exit(fail ? 1 : 0);
