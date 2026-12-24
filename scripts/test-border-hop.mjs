#!/usr/bin/env node
/** Pruebas de Border Hop (mapa de conexiones, reglas, respuestas, datos curiosos, retos de inglés): npm run test:borderhop */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const G_BH = await jiti.import(path.join(ROOT, 'src/features/borderhop/graph.ts'));
const { buildWorld, isSeaLink } = G_BH;
const G = await jiti.import(path.join(ROOT, 'src/features/borderhop/game.ts'));
const { COUNTRIES } = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/countries.ts'));
const LG = await jiti.import(path.join(ROOT, 'src/features/borderhop/language.ts'));
const RT = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/routes.ts'));

const topo = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/vendor/countries-110m.json'), 'utf8'));
const world = buildWorld(topo);
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const code = (name) => COUNTRIES.find((c) => c.name === name)?.code;
const nb = (a) => [...world.adj.get(code(a))].map((c) => world.countries.get(c).name).sort();
const linked = (a, b) => world.adj.get(code(a)).has(code(b));

// --- data
ok(COUNTRIES.length === 166, `166 countries (got ${COUNTRIES.length})`);
ok(new Set(COUNTRIES.map((c) => c.code)).size === COUNTRIES.length, 'unique codes');
for (const c of COUNTRIES) {
  ok(c.facts.length === 3 && c.facts.every((f) => f.length > 20 && f.length < 200), `3 facts for ${c.name}`);
  ok(world.anchor.has(c.code), `marker for ${c.name}`);
}
const names = new Map();
for (const c of COUNTRIES) for (const n of [c.name, ...c.aliases]) {
  const k = G.normalize(n);
  ok(!names.has(k) || names.get(k) === c.code, `name "${n}" used twice`);
  names.set(k, c.code);
}

// --- graph: symmetric, everything reachable from everything
for (const [a, s] of world.adj) for (const b of s) ok(world.adj.get(b).has(a), `symmetric ${a}-${b}`);
const reach = G.bfs(world.adj, code('Colombia'));
const lone = COUNTRIES.filter((c) => !reach.has(c.code)).map((c) => c.name);
ok(lone.length === 0, `all countries reachable (missing: ${lone.join(', ')})`);

// land borders and Esteban's rules
ok(nb('Colombia').join() === 'Brazil,Ecuador,Panama,Peru,Venezuela', `Colombia neighbors: ${nb('Colombia')}`);
ok(linked('France', 'Brazil') && linked('France', 'Suriname'), 'France reaches South America through French Guiana');
ok(linked('Spain', 'Morocco'), 'Spain–Morocco (Ceuta, Melilla)');
ok(linked('Denmark', 'Greenland') && linked('Greenland', 'Canada'), 'Denmark–Greenland–Canada');
ok(linked('Egypt', 'Israel'), 'Egypt–Israel (Sinai)');
ok(!linked('Russia', 'United States'), 'no Bering jump');
ok(!linked('Yemen', 'Djibouti') && !linked('Yemen', 'Eritrea'), 'no Red Sea jump');
for (const [a, b] of [['Cuba', 'Jamaica'], ['Haiti', 'Dominican Republic'], ['Dominican Republic', 'Puerto Rico'], ['Japan', 'South Korea'], ['Australia', 'Indonesia'], ['Australia', 'Papua New Guinea'], ['New Zealand', 'Australia'], ['Philippines', 'Malaysia'], ['Sri Lanka', 'India'], ['Madagascar', 'Mozambique'], ['United Kingdom', 'Ireland']])
  ok(linked(a, b), `${a}–${b}`);
ok(![...world.adj.keys()].some((c) => ['242', '044', '238', '010', '780', '540'].includes(c)), 'small islands not playable');
const cy = world.shapes.filter((s) => s.code === '196').length;
ok(cy === 2, `Cyprus shape + N. Cyprus merged (${cy})`);

// --- rules
const P = G.makePuzzle(world, code('Colombia'), code('Spain'), 'normal');
const best = G.optimalRoute(world, P).map((c) => world.countries.get(c).name);
console.log('  Colombia → Spain best:', best.join(' → '), `(${P.optimal} between)`);
ok(P.optimal === 2, 'Colombia → Spain: 2 countries between (Brazil, France, Spain… via French Guiana)');
let b = G.evaluate(world, P, [code('Algeria')]);
ok(b.marks.get(code('Algeria')) === 'gray', 'Algeria alone is gray');
b = G.evaluate(world, P, [code('Algeria'), code('Brazil')]);
ok(b.marks.get(code('Brazil')) === 'green' && b.marks.get(code('Algeria')) === 'gray', 'Brazil green, Algeria still gray');
b = G.evaluate(world, P, [code('Morocco')]);
ok(b.marks.get(code('Morocco')) === 'yellow', 'Morocco touches Spain (the destination) → joined, yellow');
b = G.evaluate(world, P, [code('Algeria'), code('Brazil'), code('France'), code('Morocco')]);
ok(b.won && b.marks.get(code('France')) === 'green', 'won through France');
ok(b.marks.get(code('Algeria')) === 'yellow', 'Algeria joins through Morocco → turns yellow');
ok(b.route?.length === 4, 'route Colombia, Brazil, France, Spain');
const P2 = G.makePuzzle(world, code('Germany'), code('Italy'), 'easy');
b = G.evaluate(world, P2, [code('Poland')]);
ok(b.marks.get(code('Poland')) === 'yellow', 'Poland next to Germany but not optimal → yellow');
ok(['Switzerland', 'Austria', 'France'].includes(world.countries.get(G.hint(world, P2, [])).name), 'hint is on a best route');
ok(G.result(P2, 1, 0, true).score === 100, 'perfect score');
ok(G.result(P2, 5, 1, true).score === 50, 'score with extra guesses and hint');
// random puzzles respect the level
for (const lv of ['easy', 'normal', 'hard']) for (let i = 0; i < 40; i++) {
  const p = G.newPuzzle(world, lv);
  const r = G.LEVEL_RULES[lv];
  ok(p.optimal >= r.min && p.optimal <= r.max && p.start !== p.end, `${lv} puzzle size ${p.optimal}`);
  ok(p.seaHops === 0, `${lv} puzzle goes by land (${p.start} → ${p.end})`);
}

// --- the best route goes by land (vía continental); sea crossings are optional
{
  const sea = (a, b) => isSeaLink(world, code(a), code(b));
  ok(sea('Canada', 'Greenland') && sea('Denmark', 'Greenland') && sea('Cuba', 'United States') && sea('Japan', 'South Korea'), 'sea links are marked');
  ok(!sea('Spain', 'Morocco') && !sea('France', 'Brazil') && !sea('United Kingdom', 'France') && !sea('Denmark', 'Sweden') && !sea('Colombia', 'Panama'), 'land borders, bridges and tunnels are land');
  const landOnly = (route) => route.every((c, i) => i === 0 || !isSeaLink(world, route[i - 1], c));
  const CD = G.makePuzzle(world, code('Canada'), code('Denmark'), 'free');
  const cdRoute = G.optimalRoute(world, CD);
  console.log('  Canada → Denmark best:', cdRoute.map((c) => world.countries.get(c).name).join(' → '));
  ok(CD.seaHops === 0 && landOnly(cdRoute) && !cdRoute.includes(code('Greenland')), 'Canada → Denmark: best route by land, never through Greenland');
  let bd = G.evaluate(world, CD, [code('Greenland')]);
  ok(bd.won && bd.marks.get(code('Greenland')) === 'yellow', 'Greenland still connects Canada and Denmark, but as a longer (yellow) way');
  bd = G.evaluate(world, CD, [code('United States')]);
  ok(bd.marks.get(code('United States')) === 'green', 'United States is on the land route → green');
  ok(G.hint(world, CD, []) === code('United States'), 'hint follows the land route');
  const UN = G.makePuzzle(world, code('United Kingdom'), code('Norway'), 'free');
  ok(UN.seaHops === 0 && !G.optimalRoute(world, UN).includes(code('Iceland')), 'United Kingdom → Norway: by land, not through Iceland');
  ok(!G.isOptimal(UN, code('Iceland')), 'Iceland is not on a best route to Norway');
  // islands: the sea crossings that cannot be avoided, and only those
  const MJ = G.makePuzzle(world, code('Mexico'), code('Jamaica'), 'free');
  ok(MJ.seaHops === 2 && G.isOptimal(MJ, code('Cuba')), 'Mexico → Jamaica: 2 sea crossings through Cuba');
  const CG = G.makePuzzle(world, code('Canada'), code('Greenland'), 'free');
  ok(CG.seaHops === 1 && CG.optimal === 0, 'Canada → Greenland: one sea crossing');
  for (const pr of RT.PRESET_ROUTES) {
    const p = G.makePuzzle(world, pr.start, pr.end, 'free');
    const r = G.optimalRoute(world, p);
    ok(r.filter((c, i) => i > 0 && isSeaLink(world, r[i - 1], c)).length === p.seaHops, `${pr.start} → ${pr.end}: route uses exactly the unavoidable sea crossings`);
  }
}

// --- answers
const ans = (t) => G.findCountry(world, t);
ok(ans('usa').code === '840' && ans('The United States').code === '840', 'USA aliases');
ok(ans('ivory coast').code === '384' && ans("Côte d'Ivoire").code === '384', 'Ivory Coast');
ok(ans('Brasil').code === '076', 'Brasil alias');
ok(ans('Alemania').kind === 'spanish', 'Spanish name is not accepted');
const typo = ans('Argentna');
ok(typo.kind === 'country' && typo.code === '032' && typo.fixed, 'one typo fixed');
ok(ans('Andorra').kind === 'unknown' && ans('Malta').kind === 'unknown', 'micro-states unknown');
ok(ans('Gambia').code === '270' && ans('Zambia').code === '894', 'Gambia ≠ Zambia');
ok(G.suggest(world, 'sw').map((c) => world.countries.get(c).name).join() === 'Eswatini,Sweden,Switzerland', `suggest sw: ${G.suggest(world, 'sw')}`);

// --- English layer: every country has weather + food, every challenge is well formed
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const ids = new Set();
for (const c of COUNTRIES) {
  const L = LG.countryLang(c.code);
  ok(!!L && L.dish.length > 1 && L.adj.length > 1 && !!LG.CLIMATES[L.climate] && !!LG.KIND_ES[L.kind], `weather and food for ${c.name}`);
  for (let k = 0; k < 3; k++) for (const ch of LG.allChallenges(c.name, c.code, rnd)) {
    ids.add(ch.id);
    const where = `${ch.id} for ${c.name}`;
    ok(!/[{}]/.test(ch.prompt + ch.example) && !ch.example.includes('___'), `${where}: no leftovers`);
    ok(ch.focus.length > 0 && ch.focus.every((f) => LG.FOCI.includes(f)) && ch.tip.length > 5, `${where}: focus and tip`);
    if (ch.kind === 'choice') {
      ok(ch.options?.length === 3 && new Set(ch.options).size === 3 && ch.options.includes(ch.answer), `${where}: 3 options with the answer (${ch.options})`);
      if (ch.prompt.includes('___')) ok(ch.example === ch.prompt.replace('___', ch.answer), `${where}: example fills the blank`);
    } else ok(!ch.options && ch.example.length > 10, `${where}: say-it challenge has an example`);
    ok(ch.prompt.includes(c.name) || ch.example.includes(c.name), `${where}: names the country`);
  }
}
ok(ids.size === 10, `10 challenge types (${[...ids]})`);
for (const f of LG.FOCI) for (let i = 0; i < 30; i++) {
  const ch = LG.makeChallenge('Colombia', '170', [f], rnd);
  ok(!!ch && ch.focus.includes(f), `focus ${f} respected`);
}
for (let i = 0; i < 30; i++) {
  const a = LG.makeChallenge('Peru', '604', LG.FOCI, rnd);
  const b2 = LG.makeChallenge('Peru', '604', LG.FOCI, rnd, a.id);
  ok(b2.id !== a.id, 'no same challenge twice in a row');
}
ok(LG.makeChallenge('Colombia', '170', [], rnd) === null, 'no topics → no challenge');
const co = LG.countryLang('170');
ok(co.dish === 'ajiaco' && co.climate === 'TR', 'Colombia: ajiaco, tropical');

// --- free mode: the teacher's route, no guess limit, 20 ready routes that are never short
{
  const F = G.makePuzzle(world, code('Colombia'), code('Japan'), 'free');
  ok(F.level === 'free' && F.maxGuesses === Infinity && G.isFree(F), 'free mode: no guess limit');
  const many = [...world.countries.keys()].filter((c) => c !== F.start && c !== F.end).slice(0, 60);
  ok(!G.evaluate(world, F, many.filter((c) => !G.isOptimal(F, c)).slice(0, 40)).won, 'free mode: wrong countries never end the game');
  const won = G.evaluate(world, F, G.optimalRoute(world, F).slice(1, -1));
  ok(won.won, 'free mode: arriving wins');
  const r = G.result(F, F.optimal, 0, true);
  ok(r.score === 100 && r.xp >= 20, `free mode result ${JSON.stringify(r)}`);
  let threw = false; try { G.makePuzzle(world, code('Peru'), code('Peru'), 'free'); } catch { threw = true; }
  ok(threw, 'free mode: same country twice is rejected');
  const NAMED_20 = ['Mexico>Chile', 'Guatemala>Uruguay', 'Canada>Colombia', 'Portugal>China', 'Spain>India', 'Morocco>Japan', 'Germany>Saudi Arabia', 'Italy>Thailand', 'Egypt>Vietnam', 'Mauritania>South Africa', 'Colombia>Kenya', 'Colombia>Australia', 'Peru>Saudi Arabia', 'Argentina>Indonesia', 'Mexico>South Korea', 'Cuba>India', 'United States>Egypt', 'United Kingdom>New Zealand', 'China>Senegal', 'Norway>South Africa'];
  ok(RT.PRESET_ROUTES.length >= 50, `at least 50 ready routes (${RT.PRESET_ROUTES.length})`);
  const seen = new Set();
  const cnt = { medium: 0, long: 0, xlong: 0 };
  const conts = new Set();
  let maxBetween = 0, maxLabel = '';
  for (const pr of RT.PRESET_ROUTES) {
    const label = `${world.countries.get(pr.start)?.name} → ${world.countries.get(pr.end)?.name}`;
    const between = G.bestBetween(world, pr.start, pr.end);
    ok(pr.start !== pr.end && between != null, `${label}: connected`);
    ok(between >= RT.PRESET_MIN_BETWEEN, `${label}: not short (${between} between)`);
    const want = between >= RT.XLONG_FROM ? 'xlong' : between >= RT.LONG_FROM ? 'long' : 'medium';
    ok(pr.size === want, `${label}: labeled ${pr.size} with ${between} between (should be ${want})`);
    ok(!seen.has(`${pr.start}>${pr.end}`) && !seen.has(`${pr.end}>${pr.start}`), `${label}: listed once (also not reversed)`);
    seen.add(`${pr.start}>${pr.end}`);
    cnt[pr.size]++;
    conts.add(world.countries.get(pr.start).continent);
    if (between > maxBetween) { maxBetween = between; maxLabel = label; }
  }
  for (const k of ['AF', 'AS', 'EU', 'NA', 'SA', 'OC']) ok(conts.has(k), `continent ${k} has ready routes`);
  ok(RT.CONTINENTS.length === 6 && RT.CONTINENTS.every((k) => COUNTRIES.some((c) => c.continent === k.code)), 'six inhabited continents, all with countries');
  for (const n of NAMED_20) { const [a, b2] = n.split('>'); ok(seen.has(`${code(a)}>${code(b2)}`), `original route kept: ${n}`); }
  ok(cnt.xlong >= 15, `at least 15 very long routes (${cnt.xlong})`);
  ok(cnt.medium >= 8 && cnt.long >= 8, `mix of medium (${cnt.medium}) and long (${cnt.long})`);
  console.log(`  ready routes: ${RT.PRESET_ROUTES.length} (medium ${cnt.medium}, long ${cnt.long}, xlong ${cnt.xlong}); longest: ${maxLabel} (${maxBetween} in between)`);
  for (let i = 0; i < 50; i++) {
    const cur = RT.PRESET_ROUTES[i % RT.PRESET_ROUTES.length];
    const nx = RT.randomPreset(cur, rnd);
    ok(nx.start !== cur.start || nx.end !== cur.end, 'random route changes');
  }
}

// --- Travel rules mode (ex Earth Modals Explorer): nothing lost against the original module's data
{
  const vm = await import('node:vm');
  const win = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/modules/earth-modals/countries.js'), 'utf8'), { window: win });
  const old = win.EM_COUNTRIES;
  const MD = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/modals.ts'));
  const TM = MD;
  const LK = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/links.ts'));
  ok(old.length === 32 && MD.MODAL_COUNTRIES.length === old.length, `all ${old.length} countries migrated (got ${MD.MODAL_COUNTRIES.length})`);
  let texts = 0, oldTexts = 0;
  for (const o of old) {
    const m = MD.MODAL_COUNTRIES.find((x) => x.name === o.name);
    ok(!!m, `migrated: ${o.name}`);
    if (!m) continue;
    ok(m.nameEs === o.nameEs && m.capital === o.capital && m.capitalEs === o.capitalEs && m.iso === o.iso && m.visitors === o.visitors && m.photo === o.photo && m.photoEs === o.photoEs, `${o.name}: header fields identical`);
    ok(world.countries.has(m.code) || LK.MODAL_ONLY[m.code], `${o.name}: code ${m.code} exists in Border Hop`);
    ok(world.anchor.has(m.code), `${o.name}: has a marker on the planet`);
    for (const [lang, key] of [['en', 'cans'], ['en', 'shoulds'], ['en', 'musts'], ['es', 'cans'], ['es', 'shoulds'], ['es', 'musts']]) {
      const modal = key.slice(0, -1);
      const a = o[lang][key], b = m.rules[modal][lang];
      oldTexts += a.length; texts += b.length;
      ok(a.length === 5 && JSON.stringify(a) === JSON.stringify(b), `${o.name} ${lang} ${modal}: 5 identical texts`);
    }
  }
  ok(texts === oldTexts && texts === 960, `all ${oldTexts} texts migrated (got ${texts})`);
  ok(new Set(MD.MODAL_COUNTRIES.map((c) => c.code)).size === 32, 'unique modal codes');
  console.log(`  travel rules: ${MD.MODAL_COUNTRIES.length} countries, ${texts} texts (EN+ES)`);
  // mini-challenge: the blank is the real modal and never a "must not" sentence
  for (const c of MD.MODAL_COUNTRIES) for (let i = 0; i < 6; i++) {
    const q = TM.makeModalQuestion(c, rnd);
    ok(q.prompt.includes('___') && q.sentence.replace(/^You (can|should|must)/, 'You ___') === q.prompt && q.sentence.startsWith(`You ${q.modal}`) && !/^You \w+ not/.test(q.sentence), `question ok for ${c.name}`);
    ok(c.rules[q.modal].en.includes(q.sentence), `question comes from the ${q.modal} list of ${c.name}`);
  }
  // picking a country from a point on the planet
  const at = (name, lng, lat, tiny) => G_BH.countryAt(world, lng, lat, tiny);
  ok(at('France', 2.3, 47) === code('France'), 'a point in France is France');
  ok(at('sea', -30, 30) === null, 'open sea is nobody');
  ok(at('Singapore', 103.82, 1.35, ['702']) === '702', 'Singapore is found by its marker');
  ok(at('Malaysia', 102, 4, ['702']) === code('Malaysia'), 'a point in Malaysia is still Malaysia');
}

// --- the card's faded answers must not pick up the full-screen overlay style (bug: a "must" button covered the card)
{
  const css = fs.readFileSync(path.join(ROOT, 'src/features/borderhop/borderhop.css'), 'utf8');
  const card = fs.readFileSync(path.join(ROOT, 'src/features/borderhop/CountryCard.tsx'), 'utf8');
  ok(!/\.bx-ov \.dim\b/.test(css) && /\.bx-ov > \.dim\b/.test(css), 'overlay dim only styles the direct child');
  ok(!/&& 'dim'\)/.test(card), 'answer buttons do not use the overlay class name');
}

// --- country cards: 166 entries, each with its flag; missing data only where listed here
{
  const { COUNTRY_INFO } = await jiti.import(path.join(ROOT, 'src/features/borderhop/data/countryInfo.ts'));
  const TX = await jiti.import(path.join(ROOT, 'src/features/borderhop/infoText.ts'));
  const NO_AREA = ['Morocco', 'Western Sahara', 'Israel', 'Palestine']; // line of control or disputed, not an agreed border: the row is left out
  ok(Object.keys(COUNTRY_INFO).length === 166, `166 country cards (${Object.keys(COUNTRY_INFO).length})`);
  const flags = new Set();
  for (const c of COUNTRIES) {
    const i = COUNTRY_INFO[c.code];
    ok(!!i, `card of ${c.name}`);
    if (!i) continue;
    flags.add(i.iso);
    const file = path.join(ROOT, 'public/modules/borderhop/flags', `${i.iso}.svg`);
    ok(fs.existsSync(file) && /^<svg[^>]*viewBox="0 0 640 480"/.test(fs.readFileSync(file, 'utf8')), `4:3 flag of ${c.name}`);
    for (const k of ['capital', 'region', 'currency', 'population', 'nationality']) ok(typeof i[k] === 'string' && i[k].length > 2 && !/undefined|NaN/.test(i[k]), `${c.name}: ${k}`);
    ok(i.languages?.length && i.languages.every(Boolean), `${c.name}: languages`);
    ok(NO_AREA.includes(c.name) ? !i.area : /^about [\d.,]+( million)? km²$/.test(i.area), `${c.name}: size ${i.area}`);
    ok(i.place?.length === 2 && i.place[0].length > 3 && i.place[1].length > 10 && i.place[1].length < 100, `${c.name}: famous place`);
    ok(TX.modelSentence(c.name, i)?.startsWith('People from '), `${c.name}: sentence`);
    const n = TX.neighboursOf(world, c.code);
    ok(n.land.length + n.sea.length === world.adj.get(c.code).size, `${c.name}: neighbours come from the map`);
  }
  ok(flags.size === 166 && COUNTRY_INFO.XKX.iso === 'xk' && fs.existsSync(path.join(ROOT, 'public/modules/borderhop/flags/LICENSE')), 'one flag per country, Kosovo = xk, with its licence');
  ok(TX.modelSentence('Peru', COUNTRY_INFO['604']) === 'People from Peru are Peruvian. They speak Spanish, Quechua and other languages.' && TX.modelSentence('United States', COUNTRY_INFO['840']) === 'People from the United States are American. They speak English.', `model sentences: ${TX.modelSentence('Peru', COUNTRY_INFO['604'])}`);
  const cap = (n) => COUNTRY_INFO[code(n)].capital;
  ok(/^Sucre .*La Paz/.test(cap('Bolivia')) && /Pretoria, Cape Town and Bloemfontein/.test(cap('South Africa')) && cap('Kazakhstan') === 'Astana' && /^Gitega/.test(cap('Burundi')) && cap('Kosovo') === 'Pristina' && cap('Taiwan') === 'Taipei' && cap('Greenland') === 'Nuuk' && cap('Myanmar') === 'Naypyidaw' && /^Mbabane/.test(cap('Eswatini')) && /^Yamoussoukro/.test(cap('Ivory Coast')), 'delicate capitals');
  ok(COUNTRY_INFO[code('Croatia')].currency === 'Euro' && COUNTRY_INFO[code('Bulgaria')].currency === 'Euro', 'Croatia and Bulgaria use the euro');
  // the flag only exists inside an open card: nothing on the planet, the lists, the hints or the tooltip draws one
  const src = (f) => fs.readFileSync(path.join(ROOT, 'src/features/borderhop', f), 'utf8');
  ok(['BorderHopPage.tsx', 'GlobeView.tsx', 'globe.ts', 'Wheel.tsx'].every((f) => !/flagUrl|<Flag iso|modules\/borderhop\/flags/.test(src(f))), 'no flags outside the cards');
}

// --- Crimea belongs to Ukraine on both maps, and neighbours stay the same
{
  const { fixCrimea, CRIMEA } = await jiti.import(path.join(ROOT, 'src/features/borderhop/crimea.ts'));
  const { feature, neighbors } = await import('topojson-client');
  const { geoContains } = await import('d3-geo');
  for (const res of ['110m', '50m']) {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, `public/vendor/countries-${res}.json`), 'utf8'));
    const fixed = fixCrimea(raw);
    const who = (tp, pt) => tp.objects.countries.geometries.filter((g) => geoContains(feature(tp, g), pt)).map((g) => g.properties.name).join();
    ok(who(fixed, CRIMEA) === 'Ukraine' && who(fixed, [37.6, 55.75]) === 'Russia' && who(fixed, [30.5, 50.45]) === 'Ukraine', `${res}: Crimea is Ukraine (${who(fixed, CRIMEA)})`);
    const near = (tp) => neighbors(tp.objects.countries.geometries).map((l) => [...l].sort((a, b) => a - b).join()).join(';');
    ok(near(fixed) === near(raw), `${res}: same neighbours`);
  }
  ok(G_BH.countryAt(world, ...CRIMEA) === '804', 'a tap on Crimea opens Ukraine');
}

console.log(`border-hop: ${pass} ok, ${fail} fail`);
if (fail) process.exit(1);
