import { useEffect, useState } from 'react';
import { useLocation, useRouteError } from 'react-router-dom';
import { TriangleAlert, WifiOff } from 'lucide-react';
import { chunkFailureCause, isChunkError, reloadOnce, reloadPending } from '@/lib/chunks';
import { reportError } from '@/lib/errorLog';

/** Where the error happened, short enough to read from a photo of the screen. */
function whereOf(err: unknown): string[] {
  const stack = err instanceof Error && typeof err.stack === 'string' ? err.stack : '';
  return stack
    .split('\n')
    .slice(1)
    .map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//g, '/').replace(/\?[^:)]*/g, ''))
    .filter((l) => l && !/node_modules|react-dom|chunk-|\/vendor/.test(l))
    .slice(0, 4);
}

export function RouteError() {
  const err = useRouteError() as Error | undefined;
  const loc = useLocation();
  // Checked on every render, not only the first: once a reload has started (here or anywhere
  // else in the app) this screen stays blank and nothing is reported, even if React mounts it twice.
  const [reloadStarted] = useState(() => reloadOnce(err));
  const reloading = reloadStarted || reloadPending();
  const [open, setOpen] = useState(false);
  const where = whereOf(err);
  // A page file that still cannot be loaded after a fresh reload: almost always the connection.
  const fileMissing = isChunkError(err);

  useEffect(() => {
    if (reloading) return;
    console.error('[route error]', loc.pathname, err);
    if (!fileMissing) return reportError('route', err);
    // A page file that did not load: logged only when it is the app's fault, not the connection's
    // or an old tab's (lib/chunks.ts → chunkFailureCause).
    let live = true;
    void chunkFailureCause(err).then((cause) => {
      if (live && (cause === 'missing' || cause === 'unknown')) reportError('route', err);
    });
    return () => {
      live = false;
    };
  }, [err, loc.pathname, reloading, fileMissing]);

  if (reloading) return null;
  if (fileMissing)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
        <WifiOff size={44} className="text-ink-orange" />
        <h1 className="text-title-2">This page didn't load</h1>
        <p className="text-label-2 max-w-md">Part of the app couldn't be downloaded. Check your connection and try again.</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="bg-fill-2 rounded-full px-5 py-2.5 font-semibold">
            Try again
          </button>
          <a href="/" className="text-ink-blue font-semibold">
            Back to home
          </a>
        </div>
      </div>
    );
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
      <TriangleAlert size={44} className="text-ink-orange" />
      <h1 className="text-title-2">Something went wrong</h1>
      <p className="text-label-2 max-w-md">{err?.message ?? 'Unexpected error.'}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => window.location.reload()} className="bg-fill-2 rounded-full px-5 py-2.5 font-semibold">
          Try again
        </button>
        {/* A full page load, not a router link: the app starts clean. */}
        <a href="/" className="text-ink-blue font-semibold">
          Back to home
        </a>
      </div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-label-3 text-[13px] underline">
        {open ? 'Hide details' : 'Details for your teacher'}
      </button>
      {open && (
        <pre className="bg-fill-2 text-label-2 max-w-full overflow-x-auto rounded-xl p-3 text-left text-[11px] leading-snug whitespace-pre-wrap select-all">
          {[`Page: ${loc.pathname}${loc.search}`, ...where.map((w) => `· ${w}`), navigator.userAgent.slice(0, 120)].join('\n')}
        </pre>
      )}
    </div>
  );
}
