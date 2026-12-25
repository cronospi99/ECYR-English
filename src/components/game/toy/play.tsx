import type { ReactNode } from 'react';
import { ChevronRight, Volume2 } from 'lucide-react';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { LoadingHouse, LoadingWheel, Seal, Star, INK } from './art';
import { ToyButton } from './controls';
import { ToyBackdrop, type ToyTheme } from './GameShell';

/** Instrucción de la ronda. Dale una `key` por pregunta para que vuelva a entrar. */
export function SayCard({ text, sub, onListen, listenTestId, disabled, skin = 'note', testId, textTestId, className }: {
  text: ReactNode; sub?: ReactNode; onListen?: () => void; listenTestId?: string; disabled?: boolean; skin?: 'note' | 'ticket'; testId?: string; textTestId?: string; className?: string;
}) {
  return (
    <div data-testid={testId} className={cn('ty-say', skin, className)}>
      {onListen && (
        <button type="button" className="ty-btn ty-ear" aria-label={t('Listen', 'Escuchar')} data-testid={listenTestId} disabled={disabled} onClick={onListen}><span className="ty-face"><Volume2 size={28} strokeWidth={2.75} aria-hidden /></span></button>
      )}
      <div className="ty-say-t"><span data-testid={textTestId}>{text}</span>{sub && <small>{sub}</small>}</div>
    </div>
  );
}

/** Progreso: `trail` = arco punteado de la portada con una llave; `bunting` = banderines que se rellenan. */
export function RoundTrack({ index, total, results, skin = 'trail', testId, label }: { index: number; total: number; results: readonly (boolean | undefined)[]; skin?: 'trail' | 'bunting'; testId?: string; label?: string }) {
  const S = 38, W = total * S, at = (i: number) => { const x = S / 2 + i * S, u = (x / W) * 2 - 1; return [x, skin === 'trail' ? 14 + u * u * 12 : 10 + (1 - u * u) * 9] as const; };
  const [x0, y0] = at(0), [x1, y1] = at(total - 1), bend = skin === 'trail' ? 2 * at((total - 1) / 2)[1] - (y0 + y1) / 2 : 2 * at((total - 1) / 2)[1] - (y0 + y1) / 2;
  return (
    <svg className="ty-track" viewBox={`0 -4 ${W} 52`} role="img" aria-label={label ?? `${index + 1} / ${total}`} data-testid={testId} strokeLinejoin="round" strokeLinecap="round">
      <path d={`M${x0} ${y0}Q${W / 2} ${bend} ${x1} ${y1}`} fill="none" stroke={INK} strokeWidth={skin === 'trail' ? 7 : 4} strokeDasharray={skin === 'trail' ? '.1 12' : undefined} />
      {Array.from({ length: total }, (_, i) => {
        const [x, y] = at(i), r = results[i], now = i === index && r === undefined;
        const fill = r === true ? '#1f7a3d' : r === false ? '#8e1b1b' : now ? '#ffc928' : '#fff4dc';
        const mark = r === true ? <path d="M-5.5 .5l4 4 7.5-8.5" /> : r === false ? <path d="M-4.5-4.5l9 9M4.5-4.5l-9 9" /> : null;
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className={now ? 'now' : undefined}>
              {skin === 'trail' ? <circle r={now ? 15 : 12.5} fill={fill} stroke={INK} strokeWidth="3.5" /> : <path d="M-15-1h30L0 30z" fill={fill} stroke={INK} strokeWidth="3.5" />}
              <g transform={skin === 'trail' ? undefined : 'translate(0 9) scale(.85)'} fill="none" stroke="#fff" strokeWidth="4">{mark}</g>
              {now && skin === 'trail' && <g fill="none" stroke={INK} strokeWidth="3"><circle cx="-4.5" r="4" /><path d="M0 0h8.5M5 0v4M8.5 0v3" /></g>}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** Etiqueta con puntos y racha. */
export function ScoreTag({ score, streak, scoreTestId, streakTestId }: { score: number; streak?: number; scoreTestId?: string; streakTestId?: string }) {
  return (
    <div className="ty-score">
      <span data-testid={scoreTestId} aria-label={t(`${score} points`, `${score} puntos`)}><AppIcon name="star" className="text-[#c98a00]" /><b key={score}>{score}</b></span>
      {streak !== undefined && <span data-testid={streakTestId} aria-label={t(`Streak ${streak}`, `Racha ${streak}`)}><AppIcon name="flame" className="text-[#d8432f]" /><b key={streak}>{streak}</b></span>}
    </div>
  );
}

/** Acierto o fallo, con sello, explicación y botón de seguir. */
export function ResultNote({ ok, message, tip, onNext, nextLabel, testId, nextTestId, className }: { className?: string; ok: boolean; message: ReactNode; tip?: ReactNode; onNext?: () => void; nextLabel?: string; testId?: string; nextTestId?: string }) {
  return (
    <div role="status" data-testid={testId} data-ok={ok ? '1' : '0'} className={cn('ty-res', ok ? 'ok' : 'bad', className)}>
      <Seal ok={ok} />
      <div className="ty-res-m"><p>{message}</p>{tip && <p><AppIcon name="bulb" /> {tip}</p>}</div>
      {onNext && <ToyButton tone="ink" testId={nextTestId} onClick={onNext} iconEnd={<ChevronRight size={22} strokeWidth={3} aria-hidden />}>{nextLabel ?? t('Next', 'Siguiente')}</ToyButton>}
    </div>
  );
}

/** Estrellas decorativas del final: 1 desde el 50 %, 2 desde el 70 %, 3 con todo bien. */
export const starsFor = (correct: number, total: number): 0 | 1 | 2 | 3 => { const p = total ? correct / total : 0; return p >= 1 ? 3 : p >= 0.7 ? 2 : p >= 0.5 ? 1 : 0; };

/** Tarjeta del final. `actions`: el botón principal suelto y los secundarios dentro de <div className="row">. */
export function EndCard({ stars, title, lines, art, actions, testId }: { stars: 0 | 1 | 2 | 3; title: ReactNode; lines?: ReactNode[]; art?: ReactNode; actions?: ReactNode; testId?: string }) {
  return (
    <div className="ty-end" data-testid={testId}>
      <div className="ty-stars" role="img" aria-label={t(`${stars} of 3 stars`, `${stars} de 3 estrellas`)}>{[0, 1, 2].map((i) => <Star key={i} i={i} on={i < stars} />)}</div>
      <h2 className="ty-h">{title}</h2>
      {lines?.map((l, i) => <p key={i} className="ty-end-l">{l}</p>)}
      {art}
      {actions && <div className="ty-end-a">{actions}</div>}
    </div>
  );
}

/** Carga ilustrada sobre el decorado del tema. `progress` de 0 a 1 si se conoce. */
export function LoadingScreen({ theme, progress, label, testId }: { theme: ToyTheme; progress?: number; label: string; testId?: string }) {
  const p = progress === undefined ? undefined : Math.min(1, Math.max(0, progress));
  return (
    <div className="ty-load" role="status" data-testid={testId}>
      <ToyBackdrop theme={theme} />
      <div className="ty-load-in">
        {theme === 'home' ? <LoadingHouse progress={p} /> : <LoadingWheel />}
        <p>{label}</p>
        <div className={cn('ty-bar', p === undefined && 'wait')} aria-hidden><i style={p === undefined ? undefined : { transform: `scaleX(${Math.max(0.04, p)})` }} />{p !== undefined && <b>{Math.round(p * 100)}%</b>}</div>
      </div>
    </div>
  );
}
