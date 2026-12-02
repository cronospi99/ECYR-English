import { Link } from 'react-router-dom';
import { ChevronRight, GraduationCap, Mic, Trophy } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { loadExams, PASS_PCT, type Exam, type ExamLevel } from '@/content/exams';
import { useExamResults } from '@/store/exams';
import { cn } from '@/lib/cn';
import { ink, tint } from '@/lib/color';

/** One exam as a row: placed after the units it covers in a level's list. */
export function ExamRow({ exam, color = 'var(--orange)', classes }: { exam: Exam; color?: string; /** class numbers of the unit it follows ("5–6") */ classes?: string }) {
  const r = useExamResults((s) => s.results[exam.id]);
  const final = exam.kind === 'final';
  const range = exam.covers ?? [exam.units[0], exam.units[exam.units.length - 1]];
  const cls = classes ?? exam.classes;
  // Speaking-heavy exams (weights.speaking >= 30); a final without weights counts speaking as 1/6, so it is flagged too.
  const speakingFocus = exam.weights ? (exam.weights.speaking ?? 0) >= 30 : final;
  return (
    <Link
      to={`/exams/${exam.id}`}
      className={cn('shadow-card flex items-center gap-3 rounded-[16px] p-3.5 transition-transform active:scale-[0.99]', final ? 'text-white' : 'bg-card')}
      style={final ? { background: 'linear-gradient(135deg, #8e3fbf, #d0234a)' } : { boxShadow: `inset 4px 0 0 ${color}` }}
    >
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]"
        style={final ? { background: 'rgba(255,255,255,.2)' } : { background: tint(color, 16), color: ink(color) }}
      >
        {final ? <Trophy size={20} /> : <GraduationCap size={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15.5px] font-bold">
          {exam.title}
          {speakingFocus && (
            <span
              className={cn('ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 align-middle text-[11px] font-bold', final ? 'bg-white/20' : 'bg-tint-orange text-ink-orange')}
              style={final ? undefined : { background: tint(color, 16), color: ink(color) }}
            >
              <Mic size={11} /> Speaking focus
            </span>
          )}
        </span>
        <span className={cn('block text-[12.5px]', final ? 'opacity-85' : 'text-label-2')}>
          {exam.kind === 'checkpoint'
            ? `Units ${range[0]}–${range[1]}${cls ? ` · Classes ${cls}` : ''} · ${exam.minutes} min`
            : `Listening · Reading · Writing · Speaking · Grammar · Vocabulary · ${exam.minutes} min`}
        </span>
      </span>
      {r ? (
        <span className={cn('shrink-0 text-[14px] font-bold tabular-nums', final ? '' : r.best.pct >= PASS_PCT ? 'text-ink-green' : 'text-ink-orange')}>
          {r.best.grade.toFixed(1).replace('.', ',')}
        </span>
      ) : (
        <ChevronRight size={18} className={final ? 'opacity-80' : 'text-label-3'} />
      )}
    </Link>
  );
}

/** A level's exams, keyed by the last unit each one closes (the final under key 0). */
export function useLevelExams(level: ExamLevel | null) {
  const { data } = useAsync(() => (level ? loadExams(level) : Promise.resolve([] as Exam[])), [level]);
  const after = new Map<number, Exam>();
  let final: Exam | undefined;
  for (const e of data ?? []) {
    if (e.kind === 'final') final = e;
    else after.set(e.after ?? Math.max(...e.units), e);
  }
  return { after, final, all: data ?? [] };
}
