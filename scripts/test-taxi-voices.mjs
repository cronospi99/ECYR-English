/**
 * Voces de Taxi Rush: quién habla, cuándo y qué se oye.
 *   --part logica    (Node) el director de voces de verdad, con la conducción y el tráfico de verdad:
 *                    cada evento dispara lo suyo, nadie pisa a nadie, pausas, prioridades, frases por minuto
 *   --part navegador (Chromium) la partida real: subtítulo = grabación, boca, buses, memoria, clase, mp3
 *                    rotos, sin audio, y 0 errores de consola
 *   node scripts/test-taxi-voices.mjs [--part logica|navegador] [--dir <build>] [--minutos 8] [--list]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve } from './da-world-tools/lab.mjs';
import { load } from './da-world-tools/drive-sim.mjs';
import { Rig, rng, wrap, IDLE, DT } from './test-taxi-driving.mjs';

const PART = arg('part', ''), DIR = path.resolve(arg('dir', path.join(ROOT, 'public/modules/da-world'))), PORT = +arg('port', 5409), MIN = +arg('minutos', 8);
const MAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/da-world-overlay/public/voices/voices.json'), 'utf8')), LEN = {};
for (const p in MAN) for (const id in MAN[p].clips) LEN[id] = MAN[p].clips[id][1];
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else fail++; console.log(c ? '  ok  ' : '  FALLA', m); };
const RIDERS = ['tourist', 'eager', 'elegant', 'business', 'grandpa'];

/** The stage of voices.ts with a stopwatch instead of loudspeakers. */
export function stage(S, seed, { lengths = true, silent = false } = {}) {
  const log = [], cuts = [], st = { reading: 0 };
  const V = new S.m.voices.VoiceDirector({
    length: (id) => (lengths && !silent ? LEN[id] ?? 0 : 0),
    play: (t) => { log.push({ t0: V.now, t1: null, take: t }); if (!t.id) st.reading = V.now + t.text.length / 14; },
    cut: (t) => { const l = log.at(-1); l.t1 = V.now; l.cut = true; cuts.push(l); st.reading = 0; },
    over: () => { log.at(-1).t1 = V.now; }, reading: () => V.now < st.reading,
  }, seed);
  V.silent = silent;
  return { V, log, cuts };
}

/** A whole shift: hails, clues, streets, deliveries and tips, as mode.ts tells them. */
export function shift(S, kind, seed, minutes, opt = {}) {
  const W = S.world, pl = W.places.filter((p) => p.district !== 'coast'), r = rng(seed * 101 + 3), rig = new Rig(S, W, { traffic: true, easy: true, seed }), c = rig.car, C = S.m.career;
  const R = new S.m.reactions.Reactions(rig.events), { V, log, cuts } = stage(S, seed * 77 + 5, opt), told = [];
  R.on('*', (e) => { told.push({ t: V.now, type: e.type, aboard: e.aboard, scared: e.rider?.emotion }); V.hear(e); });
  let from = pl[Math.floor(r() * pl.length)], s = W.nearestNode(from.x, from.z); rig.put(s.x, s.z, 0, 0);
  const near = (a, lo, hi) => { let q, n = 0; do q = pl[Math.floor(r() * pl.length)]; while ((Math.hypot(q.x - a.x, q.z - a.z) < lo || Math.hypot(q.x - a.x, q.z - a.z) > hi) && ++n < 400); return q; };
  let goal = near(from, 25, 90), carrying = false, given = 0, left = 0, dist = 0, combo = 0, ct = 0, n0 = 0, c0 = 0, id = 0, k = 0, driftT = 0, tick = 0, clock = 0, fares = 0, stuck = 0, x0 = c.x, z0 = c.z, lastDash = -9; const later = [];
  const bump = (label) => { combo++; ct = 3; if (combo > 1) rig.events.emit('comboUp', { label, count: combo }); };
  const drop = (why) => { if (combo > 1) rig.events.emit('comboLost', { count: combo, why }); combo = 0; };
  const wait = (secs, card) => { for (let i = 0; i < secs * 60; i++) { V.update((clock += DT)); if (card && i === 30) V.after('I need to buy some bread for breakfast.', 6); } };
  V.rider = RIDERS[seed % 5]; rig.ride.target = goal; rig.ride.fetching = 1;
  let drive = 0;
  while (drive < minutes * 60) {
    drive += DT;
    const d = Math.hypot(goal.x - c.x, goal.z - c.z), p = d < 14 ? goal : W.waypoint(c.x, c.z, c.yaw, goal.x, goal.z), a = wrap(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw);
    const cruise = kind === 'paseo' ? 9 : 99, top = Math.min(cruise, d < 11 ? 5 : d < 26 ? 13 : Math.abs(a) > 0.6 ? 14 : 99);
    const inp = { throttle: c.speed < top ? 1 : 0, brake: c.speed > top + 4 ? 1 : 0, steer: a > 0.07 ? -1 : a < -0.07 ? 1 : 0, handbrake: kind === 'loco' && Math.abs(a) > 0.45 && c.speed > 11, boost: kind === 'loco' && Math.abs(a) < 0.12 && d > 45 };
    rig.ride.fareLeft = left; rig.step(inp); V.update((clock += DT)); R.update(DT);
    const ev = c.events, sp = Math.hypot(c.vx, c.vz);
    while (n0 < rig.near) { n0++; bump('CRAZY THROUGH'); rig.events.emit('nearMiss', { side: 1, speed: sp, combo }); }
    if (rig.cars > c0) { c0 = rig.cars; drop('crash'); rig.events.emit(sp > 18 ? 'crashHard' : 'crash', { what: 'car', speed: sp }); }
    if (ev.dash && carrying && rig.t - lastDash > 2) { lastDash = rig.t; bump('CRAZY DASH'); }
    if (ev.land && ev.air > 0.5) bump('CRAZY AIR');
    if (c.drifting && carrying && sp > 9) { driftT += DT; if (driftT > 1.5) { driftT = 0; bump('CRAZY DRIFT'); } } else driftT = 0;
    if (ct > 0 && (ct -= DT) <= 0) drop('time');
    for (const l of [...later]) if ((l.t -= DT) <= 0) { later.splice(later.indexOf(l), 1); l.f(); }
    // a red light with its question, now and then, half of them wrong
    if ((tick += DT) > 40) { tick = 0; rig.events.emit('redStop', {}); wait(4); const good = r() < 0.6; rig.events.emit('answer', { ok: good, what: 'light' }); if (!good) rig.events.emit('redLight', { speed: 14 }); }
    if (carrying) {
      left -= DT;
      const out = (happy, fare, tip) => { carrying = false; R.riding = false; fares += happy ? 1 : 0; later.push({ t: 1, f: () => { if (happy && tip >= fare * 0.35) rig.events.emit('tip', { tip }); else if (happy && tip < fare * 0.15) rig.events.emit('noTip', { tip }); } }, { t: 1.7, f: () => rig.events.emit('goodbye', { happy }) }); goal = near(goal, 25, 90); rig.ride.target = goal; rig.ride.fare = 0; rig.ride.fetching = ++k + 100; };
      if (d < 7.5 && Math.abs(c.speed) < 9 && !c.airborne) { const f = C.rateDelivery(left, given), fare = Math.round(8 + dist / 5), tip = Math.round(Math.max(0, left) * 0.8 * C.TIP_MULT[f] * (1 + Math.min(10, combo) * 0.1)); rig.events.emit(f === 'SPEEDY' ? 'arriveFast' : f === 'GOOD' ? 'arriveOk' : 'arriveLate', { fare, tip, left }); out(true, fare, tip); }
      else if (left <= 0) { rig.events.emit('tooLate', {}); out(false, 0, 0); }
    } else if (d < 6.5 && Math.abs(c.speed) < 8 && !c.airborne) {
      const to = near(goal, 60, 200); dist = Math.hypot(to.x - goal.x, to.z - goal.z); given = left = Math.max(16, Math.min(110, dist / 9 * 1.25 + 8)); carrying = true; goal = to; c.vx *= 0.3; c.vz *= 0.3; id++;
      V.rider = RIDERS[(seed + id) % 5]; R.riding = true; rig.ride.fetching = 0; rig.events.emit('pickup', { count: 1 }); wait(6.5, true); rig.events.emit('answer', { ok: true, what: 'place' }); V.read('Take me to the bakery, please!', '¡Lléveme a la panadería, por favor!', 'rider', 3, 1.5); rig.events.emit('destination', { place: 'x', seconds: 2 });
      rig.ride.target = goal; rig.ride.fare = id;
    }
    if (Math.hypot(c.x - x0, c.z - z0) > 3) { x0 = c.x; z0 = c.z; stuck = 0; } else if ((stuck += DT) > 9) { const q = W.nearestNode(c.x, c.z); rig.put(q.x, q.z, 0, 0); stuck = 0; }
  }
  wait(4);
  return { V, log, cuts, told, fares, minutes: clock / 60, drive: drive / 60 };
}

async function logica() {
  const S = await load('work'), M = S.m.voices, E = S.m.events, L = S.m.voiceLines, ES = S.m.voiceEs.VOICE_ES, by = Object.fromEntries(L.VOICE_LINES.map((l) => [l.id, l]));
  console.log('Lógica de las voces');
  ok(L.VOICE_LINES.every((l) => ES[l.id] && LEN[l.id]) && Object.keys(ES).every((i) => by[i]), `${L.VOICE_LINES.length} frases, todas con grabación y con su español`);

  // 1. every kind of event, on its own, with somebody aboard
  const D = { nearMiss: { side: 1, speed: 18, combo: 1 }, crash: { what: 'wall', speed: 8 }, crashHard: { what: 'wall', speed: 20 }, scrape: { side: 1, speed: 12 }, drift: { side: 1, speed: 15 }, driftEnd: { seconds: 1.2, push: 5 }, jump: { speed: 20, vy: 6, ramp: true }, bigAir: { seconds: 0.9, height: 3 }, land: { strength: 1, air: 1, height: 3 }, boost: { kind: 'turbo', speed: 20 }, brake: { speed: 20 }, oncoming: { seconds: 2 }, offRoad: { seconds: 1, where: 'beach' }, lightNear: { metres: 20 }, redStop: {}, redLight: { speed: 12 }, personNear: { metres: 8, side: 1 }, dodge: { side: 1 }, stuck: {}, horn: {}, wrongWay: { metres: 90 }, wrongTurn: { asked: 'left', metres: 80 }, rightTurn: { side: 1 }, shortcut: { saved: 20 }, almostThere: { metres: 40, left: 20, place: 'x' }, greeting: { metres: 20 }, pickup: { count: 1 }, destination: { place: 'x', seconds: 2 }, setOff: { place: 'x', seconds: 40 }, answer: { ok: true, what: 'place' }, timeLow: { left: 9, last: false }, arriveFast: { fare: 30, tip: 20, left: 30 }, arriveOk: { fare: 30, tip: 9, left: 12 }, arriveLate: { fare: 30, tip: 1, left: 2 }, tooLate: {}, tip: { tip: 20 }, noTip: { tip: 1 }, goodbye: { happy: true }, idleChat: { quiet: 9 }, comboUp: { label: 'x', count: 5 }, comboLost: { count: 4, why: 'time' }, relief: { fear: 0.8 } };
  const table = [], wrong = [], N = 300;
  for (const type in D) {
    const c = { frase: 0, sonido: 0, nada: 0, contesta: 0, min: 9, max: 0 };
    for (let i = 0; i < N; i++) {
      const ev = new E.TaxiEvents(), R = new S.m.reactions.Reactions(ev), { V, log } = stage(S, i * 31 + 1); R.riding = !/^greeting$/.test(type); V.rider = RIDERS[i % 5]; R.on('*', (e) => V.hear(e)); R.mood.fear = (i % 7) / 8; R.mood.fun = (i % 5) / 6;
      for (let t = 0; t < 30; t += DT) V.update(t); ev.time = 30; ev.emit(type, D[type]); for (let t = 30; t < 40; t += DT) V.update(t);
      const f = log[0]?.take; if (!f) { c.nada++; continue; } if (f.text) c.frase++; else c.sonido++; if (log[1]) c.contesta++;
      const late = log[0].t0 - 30; c.min = Math.min(c.min, late); c.max = Math.max(c.max, late);
      for (const l of log) { const k = l.take; if (k.text && (by[k.id]?.event !== E.voiceFor(type) || by[k.id].text !== k.text || ES[k.id] !== k.es)) wrong.push(`${type}→${k.id}`); if (k.id && k.id.split('-')[0] !== (k.text ? { driver: 'drv', elegant: 'elg', eager: 'egr', business: 'biz', tourist: 'tur', grandpa: 'gpa' }[k.persona] : k.persona)) wrong.push(`${k.id} con la voz de ${k.persona}`); }
    }
    table.push([type, c]);
  }
  const P = M.RULES, silentTypes = Object.keys(D).filter((t) => !P[t]);
  for (const [t, c] of table) if (arg('list', false)) console.log(`     ${t.padEnd(12)} frase ${String(Math.round(c.frase / N * 100)).padStart(3)} %  sonido ${String(Math.round(c.sonido / N * 100)).padStart(3)} %  nada ${String(Math.round(c.nada / N * 100)).padStart(3)} %  contesta el otro ${Math.round(c.contesta / N * 100)} %`);
  ok(!wrong.length, `cada evento dice frases de su clase, con la voz de su persona y su subtítulo ${[...new Set(wrong)].slice(0, 5)}`);
  ok(table.every(([t, c]) => (P[t] ? c.frase + c.sonido > 0 : c.nada === N)), `${table.length - silentTypes.length} eventos con reacción; sin voz a propósito: ${silentTypes.join(', ')}`);
  ok(table.filter(([t]) => /^(crashHard|arrive|timeLow|wrongWay|redLight)/.test(t)).every(([, c]) => c.frase / N > 0.8), 'lo importante casi siempre se dice (choque fuerte, llegada, poco tiempo, contravía, semáforo)');
  ok(table.filter(([t]) => /^(nearMiss|drift|boost|land|comboUp|rightTurn)$/.test(t)).every(([, c]) => c.nada / N > 0.25), 'lo frecuente queda a menudo en silencio');
  const quick = table.filter(([, c]) => c.frase + c.sonido).map(([t, c]) => [t, c.min, c.max]); ok(quick.every(([t, a, b]) => a >= 0.14 && b <= 0.38), `tardan ${Math.min(...quick.map((q) => q[1])).toFixed(2)}–${Math.max(...quick.map((q) => q[2])).toFixed(2)} s en reaccionar`);

  // 2. a knock cuts a chat short, a chat cuts nothing
  let cut = 0, tried = 0, rude = 0;
  for (let i = 0; i < 200; i++) {
    const ev = new E.TaxiEvents(), R = new S.m.reactions.Reactions(ev), { V, log } = stage(S, i * 17 + 3); R.riding = true; V.rider = RIDERS[i % 5]; R.on('*', (e) => V.hear(e)); let t = 0; const go = (s) => { for (const e = t + s; t < e; t += DT) { ev.time = t; V.update(t); } };
    go(30); ev.emit('idleChat', { quiet: 9 }); go(0.7); if (!log.length || log.at(-1).t1 !== null) continue; tried++; const said = log.length; ev.emit('crashHard', D.crashHard); if (log[said - 1].cut) cut++; go(0.6); const n = log.length; if (log.at(-1).take.event !== 'crashHard') continue; ev.emit('idleChat', { quiet: 9 }); ev.emit('land', D.land); go(0.2); if (log.length !== n || log[n - 1].cut) rude++;
  }
  ok(tried > 100 && cut === tried && !rude, `un choque corta la charla (${cut} de ${tried}) y nada menor corta un susto (${rude})`);

  // 3. hours on the road
  const rates = {}, every = [];
  for (const [kind, name] of [['paseo', 'paseo tranquilo'], ['normal', 'manejo movido'], ['loco', 'derrapes, turbo y saltos']]) {
    const all = [1, 2, 3, 4].map((s) => shift(S, kind, s, MIN)); every.push(...all);
    const mins = all.reduce((q, a) => q + a.minutes, 0), said = all.flatMap((a) => a.log), words = said.filter((l) => l.take.text && l.take.id).length, sounds = said.filter((l) => l.take.sound).length, ev = all.reduce((q, a) => q + a.told.filter((e) => P[e.type]).length, 0);
    rates[kind] = words / mins; const talk = said.reduce((q, l) => q + (l.t1 - l.t0), 0) / (mins * 60);
    console.log(`     ${name.padEnd(26)} ${(words / mins).toFixed(1)} frases/min, ${(sounds / mins).toFixed(1)} exclamaciones/min, alguien habla el ${(talk * 100).toFixed(0)} % del tiempo; ${(ev / mins).toFixed(0)} sucesos/min, ${(all.reduce((q, a) => q + a.fares, 0) / mins).toFixed(1)} entregas/min`);
  }
  ok(rates.paseo <= 6.5 && rates.normal >= 5 && rates.normal <= 9 && rates.loco >= 6 && rates.loco <= 9.5, `frases por minuto: ${Object.entries(rates).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
  let over = 0, soon = [], again = [], shuffle = [], worst = 0, cutBad = 0; const REST = M.REST, G = L.VOICE_COOLDOWN_GROUP;
  for (const a of every) {
    const last = {}, when = {}, seen = {};
    a.log.forEach((l, i) => {
      const n = a.log[i + 1]; if (n && l.t1 === null) over++; if (n && n.t0 < l.t1 - 1e-6) over++; if (n) worst = Math.max(worst, n.t0 - l.t1);
      const k = l.take; if (!k.id) return; if (last[k.id] !== undefined && k.text && l.t0 - last[k.id] < M.AGAIN - 0.01) again.push(k.id); last[k.id] = l.t0; if (!k.text) return;
      const g = G[E.voiceFor(k.event)], prev = a.log[i - 1], answer = prev && prev.take.event === k.event && prev.take.who !== k.who && l.t0 - prev.t1 < 0.7;
      if (!answer && when[g] !== undefined && l.t0 - when[g] < REST[g] - 0.01) soon.push(`${g} ${(l.t0 - when[g]).toFixed(1)} s`); when[g] = l.t1;
      const key = k.persona + by[k.id].event, all = L.VOICE_LINES.filter((q) => q.persona === k.persona && q.event === by[k.id].event).length; seen[key] ??= new Set(); if (seen[key].size >= all) seen[key].clear(); if (seen[key].has(k.id)) shuffle.push(k.id); seen[key].add(k.id);
    });
    // cut by a knock or a scare at that very moment, or small talk by something that matters
    for (const x of a.cuts) { const n = a.log[a.log.indexOf(x) + 1], why = a.told.some((e) => Math.abs(e.t - x.t1) < 0.02 && P[e.type]?.rank >= 4 && P[e.type].rank > x.take.rank); if (!why && !(x.take.rank <= 1 && n && n.t0 - x.t1 < 0.02 && n.take.rank >= 3)) cutBad++; }
  }
  const total = every.reduce((q, a) => q + a.log.length, 0);
  ok(!over, `nadie pisa a nadie: ${total} intervenciones en ${every.reduce((q, a) => q + a.minutes, 0).toFixed(0)} minutos, ${over} encima de otra`);
  ok(!soon.length, `los temas descansan ${soon.slice(0, 4)}`); ok(!again.length && !shuffle.length, `ninguna frase vuelve antes de ${M.AGAIN} s ni antes que sus hermanas ${[...again, ...shuffle].slice(0, 4)}`);
  ok(!cutBad, `los cortes son siempre por algo más importante (${every.reduce((q, a) => q + a.cuts.length, 0)} cortes)`); ok(worst < 75, `silencio más largo: ${worst.toFixed(0)} s`);

  // 4. muted: the words are still shown, long enough to be read, and nobody gasps
  const q = shift(S, 'loco', 9, 4, { silent: true }), slow = q.log.filter((l) => l.take.id && !l.cut && l.t1 !== null && l.t1 - l.t0 < 0.9);
  ok(q.log.length > 5 && q.log.every((l) => l.take.text) && !slow.length, `sin voces: ${q.log.length} subtítulos, ninguna exclamación, todos con tiempo de leerse`);
  if (arg('list', false)) for (const l of every[8].log.slice(0, 40)) console.log(`     ${l.t0.toFixed(1).padStart(6)}  ${l.take.persona.padEnd(8)} ${String(l.take.event).padEnd(10)} ${l.take.text || '(' + l.take.sound + ')'}${l.cut ? ' —' : ''}`);
}

export { logica, ok, LEN };
if (process.argv[1]?.endsWith('test-taxi-voices.mjs')) {
  if (!PART || PART === 'logica') await logica();
  if (!PART || PART === 'navegador') await (await import('./da-world-tools/taxi-voices-browser.mjs')).default({ ok, launch, serve, DIR, PORT, MAN });
  console.log(`${pass} bien, ${fail} mal`); process.exitCode = fail ? 1 : 0;
}
