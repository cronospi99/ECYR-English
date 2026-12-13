import { Bookmark, BookmarkCheck } from 'lucide-react';
import { motion } from 'motion/react';
import type { CefrLevel } from '@/content/types';
import { normTerm, useWords } from '@/store/words';
import { cn } from '@/lib/cn';

/**
 * Bookmark toggle that adds a word to "My words" (spaced repetition deck) or
 * removes it. The state is shown with icon + label for screen readers, not only colour.
 */
export function SaveWordButton({
  term,
  def,
  example,
  level,
  from,
  size = 18,
  className,
  withLabel = false,
}: {
  term: string;
  def?: string;
  example?: string;
  level?: CefrLevel;
  from?: string;
  size?: number;
  className?: string;
  withLabel?: boolean;
}) {
  const id = normTerm(term);
  const saved = useWords((s) => !!s.cards[id]);
  const add = useWords((s) => s.add);
  const remove = useWords((s) => s.remove);
  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove “${term}” from My words` : `Save “${term}” to My words`}
      title={saved ? 'Saved in My words' : 'Save to My words'}
      onClick={(e) => {
        e.stopPropagation();
        if (saved) remove(id);
        else add({ term, def, example, level, from, source: 'saved' });
      }}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1 rounded-full p-1.5 transition-colors',
        saved ? 'text-ink-orange bg-[color-mix(in_srgb,var(--orange)_14%,transparent)]' : 'text-label-2 hover:bg-fill',
        withLabel && 'px-3 text-[13px] font-semibold',
        className,
      )}
    >
      <motion.span key={String(saved)} initial={{ scale: saved ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="inline-flex">
        <Icon size={size} fill={saved ? 'currentColor' : 'none'} fillOpacity={saved ? 0.25 : 0} />
      </motion.span>
      {withLabel && <span>{saved ? 'Saved' : 'Save'}</span>}
    </button>
  );
}
