import { cn } from '@/lib/cn';
import { vocabArt } from '@/content/vocabArt';
import { UiIcon } from '@/components/icons';

const EMOJI_SIZE = { xs: 'text-[28px]', sm: 'text-[34px]', md: 'text-[46px]', lg: 'text-[64px]' } as const;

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
    <span className={cn('leading-none select-none', EMOJI_SIZE[size], className)} aria-hidden>
      {emoji ?? (fallback ? <UiIcon e={fallback} size="0.8em" className="text-label-3" /> : null)}
    </span>
  );
}
