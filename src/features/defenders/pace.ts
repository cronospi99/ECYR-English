/* Language Defenders — how hard the battle pushes back. The game reads how it is going (answers, how far the crowd
   gets, who is lost) and moves one number, `level`: 0 is the difficulty that was chosen, below 0 the battle eases off,
   above 0 it grows. It eases off at any difficulty; it only grows where `rises` says so (Hard and Extreme).
   Pure logic, no drawing. The figures come from whole battles played by scripts/test-defenders-pace.mjs. */

/** As far as it goes each way. */
export const LOWEST = -3, HIGHEST = 9;
const BEAT = 8;            // seconds of fight between one look and the next
const RECENT = 8;          // answers it remembers
const FRONT = 0.38;        // share of the yard the crowd can take with the player still at ease
const DEEP = 0.72;         // from here on they are close to the door

export class Pace {
  level = 0;
  private top = 0;         // as far as it may grow in this wave
  private told = 0;        // the last step the player was told about
  private answers: boolean[] = [];
  private missed = 0;      // wrong answers in a row
  private since = 0;       // seconds of fight since the last look, and what happened in them
  private far = 0;
  private lost = 0;
  private breached = false;
  private readonly rises: number;
  private readonly on: boolean;

  /** `rises`: how much higher it may go with each wave (0: never past what was chosen). */
  constructor(rises: number, on = true) { this.rises = rises; this.on = on; }

  private ease(by: number, floor = LOWEST) { if (this.on && this.level > floor) this.level = Math.max(floor, this.level - by); }
  private press(by: number) { if (this.on && this.level < this.top) this.level = Math.min(this.top, this.level + by); }

  /** A wave begins. The ceiling opens little by little: nobody meets a hard battle all of a sudden. */
  wave(n: number) { this.top = Math.min(HIGHEST, Math.max(0, n - 1) * this.rises); }

  /** Share of right answers lately; `null` while there are too few to tell. */
  get aim(): number | null {
    return this.answers.length < 4 ? null : this.answers.filter(Boolean).length / this.answers.length;
  }

  answer(ok: boolean) {
    this.answers.push(ok);
    if (this.answers.length > RECENT) this.answers.shift();
    this.missed = ok ? 0 : this.missed + 1;
    // two misses in a row cost two defenders: that alone is a reason to give some air
    if (this.missed >= 2) this.ease(this.level > 0 ? 1 : 0.5, -2);
  }

  /** A defender was pushed out. Walls are there for that, so they count for less. */
  lose(wall = false) { this.lost += wall ? 0.35 : 1; }

  /** Someone got to the door and a flying book had to go out. */
  breach() { this.breached = true; this.ease(this.level > 0 ? 2 : 0.9); }

  /** Called while a crowd is on the board; `far` is how much of the yard the leader has crossed (0–1). */
  fight(dt: number, far: number) {
    this.far = Math.max(this.far, far);
    if ((this.since += dt) < BEAT) return;
    const { lost, breached, aim, level } = this, deep = this.far;
    this.since = this.far = this.lost = 0; this.breached = false;
    if (breached) return;                                                     // already answered
    const sharp = aim !== null && aim >= 0.85 && !this.missed;
    if (lost >= 2 || deep > DEEP) this.ease(level > 0 ? 1.5 : sharp ? 0.15 : 0.5);
    else if (aim !== null && aim < 0.6) this.ease(0.35, -2);
    else if (level > 0 && deep > 0.5) this.ease(Math.min(level, 0.6));        // it has found its match: no need to press further
    else if (deep < FRONT && lost < 1) {
      if (level < 0) this.press(Math.min(-level, 0.25));                      // recovered: back to what was chosen, without a jump
      else if (sharp) this.press(deep < 0.25 ? 0.7 : 0.3);
    }
  }

  /** Has it grown enough since the last time to be worth a word? */
  get grew(): boolean {
    const step = Math.floor((this.level + 0.8) / 2);
    if (step <= this.told) return false;
    this.told = step;
    return true;
  }

  /* ---------- what it changes (1 = as the chosen difficulty says) ---------- */
  private mix(down: number, up: number) { return 1 + this.level * (this.level < 0 ? down : up); }
  /** Resistance of those who come in from now on. Bosses and drones do not grow: they are the ones that already get through. */
  hp(rare = false) { return rare && this.level > 0 ? 1 : this.mix(0.13, 0.22); }
  /** Walking speed, also of those already on the board. */
  get speed() { return this.mix(0.06, 0.015); }
  /** Size of the next wave. */
  get crowd() { return this.mix(0.08, 0.04); }
  /** Seconds between one and the next. */
  get gap() { return this.level < 0 ? 1 - this.level * 0.12 : 1 / (1 + this.level * 0.04); }
  /** Seconds between the ideas that fall from the sky: sooner when things go badly. */
  get ideas() { return this.level < 0 ? 1 / (1 - this.level * 0.25) : 1; }
  /** Brings the tougher characters a little forward, or holds them back. */
  get bias() { return this.level * (this.level < 0 ? 0.5 : 0.35); }
}
