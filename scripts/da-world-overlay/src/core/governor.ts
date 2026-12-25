/**
 * The 60 fps governor (ECYR; since Dec 2026 shared by Taxi Rush and the walking city).
 *
 * Copies the idea of Language Defenders' `_govern`: measure real frame times over
 * one-second windows and, while the median is under ~56 fps, give up one notch of
 * graphics at a time until 60 holds; when it has been comfortably over 59 for
 * several windows, take one notch back. The notches, cheapest-to-lose first —
 * resolution and draw distance go before anything that changes how a surface looks:
 *
 *   1 pixel ratio x0.85      2 draw distance x0.85 (what else that means, each game says)
 *   3 pixel ratio x0.7       4 reflection probe refreshed rarely
 *   5 draw distance x0.7     6 bloom off
 *   7 sun shadows at half resolution                  8 sun shadows no longer drawn
 *
 * None of them builds a shader: no light is added or taken away and no material changes.
 *
 * It sits out hidden tabs and frames longer than 2 s, and it does not keep stepping
 * down on a device pinned at an even ~30 fps (a battery-saver cap nothing can beat).
 * Going back up uses hysteresis: it needs more good windows each time a step up is
 * undone shortly afterwards, so it settles instead of oscillating.
 */
import type { Engine } from './engine';
import type { Environment } from '../world/environment';

export const MAX_LEVEL = 8;

export abstract class Governor {
  level = 0;
  readonly levels = MAX_LEVEL;
  /** Last measured frames per second. */
  fps = 60;
  private last = 0;
  private acc = 0;
  private times: number[] = [];
  private hold = 3;
  private bad = 0;
  private good = 0;
  private upNeed = 6;
  private lastUp = 0;
  private applied = { pr: -1, bloom: true, shadow: -1, reach: -1, probe: -1 };
  private started = false;
  /** `?perf=1`: a measuring run keeps the tier as it is, so two machines draw the same. */
  off = false;

  constructor(protected readonly engine: Engine, protected readonly environment: Environment) {}

  /** The draw distance is now this share of the tier's. */
  protected abstract setReach(k: number): void;
  /** After every change of level (and whenever everything is put in place again). */
  protected settled(_dir?: 'up' | 'down'): void {}

  /** Back to full quality (a new shift, another tier) — the next windows decide again. */
  reset(): void { this.level = 0; this.upNeed = 6; this.started = true; this.again(); }

  /**
   * Taking over a device already measured: keep the level it settled on (no stutter
   * at every start while it learns again from full quality), restart the timing windows.
   */
  restart(): void { if (this.started) this.again(); else this.reset(); }

  private again(): void {
    this.acc = 0; this.times.length = 0; this.hold = 3; this.bad = 0; this.good = 0;
    this.last = performance.now();
    this.forget();
    this.apply();
  }
  /** Somebody else has had the knobs: the next `apply` sets them all. */
  protected forget(): void { this.applied = { pr: -1, bloom: true, shadow: -1, reach: -1, probe: -1 }; }

  /** Call once per frame while playing. `paused` frames are not measured. */
  tick(paused: boolean): void {
    if (this.off) return;
    const now = performance.now();
    const dt = now - this.last;
    this.last = now;
    if (dt > 2000 || document.hidden || paused) { this.acc = 0; this.times.length = 0; return; }
    this.acc += dt;
    this.times.push(dt);
    if (this.acc < 1000) return;
    const sorted = this.times.slice().sort((a, b) => a - b);
    const med = sorted[sorted.length >> 1];
    const fps = (this.times.length * 1000) / this.acc;
    this.acc = 0; this.times.length = 0;
    this.fps = Math.round(fps);
    this.step(fps, med);
  }

  /** One measured window. Exposed for tests. */
  step(fps: number, medianMs: number): void {
    if (this.hold > 0) { this.hold--; return; }
    const capped = fps > 27 && fps < 33 && medianMs > 30 && medianMs < 36;
    if (fps >= 56 && 1000 / medianMs >= 56) {
      this.bad = 0;
      if (fps >= 59 && this.level > 0) {
        if (++this.good >= this.upNeed) {
          this.good = 0; do this.level--; while (this.level > 0 && this.idle(this.level + 1)); this.hold = 3; this.lastUp = performance.now();
          this.apply('up');
        }
      } else this.good = 0;
      return;
    }
    this.good = 0;
    if (capped && this.level >= 3) return; // a 30 fps battery cap: more savings would only cost picture
    if (++this.bad < 2) return;
    this.bad = 0;
    if (this.level >= MAX_LEVEL) return;
    // undoing a step up within 20 s: be pickier about the next one
    if (performance.now() - this.lastUp < 20000) this.upNeed = Math.min(40, this.upNeed * 2);
    do this.level++; while (this.level < MAX_LEVEL && this.idle(this.level)); this.hold = 2;
    this.apply('down');
  }

  /** A notch that gives nothing on this tier (no probe, no bloom, no shadows to take away). */
  private idle(level: number): boolean {
    const t = this.engine.quality;
    return (level === 4 && !t.reflections) || (level === 6 && !t.bloom) || (level >= 7 && t.shadowMap <= 0);
  }

  /** Put every knob where the current level says (and only touch what changed). */
  apply(dir?: 'up' | 'down'): void {
    const { engine, environment, level: L, applied: a } = this, tier = engine.quality;
    const pr = L >= 3 ? 0.7 : L >= 1 ? 0.85 : 1;
    if (pr !== a.pr) { a.pr = pr; engine.setPixelScale(pr); }
    const reach = L >= 5 ? 0.7 : L >= 2 ? 0.85 : 1;
    if (reach !== a.reach) { a.reach = reach; this.setReach(reach); }
    const probe = L >= 4 ? 1 : 0;
    if (probe !== a.probe) { a.probe = probe; environment.setProbeCadence(...this.cadence(probe > 0)); }
    const bloom = tier.bloom && L < 6;
    if (bloom !== a.bloom) { a.bloom = bloom; engine.post.setEffects(tier.ao, bloom); }
    const shadow = tier.shadowMap <= 0 ? 0 : L >= 7 ? Math.max(512, tier.shadowMap >> 1) : tier.shadowMap;
    if (shadow !== a.shadow) { a.shadow = shadow; environment.setShadowQuality(shadow, (tier.shadowRadius * shadow) / (tier.shadowMap || 1)); } // (the blur is in texels: the same width on the ground)
    environment.pauseShadows(shadow > 0 && L >= 8);
    if (dir) engine.note(`governor ${dir} ${L}/${MAX_LEVEL} (${this.fps} fps)`);
    this.settled(dir);
  }
  /** Seconds and units between two refreshes of the reflections. */
  protected cadence(rare: boolean): [number, number] { return rare ? [20, 400] : [6, 140]; }
}
