/* What happens around the TV: scores, guesses, the lamps that light up with every right answer and the
   "guessed it!" sign. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Pencil, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { STAR } from '@/components/doodlelab/ui/star';
import type { FeedE, PubPlayer } from '../game';

/** Round button to remove somebody: shows on hover or keyboard focus, with room for a finger. */
export function KickBtn({ name, onKick, className }: { name: string; onKick: () => void; className?: string }) {
  return (
    <button type="button" onClick={() => { if (confirm(t(`Remove ${name} from the room?`, `¿Sacar a ${name} de la sala?`))) onKick(); }} aria-label={t('Remove', 'Sacar')}
      className={cn('grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100', className)}>
      <span className="grid h-8 w-8 place-items-center rounded-full bg-[#0b2a3f] text-[#f4e9d3] shadow-[inset_0_0_0_2px_#d9a441]"><X size={17} strokeWidth={3} /></span>
    </button>
  );
}

export function Scoreboard({ players, drawer, onKick }: { players: PubPlayer[]; drawer: string | null; onKick?: (p: string) => void }) {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return (
    <div className="yd-scroll flex flex-1 flex-col gap-1.5">
      <AnimatePresence initial={false}>
        {sorted.map((p, i) => (
          <motion.div key={p.peer} layout="position" initial={{ opacity: 0, x: -20 }} animate={{ opacity: p.online ? 1 : 0.5, x: 0 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className={cn('yd-row group', p.peer === drawer ? 'air' : p.guessed && 'ok')}>
            <span className="dd-num w-[1.5em] shrink-0 text-right text-[clamp(15px,1vw,20px)] opacity-80">{i + 1}</span>
            <span className="w-[clamp(34px,2.300vw,46px)] shrink-0 [&>svg]:h-auto [&>svg]:w-full"><PetFace av={p.av} size={46} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[clamp(17px,1.150vw,23px)] leading-tight font-bold">{p.name}</span>
              <span className="dd-num block text-[clamp(15px,1vw,20px)] leading-tight">{p.score} pts{p.gain ? <span className={cn('dd-pop ml-1.5 inline-block', p.guessed ? 'text-[#9a3108]' : 'text-[#ffc18f]')}>+{p.gain}</span> : null}</span>
            </span>
            {p.peer === drawer && <Pencil size={21} className="shrink-0 text-[#ffc18f]" />}
            {p.guessed && <span className="dd-pop grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#ee6c2b]"><Check size={20} strokeWidth={4} color="#1c0d04" /></span>}
            {onKick && <KickBtn name={p.name} onKick={() => onKick(p.peer)} className="absolute right-1" />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function FeedList({ feed, max = 40, small }: { feed: FeedE[]; max?: number; small?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' }); }, [feed.length, feed[feed.length - 1]]);
  return (
    <div ref={ref} className="yd-scroll flex h-full flex-col gap-1.5" style={small ? { ['--fz' as string]: '16px' } : undefined}>
      {feed.slice(-max).map((e, i) => (
        <div key={i} className={cn('yd-line', e.ok ? 'ok' : e.sys && 'sys')}>
          {e.av !== undefined && <span className="shrink-0"><PetFace av={e.av} size={small ? 27 : 34} /></span>}
          {e.ok ? <span className="min-w-0 [overflow-wrap:anywhere]">{e.n} {t('guessed it!', '¡la adivinó!')}</span> : e.sys ? <span className="min-w-0 [overflow-wrap:anywhere]">{e.sys}</span> : <span className="min-w-0 [overflow-wrap:anywhere]"><b className="font-extrabold">{e.n}:</b> {e.g}</span>}
          {e.ok && <Check size={18} strokeWidth={4} className="ml-auto shrink-0 text-[#a8431c]" />}
        </div>
      ))}
    </div>
  );
}

/** One lamp per guesser; they light up in the order people get it. */
export function Lamps({ on, of }: { on: number; of: number }) {
  if (of > 30) return <div className="yd-lamps dd-num text-[20px]">{on}/{of} {t('guessed it', 'la adivinaron')}</div>;
  return <div className="yd-lamps" role="img" aria-label={`${on}/${of} ${t('guessed it', 'la adivinaron')}`}>{Array.from({ length: of }, (_, i) => <span key={i} className={i < on ? 'on' : undefined} />)}</div>;
}

const BITS = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 6.283 + 0.2, d = i % 2 ? 1 : 0.72; return { x: Math.cos(a) * d, y: Math.sin(a) * d, r: (i % 2 ? 1 : -1) * (120 + i * 18), c: ['#ee6c2b', '#f4e9d3', '#d9a441', '#8fcbd8'][i % 4]!, k: i % 3 }; });
/** A few atomic bits thrown from a point: transforms only, no canvas. */
export function Burst({ spread = 150, size = 22 }: { spread?: number; size?: number }) {
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden>
      {BITS.map((b, i) => (
        <svg key={i} viewBox="-10 -10 20 20" width={size} height={size} className="yd-bit" style={{ ['--x']: `${b.x * spread * 1.5}px`, ['--y']: `${b.y * spread * 0.7}px`, ['--r']: `${b.r}deg` } as CSSProperties}>
          {b.k === 0 ? <polygon points={STAR} transform="scale(.2)" fill={b.c} /> : b.k === 1 ? <circle r="5.500" fill="none" stroke={b.c} strokeWidth="3" /> : <path d="M-8 4Q0-10 8 4Q0-2-8 4z" fill={b.c} />}
        </svg>
      ))}
    </span>
  );
}

/** "Ana guessed it!": a sign that pops over the lower edge of the TV for two seconds. */
export function Hits({ feed }: { feed: FeedE[] }) {
  const last = feed[feed.length - 1], seen = useRef(last), id = useRef(0);
  const [list, setList] = useState<{ id: number; e: FeedE }[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (last === seen.current) return;
    const i = seen.current ? feed.lastIndexOf(seen.current) : -1, fresh = seen.current && i < 0 ? [] : feed.slice(i + 1);
    seen.current = last;
    const ok = fresh.filter((e) => e.ok).map((e) => ({ id: ++id.current, e }));
    if (!ok.length) return;
    setList(ok.slice(-1)); // one sign at a time: the lamps and the list tell the rest
    const ids = ok.map((x) => x.id);
    timers.current.push(setTimeout(() => setList((l) => l.filter((x) => !ids.includes(x.id))), 2000));
  }, [last, feed]);
  if (!list.length) return null;
  return (
    <div className="yd-hits" role="status">
      {list.map(({ id: k, e }) => (
        <div key={k} className="yd-hit relative" data-testid="yd-hit">
          <Burst />
          <span className="grid h-[1.55em] w-[1.55em] shrink-0 place-items-center rounded-full bg-[#f4e9d3] [&>svg]:h-[88%] [&>svg]:w-[88%]"><PetFace av={e.av ?? 0} size={40} /></span>
          <span className="truncate">{e.n} {t('guessed it!', '¡la adivinó!')}</span>
        </div>
      ))}
    </div>
  );
}
