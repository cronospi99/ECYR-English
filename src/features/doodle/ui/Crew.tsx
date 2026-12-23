/* The crew in the portholes of the ship. Sizes itself to the space it gets, so 3 players look big on a
   projector and 40 still fit. */
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/features/classwars/i18n';
import type { LobbyP } from '../game';
import { Port } from './kit';

const WR = 1.4, HR = 1.56; // room one porthole needs, relative to its glass
function fit(w: number, h: number, n: number, max: number) {
  let best = 40;
  for (let c = 1; c <= n; c++) best = Math.max(best, Math.min(w / c / WR, h / Math.ceil(n / c) / HR));
  return Math.min(max, Math.floor(best));
}

export function CrewGrid({ players, done, seats = 0, max = 160, className, me }: { players: LobbyP[]; done?: string[]; seats?: number; max?: number; className?: string; me?: string }) {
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

/** The ship: a cream hull with rivets, nose to the right and fins to the left. */
export function Hull({ children, className, title, count }: { children: React.ReactNode; className?: string; title: string; count: string }) {
  return (
    <div className={cn('relative flex min-h-0 flex-col', className)}>
      <svg viewBox="0 0 100 400" preserveAspectRatio="none" className="absolute top-[4%] -left-[3.200vw] hidden h-[92%] w-[7vw] min-[900px]:block" aria-hidden><path d="M100 0Q36 40 4 0v140q46 20 96 24zM100 400Q36 360 4 400V260q46-20 96-24z" fill="#ee6c2b" stroke="#0b2a3f" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg>
      <div className="dd-panel relative flex min-h-0 flex-1 flex-col overflow-hidden p-[clamp(12px,1.300vw,26px)] min-[900px]:!rounded-r-[14vh] min-[900px]:pr-[7vw] min-[900px]:pb-[calc(clamp(12px,1.300vw,26px)+34px)]">
        {/* nose cone, belly stripes and rivets */}
        <span aria-hidden className="absolute inset-y-0 right-0 hidden w-[5.200vw] border-l-[5px] border-[#0b2a3f] bg-[#ee6c2b] shadow-[inset_16px_0_0_#d9a441,inset_-26px_0_40px_-10px_rgba(110,34,8,.55)] min-[900px]:block" />
        <span aria-hidden className="absolute bottom-0 left-0 hidden h-[34px] w-[calc(100%-5.200vw)] min-[900px]:block" style={{ background: 'linear-gradient(#11506b 0 14px,transparent 14px 20px,#4fa9c4 20px 25px,transparent 25px)' }} />
        <div className="mb-1 flex items-center gap-3 border-b-[3px] border-dotted border-[#b9a67f] pb-2">
          <span className="dd-h text-[clamp(20px,1.900vw,38px)]">{title}</span>
          <span className="dd-num ml-auto rounded-full bg-[#0b2a3f] px-4 py-0.5 text-[clamp(18px,1.700vw,34px)] text-[#f4e9d3]">{count}</span>
        </div>
        {children}
      </div>
    </div>
  );
}
