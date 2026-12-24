/* Class Wars — shuffling, with or without a seed. */
import type { Q } from './questions';

export function shuffle<T>(arr: T[], rand = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Repeatable random numbers (the same seed gives the same order, e.g. after a reload). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shuffle the options of each question (answer index follows). */
export function shuffleOptions(qs: Q[], rand = Math.random): Q[] {
  return qs.map((x) => {
    const order = shuffle(x.o.map((_, i) => i), rand);
    return { q: x.q, o: order.map((i) => x.o[i]), a: order.indexOf(x.a) };
  });
}
