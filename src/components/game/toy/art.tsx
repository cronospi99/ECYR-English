/** Dibujos SVG compartidos del kit "juguete": estrella, sello, casa que enciende ventanas y noria. */
import type { CSSProperties } from 'react';

export const INK = '#14234f';
const vars = (o: Record<string, string | number>) => o as CSSProperties;

export function Star({ on, i = 0 }: { on: boolean; i?: number }) {
  const d = 'M50 8l12.6 26.4 29 3.9-21.3 20 5.4 28.7L50 72.9 24.3 87l5.4-28.7-21.3-20 29-3.9z';
  return (
    <svg viewBox="0 0 100 100" className="ty-star" aria-hidden>
      <path d={d} fill="#d9cfbc" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
      {on && (
        <g className="on" style={vars({ '--i': i })}>
          <path d={d} fill="#ffc928" stroke={INK} strokeWidth="6" strokeLinejoin="round" />
          <path d="M50 21l8 17.5-8 4.5-8-4.5z" fill="#fff" opacity=".65" />
        </g>
      )}
    </svg>
  );
}

/** Sello redondo dentado con check o aspa; `hit` lo estampa y suelta 8 destellos. */
export function Seal({ ok }: { ok: boolean }) {
  const teeth = Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * Math.PI * 2, r = k % 2 ? 41 : 47; return `${(50 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
  return (
    <span className={`ty-seal${ok ? ' hit' : ''}`} aria-hidden>
      {ok && Array.from({ length: 8 }, (_, i) => <i key={i} className="ty-spark" style={vars({ '--i': i })} />)}
      <svg viewBox="0 0 100 100">
        <polygon points={teeth} fill={ok ? '#1f7a3d' : '#8e1b1b'} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        <circle cx="50" cy="50" r="31" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="5 4" opacity=".7" />
        {ok ? <path d="M34 51l12 12 22-25" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M37 37l26 26M63 37L37 63" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />}
      </svg>
    </span>
  );
}

/** Casa de juguete para la carga: enciende las ventanas una por una (o según el avance, si se conoce). */
export function LoadingHouse({ progress }: { progress?: number }) {
  const wins: [number, number][] = [[104, 58], [52, 104], [104, 104], [156, 104], [52, 152], [156, 152]];
  const lit = progress === undefined ? -1 : Math.round(progress * wins.length);
  return (
    <svg viewBox="0 0 240 210" aria-hidden stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <path d="M168 20h22v46h-22z" fill="#8a4b1f" />
      <path d="M36 90h168v108H36z" fill="#fff4dc" />
      <path d="M36 92L120 30l84 62z" fill="#2b55b0" />
      <path d="M120 10L14 90l13 16 93-70 93 70 13-16z" fill="#b8342a" />
      {wins.map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="32" height="30" rx="5" fill="#3a4a7d" />
          <g className={lit < 0 ? 'ty-win' : undefined} style={lit < 0 ? vars({ '--i': i }) : { opacity: i < lit ? 1 : 0, transition: 'opacity .2s' }}>
            <rect x={x} y={y} width="32" height="30" rx="5" fill="#ffc928" />
            <path d={`M${x + 5} ${y + 12}l7-7`} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          </g>
          <path d={`M${x + 16} ${y}v30M${x} ${y + 15}h32`} strokeWidth="3.5" />
        </g>
      ))}
      <path d="M102 198v-36a18 18 0 0 1 36 0v36z" fill="#1f7a3d" /><circle cx="131" cy="180" r="2.6" fill="#ffc928" strokeWidth="3" />
      <path d="M22 198h196" strokeWidth="10" stroke="#8a4b1f" strokeLinecap="round" />
    </svg>
  );
}

/** Noria para la carga de la feria. */
export function LoadingWheel() {
  const cols = ['#c62f3a', '#ffc928', '#1f7a3d', '#2b55b0', '#fff4dc', '#e0703a', '#7fd0ff', '#8a4bb5'];
  return (
    <svg viewBox="0 0 240 214" aria-hidden stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M120 104L74 204M120 104l46 100" strokeWidth="13" /><path d="M120 104L74 204M120 104l46 100" stroke="#fff4dc" strokeWidth="5" />
      <g className="ty-wheel">
        <circle cx="120" cy="104" r="78" fill="none" strokeWidth="11" /><circle cx="120" cy="104" r="78" fill="none" stroke="#c62f3a" strokeWidth="4" />
        {cols.map((c, i) => {
          const a = (i / 8) * Math.PI * 2, x = 120 + Math.cos(a) * 78, y = 104 + Math.sin(a) * 78;
          return (
            <g key={i}>
              <path d={`M120 104L${x.toFixed(1)} ${y.toFixed(1)}`} strokeWidth="4" />
              <g className="ty-cab" style={{ transformOrigin: `${x.toFixed(1)}px ${y.toFixed(1)}px` }}>
                <path d={`M${(x - 14).toFixed(1)} ${(y + 6).toFixed(1)}h28l-4 17h-20z`} fill={c} strokeWidth="4" /><path d={`M${x.toFixed(1)} ${(y - 5).toFixed(1)}l-14 11h28z`} fill="#fff4dc" strokeWidth="4" />
              </g>
            </g>
          );
        })}
        <circle cx="120" cy="104" r="13" fill="#ffc928" />
      </g>
      <path d="M50 206h140" strokeWidth="13" /><path d="M50 206h140" stroke="#23753f" strokeWidth="5" />
    </svg>
  );
}
