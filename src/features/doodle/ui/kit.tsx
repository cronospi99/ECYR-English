/* Shared pieces of the Doodle Lab: buttons, TV set, portholes, step rail, teletype, split-flap code. */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { kindOf, type Kind } from '../game';
import { useCalm } from '../hooks';
import { sfx } from '../fx/sfx';

export function Btn({ tone = 'go', big, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'go' | 'cream' | 'line'; big?: boolean }) {
  return <button type="button" {...rest} className={cn('dd-btn', `dd-btn-${tone}`, big && 'dd-btn-lg', className)}>{children}</button>;
}

export const KIND: Record<Kind, { title: [string, string]; hint: [string, string]; verb: [string, string]; color: string; pose: 'think' | 'draw' | 'idle' }> = {
  write: { title: ['Write a sentence', 'Escribe una frase'], hint: ['In English! Something fun that can be drawn.', '¡En inglés! Algo divertido que se pueda dibujar.'], verb: ['wrote', 'escribió'], color: '#ee6c2b', pose: 'think' },
  draw: { title: ['Draw this sentence', 'Dibuja esta frase'], hint: ['No letters or words in your drawing!', '¡Sin letras ni palabras en el dibujo!'], verb: ['drew', 'dibujó'], color: '#4fa9c4', pose: 'draw' },
  describe: { title: ['What is happening?', '¿Qué está pasando?'], hint: ['Describe the drawing in one English sentence.', 'Describe el dibujo en una frase en inglés.'], verb: ['described', 'describió'], color: '#d9a441', pose: 'idle' },
};

/** Own icons, same stroke: pencil line, brush blob, speech screen. */
export function KindIcon({ kind, size = 22 }: { kind: Kind; size?: number | string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'write' && <><path d="M4 20l1.200-5L16 4.200q2-1.500 3.600.2T19.800 8L9 18.800z" /><path d="M14 6.500l3.500 3.500M13 20h7" /></>}
      {kind === 'draw' && <><path d="M12 3.500c-5.500 0-9 3.600-9 8.300 0 5 3.800 8.700 8.500 8.700 2.300 0 2-2 1.500-3-.6-1.500.3-3 2.200-3H18c2 0 3-1.300 3-3.300 0-4.200-3.800-7.700-9-7.700z" /><path d="M7.500 12h.01M10 7.800h.01M15 7.800h.01" strokeWidth="3" /></>}
      {kind === 'describe' && <><path d="M5 5.500Q12 3.500 19 5.500q2 .6 2 3V13q0 2.400-2 3-2.500.7-5 .8L9.500 21v-4.200Q7 16.600 5 16q-2-.6-2-3V8.500q0-2.400 2-3z" /><path d="M8 9.200h8M8 12.500h5" /></>}
    </svg>
  );
}

/** The route of the round: one station per step. */
export function StepRail({ step, steps, compact }: { step: number; steps: number; compact?: boolean }) {
  return (
    <div className="flex items-center" role="img" aria-label={`${t('Round', 'Ronda')} ${step + 1}/${steps}`}>
      {Array.from({ length: steps }, (_, i) => {
        const on = i === step, past = i < step, k = kindOf(i);
        return (
          <span key={i} className="flex items-center">
            {i > 0 && <span style={{ width: compact ? 7 : 20, height: 3, background: past || on ? '#d9a441' : 'rgba(244,233,211,.3)' }} />}
            <span className={cn('grid place-items-center rounded-full', on && 'dd-pop')} style={{ width: on ? (compact ? 28 : 44) : compact ? 12 : 26, height: on ? (compact ? 28 : 44) : compact ? 12 : 26, background: on ? KIND[k].color : past ? '#d9a441' : 'transparent', color: '#0b2a3f', boxShadow: on || past ? undefined : 'inset 0 0 0 2px rgba(244,233,211,.45)' }}>
              {on ? <KindIcon kind={k} size={compact ? 17 : 26} /> : !compact && <span style={{ color: past ? '#0b2a3f' : 'rgba(244,233,211,.7)' }}><KindIcon kind={k} size={14} /></span>}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function Port({ av, name, size, children, dim, className }: { av: number; name?: string; size: number; children?: ReactNode; dim?: boolean; className?: string }) {
  return (
    <div className={cn('dd-port', className)} style={{ ['--ps' as string]: `${size}px`, width: size * 1.28 } as CSSProperties}>
      <div className="dd-glass" style={{ marginTop: size * 0.09, filter: dim ? 'saturate(.75) brightness(.93)' : undefined, transition: 'filter .3s' }}><PetFace av={av} size={size * 0.82} /></div>
      {name != null && <div className="dd-tag">{name}</div>}
      {children}
    </div>
  );
}

export function FlapCode({ code, size }: { code: string; size: number | string }) {
  return <span className="dd-flap" role="text" aria-label={code} style={{ ['--fs' as string]: typeof size === 'number' ? `${size}px` : size } as CSSProperties}>{[...code].map((c, i) => <i key={i} aria-hidden style={{ ['--i' as string]: i } as CSSProperties}>{c}</i>)}</span>;
}

export function TvSet({ children, side, className, style, plate }: { children: ReactNode; side?: boolean; className?: string; style?: CSSProperties; plate?: ReactNode }) {
  return (
    <div className={cn('dd-panel dd-tv', className)} style={style}>
      <div className="dd-tv-screen">{children}</div>
      {side && <div className="dd-tv-side" aria-hidden><span className="dd-knob" style={{ transform: 'rotate(38deg)' }} /><span className="dd-grille" /><span className="dd-knob" style={{ transform: 'rotate(-52deg)' }} /></div>}
      {plate}
    </div>
  );
}

/** Text printed character by character (the full sentence is there for screen readers and layout). */
export function Teletype({ text, play, className, style }: { text: string; play: boolean; className?: string; style?: CSSProperties }) {
  const calm = useCalm();
  const [n, setN] = useState(play && !calm ? 0 : text.length);
  const seen = useRef(0);
  useEffect(() => {
    if (!play || calm) { setN(text.length); return; }
    const ms = Math.min(1150, 220 + text.length * 26), t0 = performance.now(); let raf = 0;
    const f = (now: number) => {
      const k = Math.min(text.length, Math.floor(((now - t0) / ms) * text.length));
      if (k !== seen.current) { if (k % 2) sfx.key(); seen.current = k; setN(k); }
      if (k < text.length) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [text, play, calm]);
  return (
    <span className={className} style={style} aria-label={text} role="text">
      <span aria-hidden>{text.slice(0, n)}{n < text.length && <span style={{ background: 'linear-gradient(#ee6c2b, #ee6c2b) 0 56% / 100% 58% no-repeat', color: 'transparent' }}>_</span>}<span style={{ opacity: 0 }}>{text.slice(n + 1)}</span></span>
    </span>
  );
}
