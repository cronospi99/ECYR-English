/**
 * Progress of one exam simulator, like the IELTS Simulator's Progress and
 * History tabs: a trend line of the last attempts (0–100 comparable scale,
 * labelled in the exam's own score), averages by skill and the attempt list.
 */
import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Card } from '@/components/ui/Card';
import { useExamHistory, type HistoryExam } from '@/store/examHistory';
import { ink, tint } from '@/lib/color';

const SKILL_ES: Record<string, string> = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking', language: 'Language Use', grammar: 'Grammar', overall: 'Global' };
const KIND_ES: Record<string, string> = { mock: 'Examen completo', section: 'Sección', practice: 'Práctica', writing: 'Writing con IA', speaking: 'Speaking con IA' };

export function ExamProgress({ exam, color, note }: { exam: HistoryExam; color: string; note?: string }) {
  const all = useExamHistory((s) => s.entries);
  const entries = useMemo(() => all.filter((e) => e.exam === exam), [all, exam]);
  const [showAll, setShowAll] = useState(false);
  const reduce = useReducedMotion();

  const bySkill = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const e of entries) m.set(e.skill, [...(m.get(e.skill) ?? []), e.pct]);
    return [...m.entries()].map(([k, v]) => ({ skill: k, avg: Math.round(v.slice(0, 5).reduce((a, b) => a + b, 0) / Math.min(5, v.length)), n: v.length }));
  }, [entries]);

  if (!entries.length)
    return (
      <Card className="p-5 text-center sm:p-6">
        <p className="text-[28px]" aria-hidden>
          📈
        </p>
        <p className="mt-1 text-[16px] font-semibold">Aquí verás tu progreso</p>
        <p className="text-label-2 mt-1 text-[14.5px]">Cada práctica, sección y examen completo queda en tu historial con su puntaje y tu tendencia.</p>
      </Card>
    );

  const pts = [...entries].slice(0, 20).reverse();
  const W = 640;
  const H = 180;
  const P = 26;
  const x = (i: number) => (pts.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (pts.length - 1));
  const y = (v: number) => H - P - (v / 100) * (H - 2 * P);
  const path = pts.map((e, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(e.pct).toFixed(1)}`).join(' ');
  const area = `${path} L${x(pts.length - 1).toFixed(1)},${H - P} L${x(0).toFixed(1)},${H - P} Z`;
  const list = showAll ? entries : entries.slice(0, 8);
  const gid = `g-${exam}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card className="p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[16px] font-bold">Tendencia</h3>
          <span className="text-label-2 text-[13px]">Últimos {pts.length} intentos · % del máximo</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={`Tendencia de ${pts.length} intentos; último ${pts[pts.length - 1]!.pct}%`}>
          <defs>
            <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="var(--separator)" strokeWidth="1" strokeDasharray={v === 70 ? '' : '3 5'} />
              <text x={4} y={y(v) + 4} fontSize="11" fill="var(--label-3)">
                {v}
              </text>
            </g>
          ))}
          {pts.length > 1 && <path d={area} fill={`url(#${gid})`} />}
          <motion.path d={path} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
          {pts.map((e, i) => (
            <g key={e.id}>
              <circle cx={x(i)} cy={y(e.pct)} r={e.kind === 'mock' ? 6 : 4.5} fill="var(--card)" stroke={color} strokeWidth="2.5" />
              <title>{`${e.title}: ${e.score} (${new Date(e.at).toLocaleDateString('es-CO')})`}</title>
            </g>
          ))}
        </svg>
        <p className="text-label-3 mt-1 text-[12px]">Los puntos grandes son exámenes completos.{note ? ` ${note}` : ''}</p>
      </Card>
      <Card className="p-4 sm:p-5">
        <h3 className="text-[16px] font-bold">Promedio por habilidad</h3>
        <p className="text-label-2 text-[12.5px]">Últimos 5 intentos de cada una</p>
        <ul className="mt-3 space-y-2.5">
          {bySkill.map((s) => (
            <li key={s.skill}>
              <div className="flex justify-between text-[14px]">
                <span className="font-semibold">{SKILL_ES[s.skill] ?? s.skill}</span>
                <span className="tabular-nums" style={{ color: ink(color) }}>
                  {s.avg}% · {s.n}
                </span>
              </div>
              <div className="bg-fill mt-1 h-2 overflow-hidden rounded-full">
                <motion.div className="h-full rounded-full" style={{ background: color }} initial={reduce ? false : { width: 0 }} animate={{ width: `${s.avg}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="overflow-hidden lg:col-span-2">
        <div className="flex items-center justify-between px-4 pt-4 sm:px-5">
          <h3 className="text-[16px] font-bold">Historial</h3>
          <span className="text-label-2 text-[13px]">{entries.length} intentos</span>
        </div>
        <ul className="mt-2">
          {list.map((e) => (
            <li key={e.id} className="border-separator flex items-center gap-3 border-t px-4 py-2.5 sm:px-5">
              <span className="flex h-9 min-w-[52px] items-center justify-center rounded-[10px] px-2 text-[14px] font-bold tabular-nums" style={{ background: tint(color, 14), color: ink(color) }}>
                {e.score}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-semibold">{e.title}</span>
                <span className="text-label-2 block text-[12.5px]">
                  {KIND_ES[e.kind] ?? e.kind} · {SKILL_ES[e.skill] ?? e.skill}
                  {e.cefr ? ` · ${e.cefr}` : ''} · {new Date(e.at).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                </span>
              </span>
            </li>
          ))}
        </ul>
        {entries.length > 8 && (
          <button type="button" className="text-ink-blue border-separator w-full border-t py-3 text-[14px] font-semibold" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Ver menos' : `Ver los ${entries.length}`}
          </button>
        )}
      </Card>
    </div>
  );
}
