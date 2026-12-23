/** Where the voice starts and ends in a recording (the service leaves up to a second of silence at the end). */
export function voiced(data: Float32Array, rate: number): { from: number; dur: number } {
  const win = Math.max(1, Math.round(rate / 100)), n = Math.floor(data.length / win), total = data.length / rate;
  const loud = (k: number) => { for (let i = k * win, e = i + win; i < e; i++) if (Math.abs(data[i]!) > 0.012) return true; return false; };
  let a = 0, b = n - 1;
  while (a < n && !loud(a)) a++;
  if (a >= n) return { from: 0, dur: total }; // nothing but silence: leave it alone
  while (b > a && !loud(b)) b--;
  const from = Math.max(0, a / 100 - 0.04), to = Math.min(total, (b + 1) / 100 + 0.1); // room for a soft first or last sound
  return { from, dur: to - from };
}
