/* Film layers shared by rubber-hose screens (events menu, Border Hop): grain, scratches, vignette, title-card frame.
   Needs the .ev tokens and the .ev-grain/.ev-frame rules from menu/menu.css. */
import { useEffect, useRef } from 'react';
import { usePrefersReduced } from './ui';

/** Film layers: grain canvas (3), scratches/stripes (4), vignette + exposure flicker (5), title-card frame (6). */
export function FilmFx({ onFlicker }: { onFlicker: (on: boolean) => void }) {
  const gr = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReduced();
  useEffect(() => {
    const el = gr.current; if (!el) return;
    const S = window.innerWidth < 700 ? 128 : 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d')!, im = g.createImageData(S, S);
    for (let i = 0; i < im.data.length; i += 4) { const v = 90 + Math.random() * 165; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    el.style.backgroundImage = `url(${c.toDataURL('image/png')})`; el.style.backgroundSize = `${S}px ${S}px`;
  }, []);
  useEffect(() => {
    if (reduced) return;
    let t: ReturnType<typeof setTimeout>, t2: ReturnType<typeof setTimeout>;
    const loop = () => { t = setTimeout(() => { onFlicker(true); t2 = setTimeout(() => onFlicker(false), 90); loop(); }, 2500 + Math.random() * 3500); };
    loop();
    return () => { clearTimeout(t); clearTimeout(t2); onFlicker(false); };
  }, [reduced, onFlicker]);
  return (
    <>
      <div ref={gr} className="ev-grain" aria-hidden />
      <div className="ev-stripes" aria-hidden><i className="s1" /><i className="s2" /></div>
      <div className="ev-vig" aria-hidden />
      <div className="ev-frame" aria-hidden>
        {[['tl', 0], ['tr', 90], ['br', 180], ['bl', 270]].map(([n, r]) => (
          <svg key={n as string} className={`co ${n}`} viewBox="0 0 48 48" style={{ transform: `rotate(${r}deg)` }}><path d="M6,6 H40 M6,6 V40" stroke="#F1E4C3" strokeWidth="3" strokeLinecap="round" /><path d="M14,14 l7,7 l-7,7 l-7,-7z" fill="#E8B93C" stroke="#14100C" strokeWidth="2.5" strokeLinejoin="round" /></svg>
        ))}
        <div className="bulbs">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 140}ms` }} />)}</div>
      </div>
    </>
  );
}
