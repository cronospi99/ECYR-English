/**
 * Paso del menú a la partida: se entra al cuarto elegido (crece desde su sitio en la casa) y, si la escena aún no está,
 * la casa de carga enciende sus ventanas hasta que se pueda ver. La partida se monta debajo desde el principio.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { LoadingScreen, TopBar } from '@/components/game/toy';
import { t } from '@/lib/gameLang';
import { reducedMotion } from '../gfx/support';
import { RoomArt } from './RoomArt';
import './menu.css';

export function Opening({ room, from, ready, progress, label, skip, onQuit, onIn, onGone }: {
  room: string; from?: DOMRect; ready: boolean; progress?: number; label: string; /** ya se estaba jugando (la escena se perdió y vuelve): solo la carga */ skip?: boolean; onQuit: () => void; /** ya llena la pantalla */ onIn: () => void; onGone: () => void;
}) {
  const [step, setStep] = useState<'zoom' | 'load' | 'bye'>(skip ? 'load' : 'zoom');
  const loading = useRef(!!skip);
  const calm = reducedMotion();
  const gone = useRef(onGone);
  gone.current = onGone;
  const shown = useRef(0);
  useEffect(() => {
    if (step !== 'zoom') return;
    const id = setTimeout(() => { loading.current = !ready; shown.current = Date.now(); onIn(); setStep(ready ? 'bye' : 'load'); }, calm ? 120 : 620);
    return () => clearTimeout(id);
  }, [step, ready, calm]); // eslint-disable-line react-hooks/exhaustive-deps
  // la carga, si aparece, se ve al menos medio segundo: menos es un parpadeo
  useEffect(() => {
    if (step !== 'load' || !ready) return;
    const id = setTimeout(() => setStep('bye'), Math.max(0, 500 - (Date.now() - shown.current)));
    return () => clearTimeout(id);
  }, [step, ready]);
  useEffect(() => { if (step !== 'bye') return; const id = setTimeout(() => gone.current(), 340); return () => clearTimeout(id); }, [step]);
  const start = from && from.width > 0 ? from : { x: innerWidth * 0.35, y: innerHeight * 0.35, width: innerWidth * 0.3, height: innerHeight * 0.3 };
  return (
    <>
      {(step === 'load' || (step === 'bye' && loading.current)) && (
        <div className={step === 'bye' ? 'wl bye' : 'wl'} data-testid="wii-loading">
          <LoadingScreen theme="home" progress={progress} label={label} />
          {step === 'load' && <div className="relative z-10" style={{ pointerEvents: 'auto' }}><TopBar onQuit={onQuit} quitTestId="wii-loading-quit" /></div>}
        </div>
      )}
      {!skip && (step === 'zoom' || step === 'load' || !loading.current) && (
        <div className={step === 'zoom' ? 'rz' : 'rz bye'} data-testid="wii-enter" aria-hidden
          style={{ '--x': `${start.x}px`, '--y': `${start.y}px`, '--sx': start.width / innerWidth, '--sy': start.height / innerHeight } as CSSProperties}>
          <RoomArt id={room} fill={innerHeight > innerWidth} />
        </div>
      )}
      <span className="ty-sr" role="status">{t('Opening the room', 'Abriendo la habitación')}</span>
    </>
  );
}
