/**
 * A new deploy renames every lazy file, so a page that was opened before it cannot fetch the
 * part it needs next. This module turns that into a quiet reload instead of a crashed page:
 *
 *   retryImport(load)   wraps a lazy import: a missing file is tried again, or the page reloads
 *                       straight away when a newer build is live (the loader keeps spinning)
 *   reloadOnce(error)   one reload for a stale-deploy error; later calls during that same page
 *                       load say "reloading" instead of showing an error screen
 *   reloadPending()     true once a reload has started: nothing is reported or shown after it
 *
 * The session flag stops a reload loop when the failure is something else (no connection); it
 * is cleared once the app has run for a while (armReload) and ignored when it is old.
 */
import { newerBuildLive } from './version';

const FLAG = 'ecyr:reloaded';
/** A reload that happened longer ago than this does not block the next one. */
const FLAG_TTL_MS = 30_000;

let pending = false;

function messageOf(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return String(e ?? '');
}

export const isChunkError = (e: unknown): boolean =>
  /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to load module script|Unable to preload CSS/i.test(
    messageOf(e),
  );

/** True once this page has started reloading: the old page is about to be replaced. */
export const reloadPending = (): boolean => pending;

/** True when this tab already reloaded for a stale file a moment ago (so the file is really missing). */
export function reloadedRecently(): boolean {
  try {
    const t = Number(sessionStorage.getItem(FLAG));
    return Boolean(t) && Date.now() - t < FLAG_TTL_MS;
  } catch {
    return false;
  }
}

/** Starts a full reload (once per page). Returns false when the browser blocks it or one just happened. */
function reload(): boolean {
  if (pending) return true;
  if (reloadedRecently()) return false;
  try {
    sessionStorage.setItem(FLAG, String(Date.now()));
  } catch {
    return false;
  }
  pending = true;
  void askForFreshStart().then(() => window.location.reload());
  return true;
}

/**
 * Tells the service worker (public/sw.js) that the next page load must come from the network: on
 * a slow connection it would otherwise serve its saved start page, which can be the old deploy.
 * Waits for its answer, at most a moment.
 */
function askForFreshStart(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const sw = navigator.serviceWorker?.controller;
      if (!sw) return resolve();
      const ch = new MessageChannel();
      const t = setTimeout(resolve, 400);
      ch.port1.onmessage = () => {
        clearTimeout(t);
        resolve();
      };
      sw.postMessage('ecyr:fresh-nav', [ch.port2]);
    } catch {
      resolve();
    }
  });
}

/**
 * Why a page file failed, checked after the fact so the error log keeps only real problems:
 *  'connection' the device could not reach the site (or it now loads fine): not an app fault;
 *  'missing'    the site answers but the file is gone while this page is the live build: a real fault;
 *  'stale'      a newer build is live, so this page asked for a file of the old one;
 *  'unknown'    could not tell (the message names no file, as in Safari): treated as real.
 */
export async function chunkFailureCause(e: unknown): Promise<'connection' | 'missing' | 'stale' | 'unknown'> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'connection';
  const newer = await newerBuildLive(true);
  if (newer === true) return 'stale';
  const url = /https?:\/\/[^\s'"]+\.(?:m?js|css)/.exec(messageOf(e))?.[0];
  if (!url) return newer === null ? 'connection' : 'unknown';
  try {
    const r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
    return r.ok ? 'connection' : 'missing';
  } catch {
    return 'connection';
  }
}

/** Reloads the page once for a stale-deploy error. Returns true when a reload was started (or is under way). */
export function reloadOnce(e: unknown): boolean {
  if (pending) return true;
  if (!isChunkError(e)) return false;
  return reload();
}

/** Reloads because a newer build is live (version check), with the same loop guard. */
export function reloadForNewBuild(): boolean {
  return reload();
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Never settles: keeps <Suspense> on its loader while the page reloads. */
const forever = <T,>() => new Promise<T>(() => undefined);

/**
 * Wraps a lazy import. When its file fails to load:
 *  - a newer build is live → reload now (the old file will never come back);
 *  - otherwise (a dropped phone connection) → wait a moment and try once more;
 *  - still failing → one reload; only if that is not possible does the error reach the screen.
 */
export function retryImport<T>(load: () => Promise<T>): () => Promise<T> {
  return async () => {
    try {
      return await load();
    } catch (e) {
      if (!isChunkError(e)) throw e;
      if (pending) return forever<T>();
      if ((await newerBuildLive()) === true) {
        if (reloadOnce(e)) return forever<T>();
        throw e;
      }
      await wait(800);
      try {
        return await load();
      } catch (again) {
        if (reloadOnce(again)) return forever<T>();
        throw again;
      }
    }
  };
}

/** Call when the app is up and stable: the next stale deploy may reload again. */
export function armReload(): void {
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem(FLAG);
    } catch {
      /* ignore */
    }
  }, 20000);
}
