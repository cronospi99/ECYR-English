/* Entry point of the physics of map 1. Jolt is only downloaded when createRiverPhysics is called;
   for measures and still poses alone, import ./layout. */
import { loadJolt } from './loader';
import { createRiver, type RiverOptions, type RiverPhysics } from './river';

export * from './river';
export * from './layout';
export { DURATION, STEP, TUNING, type EventName } from './tuning';

export interface PhysicsOptions extends RiverOptions {
  /** "kinematic" never downloads Jolt (very modest devices, tests). Default: Jolt, or the fallback if it fails. */
  engine?: 'jolt' | 'kinematic';
  /** Longest wait for the download before going on with the fallback, in ms. */
  timeout?: number;
  /** Path of the wasm outside Vite (tests). */
  wasm?: string;
}

/** Starts the download early (level menu) so that the map opens at once. */
export const preloadPhysics = () => loadJolt().then(() => true, () => false);

export async function createRiverPhysics(o: PhysicsOptions): Promise<RiverPhysics> {
  if (o.engine === 'kinematic') return createRiver(o);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('Jolt took too long')), o.timeout ?? 12000); });
    const [jolt, { joltEngine }] = await Promise.race([Promise.all([loadJolt(o.wasm), import('./jolt')]), late]);
    return createRiver(o, joltEngine(jolt, o));
  } catch (e) {
    console.info('Conditionals: simple physics in use.', e);
    return createRiver(o);
  } finally {
    clearTimeout(timer);
  }
}
