import { useEffect } from 'react';
import { useProgress } from '@/store/progress';

/** In-app games that don't report results: count a play (XP, "game of the week", teacher game tasks)
   after a minute of real use, the same rule PlayerPage applies to iframe games. */
export function useCountPlay(slug: string, title: string) {
  useEffect(() => {
    const t = setTimeout(() => useProgress.getState().playGame(slug, title), 60_000);
    return () => clearTimeout(t);
  }, [slug, title]);
}
