/**
 * The walking city's side of the 60 fps governor (core/governor.ts). "Draw distance" is, here, how
 * far away the houses keep all their triangles (never less than 25 m), how far cars are drawn, how
 * near a citizen has to be to get a body and a real shadow, and how many classmates are drawn whole.
 * Nobody disappears from where the player can talk to them, and nothing solid is ever left out.
 */
import { Governor } from '../core/governor';
import type { Engine } from '../core/engine';
import type { Environment } from '../world/environment';

export class WalkGovernor extends Governor {
  /** Share of the draw distances in force. */
  reach = 1;
  constructor(engine: Engine, environment: Environment, private readonly put: (reach: number) => void) { super(engine, environment); }
  protected setReach(k: number): void { this.reach = k; this.put(k); }
  protected cadence(rare: boolean): [number, number] { return rare ? [12, 90] : [2.5, 18]; }
}
