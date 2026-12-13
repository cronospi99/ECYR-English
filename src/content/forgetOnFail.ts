/** Cached lazy loads: a failed import (network) is dropped from the cache so the next try loads it again,
   instead of returning the same rejected promise forever. */
export function forgetOnFail<P extends Promise<unknown>>(cache: Map<string, unknown>, key: string, p: P): P {
  p.catch(() => {
    if (cache.get(key) === p) cache.delete(key);
  });
  return p;
}
