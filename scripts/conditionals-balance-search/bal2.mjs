import { createJiti } from '../../node_modules/jiti/lib/jiti.mjs';
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': new URL('../../src', import.meta.url).pathname } });
const D = new URL('../../', import.meta.url).pathname + 'src/features/conditionals/modes/';
const R = await jiti.import(D + 'balance/room.ts'), V = await jiti.import(D + 'balance/solver.ts'), W = await jiti.import(D + 'worlds.ts');
const P = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], seq = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const dom = (ps, v) => Object.fromEntries(ps.map((p) => [p, v]));
const bag = (ps, vals) => (w) => ps.map((p) => w[p]).sort((x, y) => x - y).join() === vals.join();
const pl = (id, part, slots, o = {}) => ({ id, part, slots, ...o }), L = (n, o) => pl('L', 'left', [n, n], o), Ri = (n, o) => pl('R', 'right', [n, n], o), K = (n, o) => pl('K', 'keel', [n, n], o), Q = (n) => pl('Q', 'quay', [n, n]);
const mk = (n, vals, places, o = {}) => ({ pieces: P.slice(0, n), vars: dom(P.slice(0, n), [...new Set(vals)]), base: [bag(P.slice(0, n), vals)], places, dial: 'plain', pan: 2, trial: 0, ...o });
const odd = (n) => ({ pieces: P.slice(0, n), vars: dom(P.slice(0, n), [1, 2, 3]), base: [(w) => P.slice(0, n).filter((p) => w[p] !== 2).length === 1], dial: 'plain', pan: 3, trial: 0 });
const ROOMS = {
  odd8: mk(8, [2, 2, 2, 2, 2, 2, 2, 3], [K(1, { least: 3 }), Q(7)], { pan: 3 }),
  odd6: mk(6, [2, 2, 2, 2, 2, 3], [K(1, { least: 3 }), Q(5)], { pan: 3 }),
  fins4: mk(4, [1, 2, 3, 4], [L(2), Ri(2)]),
  two6: mk(6, [1, 1, 1, 1, 2, 2], [L(3), Ri(3)], { pan: 3 }),
  two6p2: mk(6, [1, 1, 1, 1, 2, 2], [L(3), Ri(3)], { pan: 2 }),
  fins4k: mk(5, [1, 2, 3, 4, 5], [L(2), Ri(2), K(1)]),
  fins5b: mk(5, [1, 1, 2, 3, 4], [L(2), Ri(2), K(1)]),
  fins5c: mk(5, [1, 2, 2, 3, 3], [L(2), Ri(2), K(1)]),
  fins5d: mk(5, [1, 1, 2, 2, 3], [L(1), Ri(1), K(3)]),
  twins5: mk(5, [1, 2, 3, 3, 4], [L(1), Ri(1), K(3)]),
  twins4: mk(4, [1, 2, 3, 3], [L(1), Ri(1), K(2)]),
  oddHL5: { ...odd(5), places: [L(2), Ri(2), Q(1)] },
  oddHL7: { ...odd(7), places: [L(3), Ri(3), Q(1)] },
  oddHL8: { ...odd(8), places: [L(3), Ri(3), Q(2)] },
  load5: mk(5, [1, 2, 3, 4, 5], [pl('T', 'shelf', [1, 1], { most: 2 }), pl('M', 'shelf', [2, 2], { most: 6 }), pl('B', 'keel', [2, 2], { least: 8 })], { trial: 1 }),
  load4: mk(4, [1, 2, 3, 4], [pl('T', 'shelf', [1, 1], { most: 1 }), pl('M', 'shelf', [1, 1], { most: 3 }), pl('B', 'keel', [2, 2], { least: 6 })], { trial: 1 }),
  arm4: mk(4, [1, 2, 3, 4], [L(1), Ri(1), K(2)], { longArm: true, boom: 2, pan: 1 }),
  arm5: mk(5, [1, 2, 3, 4, 6], [L(1), Ri(1), K(3)], { longArm: true, boom: 2, pan: 1 }),
  arm5b: mk(5, [1, 2, 3, 5, 6], [L(2), Ri(1), K(2)], { longArm: true, boom: 2, pan: 2, dial: 'colours' }),
  col5: mk(5, [1, 2, 4, 5, 8], [L(2), Ri(2), K(1)], { dial: 'colours' }),
  col5b: mk(5, [1, 2, 4, 6, 8], [L(2), Ri(2), K(1, { least: 4 })], { dial: 'colours' }),
};
export { R, V, W, mk, pl, L, Ri, K, Q, P, bag, dom, odd, seq };
export function report(id, room) { const t = performance.now(), S = V.createSolver(room), b = S.best(S.everything); const t1 = performance.now() - t;
  // one best game
  let s = S.everything; const path = []; for (let n = b; n.next; n = S.best(s)) { const r = S.reply(s, n.next); path.push(`${R.measureId(n.next)}=${r}`); s = S.after(s, n.next, r); }
  const one = V.createSolver(room, R.measuresOf(room).filter((m) => m.k === 'scale' ? m.left.length === 1 && m.right.length === 1 : m.pieces.length === 1)), d1 = one.best(one.everything).togo;
  const firsts = S.moves.filter((x) => S.best(S.after(S.everything, x.m, S.reply(S.everything, x.m))).togo === b.togo - 1).length;
  console.log(`${id}: worlds ${S.worlds.length} measures ${S.moves.length} min ${b.togo} one-by-one ${d1} good firsts ${firsts} | ${path.join('  ')} | left ${V.sizeOfSet(s)} | ${t1.toFixed()}ms all ${(performance.now() - t).toFixed()}ms`); }
if (process.argv[1].endsWith('bal2.mjs')) for (const [id, room] of Object.entries(ROOMS)) if (!process.argv[2] || process.argv[2].split(',').includes(id)) report(id, room);
