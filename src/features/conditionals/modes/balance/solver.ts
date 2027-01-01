/* How many more measures it takes until the board PROVES where everything goes: some loading that is right in every
   world that is left. A measure throws out the worlds where it would have read something else; so, for each loading,
   the worlds where it goes wrong have to be thrown out, and the question is the fewest measures that do it. */
import { worldsOf, type World } from '../worlds';
import { loadingsOf, measuresOf, read, trouble, type Loading, type Measure, type Reading, type Room } from './room';

/** A set of worlds, by their place in the list. */
export type Worlds = Uint32Array;
const popcount = (x: number) => { let n = x - ((x >>> 1) & 0x55555555); n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
export const sizeOfSet = (a: Worlds) => { let n = 0; for (const x of a) n += popcount(x); return n; };
export const both = (a: Worlds, b: Worlds): Worlds => a.map((x, i) => x & b[i]);
export const without = (a: Worlds, b: Worlds): Worlds => a.map((x, i) => x & ~b[i]);
export const inside = (a: Worlds, b: Worlds) => a.every((x, i) => (x & ~b[i]) === 0);
const first = (a: Worlds) => { for (let i = 0; i < a.length; i++) if (a[i]) return i * 32 + 31 - Math.clz32(a[i] & -a[i]); return -1; };
const has = (a: Worlds, n: number) => (a[n >> 5] & (1 << (n & 31))) !== 0;

export function createSolver(room: Room, truth: World) {
  const worlds = worldsOf({ vars: room.vars, base: room.base });
  const setOf = (holds: (w: World) => boolean): Worlds => { const s = new Uint32Array((worlds.length + 31) >> 5); worlds.forEach((w, i) => { if (holds(w)) s[i >> 5] |= 1 << (i & 31); }); return s; };
  const everything = setOf(() => true), keys = Object.keys(truth);
  const real = worlds.findIndex((w) => keys.every((k) => w[k] === truth[k]));
  if (real < 0) throw new Error('The truth does not fit what is known');

  /** What is left after a reading. */
  const after = (m: Measure, x: Reading) => setOf((w) => read(room, m, w) === x);
  const measures = measuresOf(room).map((m) => ({ m, left: after(m, read(room, m, truth)) })), kinds = new Map<string, { m: Measure; left: Worlds }>();
  for (const x of measures) if (!kinds.has(x.left.join())) kinds.set(x.left.join(), x);
  const useful = [...kinds.values()].filter((x) => sizeOfSet(x.left) < worlds.length);

  const loadings = loadingsOf(room).map((l) => ({ l, good: setOf((w) => !trouble(room, l, w)) })).filter((x) => sizeOfSet(x.good) > 0);
  const right = loadings.filter((x) => has(x.good, real)), goods = [...new Map(right.map((x) => [x.good.join(), x.good])).values()];
  /** A loading that is right in all these worlds. */
  const proven = (s: Worlds): Loading | null => loadings.find((x) => inside(s, x.good))?.l ?? null;

  const failed = new Map<string, number>();
  function clear(bad: Worlds, n: number): Measure[] | null {
    const w = first(bad);
    if (w < 0) return [];
    if (n === 0) return null;
    const k = bad.join();
    if ((failed.get(k) ?? 0) >= n) return null;
    const cuts = useful.map((x) => ({ x, rest: both(bad, x.left) })), total = sizeOfSet(bad), most = Math.max(...cuts.map((c) => total - sizeOfSet(c.rest)));
    if (most * n >= total) for (const { x, rest } of cuts) {
      if (has(x.left, w)) continue; // it has to throw out this world sooner or later
      const more = clear(rest, n - 1);
      if (more) return [x.m, ...more];
    }
    failed.set(k, n);
    return null;
  }
  const memo = new Map<string, { togo: number; plan: Measure[] }>();
  /** The fewest measures still needed from these worlds (Infinity if the truth is not among them). */
  function best(s: Worlds): { togo: number; plan: Measure[] } {
    const k = s.join(), old = memo.get(k);
    if (old) return old;
    let out = { togo: Infinity, plan: [] as Measure[] };
    if (has(s, real)) {
      if (proven(s)) out = { togo: 0, plan: [] };
      else for (let n = 1; n <= 9 && out.togo === Infinity; n++) for (const g of goods) { const plan = clear(without(s, g), n); if (plan) { out = { togo: n, plan }; break; } }
    }
    memo.set(k, out);
    return out;
  }
  return { worlds, everything, real, setOf, after, measures, loadings, right, proven, best, holdsTruth: (s: Worlds) => has(s, real), pick: (s: Worlds) => worlds[first(s)] as World | undefined };
}
export type Solver = ReturnType<typeof createSolver>;
