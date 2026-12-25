/* The prize wheel that picks who draws. It is drawn by hand on the real clock of the phase, so a phone
   that joins late sees it where everybody else does; it always lands on the student the host chose. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { useCalm } from '@/components/doodlelab/hooks';
import { Mascot } from '@/components/doodlelab/Mascot';
import { STAR } from '@/components/doodlelab/ui/star';
import { Burst } from '../ui/Board';
import { SPIN_MS, type PubPlayer } from '../game';
import { sfx } from '../sfx';

const SPIN = SPIN_MS - 760; // the rest of the phase shows who it is
const TURNS = 3;
const ease = (u: number) => 1 - (1 - u) ** 3.3;

/** Who sits on the wheel (9 to 16 places): small groups repeat, big ones send a sample with the winner in it. */
function seats(cands: PubPlayer[], drawer: string | null) {
  let list = cands;
  if (list.length > 16) {
    const win = list.find((p) => p.peer === drawer), rest = list.filter((p) => p !== win).sort(() => Math.random() - 0.5).slice(0, 15);
    list = win ? [...rest.slice(0, 7), win, ...rest.slice(7)] : rest;
  } else if (list.length && list.length < 9) { const k = Math.ceil(12 / list.length); list = Array.from({ length: k }, () => cands).flat(); }
  const at = list.map((p, i) => (p.peer === drawer ? i : -1)).filter((i) => i >= 0);
  return { list, target: at.length ? at[Math.floor(Math.random() * at.length)]! : 0 };
}
const TONE = ['#f4e9d3', '#11506b', '#ee6c2b', '#0f4158', '#f4e9d3', '#11506b', '#d9a441', '#0f4158'];
const tone = (i: number, n: number) => (n % 2 && i === n - 1 ? '#b63a1e' : TONE[i % 8]!);
const dark = (c: string) => c === '#11506b' || c === '#0f4158' || c === '#b63a1e';

export function Sunburst({ size }: { size: string }) {
  return (
    <span className="yd-sun" style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="-100 -100 200 200" width="100%" height="100%">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 0L-9-98Q0-101 9-98z" fill={i % 2 ? '#d9a441' : '#ee6c2b'} transform={`rotate(${i * 22.5})`} />)}</svg>
    </span>
  );
}

export function Spin({ cands, drawer, round, endsAt }: { cands: PubPlayer[]; drawer: string | null; round: number; endsAt: number }) {
  const calm = useCalm(), key = `${round}:${drawer}`;
  // the wheel keeps the same seats for the whole spin, even if somebody joins meanwhile
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { list, target } = useMemo(() => seats(cands, drawer), [key]);
  const n = list.length, step = 360 / Math.max(1, n), who = list[target];
  const wheel = useRef<HTMLDivElement>(null), flap = useRef<SVGSVGElement>(null);
  const [done, setDone] = useState(calm);
  useEffect(() => {
    if (!n) return;
    const end = -(TURNS * 360 + target * step), put = (a: number) => { if (wheel.current) wheel.current.style.transform = `rotate(${a}deg)`; };
    if (calm) { put(end); setDone(true); return; }
    setDone(false);
    const past = Math.min(SPIN, Math.max(0, Date.now() - (endsAt - SPIN_MS))), t0 = performance.now() - past;
    let raf = 0, pin = 0, heard = 0, over = false;
    const f = (now: number) => {
      const u = Math.min(1, (now - t0) / SPIN), a = end * ease(u), p = (-a + step / 2) / step, k = Math.floor(p);
      put(a);
      // the flapper bends when a pin goes by and springs back
      if (flap.current) flap.current.style.transform = `rotate(${u < 1 ? -26 * Math.max(0, 1 - (p - k) * 2.6) : 0}deg)`;
      if (k !== pin) { pin = k; if (now - heard > 55) { heard = now; sfx.hop(); } }
      if (u < 1) raf = requestAnimationFrame(f);
      else if (!over) { over = true; setDone(true); sfx.land(); }
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, calm]);
  if (!who) return null;
  const pk = n > 13 ? 0.105 : 0.125, sw = Math.sin(Math.PI / n) * 0.74;
  return (
    <div className="yd-scene" style={{ ['--D' as string]: 'min(172cqw,150cqh)', ['--pk' as string]: pk, ['--sw' as string]: `calc(var(--D)*${sw.toFixed(3)})` }} data-testid="yd-spin">
      <div className="yd-dots" aria-hidden />
      <div className={cn('yd-title transition-opacity', done && 'opacity-0')}>{t('Who draws now?', '¿Quién dibuja ahora?')}</div>
      <div ref={wheel} className="yd-wheel" aria-hidden>
        <svg viewBox="-500 -500 1000 1000" className="absolute inset-0 h-full w-full">
          <circle r="496" fill="#0b2a3f" /><circle r="480" fill="#d9a441" /><circle r="462" fill="#0b2a3f" />
          {list.map((p, i) => { const h = Math.PI / n, x = Math.sin(h) * 456, y = -Math.cos(h) * 456; return <path key={i} d={`M0 0L${-x} ${y}A456 456 0 0 1 ${x} ${y}z`} fill={tone(i, n)} stroke="#0b2a3f" strokeWidth="7" strokeLinejoin="round" transform={`rotate(${i * step})`} data-peer={p.peer} />; })}
          {list.map((_, i) => <circle key={i} cy="-479" r="10" fill="#fff3cf" stroke="#0b2a3f" strokeWidth="5" transform={`rotate(${(i + 0.5) * step})`} />)}
          <circle r="150" fill="#d9a441" stroke="#0b2a3f" strokeWidth="9" /><circle r="124" fill="#0f4158" stroke="#0b2a3f" strokeWidth="7" /><polygon points={STAR} transform="scale(2.200)" fill="#f4e9d3" />
        </svg>
        {list.map((p, i) => (
          <div key={i} className="yd-slot" style={{ transform: `rotate(${i * step}deg)`, color: dark(tone(i, n)) ? '#fff8e8' : '#0b2a3f' }}>
            <div><span className="dd-glass"><PetFace av={p.av} size={80} /></span><b>{p.name.split(' ')[0]}</b></div>
          </div>
        ))}
      </div>
      <svg ref={flap} viewBox="0 0 60 100" className="yd-flap" aria-hidden><path d="M30 4a22 22 0 0 1 22 22q0 12-12 30L30 95 20 56Q8 38 8 26A22 22 0 0 1 30 4z" fill="#ee6c2b" stroke="#0b2a3f" strokeWidth="6" strokeLinejoin="round" /><circle cx="30" cy="26" r="8" fill="#fff3cf" stroke="#0b2a3f" strokeWidth="5" /></svg>
      <div className="absolute inset-x-0 -bottom-[5cqh] grid place-items-center [&>svg]:h-[36cqh] [&>svg]:w-auto"><Mascot pose="party" size={200} /></div>
      {done && (
        <div className="yd-win" data-testid="yd-winner">
          <Sunburst size="130cqmax" />
          <div className={cn(!calm && 'dd-pop')}>
            <Burst spread={230} size={34} />
            <span className="dd-glass" style={{ ['--ps' as string]: 'min(46cqh,54cqw)' }}><PetFace av={who.av} size={200} /></span>
            <span className="yd-ribbon text-[min(13cqh,11cqw)]">{who.name}</span>
          </div>
        </div>
      )}
    </div>
  );
}
