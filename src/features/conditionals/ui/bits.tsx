/* Small pieces shared by every screen. */
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { setGameLang, t, useGameLang } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { Rig } from './Deco';

/** A riveted brass button. It answers hover and tap through the feedback bus. */
export function Btn({ lit, className = '', onClick, onPointerEnter, silent, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { lit?: boolean; silent?: boolean }) {
  return (
    <button
      type="button"
      className={`cnd-btn${lit ? ' lit' : ''} ${className}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); onPointerEnter?.(e); }}
      onClick={(e) => { if (!silent) feedback.emit('select'); onClick?.(e); }}
      {...rest}
    />
  );
}

export function LangSwitch() {
  const lang = useGameLang();
  return (
    <div role="group" aria-label={t('Interface language', 'Idioma de la interfaz')} className="cnd-lang">
      {(['en', 'es'] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => { feedback.emit('select'); setGameLang(l); }}>{l.toUpperCase()}</button>
      ))}
    </div>
  );
}

const FOCUSABLE = 'button:not(:disabled), input, select, summary, [href], [tabindex]:not([tabindex="-1"])';
/** A panel over the game: keeps the keyboard inside and gives the focus back. */
export function Dialog({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    (box.current?.querySelector<HTMLElement>('[data-autofocus]') ?? box.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus({ preventScroll: true });
    return () => { if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);
  return (
    <div className="cnd-veil">
      <Rig className={`cnd-rig-dialog ${className.replace(/cnd-/, 'rig-')}`} crown={!/notes|settings/.test(className)}>
      <div
        ref={box} role="dialog" aria-modal="true" aria-label={label} className={`cnd-panel cnd-dialog ${className}`}
        onKeyDown={(e) => {
          if (e.key !== 'Tab') return;
          const all = [...box.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
          const first = all[0], last = all[all.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }}
      >
        {children}
      </div>
      </Rig>
    </div>
  );
}
