import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Star } from 'lucide-react';
import { useProgress } from '@/store/progress';
import { cn } from '@/lib/cn';

interface Reward {
  id: string;
  xp: number;
  title: string;
}

/**
 * A short "+XP" pill when an activity is completed, like the reward feedback of the
 * best learning apps. It only reacts to activities recorded on this device just now,
 * so a sync from another device never shows it. Announced politely to screen readers.
 */
/* `bare`: full-screen games have no sidebar to leave room for */
export function RewardToast({ bare = false }: { bare?: boolean } = {}) {
  const [reward, setReward] = useState<Reward | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const unsub = useProgress.subscribe((s, prev) => {
      const a = s.activity[0];
      if (!a || a.id === prev.activity[0]?.id || a.xp <= 0) return;
      if (Date.now() - new Date(a.at).getTime() > 3000) return;
      setReward({ id: a.id, xp: a.xp, title: a.title });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setReward(null), 2600);
    });
    return () => {
      unsub();
      window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <div aria-live="polite" className={cn('pointer-events-none fixed inset-x-0 top-[max(12px,env(safe-area-inset-top))] z-[60] flex justify-center', !bare && 'lg:pl-[264px]')}>
      <AnimatePresence>
        {reward && (
          <motion.div
            key={reward.id}
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 520, damping: 32 }}
            className="bg-elevated flex max-w-[calc(100vw-32px)] items-center gap-2.5 rounded-full py-2 pr-4 pl-2 shadow-[0_8px_28px_rgb(0_0_0/0.16),0_0_0_0.5px_var(--separator)]"
          >
            <motion.span
              initial={{ rotate: -40, scale: 0.4 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.05 }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--yellow)] text-white"
            >
              <Star size={18} strokeWidth={2.4} fill="currentColor" aria-hidden />
            </motion.span>
            <span className="text-headline tabular-nums">+{reward.xp} XP</span>
            <span className="text-subhead text-label-2 truncate">{reward.title}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
