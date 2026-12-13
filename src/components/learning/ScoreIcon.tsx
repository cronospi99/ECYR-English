import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/cn';

/**
 * The little end-of-round reward next to a score: a trophy for a perfect round,
 * a thumbs-up for a good one and a bolt ("keep going") for the rest.
 * Replaces the old 🏆 / 👏 / 💪 text emojis.
 */
export type ScoreTier = 'top' | 'good' | 'try';

const LOOK: Record<ScoreTier, { name: 'trophy' | 'clap' | 'muscle'; cls: string; title: string }> = {
  top: { name: 'trophy', cls: 'text-ink-yellow', title: 'Perfect' },
  good: { name: 'clap', cls: 'text-ink-green', title: 'Well done' },
  try: { name: 'muscle', cls: 'text-ink-orange', title: 'Keep going' },
};

export function ScoreIcon({ tier, size, className }: { tier: ScoreTier | null | false | undefined; size?: number | string; className?: string }) {
  if (!tier) return null;
  const l = LOOK[tier];
  return <AppIcon name={l.name} size={size} className={cn(l.cls, className)} title={l.title} />;
}
