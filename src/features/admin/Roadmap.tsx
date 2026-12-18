import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Map as MapIcon, RotateCcw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Misc';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/cn';

/** Row of public.admin_roadmap_items (supabase/migrations/29_admin_roadmap.sql). The texts come from the DB, only for the owner. */
interface Item {
  id: number;
  phase: number;
  phase_name: string;
  phase_why: string;
  position: number;
  title: string;
  detail: string;
  done_when: string;
  done_at: string | null;
}

/** Suggested order to start (ids only; titles come from the data). */
const START_ORDER = [1, 3, 2, 10, 19, 38];
const HIDE_KEY = 'ecyr.roadmap.hideDone';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
};

function readHide(): boolean {
  try {
    return localStorage.getItem(HIDE_KEY) === '1';
  } catch {
    return false;
  }
}

function Bar({ done, total, className }: { done: number; total: number; className?: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={cn('bg-fill-2 dark:bg-fill h-2 w-full overflow-hidden rounded-full', className)} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <div className="bg-ink-green h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function Roadmap({ refresh = 0 }: { refresh?: number }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [hideDone, setHideDone] = useState(readHide);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    if (!supabase) {
      setError('Supabase no está configurado.');
      setBusy(false);
      return;
    }
    const { data, error: e } = await supabase
      .from('admin_roadmap_items')
      .select('id, phase, phase_name, phase_why, position, title, detail, done_when, done_at')
      .order('phase')
      .order('position');
    if (e) {
      setError(e.message);
      setItems(null);
    } else setItems((data ?? []) as Item[]);
    setBusy(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load, refresh]);

  const toggleHide = (v: boolean) => {
    setHideDone(v);
    try {
      localStorage.setItem(HIDE_KEY, v ? '1' : '0');
    } catch {
      /* private mode: the switch still works for this session */
    }
  };

  const toggle = async (it: Item) => {
    const next = it.done_at ? null : today();
    const prev = it.done_at;
    setNotice(null);
    if (!supabase) return;
    setItems((cur) => cur && cur.map((x) => (x.id === it.id ? { ...x, done_at: next } : x)));
    const { error: e } = await supabase.from('admin_roadmap_items').update({ done_at: next }).eq('id', it.id);
    if (e) {
      setItems((cur) => cur && cur.map((x) => (x.id === it.id ? { ...x, done_at: prev } : x)));
      setNotice(`No se pudo guardar el cambio en la función ${it.id}: ${e.message}`);
    }
  };

  const goTo = (id: number) => {
    if (hideDone) toggleHide(false);
    setTimeout(() => {
      const el = document.getElementById(`roadmap-item-${id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    }, 30);
  };

  const phases = useMemo(() => {
    const m = new Map<number, Item[]>();
    for (const it of items ?? []) m.set(it.phase, [...(m.get(it.phase) ?? []), it]);
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [items]);
  const byId = useMemo(() => new Map((items ?? []).map((i) => [i.id, i])), [items]);
  const total = items?.length ?? 0;
  const done = items?.filter((i) => i.done_at).length ?? 0;
  const starters = START_ORDER.map((id) => byId.get(id)).filter((i): i is Item => !!i);

  if (busy && !items) return <Spinner className="mx-auto my-16 h-8 w-8" />;
  if (error)
    return (
      <Card className="text-ink-red space-y-3 p-4" role="alert">
        <p>No se pudo cargar la hoja de ruta: {error}</p>
        <Button variant="gray" size="sm" onClick={() => void load()}>
          <RotateCcw size={15} /> Reintentar
        </Button>
      </Card>
    );
  if (!items || items.length === 0)
    return (
      <Card className="mx-auto max-w-xl p-6 text-center">
        <MapIcon size={40} className="text-ink-purple mx-auto" />
        <h2 className="text-title-3 mt-3">La hoja de ruta está vacía</h2>
        <p className="text-label-2 mt-1">
          Aplica <code className="font-mono">supabase/migrations/29_admin_roadmap.sql</code> en Supabase, SQL Editor, y pulsa Actualizar.
        </p>
      </Card>
    );

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h2 className="text-title-3">Avance general</h2>
          <span className="text-title-3 tabular-nums">
            {done} / {total}
          </span>
        </div>
        <Bar done={done} total={total} className="h-3" />
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          {phases.map(([p, list]) => {
            const d = list.filter((i) => i.done_at).length;
            return (
              <div key={p}>
                <div className="text-label-2 mb-1 flex justify-between gap-2 text-[13px]">
                  <span className="truncate">
                    Fase {p} · {list[0].phase_name}
                  </span>
                  <span className="tabular-nums">
                    {d} / {list.length}
                  </span>
                </div>
                <Bar done={d} total={list.length} />
              </div>
            );
          })}
        </div>
      </Card>

      {starters.length > 0 && (
        <Card className="p-4 sm:p-5">
          <h2 className="text-title-3">Orden recomendado para empezar</h2>
          <ol className="mt-3 flex flex-wrap items-center gap-2">
            {starters.map((it, i) => (
              <li key={it.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goTo(it.id)}
                  className={cn(
                    'bg-fill-2 dark:bg-fill max-w-full rounded-full px-3 py-1.5 text-left text-[13px] font-medium transition-opacity hover:opacity-80',
                    it.done_at && 'text-label-2 line-through',
                  )}
                >
                  {it.id}. {it.title}
                </button>
                {i < starters.length - 1 && <span className="text-label-2" aria-hidden>→</span>}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-[14px]">
          <input type="checkbox" className="h-4 w-4" checked={hideDone} onChange={(e) => toggleHide(e.target.checked)} />
          Ocultar las hechas
        </label>
        {notice && (
          <p className="text-ink-red text-[13px]" role="alert">
            {notice}
          </p>
        )}
      </div>

      {phases.map(([p, list]) => {
        const shown = hideDone ? list.filter((i) => !i.done_at) : list;
        const d = list.filter((i) => i.done_at).length;
        return (
          <section key={p} aria-label={`Fase ${p}`}>
            <div className="mb-2 px-1">
              <h2 className="text-title-3">
                Fase {p} · {list[0].phase_name} <span className="text-label-2 text-[14px] font-normal tabular-nums">({d} / {list.length})</span>
              </h2>
              {list[0].phase_why && <p className="text-label-2 text-[14px]">{list[0].phase_why}</p>}
            </div>
            <Card className="divide-y divide-[color:var(--separator,rgba(128,128,128,.2))] p-0">
              {shown.length === 0 && <p className="text-label-2 p-4 text-[14px]">Todo hecho en esta fase.</p>}
              {shown.map((it) => (
                <div key={it.id} id={`roadmap-item-${it.id}`} tabIndex={-1} className="flex gap-3 p-3 outline-none focus-visible:ring-2 sm:p-4">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={!!it.done_at}
                    aria-label={`${it.id}. ${it.title}`}
                    onClick={() => void toggle(it)}
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
                      it.done_at ? 'bg-ink-green border-transparent text-white' : 'border-[color:var(--label-2,#888)] bg-transparent',
                    )}
                  >
                    {it.done_at && <Check size={16} strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <h3 className={cn('text-[15px] font-semibold', it.done_at && 'text-label-2 line-through')}>
                      {it.id}. {it.title}
                    </h3>
                    <p className="text-label-2 mt-0.5 text-[14px] break-words">{it.detail}</p>
                    <p className="mt-1 text-[14px] break-words">
                      <span className="font-medium">Lista cuando:</span> {it.done_when}
                    </p>
                    {it.done_at && <p className="text-ink-green mt-1 text-[13px] font-medium">Hecha el {fmtDate(it.done_at)}</p>}
                  </div>
                </div>
              ))}
            </Card>
          </section>
        );
      })}
    </div>
  );
}
