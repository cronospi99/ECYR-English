/** Paso del inicio a la partida: el jugador se sube a la cabina elegida, y su ventana crece hasta llenar la pantalla. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { reducedMotion } from '../device';
import { FairArt } from './FairArt';

export function Boarding({ id, from, onIn, onGone }: { id: string; from?: DOMRect; /** ya llena la pantalla */ onIn: () => void; onGone: () => void }) {
  const [bye, setBye] = useState(false);
  const cb = useRef({ onIn, onGone });
  cb.current = { onIn, onGone };
  useEffect(() => {
    const calm = reducedMotion();
    const a = window.setTimeout(() => { cb.current.onIn(); setBye(true); }, calm ? 120 : 620);
    const b = window.setTimeout(() => cb.current.onGone(), calm ? 260 : 980);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);
  const r = from && from.width > 0 ? from : { x: innerWidth * 0.35, y: innerHeight * 0.35, width: innerWidth * 0.3, height: innerHeight * 0.3 };
  return (
    <div className={bye ? 'fz bye' : 'fz'} aria-hidden data-testid="ft-enter" style={{ '--x': `${r.x}px`, '--y': `${r.y}px`, '--sx': r.width / innerWidth, '--sy': r.height / innerHeight } as CSSProperties}>
      <FairArt id={id as 'park'} wide />
    </div>
  );
}
