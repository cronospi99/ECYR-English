/* Shared pieces of the Doodle Lab: buttons, TV set, portholes, language switch, teletype, split-flap code. */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { setLang, useLang } from '@/features/classwars/i18n';
import { useCalm } from '../hooks';

export function Btn({ tone = 'go', big, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'go' | 'cream' | 'line'; big?: boolean }) {
  return <button type="button" {...rest} className={cn('dd-btn', `dd-btn-${tone}`, big && 'dd-btn-lg', className)}>{children}</button>;
}

export function LangSeg() {
  const lang = useLang();
  return (
    <div className="dd-seg">
      {(['en', 'es'] as const).map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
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
export function Teletype({ text, play, className, style, onKey }: { text: string; play: boolean; className?: string; style?: CSSProperties; onKey?: () => void }) {
  const calm = useCalm();
  const [n, setN] = useState(play && !calm ? 0 : text.length);
  const seen = useRef(0), key = useRef(onKey); key.current = onKey;
  useEffect(() => {
    if (!play || calm) { setN(text.length); return; }
    const ms = Math.min(1150, 220 + text.length * 26), t0 = performance.now(); let raf = 0;
    const f = (now: number) => {
      const k = Math.min(text.length, Math.floor(((now - t0) / ms) * text.length));
      if (k !== seen.current) { if (k % 2) key.current?.(); seen.current = k; setN(k); }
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
