import { motion } from 'motion/react';
import { Clock, Play } from 'lucide-react';
import { LevelChip } from '@/components/ui/Misc';
import { AppIcon } from '@/components/icons';
import type { PracticeItem, PracticeKind, PracticeUnit } from '@/content/practiceIndex';
import { useProgress } from '@/store/progress';
import { textTag, UnitTagLine } from './UnitTag';
import { typeLabel } from './labels';

/** What the student has finished, by text id (readings keep their best score). */
export function useDone(kind: PracticeKind) {
  const readings = useProgress((s) => s.readings);
  const activity = useProgress((s) => s.activity);
  return (id: string): { score?: number } | null => {
    if (kind === 'reading') return readings[`lib-${id}`] ?? null;
    return activity.some((a) => a.ref === `listening:lib-${id}`) ? {} : null;
  };
}

/** A reading or a track in a list. The whole card opens it; the unit label is a link of its own. */
export function PracticeCard({ kind, x, unit, done, i = 0, onOpen }: { kind: PracticeKind; x: PracticeItem; unit?: PracticeUnit; done: { score?: number } | null; i?: number; onOpen: () => void }) {
  const mins = Math.max(1, Math.round(x.words / (kind === 'reading' ? 130 : 140)));
  return (
    <motion.article initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.015, 0.3) }} className="bg-card shadow-card relative flex min-w-0 items-start gap-3 rounded-[18px] p-4" data-id={x.id}>
      <button type="button" onClick={onOpen} aria-label={`Open ${x.title}`} className="focus-visible:ring-ios-blue absolute inset-0 cursor-pointer rounded-[18px] focus-visible:ring-2 focus-visible:outline-none" />
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[26px]" style={{ background: kind === 'listening' ? 'color-mix(in srgb, var(--skill-listening) 16%, transparent)' : 'var(--fill-2)' }} aria-hidden>
        {x.emoji}
        {kind === 'listening' && (
          <span className="bg-card absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full shadow">
            <Play size={10} fill="currentColor" className="text-ink-blue" />
          </span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <LevelChip level={x.level} />
          <span className="text-label-2 text-[12px] font-semibold">{typeLabel(kind, x.type)}</span>
          {done && <span className="text-ink-green text-[12px] font-semibold">✓{done.score != null ? ` ${done.score}%` : ''}</span>}
        </span>
        <h4 className="mt-1 text-[16px] leading-snug font-bold">{x.title}</h4>
        <p className="text-label-2 mt-0.5 text-[12.5px]">
          {x.topic} · <Clock size={12} className="inline align-[-0.1em]" aria-hidden /> {mins} min ·{' '}
          {kind === 'listening' ? (x.voices === 1 ? '1 voice' : `${x.voices} voices`) : `${x.questions} questions`}
        </p>
        <UnitTagLine tag={textTag(x, unit)} className="mt-1.5" />
        {x.adult && (
          <span className="text-ink-orange mt-1 block text-[11.5px] font-semibold">
            <AppIcon name="warning" /> Adult topic
          </span>
        )}
      </div>
    </motion.article>
  );
}
