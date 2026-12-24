/**
 * "Where Is It?" · personas — mide a cada personaje una vez y guarda el resultado para colocarlos sin cargar mallas:
 *   src/features/whereisit/people/bodies.json
 *   · env[personaje][clip]: silueta del cuerpo ENTERO (brazos incluidos) en TODO el clip, por rodajas de 10 cm y 16
 *     direcciones (cm, base64). También con la cabeza girada a los lados.
 *   · sole[personaje]: cuánto se hunde la suela del modelo bajo su propio suelo (se corrige al colocarlo).
 *   · seats[escena|mueble|plaza][personaje]: cómo se sienta ahí de verdad (z, bajada de cadera, pies): probado con la
 *     malla (la completa y la ligera) contra el mueble y todo lo que tiene alrededor, sin que un brazo entre en nada. Quien no cabe bien no aparece.
 * Uso: node scripts/test-where-is-it-people-bake.mjs [--seats | --clips=wave,clap]
   (--seats: solo los asientos, repartible en procesos con IDS=a,b ROOMS=sala,sala PART=archivo y luego --merge=archivo,archivo; --clips: solo esas siluetas, si los modelos no cambiaron. Al cambiar people/scenes.ts, people/seat.ts o los modelos)
 */
import fs from 'node:fs';
import path from 'node:path';
import { CATALOG, ROOT, jiti, newCharacter, partsOf, poseAt, skinned, template } from './test-where-is-it-people-lib.mjs';
import { deepest, shape } from './test-where-is-it-people-geo.mjs';

const { peopleScene, PEOPLE_ROOMS } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/scenes.ts'));
const { buildSolids, flatsOf, groundAt, DX, DZ, DIRS, SLAB, SLABS } = await jiti.import(path.join(ROOT, 'src/features/whereisit/people/solids.ts'));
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

const part = process.argv.find((a) => a.startsWith('--clips='))?.slice(8).split(',') ?? null;
const old = (part || process.argv.includes('--seats')) && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
const only = process.env.IDS?.split(',');
const env = {}, seats = {}, sole = {};
if (process.argv.some((a) => a.startsWith('--merge='))) {
  // joins the seats baked in several processes (IDS=… PART=file … --seats) into bodies.json
  const now = JSON.parse(fs.readFileSync(OUT, 'utf8')), got = process.argv.find((a) => a.startsWith('--merge=')).slice(8).split(',').map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  const all = {}, widest = (a, b) => { const A = Buffer.from(a, 'base64'), B = Buffer.from(b, 'base64'); return Buffer.from(Int8Array.from(A, (_, i) => Math.max(A.readInt8(i), B.readInt8(i))).buffer).toString('base64'); };
  // people and places baked again replace what they had there; the rest stays
  for (const [k, v] of Object.entries(now.seats)) all[k] = Object.fromEntries(Object.entries(v).filter(([id]) => !got.some((q) => q.env[id] && (!q.rooms || q.rooms.includes(k.split('|')[0])))));
  for (const q of got) for (const [k, v] of Object.entries(q.seats)) all[k] = { ...all[k], ...v };
  for (const q of got) for (const [id, e] of Object.entries(q.env)) if (e.seat) now.env[id].seat = q.rooms && now.env[id].seat ? widest(now.env[id].seat, e.seat) : e.seat;
  const order = [...new Set([...Object.keys(now.seats), ...Object.keys(all)])].filter((k) => all[k] && Object.keys(all[k]).length);
  now.seats = Object.fromEntries(order.map((k) => [k, all[k]]));
  fs.writeFileSync(OUT, JSON.stringify(now));
  for (const [k, v] of Object.entries(now.seats)) console.log(k, Object.keys(v).length, Object.keys(v).join(' '));
  process.exit();
}
const scenes = PEOPLE_ROOMS.filter((id) => !process.env.ROOMS || process.env.ROOMS.split(',').includes(id)).map((id) => { const s = peopleScene(id), so = buildSolids(s); return { s, shapes: so.near.map(shape), flats: flatsOf(so.all) }; });
const cast = CATALOG.map((c) => c.id).filter((i) => !only || only.includes(i));
const t0 = Date.now();
for (const id of cast) {
  const c = newCharacter(await template(id));
  env[id] = {};
  // how far the soles of the model are under its own floor (a couple of them sink one centimetre)
  let low = 9;
  for (const clip of ['idle', 'wait', 'listen']) for (const t of [0.5, 3, 6]) { poseAt(c, clip, t); const p = skinned(c, { lod: 0 }); for (let i = 1; i < p.length; i += 3) if (p[i] < low) low = p[i]; }
  sole[id] = +low.toFixed(4);
  if (old) env[id] = { ...old.env[id] };
  if (!old || part) for (const clip of only ? [] : part ?? CLIPS) {
    const dur = c.template.clips.get(clip)?.duration;
    if (!dur) continue;
    const e = blank(), n = Math.max(16, Math.round(dur * (['wave', 'clap', 'laugh'].includes(clip) ? 10 : 5)));
    for (let k = 0; k < n; k++) {
      poseAt(c, clip, (dur * k) / n);
      grow(e, skinned(c, { lod: 0 }));
      if (k % 4 === 0) for (const a of [-LOOK_MAX, LOOK_MAX]) { const undo = look(c, a); grow(e, skinned(c, { lod: 0 })); undo(); }
    }
    env[id][clip] = pack(e);
  }
  // ---- seats
  if (part) continue;
  if (id === 'medical-male-01') continue; // his long coat would go through any seat
  const sp = new SeatPose(c, { drop: 0, push: 0 });
  // same order as the game: clip, head turned (it moves the shoulders of these skeletons), and only then the seat
  const pose = (clip, t, yaw = 0) => { sp.clear(); poseAt(c, clip, t); const undo = yaw ? look(c, yaw) : null; sp.after(); c.root.updateMatrixWorld(true); return () => { sp.clear(); undo?.(); }; };
  // both models of the character, the full one and the light one of phones; arms and hands apart (they never sink in)
  const parts = [...partsOf(c), ...partsOf(c, { lod: 1 })], hard = parts.map((q) => q === 'brazos' || q === 'manos');
  const both = () => { const a = skinned(c, { dense: true }), b = skinned(c, { lod: 1, dense: true }), o = new Float32Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
  const armsOf = (p) => { const o = []; for (let i = 0; i < hard.length; i++) if (hard[i]) o.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); return Float32Array.from(o); };
  const BODY = 0.02, ARMS = 0.003;
  // underside of the hips in the clip itself
  poseAt(c, 'sit', 0.5);
  const raw = skinned(c, { dense: true });
  let under = 9, back = 9;
  for (let i = 0; i < raw.length; i += 3) { if (Math.abs(raw[i]) < 0.17 && raw[i + 2] > -0.1 && raw[i + 2] < 0.08 && raw[i + 1] > 0.3) under = Math.min(under, raw[i + 1]); if (raw[i + 1] > 0.7) back = Math.min(back, raw[i + 2]); }
  const arms = new Map(), drops = new Map(); // drop (cm) + push → cloud of one instant
  const cloud = (dropCm, push) => {
    const k = `${dropCm}|${push}`;
    let v = drops.get(k);
    if (!v) { sp.fit = { drop: dropCm / 100, push }; pose('sit', 0.3); v = both(); drops.set(k, v); arms.set(v, armsOf(v)); }
    return v;
  };
  // the hips' underside alone, to know that the person really rests on the seat
  const hips = (p) => { const o = []; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < 0.2 && p[i + 2] > -0.16 && p[i + 2] < 0.14 && p[i + 1] > 0.3 && p[i + 1] < 0.75) o.push(p[i], p[i + 1], p[i + 2]); return Float32Array.from(o); };
  const sitEnv = blank();
  let anySeat = false;
  for (const { s, shapes, flats } of scenes) {
    if (!s.cast.includes(id)) continue;
    for (const f of s.world.frames) {
      const info = s.info[f.id];
      if (!info.seats) continue;
      if (info.sit === 'adult' && CATALOG.find((x) => x.id === id).child) continue;
      const own = shapes.filter((x) => x.tag === f.id);
      info.seats.forEach((dx, si) => {
        const cx = (f.x0 + f.x1) / 2 + dx, front = f.type === 'busstop' ? f.zb + 0.65 : f.zf;
        const want = Math.round((under - f.top) * 100); // where the hips should end up
        // places to try: a few centimetres aside, feet more or less forward, hips as far back as the back rest lets them
        const tries = [];
        for (const shift of [0, 0.03, -0.03, 0.06, -0.06]) for (const push of [0, 0.08, 0.16, 0.24]) {
          let hits = 0;
          for (let gap = 0.6; gap >= 0.14 && hits < 5; gap -= 0.02) {
            const x = cx + shift, z = front - gap;
            // the lowest the body can go there without sinking more than 1.6 cm into the cushion
            for (let drop = want + 9; drop >= want - 4; drop--) {
              const q = cloud(drop, push);
              if (deepest(q, own, x, 0, z, 0.016).d > 0.016) continue;
              // is it really resting on it? the hips' underside must touch the seat: 2 cm lower and it sinks
              if (drop < want + 9 && deepest(hips(cloud(drop + 2, push)), own, x, 0, z).d && deepest(arms.get(q), own, x, 0, z, ARMS).d <= ARMS) { hits++; tries.push({ x, z, drop: drop / 100, push, shift, gap, score: gap - push * 0.6 - Math.abs(shift) * 1.2 }); }
              break;
            }
          }
        }
        if (!tries.length) { if (process.env.V) console.log('  nada', `${s.id}|${f.id}|${si}`, id); return; }
        tries.sort((p, q) => q.score - p.score);
        // the first place where the whole clip fits: everything around, the head turned to both sides, the feet on the floor
        let best = tries[0], worst = { d: 0 }, foot = 9, clips = [];
        for (const t of tries.slice(0, 24)) {
          // the feet rest on whatever is in front of the seat (a rug)
          const [lo, hi] = groundAt(flats, t.x, t.z + 0.3 + t.push), lift = (lo + hi) / 2;
          if (hi - lo >= 0.013) continue;
          sp.fit = { drop: t.drop, push: t.push, lift };
          const w = { d: 0 }, got = [], es = [];
          let f0 = 9;
          for (const clip of ['sit', 'sitLook']) {
            const dur = c.template.clips.get(clip).duration, e = blank();
            let fits = true;
            // a rough pass first, then the rest of the clip
            for (const k of [0, 7, 13, 3, 10, 17, 1, 5, 9, 12, 15, 19, 2, 4, 6, 8, 11, 14, 16, 18]) {
              for (const yaw of [0, -0.32, 0.32]) {
                const undo = pose(clip, (dur * k) / 20, yaw), p = both();
                undo();
                const d = deepest(p, shapes, t.x, 0, t.z, BODY), h = deepest(armsOf(p), shapes, t.x, 0, t.z, ARMS);
                if (d.d > BODY || h.d > ARMS) { fits = false; if (clip === 'sit') Object.assign(w, h.d > ARMS ? { d: h.d, tag: `brazo en ${h.tag}`, clip } : { d: d.d, tag: d.tag, clip }); break; }
                for (let i = 1; i < p.length; i += 3) if (p[i] < f0) f0 = p[i];
                grow(e, p);
              }
              if (!fits) break;
            }
            if (fits) { got.push(clip); es.push(e); }
            if (clip === 'sit' && !fits) break;
          }
          best = t; worst = w; foot = f0 - lift; clips = got;
          if (got.includes('sit') && Math.abs(f0 - lift) <= 0.013) { for (const e of es) for (let i = 0; i < e.length; i++) sitEnv[i] = Math.max(sitEnv[i], e[i]); anySeat = true; break; }
        }
        const line = `${s.id}|${f.id}|${si} ${id.padEnd(22)} z ${(front - best.z).toFixed(2)} baja ${best.drop.toFixed(2)} lado ${best.shift} pies +${best.push} máx ${(worst.d * 100).toFixed(1)} cm ${worst.tag ?? ''} ${worst.clip ?? ''} pies ${(foot * 100).toFixed(1)}`;
        if (!clips.includes('sit') || Math.abs(foot) > 0.013) { console.log('  NO  ', line); return; }
        if (process.env.V) console.log('  sí  ', line);
        (seats[`${s.id}|${f.id}|${si}`] ??= {})[id] = [+best.z.toFixed(3), +best.drop.toFixed(3), best.push, clips.length === 2 ? 1 : 0, best.shift];
      });
    }
  }
  if (anySeat) env[id].seat = pack(sitEnv);
  console.log(id, `bajo ${under.toFixed(2)} espalda ${back.toFixed(2)}`, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
if (only) { if (process.env.PART) fs.writeFileSync(process.env.PART, JSON.stringify({ env, seats, rooms: process.env.ROOMS?.split(',') })); else console.log(JSON.stringify(seats).slice(0, 600)); process.exit(); }
fs.writeFileSync(OUT, JSON.stringify({ sole, env, seats: part ? old.seats : seats }));
console.log('→', OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'KB');
for (const [k, v] of Object.entries(seats)) console.log(k, Object.keys(v).length, Object.keys(v).join(' '));
