import { useEffect, useState } from 'react';
import { Bug, ChevronDown } from 'lucide-react';
import { Card } from '@/components/ui/Card';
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
  if (!rows) return <Spinner className="mx-auto my-16 h-8 w-8" />;
  if (!rows.length)
    return (
      <Card className="mx-auto max-w-2xl p-6 text-center" data-testid="errors-empty">
        <Bug size={40} className="text-ink-green mx-auto" />
        <h2 className="text-title-3 mt-3">Sin errores en estos días</h2>
        <p className="text-label-2 mt-1">Cuando a alguien le falle algo, aparecerá aquí con la página y el dispositivo.</p>
      </Card>
    );

  return (
    <div className="space-y-2" data-testid="errors-list">
      <p className="text-label-2 px-1 text-[13px]">
        {rows.length} {rows.length === 1 ? 'error distinto' : 'errores distintos'} · los más recientes primero
      </p>
      {rows.map((r) => {
        const id = `${r.kind}|${r.message}`;
        const isOpen = open === id;
        return (
          <Card key={id} className="p-0">
            <button type="button" onClick={() => setOpen(isOpen ? null : id)} aria-expanded={isOpen} className="flex w-full items-start gap-3 p-4 text-left">
              <div className="min-w-0 flex-1">
                <div className="text-label-2 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
                  <span className="text-ink-red font-semibold">{KIND[r.kind] ?? r.kind}</span>
                  <span>{r.path ?? '—'}</span>
                  <span>Última vez: {fmtWhen(r.last_at)}</span>
                </div>
                <p className="mt-1 font-mono text-[14px] break-words">{r.message}</p>
              </div>
              <div className="shrink-0 text-right text-[13px] tabular-nums">
                <div className="font-semibold">{r.events} veces</div>
                <div className="text-label-2">{r.users} {r.users === 1 ? 'persona' : 'personas'}</div>
              </div>
              <ChevronDown size={18} className={cn('text-label-3 mt-0.5 shrink-0 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && (
              <div className="border-separator space-y-2 border-t px-4 py-3 text-[13px]">
                <div className="text-label-2 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Primera vez: {fmtWhen(r.first_at)}</span>
                  <span>Dispositivo: {device(r.browser)}</span>
                  <span>Versión: {r.release ?? '—'}</span>
                </div>
                {r.stack && <pre className="bg-fill-2 max-h-64 overflow-auto rounded-lg p-3 font-mono text-[12px] whitespace-pre-wrap">{r.stack}</pre>}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
