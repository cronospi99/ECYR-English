/* Entry point of the movement of map 2. Nothing to download: the same shape as ../index.ts.
   For measures and still poses alone, import ./layout. */
import { createLift, type LiftOptions, type LiftPhysics } from './lift';

export * from './lift';
export * from './layout';
export const createLiftPhysics = (o: LiftOptions): Promise<LiftPhysics> => Promise.resolve(createLift(o));
