#!/usr/bin/env node
/**
 * "Where Is It?" · personas — CONTACTOS: el peor caso, en centímetros, de cada postura y de cada parte del cuerpo contra
 * los triángulos reales de los muebles, las paredes y el propio asiento. Más exhaustivo que la auditoría de rondas:
 *   · sentados: TODAS las combinaciones asiento × persona que el juego puede usar, no solo las que salieron en una ronda;
 *   · de pie: cada persona de muchas rondas, con su postura y con cada gesto que tiene permitido (saludar, aplaudir, reír);
 *   · brazos y manos: 0,6 cm como mucho también en su asiento (un reposabrazos no cede);
 *   · quien mira el teléfono, con el teléfono en la mano;
 *   · siempre con la cabeza al frente y girada a los dos lados (el juego la mueve en vivo por encima de la animación).
 * Límites: 0,5 cm contra cualquier mueble o pared; 3 cm en el propio asiento (el cojín cede) y nunca flotando sobre él.
 *
 * Uso: node scripts/test-where-is-it-people-contact.mjs [salas|all] [semillas]     LITE=1 = modelos ligeros (calidad media)
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, T, jiti, newCharacter, partsOf, poseAt, skinned, template } from './test-where-is-it-people-lib.mjs';
import { deepest, shape } from './test-where-is-it-people-geo.mjs';

const DIR = path.join(ROOT, 'src/features/whereisit/people');
const { peopleScene, PEOPLE_ROOMS } = await jiti.import(`${DIR}/scenes.ts`);
const { Planner, yawOf } = await jiti.import(`${DIR}/plan.ts`);
const { buildPeopleRound } = await jiti.import(`${DIR}/questions.ts`);
const { LOOK_MAX } = await jiti.import(`${DIR}/bodies.ts`);
const { SeatPose } = await jiti.import(`${DIR}/seat.ts`);
const { phoneInHand } = await jiti.import(`${DIR}/stage.ts`);
const { groundAt } = await jiti.import(`${DIR}/solids.ts`);
const { femaleOf } = await jiti.import(`${DIR}/rooms.ts`).catch(() => ({}));
const bodies = JSON.parse(fs.readFileSync(`${DIR}/bodies.json`, 'utf8'));
const rooms = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : PEOPLE_ROOMS;
const SEEDS = +(process.argv[3] ?? 5), LITE = !!process.env.LITE;

const chars = new Map();
async function charOf(id) {
  let c = chars.get(id);
  if (!c) { const ch = newCharacter(await template(id, LITE)); c = { ch, seat: new SeatPose(ch, { drop: 0, push: 0 }), parts: partsOf(ch), clouds: new Map() }; chars.set(id, c); }
  return c;
}
/** Head turned exactly as Character.lookYaw leaves it. */
function look(c, a) {
  if (!a) return () => {};
  c.lookGoal = a; c.lookCur = a; c.lookSaved = null; c.applyLook(0); c.root.updateMatrixWorld(true);
  return () => { if (c.lookSaved) { c.neck.quaternion.copy(c.lookSaved[0]); c.head.quaternion.copy(c.lookSaved[1]); } c.lookSaved = null; c.lookGoal = c.lookCur = 0; };
}
/** Outline of the phone (7 × 15 × 1 cm) as a cloud, where the hand holds it. */
const phoneBox = []; for (const x of [-0.036, 0, 0.036]) for (const y of [-0.075, -0.04, 0, 0.04, 0.075]) for (const z of [-0.006, 0.006]) phoneBox.push(new T.Vector3(x, y, z));
async function cloud(id, clip, frac, yaw, fit, phone = false) {
  const c = await charOf(id), k = `${clip}|${frac.toFixed(3)}|${yaw}|${phone}`;
  let v = fit ? null : c.clouds.get(k);
  if (v) return v;
  const t = frac * c.ch.template.clips.get(clip).duration;
  // same order as the game: clip, head, and only then the seat (turning the neck moves the shoulders of these skeletons)
  c.seat.clear();
  poseAt(c.ch, clip, t);
  const undo = look(c.ch, yaw);
  if (fit) { c.seat.fit = fit; c.seat.after(); c.ch.root.updateMatrixWorld(true); }
  v = skinned(c.ch, { dense: true });
  if (phone) {
    c.phone ??= phoneInHand(c.ch, new T.BufferGeometry(), new T.MeshBasicMaterial());
    poseAt(c.ch, clip, t); const back = look(c.ch, yaw);
    c.phone.updateWorldMatrix(true, false);
    const o = new Float32Array(v.length + phoneBox.length * 3), q = new T.Vector3(); o.set(v);
    phoneBox.forEach((p, i) => { q.copy(p).applyMatrix4(c.phone.matrixWorld); o.set([q.x, q.y, q.z], v.length + i * 3); });
    v = o; back();
  }
  c.seat.clear(); undo();
  if (!fit) c.clouds.set(k, v);
  return v;
}
const put = (pts, yaw, x, y, z) => { const cs = Math.cos(yaw), sn = Math.sin(yaw), o = new Float32Array(pts.length); for (let i = 0; i < pts.length; i += 3) { o[i] = pts[i] * cs + pts[i + 2] * sn + x; o[i + 1] = pts[i + 1] + y; o[i + 2] = -pts[i] * sn + pts[i + 2] * cs + z; } return o; };
/** Arms and hands never sink into anything, not even their own seat (armrests, the slats of a back). */
const HARD = new Set(['brazos', 'manos']);
const pick = (pts, parts, set) => { const o = []; for (let i = 0; i < parts.length; i++) if (set.has(parts[i])) o.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]); return Float32Array.from(o); };
const cm = (v) => (v * 100).toFixed(1);

let bad = 0;
const said = new Set();
const fail = (m) => { bad++; const k = m.replace(/[\d.]+ cm.*/, ''); if (!said.has(k) && said.size < 60) { said.add(k); console.log('  ✗', m); } };
const worst = (m, k, d, who) => { const o = m.get(k); if (!o || d > o.d) m.set(k, { d, who }); };
const byClip = new Map(), byPart = new Map(), seatPart = new Map(), all = { pen: 0, seat: 0, wall: 9, foot: 0 };

for (const id of rooms) {
  const t0 = Date.now(), s = peopleScene(id), pl = new Planner(s, bodies), shapes = pl.solids.near.map(shape), room = s.world.kind === 'room';
  const st = { combos: 0, pen: 0, seat: 0, seatWho: '', touch: 9, wall: 9, foot: 0, stand: 0, poses: 0 };
  const walls = (pts, who) => { if (!room) return; let m = 9; for (let i = 0; i < pts.length; i += 3) m = Math.min(m, pts[i + 2] - s.world.wallZ, s.world.side - Math.abs(pts[i])); st.wall = Math.min(st.wall, m); if (m < -0.005) fail(`${who}: ${cm(-m)} cm dentro de la pared`); };
  const others = (pts, set, parts, clip, who) => {
    const d = deepest(pts, set);
    st.poses++; st.pen = Math.max(st.pen, d.d);
    worst(byClip, clip, d.d, `${who} · ${d.tag || '-'}`);
    if (d.d > 0) worst(byPart, parts[d.index], d.d, `${who} · ${d.tag}`);
    if (d.d > 0.005) fail(`${who}: ${parts[d.index]} ${cm(d.d)} cm dentro de ${d.tag} (${clip})`);
  };
  // ---- every seat with everybody who may use it
  for (const [key, who] of Object.entries(bodies.seats).filter(([k]) => k.startsWith(`${id}|`))) {
    const [, fid, si] = key.split('|'), f = s.world.frames.find((q) => q.id === fid), mid = (f.x0 + f.x1) / 2 + s.info[fid].seats[+si];
    const own = shapes.filter((q) => q.tag === fid), rest = shapes.filter((q) => q.tag !== fid);
    for (const [pid, v] of Object.entries(who)) {
      if (!v) continue;
      st.combos++;
      const [z, drop, push, looks, aside = 0] = v, x = mid + aside, [lo, hi] = groundAt(pl.flats, x, z + 0.3 + push), ground = (lo + hi) / 2, name = `${id} ${fid}#${si} ${pid}`;
      const { parts } = await charOf(pid);
      let touch = 0, foot = 9;
      for (const clip of looks ? ['sit', 'sitLook'] : ['sit']) for (let k = 0; k < 6; k++) for (const yaw of [-0.32, 0, 0.32]) {
        const pts = put(await cloud(pid, clip, (k + 0.21) / 6, yaw, { drop, push, lift: ground }), 0, x, 0, z);
        others(pts, rest, parts, clip, name);
        const q = deepest(pts, own);
        touch = Math.max(touch, q.d);
        if (q.d > 0) worst(seatPart, parts[q.index], q.d, name);
        if (q.d > st.seat) { st.seat = q.d; st.seatWho = `${name}, ${parts[q.index]}`; }
        const hard = deepest(pick(pts, parts, HARD), own);
        if (hard.d > 0.006) fail(`${name}: brazo o mano ${cm(hard.d)} cm dentro de su asiento (${clip})`);
        if (q.d > 0.03) fail(`${name}: ${parts[q.index]} ${cm(q.d)} cm dentro de su asiento (${clip})`);
        walls(pts, name);
        for (let i = 1; i < pts.length; i += 3) if (pts[i] < foot) foot = pts[i];
      }
      st.touch = Math.min(st.touch, touch);
      if (touch < 0.001) fail(`${name}: no toca su asiento`);
      st.foot = Math.max(st.foot, Math.abs(foot - ground));
      if (Math.abs(foot - ground) > 0.015) fail(`${name}: pies a ${cm(foot - ground)} cm del suelo`);
    }
  }
  // ---- everybody standing in many rounds, with every gesture allowed there
  for (const lv of ['A1', 'A2', 'B1', 'B2']) for (let seed = 101; seed < 101 + SEEDS; seed++) {
    const r = buildPeopleRound(pl, lv, seed);
    for (const people of r.arrangements) for (const p of people) {
      if (p.seat) continue;
      st.stand++;
      const base = (await charOf(p.id)).parts, parts = p.clip === 'phone' ? [...base, ...phoneBox.map(() => 'teléfono')] : base, name = `${id} ${lv} #${seed} ${p.id}`;
      for (const clip of [p.clip, ...p.can]) for (let k = 0; k < 6; k++) for (const yaw of [0, ...(k % 2 ? [-LOOK_MAX, LOOK_MAX] : [])]) {
        const pts = put(await cloud(p.id, clip, (k + 0.63) / 6, yaw, null, p.clip === 'phone'), yawOf(p), p.x, p.y, p.z);
        others(pts, shapes, parts, clip, name);
        walls(pts, name);
      }
    }
  }
  all.pen = Math.max(all.pen, st.pen); all.seat = Math.max(all.seat, st.seat); all.wall = Math.min(all.wall, st.wall); all.foot = Math.max(all.foot, st.foot);
  console.log(`${id.padEnd(12)} ${st.combos} asiento×persona, ${st.stand} de pie, ${st.poses} instantes · contra muebles ${cm(st.pen)} cm · en su asiento ${cm(st.seat)} cm (${st.seatWho}), contacto ≥ ${cm(st.touch)} cm · pared más cercana ${room ? `${cm(st.wall)} cm` : '—'} · pies sentados ±${cm(st.foot)} cm · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
console.log('\npor postura (contra muebles ajenos):');
for (const [k, v] of [...byClip].sort()) console.log(`  ${k.padEnd(9)} ${cm(v.d)} cm${v.d > 0 ? `  ${v.who}` : ''}`);
console.log('por parte del cuerpo (contra muebles ajenos):', byPart.size ? '' : 'ninguna los toca');
for (const [k, v] of [...byPart].sort((a, b) => b[1].d - a[1].d)) console.log(`  ${k.padEnd(13)} ${cm(v.d)} cm  ${v.who}`);
console.log('por parte del cuerpo (en su propio asiento, punto más hundido):');
for (const [k, v] of [...seatPart].sort((a, b) => b[1].d - a[1].d)) console.log(`  ${k.padEnd(13)} ${cm(v.d)} cm  ${v.who}`);
console.log(bad ? `FALLOS: ${bad}` : 'TODO BIEN');
void femaleOf;
process.exit(bad ? 1 : 0);
