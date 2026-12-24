/** Pieces shared by the Vocabulary tabs: word cards, group tiles, filters, gap-fill quiz and PDF sheet. */
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Misc';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { QuestionSet, questionsToSections } from '@/components/learning/QuestionSet';
import { PdfButton } from '@/components/learning/PdfButton';
import { AppIcon } from '@/components/icons';
import type { LibQuestion } from '@/content/library';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import type { Worksheet } from '@/lib/worksheet';
import { cn } from '@/lib/cn';
import { ink } from '@/lib/color';
import { findPhrase, type Span } from './phrase';
import { gapQuiz, recase, shuffle } from './quizzes';

export { gapQuiz, recase, shuffle };

export interface Word {
  w: string;
  es: string;
  ex: string;
  level: string;
  emoji?: string;
  badges?: string[];
  note?: string;
  extra?: string;
  /** Where the word goes in a sentence (linking words). */
  pattern?: ReactNode;
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

/** Search text without accents or case. */
export const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'");
export const matches = (query: string, ...texts: (string | undefined)[]) => {
  const q = fold(query.trim());
  return !q || texts.some((t) => t && fold(t).includes(q));
};

export function sheet(title: string, subtitle: string, intro: string, words: Word[], quiz: LibQuestion[]): Worksheet {
  return {
    title,
    subtitle,
    intro,
    sections: [{ kind: 'words', title: 'Word bank', items: words.map((x) => ({ en: x.w, es: x.es, note: x.ex })) }, ...questionsToSections(quiz)],
    credits: 'Material original de ECYR English.',
  };
}

/** `text` with the word or expression marked, inflected forms included (or the given ranges). */
export function Marked({ text, term, spans, color = 'var(--blue)', loose }: { text: string; term: string; spans?: Span[] | null; color?: string; loose?: boolean }) {
  let at = 0;
  return (
    <>
      {(spans ?? findPhrase(text, term, loose) ?? []).map(([a, b]) => {
        const before = text.slice(at, a);
        at = b;
        return (
          <Fragment key={a}>
            {before}
            <mark className="rounded-[5px] px-0.5 font-semibold" style={{ color: ink(color), background: `color-mix(in srgb, ${color} 16%, transparent)` }}>
              {text.slice(a, b)}
            </mark>
          </Fragment>
        );
      })}
      {text.slice(at)}
    </>
  );
}

export const tintCard = (color: string) => ({ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 10%, var(--card)), var(--card) 70%)` });

export function SeeMore({ total, limit, onMore }: { total: number; limit: number; onMore: () => void }) {
  if (total <= limit) return null;
  return (
    <div className="mt-4 text-center">
      <button type="button" className="bg-fill rounded-full px-4 py-2 text-[14px] font-semibold" onClick={onMore}>
        See more ({total - limit})
      </button>
    </div>
  );
}

export function WordGrid({ words, color }: { words: Word[]; color: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const showEs = useSettings((s) => s.spanishHints);
  const [limit, setLimit] = useState(60);
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {words.slice(0, limit).map((x, i) => {
          const id = `${x.w}|${x.ex}`;
          const on = open === id;
          const toggle = () => setOpen(on ? null : id);
          return (
            <motion.div
              key={id + i}
              role="button"
              tabIndex={0}
              layout
              onClick={toggle}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && (e.preventDefault(), toggle())}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min((i % 60) * 0.01, 0.4) }}
              className={cn('bg-card shadow-card relative min-w-0 cursor-pointer rounded-[18px] p-3 text-left', on && 'col-span-2 sm:col-span-2')}
              style={{ ...tintCard(color), boxShadow: on ? `0 0 0 2px ${color}` : undefined }}
              aria-expanded={on}
            >
              <div className="flex items-start gap-2">
                {x.emoji && <span className="text-[30px] leading-none">{x.emoji}</span>}
                <div className="min-w-0 flex-1">
                  <div className="text-[16.5px] leading-tight font-bold break-words">{x.w}</div>
                  {(showEs || on) && <div className="text-label-2 text-[12.5px] leading-snug">{x.es}</div>}
                </div>
                <span className="text-label-2 text-[10.5px] font-bold">{x.level}</span>
              </div>
              {x.badges && x.badges.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {x.badges.map((b) => (
                    <span key={b} className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold" style={{ color: ink(color), background: `color-mix(in srgb, ${color} 13%, transparent)` }}>
                      {b}
                    </span>
                  ))}
                </div>
              )}
              {x.pattern}
              <AnimatePresence>
                {on && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="mt-2.5 flex items-start gap-2 rounded-[12px] px-2.5 py-2 text-[14.5px] leading-snug" style={{ background: `color-mix(in srgb, ${color} 8%, transparent)` }}>
                      <span className="flex-1">
                        <Marked text={x.ex} term={x.w} color={color} />
                      </span>
                      <span onClick={(e) => e.stopPropagation()}>
                        <SpeakButton text={x.ex} size={15} />
                      </span>
                    </div>
                    {x.extra && <div className="text-label-2 mt-1.5 text-[12.5px]">{x.extra}</div>}
                    {x.note && (
                      <div className="text-ink-orange mt-1.5 text-[12.5px]">
                        <AppIcon name="warning" /> {x.note}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
      <SeeMore total={words.length} limit={limit} onMore={() => setLimit((l) => l + 120)} />
    </>
  );
}

/** How many tiles phones show before "All categories". */
const COMPACT = 8;

export function GroupTiles<G extends { id: string; en: string; es: string; emoji: string; color: string; items: unknown[] }>({
  groups,
  value,
  onChange,
  sub,
}: {
  groups: G[];
  value: string;
  onChange: (id: string) => void;
  sub?: (g: G) => string;
}) {
  const [all, setAll] = useState(false);
  const long = groups.length > COMPACT + 2;
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
        {groups.map((g, i) => {
          const on = value === g.id;
          return (
            <motion.button
              key={g.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onChange(g.id)}
              aria-pressed={on}
              className={cn('min-w-0 overflow-hidden rounded-[16px] text-left', on ? 'text-white shadow-float' : 'bg-card shadow-card', long && !all && !on && i >= COMPACT && 'max-sm:hidden')}
              style={on ? { background: `linear-gradient(135deg, color-mix(in srgb, ${g.color} 75%, #000), color-mix(in srgb, ${g.color} 45%, #3b1d8f))` } : undefined}
            >
              <div className="h-1.5" style={{ background: g.color }} />
              <div className="flex items-center gap-2 px-3 py-2.5">
                <span className="text-[22px] leading-none">{g.emoji}</span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-[13.5px] leading-tight font-bold">{g.en}</span>
                  <span className={cn('block truncate text-[11.5px]', on ? 'opacity-90' : 'text-label-2')}>{sub ? sub(g) : `${g.es} · ${g.items.length}`}</span>
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
      {long && (
        <button type="button" className="bg-fill-2 mt-2 w-full rounded-full py-2 text-[13.5px] font-semibold sm:hidden" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? 'Show fewer' : `All ${groups.length} categories`}
        </button>
      )}
    </>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="bg-card flex h-11 min-w-[220px] flex-1 items-center gap-2 rounded-[12px] px-3 shadow-card">
      <Search size={18} className="text-label-3 shrink-0" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="placeholder:text-label-3 h-full min-w-0 flex-1 bg-transparent text-[16px] text-ellipsis outline-none"
      />
    </label>
  );
}

/** A row of single-choice chips; 'all' clears the filter. */
export function ChipFilter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="no-scrollbar -mx-1 flex max-w-full items-center gap-2 overflow-x-auto px-1 py-1" role="group" aria-label={label}>
      <span className="text-label-2 shrink-0 text-[12px] font-semibold">{label}</span>
      {['all', ...options].map((o) => (
        <Chip key={o} active={value === o} onClick={() => onChange(o)}>
          {o === 'all' ? 'All' : o}
        </Chip>
      ))}
    </div>
  );
}

export function QuizCard({ title, color, onAgain, pdf, children }: { title: string; color: string; onAgain: () => void; pdf?: ReactNode; children: ReactNode }) {
  return (
    <Card className="mt-6 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[18px] font-bold">
          <Sparkles size={18} style={{ color: ink(color) }} /> {title}
        </div>
        <div className="flex gap-2">
          <button type="button" className="bg-fill-2 rounded-full px-3 py-1.5 text-[13px] font-semibold" onClick={onAgain}>
            Other questions
          </button>
          {pdf}
        </div>
      </div>
      {children}
    </Card>
  );
}

/** XP for a finished vocabulary quiz (the same for every tab). */
export function useQuizAward() {
  const award = useProgress((s) => s.award);
  return (title: string, refId: string, right: number, total: number) =>
    award({ kind: 'flashcards', title: `Vocabulario · ${title}`, skill: 'vocabulary', xp: 3 + right, score: Math.round((right / total) * 100), ref: `vocab:${refId}` });
}

export function Quiz({ title, make, color, refId, pdf }: { title: string; make: () => LibQuestion[]; color: string; refId: string; pdf: (q: LibQuestion[]) => Worksheet }) {
  const [round, setRound] = useState(0);
  const questions = useMemo(make, [round, refId]); // eslint-disable-line react-hooks/exhaustive-deps
  const award = useQuizAward();
  if (questions.length < 3) return null;
  return (
    <QuizCard title={title} color={color} onAgain={() => setRound((r) => r + 1)} pdf={<PdfButton build={() => pdf(questions)} />}>
      <QuestionSet key={`${refId}:${round}`} questions={questions} color={color} onChecked={(right, total) => award(title, refId, right, total)} />
    </QuizCard>
  );
}

/** The coloured header of a group: emoji, names, explanation and actions. */
export function GroupHeader({ color, emoji, en, es, children, action }: { color: string; emoji: string; en: string; es: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card className="mb-4 flex flex-wrap items-start gap-4 p-5" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 14%, var(--card)), var(--card) 70%)` }}>
      <span className="text-[44px] leading-none">{emoji}</span>
      <div className="min-w-[200px] flex-1">
        <h2 className="text-[22px] leading-tight font-extrabold" style={{ color: ink(color) }}>
          {en} <span className="text-label-2 text-[15px] font-semibold">· {es}</span>
        </h2>
        {children}
      </div>
      {action}
    </Card>
  );
}
