/** Hoja de papel sobre el inicio: cómo se juega y las palabras. Se cierra con la X, con Escape o tocando fuera. */
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { t } from '@/lib/gameLang';

export function Sheet({ title, onClose, testId, children }: { title: string; onClose: () => void; testId?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const shut = useRef(onClose);
  shut.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.querySelector('button')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); shut.current(); }
      if (e.key !== 'Tab') return;
      const all = [...(box.current?.querySelectorAll<HTMLElement>('button, a[href], [tabindex="0"]') ?? [])], first = all[0], end = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end?.focus(); } else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first?.focus(); }
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); back?.focus?.(); };
  }, []);
  return (
    <div className="fs" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} className="fs-in" data-testid={testId}>
        <div className="fs-h"><h2 className="ty-h">{title}</h2><button type="button" className="ty-round" aria-label={t('Close', 'Cerrar')} data-testid="ft-sheet-close" onClick={onClose}><span><X size={24} strokeWidth={3.200} aria-hidden /></span></button></div>
        <div className="fs-b" tabIndex={0}>{children}</div>
      </div>
    </div>
  );
}
