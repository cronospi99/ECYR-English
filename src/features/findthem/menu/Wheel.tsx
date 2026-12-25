/**
 * La noria del inicio: cada cabina es un destino (los lugares o, en Wear Them!, las estaciones). Al elegir una, la noria
 * gira por el lado corto hasta bajarla al andén. Las cabinas giran al revés que la rueda, con la misma curva y duración:
 * así cuelgan derechas todo el tiempo. Las medidas salen del hueco disponible (unidades cq en fair.css).
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check } from 'lucide-react';
import { radioKeys } from '@/components/game/toy';
import { INK } from '@/components/game/toy/art';
import { FairArt } from './FairArt';

export interface Cabin { id: string; name: string; color: string; testId: string }

const css = (o: Record<string, string | number>) => o as CSSProperties;

export function Wheel({ cabins, value, onChange, label, testId }: { cabins: readonly Cabin[]; value: string; onChange: (id: string) => void; label: string; testId?: string }) {
  const n = cabins.length, at = Math.max(0, cabins.findIndex((c) => c.id === value));
  // la cabina i cuelga a -360·i/n grados del andén; el giro se acumula para ir siempre por el lado corto
  const near = (from: number) => { const want = (360 / n) * at; return want + 360 * Math.round((from - want) / 360); };
  const [rot, setRot] = useState(() => near(0) - 64); // llega girando
  const last = useRef(rot);
  useEffect(() => {
    const id = requestAnimationFrame(() => { last.current = near(last.current); setRot(last.current); });
    return () => cancelAnimationFrame(id);
  }, [at, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fw">
      <div className="fw-in" style={css({ '--rot': `${rot}deg`, '--n': n })}>
        <svg className="fw-legs" viewBox="0 0 240 200" preserveAspectRatio="none" aria-hidden stroke={INK} strokeLinecap="round" strokeLinejoin="round">
          <path d="M120 6L52 196M120 6l68 190" strokeWidth="19" /><path d="M120 6L52 196M120 6l68 190" stroke="#fff4dc" strokeWidth="10" /><path d="M120 6L52 196M120 6l68 190" stroke="#c62f3a" strokeWidth="10" strokeDasharray="12 22" strokeLinecap="butt" />
          <path d="M84 110h72" strokeWidth="13" /><path d="M84 110h72" stroke="#fff4dc" strokeWidth="5" />
        </svg>
        <div className="fw-rim" aria-hidden>
          <svg viewBox="-110 -110 220 220" stroke={INK} fill="none">
            {cabins.map((_, i) => { const a = (Math.PI * 2 * i) / n + Math.PI / 2; return <g key={i}><path d={`M0 0L${Math.cos(a) * 100} ${Math.sin(a) * 100}`} strokeWidth="6.500" /><path d={`M0 0L${Math.cos(a) * 100} ${Math.sin(a) * 100}`} stroke="#fff4dc" strokeWidth="2.600" /></g>; })}
            {cabins.map((_, i) => { const a = (Math.PI * 2 * (i + 0.5)) / n + Math.PI / 2; return <path key={i} d={`M0 0L${Math.cos(a) * 100} ${Math.sin(a) * 100}`} strokeWidth="2.200" />; })}
            <circle r="60" strokeWidth="6" /><circle r="60" stroke="#ffc928" strokeWidth="2.600" />
            <circle r="100" strokeWidth="13" /><circle r="100" stroke="#c62f3a" strokeWidth="8" />
            {[0, 1].map((k) => <g key={k} className={`fw-bulbs b${k}`} fill="#ffe680" strokeWidth="1.400">{Array.from({ length: 15 }, (_, i) => { const a = ((i * 2 + k) / 30) * Math.PI * 2; return <circle key={i} cx={(Math.cos(a) * 100).toFixed(1)} cy={(Math.sin(a) * 100).toFixed(1)} r="2.900" />; })}</g>)}
          </svg>
        </div>
        <svg className="fw-hub" viewBox="0 0 100 100" aria-hidden stroke={INK} strokeWidth="6" strokeLinejoin="round"><circle cx="50" cy="50" r="44" fill="#2b55b0" /><path d="M50 18l10 21 23 3-17 16 4 23-20-11-20 11 4-23-17-16 23-3z" fill="#ffc928" strokeWidth="5" /></svg>
        <div role="radiogroup" aria-label={label} data-testid={testId} onKeyDown={radioKeys} className="fw-cabs">
          {cabins.map((c, i) => {
            const on = i === at;
            return (
              <div key={c.id} className={on ? 'fw-arm on' : 'fw-arm'} style={css({ '--a': `${(-360 / n) * i}deg`, '--i': i })}>
                <button type="button" role="radio" aria-checked={on} data-testid={c.testId} onClick={() => onChange(c.id)} className="fc" style={css({ '--c': c.color })}>
                  <svg className="fc-top" viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden stroke={INK} strokeWidth="4" strokeLinejoin="round"><path d="M4 32C10 6 38 3 60 3s50 3 56 29z" fill="var(--c)" /><path d="M36 32C38 12 48 4 60 3c12 1 22 9 24 29z" fill="#fff4dc" /></svg>
                  <span className="fc-box"><span className="fc-win"><FairArt id={c.id as 'park'} fill /></span><span className="fc-name"><span>{on && <Check size={15} strokeWidth={4.500} aria-hidden />}{c.name}</span></span></span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="fw-dock" aria-hidden><i /><i /><i /></div>
    </div>
  );
}
