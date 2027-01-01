/* How the big scale and the bathyscaphe move. Plain numbers, fixed steps, no three.js: the same push gives the same swing. */

/** The beam: a heavy arm on a knife edge with an oil damper. Angles in radians, positive = the right side goes down. */
export const BEAM = { most: 0.2, pull: 26, drag: 3.1 } as const;
const STEP = 1 / 120;
export class Beam {
  angle = 0; speed = 0; goal = 0; private left = 0;
  /** -1..1: where it has to come to rest. */
  lean(x: number) { this.goal = x * BEAM.most; }
  step(dt: number) {
    for (this.left += Math.min(dt, 0.1); this.left >= STEP; this.left -= STEP) {
      this.speed += ((this.goal - this.angle) * BEAM.pull - this.speed * BEAM.drag) * STEP; this.angle += this.speed * STEP;
      const top = BEAM.most * 1.12; if (Math.abs(this.angle) > top) { this.angle = Math.sign(this.angle) * top; this.speed *= -0.25; } // the stop of the column
    }
    return this.angle;
  }
  rest() { this.angle = this.goal; this.speed = 0; this.left = 0; }
  get still() { return Math.abs(this.angle - this.goal) < 0.004 && Math.abs(this.speed) < 0.02; }
}

/** What happens when the lever is pulled. */
export type Fate = 'steady' | 'gives-way' | 'bobs' | 'crooked';
export const DIVE = { hold: 7.3, water: 5.0, foot: 2.74, float: 5.35, half: 4.75 } as const;
/** Seconds each one takes, until the sub is down or hanging again. */
export const LASTS: Record<Fate, number> = { steady: 5.2, 'gives-way': 4.6, bobs: 5.2, crooked: 5.4 };
/** How far it heels, in radians. */
export const HEEL = 0.36;

/** The sub on its way down: a body in water, with weight, drag and something that rights it. */
export class Dive {
  y: number = DIVE.hold; vy = 0; roll = 0; spin = 0; t = -1; fate: Fate = 'steady'; side = 1;
  /** 0..1: how far a shelf has given way. */
  fold = 0;
  private left = 0;
  get running() { return this.t >= 0 && this.t < LASTS[this.fate]; }
  get done() { return this.t >= LASTS[this.fate]; }
  /** Somebody let go of the lever. `side`: -1 heels to the left, 1 to the right. */
  go(fate: Fate, side = 1) { this.reset(); this.fate = fate; this.side = side; this.t = 0; }
  reset() { this.y = DIVE.hold; this.vy = this.roll = this.spin = this.fold = this.left = 0; this.t = -1; }
  /** Straight to how it ends. */
  finish() { this.t = LASTS[this.fate]; this.vy = this.spin = 0; this.roll = 0; this.y = this.fate === 'steady' ? DIVE.foot : DIVE.hold; this.fold = this.fate === 'gives-way' ? 1 : 0; }
  step(dt: number) {
    if (!this.running) return;
    for (this.left += Math.min(dt, 0.1); this.left >= STEP && this.running; this.left -= STEP) this.tick();
  }
  private tick() {
    const { fate } = this, t = (this.t += STEP), wet = Math.min(1, Math.max(0, (DIVE.water + 1.1 - this.y) / 1.7)), back = t > LASTS[fate] - 1.7 && fate !== 'steady';
    let pull = 0, tilt = 0;
    if (back) { pull = (DIVE.hold - this.y) * 9 - this.vy * 5.2; tilt = 0; } // the crane takes it up again
    else if (fate === 'gives-way') { pull = (DIVE.hold - 0.45 - this.y) * 12 - this.vy * 2.4; this.fold = Math.min(1, this.fold + STEP * (t > 0.5 ? 2.6 : 0)); tilt = t > 0.5 ? 0.05 * this.side : 0; }
    else if (fate === 'bobs') pull = -5.5 * (1 - wet) + (DIVE.float - this.y) * 15 * wet - this.vy * (0.5 + 1.0 * wet); // too light: the water gives it back
    else if (fate === 'crooked') { pull = -4.6 * (1 - wet) + (DIVE.half - this.y) * 8 * wet - this.vy * (0.5 + 2.6 * wet); tilt = HEEL * this.side * wet; }
    else { pull = this.y > DIVE.foot ? -4.6 + 1.9 * wet - this.vy * (0.4 + 2.2 * wet) + Math.max(0, 1 - (this.y - DIVE.foot) / 0.9) * -this.vy * 3 : 0; if (this.y <= DIVE.foot) { this.y = DIVE.foot; this.vy = Math.abs(this.vy) > 0.12 ? -this.vy * 0.18 : 0; } tilt = Math.sin(t * 2.1) * 0.012 * wet; }
    this.vy += pull * STEP; this.y += this.vy * STEP;
    this.spin += ((tilt - this.roll) * 11 - this.spin * (back ? 5 : 2.1)) * STEP; this.roll += this.spin * STEP;
    if (t >= LASTS[fate] && fate !== 'steady') { this.y = DIVE.hold; this.vy = this.roll = this.spin = 0; }
  }
}
