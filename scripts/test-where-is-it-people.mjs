/**
 * "Where Is It?" · Buscar personas — AUDITORÍA de geometría y preguntas, en Node y con las mallas REALES.
 * Por cada escena × nivel × semilla arma la ronda tal como el juego y comprueba, persona por persona:
 *   · atravesar: vértices con piel (LOD0, con el centro de cada triángulo) en varios instantes de su animación, y de sus
 *     gestos permitidos, contra los triángulos reales de cada pieza y las paredes (≤ 0,5 cm, para que cuente
 *     hasta un tablero fino; en su propio asiento ≤ 3 cm: un cojín cede) y contra las demás personas (distancia entre mallas, nunca una dentro de otra);
 *   · pies: la suela a ≤ 1,5 cm del suelo que pisa;   · encuadre: todo el cuerpo dentro de la imagen;
 *   · visibilidad: dibujado triángulo a triángulo, ≥ 40 % del cuerpo y ≥ 75 % de la cabeza a la vista;
 *     nadie con solo los pies tapados por un mueble (parecería subido a él);
 *   · toque: separación en pantalla en un móvil de 390 px;
 *   · preguntas: 10 por ronda; en FIND solo una persona cumple; en WHERE 1 verdadera y 3 falsas sin discusión; inglés
 *     por gramática cerrada y por nivel. Ninguna pista de FIND nombra a quien se busca (salvo la primera de A1); la postura
 *     no delata la respuesta (nunca es la única con «sitting») y es la real; ningún lugar se dice dos veces en la ronda y
 *     la negación solo sale cuando sin ella habría más de una respuesta. Además, un segundo juez escrito aparte (meaning) con medidas simples: lo
 *     verdadero debe cumplirlo de sobra y ninguna opción falsa puede parecer cierta;
 *   · control: la misma comprobación debe pillar a una persona metida a propósito en un mueble y otra encima de otra.
 * Uso: node scripts/test-where-is-it-people.mjs [escena,…|all] [semillas] [primera semilla]
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, T, jiti, newCharacter, poseAt, skinned, template } from './test-where-is-it-people-lib.mjs';
import { deepest, shape } from './test-where-is-it-people-geo.mjs';

const DIR = path.join(ROOT, 'src/features/whereisit/people');
const { peopleScene, PEOPLE_ROOMS } = await jiti.import(`${DIR}/scenes.ts`);
const { Planner, yawOf } = await jiti.import(`${DIR}/plan.ts`);
const { buildPeopleRound, PEOPLE_ROUND } = await jiti.import(`${DIR}/questions.ts`);
const { Judge } = await jiti.import(`${DIR}/relations3d.ts`);
const { SeatPose } = await jiti.import(`${DIR}/seat.ts`);
const { project } = await jiti.import(path.join(ROOT, 'src/features/whereisit/gfx/layout.ts'));
const bodies = JSON.parse(fs.readFileSync(`${DIR}/bodies.json`, 'utf8'));

const ENGLISH = !!process.env.ENGLISH; // only the questions, without the geometry: fast
const rooms = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : PEOPLE_ROOMS;
const SEEDS = +(process.argv[3] ?? 6), FIRST = +(process.argv[4] ?? 1), LEVELS = (process.env.LEVELS ?? 'A1,A2,B1,B2').split(',');
let bad = 0;
const fail = (m) => { bad++; if (bad <= 60) console.log('  ✗', m); };
const W = 480, H = 300;

const chars = new Map();
async function charOf(id) {
  let c = chars.get(id);
  if (!c) { const ch = newCharacter(await template(id)); c = { ch, seat: null, clouds: new Map() }; chars.set(id, c); }
  return c;
}
/** Skinned cloud (root space, facing the player) of a clip at an instant; cached. */
async function cloud(p, clip, frac) {
  const c = await charOf(p.id), seat = clip === 'sit' || clip === 'sitLook';
  const k = `${clip}|${frac.toFixed(3)}|${seat ? `${p.drop}|${p.push}|${p.ground}` : ''}`;
  let v = c.clouds.get(k);
  if (v) return v;
  const dur = c.ch.template.clips.get(clip).duration;
  if (seat) {
    c.seat ??= new SeatPose(c.ch, { drop: 0, push: 0 });
    c.seat.fit = { drop: p.drop, push: p.push, lift: p.ground };
    c.seat.before(); poseAt(c.ch, clip, frac * dur); c.seat.after();
    c.ch.root.updateMatrixWorld(true);
  } else { c.seat?.clear(); poseAt(c.ch, clip, frac * dur); }
  v = skinned(c.ch, { dense: true });
  if (seat) c.seat.clear();
  c.clouds.set(k, v);
  return v;
}
const turned = (pts, p) => {
  const a = yawOf(p), cs = Math.cos(a), sn = Math.sin(a), o = new Float32Array(pts.length);
  for (let i = 0; i < pts.length; i += 3) { o[i] = pts[i] * cs + pts[i + 2] * sn + p.x; o[i + 1] = pts[i + 1] + p.y; o[i + 2] = -pts[i] * sn + pts[i + 2] * cs + p.z; }
  return o;
};
/** Smallest distance between two clouds (grid of 6 cm). */
function minDist(a, b) {
  const G = 0.06, m = new Map(), key = (x, y, z) => `${Math.floor(x / G)},${Math.floor(y / G)},${Math.floor(z / G)}`;
  let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
  for (let i = 0; i < b.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], b[i]); hi[k] = Math.max(hi[k], b[i]); }
  const near = [];
  for (let i = 0; i < a.length; i += 3) if (a[i] > lo[0] - G && a[i] < hi[0] + G && a[i + 1] > lo[1] - G && a[i + 1] < hi[1] + G && a[i + 2] > lo[2] - G && a[i + 2] < hi[2] + G) near.push(i);
  if (!near.length) return G;
  for (let i = 0; i < b.length; i += 3) { const k = key(b[i], b[i + 1], b[i + 2]); (m.get(k) ?? m.set(k, []).get(k)).push(i); }
  let best = G;
  for (const i of near) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    const l = m.get(key(a[i] + dx * G, a[i + 1] + dy * G, a[i + 2] + dz * G));
    if (l) for (const j of l) { const d = Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]); if (d < best) best = d; }
  }
  return best;
}
/** Depth picture of the scene, triangle by triangle. */
function raster(cam) {
  const z = new Float32Array(W * H).fill(Infinity);
  const tri = (A, B, C, hit) => {
    const a = project(cam, A), b = project(cam, B), c = project(cam, C);
    if (a.depth < 0.4 || b.depth < 0.4 || c.depth < 0.4) return;
    const ax = a.sx * W, ay = a.sy * H, bx = b.sx * W, by = b.sy * H, cx = c.sx * W, cy = c.sy * H, den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-9) return;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(W - 1, Math.max(ax, bx, cx)); x++) {
      const u = ((by - cy) * (x + 0.5 - cx) + (cx - bx) * (y + 0.5 - cy)) / den, v = ((cy - ay) * (x + 0.5 - cx) + (ax - cx) * (y + 0.5 - cy)) / den, w = 1 - u - v;
      if (u < 0 || v < 0 || w < 0) continue;
      hit(y * W + x, 1 / (u / a.depth + v / b.depth + w / c.depth));
    }
  };
  return { z, tri };
}
/** Picture of a person: splats of its dense cloud (≈ 1 cm apart), with the head apart. */
function figure(cam, pts, headY) {
  const px = new Map();
  for (let i = 0; i < pts.length; i += 3) {
    const q = project(cam, [pts[i], pts[i + 1], pts[i + 2]]), X = Math.floor(q.sx * W), Y = Math.floor(q.sy * H);
    const k = X < 0 || Y < 0 || X >= W || Y >= H ? -1 - i : Y * W + X;
    const o = px.get(k);
    if (!o || q.depth < o[0]) px.set(k, [q.depth, pts[i + 1] > headY]);
  }
  return px;
}

/** The same words judged again with plain measures, written apart from relations3d.ts: true, false or null (it depends). */
function meaning(s, P, i, c) {
  const p = P[i], R = 0.27, box = (id) => { if (id[0] === '@') { const q = P[+id.slice(1)]; return { x0: q.x - R, x1: q.x + R, zb: q.z - 0.2, zf: q.z + 0.2 }; } return s.world.frames.find((f) => f.id === id); };
  const b = c.a.length ? box(c.a[0]) : null, out = s.world.kind === 'room' ? 1 : 1.35, f = b && c.a[0][0] !== '@' ? b : null, info = f ? s.info[c.a[0]] : {};
  const gx = b ? Math.max(b.x0 - p.x, p.x - b.x1) - R : 0, gz = b ? Math.max(b.zb - p.z, p.z - b.zf) : 0, far = b ? Math.max(0, Math.hypot(Math.max(0, gx + R), Math.max(0, gz)) - R) : 0;
  const mine = p.seat === c.a[0], desk = p.seat && s.info[p.seat].seatOf === c.a[0], side = p.seat && s.info[p.seat].sideOf === c.a[0];
  switch (c.rel) {
    case 'on': return mine ? true : info.standOn ? gx < -R && gz < 0 : false;
    case 'talking': return p.partner === +c.a[0].slice(1);
    case 'at': return mine || desk || side || (f?.type === 'busstop' && far === 0) ? true : far > 1.2 * out ? false : gx < -R + 0.1 && p.z > b.zf ? true : null;
    case 'behind': return desk ? true : mine ? false : gx < -R + 0.1 && p.z < b.zb && b.zb - p.z < 1.4 * out ? true : p.z > b.zb + 0.25 || gx > 0.2 ? false : null;
    case 'in front of': return mine || desk ? false : gx < 0 && p.z > b.zf && p.z - b.zf < 2.6 ? true : p.z < b.zf - 0.25 || gx > 0.2 ? false : null;
    case 'left': case 'right': { const k = c.rel === 'left' ? -1 : 1, d = k * (p.x - (b.x0 + b.x1) / 2); return d > (b.x1 - b.x0) / 2 && gx < 1 * out ? true : d < 0.05 ? false : null; }
    case 'near': return mine || desk || side ? null : far < 1 * out ? true : far > 1.6 ? false : null;
    case 'next to': case 'beside': case 'by': case 'alongside': return mine ? false : desk || side ? null : gx > -0.15 && gx < 0.6 * out && Math.abs(p.z - (b.zb + b.zf) / 2) < (b.zf - b.zb) / 2 + 1 ? true : far > 1.2 * out ? false : null;
    case 'between': { const q = box(c.a[1]), l = b.x0 < q.x0 ? b : q, k = l === b ? q : b; const inX = p.x > l.x1 && p.x < k.x0;
      // seen from the front too: a piece far behind may be on the other side in the picture
      const sx = (x, z) => project(s.world.cam, [x, 0, z]).sx, me = sx(p.x, p.z), inPic = me > sx(l.x1, (l.zb + l.zf) / 2) && me < sx(k.x0, (k.zb + k.zf) / 2);
      return inX && inPic && p.z > Math.min(l.zb, k.zb) - 0.5 && p.z < Math.max(l.zf, k.zf) + 0.5 ? true : !inX || p.z < Math.min(l.zb, k.zb) - 0.6 || p.z > Math.max(l.zf, k.zf) + 0.6 ? false : null; }
    case 'under': { const d = Math.hypot(p.x - (b.x0 + b.x1) / 2, p.z - (b.zb + b.zf) / 2); return d < (b.x1 - b.x0) / 2 ? true : d > (b.x1 - b.x0) / 2 + 0.5 ? false : null; }
    case 'opposite': return p.z > s.road[1] && gx < 0 ? true : p.z < s.road[0] || gx > 0.4 ? false : null;
    case 'corner': return Math.abs(p.x) > s.world.side - 1 && p.z < s.world.wallZ + 1.05 ? true : Math.abs(p.x) < s.world.side - 1.5 || p.z > s.world.wallZ + 1.6 ? false : null;
    case 'back': return p.z < s.world.wallZ + 1 ? true : p.z > s.world.wallZ + 2 ? false : null;
    case 'sitting': return !!p.seat;
    default: return null;
  }
}
/**
 * A closed grammar of the English this mode may say, level by level: the WHOLE sentence has to fit one of these shapes,
 * with the piece and the preposition that go together ("in the armchair", "on the sofa", "at the bus stop"), the seat
 * said first, "alongside" only with people, "by" only with things, nothing "behind" flat water...
 * `kind`: find (the first question of the round apart), where, option, full.
 */
function grammar(s, labels, lv) {
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), alt = (l) => (l.length ? `(?:${l.map(esc).join('|')})` : '(?!)');
  const fr = s.world.frames.filter((f) => !s.info[f.id].mute), name = (f) => `the ${s.info[f.id].word}`, of = (t) => alt(fr.filter(t).map(name));
  const thing = of(() => true), who = alt(labels), both = alt([...fr.map(name), ...labels]), open = (f) => /^(door|window)$/.test(f.type), water = (f) => /^(pond|pool)$/.test(f.type);
  const seats = of((f) => /^(sofa|bench|chair)$/.test(f.type)), arm = of((f) => f.type === 'armchair'), hard = lv === 'B1' || lv === 'B2', refs = hard ? both : thing;
  const seat = [`on ${seats}`, `in ${arm}`], at = (f) => /^(busstop|desk|table|counter|oven|sink|whiteboard|printer|kiosk)$/.test(f.type);
  // everything that may be said, first or second
  const any = [`in front of ${of((f) => f.type !== 'crosswalk')}`, `behind ${of((f) => !water(f) && !open(f))}`, `between ${refs} and ${refs}`, `under ${of((f) => f.type === 'tree')}`];
  any.push(`${lv === 'B2' ? 'close to' : 'near'} ${thing}`);
  if (!hard) any.push(`next to ${lv === 'A1' ? thing : both}`);
  if (lv === 'A2' || lv === 'B1') any.push(`beside ${both}`);
  if (lv === 'B1') any.push(`by ${thing}`);
  if (lv === 'B2') any.push(`beside ${thing}`, `alongside ${who}`, `at the back of the ${s.id.replace('-', ' ')}`, `on the far side of ${of(water)}`);
  if (lv !== 'A1') any.push(`opposite ${of((f) => f.type === 'building')}`, 'in the corner');
  if (hard) any.push(`to the (?:left|right) of ${of((f) => !/ on the (left|right)$/.test(name(f)))}`);
  any.push(`on ${of((f) => f.type === 'crosswalk')}`, lv === 'A1' ? `at ${of((f) => f.type === 'busstop')}` : `at ${of(at)}`);
  const first = `(?:${[...any, ...seat, ...(lv === 'A1' ? [] : [`at ${of(open)}`])].join('|')})`, then = lv === 'B2' ? `(?:, (?:${[...any, `by ${of(open)}`].join('|')}))?` : '';
  const talk = lv === 'B2' ? `|talking to ${who}` : '';
  const posed = lv === 'A1' ? first : `(?:(?:standing|sitting) ${first}${talk})`, bare = `(?:${first}${talk})`, Who = alt(labels.map((l) => l[0].toUpperCase() + l.slice(1)));
  const pro = hard ? "(?:He|She)'s" : '(?:He|She) is';
  const R = (...l) => l.map((x) => new RegExp(`^${x}$`));
  return {
    first: lv === 'A1' ? R(`${Who} is ${first}\\. Find ${who}\\.`) : null,
    find: { A1: R(`Who is ${first}\\?`), A2: R(`Who is ${posed}\\?`, `Find the person who is ${posed}\\.`), B1: R(`Someone is ${posed}\\. Who is it\\?`),
      B2: R(`Someone is ${posed}${then}\\. Who is it\\?`, `This person isn't sitting down\\. They're ${bare}${then}\\. Who is it\\?`, `This person isn't (?:behind|beside|at|on the far side of) ${thing}\\. They're ${posed}${then}\\. Who is it\\?`) }[lv],
    where: R(`Where is ${who}\\?`), option: R(`${pro} (?:${posed}|${bare})${then}\\.`), full: R(`${Who} is ${posed}${then}\\.`),
  };
}
/** Names of the people: closed too, and the same garment in both languages. */
const CLOTHES = { shirt: /^de la camis(a|eta) /, jacket: /^de la chaqueta /, hoodie: /^de la sudadera /, dress: /^del vestido /, top: /^de la blusa / };
function named(l) {
  const m = /^the (man|woman) in the (?:pink|purple|grey|brown|striped|red|black|blue|white) (\w+)$/.exec(l.en), [he, es] = [l.he === 'He' ? 'el hombre' : 'la mujer', l.es];
  if (m) return (m[1] === 'man') === (l.he === 'He') && !!CLOTHES[m[2]] && es.startsWith(`${he} `) && CLOTHES[m[2]].test(es.slice(he.length + 1));
  if (/^the (man|woman)( who is)? looking at (his|her) phone$/.test(l.en)) return /(^the man.* his |^the woman.* her )/.test(l.en) && es === `${he} que mira el celular`;
  return /^the (man|woman|boy|girl|doctor|nurse|police officer|chef|builder|firefighter|gardener|businesswoman|businessman|pilot)$/.test(l.en) && /^(el|la) /.test(es);
}
let controlled = false;
for (const id of rooms) {
  const t0 = Date.now(), s = peopleScene(id), pl = new Planner(s, bodies), shapes = pl.solids.near.map(shape), cam = s.world.cam;
  const pic = raster(cam);
  for (const o of pl.solids.all) if (o.bucket !== 'glass') for (let i = 0; i < o.idx.length; i += 3) {
    const g = (k) => { const q = o.idx[i + k] * 3; return [o.pts[q], o.pts[q + 1], o.pts[q + 2]]; };
    pic.tri(g(0), g(1), g(2), (k, d) => { if (d < pic.z[k]) pic.z[k] = d; });
  }
  const st = { people: 0, seated: 0, pen: 0, seat: 0, gap: 9, foot: 0, body: 1, head: 1, px: 999, edge: 1, q: 0, n: [], arr: 0, said: new Set() };
  const seen = new Set(), rels = new Set();
  for (const lv of LEVELS) for (let seed = FIRST; seed < FIRST + SEEDS; seed++) {
    const r = buildPeopleRound(pl, lv, seed), tag = `${id} ${lv} #${seed}`;
    st.n.push(r.cast.ids.length);
    if (r.items.length !== PEOPLE_ROUND) fail(`${tag}: ${r.items.length} preguntas`);
    if (r.cast.ids.length < 3 || r.cast.ids.length > 6) fail(`${tag}: ${r.cast.ids.length} personas`);
    if (!ENGLISH) for (const [a, people] of r.arrangements.entries()) {
      st.arr++;
      const key = people.map((p) => `${p.id}@${p.x.toFixed(2)},${p.z.toFixed(2)}`).join();
      if (seen.has(key)) fail(`${tag}: colocación repetida`);
      seen.add(key);
      const now = [];
      if (!controlled) {
        // the check itself is checked: somebody 25 cm into the furniture, and two people in the same place
        controlled = true;
        const p = people.find((q) => !q.seat), raw = await cloud(p, p.clip, 0.1), beside = turned(raw, { ...p, x: p.x + 0.12 });
        const floor = s.world.frames.filter((q) => q.mount === 'floor' && !['crosswalk', 'building', 'tree', 'tent', 'pond'].includes(q.type));
        const hits = floor.map((f) => [f.id, Math.max(...[-0.1, 0.05, 0.12].map((dz) => deepest(turned(raw, { ...p, x: f.x0 + 0.1, z: f.zf + dz }), shapes).d))]), g = minDist(turned(raw, p), beside);
        const missed = hits.filter(([, d]) => d < 0.005).map(([k]) => k);
        if (missed.length > 1 || g > 0.03) fail(`el control no salta: ${missed}, personas ${(g * 100).toFixed(1)} cm`);
        else console.log(`  control: persona metida a propósito en ${hits.length} muebles → detectada en ${hits.length - missed.length}${missed.length ? ` (no: ${missed})` : ''}; dos en el mismo sitio → detectado`);
      }
      for (const [i, p] of people.entries()) {
        st.people++;
        const who = `${tag}/${a} ${p.id} (${p.seat ?? p.clip})`;
        if (s.road && p.z > s.road[0] && p.z < s.road[1]) { const c = s.world.frames.find((f) => f.type === 'crosswalk'); if (p.x < c.x0 || p.x > c.x1) fail(`${who}: de pie en la calzada`); }
        const clips = p.seat ? (p.looks ? ['sit', 'sitLook'] : ['sit']) : [p.clip, ...p.can];
        if (p.seat) st.seated++;
        let foot = 9;
        const own = p.seat ? shapes.filter((x) => x.tag === p.seat) : [], rest = p.seat ? shapes.filter((x) => x.tag !== p.seat) : shapes;
        const swept = [];
        for (const clip of clips) {
          const n = clip === clips[0] ? 8 : 5;
          for (let k = 0; k < n; k++) {
            const pts = turned(await cloud(p, clip, (k + 0.37) / n), p);
            if (clip === clips[0] && (k === 1 || k === 5)) swept.push(pts);
            const d = deepest(pts, rest);
            if (d.d > st.pen) st.pen = d.d;
            if (d.d > 0.005) { fail(`${who}: atraviesa ${d.tag} ${(d.d * 100).toFixed(1)} cm en ${clip}`); break; }
            if (own.length) { const q = deepest(pts, own); st.seat = Math.max(st.seat, q.d); if (q.d > 0.03) { fail(`${who}: se hunde ${(q.d * 100).toFixed(1)} cm en su asiento`); break; } }
            let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
            for (let j = 0; j < pts.length; j += 3) {
              if (pts[j + 1] < foot) foot = pts[j + 1];
              if (s.world.kind === 'room' && (pts[j + 2] < s.world.wallZ - 0.005 || Math.abs(pts[j]) > s.world.side + 0.005)) { fail(`${who}: atraviesa la pared`); break; }
              if (j % 9 === 0) { const q = project(cam, [pts[j], pts[j + 1], pts[j + 2]]); x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
            }
            st.edge = Math.min(st.edge, x0, 1 - x1, y0, 1 - y1);
            if (x0 < 0.005 || x1 > 0.995 || y0 < 0.01 || y1 > 0.985) { fail(`${who}: se sale del cuadro (${[x0, x1, y0, y1].map((v) => v.toFixed(3))})`); break; }
          }
        }
        if (process.env.V && Math.abs(foot - p.ground) > 0.009) console.log('   pies', who, ((foot - p.ground) * 100).toFixed(1));
        st.foot = Math.max(st.foot, Math.abs(foot - p.ground));
        if (Math.abs(foot - p.ground) > 0.015) fail(`${who}: pies a ${((foot - p.ground) * 100).toFixed(1)} cm del suelo`);
        now.push(swept);
        void i;
      }
      // person against person, at different moments of each one
      for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
        if (Math.hypot(people[i].x - people[j].x, people[i].z - people[j].z) > 2) continue;
        for (const A of now[i]) for (const B of now[j]) { const d = minDist(A, B); st.gap = Math.min(st.gap, d); if (d < 0.03) fail(`${tag}/${a}: ${people[i].id} y ${people[j].id} a ${(d * 100).toFixed(1)} cm`); }
      }
      // what is seen of each one, furniture and the others counted
      const figs = people.map((p, i) => figure(cam, now[i][0], p.y + p.h - 0.24));
      const top = new Map();
      figs.forEach((f, i) => { for (const [k, [d]] of f) if (k >= 0) { const o = top.get(k); if (!o || d < o[0]) top.set(k, [d, i]); } });
      figs.forEach((f, i) => {
        let n = 0, v = 0, hn = 0, hv = 0;
        for (const [k, [d, head]] of f) { const ok = k >= 0 && d < pic.z[k] + 0.03 && top.get(k)[1] === i; n++; if (ok) v++; if (head) { hn++; if (ok) hv++; } }
        st.body = Math.min(st.body, v / n); st.head = Math.min(st.head, hv / Math.max(1, hn));
        if (v / n < 0.4 || hv / hn < 0.75) fail(`${tag}/${a} ${people[i].id}: se ve el ${Math.round((100 * v) / n)} % (cabeza ${Math.round((100 * hv) / hn)} %)`);
      });
      // «standing on the chair»: a nearer piece hides just the feet and the shins are seen right above it
      people.forEach((p, i) => {
        if (p.seat) return;
        const c = now[i][0], n = [0, 0], h = [0, 0];
        for (let j = 0; j < c.length; j += 3) {
          const y = c[j + 1] - p.ground, b = y < 0.09 ? 0 : y > 0.3 && y < 0.42 ? 1 : -1;
          if (b < 0) continue;
          const q = project(cam, [c[j], c[j + 1], c[j + 2]]), X = Math.floor(q.sx * W), Y = Math.floor(q.sy * H);
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          n[b]++; if (pic.z[Y * W + X] < q.depth - 0.08) h[b]++;
        }
        if (h[0] / n[0] > 0.7 && h[1] / n[1] < 0.2) fail(`${tag}/${a} ${p.id}: parece subido a un mueble (pies tapados ${Math.round((100 * h[0]) / n[0])} %, espinillas ${Math.round((100 * h[1]) / n[1])} %)`);
      });
      // fingers: distance between figures on a 390 px phone (scene 362 px wide)
      const J = new Judge(s, people);
      people.forEach((p, i) => people.forEach((q, j) => { if (j <= i) return; const A = J.screenOf(p), B = J.screenOf(q); const d = Math.hypot(((A.x0 + A.x1 - B.x0 - B.x1) / 2) * 362, ((A.y0 + A.y1 - B.y0 - B.y1) / 2) * 226); st.px = Math.min(st.px, d); if (d < 44) fail(`${tag}/${a}: ${p.id} y ${q.id} a ${d.toFixed(0)} px`); }));
    }
    // ---- questions
    const ids = new Set(), grammars = new Map(), said = new Map();
    for (const l of r.labels[0]) if (!named(l)) fail(`${tag}: nombre raro «${l.en}» / «${l.es}»`);
    for (const [n, q] of r.items.entries()) {
      st.q++;
      const J = new Judge(s, r.arrangements[q.arr]), P = r.arrangements[q.arr], where = `${tag} p${n + 1} «${q.text}»`, me = P[q.target], opts = q.options.map((o) => o.text);
      q.clues.forEach((c) => rels.add(c.rel));
      if (q.kind !== (n % 2 ? 'where' : 'find')) fail(`${where}: tipos no alternan`);
      if (J.all(q.target, q.clues) !== 'y') fail(`${where}: la respuesta no es verdadera`);
      const lab = r.labels[q.arr][q.target].en;
      // no place is said twice in a round, not even about somebody else
      for (const c of [...q.clues, ...q.not]) { const k = `${c.rel} ${c.a.join('+')}`; if (said.has(k)) fail(`${where}: «${k}» ya salió en la p${said.get(k)}`); said.set(k, n + 1); }
      const fitting = (no) => P.map((_, i) => i).filter((i) => q.clues.every((c) => J.truth(i, c) !== 'n') && no.every((c) => J.truth(i, c) !== 'y'));
      if (q.kind === 'find') {
        const warm = lv === 'A1' && n === 0, says = new RegExp(`\\b${lab}\\b`, 'i').test(q.text);
        if (says !== warm) fail(`${where}: ${warm ? 'la primera debe' : 'no puede'} nombrar a quien se busca`);
        if ([...q.clues, ...q.not].some((c) => c.a.includes(`@${q.target}`))) fail(`${where}: la pista habla de quien se busca`);
        const fits = fitting(q.not);
        if (fits.length !== 1 || fits[0] !== q.target) fail(`${where}: encajan ${fits.map((i) => P[i].id)}`);
        if (q.not.length && fitting([]).length < 2) fail(`${where}: la negación sobra`);
        if (lv === 'B2' ? q.clues.length + q.not.length < 2 : q.clues.length !== 1 || q.not.length) fail(`${where}: ${q.clues.length} pistas y ${q.not.length} negaciones`);
      } else {
        const t = q.options.map((o) => J.all(q.target, o.clauses));
        if (q.options.length !== 4 || t.filter((x) => x === 'y').length !== 1 || t[q.answer] !== 'y' || t.filter((x) => x === 'n').length !== 3) fail(`${where}: opciones ${t}`);
        if (new Set(opts).size !== 4) fail(`${where}: opciones repetidas`);
        // the words must not give the answer away
        const sits = opts.filter((x) => /\bsitting\b/.test(x)).length, verb = (x) => /\b(sitting|standing|talking)\b/.test(x);
        if (/\bsitting\b/.test(opts[q.answer]) && sits < 2) fail(`${where}: la correcta es la única con «sitting»: ${opts[q.answer]}`);
        if (lv !== 'A1' && !verb(opts[q.answer]) && opts.some((x) => /\b(sitting|standing)\b/.test(x))) fail(`${where}: la correcta es la única sin verbo`);
        if (q.clues.every((c) => c.rel === 'talking')) fail(`${where}: hablar con alguien no es un lugar`);
      }
      const say = (c) => `${c.rel} ${c.a.join('+')}`;
      for (const c of q.clues) if (meaning(s, P, q.target, c) !== true) fail(`${where}: «${say(c)}» no es claramente cierto para ${me.id}`);
      for (const c of q.not) if (meaning(s, P, q.target, c) !== false) fail(`${where}: «no ${say(c)}» no es claro`);
      if (q.kind === 'where') q.options.forEach((o, k) => { if (k !== q.answer && !o.clauses.some((c) => meaning(s, P, q.target, c) === false)) fail(`${where}: la opción «${o.text}» podría ser cierta`); });
      // what is said of somebody's posture is what they are doing
      for (const x of [q.kind === 'find' ? q.text : '', q.full, opts[q.answer] ?? '']) if (/\bsitting (?!down)/.test(x) && !me.seat || /\bstanding\b/.test(x) && me.seat) fail(`${where}: postura falsa «${x}»`);
      for (const set of [q.clues, ...q.options.map((o) => o.clauses)]) if (set.some((c) => c.rel === 'left') && set.some((c) => c.rel === 'right')) fail(`${where}: izquierda de una cosa y derecha de otra (es «between»)`);
      const G = grammars.get(q.arr) ?? grammars.set(q.arr, grammar(s, r.labels[q.arr].map((l) => l.en), lv)).get(q.arr);
      for (const [x, g] of [[q.text, q.kind === 'where' ? G.where : n === 0 && G.first ? G.first : G.find], [q.full, G.full], ...opts.map((o) => [o, G.option])]) {
        st.said.add(x);
        if (!g.some((e) => e.test(x)) || /undefined|  | the the | is is | phone and the (?!.*phone)/.test(x) || (/between (the .+) and the \w+ on the (?:left|right)\b/.exec(x)?.[1] ?? 'on the left').search(/on the (left|right)$/) < 0) fail(`${where}: no encaja en la gramática «${x}»`);
      }
      const her = /female/.test(me.id), pro = [q.text, ...opts].join(' ').replace(/looking at (his|her) phone/g, '');
      if ((her && /\b(He|he|him|his)\b/.test(pro)) || (!her && /\b(She|she|her)\b/.test(pro))) fail(`${where}: pronombre que no concuerda`);
      if (q.kind === 'find' && /^the (wo)?man$/.test(lab) && q.text.toLowerCase().includes(`${lab} is`)) {
        // "the man" is also true of a policeman: the place must leave only one of them
        const others = P.map((_, i) => i).filter((i) => i !== q.target && P[i].child === me.child && /female/.test(P[i].id) === her && q.clues.every((c) => J.truth(i, c) !== 'n'));
        if (others.length) fail(`${where}: también vale ${others.map((i) => P[i].id)}`);
      }
      const sig = `${q.arr}|${q.text}|${q.full}`;
      if (ids.has(sig)) fail(`${where}: repetida`);
      ids.add(sig);
    }
  }
  const pc = (v) => `${(v * 100).toFixed(1)}`;
  console.log(`${id.padEnd(12)} ${st.arr} colocaciones, ${st.people} personas (${st.seated} sentadas; ${Math.min(...st.n)}-${Math.max(...st.n)} por ronda) · muebles ${pc(st.pen)} cm · asiento ${pc(st.seat)} cm · entre personas ≥ ${st.gap >= 0.06 ? '6' : pc(st.gap)} cm · pies ${pc(st.foot)} cm · visible ≥ ${Math.round(st.body * 100)} % (cabeza ${Math.round(st.head * 100)} %) · borde ≥ ${pc(st.edge)} % · toque ≥ ${st.px.toFixed(0)} px · ${st.q} preguntas (${st.said.size} frases distintas) · ${[...rels].join('/')} · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
console.log(bad ? `FALLOS: ${bad}` : 'TODO BIEN');
void T;
process.exit(bad ? 1 : 0);
