/* The tutorials of the games that live in an iframe: which one belongs to each game. A game asks for its
   tutorial with the message { source: 'ecyr-game', v: 1, type: 'tutorial', slug, ...its settings }. */
import { lazy, Suspense, useMemo } from 'react';
import { readSet } from './tgtbtScript';

const Tgtbt = lazy(() => import('./Tgtbt').then((m) => ({ default: m.TgtbtTutorial })));

export function GameTutorial({ slug, data, onClose }: { slug: string; data: Record<string, unknown>; onClose: () => void }) {
  const set = useMemo(() => readSet(data), [data]);
  if (slug !== 'too-good-to-be-true') return null;
  return <Suspense fallback={null}><Tgtbt set={set} onClose={onClose} /></Suspense>;
}
