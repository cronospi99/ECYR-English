/* The lever that starts the machine. It goes down first and then the machine answers. */
import { useEffect, useRef, useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../../../feedback';
import { UI } from '../story';

const DOWN = 420;
export default function Lever({ onPull, off, still, glow }: { onPull: () => void; off: boolean; still: boolean; glow: boolean }) {
  const [down, setDown] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (!off) setDown(false); }, [off]);
  const pull = () => {
    if (down) return;
    setDown(true);
    feedback.emit('cross', { riders: [], dir: 'across' });
    timer.current = window.setTimeout(onPull, still ? 60 : DOWN);
  };
  return (
    <button type="button" className={`seq-lever${down || off ? ' down' : ''}${glow ? ' ded-glow' : ''}`} data-testid="lever" disabled={off || down} onClick={pull} onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}>
      <svg viewBox="0 0 100 130" aria-hidden focusable="false">
        <rect x="6" y="12" width="88" height="112" rx="10" fill="url(#g-copper)" stroke="#1c0d07" strokeWidth="2.5" />
        <rect x="14" y="20" width="72" height="96" rx="6" fill="#12443a" stroke="#3d1f14" strokeWidth="2" />
        <path d="M34 34a46 46 0 0 1 0 68" fill="none" stroke="#1c0d07" strokeWidth="11" strokeLinecap="round" /><path d="M34 34a46 46 0 0 1 0 68" fill="none" stroke="#e9d19b" strokeWidth="2" strokeDasharray="1 7" />
        {[[13, 19], [87, 19], [13, 117], [87, 117]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.4" fill="url(#g-brass)" stroke="#1c1105" />)}
        <circle cx="68" cy="100" r="7" className="seq-pilot" />
        <g className="seq-arm"><path d="M25 65 64 62a3 3 0 0 1 0 12L25 71Z" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="2" /><circle cx="70" cy="68" r="14" fill="url(#g-ember)" stroke="#3d1f14" strokeWidth="2.5" /><circle cx="66" cy="63" r="4" fill="#fff1cf" opacity=".85" /></g>
        <circle cx="25" cy="68" r="11" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="2.5" /><circle cx="25" cy="68" r="3.5" fill="#1c1105" />
      </svg>
      <span>{t(UI.lever.en, UI.lever.es)}</span>
    </button>
  );
}
