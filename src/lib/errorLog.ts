/**
 * Error log: errors that happen in students' and teachers' browsers are saved to
 * `public.client_errors` (supabase/migrations/26_client_errors.sql) so the owner sees
 * them in /admin/stats → Errores before anyone has to report them.
 *
 *   initErrorLog()                       window errors + failed promises (main.tsx)
 *   reportError('route', error)          a page that crashed (RouteError)
 *   watchFrame(iframe)                   errors inside a game served from /modules (same origin)
 *
 * Design: never throws, never blocks the UI. Same error only once per page load, at most
 * MAX_PER_LOAD rows per page load, sent in one small batch. If the table is missing
 * (404/403) it stops for an hour. Not recorded, because nothing is broken: anything once the page
 * has started reloading onto a new deploy (lib/chunks.ts), and a page file that fails while the
 * device says it is offline. When the browser has translated the page (Chrome's translator edits
 * the page behind React's back), the browser field says so. PRIVACY: message, stack, path without query/hash,
 * browser and build id only.
 */
import { supabase, supabaseConfig } from './supabase';
import { isChunkError, reloadPending } from './chunks';

declare const __BUILD_ID__: string;

type Kind = 'error' | 'rejection' | 'route' | 'game';
interface Row {
  kind: Kind;
  message: string;
  stack: string | null;
  path: string;
  release: string;
  browser: string;
}

const MAX_PER_LOAD = 15;
const FLUSH_MS = 3000;
const OFF_KEY = 'ecyr:errorlog-off';
const OFF_FOR_MS = 60 * 60 * 1000;

/** Noise that says nothing about the app: browser quirks, extensions, cross-origin scripts. */
const IGNORE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /chrome-extension:|moz-extension:|safari-extension:|safari-web-extension:/i,
  /^AbortError|The (user aborted|operation was aborted)|signal is aborted/i,
  /play\(\) (request was interrupted|failed because the user didn't interact)|NotAllowedError/i,
];

const seen = new Set<string>();
let queue: Row[] = [];
let sent = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let started = false;

function isOff(): boolean {
  if (!supabaseConfig) return true;
  try {
    const t = Number(localStorage.getItem(OFF_KEY));
    return Boolean(t) && Date.now() - t < OFF_FOR_MS;
  } catch {
    return false;
  }
}
function switchOff() {
  queue = [];
  try {
    localStorage.setItem(OFF_KEY, String(Date.now()));
  } catch {
    /* private mode */
  }
}

function describe(err: unknown): { message: string; stack: string | null } {
  if (err instanceof Error) return { message: `${err.name && err.name !== 'Error' ? `${err.name}: ` : ''}${err.message}`, stack: err.stack ?? null };
  if (typeof err === 'string') return { message: err, stack: null };
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string')
    return { message: (err as { message: string }).message, stack: null };
  try {
    return { message: JSON.stringify(err) ?? String(err), stack: null };
  } catch {
    return { message: String(err), stack: null };
  }
}

/** Chrome/Edge's built-in translator marks the page it has translated. */
function translated(): boolean {
  try {
    const c = document.documentElement.className;
    return /\btranslated-(ltr|rtl)\b/.test(c) || !!document.querySelector('font[style*="vertical-align: inherit"]');
  } catch {
    return false;
  }
}

/** Records one error. Safe to call anywhere, any time. */
export function reportError(kind: Kind, err: unknown, where?: string): void {
  try {
    if (isOff()) return;
    // The page is being replaced by the new deploy: whatever the old one hits now is not a bug.
    if (reloadPending()) return;
    if (isChunkError(err) && navigator.onLine === false) return;
    const { message: raw, stack } = describe(err);
    const message = (raw || 'Unknown error').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (IGNORE.some((r) => r.test(message) || (stack ? r.test(stack.split('\n')[1] ?? '') : false))) return;
    const key = `${kind}|${message}`;
    if (seen.has(key) || sent + queue.length >= MAX_PER_LOAD) return;
    seen.add(key);
    queue.push({
      kind,
      message,
      stack: stack ? stack.slice(0, 4000) : null,
      path: (where ?? location.pathname).split(/[?#]/)[0]!.slice(0, 300),
      release: String(__BUILD_ID__).slice(0, 40),
      browser: `${navigator.userAgent.slice(0, 286)}${translated() ? ' [translated]' : ''}`,
    });
    clearTimeout(timer);
    timer = setTimeout(flush, FLUSH_MS);
  } catch {
    /* the error log must never break the app */
  }
}

async function flush(): Promise<void> {
  try {
    if (!queue.length || !supabaseConfig || isOff()) return;
    const batch = queue.splice(0);
    sent += batch.length;
    const token = (await supabase?.auth.getSession())?.data.session?.access_token ?? supabaseConfig.anonKey;
    const r = await fetch(`${supabaseConfig.url}/rest/v1/client_errors`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: supabaseConfig.anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(batch),
    });
    // Table missing (404) or not granted (403/401): stop for a while.
    if (r.status === 404 || r.status === 403 || r.status === 401) switchOff();
  } catch {
    /* offline: these are dropped, the next error tries again */
  }
}

/** Errors inside a same-origin game iframe (public/modules): they never reach the app's window. */
export function watchFrame(frame: HTMLIFrameElement | null, game: string): () => void {
  try {
    const w = frame?.contentWindow;
    if (!w) return () => {};
    const path = `/modules/${game}`;
    const onError = (e: ErrorEvent) => reportError('game', e.error ?? e.message, path);
    const onRejection = (e: PromiseRejectionEvent) => reportError('game', e.reason, path);
    w.addEventListener('error', onError);
    w.addEventListener('unhandledrejection', onRejection);
    return () => {
      try {
        w.removeEventListener('error', onError);
        w.removeEventListener('unhandledrejection', onRejection);
      } catch {
        /* frame already gone */
      }
    };
  } catch {
    return () => {}; // cross-origin frame: nothing to watch
  }
}

/** Listens for uncaught errors and failed promises. Idempotent. */
export function initErrorLog(): void {
  if (started || !supabaseConfig) return;
  started = true;
  window.addEventListener('error', (e) => {
    // Failed <img>/<script> loads also fire here (without an ErrorEvent message): not code errors.
    if (!(e instanceof ErrorEvent)) return;
    reportError('error', e.error ?? e.message);
  });
  window.addEventListener('unhandledrejection', (e) => reportError('rejection', e.reason));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}
