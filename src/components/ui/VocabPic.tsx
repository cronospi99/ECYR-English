import { cn } from '@/lib/cn';
import { vocabArt } from '@/content/vocabArt';
import { UiIcon } from '@/components/icons';

const EMOJI_SIZE = { xs: 'text-[28px]', sm: 'text-[34px]', md: 'text-[46px]', lg: 'text-[64px]' } as const;
/** Two emoji side by side ("👵👦" grandson) are drawn smaller so the pair fits the same tile. */
const PAIR_SIZE = { xs: 'text-[19px]', sm: 'text-[23px]', md: 'text-[31px]', lg: 'text-[43px]' } as const;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const glyphs = (s: string) => (segmenter ? [...segmenter.segment(s)].length : Array.from(s).length);

/**
 * The picture of a word: `img` if given, else our registry drawing for `word`, else the emoji.
 * Fills its parent (the parent supplies the tile, background and rounding).
 */
export function VocabPic({
  word,
  scope,
  emoji,
  img,
  size = 'md',
  className,
  eager,
  fallback = '🖼️',
}: {
  word?: string;
  /** pack/topic the word is shown in (jobs, verbs, feelings...) to pick the right drawing of an ambiguous word */
  scope?: string;
  emoji?: string;
  img?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  eager?: boolean;
  /** Placeholder when there is no picture and no emoji; a mapped interface emoji (🖼️, ❓) is drawn as its icon. */
  fallback?: string;
}) {
  const src = img ?? vocabArt(word, scope);
  if (src) {
    return <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={cn('h-full w-full object-contain p-1', className)} />;
  }
  return (
    <span className={cn('leading-none whitespace-nowrap select-none', emoji && glyphs(emoji) > 1 ? PAIR_SIZE[size] : EMOJI_SIZE[size], className)} aria-hidden>
      {emoji ?? (fallback ? <UiIcon e={fallback} size="0.8em" className="text-label-3" /> : null)}
    </span>
  );
}
