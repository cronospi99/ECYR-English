/* Everybody in their portholes. Sizes itself to the space it gets, so 3 players look big on a
   projector and 40 still fit. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/features/classwars/i18n';
import { Port } from './kit';

export interface Crewmate { peer: string; name: string; av: number }
const WR = 1.4, HR = 1.56; // room one porthole needs, relative to its glass
function fit(w: number, h: number, n: number, max: number) {
  let best = 40;
  for (let c = 1; c <= n; c++) best = Math.max(best, Math.min(w / c / WR, h / Math.ceil(n / c) / HR));
  return Math.min(max, Math.floor(best));
}

export function CrewGrid({ players, done, seats = 0, max = 160, className, me, badge }: { players: Crewmate[]; done?: string[]; seats?: number; max?: number; className?: string; me?: string; badge?: (p: Crewmate) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 600, h: 400 });
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setBox({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(ref.current!);
    return () => ro.disconnect();
  }, []);
  const n = Math.max(players.length, seats), size = fit(box.w, box.h, n, max);
  return (
    <div ref={ref} className={cn('min-h-0 overflow-hidden', className)}>
      <div className="flex h-full flex-wrap content-center items-start justify-center" style={{ gap: `${size * 0.14}px ${size * 0.08}px` }}>
        <AnimatePresence>
          {players.map((p, i) => {
            const ok = done?.includes(p.peer);
            return (
              <motion.div key={p.peer} layout initial={{ y: -260, scaleY: 1.5, scaleX: 0.6, opacity: 0 }} animate={{ y: 0, scaleY: 1, scaleX: 1, opacity: 1 }} exit={{ scale: 0, rotate: 30, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 17, delay: Math.min(i * 0.05, 0.5) }} data-peer={p.peer} data-done={done ? String(!!ok) : undefined}>
                <Port av={p.av} name={p.name} size={size} dim={!!done && !ok} className={p.peer === me ? 'dd-me' : undefined}>
                  {done && (
                    <span className={cn('absolute top-[2%] right-[3%] grid place-items-center rounded-full', ok && 'dd-pop')} style={{ width: size * 0.36, height: size * 0.36, minWidth: 20, minHeight: 20, background: ok ? '#ee6c2b' : '#0b2a3f', boxShadow: '0 0 0 3px #f4e9d3', color: '#fff8e8' }} title={ok ? t('Done', 'Listo') : t('Working', 'Trabajando')}>
                      {ok ? <Check size={size * 0.24} strokeWidth={4} color="#1c0d04" /> : <span className="flex gap-[2px]">{[0, 1, 2].map((k) => <span key={k} className="dd-anim block rounded-full bg-[#f4e9d3]" style={{ width: size * 0.05, height: size * 0.05, animation: `dd-blink 1.2s ${k * 0.2}s infinite` }} />)}</span>}
                    </span>
                  )}
                  {badge?.(p)}
                </Port>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {Array.from({ length: Math.max(0, seats - players.length) }, (_, i) => (
          <div key={`s${i}`} className="dd-port" style={{ width: size * 1.28, opacity: 0.5 }} aria-hidden>
            <span className="rounded-full" style={{ width: size, height: size, marginTop: size * 0.09, boxShadow: 'inset 0 0 0 3px #a8956c, inset 0 8px 18px rgba(11,42,63,.28)', background: 'rgba(11,42,63,.1)' }} />
          </div>
        ))}
      </div>
    </div>
  );
}
