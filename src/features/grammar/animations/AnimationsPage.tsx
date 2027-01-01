/**
 * Grammar in motion: every grammar point of the six level books as a short
 * narrated animation (GrammarAnimation), grouped by level and unit.
 * `?level=B1&p=B1-5-2` opens a level and plays one point (shareable link).
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { CheckCircle2, Play, Search } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Chip, LoadError, PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { loadLevel, levelMeta } from '@/content/levels';
import { loadExplainers } from '@/content/explainers';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { useProgress } from '@/store/progress';
import { deep, ink } from '@/lib/color';
import { GrammarAnimation, scenesOf } from './GrammarAnimation';
import type { Explainer } from '@/features/learn/unit/Explainer';

interface Item {
  key: string;
  unit: number;
  unitTitle: string;
  name: string;
  short?: string;
  e: Explainer;
}

async function loadItems(level: CefrLevel): Promise<Item[]> {
  const [book, ex] = await Promise.all([loadLevel(level), loadExplainers(level)]);
  const out: Item[] = [];
  for (const u of book.units)
    (u.grammar ?? []).forEach((g, i) => {
      const key = `${level}-${u.n}-${i}`;
      const e = ex[key];
      if (e) out.push({ key, unit: u.n, unitTitle: u.title, name: g.name, short: g.short, e });
    });
  return out;
}

export default function AnimationsPage() {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get('level')?.toUpperCase() as CefrLevel | undefined;
  const target = useProgress((s) => s.targetLevel);
  const level: CefrLevel = fromUrl && CEFR_LEVELS.includes(fromUrl) ? fromUrl : target;
  const { data, loading, error } = useAsync(() => loadItems(level), [level]);
  const activity = useProgress((s) => s.activity);
  const [q, setQ] = useState('');
  const reduce = useReducedMotion();
  const color = levelMeta(level)?.color ?? 'var(--blue)';

  const seen = useMemo(() => new Set(activity.map((a) => a.ref ?? '').filter((r) => r.startsWith('grammar:animations:')).map((r) => r.slice(19))), [activity]);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data ?? []).filter((it) => !t || `${it.name} ${it.short ?? ''} ${it.unitTitle}`.toLowerCase().includes(t));
  }, [data, q]);
  const units = useMemo(() => {
    const m = new Map<number, { title: string; items: Item[] }>();
    for (const it of shown) {
      if (!m.has(it.unit)) m.set(it.unit, { title: it.unitTitle, items: [] });
      m.get(it.unit)!.items.push(it);
    }
    return [...m.entries()];
  }, [shown]);

  const playing = data?.find((it) => it.key === params.get('p'));
  const setLevel = (l: CefrLevel) => setParams({ level: l }, { replace: true });
  const open = (key: string) => setParams({ level, p: key });
  const close = () => setParams({ level }, { replace: true });
  const watched = data ? data.filter((it) => seen.has(it.key)).length : 0;

  return (
    <Page
      back={{ to: '/learn/grammar', label: 'Gramática' }}
      title="Grammar in motion"
      subtitle="Cada tema de gramática en una animación corta con voz: la idea, la fórmula armándose bloque a bloque, la línea del tiempo, el error típico y un truco."
      wide
    >
      <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 py-1">
        {CEFR_LEVELS.map((l) => (
          <Chip key={l} active={l === level} onClick={() => setLevel(l)}>
            {l}
          </Chip>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label className="bg-card shadow-card flex h-11 min-w-[240px] flex-1 items-center gap-2 rounded-[14px] px-3.5 sm:max-w-[420px]">
          <Search size={17} className="text-label-3 shrink-0" aria-hidden />
          <input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Buscar un tema (p. ej. present perfect)" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" aria-label="Buscar un tema" />
        </label>
        {data && (
          <span className="text-label-2 text-[14px] font-medium">
            {watched}/{data.length} vistas en {level}
          </span>
        )}
      </div>

      {loading && !data && <PageLoader />}
      {error && <LoadError />}
      {data && units.length === 0 && <p className="text-label-2 px-1 text-[15px]">No hay temas que coincidan con «{q}».</p>}

      <div className="space-y-6">
        {units.map(([n, u], ui) => (
          <section key={n}>
            <h2 className="text-label-2 mb-2 px-1 text-[13px] font-bold tracking-wide uppercase">
              Unit {n} · {u.title}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {u.items.map((it, i) => {
                const done = seen.has(it.key);
                return (
                  <motion.button
                    key={it.key}
                    type="button"
                    onClick={() => open(it.key)}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(0.4, ui * 0.04 + i * 0.03), duration: 0.3 }}
                    className="text-left"
                  >
                    <Card className="group flex h-full items-center gap-3 p-3.5 transition-transform active:scale-[0.99]">
                      <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] text-[28px]" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }} aria-hidden>
                        {it.e.icon}
                        <span className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-full text-white shadow" style={{ background: deep(color, 62) }}>
                          <Play size={12} fill="currentColor" className="ml-px" />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 block text-[15.5px] leading-snug font-semibold">{it.name}</span>
                        <span className="text-label-2 mt-0.5 line-clamp-1 block text-[13px]">{it.e.purpose_es}</span>
                        <span className="mt-1 flex items-center gap-2 text-[12px] font-semibold" style={{ color: ink(color) }}>
                          {scenesOf(it.e).length} escenas
                          {done && (
                            <span className="text-ink-green inline-flex items-center gap-1">
                              <CheckCircle2 size={13} /> Vista
                            </span>
                          )}
                        </span>
                      </span>
                    </Card>
                  </motion.button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {playing && <GrammarAnimation e={playing.e} title={playing.name} level={level} color={color} pointKey={playing.key} onClose={close} />}
    </Page>
  );
}
