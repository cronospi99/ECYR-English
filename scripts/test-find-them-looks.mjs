#!/usr/bin/env node
/**
 * Find Them! realista · modo "What do they look like?" — prueba sin navegador.
 *   node scripts/test-find-them-looks.mjs
 *
 * Para los 6 mapas, varias semillas y las dos calidades: reparte la multitud en modo apariencia (personajes
 * simulados) y comprueba que cada pista encaja con UNA sola persona (los rasgos que no se saben cuentan como
 * "podría ser"), que nunca apunta a un oficio, que hay gorros y gafas de Wear Them! repartidos, que las
 * repeticiones no repiten personaje + color. En el modo de acciones: 4 pistas por mapa, únicas también a simple
 * vista (nadie más podría pasar por la persona de la pista: ni una acción que se ve igual ni alguien parado junto
 * al mismo sitio), acciones nuevas y textos en los dos idiomas.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// lienzo 2D de mentira: las texturas procedurales de los mapas se "pintan" en el vacío
const ctx2d = new Proxy({}, {
  get: (t, k) => {
    if (k === 'getImageData' || k === 'createImageData') return (a, b, w, h) => { const W = w ?? a?.width ?? 1, H = h ?? a?.height ?? 1; return { data: new Uint8ClampedArray(4 * W * H), width: W, height: H }; };
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    if (k in t) return t[k];
    return () => {};
  },
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d }) };
globalThis.self ??= globalThis;
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { buildMap, MAP_ORDER } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/maps.ts'));
const { Kit } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/kit.ts'));
const { rng } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/tex.ts'));
const { populate } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/populate.ts'));
const { makeLookQuestions, countLookMatches, lookFeedback, fitScale, classifyBody, BASE_LOOKS } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/looks.ts'));
const { makeQuestions, countMatches, countCouldBe } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/questions.ts'));
const { ROCKETBOX_CATALOG } = await jiti.import(path.join(ROOT, 'src/lib/characters/catalog.ts'));

const SPEED = { f: { walk: 1.2138, run: 2.7653, stroll: 0.9262 }, m: { walk: 1.0117, run: 2.8797, stroll: 0.6932 } };
function mockCharacter(info) {
  const ratio = info.child ? 0.8 : 1;
  return {
    clip: 'idle', ts: 1, id: info.id,
    root: { position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, rotation: { y: 0 } },
    play(name) { this.clip = name; this.ts = 1; },
    has: () => true,
    speedOf(clip) { return (SPEED[info.gender][clip] ?? 1) * ratio; },
    setTimeScale(s) { this.ts = s; },
    lookYaw() {},
  };
}

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const R0 = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };

ok(ROCKETBOX_CATALOG.every((c) => BASE_LOOKS[c.id]), 'cada personaje del catálogo tiene sus rasgos (BASE_LOOKS)');

const kit = new Kit({ lite: true, tex: 32, aniso: 1, shadows: false });
const samples = [];
const bodies = { h: 0, w: 0 };
let qTotal = 0, wearers = 0, people = 0, hats = 0, glasses = 0, newActs = 0, doQ = 0;
const keysSeen = new Map(), verbs = new Map();
for (const id of MAP_ORDER) {
  const map = buildMap(id, kit);
  for (const lite of [false, true]) for (let seed = 1; seed <= 12; seed++) {
    const tag = `${id}/${lite ? 'lite' : 'full'}/s${seed}`;
    const crowd = populate(map, rng(seed * 7919 + 13), { lite, reducedMotion: false, looks: true, make: (p) => mockCharacter(p.info), discard: () => {} });
    const A = crowd.agents;
    people += A.length;
    ok(A.every((a) => a.appearance), `${tag}: todos tienen apariencia`);
    for (const a of A) {
      const l = a.appearance;
      if ((l.hat && l.hat !== 'own') || l.glasses !== 'none') wearers++;
      if (l.hat && l.hat !== 'own') hats++;
      if (l.glasses !== 'none') glasses++;
      if (a.info.role && ((l.hat && l.hat !== 'own') || l.glasses !== 'none')) ok(false, `${tag}: un oficio lleva gorro o gafas puestos`);
      if (l.hat && l.hat !== 'own' && l.hair !== null) ok(false, `${tag}: con gorro no debería tener color de pelo visible`);
    }
    // repeticiones: personaje + color de tinte sin repetir
    const combos = A.filter((a) => a.tint !== null).map((a) => `${a.info.id}|${a.tint}`);
    ok(new Set(combos).size === combos.length, `${tag}: repeticiones sin repetir personaje + color`);
    // altura y contextura: medidas simuladas (cuerpos base con ±4 % de altura y ±7 % de ancho, como los Rocketbox)
    const noise = R0(seed * 101);
    const base = new Map();
    for (const c of ROCKETBOX_CATALOG) base.set(c.id, { h: (c.gender === 'f' ? 1.66 : 1.78) * (0.96 + noise() * 0.08), w: 0.2 * (0.93 + noise() * 0.14) });
    const med = (g) => { const xs = ROCKETBOX_CATALOG.filter((c) => !c.child && c.gender === g).map((c) => base.get(c.id)); const v = (k) => xs.map((x) => x[k]).sort((p, q) => p - q)[Math.floor(xs.length / 2)]; return { height: v('h'), width: v('w') }; };
    for (const a of A.filter((x) => !x.info.child)) {
      const l = a.appearance, b = { height: base.get(a.info.id).h, width: base.get(a.info.id).w }, m = med(a.info.gender);
      if (l.height && l.build) { const f = fitScale(b, m, l); l.heightScale = f.h; l.widthScale = f.w; Object.assign(l, classifyBody({ height: b.height * f.h, width: b.width * f.w }, m)); if (f.h < 0.87 || f.h > 1.14 || f.w < 0.83 || f.w > 1.25) ok(false, `${tag}: talla exagerada (alto ×${f.h.toFixed(2)}, contextura ×${f.w.toFixed(2)})`); } else Object.assign(l, classifyBody(b, m));
      // lo que se ve (talla final / mediana) coincide con lo que dice la pista
      const rh = (b.height * l.heightScale) / m.height, rw = (b.width * l.widthScale) / m.width;
      if (l.height === 'tall' && rh < 1.06) ok(false, `${tag}: "tall" se ve ×${rh.toFixed(3)}`);
      if (l.height === 'short' && rh > 0.94) ok(false, `${tag}: "short" se ve ×${rh.toFixed(3)}`);
      if (l.height === 'average' && (rh < 0.97 || rh > 1.03)) ok(false, `${tag}: estatura media se ve ×${rh.toFixed(3)}`);
      if (l.build === 'heavy' && rw < 1.11) ok(false, `${tag}: "heavy" se ve ×${rw.toFixed(3)}`);
      if (l.build === 'slim' && rw > 0.91) ok(false, `${tag}: "slim" se ve ×${rw.toFixed(3)}`);
      if (l.build === 'medium' && (rw < 0.955 || rw > 1.045)) ok(false, `${tag}: contextura media se ve ×${rw.toFixed(3)}`);
      if (a.info.role && (l.heightScale !== 1 || l.widthScale !== 1)) ok(false, `${tag}: a un oficio se le cambió la talla`);
    }
    for (const a of A) if (a.appearance.height === 'tall' || a.appearance.height === 'short') bodies.h++;
    for (const a of A) if (a.appearance.build === 'slim' || a.appearance.build === 'heavy') bodies.w++;
    const qs = makeLookQuestions(A, 4, R0(seed * 31));
    ok(qs.length === 4, `${tag}: 4 pistas de apariencia (${qs.length})`);
    for (const q of qs) {
      qTotal++;
      const t = A[q.target];
      ok(!t.info.role, `${tag}: la pista no apunta a un oficio (${q.en})`);
      const n = countLookMatches(t, q.keys, A);
      ok(n === 1, `${tag}: "${q.en}" encaja con ${n} personas`);
      if (t.action === 'sitting' && q.keys.some((k) => k.startsWith('height'))) ok(false, `${tag}: pide la estatura de alguien sentado (${q.en})`);
      ok(/^Find (the|an?) /.test(q.en) && q.en.endsWith('.'), `${tag}: forma de la pista (${q.en})`);
      ok(/^Encuentra (a|al) /.test(q.es), `${tag}: traducción (${q.es})`);
      for (const k of q.keys) keysSeen.set(k.split(':')[0], (keysSeen.get(k.split(':')[0]) ?? 0) + 1);
      if (samples.length < 24 && !samples.some((s) => s.en === q.en)) samples.push({ en: q.en, es: q.es });
    }
    // de fácil a difícil
    ok(qs.length < 2 || qs[qs.length - 1].difficulty >= qs[0].difficulty, `${tag}: la última pista no es más fácil que la primera`);
    // al tocar a otro: frase con artículo indefinido
    const fb = lookFeedback(A.find((a) => !qs.some((q) => q.target === a.idx)));
    ok(/^No, that's (an?|the) /.test(fb.en) && /^No, (esa|ese) es /.test(fb.es), `${tag}: retroalimentación (${fb.en} / ${fb.es})`);

    // modo de acciones: sigue armando pistas únicas y aparecen las acciones nuevas
    const crowd2 = populate(map, rng(seed * 7919 + 13), { lite, reducedMotion: false, make: (p) => mockCharacter(p.info), discard: () => {} });
    ok(crowd2.agents.every((a) => a.appearance === null), `${tag}: modo acciones sin apariencia`);
    newActs += crowd2.agents.filter((a) => a.action === 'pointing' || a.action === 'cheering').length;
    const dq = makeQuestions(crowd2.agents, map, 4, R0(seed));
    doQ += dq.length;
    ok(dq.length === 4 && new Set(dq.map((q) => q.target)).size === 4, `${tag}: 4 pistas de acción de personas distintas (${dq.length})`);
    ok(dq.every((q) => countMatches(q.desc, crowd2.agents) === 1), `${tag}: pistas de acción únicas`);
    for (const q of dq) {
      verbs.set(q.desc.action, (verbs.get(q.desc.action) ?? 0) + 1);
      const n = countCouldBe(q.desc, crowd2.agents, map);
      ok(n === 1, `${tag}: "${q.en}" podría ser cualquiera de ${n} personas`);
      ok(/^Find the /.test(q.en) && /^Encuentra (a|al) /.test(q.es) && !/undefined|null/.test(q.en + q.es + q.enShort + q.esShort), `${tag}: textos (${q.en} / ${q.es})`);
    }
    if (map.crowd) ok(dq.every((q) => !/bench/.test(q.en)), `${tag}: en la sala nadie está "on a bench" (${dq.map((q) => q.en).join(' | ')})`);
  }
}
ok(qTotal >= 400, `pistas comprobadas: ${qTotal}`);
ok(wearers / people > 0.25 && wearers / people < 0.7, `gente con gorro o gafas: ${(100 * wearers / people).toFixed(0)} %`);
ok(hats > 0 && glasses > 0, `gorros ${hats}, gafas ${glasses}`);
ok(verbs.size >= 12, `variedad de verbos en las pistas de acción: ${[...verbs].map(([k, v]) => `${k} ${v}`).join(', ')}`);
ok(newActs > 0, `acciones nuevas (señalar, celebrar) en la multitud: ${newActs}`);
ok((keysSeen.get('hat') ?? 0) > 0 && (keysSeen.get('sun') ?? 0) + (keysSeen.get('glasses') ?? 0) > 0 && (keysSeen.get('hair') ?? 0) > 0 && (keysSeen.get('top') ?? 0) > 0,
  `variedad de rasgos en las pistas: ${[...keysSeen].map(([k, v]) => `${k} ${v}`).join(', ')}`);
ok(bodies.h > 0 && bodies.w > 0, `altos o bajos: ${bodies.h}, delgados o robustos: ${bodies.w}`);
console.log('\nEjemplos:');
for (const s of samples) console.log(`  ${s.en}  ·  ${s.es}`);
console.log(`\n${pass} ok, ${fail} fallos (${doQ} pistas de acción también comprobadas)`);
process.exit(fail ? 1 : 0);
