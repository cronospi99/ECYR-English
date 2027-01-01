/* Student roulette in the rubber-hose style: an ink-outlined wheel with one slice per student, a glove pointer,
   ticks while it spins (one per slice that passes the pointer) and a big name when it stops. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { INK, GLOVE } from '@/features/events/art/hose';
import { sfx, sfxTick, sfxEnabled } from '@/features/events/audio';
import { soundtrackSpin } from '@/features/events/soundtracks';
import { pinCurve } from '@/lib/soundtrack/spin';
import { Confetti, usePrefersReduced } from '@/features/events/ui';
import { t } from '@/lib/gameLang';
import { Pointer, WHEEL_COLS } from './art';
import { AppIcon } from '@/components/icons';

const easeOut = (x: number) => 1 - (1 - x) ** 4;

/** Wheel drawing only (no state). `angle` in degrees, clockwise. */
export function WheelSvg({ names, angle = 0, className }: { names: readonly string[]; angle?: number; className?: string }) {
  const n = Math.max(names.length, 1);
  const seg = 360 / n;
  const R = 200;
  const font = n <= 8 ? 26 : n <= 14 ? 21 : n <= 22 ? 16 : n <= 32 ? 12 : 10;
  const max = n <= 8 ? 14 : n <= 22 ? 12 : 10;
  const pt = (deg: number, r = R) => [250 + r * Math.sin((deg * Math.PI) / 180), 250 - r * Math.cos((deg * Math.PI) / 180)] as const;
  return (
    <svg viewBox="0 0 500 500" className={className} aria-hidden>
      <circle cx="250" cy="250" r="236" fill={INK} />
      <circle cx="250" cy="250" r="222" fill={GLOVE} stroke={INK} strokeWidth="6" />
      <g transform={`rotate(${angle} 250 250)`}>
        {(names.length ? names : ['?']).map((nm, i) => {
          const a0 = i * seg, a1 = (i + 1) * seg;
          const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
          const d = n === 1 ? `M250,50 A200,200 0 1,1 249.9,50 Z` : `M250,250 L${x0},${y0} A${R},${R} 0 ${seg > 180 ? 1 : 0},1 ${x1},${y1} Z`;
          const mid = a0 + seg / 2;
          const label = nm.length > max ? `${nm.slice(0, max - 1)}…` : nm;
          const col = n > 1 && i === n - 1 && n % WHEEL_COLS.length === 1 ? WHEEL_COLS[3]! : WHEEL_COLS[i % WHEEL_COLS.length]!;
          const dark = col === WHEEL_COLS[0] || col === WHEEL_COLS[2] || col === WHEEL_COLS[5];
          return (
            <g key={i}>
              <path d={d} fill={col} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
              <text x="250" y={250 - R + 18} transform={`rotate(${mid} 250 250) rotate(90 250 ${250 - R + 18})`} fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize={font}
                fill={dark ? GLOVE : INK} stroke={dark ? INK : 'none'} strokeWidth={dark ? 0.8 : 0} dominantBaseline="middle" textAnchor="start">{label}</text>
            </g>
          );
        })}
        {names.length > 1 && Array.from({ length: n }, (_, i) => { const [x, y] = pt(i * seg, 212); return <circle key={i} cx={x} cy={y} r="6" fill={INK} />; })}
      </g>
    </svg>
  );
}

/**
 * Full-screen roulette. `pool` = names that can come out now (the page removes the ones already picked when
 * "no repeats" is on); `all` = every name, drawn on the wheel so the class sees everybody.
 */
export function WheelOverlay({ all, pool, onPick, onClose }: { all: readonly string[]; pool: readonly string[]; onPick: (name: string) => void; onClose: () => void }) {
  const reduced = usePrefersReduced();
  const names = useMemo(() => [...all], [all]);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const raf = useRef(0);
  const angleRef = useRef(0);
  const btn = useRef<HTMLButtonElement>(null);
  const go = useRef<HTMLButtonElement>(null);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => { btn.current?.focus(); }, []);
  useEffect(() => { if (winner) go.current?.focus(); }, [winner]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !spinning) onClose(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [spinning, onClose]);

  const spin = () => {
    if (spinning || !names.length) return;
    const choices = pool.length ? pool : names;
    const pick = choices[Math.floor(Math.random() * choices.length)]!;
    const idx = names.indexOf(pick);
    const seg = 360 / names.length;
    // pointer is at the top (0°): the slice centre must end at 0°, i.e. angle ≡ -(idx + .5)·seg, with a little jitter inside the slice
    const jitter = (Math.random() - 0.5) * seg * 0.6;
    const target = -(idx + 0.5) * seg + jitter;
    const from = angleRef.current;
    const base = from - (((from % 360) + 360) % 360);
    const turns = reduced ? 1 : 5 + Math.floor(Math.random() * 2);
    const to = base + turns * 360 + (((target % 360) + 360) % 360);
    // the wheel follows the music: its last ten slices pass on the beat and it stops on the hit
    const m = reduced ? null : soundtrackSpin();
    const dur = reduced ? 700 : m ? m.ms : 4600 + Math.random() * 600;
    const t0 = m ? m.t0 : performance.now(), path = m && pinCurve(from / seg, to / seg, m.ms, m.beat);
    let lastSlice = Math.floor(from / seg);
    setWinner(null);
    setSpinning(true);
    if (!m && sfxEnabled()) sfx('whoosh');
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - t0) / dur));
      const a = path ? path(now - t0) * seg : from + (to - from) * easeOut(x);
      angleRef.current = a;
      setAngle(a);
      const sl = Math.floor(a / seg);
      if (sl !== lastSlice) { lastSlice = sl; if (!m) sfxTick(Math.max(0, 14 - x * 14)); }
      if (x < 1) { raf.current = requestAnimationFrame(step); return; }
      setSpinning(false);
      setWinner(pick);
      if (!m && sfxEnabled()) sfx('bingo');
    };
    raf.current = requestAnimationFrame(step);
  };

  return (
    <div className="bx-ov" role="dialog" aria-modal="true" aria-label={t('Student roulette', 'Ruleta de estudiantes')} data-testid="bh-wheel">
      <div className="dim" onClick={() => !spinning && onClose()} />
      <div className="rays" aria-hidden />
      <div className="in bx-wheel">
        <div className="bx-wbox">
          <Pointer className="ptr" />
          <WheelSvg names={names} angle={angle} className="wh" />
          <button ref={btn} type="button" className="hub" onClick={spin} disabled={spinning} data-testid="bh-spin-hub">{spinning ? '…' : 'SPIN'}</button>
        </div>
        <div className="bx-wside" aria-live="assertive">
          {!winner && <div className="t">{spinning ? t('Who will it be?', '¿A quién le tocará?') : t('Who goes next?', '¿Quién sigue?')}</div>}
          {!winner && !spinning && <p className="q">{t('Press SPIN or the button below.', 'Toca SPIN o el botón de abajo.')}</p>}
          {winner && (
            <>
              <div className="win" data-testid="bh-winner">{winner}</div>
              <p className="q">{t('Which country is next?', '¿Qué país sigue?')} <AppIcon name="globe" variant="toon" style={{ color: 'var(--blue)' }} /></p>
            </>
          )}
          <div className="bx-endacts" style={{ justifyContent: 'flex-start' }}>
            {winner
              ? <>
                  <button ref={go} type="button" className="ev-btn red bx-go" onClick={() => onPick(winner)} data-testid="bh-wheel-go">{t("Let's go!", '¡Vamos!')}</button>
                  <button type="button" className="ev-btn ghost" onClick={spin}>{t('Spin again', 'Girar otra vez')}</button>
                </>
              : <>
                  <button type="button" className="ev-btn red bx-go" onClick={spin} disabled={spinning} data-testid="bh-spin">{t('Spin', 'Girar')}</button>
                  <button type="button" className="ev-btn ghost" onClick={onClose} disabled={spinning}>{t('Skip', 'Saltar')}</button>
                </>}
          </div>
        </div>
      </div>
      {winner && <Confetti count={70} seconds={2.6} burst colors={[...WHEEL_COLS]} />}
    </div>
  );
}
