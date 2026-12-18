/**
 * Which build is live. Every deploy writes /version.json with its build id (vite.config.ts →
 * emitVersion); the page compares it with the id it was built with. Fetched with no-store and
 * never cached by the service worker, so the answer is always the live one.
 */
declare const __BUILD_ID__: string;

const MIN_GAP_MS = 60_000;

let known: boolean | null = null;
let checkedAt = 0;
let inFlight: Promise<boolean | null> | null = null;

/**
 * true: a newer build than this page is live. false: this page is the live build.
 * null: unknown (development, offline, or the file could not be read).
 * Answers from memory when it asked less than a minute ago, unless `fresh` is set.
 */
export function newerBuildLive(fresh = false): Promise<boolean | null> {
  if (!import.meta.env.PROD || typeof fetch !== 'function') return Promise.resolve(null);
  if (known === true) return Promise.resolve(true); // a newer build never goes away
  if (!fresh && known !== null && Date.now() - checkedAt < MIN_GAP_MS) return Promise.resolve(known);
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) return null;
      const { id } = (await r.json()) as { id?: unknown };
      if (typeof id !== 'string' || !id) return null;
      known = id !== String(__BUILD_ID__);
      checkedAt = Date.now();
      return known;
    } catch {
      return null;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

/** What the last check said, without asking again. */
export const newerBuildKnown = (): boolean => known === true;
