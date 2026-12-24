/* The clock: an atom inside a brass gauge. The ring empties, the needle sweeps, and the electrons run
   faster as time runs out. Electrons move by writing three SVG positions at ~24 fps (no React work). */
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { SPEEDS, type Kind } from '../game';
import { useCalm, useLeft } from '../hooks';
import { sfx } from '../fx/sfx';

const R = 46, LEN = 2 * Math.PI * R, ORB = [18, 78, 138].map((d) => (d * Math.PI) / 180);

/** The full time of the step: the closest speed preset, so the gauge is right after a reload too. */
function totalFor(kind: Kind, left: number) { return Object.values(SPEEDS).map((s) => s[kind]).sort((a, b) => a - b).find((s) => s >= left - 1) ?? left; }

export function AtomTimer({ endsAt, kind, size = 76, className }: { endsAt: number; kind: Kind; size?: number; className?: string }) {
  const left = useLeft(endsAt);
  const calm = useCalm();
  const [total] = useState(() => totalFor(kind, Math.ceil((endsAt - Date.now()) / 1000)));
  const el = useRef<(SVGCircleElement | null)[]>([]);
  const hot = left <= 10;
  useEffect(() => { if (left <= 10 && left > 0) sfx.tick(); }, [left]);
  useEffect(() => {
    let raf = 0, last = 0, ph = 0;
    const put = () => ORB.forEach((o, i) => {
      const a = ph * (1 + i * 0.13) + i * 2.1, x = Math.cos(a) * 34, y = Math.sin(a) * 12;
      el.current[i]?.setAttribute('transform', `translate(${(x * Math.cos(o) - y * Math.sin(o)).toFixed(1)} ${(x * Math.sin(o) + y * Math.cos(o)).toFixed(1)})`);
    });
    put();
    if (calm) return;
    const f = (now: number) => {
      raf = requestAnimationFrame(f);
      if (now - last < 40) return;
      const s = Math.max(0, (endsAt - Date.now()) / 1000), dt = Math.min(0.1, (now - last) / 1000); last = now;
      ph += dt * (s > 20 ? 1.1 : s > 0 ? 1.1 + (20 - s) * 0.55 : 0);
      put();
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [endsAt, calm]);
  const k = Math.min(1, left / Math.max(1, total));
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size, animation: hot && left > 0 && !calm ? 'dd-urgent .5s ease-in-out infinite' : undefined }} role="timer" aria-label={`${left} s`}>
      <svg viewBox="-60 -60 120 120" width={size} height={size} className="block">
        <circle r="58" fill="#0b2a3f" /><circle r="55.500" fill="none" stroke="#d9a441" strokeWidth="4" /><circle r="52" fill="#fbf3e1" />
        {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M0-51V${i % 6 ? -48 : -45}`} stroke="#0b2a3f" strokeWidth={i % 6 ? 1.4 : 3} transform={`rotate(${i * 15})`} />)}
        <circle r={R - 3} fill="none" stroke="#dccdb0" strokeWidth="6" />
        <circle r={R - 3} fill="none" stroke={hot ? '#c23b1c' : '#ee6c2b'} strokeWidth="6" strokeDasharray={LEN} strokeDashoffset={LEN - (k * LEN * (R - 3)) / R} transform="rotate(-90)" style={{ transition: 'stroke-dashoffset .3s linear' }} />
        {ORB.map((o, i) => <ellipse key={i} rx="34" ry="12" fill="none" stroke="#2f86a6" strokeWidth="1.800" opacity=".75" transform={`rotate(${(o * 180) / Math.PI})`} />)}
        {ORB.map((_, i) => <circle key={i} ref={(n) => { el.current[i] = n; }} r="4" fill={hot ? '#c23b1c' : '#11506b'} stroke="#fbf3e1" strokeWidth="1.500" />)}
        <circle r={left > 99 ? 24 : 20.5} fill={hot ? '#c23b1c' : '#0b2a3f'} stroke="#fbf3e1" strokeWidth="2.500" />
        <text y={left > 99 ? 7 : 8.5} textAnchor="middle" fontSize={left > 99 ? 20 : 25} fontWeight="800" fill="#fff8e8" fontFamily="'DD Jost',sans-serif" style={{ fontVariantNumeric: 'tabular-nums' }}>{left}</text>
      </svg>
    </div>
  );
}
