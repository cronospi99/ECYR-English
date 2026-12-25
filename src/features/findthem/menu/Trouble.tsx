/** Sin gráficos 3D o algo falló: la noria parada, con su letrero, qué pasó y qué hacer. */
import type { ReactNode } from 'react';
import { ToyBackdrop, ToyButton } from '@/components/game/toy';
import { INK } from '@/components/game/toy/art';
import { t } from '@/lib/gameLang';

export function Trouble({ title, text, detail, onRetry, retryTestId, onBack, testId }: { title: string; text?: string; detail?: ReactNode; onRetry?: () => void; retryTestId?: string; onBack: () => void; testId?: string }) {
  return (
    <div className="fh-over solid" data-testid={testId} role="alert">
      <ToyBackdrop theme="fair" />
      <div className="ty-end fh-trouble">
        <svg viewBox="0 -8 240 160" aria-hidden stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M120 64L78 146M120 64l42 82" strokeWidth="12" /><path d="M120 64L78 146M120 64l42 82" stroke="#fff4dc" strokeWidth="4.500" />
          <circle cx="120" cy="64" r="56" fill="none" strokeWidth="11" /><circle cx="120" cy="64" r="56" fill="none" stroke="#c62f3a" strokeWidth="4" />
          {['#c62f3a', '#ffc928', '#1f7a3d', '#2b55b0', '#e0703a', '#8a4bb5'].map((c, i) => { const a = (i / 6) * Math.PI * 2 + 0.3, x = 120 + Math.cos(a) * 56, y = 64 + Math.sin(a) * 56; return <g key={c}><path d={`M120 64L${x.toFixed(1)} ${y.toFixed(1)}`} strokeWidth="4" /><circle cx={x.toFixed(1)} cy={y.toFixed(1)} r="11" fill={c} /></g>; })}
          <g transform="rotate(-6 120 78)"><path d="M104 44v16M136 44v16" /><rect x="66" y="58" width="108" height="42" rx="8" fill="#ffc928" /><path d="M82 79h.100M120 70v11M120 89v.100M158 79h.100" strokeWidth="8" /></g>
          <path d="M50 146h140" strokeWidth="11" />
        </svg>
        <h2 className="ty-h">{title}</h2>
        {text && <p className="ty-end-l">{text}</p>}
        {detail && <p className="fh-detail">{detail}</p>}
        <div className="ty-end-a"><div className="row">
          <ToyButton onClick={onBack}>{t('Back', 'Volver')}</ToyButton>
          {onRetry && <ToyButton tone="sun" onClick={onRetry} testId={retryTestId}>{t('Try again', 'Reintentar')}</ToyButton>}
        </div></div>
      </div>
    </div>
  );
}
