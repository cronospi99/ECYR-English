import type { ReactNode } from 'react';
import { CompoundAdjectiveBoard } from './CompoundAdjectiveBoard';

/**
 * Big visual "boards" drawn in code for single grammar points, shown in the Understand step right under the
 * explanation. Keyed like the diagrams ("B2-3-3" = level-unit-point). Points without one show nothing extra.
 */
const BOARDS: Record<string, (color: string) => ReactNode> = {
  'B2-3-3': (color) => <CompoundAdjectiveBoard color={color} />,
};

export function PointBoard({ pointKey, color }: { pointKey?: string; color: string }) {
  const render = pointKey ? BOARDS[pointKey] : undefined;
  return render ? <>{render(color)}</> : null;
}
