/* How many sentences are still needed, and which ones help. Every bad order that is found must be ruled out by some
   sentence of the plan, so the shortest plan is the smallest set that rules out all of them: bad orders are collected
   one by one, and the lock (plan.ts) checks each answer. Nothing is written down by hand. */
import { meaning, smallest, type LockRules, type Move, type Sentence } from './plan';

interface Set62 { a: number; b: number }
const meets = (x: Set62, y: Set62) => (x.a & y.a) !== 0 || (x.b & y.b) !== 0;
const within = (x: Set62, y: Set62) => (x.a & ~y.a) === 0 && (x.b & ~y.b) === 0;

export function createSolver(lock: LockRules, sentences: readonly Sentence[]) {
  const keys = [...new Set(sentences.map(meaning))], line = keys.map((k) => sentences.find((s) => meaning(s) === k)!);
  if (keys.length > 62) throw new Error('Too many meanings for one case');
  const one = (i: number): Set62 => (i < 31 ? { a: 1 << i, b: 0 } : { a: 0, b: 1 << (i - 31) });
  const join = (list: readonly number[]): Set62 => list.reduce((s, i) => { const o = one(i); return { a: s.a | o.a, b: s.b | o.b }; }, { a: 0, b: 0 });
  const indexes = (lines: readonly Sentence[]) => [...new Set(lines.map((s) => keys.indexOf(meaning(s))))].sort((a, b) => a - b);
  const linesOf = (list: readonly number[]) => list.map((i) => line[i]);

  /** Sentences that no good order obeys, alone; and groups that cannot all be true. */
  const alone = keys.map((_, i) => lock.feasible([line[i]]));
  const clashes: Set62[] = [];
  /** For each bad order found so far, the sentences that rule it out. */
  const bad: { by: Set62; list: number[] }[] = [];
  const learnt = new Set<string>();
  function learn(order: readonly Move[]) {
    const list = keys.flatMap((_, i) => (alone[i] && !lock.obeys(order, line[i]) ? [i] : [])), id = list.join();
    if (!learnt.has(id)) { learnt.add(id); bad.push({ by: join(list), list }); bad.sort((x, y) => x.list.length - y.list.length); }
  }
  const okay = new Map<string, boolean>(), sound = new Map<string, boolean>();
  function feasible(list: readonly number[]): boolean {
    const k = list.join(), old = okay.get(k);
    if (old !== undefined) return old;
    const yes = list.every((i) => alone[i]) && lock.feasible(linesOf(list));
    if (!yes && list.every((i) => alone[i])) clashes.push(join(smallest(list, (some) => !lock.feasible(linesOf(some)))));
    okay.set(k, yes);
    return yes;
  }
  /** Is this plan good in every order? If not, its bad orders are remembered. */
  function safe(list: readonly number[]): boolean {
    const k = list.join(), old = sound.get(k);
    if (old !== undefined) return old;
    const found = lock.dangers(linesOf(list));
    found.forEach(learn);
    const yes = !found.length && feasible(list);
    sound.set(k, yes);
    return yes;
  }

  /** Plans with `more` sentences on top of `start` that rule out every bad order known. Stops at the first if `any`. */
  function search(start: readonly number[], more: number, any: boolean): number[][] {
    const out = new Map<string, number[]>(), been = new Set<string>();
    const go = (list: readonly number[], left: number): boolean => {
      const id = list.join();
      if (been.has(id)) return false;
      been.add(id);
      const has = join(list);
      if (clashes.some((c) => within(c, has))) return false;
      let first: (typeof bad)[number] | undefined, used: Set62 = { a: 0, b: 0 }, need = 0;
      for (const o of bad) {
        if (meets(o.by, has)) continue;
        first ??= o;
        if (meets(o.by, used)) continue; // orders with nothing in common need a sentence each
        need++;
        used = { a: used.a | o.by.a, b: used.b | o.by.b };
        if (need > left) return false;
      }
      if (!first) { out.set(id, [...list]); return any; }
      return first.list.some((i) => go([...list, i].sort((x, y) => x - y), left - 1));
    };
    go(start, more);
    return [...out.values()];
  }

  const memo = new Map<string, { togo: number; plan: number[] }>();
  /** The fewest sentences still needed (Infinity = something already said has to go) and one way to do it. */
  function best(list: readonly number[]): { togo: number; plan: number[] } {
    const k = list.join(), old = memo.get(k);
    if (old) return old;
    let found = { togo: Infinity, plan: [] as number[] };
    if (feasible(list)) {
      safe(list);
      for (let n = 0; n <= 12 && found.togo === Infinity;) {
        const [plan] = search(list, n, true);
        if (!plan) n++;
        else if (feasible(plan) && safe(plan)) found = { togo: n, plan };
      }
    }
    memo.set(k, found);
    return found;
  }
  /** Every shortest plan from the start. */
  function all(): Sentence[][] {
    const n = best([]).togo;
    for (;;) {
      const plans = search([], n, false), wrong = plans.filter((p) => !feasible(p) || !safe(p));
      if (!wrong.length) return plans.map(linesOf);
    }
  }
  return {
    meanings: keys,
    togo: (lines: readonly Sentence[]) => best(indexes(lines)).togo,
    /** One shortest way to finish: only what is missing. */
    missing: (lines: readonly Sentence[]) => { const at = indexes(lines); return linesOf(best(at).plan.filter((i) => !at.includes(i))); },
    /** Can a plan with all these be finished? It is not enough that they allow some good order: if no sentence can rule
        out the bad ones that are left, something has to go. */
    fits: (lines: readonly Sentence[]) => best(indexes(lines)).togo < Infinity,
    all,
  };
}
export type Solver = ReturnType<typeof createSolver>;
