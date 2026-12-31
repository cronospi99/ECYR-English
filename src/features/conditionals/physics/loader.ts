/* Loads Jolt (single-threaded wasm, no COOP/COEP headers) only when it is needed. */
import type JoltFactory from 'jolt-physics/wasm';

export type Jolt = typeof JoltFactory;

let ready: Promise<Jolt> | null = null;

/** Downloads and starts Jolt once; later calls share it. `wasm` is only for tests outside Vite. */
export function loadJolt(wasm?: string): Promise<Jolt> {
  ready ??= (async () => {
    const [{ default: start }, url] = await Promise.all([
      import('jolt-physics/wasm'),
      wasm ?? import('jolt-physics/jolt-physics.wasm.wasm?url').then((m) => m.default),
    ]);
    // Quiet: a failure is handled by the fallback, it is not an error for the player.
    return start({ locateFile: () => url, print: () => {}, printErr: () => {} });
  })().catch((e) => {
    ready = null; // a later map may try again
    throw e;
  });
  return ready;
}
