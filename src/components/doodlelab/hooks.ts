import { useEffect, useState, useSyncExternalStore } from 'react';
import { useReducedMotion } from '@/lib/motion';

export const savedName = () => { try { return localStorage.getItem('dd:name') ?? ''; } catch { return ''; } };
export const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

/** Re-render whenever the host or the client changes. */
export function useSub(x: { subscribe: (f: () => void) => () => void } | null) {
  const [, f] = useState(0);
  useEffect(() => (x ? x.subscribe(() => f((n) => n + 1)) : undefined), [x]);
}

/** Whole seconds left until `endsAt`. */
export function useLeft(endsAt: number) {
  const [now, setNow] = useState(() => Date.now());
  // wakes up right when the number changes, so it falls on the beat of the music (and 1 s later at most)
  useEffect(() => {
    let tm: ReturnType<typeof setTimeout>;
    const f = () => { const n = Date.now(), rest = endsAt - n; setNow(n); if (rest > 0) tm = setTimeout(f, (rest % 1000 || 1000) + 3); };
    f();
    return () => clearTimeout(tm);
  }, [endsAt]);
  return Math.max(0, Math.ceil((endsAt - now) / 1000));
}

export function useMedia(q: string) {
  return useSyncExternalStore(
    (f) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f); },
    () => matchMedia(q).matches,
  );
}
/** Less motion: only the app's own switch ("Reduce motion" in Profile), never the computer's setting. */
export const useCalm = useReducedMotion;
/** Two-column layouts: laptops, projectors and tablets lying down. */
export const useWide = () => useMedia('(min-width: 900px) and (orientation: landscape)');

/** Phones, standing up or lying down. Tablets and computers keep the layouts with everything in sight. */
export const PHONE = '(max-width: 639px), (max-height: 500px) and (pointer: coarse)';
export const usePhone = () => useMedia(PHONE);
export const isPhone = () => matchMedia(PHONE).matches;

/** Window size, for the few things sized in px (QR, portholes). */
export function useViewport() {
  const [v, set] = useState(() => ({ w: innerWidth, h: innerHeight }));
  useEffect(() => { const f = () => set({ w: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  return v;
}
