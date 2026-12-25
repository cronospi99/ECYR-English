/**
 * Taxi Rush's side of the 60 fps governor (core/governor.ts): what "draw distance" means here —
 * the levels of detail of the city and how far cars are drawn — and, from level 5, a traffic
 * thinned to 85 %.
 */
import { Governor, MAX_LEVEL } from '../core/governor';
import type { Engine } from '../core/engine';
import type { Environment } from '../world/environment';
import type { TaxiWorld } from './world';
import type { TaxiTraffic } from './traffic';

export { MAX_LEVEL };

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

export class FrameGovernor extends Governor {
  constructor(private readonly d: Deps) { super(d.engine, d.environment); }

  /** The traffic has just been built: give it this level's draw radius and share. */
  attachStreet(): void { this.forget(); this.apply(); }

  protected setReach(k: number): void {
    const tier = this.engine.quality.name;
    this.d.world()?.setLod(TIER_LOD[tier] * k);
    const s = this.d.street();
    if (s) s.drawRadius = Math.max(SAFE_SIGHT, TIER_RADIUS[tier] * k);
  }
  protected settled(dir?: 'up' | 'down'): void {
    this.d.street()?.setShare(this.level >= 5 ? TRAFFIC_THIN : 1);
    if (dir) this.d.note?.(`GRAPHICS ${dir === 'down' ? '▼' : '▲'} ${this.level}/${MAX_LEVEL}`);
  }

  /** The traffic's size for this tier (the governor thins it further from level 5). */
  static trafficDensity(name: keyof typeof TIER_TRAFFIC): number { return TIER_TRAFFIC[name]; }
}
