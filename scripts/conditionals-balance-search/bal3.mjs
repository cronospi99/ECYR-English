import { mk, pl, L, Ri, K, Q, P, odd, seq, dom, report, W } from './bal2.mjs';
const items = (n, its, places, o = {}) => ({ pieces: P.slice(0, n), vars: dom(P.slice(0, n), its.map((_, i) => i)), base: [W.different(...P.slice(0, n))], weight: (w, p) => its[w[p]][0], size: (w, p) => its[w[p]][1], places, dial: 'plain', pan: 2, trial: 1, ...o });
const casks = (off, places, o = {}) => { const size = { a: 1, b: 2, c: 3, d: 1, e: 2, f: 3 }; return { pieces: P.slice(0, 6), vars: { red: [1, -1], blue: [1, -1], off }, base: [], size: (w, p) => size[p], weight: (w, p) => 10 + (P.indexOf(p) < 3 ? 0 : w.off) + (P.indexOf(p) < 3 ? w.red : w.blue) * (size[p] - 2) * (o.step ?? 2), places, dial: 'colours', pan: 2, trial: 0, ...o }; };
const T = (most, n = 1, o = {}) => pl('T', 'shelf', [n, n], { most, ...o });
const S = {
  odd9p3: mk(9, [2, 2, 2, 2, 2, 2, 2, 2, 3], [K(1, { least: 3 }), Q(8)], { pan: 3 }),
  odd9p4: mk(9, [2, 2, 2, 2, 2, 2, 2, 2, 3], [K(1, { least: 3 }), Q(8)], { pan: 4 }),
  hl7p3: { ...odd(7), places: [L(3), Ri(3), Q(1)] },
  hl6: { ...odd(6), places: [pl('K', 'quay', [1, 1]), pl('F', 'shelf', [5, 5])] },
  hl7two: { ...odd(7), places: [L(2), Ri(2), Q(3)] },
  hl9: { ...odd(9), places: [L(4), Ri(4), Q(1)], pan: 3 },
  hl5p2: { ...odd(5), places: [L(2), Ri(2), Q(1)], pan: 2 },
  man5a: items(5, [[1, 3], [2, 1], [3, 2], [4, 1], [5, 3]], [T(2, 1, { opening: 1 }), pl('M', 'shelf', [2, 2], { most: 6 }), K(2, { least: 7 })]),
  man4a: items(4, [[1, 3], [2, 1], [3, 2], [4, 1]], [T(2, 1, { opening: 1 }), pl('M', 'shelf', [1, 1], { most: 1 }), K(2, { least: 7 })]),
  man4b: items(4, [[1, 2], [2, 1], [3, 2], [4, 1]], [T(2, 1, { opening: 1 }), pl('M', 'shelf', [1, 1], { most: 3 }), K(2, { least: 4 })], { trial: 2 }),
  man5b: items(5, [[1, 2], [2, 1], [3, 2], [4, 1], [5, 2]], [T(2, 1, { opening: 1 }), pl('M', 'shelf', [2, 2], { most: 4 }), K(2, { least: 9 })], { trial: 2 }),
  man5c: items(5, [[1, 2], [2, 1], [3, 2], [4, 1], [5, 2]], [T(3, 2), pl('M', 'shelf', [1, 1], { opening: 1 }), K(2, { least: 7 })], { trial: 2 }),
  cask1: casks([-3, 0, 3], [L(2), Ri(2), K(2)]),
  cask2: casks([-4, -2, 0, 2, 4], [L(2), Ri(2), K(2)]),
  cask3: casks([-4, -2, 0, 2, 4], [L(3), Ri(3)], { pan: 3 }),
  cask4: casks([-4, -2, 0, 2, 4], [L(1), Ri(1), K(4)], { step: 1 }),
  cask5: casks([-3, -2, -1, 0, 1, 2, 3], [L(2), Ri(2), K(2)], { step: 1 }),
  arm5p2: mk(5, [1, 2, 3, 4, 6], [L(1), Ri(1), K(3)], { longArm: true, boom: 2, pan: 2 }),
  arm5q: mk(5, [1, 1, 2, 2, 4], [L(1), Ri(1), K(3)], { longArm: true, boom: 2, pan: 2 }),
  arm5r: mk(5, [1, 2, 3, 4, 5], [L(2), Ri(1), K(2)], { longArm: true, boom: 2, pan: 2 }),
  arm5s: mk(5, [1, 2, 4, 5, 8], [L(1), Ri(1), K(3)], { longArm: true, boom: 2, pan: 2, dial: 'colours' }),
  arm4s: mk(4, [1, 2, 4, 7], [L(1), Ri(1), K(2)], { longArm: true, boom: 2, pan: 2, dial: 'colours' }),
};
for (const [id, room] of Object.entries(S)) if (!process.argv[2] || process.argv[2].split(',').includes(id)) report(id, room);
