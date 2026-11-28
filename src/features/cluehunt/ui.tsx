import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Bi } from '@/lib/clueHunt/types';
import { useFr } from './themes';
import './cluehunt.css';

/* Fraunces + Barlow only while a hunt screen is open (same idea as useGameFonts). */
const HREF = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,700;0,9..144,800;1,9..144,500;1,9..144,600&family=Barlow:wght@400;500;600;700&display=swap';
let users = 0;
export function useHuntFonts() {
  useEffect(() => {
    users++;
    let link = document.querySelector<HTMLLinkElement>('link[data-hunt-fonts]');
    if (!link) { link = document.createElement('link'); link.rel = 'stylesheet'; link.href = HREF; link.dataset.huntFonts = '1'; document.head.appendChild(link); }
    return () => { users--; setTimeout(() => { if (users <= 0) document.querySelector('link[data-hunt-fonts]')?.remove(); }, 4000); };
  }, []);
}

/** Tells the boot intro (index.html) the page is up. */
export function useAppReady() { useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []); }

/** Re-render when a live host/client (anything with subscribe) changes. */
export function useLive(o: { subscribe: (f: () => void) => () => void } | null | undefined) {
  const v = useRef(0);
  useSyncExternalStore((f) => (o ? o.subscribe(() => { v.current++; f(); }) : () => {}), () => v.current);
}
/** Re-render every `ms` (clocks). */
export function useTick(ms = 500) { const [, s] = useState(0); useEffect(() => { const i = setInterval(() => s((n) => n + 1), ms); return () => clearInterval(i); }, [ms]); }

/** "English · Français": French is secondary and only shown when the pack has lang "fr". `stack` puts it on its own line. */
export function B({ en, fr, stack, className }: { en: ReactNode; fr?: ReactNode; stack?: boolean; className?: string }) {
  const showFr = useFr() && fr !== undefined && fr !== null && fr !== '';
  if (!showFr) return <span className={className}>{en}</span>;
  return <span className={stack ? `ch-stack ${className ?? ''}` : className}>{en}<em className="ch-fr">{stack ? '' : ' · '}{fr}</em></span>;
}
type Forms = readonly [string, string];
/** Singular/plural: English 1 = singular; French 0 and 1 = singular. */
export const pn = (n: number, en: Forms, fr: Forms) => ({ en: en[n === 1 ? 0 : 1], fr: fr[n < 2 ? 0 : 1] });
/** "2 hints · 2 indices" (or only the word with `bare`). */
export function N({ n, en, fr, bare }: { n: number; en: Forms; fr: Forms; bare?: boolean }) {
  const w = pn(n, en, fr);
  return <B en={bare ? w.en : `${n} ${w.en}`} fr={bare ? w.fr : `${n} ${w.fr}`} />;
}
export const BiText = ({ v, stack, className }: { v: Bi; stack?: boolean; className?: string }) => <B en={v.en} fr={v.fr} stack={stack} className={className} />;
export { Backdrop, Meter } from './themes';

export const fmtTime = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const fmtElapsed = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** Fixed-size stage scaled to fit the window (projector: 1920×1080 / 1366×768, never scrolls). */
export function Stage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const s = Math.min(innerWidth / 1920, innerHeight / 1080);
      const el = ref.current; if (!el) return;
      el.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
      el.style.left = '0'; el.style.top = '0';
    };
    fit(); addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  return <div ref={ref} className="ch-stage">{children}</div>;
}

export function Toggle({ on, onChange, en, fr, disabled }: { on: boolean; onChange: (v: boolean) => void; en: string; fr?: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} className="ch-toggle" onClick={() => onChange(!on)} style={disabled ? { opacity: 0.5 } : undefined}>
      <span className="ch-sw" /><B en={en} fr={fr} stack />
    </button>
  );
}
