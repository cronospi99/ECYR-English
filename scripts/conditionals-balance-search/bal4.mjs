import { mk, pl, L, Ri, K, Q, P, dom, R, V, W } from './bal2.mjs';
let seed = +(process.argv[3] ?? 1); const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = (l) => l[int(0, l.length - 1)], shuf = (l) => l.map((x) => [rnd(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const items = (its, places, o = {}) => ({ pieces: P.slice(0, its.length), vars: dom(P.slice(0, its.length), its.map((_, i) => i)), base: [W.different(...P.slice(0, its.length))], weight: (w, p) => its[w[p]][0], size: (w, p) => its[w[p]][1], places, dial: 'plain', pan: 2, trial: 2, ...o });
const GEN = {
  man() { // wrapped parcels: some weigh the same and are not the same size; the scale takes one against one, the shelves take more
    const n = pick([4, 5, 5]), ws = Array.from({ length: n }, () => int(1, 6)).sort((a, b) => a - b), its = ws.map((w) => [w, pick([1, 1, 2, 2, 3])]);
    if (new Set(its.map(String)).size < n || new Set(ws).size === n) return GEN.man();
    const places = [pl('T', 'shelf', [1, 1], { most: int(2, 5), opening: pick([1, 2]) }), pl('M', 'shelf', [n - 3, n - 3], { most: int(3, 8) }), K(2, { least: int(5, 10) })];
    return [JSON.stringify([its, places.map((p) => [p.most, p.opening, p.least])]), items(its, places, { pan: 1, trial: 2 })]; },
  man4() { const ws = shuf([1, 2, 3, 4, 5, 6]).slice(0, 4).sort((a, b) => a - b), its = ws.map((w) => [w, pick([1, 2, 2, 3])]);
    const places = [pl('T', 'shelf', [1, 1], { opening: pick([1, 2]) }), pl('M', 'shelf', [1, 1], { most: int(2, 5) }), K(2, { least: int(4, 9) })];
    return [JSON.stringify([its, places.map((p) => [p.most, p.opening, p.least])]), items(its, places)]; },
  cask() { const n = pick([[1, 2, 3, 1, 2, 3], [1, 2, 3, 1, 2], [1, 2, 3, 4, 1, 2]]), reds = n.length === 6 && n[3] === 4 ? 4 : 3, step = pick([1, 1, 2, 3]), off = pick([[-2, 0, 2], [-3, -1, 1, 3], [-4, -2, 0, 2, 4], [-3, -2, -1, 0, 1, 2, 3], [-6, -4, -2, 0, 2, 4, 6], [-5, -3, -1, 1, 3, 5]]), laws = pick([[1, -1], [1, 0, -1], [1, 0, -1]]), pan = pick([1, 2, 2]);
    const pc = P.slice(0, n.length), k = n.length, side = k === 6 ? pick([2, 3, 2, 1]) : pick([1, 2]), rest = k - 2 * side;
    const cap = rnd() < 0.6 ? { [pick(['most', 'least'])]: int(8, 12) * Math.max(rest, 1) } : {};
    const room = { pieces: pc, vars: { red: laws, blue: laws, off }, base: [], size: (w, p) => n[P.indexOf(p)], weight: (w, p) => { const i = P.indexOf(p); return 10 + (i < reds ? 0 : w.off) + (i < reds ? w.red : w.blue) * step * (n[i] - 2); }, places: [L(side), Ri(side), ...(rest ? [K(rest, cap)] : [])], dial: 'colours', pan, trial: 0 };
    return [JSON.stringify([n, reds, step, off, laws, pan, side, rest, cap]), room]; },
  caskx() { const reds = pick([3, 4]), blues = pick([2, 3, 0]), n = [...[1, 2, 3, 4].slice(0, reds), ...[1, 2, 3].slice(0, blues)], k = n.length + 1, step = pick([1, 2, 3]), laws = pick([[1, -1], [1, 0, -1], [1, 0, -1]]), off = blues ? pick([[-2, 0, 2], [-3, 0, 3], [-4, -2, 0, 2, 4], [-3, -1, 1, 3]]) : [0], anc = pick([[4, 7, 10, 13, 16], [6, 8, 10, 12, 14], [5, 6, 7, 8, 9, 10, 11, 12], [14, 16, 18, 20, 22, 24], [7, 10, 13, 16, 19]]);
    const pc = P.slice(0, k), side = pick([1, 2, 2, 3]), r2 = pick([side, side, 1, 2]), rest = k - side - r2; if (rest < 0) return GEN.caskx();
    const cap = rest && rnd() < 0.5 ? { [pick(['most', 'least'])]: int(8, 12) * rest } : {};
    const room = { pieces: pc, vars: { red: laws, ...(blues ? { blue: laws } : {}), off, anchor: anc }, base: [], size: (w, p) => n[P.indexOf(p)] ?? 0, weight: (w, p) => { const i = P.indexOf(p); return i === k - 1 ? w.anchor : 10 + (i < reds ? 0 : w.off) + (i < reds ? w.red : w.blue) * step * (n[i] - 2); }, places: [L(side), Ri(r2), ...(rest ? [K(rest, cap)] : [])], dial: 'colours', pan: 2, trial: 0 };
    return [JSON.stringify({ n, reds, step, laws, off, anc, side, r2, rest, cap }), room]; },
  arm() { const ws = shuf([1, 2, 3, 4, 5, 6, 8]).slice(0, pick([4, 5])).sort((a, b) => a - b), dial = pick(['colours', 'colours', 'plain']), n = ws.length, l = pick([1, 2]); if (n === 4 && l === 2) return GEN.arm();
    return [JSON.stringify([ws, dial, l]), mk(n, ws, [L(l), Ri(1), K(n - l - 1)], { longArm: true, boom: 2, pan: 2, dial })]; },
};
const fullInfo = (room) => { const ws = W.worldsOf(room), ms = R.measuresOf(room), by = new Map(); for (const w of ws) { const k = ms.map((m) => R.read(room, m, w)).join(); if (!by.has(k)) by.set(k, []); by.get(k).push(w); } const ls = R.loadingsOf(room); return [...by.values()].every((c) => ls.some((l) => c.every((w) => !R.trouble(room, l, w)))); };
const t0 = Date.now(), want = +(process.argv[4] ?? 4), out = [], seen = new Set(); let tried = 0;
while (Date.now() - t0 < +(process.env.MS ?? 100000)) { const [id, room] = GEN[process.argv[2]](); if (seen.has(id)) continue; seen.add(id); tried++; if (!fullInfo(room)) continue;
  const t = performance.now(), S = V.createSolver(room), b = S.best(S.everything), ms = performance.now() - t; if (b.togo < want || ms > 600) continue;
  const one = V.createSolver(room, R.measuresOf(room).filter((m) => m.k === 'scale' ? m.left.length === 1 && m.right.length === 1 : m.pieces.length === 1)), d1 = one.best(one.everything).togo;
  // a best game: which readings come out
  let s = S.everything; const path = []; for (let n = b; n.next; n = S.best(s)) { const r = S.reply(s, n.next); path.push(`${R.measureId(n.next)}=${r}`); s = S.after(s, n.next, r); }
  const lack = {}; for (const [k, f] of Object.entries({ fit: (m) => m.k !== 'fit', load: (m) => m.k !== 'load', scale: (m) => m.k !== 'scale' || m.long, long: (m) => !m.long })) { const ms2 = R.measuresOf(room).filter(f); if (ms2.length < R.measuresOf(room).length) { const q = V.createSolver(room, ms2); lack[k] = q.best(q.everything).togo; } }
  if (process.argv[2] === 'man' && !(lack.fit > b.togo && lack.load > b.togo)) continue;
  if (process.argv[2] === 'arm' && !(lack.long > b.togo)) continue;
  out.push([b.togo, d1 - b.togo, `${id} worlds ${S.worlds.length} min ${b.togo} 1v1 ${d1} ${ms.toFixed()}ms ${path.join('  ')} without ${JSON.stringify(lack)}`]); }
out.sort((a, b) => b[1] - a[1] || b[0] - a[0]); console.log(process.argv[2], 'tried', tried, 'ok', out.length); out.slice(0, 9).forEach((x) => console.log(x[2]));
