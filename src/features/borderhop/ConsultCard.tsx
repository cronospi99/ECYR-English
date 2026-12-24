/* A country that is already on the map, opened again to read it: no challenge, no points, the turn does not move.
   ← → (or the buttons) walk through the countries the class has found; Escape closes. */
import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sfx, sfxEnabled } from '@/features/events/audio';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { stopSpeaking } from '@/lib/speech';
import type { Mark } from './game';
import { BY_CODE, type World } from './graph';
import { CardHead, DataGrid, Famous, FoodWeather, FunFact, Neighbours, Sentence, useCountryInfo } from './Info';

const STATUS: Record<Mark, [string, string]> = {
  start: ['Start', 'Salida'], end: ['Destination', 'Llegada'], green: ['Best route', 'Ruta óptima'], yellow: ['Longer route', 'Ruta más larga'], gray: ['Not connected', 'Sin conectar'],
};

export function ConsultCard({ world, code, mark, order, known, onGo, onClose }: {
  world: World; code: string; mark: Mark; order: readonly string[]; known: ReadonlySet<string> | 'all'; onGo: (code: string) => void; onClose: () => void;
}) {
  const info = useCountryInfo(code);
  const c = BY_CODE.get(code);
  const name = c?.name ?? code;
  const at = order.indexOf(code);
  const close = useRef<HTMLButtonElement>(null);
  const born = useRef(performance.now());
  const step = (d: number) => {
    const to = order[(at + d + order.length) % order.length];
    if (order.length < 2 || !to) return;
    stopSpeaking();
    if (sfxEnabled()) sfx('tick');
    onGo(to);
  };
  const act = useRef({ step, onClose });
  act.current = { step, onClose };

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    if (sfxEnabled()) sfx('whoosh');
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); act.current.onClose(); }
      else if (e.key === 'ArrowLeft') act.current.step(-1);
      else if (e.key === 'ArrowRight') act.current.step(1);
    };
    window.addEventListener('keydown', f);
    return () => { window.removeEventListener('keydown', f); stopSpeaking(); if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, []);

  return (
    <div className="bx-ov bx-cardov consult" role="dialog" aria-modal="true" aria-labelledby="bx-look" data-testid="bh-consult" data-code={code}>
      {/* the tap that opened the card ends with a "click" on what is under the finger: ignore the backdrop for a moment */}
      <div className="dim" onClick={() => { if (performance.now() - born.current > 450) onClose(); }} />
      <div className="in">
        <div className="bx-card bx-cc look">
          <CardHead name={name} info={info} id="bx-look">
            <span className={cn('bx-ribbon', mark === 'start' ? 'blue' : mark === 'end' ? 'red' : mark)}>{t(...STATUS[mark])}</span>
          </CardHead>
          <div className="bx-col">
            {info && <DataGrid info={info} />}
            <Neighbours world={world} code={code} known={known} />
            {info && <Sentence name={name} info={info} />}
          </div>
          <div className="bx-col info">
            <FunFact facts={c?.facts ?? []} />
            {info && <Famous info={info} />}
            <FoodWeather code={code} />
          </div>
          <div className="bx-next wide">
            <button type="button" className="ev-btn ghost nav" onClick={() => step(-1)} disabled={order.length < 2} data-testid="bh-prev" aria-label={t('Previous country', 'País anterior')}><ChevronLeft size={22} aria-hidden />{t('Previous', 'Anterior')}</button>
            <span className="bx-count-of" aria-live="polite">{at + 1} / {order.length}</span>
            <button type="button" className="ev-btn ghost nav" onClick={() => step(1)} disabled={order.length < 2} data-testid="bh-nextc" aria-label={t('Next country', 'País siguiente')}>{t('Next', 'Siguiente')}<ChevronRight size={22} aria-hidden /></button>
            <button ref={close} type="button" className="ev-btn red" onClick={onClose} data-testid="bh-consult-close">{t('Close', 'Cerrar')}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
