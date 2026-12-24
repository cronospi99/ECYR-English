#!/usr/bin/env node
/**
 * Impostor (videogame mode): maps you can really walk, unit challenges you can really solve, the rules, and whole
 * matches played by bots on a fast clock. Bundles the TypeScript sources with rolldown and runs them in Node.
 * npm run test:impostor
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis.window ?? { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
globalThis.location = globalThis.location ?? { pathname: '/', search: '', hostname: 'test', protocol: 'http:', origin: 'http://test', href: 'http://test/' };

// BUNDLE-START
const { build } = await import('rolldown');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecyr-impostor-'));
const entry = path.join(tmp, 'entry.ts');
const G = '@/features/impostor/game';
fs.writeFileSync(entry, `export * as E from '${G}/engine';
export { MAP_SPECS, mapOf } from '${G}/maps';
export * as U from '${G}/units';
export * as J from '${G}/jobs';
export { Bot, PACE } from '${G}/bots';
export { Relay } from '@/lib/relay';
export { missionDefs } from '${G}/missions';
`);
await build({
  input: entry, cwd: ROOT, resolve: { alias: { '@': path.join(ROOT, 'src') } }, platform: 'node',
  transform: { define: { 'import.meta.env': '{"DEV":false,"PROD":true}' } }, logLevel: 'silent',
  output: { file: path.join(tmp, 'out.mjs'), format: 'esm', codeSplitting: false },
});
const { E, MAP_SPECS, mapOf, U, J, Bot, PACE, Relay, missionDefs } = await import(pathToFileURL(path.join(tmp, 'out.mjs')).href);
// BUNDLE-END

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('  FAIL', msg); } };

/* ---------------------------------------------------------------- maps */
for (const s of MAP_SPECS) {
  const m = mapOf(s.id);
  const reach = (name, p, near) => { const f = m.nearestFree(p); ok(f && Math.hypot(f.x - p.x, f.y - p.y) <= near && Number.isFinite(m.walkDist(s.bell, p)), `${s.id}: ${name} cannot be reached`); };
  s.stations.forEach((t) => { reach(t.id, t, 30); ok(t.mission === 'errand' || missionDefs[t.mission], `${s.id}: ${t.id} has an unknown mission ${t.mission}`); ok(t.fits.every((f) => U.FORMATS[f]), `${s.id}: ${t.id} asks for an unknown challenge`); });
  ok(new Set(s.stations.map((t) => t.id)).size === s.stations.length, `${s.id}: repeated station ids`);
  s.vents.forEach((v) => { reach(v.id, v, 30); ok(m.roomAt(v.x, v.y)?.id === v.room || v.room === 'hall', `${s.id}: ${v.id} is not in ${v.room}`); v.links.forEach((l) => ok(s.vents.find((o) => o.id === l)?.links.includes(v.id), `${s.id}: vent ${v.id} → ${l} has no way back`)); });
  s.bookSpots.forEach((b, i) => reach(`book ${i}`, b, 40));
  ok(s.bookSpots.length >= 3, `${s.id}: needs 3 book spots`);
  reach('fuse box', s.fuse, 70); reach('router', s.router, 70); s.panels.forEach((p) => reach(`panel ${p.id}`, p, 70));
  for (const p of [s.fuse, s.router, ...s.panels]) ok(m.place(p.room).id === p.room, `${s.id}: repair point names an unknown room ${p.room}`);
  s.rooms.forEach((r) => { reach(r.id, m.dropPoint(r.id), 60); ok(m.roomAt(m.dropPoint(r.id).x, m.dropPoint(r.id).y)?.id === r.id, `${s.id}: ${r.id} drop point is outside`); ok(r.clue.length === 3 && r.clue.every((c) => c && !c.toLowerCase().includes(r.en.toLowerCase())), `${s.id}: ${r.id} clue missing or gives the name away`); });
  for (let i = 0; i < 20; i++) { const p = m.spawn(i, 20); ok(m.walkable(p.x, p.y), `${s.id}: spawn ${i} is blocked`); }
  /* a locked room never traps you in the wall, and opens again */
  for (const r of s.rooms) { const d = m.roomDoors(r.id)[0]; if (!d) continue; m.setClosed(m.roomDoors(r.id)); const q = m.move(d.x + d.w / 2, d.y + d.h / 2, 0, 0); ok(m.walkable(q.x, q.y), `${s.id}: stuck in the door of ${r.id}`); }
  m.setClosed([]);
}

/* ---------------------------------------------------------------- unit challenges */
const formats = Object.keys(U.FORMATS);
for (const lv of U.COURSE_LEVELS) {
  const pack = await U.loadPack(lv);
  ok(pack.length === U.UNIT_INDEX[lv].length && pack.length >= 10, `${lv}: units missing from the pack`);
  for (const u of pack) {
    const ref = U.refOf(lv, u.n);
    for (const f of formats) for (let draw = 0; draw < 6; draw++) {
      const c = U.makeChallenge(ref, f);
      ok(c && c.rounds.length, `${ref}: no challenge for ${f}`);
      for (const r of c?.rounds || []) {
        const bag = (a) => a.map(U.bare).sort().join('|');
        if (r.k === 'fix') {
          const fixed = [...r.words.slice(0, r.from), ...r.right, ...r.words.slice(r.to)].map(U.bare).join(' ');
          ok(fixed === r.full.split(' ').map(U.bare).join(' '), `${ref}: "${r.words.join(' ')}" does not become "${r.full}"`);
          ok(r.right.every((w) => r.tiles.some((t) => U.bare(t) === U.bare(w))), `${ref}: tiles missing for "${r.full}"`);
          ok(r.from < r.to || r.right.length, `${ref}: nothing to fix in "${r.words.join(' ')}"`);
          if (r.right.length === 1) ok(U.sameText(` ${r.right[0].toUpperCase()} `, r.right[0]) && U.sameText(r.right[0].replace("'", '’'), r.right[0]), `${ref}: typed answer not accepted for "${r.full}"`);
        }
        if (r.k === 'build') ok(bag(r.tiles) === bag(r.words), `${ref}: build tiles wrong`);
        if (r.k === 'listen') ok(r.words.every((w) => r.tiles.some((t) => U.bare(t) === U.bare(w))), `${ref}: listen tiles wrong`);
        if (r.k === 'match') ok(r.pairs.length === 4 && new Set(r.pairs.map((p) => p.def)).size === 4, `${ref}: match pairs repeated`);
        if (r.k === 'gap') ok(r.items.every((i) => r.bank.includes(i.term) && i.after !== undefined) && new Set(r.bank).size === r.bank.length, `${ref}: gap bank wrong`);
        if (r.k === 'spell') ok([...r.letters].sort().join('') === [...r.term].sort().join(''), `${ref}: letters of ${r.term}`);
        if (r.k === 'exam') ok(r.options.includes(r.answer) && r.options.length >= 3, `${ref}: exam answer missing`);
        if (r.k === 'judge' && !r.ok) ok(r.right && r.right !== r.text, `${ref}: mistake without its correction`);
        if (r.k === 'dialogue') ok(r.lines.length >= 4 && r.lines.every((x) => x.sp && x.line), `${ref}: broken dialogue`);
      }
    }
  }
}

/* ---------------------------------------------------------------- rules */
const look = { color: 1, hat: 'none', face: 'none', extra: 'none' };
const T0 = 1e9;
const newGame = (n, settings = {}) => {
  const s = E.createState('TEST');
  Object.assign(s.settings, settings);
  for (let i = 0; i < n; i++) E.hello(s, 'p' + i, 'P' + i, look, false, {}, T0);
  E.startGame(s, T0);
  E.tick(s, T0 + E.REVEAL_MS + 1);
  return s;
};
const crew = (s) => s.players.filter((p) => p.role === 'crew'), imps = (s) => s.players.filter((p) => p.role === 'impostor');
const posOf = (s, p) => Object.fromEntries(s.players.map((x) => [x.id, { ...p, dir: 1, moving: false }]));
{
  const now = T0 + 20000;
  for (const map of MAP_SPECS.map((m) => m.id)) for (const content of ['mix', 'unit', 'general']) {
    const s = newGame(8, { map, content, units: ['B1-3', 'B1-4'], level: 'B1', tasksPerPlayer: 5 });
    ok(s.phase === 'play' && imps(s).length === 1, `${map}: game does not start`);
    const jobs = s.players.flatMap((p) => p.tasks.map((t) => [t, p.jobs[t]]));
    ok(s.players.every((p) => p.tasks.length === 5 && new Set(p.tasks).size === 5), `${map}/${content}: wrong number of missions`);
    const unit = jobs.filter(([, j]) => j && !j.startsWith('errand'));
    ok(unit.every(([t, j]) => { const { kind, ref } = J.readJob(j); return mapOf(map).station(t).fits.includes(kind) && ['B1-3', 'B1-4'].includes(ref); }), `${map}/${content}: challenge outside the chosen units`);
    ok(content === 'general' ? unit.length === 0 : content === 'unit' ? unit.length === jobs.filter(([t]) => mapOf(map).station(t).mission !== 'errand').length : unit.length >= jobs.length * 0.4 && unit.length < jobs.length, `${map}/${content}: ${unit.length}/${jobs.length} unit missions`);
    ok(jobs.every(([t, j]) => mapOf(map).station(t).mission !== 'errand' || mapOf(map).room(J.readJob(j)?.ref)), `${map}: errand without a destination`);
  }
  /* somebody leaves: the class can still finish, and the balance is counted without them */
  const s = newGame(6); const [a, ...rest] = crew(s);
  rest.forEach((p) => p.tasks.forEach((t) => E.taskDone(s, p.id, t, now)));
  ok(s.phase === 'play', 'missions of a connected student count');
  E.disconnect(s, a.id, now); E.tick(s, now + 1000);
  ok(s.phase === 'end' && s.winner === 'crew' && s.winReason === 'tasks', 'a student who left blocks the mission victory');
  const g = newGame(6); E.disconnect(g, imps(g)[0].id, now); E.tick(g, now + 5000);
  ok(g.phase === 'play', 'a phone that blinks does not end the game');
  E.tick(g, now + E.GONE_MS + 1000);
  ok(g.phase === 'end' && g.winReason === 'impostorLeft', 'the game goes on without its impostor');
  const g2 = newGame(6); E.disconnect(g2, crew(g2)[0].id, now); E.hello(g2, crew(g2)[0].id, 'x', look, false, {}, now + 20000); E.tick(g2, now + 90000);
  ok(g2.phase === 'play' && crew(g2)[0].connected, 'coming back in time restores the player');
}
{
  const s = newGame(5), now = T0 + 20000, m = mapOf(s.settings.map);
  E.hello(s, 'late', 'Late', look, false, {}, T0 + 60000);
  const l = s.players.find((p) => p.id === 'late');
  ok(l.alive && l.role === 'crew' && l.tasks.length === s.settings.tasksPerPlayer, 'joining in the first minute gives you a part');
  E.hello(s, 'later', 'Later', look, false, {}, T0 + E.LATE_JOIN_MS + 60000);
  ok(!s.players.find((p) => p.id === 'later').alive, 'joining late means watching');
  /* sabotages */
  const imp = imps(s)[0].id, c = crew(s)[0].id, t = now + 60000;
  E.sabotage(s, c, 'wifi', t); ok(!s.sabotage, 'only the phone addict sabotages');
  E.sabotage(s, imp, 'nonsense', t); ok(!s.sabotage, 'unknown sabotage ignored');
  E.sabotage(s, imp, 'wifi', t); ok(s.sabotage?.kind === 'wifi', 'notification storm starts');
  E.fixWifi(s, c, posOf(s, m.spec.bell), t); ok(s.sabotage || Math.hypot(m.spec.bell.x - m.spec.router.x, m.spec.bell.y - m.spec.router.y) < 200, 'the router is fixed at the router only');
  E.fixWifi(s, c, posOf(s, m.spec.router), t); ok(!s.sabotage, 'the router ends the storm');
  const room = m.rooms.find((r) => m.roomDoors(r.id).length).id;
  E.doors(s, imp, room, t); ok(s.doors?.room === room && E.publicState(s, t).doors.msLeft > 0, 'a room can be locked');
  E.doors(s, imp, room, t + 100); E.tick(s, t + E.DOORS_MS + 10); ok(!s.doors, 'and it opens again');
  E.doors(s, imp, room, t + E.DOORS_MS + 1000); ok(!s.doors, 'locking has a pause');
  /* the alarm that nobody stops */
  E.sabotage(s, imp, 'alarm', t + 60000); E.tick(s, t + 60000 + E.ALARM_MS + 1);
  ok(s.phase === 'end' && s.winReason === 'alarm' && s.winner === 'impostor', 'the alarm wins the game');
}
{
  const s = newGame(6, { map: 'campus' }), now = T0 + 40000, m = mapOf('campus'), lib = m.rooms.find((r) => r.id === 'library');
  const at = { x: lib.r.x + lib.r.w / 2, y: lib.r.y + lib.r.h / 2 }, imp = imps(s)[0].id, [v, w] = crew(s);
  E.kill(s, imp, v.id, posOf(s, at), now); ok(!v.alive && s.bodies.length === 1, 'elimination');
  E.report(s, w.id, v.id, posOf(s, at), now + 1000);
  ok(s.phase === 'meeting' && s.meeting.room === 'library' && E.publicState(s, now + 1000).meeting.room === 'library', 'the meeting says where the body was');
  const alive = s.players.filter((p) => p.alive);
  alive.forEach((p, i) => { if (i < 2) E.ready(s, p.id, now + 3000); });
  E.tick(s, now + 10000); ok(s.meeting.stage === 'talk', 'two out of five cannot cut the discussion');
  alive.forEach((p) => E.ready(s, p.id, now + 4000));
  ok(s.meeting.stage === 'talk', 'there is always a moment to talk'); E.tick(s, now + 10000); ok(s.meeting.stage === 'vote', 'enough "ready" starts the vote');
}
{
  const s = newGame(5, { content: 'unit', units: ['B1-3'], level: 'B1' }), p = crew(s)[0], st = p.tasks.find((t) => p.jobs[t].startsWith && !p.jobs[t].startsWith('errand'));
  E.taskDone(s, p.id, st, T0 + 20000, [['B1-3:0', 1, 2], ['B1-9:0', 5, 5], ['B1-3:1', 99, 3], 'x', null]);
  ok(JSON.stringify(p.answers) === JSON.stringify({ 'B1-3:0': [1, 2], 'B1-3:1': [3, 3] }), `answers are cleaned: ${JSON.stringify(p.answers)}`);
  E.endGame(s, T0 + 30000); const r = E.publicState(s, T0 + 30000).review;
  ok(r.length === 2 && r[0].k === 'B1-3:0', 'the review starts with the hardest lesson');
}

/* ---------------------------------------------------------------- whole matches on a fast clock */
let now = 1.8e12, id = 1;
const q = new Map();
Date.now = () => now; performance.now = () => now - 1.8e12;
globalThis.setTimeout = (fn, ms = 0) => { q.set(id, { at: now + Math.max(0, ms || 0), fn, n: id }); return id++; };
globalThis.setInterval = (fn, ms) => { q.set(id, { at: now + ms, fn, every: ms, n: id }); return id++; };
globalThis.clearTimeout = globalThis.clearInterval = (i) => q.delete(i);
const run = (until) => { while (!until()) { let b = null, k = 0; for (const [i, v] of q) if (!b || v.at < b.at || (v.at === b.at && v.n < b.n)) { b = v; k = i; } if (!b) return; now = Math.max(now, b.at); if (b.every) b.at = now + b.every; else q.delete(k); b.n = id++; b.fn(); } };
PACE.mission = [18000, 38000];
let n = 0;
for (const [map, players, impostors] of [['campus', 8, 1], ['campus', 20, 3], ['airport', 12, 2], ['airport', 6, 1], ['academy', 5, 1], ['academy', 10, 2]]) {
  const code = 'DEMO' + n++, s = E.createState(code), pos = {}, r = new Relay(code, 'host', 'host');
  Object.assign(s.settings, { map, impostors });
  const send = (o) => o.forEach((x) => r.send(x.msg, x.to)), state = () => r.send({ k: 'state', s: E.publicState(s, now) });
  r.on((e) => {
    if (e.f === '_sys') return;
    const m = e.d, p = e.f;
    if (m.k === 'pos') { pos[p] = { x: m.x, y: m.y, dir: m.dir, moving: m.m, vent: m.v }; return; }
    const act = { hello: () => E.hello(s, p, m.name, m.look, false, {}, now), kill: () => E.kill(s, p, m.target, pos, now), report: () => E.report(s, p, m.body, pos, now), task: () => E.taskDone(s, p, m.station, now, m.r), vote: () => E.vote(s, p, m.target, now), chat: () => E.chat(s, p, m.text, now), sabotage: () => E.sabotage(s, p, m.kind, now), fixLights: () => E.fixLights(s, p, pos, now), fixWifi: () => E.fixWifi(s, p, pos, now), doors: () => E.doors(s, p, m.room, now), ready: () => E.ready(s, p, now), hold: () => E.hold(s, p, m.panel, m.on, pos, now) }[m.k];
    send(act?.() || []); state();
  });
  let beat = 0;
  setInterval(() => { const k = () => s.phase + s.meeting?.stage + !!s.sabotage + !!s.doors, a = k(), o = E.tick(s, now, pos); if (o.length || a !== k()) { send(o); state(); } else if (++beat % 8 === 0) state(); }, 250);
  const bots = Array.from({ length: players }, (_, i) => new Bot(code, 'bot-' + i, 'Bot' + i, { ...look, color: i % 16 }));
  run(() => s.players.length === players);
  const t0 = now, m = mapOf(map);
  send(E.startGame(s, now)); state();
  let inWall = 0, walked = 0;
  setInterval(() => { if (s.phase === 'play') for (const p of s.players) if (p.alive && pos[p.id]) { walked++; if (!m.walkable(pos[p.id].x, pos[p.id].y)) inWall++; } }, 1000);
  run(() => s.phase === 'end' || now - t0 > 40 * 60e3);
  const min = (now - t0) / 60e3;
  ok(s.phase === 'end' && s.winner && min > 0.5 && min < 25, `${map} ${players}p: match did not finish well (${s.phase}, ${s.winReason}, ${min.toFixed(1)} min)`);
  ok(walked > 30 && inWall / walked < 0.03, `${map} ${players}p: ${inWall}/${walked} positions inside walls`);
  ok(E.taskTotals(s).done > 0, `${map} ${players}p: nobody finished a mission`);
  console.log(`  ${map} · ${players} players, ${impostors} impostor(s): ${s.winner} (${s.winReason}) in ${min.toFixed(1)} min, missions ${E.taskTotals(s).done}/${E.taskTotals(s).total}`);
  bots.forEach((b) => b.stop()); r.close(); q.clear();
}

console.log(`impostor: ${pass} ok, ${fail} failed`);
process.exit(fail ? 1 : 0);
