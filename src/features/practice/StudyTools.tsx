import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { AudioLines, Brain, ChevronRight, Flame, Mic } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { IconTile } from '@/components/ui/IconTile';
import { useWords, dueCards } from '@/store/words';
import { useProgress } from '@/store/progress';
import { streakAlive } from '@/lib/achievements';

interface Tool {
  to: string;
  icon: LucideIcon;
  color: string;
  title: string;
  body: string;
}

/** Short daily tools shown on top of Practice. */
export const STUDY_TOOLS: Tool[] = [
  { to: '/practice/pronunciation', icon: Mic, color: 'var(--pink)', title: 'Pronunciation', body: 'Habla al micrófono y recibe un puntaje palabra por palabra.' },
  { to: '/practice/quick-listening', icon: AudioLines, color: 'var(--teal)', title: 'Quick listening', body: 'Audios cortos con preguntas para entrenar el oído.' },
];

/** "Today" strip on Practice: streak + spaced review, then the quick study tools. */
export function StudyTools() {
  const cards = useWords((s) => s.cards);
  const due = useMemo(() => dueCards(cards).length, [cards]);
  const total = Object.keys(cards).length;
  const p = useProgress();
  const { alive, studiedToday } = streakAlive(p);
  const streak = alive ? p.streak.current : 0;

  return (
    <section className="mb-6">
      <h2 className="text-title-3 mb-3">Today</h2>
      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr]">
        <Link to="/practice/review" className="group">
          <div className="relative flex h-full items-center gap-4 overflow-hidden rounded-card p-5 text-white shadow-float" style={{ background: 'linear-gradient(135deg, #5b5bf0 0%, #8b5cf6 55%, #c056e0 100%)' }}>
            <div className="pointer-events-none absolute -right-8 -bottom-10 h-40 w-40 rounded-full bg-white/10" aria-hidden />
            <div className="pointer-events-none absolute right-16 -top-12 h-24 w-24 rounded-full bg-white/10" aria-hidden />
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-white/20 backdrop-blur">
              <Brain size={30} aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold tracking-wider uppercase opacity-80">Spaced review</div>
              <div className="text-[22px] leading-tight font-extrabold">
                {due ? `${due} ${due === 1 ? 'word' : 'words'} to review` : total ? 'All caught up' : 'Start your word deck'}
              </div>
              <p className="mt-0.5 text-[14px] opacity-85">
                {due ? 'Cinco minutos al día y no se te olvidan.' : total ? `${total} palabras en tu lista.` : 'Guarda palabras con el marcador en las unidades.'}
              </p>
            </div>
            <ChevronRight className="shrink-0 opacity-80 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </div>
        </Link>
        <Link to="/progress?tab=achievements" className="group">
          <div className="bg-card shadow-card flex h-full items-center gap-4 rounded-card p-5">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full"
              style={{ background: studiedToday ? 'radial-gradient(circle at 50% 65%, #ffd54a 0%, #ff9500 50%, #ff3b30 100%)' : 'color-mix(in srgb, var(--orange) 14%, transparent)' }}
            >
              <Flame size={28} className={studiedToday ? 'text-white' : 'text-ink-orange'} aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-label-2 text-[13px] font-bold tracking-wider uppercase">Streak</div>
              <div className="text-[22px] leading-tight font-extrabold tabular-nums">
                {streak} {streak === 1 ? 'day' : 'days'}
              </div>
              <p className="text-label-2 mt-0.5 text-[14px]">{studiedToday ? 'Hoy ya cuenta. ¡Bien!' : 'Gana XP hoy para mantenerla.'}</p>
            </div>
            <ChevronRight className="text-label-3 shrink-0" aria-hidden />
          </div>
        </Link>
      </div>
      {STUDY_TOOLS.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {STUDY_TOOLS.map((t) => (
            <Link key={t.to} to={t.to} className="bg-card shadow-card flex flex-col gap-2 rounded-[20px] p-4 transition-transform active:scale-[0.98]">
              <IconTile icon={t.icon} color={t.color} size={40} />
              <div className="text-[16px] leading-tight font-bold">{t.title}</div>
              <p className="text-label-2 text-[13px] leading-snug">{t.body}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
