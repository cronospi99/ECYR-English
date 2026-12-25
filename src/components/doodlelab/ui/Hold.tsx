import { useSky } from '../sky';
import { Mascot } from '../Mascot';

/** Full-screen "please wait" with Pío on the jetpack. */
export function Hold({ text, sub, pose = 'fly' }: { text: string; sub?: string; pose?: 'fly' | 'think' | 'party' }) {
  useSky('deep');
  return (
    <div className="dd-page grid place-items-center">
      <div className="flex max-w-[460px] flex-col items-center gap-3 text-center" role="status">
        <svg viewBox="-130 -130 260 260" className="absolute w-[min(92vw,460px)] -translate-y-6" aria-hidden><g fill="none" stroke="#4fa9c4" strokeOpacity=".5" strokeWidth="2">{[0, 60, 120].map((r) => <g key={r} transform={`rotate(${r}) scale(1 .36)`}><circle r="122" /></g>)}</g></svg>
        <Mascot pose={pose} size={190} className="relative" />
        <div className="dd-h relative text-[32px]">{text}</div>
        {sub && <div className="relative rounded-2xl bg-[#061c2c]/70 px-4 py-2 text-[18px] font-medium">{sub}</div>}
      </div>
    </div>
  );
}
