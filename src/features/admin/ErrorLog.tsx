import { useEffect, useMemo, useState } from 'react';
import { Bug, CheckCircle2, ChevronDown, RotateCcw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Misc';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/cn';

/** One error message, grouped (supabase/migrations/26_client_errors.sql → client_errors_summary). */
interface ErrorGroup {
  message: string;
  kind: 'error' | 'rejection' | 'route' | 'game';
  events: number;
  users: number;
  first_at: string;
  last_at: string;
  path: string | null;
  release: string | null;
  browser: string | null;
  stack: string | null;
}

const KIND: Record<ErrorGroup['kind'], string> = {
  error: 'Error de la app',
  rejection: 'Promesa fallida',
  route: 'Página caída',
  game: 'Error en un juego',
};

/** A group as shown: several raw messages can be merged into one (see `normalize`). */
interface Shown extends ErrorGroup {
  id: string;
  /** The raw messages merged here, with their page, when more than one. */
  parts: { message: string; path: string | null; events: number; last_at: string }[];
  /** Why this group no longer counts as open, or null when it is open. */
  closed: { by: 'fix' | 'you'; note: string } | null;
}

/**
 * Errors that a release fixed. A group whose newest report came from a build older than `since`
 * (base-36 build id time, see vite.config.ts) is listed as fixed; the same error from a newer build
 * shows up again as open, so a fix that did not work is never hidden.
 */
const FIXES: { test: RegExp; since: number; note: string }[] = [
  {
    // Stale-deploy files: src/lib/chunks.ts + versionWatch.ts now reload onto the new build.
    test: /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to load module script/i,
    since: 1797385979357,
    note: 'Corregido el 16 dic: una pestaña con una versión vieja ahora se recarga sola con la nueva.',
  },
  {
    // The browser's translator editing the page: src/lib/domGuard.ts.
    test: /Failed to execute '(insertBefore|removeChild)' on 'Node'/i,
    since: 1797385979357,
    note: 'Corregido el 16 dic: el traductor del navegador ya no tumba la página.',
  },
];

const CHUNK = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to load module script/i;

/** Same problem, different file names: every "could not download a page file" is one group. */
function normalize(r: ErrorGroup): { key: string; message: string } {
  if (CHUNK.test(r.message)) return { key: 'chunk', message: 'No se pudo descargar un archivo de la app (pestaña abierta antes de publicar una versión nueva)' };
  return { key: `${r.kind}|${r.message}`, message: r.message };
}

const buildTime = (release: string | null) => {
  const t = release ? parseInt(release, 36) : NaN;
  return Number.isFinite(t) ? t : null;
};

const RESOLVED_KEY = 'ecyr:errors-resolved';
type Resolved = Record<string, string>; // group id → last_at when marked
function readResolved(): Resolved {
  try {
    const v = JSON.parse(localStorage.getItem(RESOLVED_KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Resolved) : {};
  } catch {
    return {};
  }
}

/** Merges, then marks what a fix or the owner closed. */
function shape(rows: ErrorGroup[], resolved: Resolved): Shown[] {
  const map = new Map<string, Shown>();
  for (const r of rows) {
    const { key, message } = normalize(r);
    const part = { message: r.message, path: r.path, events: r.events, last_at: r.last_at };
    const g = map.get(key);
    if (!g) {
      map.set(key, { ...r, id: key, message, parts: [part], closed: null });
      continue;
    }
    g.parts.push(part);
    g.events += r.events;
    g.users = Math.max(g.users, r.users); // a lower bound: the same person may be in both
    if (r.first_at < g.first_at) g.first_at = r.first_at;
    if (r.last_at > g.last_at) Object.assign(g, { last_at: r.last_at, path: r.path, release: r.release, browser: r.browser, stack: r.stack ?? g.stack });
  }
  const out = [...map.values()];
  for (const g of out) {
    const built = buildTime(g.release);
    const fix = FIXES.find((f) => f.test.test(g.parts[0]!.message));
    if (fix && built !== null && built < fix.since) g.closed = { by: 'fix', note: fix.note };
    else if (resolved[g.id] && g.last_at <= resolved[g.id]!) g.closed = { by: 'you', note: 'Marcado como resuelto. Si vuelve a pasar, aparece otra vez arriba.' };
  }
  return out.sort((a, b) => (a.last_at < b.last_at ? 1 : -1));
}

const fmtWhen = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Short name of the browser and device from the user agent. */
function device(ua: string | null): string {
  if (!ua) return '—';
  const os = /iPhone|iPad/.test(ua) ? (/iPad/.test(ua) ? 'iPad' : 'iPhone') : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'Otro';
  const br = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Otro';
  return `${br} · ${os}`;
}

/** Owner-only list of the errors students and teachers hit, newest first. */
export function ErrorLog({ days, refresh }: { days: number; refresh: number }) {
  const [rows, setRows] = useState<ErrorGroup[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [resolved, setResolved] = useState<Resolved>(readResolved);
  const [showClosed, setShowClosed] = useState(false);
  const shown = useMemo(() => (rows ? shape(rows, resolved) : null), [rows, resolved]);

  const mark = (g: Shown, on: boolean) => {
    const next = { ...resolved };
    if (on) next[g.id] = g.last_at;
    else delete next[g.id];
    setResolved(next);
    try {
      localStorage.setItem(RESOLVED_KEY, JSON.stringify(next));
    } catch {
      /* private mode: it lasts until the page closes */
    }
  };

  useEffect(() => {
    let live = true;
    setRows(null);
    setError(null);
    setMissing(false);
    void (async () => {
      if (!supabase) return setError('Sin conexión con Supabase.');
      const { data, error: e } = await supabase.rpc('client_errors_summary', { p_days: days });
      if (!live) return;
      if (e) {
        if (['PGRST202', 'PGRST205', '42883', '42P01'].includes(e.code ?? '') || /client_errors/.test(e.message)) setMissing(true);
        else setError(e.code === '42501' ? 'Solo la cuenta dueña de la plataforma puede ver los errores.' : e.message);
        return;
      }
      setRows((data ?? []) as ErrorGroup[]);
    })();
    return () => {
      live = false;
    };
  }, [days, refresh]);

  if (missing)
    return (
      <Card className="mx-auto max-w-2xl p-6 text-center">
        <Bug size={40} className="text-ink-purple mx-auto" />
        <h2 className="text-title-3 mt-3">El registro de errores aún no está activo</h2>
        <p className="text-label-2 mt-1">
          Falta crear la tabla. Aplica <code className="font-mono">supabase/migrations/26_client_errors.sql</code> en Supabase, SQL Editor, y pulsa Actualizar.
        </p>
      </Card>
    );
  if (error)
    return (
      <Card className="text-ink-red p-4" role="alert">
        {error}
      </Card>
    );
  if (!shown) return <Spinner className="mx-auto my-16 h-8 w-8" />;
  const active = shown.filter((g) => !g.closed);
  const closed = shown.filter((g) => g.closed);

  return (
    <div className="space-y-2" data-testid="errors-list">
      {active.length ? (
        <p className="text-label-2 px-1 text-[13px]">
          {active.length} {active.length === 1 ? 'error abierto' : 'errores abiertos'} · los más recientes primero
        </p>
      ) : (
        <Card className="mx-auto max-w-2xl p-6 text-center" data-testid="errors-empty">
          <CheckCircle2 size={40} className="text-ink-green mx-auto" />
          <h2 className="text-title-3 mt-3">Sin errores abiertos</h2>
          <p className="text-label-2 mt-1">
            {closed.length ? 'Los de estos días ya están corregidos o resueltos.' : 'Cuando a alguien le falle algo, aparecerá aquí con la página y el dispositivo.'}
          </p>
        </Card>
      )}
      {active.map((g) => (
        <ErrorCard key={g.id} g={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? null : g.id)} onMark={(on) => mark(g, on)} />
      ))}

      {closed.length > 0 && (
        <div className="pt-3">
          <button type="button" onClick={() => setShowClosed((v) => !v)} aria-expanded={showClosed} className="text-label-2 flex items-center gap-1.5 px-1 text-[13px] font-semibold">
            <ChevronDown size={16} className={cn('transition-transform', showClosed && 'rotate-180')} />
            Corregidos y resueltos ({closed.length})
          </button>
          {showClosed && (
            <div className="mt-2 space-y-2 opacity-80">
              {closed.map((g) => (
                <ErrorCard key={g.id} g={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? null : g.id)} onMark={(on) => mark(g, on)} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ErrorCard({ g, open, onToggle, onMark }: { g: Shown; open: boolean; onToggle: () => void; onMark: (on: boolean) => void }) {
  return (
    <Card className="p-0">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="text-label-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
            {g.closed ? (
              <span className="text-ink-green inline-flex items-center gap-1 font-semibold">
                <CheckCircle2 size={14} aria-hidden /> {g.closed.by === 'fix' ? 'Corregido' : 'Resuelto'}
              </span>
            ) : (
              <span className="text-ink-red font-semibold">{KIND[g.kind] ?? g.kind}</span>
            )}
            <span>{g.parts.length > 1 ? `${g.parts.length} páginas` : (g.path ?? '—')}</span>
            <span>Última vez: {fmtWhen(g.last_at)}</span>
          </div>
          <p className="mt-1 font-mono text-[14px] break-words">{g.message}</p>
          {g.closed && <p className="text-label-2 mt-1 text-[13px]">{g.closed.note}</p>}
        </div>
        <div className="shrink-0 text-right text-[13px] tabular-nums">
          <div className="font-semibold">
            {g.events} {g.events === 1 ? 'vez' : 'veces'}
          </div>
          <div className="text-label-2">
            {g.users} {g.users === 1 ? 'persona' : 'personas'}
          </div>
        </div>
        <ChevronDown size={18} className={cn('text-label-3 mt-0.5 shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-separator space-y-2 border-t px-4 py-3 text-[13px]">
          <div className="text-label-2 flex flex-wrap gap-x-4 gap-y-1">
            <span>Primera vez: {fmtWhen(g.first_at)}</span>
            <span>Dispositivo: {device(g.browser)}</span>
            {g.browser?.includes('[translated]') && <span>Página traducida por el navegador</span>}
            <span>Versión: {g.release ?? '—'}</span>
          </div>
          {g.parts.length > 1 && (
            <ul className="space-y-1">
              {g.parts.map((p) => (
                <li key={`${p.message}|${p.path}`} className="flex gap-3">
                  <span className="text-label-2 shrink-0 tabular-nums">{p.events}×</span>
                  <span className="min-w-0 break-words">
                    <span className="font-semibold">{p.path ?? '—'}</span> <span className="text-label-2 font-mono text-[12px]">{p.message}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {g.stack && <pre className="bg-fill-2 max-h-64 overflow-auto rounded-lg p-3 font-mono text-[12px] whitespace-pre-wrap">{g.stack}</pre>}
          {g.closed?.by !== 'fix' && (
            <div className="flex justify-end pt-1">
              {g.closed ? (
                <Button variant="gray" size="sm" onClick={() => onMark(false)}>
                  <RotateCcw size={14} /> Reabrir
                </Button>
              ) : (
                <Button variant="tinted" size="sm" onClick={() => onMark(true)}>
                  <CheckCircle2 size={14} /> Marcar como resuelto
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
