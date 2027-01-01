/* Last search: M2 (shelves with a limit, sizes never hidden) and H2 (three barrels with one law, dial of two colours).
   node bal5.mjs <shelf|law> <seed> <min> ; MS = time */
import { mk, pl, L, Ri, K, P, dom, bag, R, V } from './bal2.mjs';
let seed = +(process.argv[3] ?? 1); const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (l) => l[int(0, l.length - 1)], shuf = (l) => l.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const GEN = {
  shelf() { const n = pick([4, 5]), ws = (rnd() < .6 ? shuf([1, 2, 3, 4, 5, 6, 7]).slice(0, n) : Array.from({ length: n }, () => int(1, 6))).sort((a, b) => a - b), two = n - 3;
    const pan = pick([1, 1, 2]), trial = pick([1, 2, 2]), t = int(1, 4), m = int(2, 9), k = int(4, 11), mode = pick([0, 1, 2]);
    const places = mode === 0 ? [pl('T', 'shelf', [1, 1], { most: t }), pl('M', 'shelf', [two, two], { most: m }), K(2, { least: k })] : mode === 1 ? [pl('T', 'shelf', [n - 2, n - 2], { most: m }), K(2, { least: k })] : [pl('T', 'shelf', [1, 1], { most: t }), K(n - 1)];
    return [JSON.stringify([ws, places.map((p) => [p.slots[0], p.most ?? 0, p.least ?? 0]), pan, trial]), mk(n, ws, places, { pan, trial })]; },
  law() { const n = pick([4, 5, 5]), ws = shuf([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n).sort((a, b) => a - b), pan = pick([1, 2, 2]), ps = P.slice(0, n);
    const places = n === 4 ? pick([[L(1), Ri(1), K(2)], [L(2), Ri(2)], [L(1), Ri(2), K(1)]]) : pick([[L(2), Ri(2), K(1)], [L(1), Ri(2), K(2)], [L(1), Ri(1), K(3)], [L(2), Ri(3)], [L(1), Ri(3), K(1)]]);
    return [JSON.stringify([ws, places.map((p) => p.part + p.slots[0]), pan]), { pieces: ps, vars: dom(ps, ws), base: [bag(ps, ws), (w) => (w.a < w.b && w.b < w.c) || (w.a > w.b && w.b > w.c)], places, dial: 'colours', pan, trial: 0 }]; },
};
const t0 = Date.now(), want = +(process.argv[4] ?? 3), out = [], seen = new Set(); let tried = 0;
while (Date.now() - t0 < +(process.env.MS ?? 40000)) {
  const [id, room] = GEN[process.argv[2]](); if (seen.has(id)) continue; seen.add(id); tried++;
  const ms = R.measuresOf(room), min = (r, f) => { const q = V.createSolver(r, R.measuresOf(r).filter(f)); return q.best(q.everything).togo; };
  const t = performance.now(), S = V.createSolver(room), b = S.best(S.everything), took = performance.now() - t; if (b.togo < want || b.togo > 5 || took > 300) continue;
  const small = (m) => (m.k === 'scale' ? m.left.length === 1 && m.right.length === 1 : m.pieces.length === 1), d1 = min(room, small), ld = Math.max(...S.loadings.map((l) => V.sizeOfSet(l.good))) / S.worlds.length;
  const lack = process.argv[2] === 'shelf' ? { load: min(room, (m) => m.k !== 'load'), scale: min(room, (m) => m.k !== 'scale') } : { plain: min({ ...room, dial: 'plain' }, () => true) };
  if (Object.values(lack).some((x) => x <= b.togo)) continue;
  const firsts = S.moves.filter((x) => S.best(S.after(S.everything, x.m, S.reply(S.everything, x.m))).togo === b.togo - 1).length;
  let s = S.everything; const path = []; for (let n = b; n.next; n = S.best(s)) { const r = S.reply(s, n.next); path.push(`${R.measureId(n.next)}=${r}`); s = S.after(s, n.next, r); }
  out.push([d1 - b.togo, -firsts / S.moves.length, `${id} worlds ${S.worlds.length} min ${b.togo} 1v1 ${d1} lack ${JSON.stringify(lack)} firsts ${firsts}/${S.moves.length} luck ${ld.toFixed(2)} ${took.toFixed()}ms ${path.join('  ')}`]);
}
out.sort((a, b) => b[0] - a[0] || b[1] - a[1]); console.log(process.argv[2], 'tried', tried, 'ok', out.length); out.slice(0, 14).forEach((x) => console.log(x[2]));
