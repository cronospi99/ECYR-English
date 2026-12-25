/* The shared atomic clock, set to the time of each step. */
import { useState } from 'react';
import { AtomTimer as Clock } from '@/components/doodlelab/ui/AtomTimer';
import { SPEEDS, type Kind } from '../game';
import { sfx } from '../fx/sfx';

/** The full time of the step: the closest speed preset, so the gauge is right after a reload too. */
function totalFor(kind: Kind, left: number) { return Object.values(SPEEDS).map((s) => s[kind]).sort((a, b) => a - b).find((s) => s >= left - 1) ?? left; }

export function AtomTimer({ endsAt, kind, size, className }: { endsAt: number; kind: Kind; size?: number; className?: string }) {
  const [total] = useState(() => totalFor(kind, Math.ceil((endsAt - Date.now()) / 1000)));
  return <Clock endsAt={endsAt} total={total} size={size} className={className} onTick={sfx.tick} />;
}
