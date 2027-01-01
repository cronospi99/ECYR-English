/* The stubborn scale. No weight is written anywhere: there are only the worlds that fit what is known and what has been
   read. Asked something, the scale gives the possible reading that leaves most work to do, so luck does not exist, and
   the fewest measures of a case is an exact number: the best player needs that many and nobody can do it with less.
   What was never shown is not true "by chance" either: if something can go wrong, it does (see session.ts). */
import { worldsOf, type World } from '../worlds';
import { loadingsOf, measureId, measuresOf, read, trouble, type Loading, type Measure, type Reading, type Room } from './room';

/** A set of worlds, by their place in the list. */
export type Worlds = Uint32Array;
const ones = (x: number) => { let n = x - ((x >>> 1) & 0x55555555); n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };
export const sizeOfSet = (a: Worlds) => { let n = 0; for (let i = 0; i < a.length; i++) n += ones(a[i]); return n; };
export const both = (a: Worlds, b: Worlds): Worlds => { const o = new Uint32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] & b[i]; return o; };
export const inside = (a: Worlds, b: Worlds) => { for (let i = 0; i < a.length; i++) if (a[i] & ~b[i]) return false; return true; };
export const isEmpty = (a: Worlds) => { for (let i = 0; i < a.length; i++) if (a[i]) return false; return true; };
const common = (a: Worlds, b: Worlds) => { let n = 0; for (let i = 0; i < a.length; i++) n += ones(a[i] & b[i]); return n; };
const keyOf = (a: Worlds) => { let s = ''; for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i] >>> 16, a[i] & 0xffff); return s; };

/** Of two readings that leave the same work, the first of these: level comes before any other. */
const ORDER: readonly Reading[] = ['level', 'left-slightly', 'right-slightly', 'left', 'right', 'left-far', 'right-far', 'yes', 'no'];
/** No case needs more than this. */
const DEEPEST = 7;

export function createSolver(room: Room, measures: readonly Measure[] = measuresOf(room)) {
  const worlds = worldsOf({ vars: room.vars, base: room.base });
  const setOf = (holds: (w: World) => boolean): Worlds => { const s = new Uint32Array((worlds.length + 31) >> 5); worlds.forEach((w, i) => { if (holds(w)) s[i >> 5] |= 1 << (i & 31); }); return s; };
  const everything = setOf(() => true);
  const list = (s: Worlds) => worlds.filter((_, i) => s[i >> 5] & (1 << (i & 31)));

  /** What is left after each reading that a measure can give. */
  function split(m: Measure): { reading: Reading; left: Worlds }[] {
    const all = worlds.map((w) => read(room, m, w));
    return ORDER.filter((x) => all.includes(x)).map((reading) => ({ reading, left: setOf((w) => read(room, m, w) === reading) }));
  }
  const cuts = new Map<string, { m: Measure; cells: Worlds[] }>();
  for (const m of measures) {
    const cells = split(m).map((c) => c.left), k = cells.map(keyOf).sort().join('/');
    if (cells.length > 1 && !cuts.has(k)) cuts.set(k, { m, cells });
  }
  const moves = [...cuts.values()];
  const loadings = loadingsOf(room).map((l) => ({ l, good: setOf((w) => !trouble(room, l, w)) })), goods = [...new Map(loadings.filter((x) => !isEmpty(x.good)).map((x) => [keyOf(x.good), x.good])).values()];
  /** A loading that is right in all these worlds. */
  const proven = (s: Worlds): Loading | null => loadings.find((x) => inside(s, x.good))?.l ?? null;
  const widest = Math.max(...moves.map((x) => x.cells.length), 1);

  /** Some loading is right in every world of both sets. The inner loop of everything: nothing is created here. */
  const covered = (a: Worlds, b: Worlds): boolean => {
    const n = a.length;
    for (let g = 0; g < goods.length; g++) { const good = goods[g]; let i = 0; while (i < n && !(a[i] & b[i] & ~good[i])) i++; if (i === n) return true; }
    return false;
  };
  /** One measure is enough: whatever it reads, some loading is right. */
  const lastMove = (s: Worlds): Measure | null => {
    for (const { m, cells } of moves) { let k = 0; while (k < cells.length && covered(s, cells[k])) k++; if (k === cells.length) return m; }
    return null;
  };
  const cannot = new Map<string, number>(), can = new Map<string, number>();
  /** Is it enough with `n` measures, whatever they read? Returns the first of them. */
  function within(s: Worlds, n: number): Measure | true | null {
    if (covered(s, s)) return true;
    if (n === 0) return null;
    if (n === 1) return lastMove(s);
    const k = keyOf(s);
    if ((cannot.get(k) ?? -1) >= n) return null;
    let most = 0;
    const total = sizeOfSet(s);
    for (const g of goods) { const c = common(s, g); if (c > most) most = c; }
    if (most * widest ** n >= total) {
      const tries: { m: Measure; parts: Worlds[]; top: number }[] = [], seen = new Set<string>();
      for (const { m, cells } of moves) {
        const parts: Worlds[] = [];
        let top = 0;
        for (const c of cells) { const x = both(s, c), size = sizeOfSet(x); if (size) { parts.push(x); if (size > top) top = size; } }
        if (parts.length < 2) continue;
        const id = parts.map(keyOf).sort().join('/');
        if (!seen.has(id)) { seen.add(id); tries.push({ m, parts: parts.sort((a, b) => sizeOfSet(b) - sizeOfSet(a)), top }); }
      }
      tries.sort((a, b) => a.top - b.top);
      for (const t of tries) if (t.parts.every((x) => (can.get(keyOf(x)) ?? Infinity) <= n - 1 || within(x, n - 1))) { can.set(k, Math.min(n, can.get(k) ?? n)); return t.m; }
    }
    cannot.set(k, n);
    return null;
  }
  const memo = new Map<string, { togo: number; next: Measure | null }>();
  /** The measures still needed from these worlds, and the one to begin with. */
  function best(s: Worlds): { togo: number; next: Measure | null } {
    const k = keyOf(s), old = memo.get(k);
    if (old) return old;
    let out: { togo: number; next: Measure | null } = { togo: Infinity, next: null };
    for (let n = 0; n <= DEEPEST && out.togo === Infinity; n++) { const m = within(s, n); if (m) out = { togo: n, next: m === true ? null : m }; }
    memo.set(k, out);
    return out;
  }
  const replies = new Map<string, Reading>();
  /** What the scale says: of the readings that are possible, the one that leaves most to do. */
  function reply(s: Worlds, m: Measure): Reading {
    const k = `${measureId(m)}/${keyOf(s)}`, old = replies.get(k);
    if (old) return old;
    let out: Reading | null = null, top = -1;
    for (const { reading, left } of split(m)) {
      const x = both(s, left);
      if (isEmpty(x)) continue;
      const n = best(x).togo;
      if (n > top) { top = n; out = reading; }
    }
    replies.set(k, out!);
    return out!;
  }
  const after = (s: Worlds, m: Measure, x: Reading): Worlds => both(s, setOf((w) => read(room, m, w) === x));
  return { worlds, everything, setOf, list, moves, loadings, proven, best, reply, after };
}
export type Solver = ReturnType<typeof createSolver>;
