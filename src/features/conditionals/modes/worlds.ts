/* Possible worlds: the small engine shared by the modes that are about knowing.
   A puzzle is a set of variables with their values, what is known from the start and some clues;
   each clue throws worlds away. A statement is checked against the worlds that are left.
   Nothing here knows about a mode. Ready for the next ones, with no changes:
   - Testimony: a variable per witness ("honest" | "liar"); a statement p by w is `when(honest(w), p, not(p))`.
   - Balance and Sequence: a variable per piece or step with its place as a number, `different(...)`, and `test` to compare two. */

export type Value = string | number;
export type World = Readonly<Record<string, Value>>;
export type Domains = Readonly<Record<string, readonly Value[]>>;
/** Something that is true or false in each world. */
export type Prop = (w: World) => boolean;
export type Certainty = 'must' | 'might' | 'cant';

export interface Clue<Id extends string = string> { id: Id; holds: Prop }
export interface Puzzle {
  vars: Domains;
  /** True in every world: what the player is told at the start. */
  base: readonly Prop[];
}

/* ---------- writing statements ---------- */

export type Cond<D extends Domains> = { readonly [K in keyof D]?: D[K][number] | readonly D[K][number][] };
/** `const is = about(vars)`: then `is({ who: 'X', when: ['dusk', 'dawn'] })`, checked by the compiler. */
export const about = <D extends Domains>(_: D) => (cond: Cond<D>): Prop => {
  const pairs = Object.entries(cond) as [string, Value | readonly Value[]][];
  return (w) => pairs.every(([k, v]) => (Array.isArray(v) ? v.includes(w[k]) : w[k] === v));
};
export const not = (p: Prop): Prop => (w) => !p(w);
export const all = (...ps: readonly Prop[]): Prop => (w) => ps.every((p) => p(w));
export const some = (...ps: readonly Prop[]): Prop => (w) => ps.some((p) => p(w));
/** If `p` then `yes`, otherwise `no` (or nothing in particular). */
export const when = (p: Prop, yes: Prop, no?: Prop): Prop => (w) => (p(w) ? yes(w) : !no || no(w));
/** These variables never share a value. */
export const different = (...keys: readonly string[]): Prop => (w) => new Set(keys.map((k) => w[k])).size === keys.length;
export const equals = (a: World): Prop => (w) => Object.keys(a).every((k) => a[k] === w[k]);

/* ---------- asking ---------- */

/** Every world that fits what is known at the start, always in the same order. */
export function worldsOf(p: Puzzle): World[] {
  let out: World[] = [{}];
  for (const [k, values] of Object.entries(p.vars)) out = out.flatMap((w) => values.map((v) => ({ ...w, [k]: v })));
  return out.filter(all(...p.base));
}

/** The worlds left after these clues. */
export const left = (worlds: readonly World[], clues: readonly { holds: Prop }[]): World[] => worlds.filter((w) => clues.every((c) => c.holds(w)));

/** True in all the worlds, in some or in none. */
export function certainty(worlds: readonly World[], p: Prop): Certainty {
  const n = worlds.filter(p).length;
  return n === 0 ? 'cant' : n === worlds.length ? 'must' : 'might';
}

/** A world where the statement is (or is not) true; `avoid` is only used if there is no other. */
export function example(worlds: readonly World[], p: Prop, truth = true, avoid?: World): World | undefined {
  const fits = worlds.filter((w) => p(w) === truth);
  return fits.find((w) => !avoid || !equals(avoid)(w)) ?? fits[0];
}

/** Clues that would still throw some world away. */
export const relevant = <C extends { holds: Prop }>(worlds: readonly World[], clues: readonly C[]): C[] => clues.filter((c) => !worlds.every(c.holds));

/** All the smallest groups of clues that prove a statement or its opposite (empty = they do not decide it). */
export function proofs<C extends { holds: Prop }>(worlds: readonly World[], clues: readonly C[], p: Prop): C[][] {
  const found: C[][] = [];
  const masks = Array.from({ length: 1 << clues.length }, (_, m) => m).sort((a, b) => bits(a) - bits(b) || a - b);
  const done: number[] = [];
  for (const m of masks) {
    if (done.some((d) => (d & m) === d)) continue;
    const group = clues.filter((_, i) => m & (1 << i));
    if (certainty(left(worlds, group), p) === 'might') continue;
    done.push(m);
    found.push(group);
  }
  return found;
}
const bits = (n: number): number => (n === 0 ? 0 : (n & 1) + bits(n >> 1));

/** Values each variable can still have: what a notebook shows. */
export function options(worlds: readonly World[]): Record<string, Value[]> {
  const out: Record<string, Value[]> = {};
  for (const w of worlds) for (const k of Object.keys(w)) if (!(out[k] ??= []).includes(w[k])) out[k].push(w[k]);
  return out;
}

/** One answer only: the same value in every world for each variable asked about (all of them by default). */
export function solved(worlds: readonly World[], goal?: readonly string[]): boolean {
  return worlds.length > 0 && (goal ?? Object.keys(worlds[0])).every((k) => worlds.every((w) => w[k] === worlds[0][k]));
}
