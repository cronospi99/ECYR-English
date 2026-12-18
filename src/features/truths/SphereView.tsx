/* The real 3D sphere as a decoration (the start screen, the phone while waiting). Falls back to the
   CSS orb if the device can't draw WebGL. The edges fade into the page with a soft mask. */
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Sphere, lowEnd, type SphereMode } from './sphere';

export function SphereView({ mode = 'show', colors, lite, className }: { mode?: SphereMode; colors?: string[]; lite?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [s, setS] = useState<Sphere | null>(null);
  const [noGl, setNoGl] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sp = new Sphere(box.current, { reduced, low: lowEnd(), lite });
    if (!sp.ok) { setNoGl(true); return; }
    sp.onFail = () => { setNoGl(true); setS(null); };
    setS(sp);
    return () => sp.dispose();
  }, [lite]);
  const key = colors?.join(',') ?? '';
  useEffect(() => {
    if (!s) return;
    if (colors?.length) { s.setExpected(colors.length); s.seed(colors); }
    s.mode(mode);
  }, [s, mode, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const mask = 'radial-gradient(closest-side, #000 72%, transparent 100%)';
  return (
    <div className={cn('pointer-events-none relative', className)} aria-hidden>
      <div ref={box} className="absolute inset-0" style={{ WebkitMaskImage: mask, maskImage: mask }} />
      {noGl && <div className="tt-orb absolute inset-[18%]" />}
    </div>
  );
}
