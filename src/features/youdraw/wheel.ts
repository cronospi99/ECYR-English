/* How the prize wheel turns: every pin passes the flapper on a beat of the music. After a fast start, the
   last ten pins go by 4, 3, 2 and 1 per beat, and the wheel rests on the hit that ends the phrase
   (scripts/soundtrack/cues.py, y_spin, is written on these same moments). */
const PINS = [2, 2.25, 2.5, 2.75, 3, 3 + 1 / 3, 3 + 2 / 3, 4, 4.5, 5]; // beats at which the last ten pass
const END = 6;

/** Pins gone by at each beat, for a wheel that stops `half a seat` after pin number `total`. */
export function wheelCurve(total: number) {
  const x = [0, ...PINS, END], y = [0.5, ...PINS.map((_, i) => total - PINS.length + 1 + i), total + 0.5], n = x.length;
  const d = x.slice(1).map((v, i) => (y[i + 1]! - y[i]!) / (v - x[i]!));
  // smooth, never backwards (Fritsch–Carlson): starts at full speed and ends at rest
  const m = x.map((_, i) => (i === n - 1 ? 0 : i === 0 ? 1.8 * d[0]! : 2 / (1 / d[i - 1]! + 1 / d[i]!)));
  return (beat: number) => {
    if (beat <= 0) return y[0]!;
    if (beat >= END) return y[n - 1]!;
    let i = 0; while (beat > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!, t = (beat - x[i]!) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i]! + (t3 - 2 * t2 + t) * h * m[i]! + (3 * t2 - 2 * t3) * y[i + 1]! + (t3 - t2) * h * m[i + 1]!;
  };
}
