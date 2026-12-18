import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, BookOpenText, Eye, EyeOff, Flag, Link2, MessagesSquare, Route as RouteIcon, Sparkles, Target, Timer } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { LevelChip } from '@/components/ui/Misc';
import { ink, tint } from '@/lib/color';
import { cn } from '@/lib/cn';
import { themeById } from '@/lib/thread/central/themes';
import type { CentralLesson, Route, Scene, Seat } from '@/lib/thread/central/types';
import { GROUP_LABEL, anchorColor } from '../ui';

/** Texto con **negritas**: la estructura del tema se marca con el color del estudiante. */
export function Rich({ text, color, className }: { text: string; color?: string; className?: string }) {
  const parts = text.split(/\*\*/);
  return (
    <span className={className}>
      {parts.map((p, i) =>
        i % 2 ? (
          <strong key={i} className="rounded-[4px] px-[2px] font-bold" style={color ? { color: ink(color, 70), background: tint(color, 14) } : undefined}>
            {p}
          </strong>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </span>
  );
}

export const seatName = (l: CentralLesson, s: Seat) => s.who.trim() || `Estudiante ${l.seats.indexOf(s) + 1}`;

function Section({ n, icon, title, minutes, children, hint }: { n: number; icon: ReactNode; title: string; minutes?: number; hint?: string; children: ReactNode }) {
  return (
    <section className="mt-7" aria-labelledby={`sec-${n}`}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`sec-${n}`} className="flex items-center gap-2 text-[20px] font-bold tracking-tight">
            <span className="bg-fill-2 text-label-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold">{n}</span>
            <span className="text-label-2" aria-hidden>{icon}</span>
            {title}
          </h2>
          {hint && <p className="text-label-2 mt-1 pl-9 text-[14px]">{hint}</p>}
        </div>
        {minutes !== undefined && (
          <span className="text-label-2 inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold tabular-nums">
            <Timer size={14} aria-hidden /> {minutes} min
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function Answer({ show, children }: { show: boolean; children: ReactNode }) {
  return show ? (
    <span className="text-[color-mix(in_srgb,var(--green)_60%,var(--label))]">{children}</span>
  ) : (
    <span className="bg-fill-2 text-label-3 rounded-[6px] px-1.5 text-[12.5px] select-none">respuesta oculta</span>
  );
}

/** Vista completa de la clase mezclada con tema central. */
export function CentralView({ lesson: l, onImprove, busy, aiOk }: { lesson: CentralLesson; onImprove?: (seatId: string) => void; busy: Set<string>; aiOk: boolean }) {
  const [answers, setAnswers] = useState(true);
  const [easy, setEasy] = useState<Record<string, boolean>>({});
  const theme = themeById(l.themeId);
  const colorOf = useMemo(() => {
    const m = new Map<string, string>();
    l.seats.forEach((s, i) => m.set(s.id, anchorColor(i)));
    return (id: string | null | undefined) => (id ? (m.get(id) ?? 'var(--gray)') : 'var(--gray)');
  }, [l.seats]);
  const seatById = (id: string | null | undefined) => l.seats.find((s) => s.id === id);
  const routeOf = (id: string) => l.routes.find((r) => r.seatId === id);
  const minutes = (id: string) => l.flow.find((f) => f.id === id)?.minutes;
  const relay = l.chain.filter((c) => c.kind === 'relay');
  const ask = l.chain.filter((c) => c.kind === 'ask');
  const total = l.flow.reduce((a, f) => a + f.minutes, 0) || 1;

  return (
    <div>
      {/* Tema central */}
      <Card className="relative overflow-hidden p-0">
        <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background: `radial-gradient(120% 90% at 0% 0%, ${tint('var(--blue)', 16)}, transparent 60%), radial-gradient(90% 80% at 100% 100%, ${tint('var(--purple)', 14)}, transparent 60%)` }} />
        <div className="relative p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label-2 text-[12.5px] font-bold tracking-[0.08em] uppercase">Tema central</span>
            <span className="bg-fill-2 text-label-2 rounded-full px-2 py-0.5 text-[12px] font-semibold">{l.duration} min · {l.seats.length} {l.seats.length === 1 ? 'estudiante' : 'estudiantes'}</span>
            {l.source === 'ia' && (
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ background: tint('var(--purple)', 16), color: ink('var(--purple)') }}>
                <Sparkles size={12} aria-hidden /> con IA
              </span>
            )}
          </div>
          <h2 className="mt-2 flex items-start gap-3 text-[28px] leading-tight font-bold tracking-tight sm:text-[32px]">
            <span aria-hidden className="text-[34px] leading-none sm:text-[40px]">{theme?.emoji}</span>
            <span className="min-w-0">
              {theme?.title_es ?? l.title}
              <span lang="en" className="text-label-2 mt-0.5 block text-[16px] font-semibold tracking-normal">{l.title}</span>
            </span>
          </h2>
          <p className="text-label-2 mt-3 max-w-3xl text-[15.5px] leading-relaxed">{l.premise_es}</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="bg-card/80 rounded-[16px] p-4 shadow-[inset_0_0_0_0.5px_var(--separator)] backdrop-blur">
              <div className="text-label-2 text-[12px] font-bold tracking-[0.06em] uppercase">La frase que lo une todo</div>
              <p lang="en" className="mt-1 text-[22px] leading-snug font-bold tracking-tight">“{l.phrase}”</p>
            </div>
            <div className="bg-card/80 rounded-[16px] p-4 shadow-[inset_0_0_0_0.5px_var(--separator)] backdrop-blur">
              <div className="text-label-2 text-[12px] font-bold tracking-[0.06em] uppercase">La pregunta central</div>
              <p lang="en" className="mt-1 text-[22px] leading-snug font-bold tracking-tight">{l.question}</p>
              <p className="text-label-2 text-[14px]">{l.question_es}</p>
            </div>
          </div>
          {theme && (
            <p className="text-label-2 mt-4 text-[13.5px]">
              Personajes: {theme.cast.map((c, i) => (
                <span key={c.name}>
                  {i > 0 && ' · '}
                  <b className="text-label">{c.name}</b> ({c.role_es})
                </span>
              ))}
            </p>
          )}
        </div>
      </Card>

      {/* Estudiantes */}
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {l.seats.map((s) => {
          const r = routeOf(s.id);
          const c = colorOf(s.id);
          return (
            <div key={s.id} className="bg-card shadow-card flex items-start gap-3 rounded-[14px] p-3" style={{ boxShadow: `inset 3px 0 0 ${c}` }}>
              <span aria-hidden className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold text-white" style={{ background: ink(c, 85) }}>
                {seatName(l, s).charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <b className="text-[15px]">{seatName(l, s)}</b>
                  <LevelChip level={s.level} />
                </div>
                <div className="text-label-2 truncate text-[13px]" title={r?.label}>{r?.label}</div>
                <div className="text-[13px] font-semibold" style={{ color: ink(c) }}>{r?.role_es}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Flujo */}
      <Card className="mt-4 p-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-bold">Flujo de la clase</h2>
          <button type="button" onClick={() => setAnswers(!answers)} aria-pressed={answers} className="no-print bg-fill-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold">
            {answers ? <Eye size={14} aria-hidden /> : <EyeOff size={14} aria-hidden />} {answers ? 'Respuestas visibles' : 'Respuestas ocultas'}
          </button>
        </div>
        <div className="flex h-3 overflow-hidden rounded-full" aria-hidden>
          {l.flow.map((f, i) => (
            <span key={f.id} style={{ width: `${(f.minutes / total) * 100}%`, background: anchorColor(i + 2), opacity: 0.85 }} className="border-bg border-r-2 last:border-r-0" />
          ))}
        </div>
        <ol className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {l.flow.map((f, i) => (
            <li key={f.id} className="flex items-baseline gap-2 text-[13.5px]">
              <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 translate-y-[1px] rounded-full" style={{ background: anchorColor(i + 2) }} />
              <span className="w-12 shrink-0 font-bold tabular-nums">{f.minutes} min</span>
              <span className="min-w-0">{f.title}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Section n={1} icon={<Target size={18} />} title="Gancho" minutes={minutes('hook')} hint={l.flow.find((f) => f.id === 'hook')?.how_es}>
        <Card className="divide-separator divide-y p-0">
          {l.seats.map((s) => (
            <div key={s.id} className="flex gap-3 px-4 py-3">
              <span className="w-28 shrink-0 truncate text-[14px] font-bold" style={{ color: ink(colorOf(s.id)) }}>{seatName(l, s)}</span>
              <span lang="en" className="text-[15px]"><Answer show={answers}>{l.hookAnswers[s.id]}</Answer></span>
            </div>
          ))}
        </Card>
      </Section>

      <Section n={2} icon={<BookOpenText size={18} />} title="La historia por escenas" minutes={minutes('story')} hint="Cada escena la lee su dueño (su tema va en negrita); la pregunta «Para todos» la contesta cualquiera, así nadie se desconecta.">
        <ol className="relative space-y-3 pl-5">
          <span aria-hidden className="bg-separator absolute top-2 bottom-2 left-[7px] w-[2px] rounded-full" />
          {l.scenes.map((sc) => (
            <SceneCard key={sc.id} sc={sc} color={colorOf(sc.seatId)} seat={seatById(sc.seatId)} easy={!!easy[sc.id]} onEasy={() => setEasy((e) => ({ ...e, [sc.id]: !e[sc.id] }))} answers={answers} />
          ))}
        </ol>
      </Section>

      <Section n={3} icon={<RouteIcon size={18} />} title="Rutas en paralelo" minutes={minutes('routes')} hint="Cada estudiante sube su escalera con frases de la misma historia: Reconoce → Responde → Produce → Pregunta.">
        <div className="grid gap-3 lg:grid-cols-2">
          {l.routes.map((r) => {
            const s = seatById(r.seatId);
            return s ? <RouteCard key={r.seatId} r={r} seat={s} name={seatName(l, s)} color={colorOf(r.seatId)} answers={answers} aiOk={aiOk} busy={busy.has(r.seatId)} onImprove={onImprove} /> : null;
          })}
        </div>
      </Section>

      <Section n={4} icon={<Link2 size={18} />} title="Cadena de preguntas" minutes={minutes('chain')} hint="Ronda 1: relevo con la historia. Ronda 2: cada uno pregunta a otro con su tema, y el otro responde aunque no sea su tema.">
        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="p-4">
            <h3 className="mb-2 text-[15px] font-bold">Ronda 1 · Relevo</h3>
            <ol className="space-y-2">
              {relay.map((c, i) => (
                <li key={i} className="flex gap-2 text-[14.5px]">
                  <span className="text-label-3 w-5 shrink-0 text-right tabular-nums">{i + 1}.</span>
                  <span className="min-w-0">
                    <b style={{ color: ink(colorOf(c.fromId)) }}>{c.from}</b>
                    {c.to && <span className="text-label-2"> <ArrowRight size={12} className="inline" aria-label="pasa a" /> {c.to}</span>}
                    <span lang="en" className="block">“{c.line}”</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
          <Card className="p-4">
            <h3 className="mb-2 text-[15px] font-bold">Ronda 2 · Pregúntale a otro</h3>
            <ol className="space-y-2">
              {ask.map((c, i) => (
                <li key={i} className="flex gap-2 text-[14.5px]">
                  <span className="text-label-3 w-5 shrink-0 text-right tabular-nums">{i + 1}.</span>
                  <span className="min-w-0">
                    <b style={{ color: ink(colorOf(c.fromId)) }}>{c.from}</b>
                    {c.to && <span className="text-label-2"> pregunta a {c.to}</span>}
                    <span lang="en" className="block">{c.line}</span>
                    {c.answer && <span lang="en" className="block text-[13.5px]"><Answer show={answers}>{c.answer}</Answer></span>}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </Section>

      <Section n={5} icon={<Flag size={18} />} title={`Misión conjunta: ${l.mission.title}`} minutes={minutes('mission')}>
        <Card className="p-4">
          <p className="text-[15px]">{l.mission.task_es}</p>
          <ul className="mt-3 space-y-1.5">
            {l.routes.map((r) => {
              const s = seatById(r.seatId);
              return s ? (
                <li key={r.seatId} className="flex gap-2 text-[14.5px]">
                  <b className="w-28 shrink-0 truncate" style={{ color: ink(colorOf(r.seatId)) }}>{seatName(l, s)}</b>
                  <span lang="en">{r.mission_en}</span>
                </li>
              ) : null;
            })}
          </ul>
        </Card>
      </Section>

      <Section n={6} icon={<MessagesSquare size={18} />} title="Cierre: volvemos a la pregunta central" minutes={minutes('close')}>
        <Card className="p-4">
          <p className="text-[15px]">{l.closing.es}</p>
          <ul className="mt-3 space-y-1.5">
            {l.seats.map((s) => (
              <li key={s.id} className="flex gap-2 text-[14.5px]">
                <b className="w-28 shrink-0 truncate" style={{ color: ink(colorOf(s.id)) }}>{seatName(l, s)}</b>
                <span lang="en"><Answer show={answers}>{l.closing.lines[s.id]}</Answer></span>
              </li>
            ))}
          </ul>
        </Card>
      </Section>

      <Card className="mt-7 p-4">
        <h2 className="mb-2 text-[15px] font-bold">Cómo dirigir cada momento</h2>
        <ol className="space-y-2">
          {l.flow.map((f) => (
            <li key={f.id} className="text-[14px]">
              <b>{f.title}</b> <span className="text-label-2">· {f.minutes} min · {GROUP_LABEL[f.grouping]}</span>
              <p className="text-label-2">{f.how_es}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

function SceneCard({ sc, color, seat, easy, onEasy, answers }: { sc: Scene; color: string; seat?: Seat; easy: boolean; onEasy: () => void; answers: boolean }) {
  const all = !sc.seatId;
  return (
    <li className="relative">
      <span aria-hidden className="border-bg absolute top-4 -left-5 h-4 w-4 rounded-full border-[3px]" style={{ background: all ? 'var(--label-3)' : color }} />
      <div className={cn('rounded-[16px] p-4', all ? 'bg-fill-2/60' : 'bg-card shadow-card')} style={all ? undefined : { boxShadow: `inset 3px 0 0 ${color}` }}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] font-bold">
            <span style={{ color: all ? undefined : ink(color) }} className={all ? 'text-label-2' : undefined}>{sc.title}</span>
            {seat && <LevelChip level={seat.level} />}
          </div>
          {!all && sc.easy && sc.easy !== sc.text && (
            <button type="button" onClick={onEasy} aria-pressed={easy} className="no-print bg-fill-2 h-7 rounded-full px-2.5 text-[12px] font-semibold">
              {easy ? 'Versión completa' : 'Versión fácil'}
            </button>
          )}
        </div>
        <p lang="en" className="mt-1.5 text-[16.5px] leading-relaxed">
          <Rich text={easy ? sc.easy : sc.text} color={all ? undefined : color} />
        </p>
        {sc.everyone && (
          <p className="mt-2 text-[14px]">
            <span className="text-label-2 font-semibold">Para todos: </span>
            <span lang="en" className="font-semibold">{sc.everyone.q}</span>{' '}
            <span lang="en"><Answer show={answers}>{sc.everyone.a}</Answer></span>
          </p>
        )}
      </div>
    </li>
  );
}

function RouteCard({ r, seat, name, color, answers, aiOk, busy, onImprove }: { r: Route; seat: Seat; name: string; color: string; answers: boolean; aiOk: boolean; busy: boolean; onImprove?: (seatId: string) => void }) {
  return (
    <Card className="p-4" style={{ boxShadow: `inset 3px 0 0 ${color}` }}>
      <div className="flex flex-wrap items-center gap-1.5">
        <b className="text-[16px]" style={{ color: ink(color) }}>{name}</b>
        <LevelChip level={seat.level} />
        {r.ai && <span className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold" style={{ background: tint('var(--purple)', 16), color: ink('var(--purple)') }}>con IA</span>}
      </div>
      <div className="text-[14px] font-semibold">{r.label}</div>
      <p className="text-label-2 mt-1 text-[14px]"><b className="text-label">{r.role_es}.</b> {r.connect_es}</p>
      {r.generic && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-[12px] px-3 py-2 text-[13px]" style={{ background: tint('var(--orange)', 14) }}>
          <span className="min-w-0 flex-1">Este tema entra con los ejemplos del libro. La IA puede escribir una conexión hecha a la medida de la historia.</span>
          {aiOk && onImprove && (
            <button type="button" disabled={busy} onClick={() => onImprove(r.seatId)} className="no-print inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-white disabled:opacity-50" style={{ background: ink('var(--purple)', 85) }}>
              <Sparkles size={14} aria-hidden /> {busy ? 'Escribiendo…' : 'Mejorar con IA'}
            </button>
          )}
        </div>
      )}
      <ol className="mt-3 space-y-2">
        {r.ladder.map((st, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-[1px] inline-flex h-6 shrink-0 items-center rounded-full px-2 text-[11.5px] font-bold" style={{ background: tint(color, 16), color: ink(color, 70) }}>{st.step}</span>
            <span className="min-w-0 text-[14.5px]">
              <span lang="en">{st.q}</span>
              <span lang="en" className="block text-[13.5px]"><Answer show={answers}>{st.a}</Answer></span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-3 grid gap-2 text-[13.5px] sm:grid-cols-2">
        <div className="bg-fill-2/60 rounded-[12px] p-2.5">
          <div className="text-label-2 text-[11.5px] font-bold tracking-[0.05em] uppercase">Frases modelo</div>
          <ul className="mt-1 space-y-0.5" lang="en">{r.model.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
        <div className="bg-fill-2/60 rounded-[12px] p-2.5">
          <div className="text-label-2 text-[11.5px] font-bold tracking-[0.05em] uppercase">Para el tablero</div>
          <ul className="mt-1 space-y-0.5">{r.board.map((m) => <li key={m}>{m}</li>)}</ul>
          <div className="text-label-2 mt-1.5 text-[11.5px] font-bold tracking-[0.05em] uppercase">Logro</div>
          <p>{r.success_es}</p>
        </div>
      </div>
    </Card>
  );
}
