/**
 * Taxi Rush — the 60 fps governor.
 *
 * Copies the idea of Language Defenders' `_govern`: measure real frame times over
 * one-second windows and, while the median is under ~56 fps, give up one notch of
 * graphics at a time until 60 holds; when it has been comfortably over 59 for
 * several windows, take one notch back. The notches, cheapest-to-lose first —
 * resolution and draw distance go before anything that changes how a surface looks
 * (ECYR quality: shadows and materials used to be the second thing to go):
 *
 *   1 pixel ratio x0.85      2 draw distance x0.85 (LOD thresholds, car draw radius)
 *   3 pixel ratio x0.7       4 reflection probe refreshed rarely
 *   5 draw distance x0.7, traffic thinned to 85 %     6 bloom off
 *   7 sun shadows at half resolution                  8 sun shadows no longer drawn
 *
 * It sits out hidden tabs and frames longer than 2 s, and it does not keep stepping
 * down on a device pinned at an even ~30 fps (a battery-saver cap nothing can beat).
 * Going back up uses hysteresis: it needs more good windows each time a step up is
 * undone shortly afterwards, so it settles instead of oscillating.
 */
import type { Engine } from '../core/engine';
import type { Environment } from '../world/environment';
import type { TaxiWorld } from './world';
import type { TaxiTraffic } from './traffic';

export const MAX_LEVEL = 8;

interface Deps {
  engine: Engine;
  environment: Environment;
  world: () => TaxiWorld | null;
  street: () => TaxiTraffic | null;
  /** Said to the player when the level changes. */
  note?: (text: string) => void;
}

/** Draw-distance scale the quality tier starts from. */
const TIER_LOD = { low: 0.7, medium: 0.9, high: 1, ultra: 1 } as const;
/** Size of the traffic pool per tier: a phone keeps at least ~60 % of a desktop's cars. */
const TIER_TRAFFIC = { low: 0.7, medium: 0.85, high: 1, ultra: 1 } as const;
/** Share of the pool left on the road from level 5. */
export const TRAFFIC_THIN = 0.85;
const TIER_RADIUS = { low: 66, medium: 85, high: 105, ultra: 120 } as const;
/**
 * Cars are never drawn nearer than this, whatever the level: playing comes before the budget. At
 * full turbo (34 m/s) the cab needs 17 m to stop, plus a second and a bit to see and decide: 58 m.
 */
export const SAFE_SIGHT = 66;

export class FrameGovernor {
  level = 0;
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
  private applied = { pr: -1, bloom: true, shadow: -1, lod: -1, probe: -1, share: -1 };

  constructor(private readonly d: Deps) {}

  /** Back to full quality (a new shift) — the next windows decide again. */
  reset(): void {
    this.level = 0; this.acc = 0; this.times.length = 0; this.hold = 3; this.bad = 0; this.good = 0; this.upNeed = 6;
    this.last = performance.now();
    this.applied = { pr: -1, bloom: true, shadow: -1, lod: -1, probe: -1, share: -1 };
    this.apply();
  }

  /**
   * A new shift on a device already measured: keep the level it settled on (no stutter
   * at every start while it learns again from full quality), restart the timing windows.
   */
  restart(): void {
    if (!this.started) { this.started = true; this.reset(); return; }
    this.acc = 0; this.times.length = 0; this.hold = 3; this.bad = 0; this.good = 0;
    this.last = performance.now();
    this.applied = { pr: -1, bloom: true, shadow: -1, lod: -1, probe: -1, share: -1 };
    this.apply();
  }
  private started = false;
  /** `?perf=1`: a measuring run keeps the tier as it is, so two machines draw the same. */
  off = false;

  /** The traffic has just been built: give it this level's draw radius and share. */
  attachStreet(): void {
    this.applied.lod = -1; this.applied.share = -1;
    this.apply();
  }

  /** Call once per frame while driving. `paused` frames are not measured. */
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
    const t = this.d.engine.quality;
    return (level === 4 && !t.reflections) || (level === 6 && !t.bloom) || (level >= 7 && t.shadowMap <= 0);
  }

  /** Put every knob where the current level says (and only touch what changed). */
  apply(dir?: 'up' | 'down'): void {
    const { engine, environment } = this.d;
    const tier = engine.quality;
    const L = this.level, a = this.applied;
    const pr = L >= 3 ? 0.7 : L >= 1 ? 0.85 : 1;
    if (pr !== a.pr) { a.pr = pr; engine.setPixelScale(pr); }
    const far = L >= 5 ? 0.7 : L >= 2 ? 0.85 : 1;
    const lod = TIER_LOD[tier.name] * far;
    if (lod !== a.lod) {
      a.lod = lod;
      this.d.world()?.setLod(lod);
      const s = this.d.street();
      if (s) s.drawRadius = Math.max(SAFE_SIGHT, TIER_RADIUS[tier.name] * far);
    }
    const probe = L >= 4 ? 1 : 0;
    if (probe !== a.probe) { a.probe = probe; environment.setProbeCadence(probe ? 20 : 6, probe ? 400 : 140); }
    const share = L >= 5 ? TRAFFIC_THIN : 1;
    if (share !== a.share) { a.share = share; this.d.street()?.setShare(share); }
    const bloom = tier.bloom && L < 6;
    if (bloom !== a.bloom) { a.bloom = bloom; engine.post.setEffects(tier.ao, bloom); }
    const shadow = tier.shadowMap <= 0 ? 0 : L >= 7 ? Math.max(512, tier.shadowMap >> 1) : tier.shadowMap;
    if (shadow !== a.shadow) { a.shadow = shadow; environment.setShadowQuality(shadow, tier.shadowRadius); }
    environment.pauseShadows(shadow > 0 && L >= 8);
    if (dir) engine.note(`governor ${dir} ${L}/${MAX_LEVEL} (${this.fps} fps)`);
    if (dir) this.d.note?.(`GRAPHICS ${dir === 'down' ? '▼' : '▲'} ${L}/${MAX_LEVEL}`);
  }

  /** The traffic's size for this tier (the governor thins it further from level 5). */
  static trafficDensity(name: keyof typeof TIER_TRAFFIC): number { return TIER_TRAFFIC[name]; }
}
