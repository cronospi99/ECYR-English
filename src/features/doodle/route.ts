/* Who continues which story when the crew has changed on the way (somebody joined late). With the same crew
   from the start the stories simply rotate (game.ts); here every step is a small matching problem. */

/** Cheapest way to give each row its own column (Hungarian method, square matrix). Returns the column of each row. */
export function match(cost: number[][]): number[] {
  const n = cost.length, u = Array<number>(n + 1).fill(0), v = Array<number>(n + 1).fill(0), p = Array<number>(n + 1).fill(0), way = Array<number>(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    const min = Array<number>(n + 1).fill(Infinity), used = Array<boolean>(n + 1).fill(false);
    let j0 = 0;
    p[0] = i;
    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let d = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const c = cost[i0 - 1]![j - 1]! - u[i0]! - v[j]!;
        if (c < min[j]!) { min[j] = c; way[j] = j0; }
        if (min[j]! < d) { d = min[j]!; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]!]! += d; v[j]! -= d; } else min[j]! -= d;
      j0 = j1;
    } while (p[j0]);
    do { const j1 = way[j0]!; p[j0] = p[j1]!; j0 = j1; } while (j0);
  }
  const out = Array<number>(n).fill(0);
  for (let j = 1; j <= n; j++) out[p[j]! - 1] = j - 1;
  return out;
}

/** A story for each player: never the one they have just touched, and one they haven't seen while there is any.
    `seen[c]` = who has made each step of story c so far, in order. */
export function route(order: string[], seen: string[][], step: number): number[] {
  const n = order.length;
  return match(order.map((p, pi) => seen.map((by, c) => {
    const times = by.filter((x) => x === p).length;
    return (by[by.length - 1] === p ? 1000 : 0) + times * 20 + ((((pi - step - c) % n) + n) % n) / n;
  })));
}
