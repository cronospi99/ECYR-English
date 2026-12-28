/* Copy of src/lib/soundtrack/pulse.ts, written by scripts/build-pulse.mjs: edit that file, not this one. */
/* The pulse: the clock that music played live (note by note, no files) shares with its effects.
   The conductor (conductor.ts) does the same job for music that comes in files.

   A game's sequencer asks `take()` for the next sixteenth and its exact moment. The effects ask the same clock:
   - `snap`: when the next beat, half or sixteenth falls, for whatever the player did not cause (bells, banners, prizes).
   - `run`: moments for a run of notes that answers the player: the first one now, the rest on the beat.
   - `land`: the music reaches a moment (the clock at zero, GO!) exactly on the first beat of a bar. It gets there
     by playing a hair faster or slower; the last seconds go at a round tempo, so every second is a beat.
   Times are seconds of the audio clock (AudioContext.currentTime). No imports: public/modules uses it too
   (scripts/build-pulse.mjs writes that copy). */
interface Line { n: number; t: number; d: number }

/** Sixteenths in a bar. */
export const BAR = 16;
/** A subdivision this close behind (seconds) still counts as now: the ear forgives it, a late hit it doesn't. */
const LATE = 0.045;
/** How much the tempo may bend without being noticed. */
const BEND = 0.045;

export class Pulse {
  bpm: number;
  /** The next sixteenth to play and its moment. */
  n = 0; t = 0;
  on = false;
  /** The moment the music is heading for (0: none). */
  goal = 0;
  /** The step that falls there. */
  goalN = -1;
  private lines: Line[] = [];
  /** Tempo changes ahead: from step n, d seconds a step. */
  private plan: { n: number; d: number }[] = [];

  constructor(bpm: number) { this.bpm = bpm; }

  /** Seconds in a sixteenth, now. */
  get d() { return this.lines.length ? this.lines[this.lines.length - 1]!.d : 15 / this.bpm; }
  /** Step n sounds at t (from the top by default). */
  start(t: number, n = 0) { this.n = n; this.t = t; this.on = true; this.goal = 0; this.goalN = -1; this.plan = []; this.lines = [{ n, t, d: 15 / this.bpm }]; }
  stop() { this.on = false; this.goal = 0; this.plan = []; this.lines = []; }
  /** Another tempo from the next step on. */
  tempo(bpm: number) { this.bpm = bpm; if (this.on && !this.goal) this.line(15 / bpm); }

  /** The next sixteenth: its number, its moment and how long it lasts. Then the clock moves on. */
  take() {
    const step = { n: this.n, t: this.t, d: this.d };
    this.n++; this.t += step.d;
    while (this.plan.length && this.n >= this.plan[0]!.n) this.line(this.plan.shift()!.d);
    if (this.goal && this.n > this.goalN + 1) { this.goal = 0; this.goalN = -1; }
    return step;
  }
  /** The tab slept: go on from where the music should be, without playing what was missed. */
  skip(now: number) { if (this.on && this.t < now) while (this.t < now) this.take(); }

  private line(d: number) {
    const l = this.lines[this.lines.length - 1]!;
    if (Math.abs(l.d - d) < 1e-9) return;
    if (l.n === this.n) l.d = d; else this.lines.push({ n: this.n, t: this.t, d });
    if (this.lines.length > 12) this.lines.shift();
  }
  private at(t: number) { let l = this.lines[0]!; for (const x of this.lines) if (x.t <= t) l = x; return l; }
  /** The step (with decimals) that sounds at t. */
  step(t: number) { if (!this.on) return 0; const l = this.at(t); return l.n + (t - l.t) / l.d; }
  /** The moment of a step. */
  time(n: number) { let l = this.lines[0]!; for (const x of this.lines) if (x.n <= n) l = x; return l.t + (n - l.n) * l.d; }

  /** The next multiple of `grid` sixteenths from t on (t itself with the music off). */
  snap(t: number, grid = 1) {
    if (!this.on) return t;
    const l = this.at(t), k = (l.n + (t - l.t) / l.d) / grid, f = Math.floor(k);
    return Math.max(t, this.time(((k - f) * grid * l.d < LATE ? f : f + 1) * grid));
  }
  /** Moments for `count` notes that answer the player: the first at t, the others every `grid` sixteenths. */
  run(t: number, count: number, grid = 1) {
    const out = [t], d = this.d * grid;
    let next = this.on ? this.time((Math.floor(this.step(t) / grid + 1e-6) + 1) * grid) : t + d;
    if (next - t < Math.min(0.05, d * 0.6)) next += d; // too close to the first one to be told apart
    for (let i = 1; i < count; i++) out.push(next + (i - 1) * d);
    return out;
  }

  /** The music falls on the first beat of a bar at `T`, with the last `secs` seconds at `bpm` (120: two beats a second).
      Call it as often as you like: differences under `slack` seconds (a clock that comes over the network) are ignored. */
  land(T: number, { secs = 10, bpm = 120, slack = 0.06 } = {}) {
    if (!this.on || Math.abs(T - this.goal) < slack) return;
    const own = 15 / this.bpm, fast = 15 / bpm, left = T - this.t;
    if (left < fast * 2) return;
    this.goal = T; this.plan = [];
    // the last stretch starts on a bar if it is a whole number of bars; its end always does
    const end = Math.round(secs / fast), mid = left - end * fast;
    if (mid > own * 2) {
      const want = mid / own, k0 = (((-end - this.n) % BAR) + BAR) % BAR; // steps to a place from which `end` steps reach a bar
      let k = k0 + Math.round((want - k0) / BAR) * BAR;
      if (k < 1) k += BAR;
      if (Math.abs(want / k - 1) > BEND) { // too little road to bend: move to the place in the bar that fits
        k = Math.max(1, Math.round(want)); this.jump((((-end - k) % BAR) + BAR) % BAR);
      }
      this.line(mid / k); this.goalN = this.n + k + end; this.plan.push({ n: this.n + k, d: fast }, { n: this.goalN, d: own });
    } else {
      const k = Math.max(1, Math.round(left / fast)); this.jump((((-k) % BAR) + BAR) % BAR);
      this.line(left / k); this.goalN = this.n + k; this.plan.push({ n: this.goalN, d: own });
    }
  }
  /** Forget the goal (the clock stopped): back to the music's own tempo. */
  free() { if (!this.goal) return; this.goal = 0; this.goalN = -1; this.plan = []; if (this.on) this.line(15 / this.bpm); }
  /** Go to another place of the same bar (the nearest one). */
  private jump(place: number) {
    const now = ((this.n % BAR) + BAR) % BAR; let by = place - now; if (by > BAR / 2) by -= BAR; if (by < -BAR / 2) by += BAR;
    if (!by) return;
    const n = this.n + by < 0 ? this.n + by + BAR : this.n + by, d = this.d;
    this.n = n; this.lines = [{ n, t: this.t, d }];
  }
}

/** MIDI note → Hz. */
export const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
/** The closest frequency whose note is one of `notes` (pitch classes 0-11, C = 0): any effect, in the key of the music. */
export function tune(f: number, notes: readonly number[]) {
  const m = 69 + 12 * Math.log2(f / 440); let best = m, gap = 99;
  for (let k = Math.floor(m) - 6; k <= m + 7; k++) if (notes.includes(((k % 12) + 12) % 12) && Math.abs(k - m) < gap) { gap = Math.abs(k - m); best = k; }
  return hz(best);
}
/** Step i of a ladder made of `notes` (pitch classes) from MIDI note `from` up: streaks, coins, combos. */
export function rung(i: number, from: number, notes: readonly number[]) {
  let m = from; for (let k = -1; ; m++) if (notes.includes(((m % 12) + 12) % 12) && ++k >= i) return hz(m);
}

/** The curtain between the music and the speakers: closed, the music is quiet and muffled, so a question can be read. */
export class Curtain {
  readonly in: GainNode;
  private low: BiquadFilterNode; private c: BaseAudioContext;
  constructor(c: BaseAudioContext, out: AudioNode) {
    this.c = c; this.in = c.createGain(); this.low = c.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 18_000; this.low.Q.value = 0.4;
    this.in.connect(this.low); this.low.connect(out);
  }
  close(on: boolean, level = 0.5, cut = 900) {
    const t = this.c.currentTime;
    this.in.gain.cancelScheduledValues(t); this.in.gain.setTargetAtTime(on ? level : 1, t, on ? 0.12 : 0.3);
    this.low.frequency.cancelScheduledValues(t); this.low.frequency.setTargetAtTime(on ? cut : 18_000, t, on ? 0.12 : 0.35);
  }
}
