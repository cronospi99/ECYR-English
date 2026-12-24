/**
 * "Where Is It?" · personas — mide a cada personaje una vez y guarda el resultado para colocarlos sin cargar mallas:
 *   src/features/whereisit/people/bodies.json
 *   · env[personaje][clip]: silueta del cuerpo ENTERO (brazos incluidos) en TODO el clip, por rodajas de 10 cm y 16
 *     direcciones (cm, base64). También con la cabeza girada a los lados.
 *   · seats[escena|mueble|plaza][personaje]: cómo se sienta ahí de verdad (z, bajada de cadera, pies): probado con la
 *     malla contra el mueble y todo lo que tiene alrededor. Quien no cabe bien no aparece.
 * Uso: node scripts/test-where-is-it-people-bake.mjs [--seats]   (--seats: solo los asientos, si los modelos no cambiaron; al cambiar people/scenes.ts, people/seat.ts o los modelos)
 */
import fs from 'node:fs';
import path from 'node:path';
import { CATALOG, ROOT, jiti, newCharacter, poseAt, skinned, template } from './test-where-is-it-people-lib.mjs';
import { deepest, shape } from './test-where-is-it-people-geo.mjs';

const { peopleScene, PEOPLE_ROOMS } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/scenes.ts'));
const { buildSolids, DX, DZ, DIRS, SLAB, SLABS } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/solids.ts'));
const { SeatPose } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/seat.ts'));
const { CLIPS, LOOK_MAX } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/bodies.ts'));
const OUT = path.join(ROOT, 'src/features/whereisit/people/bodies.json');

const blank = () => new Float32Array(SLABS * DIRS).fill(-Infinity);
function grow(env, pts) {
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i], y = pts[i + 1], z = pts[i + 2], s = Math.max(0, Math.min(SLABS - 1, Math.floor(y / SLAB)));
    for (let k = 0; k < DIRS; k++) { const q = x * DX[k] + z * DZ[k]; if (q > env[s * DIRS + k]) env[s * DIRS + k] = q; }
  }
}
const pack = (env) => Buffer.from(Int8Array.from(env, (v) => (v === -Infinity ? -128 : Math.max(-127, Math.min(127, Math.ceil(v * 100))))).buffer).toString('base64');
/** Turns the head as Character.lookYaw does, and back. */
function look(c, a) {
  c.lookGoal = a; c.lookCur = a; c.lookSaved = null; c.applyLook(0); c.root.updateMatrixWorld(true);
  return () => { if (c.lookSaved) { c.neck.quaternion.copy(c.lookSaved[0]); c.head.quaternion.copy(c.lookSaved[1]); } c.lookSaved = null; c.lookGoal = c.lookCur = 0; };
}

const old = process.argv.includes('--seats') && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const only = process.env.IDS?.split(',');
const env = {}, seats = {};
const scenes = PEOPLE_ROOMS.map((id) => { const s = peopleScene(id), so = buildSolids(s); return { s, shapes: so.near.map(shape) }; });
const cast = CATALOG.map((c) => c.id).filter((i) => !only || only.includes(i));
const t0 = Date.now();
for (const id of cast) {
  const c = newCharacter(await template(id));
  env[id] = {};
  if (old) env[id] = { ...old.env[id] };
  else for (const clip of only ? [] : CLIPS) {
    const dur = c.template.clips.get(clip)?.duration;
    if (!dur) continue;
    const e = blank(), n = Math.max(16, Math.round(dur * 4));
    for (let k = 0; k < n; k++) {
      poseAt(c, clip, (dur * k) / n);
      grow(e, skinned(c, { lod: 0 }));
      if (k % 4 === 0) for (const a of [-LOOK_MAX, LOOK_MAX]) { const undo = look(c, a); grow(e, skinned(c, { lod: 0 })); undo(); }
    }
    env[id][clip] = pack(e);
  }
  // ---- seats
  if (id === 'medical-male-01') continue; // his long coat would go through any seat
  const sp = new SeatPose(c, { drop: 0, push: 0 });
  const pose = (clip, t) => { sp.before(); poseAt(c, clip, t); sp.after(); c.root.updateMatrixWorld(true); };
  // underside of the hips in the clip itself
  poseAt(c, 'sit', 0.5);
  const raw = skinned(c, { dense: true });
  let under = 9, back = 9;
  for (let i = 0; i < raw.length; i += 3) { if (Math.abs(raw[i]) < 0.17 && raw[i + 2] > -0.1 && raw[i + 2] < 0.08 && raw[i + 1] > 0.3) under = Math.min(under, raw[i + 1]); if (raw[i + 1] > 0.7) back = Math.min(back, raw[i + 2]); }
  const drops = new Map(); // drop (cm) → clouds of a few instants
  const clouds = (dropCm) => {
    let v = drops.get(dropCm);
    if (!v) { sp.fit = { drop: dropCm / 100, push: 0 }; v = [0.3, 4.1, 7.7].map((t) => { pose('sit', t); return skinned(c, { dense: true }); }); drops.set(dropCm, v); }
    return v;
  };
  // the hips' underside alone, to know that the person really rests on the seat
  const hips = (p) => { const o = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.2 && p[i + 2] > -0.16 && p[i + 2] < 0.14 && p[i + 1] > 0.3 && p[i + 1] < 0.75) o.push(p[i], p[i + 1], p[i + 2]); return Float32Array.from(o); };
  const sitEnv = blank();
  let anySeat = false;
  for (const { s, shapes } of scenes) {
    if (!s.cast.includes(id)) continue;
    for (const f of s.world.frames) {
      const info = s.info[f.id];
      if (!info.seats) continue;
      if (info.sit === 'adult' && CATALOG.find((x) => x.id === id).child) continue;
      const own = shapes.filter((x) => x.tag === f.id);
      info.seats.forEach((dx, si) => {
        const x = (f.x0 + f.x1) / 2 + dx;
        // surface of the seat in the middle of this place (highest point under the thighs)
        let best = null;
        const front = f.type === 'busstop' ? f.zb + 0.6 : f.zf;
        for (let gap = 0.62; gap >= 0.14 && !best; gap -= 0.02) { // hips' distance to the front edge: as far back as the back rest lets them
          const z = front - gap;
          // the lowest the body can go there without sinking more than 1.6 cm into the cushion
          for (let up = -30; up <= 12; up++) {
            const dropCm = -up; // positive = down
            const cl = clouds(dropCm);
            const d = deepest(cl[0], own, x, 0, z, 0.016);
            if (d.d > 0.016) continue;
            // is it really resting on it? the hips' underside must touch the seat: 2 cm lower and it sinks
            if (up === -30 || !deepest(hips(clouds(dropCm + 2)[0]), own, x, 0, z).d) break;
            best = { z, drop: dropCm / 100 };
            break;
          }
        }
        if (!best) return;
        sp.fit = { drop: best.drop, push: 0 };
        // whole clip, everything around, and the feet on the floor
        let worst = { d: 0 }, foot = 9;
        const clips = [];
        for (const clip of ['sit', 'sitLook']) {
          const dur = c.template.clips.get(clip).duration;
          let w = { d: 0 };
          const e = blank();
          for (let k = 0; k < 20; k++) {
            pose(clip, (dur * k) / 20);
            const p = skinned(c, { dense: true });
            const d = deepest(p, shapes, x, 0, best.z);
            if (d.d > w.d) w = d;
            for (let i = 1; i < p.length; i += 3) if (p[i] < foot) foot = p[i];
            grow(e, p);
          }
          if (w.d <= 0.02) { clips.push(clip); for (let i = 0; i < e.length; i++) sitEnv[i] = Math.max(sitEnv[i], e[i]); anySeat = true; }
          if (w.d > worst.d) worst = { ...w, clip };
        }
        const line = `${s.id}|${f.id}|${si} ${id.padEnd(22)} z ${(front - best.z).toFixed(2)} baja ${best.drop.toFixed(2)} máx ${(worst.d * 100).toFixed(1)} cm ${worst.tag ?? ''} ${worst.clip ?? ''} pies ${(foot * 100).toFixed(1)}`;
        if (!clips.includes('sit') || Math.abs(foot) > 0.015) { console.log('  NO  ', line); return; }
        if (process.env.V) console.log('  sí  ', line);
        (seats[`${s.id}|${f.id}|${si}`] ??= {})[id] = [+best.z.toFixed(3), +best.drop.toFixed(3), clips.length === 2 ? 1 : 0];
      });
    }
  }
  if (anySeat) env[id].seat = pack(sitEnv);
  console.log(id, `bajo ${under.toFixed(2)} espalda ${back.toFixed(2)}`, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
if (only) { console.log(JSON.stringify(seats).slice(0, 600)); process.exit(); }
fs.writeFileSync(OUT, JSON.stringify({ env, seats }));
console.log('→', OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'KB');
for (const [k, v] of Object.entries(seats)) console.log(k, Object.keys(v).length, Object.keys(v).join(' '));
