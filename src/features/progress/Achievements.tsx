import { useId, useMemo } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Check, Flame, Lock, Zap } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { ProgressBar, ProgressRing } from '@/components/ui/Progress';
import { useProgress, xpLevel } from '@/store/progress';
import { useWords } from '@/store/words';
import { useStudy } from '@/store/study';
import { achievements, leagueFor, streakAlive, studyCalendar, TIER_COLOR, TIER_LABEL, type BadgeState } from '@/lib/achievements';
import { cn } from '@/lib/cn';
import { Certificates } from './Certificates';

/** Progress → Achievements: rank, streak, study calendar, badges and level certificates. */
export function AchievementsView() {
  const progress = useProgress();
  const words = useWords();
  const study = useStudy();
  const gamePlays = useMemo(() => Object.values(progress.games).reduce((n, g) => n + (g.plays || 0), 0), [progress.games]);
  const list = useMemo(() => achievements({ progress, words, study, gamePlays }), [progress, words, study, gamePlays]);
  const earned = list.filter((b) => b.tier).length;
  const sorted = useMemo(() => [...list].sort((a, b) => Number(!!b.tier) - Number(!!a.tier) || b.ratio - a.ratio), [list]);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-[1.1fr_1fr]">
        <RankCard xp={progress.xp} />
        <StreakCard />
      </div>
      <CalendarCard />
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-title-3">Badges</h2>
            <p className="text-subhead text-label-2">Cada insignia tiene niveles bronce, plata, oro y diamante.</p>
          </div>
          <span className="text-footnote text-label-2 tabular-nums">
            {earned} / {list.length} earned
          </span>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sorted.map((b, i) => (
            <BadgeCard key={b.id} b={b} i={i} />
          ))}
        </ul>
      </section>
      <Certificates />
    </div>
  );
}

function RankCard({ xp }: { xp: number }) {
  const lv = xpLevel(xp);
  return (
    <Card className="relative overflow-hidden p-5">
      <div className="brand-gradient pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-20 blur-2xl" aria-hidden />
      <div className="flex items-center gap-4">
        <ProgressRing value={lv.ratio} size={92} stroke={9} color="var(--brand-from)" label={`Rank ${lv.rank}, ${Math.round(lv.ratio * 100)}% to the next rank`}>
          <div className="text-center leading-none">
            <div className="text-label-2 text-[10px] font-bold tracking-wider uppercase">Rank</div>
            <div className="text-[28px] font-extrabold tabular-nums">{lv.rank}</div>
          </div>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="text-label-2 text-[12px] font-bold tracking-wider uppercase">{leagueFor(lv.rank)} league</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[26px] font-extrabold tracking-tight tabular-nums">
            <Zap size={22} className="text-[var(--yellow)]" fill="currentColor" aria-hidden />
            {xp.toLocaleString('en')} XP
          </div>
          <p className="text-subhead text-label-2 mt-1">
            {(lv.need - lv.into).toLocaleString('en')} XP para el rango {lv.rank + 1}.
          </p>
        </div>
      </div>
    </Card>
  );
}

function StreakCard() {
  const streak = useProgress((s) => s.streak);
  const p = useProgress();
  const { alive, studiedToday } = streakAlive(p);
  const current = alive ? streak.current : 0;
  const reduce = useReducedMotion();
  return (
    <Card className="relative overflow-hidden p-5">
      <div className="flex items-center gap-4">
        <div className="relative">
          <motion.div
            animate={studiedToday && !reduce ? { scale: [1, 1.08, 1] } : undefined}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            className="flex h-[92px] w-[92px] items-center justify-center rounded-full"
            style={{
              background: studiedToday
                ? 'radial-gradient(circle at 50% 65%, #ffd54a 0%, #ff9500 45%, #ff3b30 100%)'
                : 'color-mix(in srgb, var(--orange) 14%, transparent)',
              boxShadow: studiedToday ? '0 12px 30px -10px rgb(255 120 0 / 0.65)' : undefined,
            }}
          >
            <Flame size={46} className={studiedToday ? 'text-white' : 'text-ink-orange'} fill={studiedToday ? 'rgba(255,255,255,0.35)' : 'none'} aria-hidden />
          </motion.div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-label-2 text-[12px] font-bold tracking-wider uppercase">Streak</div>
          <div className="text-[26px] font-extrabold tracking-tight tabular-nums">
            {current} {current === 1 ? 'day' : 'days'}
          </div>
          <p className="text-subhead text-label-2 mt-1">
            {studiedToday
              ? '¡Hoy ya sumaste! Vuelve mañana para seguir la racha.'
              : alive
                ? 'Estudia hoy para no perder tu racha.'
                : 'Gana XP hoy para empezar una racha nueva.'}{' '}
            Best: {streak.best}.
          </p>
        </div>
      </div>
    </Card>
  );
}

function CalendarCard() {
  const p = useProgress();
  const w = useWords();
  const days = useMemo(() => studyCalendar(p, w, 15), [p, w]);
  const active = days.filter((d) => d.xp > 0 || d.reviews > 0).length;
  const level = (d: (typeof days)[number]) => {
    const v = d.xp + d.reviews * 2;
    if (v <= 0) return 0;
    if (v < 20) return 1;
    if (v < 50) return 2;
    if (v < 120) return 3;
    return 4;
  };
  const weeks: (typeof days)[] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const shades = ['var(--fill)', 'color-mix(in srgb, var(--green) 30%, var(--fill))', 'color-mix(in srgb, var(--green) 55%, transparent)', 'color-mix(in srgb, var(--green) 80%, transparent)', 'var(--green)'];
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-title-3">Study calendar</h2>
          <p className="text-subhead text-label-2">Últimas 15 semanas · {active} días con estudio.</p>
        </div>
        <div className="text-caption text-label-2 hidden items-center gap-1 sm:flex" aria-hidden>
          Less
          {shades.map((c, i) => (
            <span key={i} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />
          ))}
          More
        </div>
      </div>
      <div className="no-scrollbar overflow-x-auto">
        <div className="flex gap-[4px]" role="grid" aria-label="Days with study in the last 15 weeks">
          {weeks.map((wk, i) => (
            <div key={i} className="flex flex-col gap-[4px]" role="row">
              {wk.map((d) => (
                <span
                  key={d.day}
                  role="gridcell"
                  aria-label={d.future ? undefined : `${d.day}: ${d.xp} XP, ${d.reviews} reviews`}
                  title={d.future ? undefined : `${d.day} · ${d.xp} XP · ${d.reviews} reviews`}
                  className={cn('h-[15px] w-[15px] rounded-[4px] sm:h-[17px] sm:w-[17px]', d.future && 'opacity-0')}
                  style={{ background: shades[level(d)] }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function BadgeCard({ b, i }: { b: BadgeState; i: number }) {
  const reduce = useReducedMotion();
  const done = b.next === null;
  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i * 0.03, 0.4), duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
      className="bg-card shadow-card flex flex-col items-center rounded-[22px] px-3 pt-4 pb-3.5 text-center"
    >
      <Medal b={b} />
      <div className="mt-2.5 text-[15px] leading-tight font-bold">{b.title}</div>
      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold tracking-wide uppercase" style={{ color: b.tier ? TIER_COLOR[b.tier] : 'var(--label-3)' }}>
        {b.tier ? (done ? <Check size={12} aria-hidden /> : null) : <Lock size={11} aria-hidden />}
        {b.tier ? TIER_LABEL[b.tier] : 'Locked'}
      </div>
      <p className="text-label-2 mt-1.5 line-clamp-2 min-h-[32px] text-[12px] leading-snug">{b.how}</p>
      <div className="mt-2 w-full">
        <ProgressBar value={b.ratio} height={5} color={b.tier ? TIER_COLOR[b.tier] : b.color} />
        <div className="text-label-2 mt-1 text-[11px] tabular-nums">
          {done ? 'All tiers done' : `${b.value.toLocaleString('en')} / ${b.next!.toLocaleString('en')}${b.unit ? ` ${b.unit}` : ''}`}
        </div>
      </div>
    </motion.li>
  );
}

/** A layered medal: tier-coloured rim with a soft highlight, inner disc and the badge icon. Grey and dashed while locked. */
function Medal({ b }: { b: BadgeState }) {
  const gid = useId().replace(/:/g, '');
  const Icon = b.icon;
  const rim = b.tier ? TIER_COLOR[b.tier] : '#9aa0aa';
  const locked = !b.tier;
  return (
    <div className="relative h-[76px] w-[76px]" aria-hidden>
      <svg viewBox="0 0 76 76" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id={`rim-${gid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={rim} stopOpacity={locked ? 0.35 : 1} />
            <stop offset="0.55" stopColor={locked ? rim : '#ffffff'} stopOpacity={locked ? 0.2 : 0.75} />
            <stop offset="1" stopColor={rim} stopOpacity={locked ? 0.35 : 1} />
          </linearGradient>
          <radialGradient id={`disc-${gid}`} cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stopColor={b.color} stopOpacity={locked ? 0.12 : 0.95} />
            <stop offset="1" stopColor={b.color} stopOpacity={locked ? 0.06 : 0.7} />
          </radialGradient>
        </defs>
        {/* scalloped rim */}
        <path
          d={scallop(38, 38, 36, 31, 14)}
          fill={`url(#rim-${gid})`}
          stroke={locked ? 'var(--separator)' : 'none'}
          strokeDasharray={locked ? '3 3' : undefined}
        />
        <circle cx="38" cy="38" r="26" fill={locked ? 'var(--fill)' : `url(#disc-${gid})`} />
        {!locked && <ellipse cx="31" cy="27" rx="13" ry="7" fill="#fff" opacity="0.22" transform="rotate(-25 31 27)" />}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Icon size={28} strokeWidth={2.2} className={locked ? 'text-label-3' : 'text-white drop-shadow-[0_1px_1px_rgb(0_0_0/0.25)]'} />
      </div>
      {b.tier && b.reached >= 1 && (
        <div className="absolute -right-0.5 -bottom-0.5 flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[11px] font-extrabold text-white shadow" style={{ background: rim }}>
          {b.reached + 1}
        </div>
      )}
    </div>
  );
}

function scallop(cx: number, cy: number, outer: number, inner: number, points: number) {
  const pts: string[] = [];
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 === 0 ? outer : inner + (outer - inner) * 0.55;
    const a = (Math.PI * k) / points - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}
