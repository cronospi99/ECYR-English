/**
 * The examiner's report, IELTS Simulator style: one bar per criterion with the
 * examiner's note, the overall result, the answer with its phrases marked
 * (grammar, vocabulary, coherence, good use — colour plus label and a numbered
 * note), corrections and a version one level up.
 */
import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ChevronRight, Sparkles, Volume2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { speakAs } from '@/lib/speech';
import { locateHighlights, type CriteriaMark, type HighlightType } from '@/lib/examiner';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';

export const HL: Record<HighlightType, { label: string; color: string }> = {
  grammar: { label: 'Gramática', color: 'var(--red)' },
  vocab: { label: 'Vocabulario', color: 'var(--orange)' },
  coherence: { label: 'Coherencia', color: 'var(--purple)' },
  good: { label: 'Bien usado', color: 'var(--green)' },
};

export function CriteriaReport({ mark, answer, color, headline, scaleNote, children }: { mark: CriteriaMark; answer: string; color: string; headline: ReactNode; scaleNote?: string; children?: ReactNode }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<'text' | 'upgrade'>('text');
  const text = mark.transcript ?? answer;
  const spans = locateHighlights(text, mark.highlights);
  const numbered = spans.map((s, k) => ({ ...s, k: k + 1 }));

  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full opacity-35 blur-3xl" style={{ background: color }} aria-hidden />
        <div className="relative">
          <p className="flex items-center gap-2 text-[12.5px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
            <Sparkles size={14} /> Informe del examinador IA
          </p>
          <div className="mt-2">{headline}</div>
          {mark.summary && <p className="mt-3 text-[15.5px] leading-relaxed">{mark.summary}</p>}
          <ul className="mt-5 space-y-3.5">
            {mark.criteria.map((c, i) => (
              <li key={c.key}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[15px] font-semibold">{c.label}</span>
                  <span className="text-[15px] font-bold tabular-nums" style={{ color: ink(color) }}>
                    {c.band}/5
                  </span>
                </div>
                <div className="bg-fill mt-1.5 flex h-2.5 gap-1 overflow-hidden rounded-full" role="img" aria-label={`${c.label}: ${c.band} de 5`}>
                  {[0, 1, 2, 3, 4].map((k) => (
                    <motion.span
                      key={k}
                      className="h-full flex-1 rounded-full"
                      initial={reduce ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ delay: 0.1 + i * 0.06 + k * 0.03 }}
                      style={{ originX: 0, background: k < c.band ? `linear-gradient(90deg, ${color}, ${deep(color, 78)})` : 'transparent' }}
                    />
                  ))}
                </div>
                {c.note && <p className="text-label-2 mt-1.5 text-[14px] leading-relaxed">{c.note}</p>}
              </li>
            ))}
          </ul>
          {scaleNote && <p className="text-label-3 mt-4 text-[12.5px] leading-relaxed">{scaleNote}</p>}
        </div>
      </Card>

      {mark.strengths.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h3 className="text-[16px] font-bold">Lo que hiciste bien</h3>
          <ul className="mt-2 space-y-1.5">
            {mark.strengths.map((s, i) => (
              <li key={i} className="flex gap-2 text-[14.5px] leading-relaxed">
                <span className="text-ink-green">✓</span> {s}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {text.trim() && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex-1 text-[16px] font-bold">{mark.transcript !== undefined ? 'Lo que dijiste, anotado' : 'Tu texto, anotado'}</h3>
            {mark.upgrade && (
              <div className="bg-fill inline-flex rounded-full p-[3px] text-[13px] font-semibold">
                {(['text', 'upgrade'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTab(t)} className={cn('rounded-full px-3 py-1 transition-colors', tab === t ? 'bg-card shadow-card' : 'text-label-2')} aria-pressed={tab === t}>
                    {t === 'text' ? 'Anotado' : 'Un nivel más arriba'}
                  </button>
                ))}
              </div>
            )}
          </div>
          {tab === 'text' ? (
            <>
              <div className="mt-3 flex flex-wrap gap-2 text-[12.5px] font-semibold">
                {(Object.keys(HL) as HighlightType[]).map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1" style={{ background: tint(HL[t].color, 12), color: ink(HL[t].color) }}>
                    <span className="h-2 w-2 rounded-full" style={{ background: HL[t].color }} /> {HL[t].label}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[16px] leading-[1.9] whitespace-pre-line">{renderMarked(text, numbered)}</p>
              {numbered.length > 0 && (
                <ol className="mt-4 space-y-2">
                  {numbered.map((s) => (
                    <li key={s.k} className="flex gap-2.5 rounded-[12px] p-3 text-[14.5px] leading-relaxed" style={{ background: tint(HL[s.h.type].color, 8) }}>
                      <sup className="mt-1.5 text-[11px] font-bold" style={{ color: ink(HL[s.h.type].color) }}>
                        {s.k}
                      </sup>
                      <span className="min-w-0 flex-1">
                        <b style={{ color: ink(HL[s.h.type].color) }}>{HL[s.h.type].label}.</b> {s.h.note}
                        {s.h.fix && (
                          <span className="mt-0.5 block">
                            <span className="text-label-2 line-through">{s.h.text}</span> <ChevronRight size={13} className="inline" /> <b className="text-ink-green">{s.h.fix}</b>
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <div className="mt-3 rounded-[14px] p-4 text-[15.5px] leading-relaxed whitespace-pre-line" style={{ background: tint(color, 8) }}>
              <button type="button" className="text-ink-blue mb-2 inline-flex items-center gap-1.5 text-[14px] font-semibold" onClick={() => speakAs(mark.upgrade, { voice: 'female', accent: 'us', name: 'Model' })}>
                <Volume2 size={15} /> Escuchar
              </button>
              <p>{mark.upgrade}</p>
            </div>
          )}
        </Card>
      )}

      {mark.corrections.length > 0 && (
        <Card className="p-5 sm:p-6">
          <h3 className="text-[16px] font-bold">Correcciones clave</h3>
          <ul className="mt-3 space-y-2">
            {mark.corrections.map((x, i) => (
              <li key={i} className="bg-fill rounded-[12px] p-3 text-[14.5px]">
                <span className="text-ink-red line-through">{x.original}</span> <ChevronRight size={14} className="inline" /> <span className="text-ink-green font-semibold">{x.correction}</span>
                {x.why && <span className="text-label-2 mt-0.5 block">{x.why}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {children}
    </motion.div>
  );
}

function renderMarked(text: string, spans: { start: number; end: number; h: { type: HighlightType; note: string }; k: number }[]) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const s of spans) {
    if (s.start > at) out.push(text.slice(at, s.start));
    const c = HL[s.h.type].color;
    out.push(
      <mark key={s.k} title={`${HL[s.h.type].label}: ${s.h.note}`} className="rounded-[5px] px-0.5 text-inherit" style={{ background: tint(c, 18), boxShadow: `inset 0 -2px 0 ${c}` }}>
        {text.slice(s.start, s.end)}
        <sup className="ml-0.5 text-[10.5px] font-bold" style={{ color: ink(c) }}>
          {s.k}
        </sup>
      </mark>,
    );
    at = s.end;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}
