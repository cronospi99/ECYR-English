/**
 * Small pieces shared by the exam simulators' screens: section headings,
 * stat tiles, the score ring, level chips and the result banner.
 */
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ChevronRight } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useProgress } from '@/store/progress';
import { useExamHistory, type HistoryEntry } from '@/store/examHistory';
import type { CefrLevel, Skill } from '@/content/types';
import { cn } from '@/lib/cn';
import { deep, ink, tint } from '@/lib/color';

export function SectionHead({ icon, title, sub, right }: { icon?: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 px-1">
      <h2 className="text-[21px] font-bold">
        {icon && <span aria-hidden>{icon} </span>}
        {title}
      </h2>
      {sub && <span className="text-label-2 text-[14px]">{sub}</span>}
      {right && <span className="ml-auto">{right}</span>}
    </div>
  );
}

export function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-fill min-w-[118px] rounded-[16px] px-4 py-3 text-center">
      <p className="text-label-2 text-[12px] font-semibold tracking-wide uppercase">{label}</p>
      <p className="mt-0.5 text-[26px] leading-none font-bold tabular-nums" style={color ? { color: ink(color) } : undefined}>
        {value}
      </p>
      {sub && <p className="text-label-2 mt-1 text-[12px]">{sub}</p>}
    </div>
  );
}

/** Ring that fills to pct (0–100) with the score written inside. */
export function ScoreRing({ pct, value, label, color, size = 112 }: { pct: number; value: string; label?: string; color: string; size?: number }) {
  const reduce = useReducedMotion();
  const r = 44;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct)) / 100;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${value}${label ? ` ${label}` : ''}`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke={tint(color, 18)} strokeWidth="9" />
        <motion.circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? { strokeDashoffset: c * (1 - p) } : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ duration: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] leading-none font-bold tabular-nums" style={{ color: ink(color) }}>
          {value}
        </span>
        {label && <span className="text-label-2 mt-1 text-[11.5px] font-semibold">{label}</span>}
      </div>
    </div>
  );
}

export function LevelPicker<T extends string>({ levels, value, onChange, color, all }: { levels: readonly T[]; value: T | 'all'; onChange: (v: T | 'all') => void; color: string; all?: boolean }) {
  const opts: (T | 'all')[] = all ? ['all', ...levels] : [...levels];
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Nivel">
      {opts.map((l) => {
        const on = l === value;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(l)}
            className={cn('min-h-[34px] rounded-full px-3.5 text-[14px] font-semibold transition-colors', on ? 'text-white' : 'bg-fill text-label-2')}
            style={on ? { background: `linear-gradient(145deg, ${color}, ${deep(color, 60)})` } : undefined}
          >
            {l === 'all' ? 'Todos' : l}
          </button>
        );
      })}
    </div>
  );
}

/** A tappable card that opens a task, practice set or test. */
export function TileLink({ to, icon, eyebrow, title, text, foot, color, done, big }: { to: string; icon: ReactNode; eyebrow?: string; title: string; text?: string; foot?: ReactNode; color: string; done?: boolean; big?: boolean }) {
  return (
    <Link to={to} className="block h-full">
      <Card className={cn('relative flex h-full items-start gap-3.5 overflow-hidden transition-transform active:scale-[0.99]', big ? 'p-5' : 'p-4')}>
        {big && <div className="pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full opacity-25 blur-3xl" style={{ background: color }} aria-hidden />}
        <span
          className={cn('relative flex shrink-0 items-center justify-center rounded-[14px]', big ? 'h-14 w-14 text-[28px]' : 'h-12 w-12 text-[24px]')}
          style={big ? { background: `linear-gradient(145deg, ${color}, ${deep(color, 58)})`, color: 'white' } : { background: tint(color, 15) }}
          aria-hidden
        >
          {icon}
        </span>
        <span className="relative min-w-0 flex-1">
          {eyebrow && (
            <span className="block text-[12px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
              {eyebrow}
            </span>
          )}
          <span className={cn('block leading-snug font-semibold', big ? 'text-[18px]' : 'text-[16px]')}>{title}</span>
          {text && <span className="text-label-2 mt-0.5 block text-[13.5px] leading-snug">{text}</span>}
          {foot && (
            <span className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px] font-semibold" style={{ color: ink(color) }}>
              {foot}
            </span>
          )}
        </span>
        <ChevronRight size={18} className={cn('relative mt-3 shrink-0', done ? 'text-ink-green' : 'text-label-3')} />
      </Card>
    </Link>
  );
}

/** Staggered fade-in for grids of tiles. */
export function Rise({ i = 0, children }: { i?: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className="h-full" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(0.45, i * 0.04), duration: 0.3 }}>
      {children}
    </motion.div>
  );
}

/** Saves one attempt: XP and the activity feed, plus the simulator's own history. */
export function recordAttempt(o: {
  entry: Omit<HistoryEntry, 'id' | 'at'>;
  xp: number;
  skill: Skill;
  ref: string;
  level?: CefrLevel;
}) {
  useProgress.getState().award({ kind: 'exam', title: o.entry.title, skill: o.skill, xp: o.xp, score: o.entry.pct, level: o.level, ref: o.ref });
  useExamHistory.getState().add(o.entry);
}

/** CEFR level for the XP feed ("<A1" and "C1+" are folded in). */
export const asCefr = (l: string | undefined): CefrLevel | undefined => (l === 'C1+' ? 'C1' : l && /^[ABC][12]$/.test(l) ? (l as CefrLevel) : undefined);

/** Best score (0–100) per activity ref that starts with prefix; null = done without a score. */
export function useBest(prefix: string) {
  const activity = useProgress((s) => s.activity);
  return useMemo(() => {
    const m = new Map<string, number | null>();
    for (const a of activity) {
      if (!a.ref?.startsWith(prefix)) continue;
      const prev = m.get(a.ref);
      const sc = typeof a.score === 'number' ? a.score : null;
      if (prev === undefined || (sc !== null && (prev === null || sc > prev))) m.set(a.ref, sc);
    }
    return m;
  }, [activity, prefix]);
}
