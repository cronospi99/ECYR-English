/* Waiting for the room (Pío looking for the signal) and dead ends (the test card of the channel). */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t } from '@/features/classwars/i18n';
import { Mascot } from '@/components/doodlelab/Mascot';
import { useSky } from '@/components/doodlelab/sky';
import { TvSet } from '@/components/doodlelab/ui/kit';

function TestCard() {
  const C = ['#f4e9d3', '#d9a441', '#4fa9c4', '#2b7894', '#ee6c2b', '#b63a1e', '#0f4158'];
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
      {C.map((c, i) => <rect key={c} x={i * 57.200} width="58" height="212" fill={c} />)}
      <rect y="212" width="400" height="88" fill="#0b2a3f" />{Array.from({ length: 9 }, (_, i) => <rect key={i} x={i * 45} y="212" width="23" height="18" fill="#f4e9d3" />)}
      <circle cx="200" cy="146" r="112" fill="#0f4158" stroke="#0b2a3f" strokeWidth="9" /><circle cx="200" cy="146" r="100" fill="none" stroke="#f4e9d3" strokeWidth="4" strokeDasharray="4 9" />
      <g transform="translate(112 44)"><Mascot pose="think" size={178} /></g>
    </svg>
  );
}

export function NoSignal({ text, sub, off }: { text: ReactNode; sub?: ReactNode; off?: boolean }) {
  useSky('signal');
  return (
    <div className="dd-page grid place-items-center">
      <div className="flex w-full max-w-[520px] flex-col items-center gap-5 text-center" role="status">
        {off ? <TvSet side className="aspect-[4/3] w-[min(100%,56vh)]"><TestCard /></TvSet> : <Mascot pose="fly" size={210} />}
        <div className="dd-h text-[clamp(27px,3.400vw,42px)]">{text}</div>
        {sub && <div className="rounded-2xl bg-[#061c2c]/75 px-4 py-2 text-[18px] font-semibold">{sub}</div>}
        {(off || sub) && <Link to="/youdraw" className="dd-btn dd-btn-cream">{t('Back', 'Volver')}</Link>}
      </div>
    </div>
  );
}
