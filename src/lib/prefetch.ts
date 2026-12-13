/**
 * Warms the browser cache with the main tab screens once the app is idle, so the first tap on
 * Learn, Practice or Games opens at once. Skipped when the person asked to save data or the
 * connection is very slow; the heavy screens (IELTS, 3D games) are never fetched ahead.
 */
type NetInfo = { saveData?: boolean; effectiveType?: string };

function slowOrSaving(): boolean {
  const c = (navigator as Navigator & { connection?: NetInfo }).connection;
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType ?? ''));
}

let done = false;

export function prefetchMainScreens(): void {
  if (done || typeof window === 'undefined' || slowOrSaving()) return;
  done = true;
  const run = () => {
    const loads = [
      () => import('@/features/home/HomePage'),
      () => import('@/features/learn/LearnPage'),
      () => import('@/features/practice/PracticePage'),
      () => import('@/features/games/GamesPage'),
    ];
    // One after another, so they never compete with what the person is doing now.
    loads.reduce<Promise<unknown>>((p, load) => p.then(() => load().catch(() => undefined)), Promise.resolve());
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
    .requestIdleCallback;
  window.setTimeout(() => (idle ? idle(run, { timeout: 4000 }) : run()), 2500);
}
