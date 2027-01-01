/* One small drawing for each piece and the little scale of the board. Single colour, so that they work on metal and on slate. */
import type { ReactNode } from 'react';
import { leanOf, type PieceId, type Reading } from '../room';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const keg = (w: number, h: number): ReactNode => { const x = 12 - w / 2, y = 21 - h; return <g {...S}><path d={`M${x + 1} ${y} q-2.4 ${h / 2} 0 ${h} h${w - 2} q2.4 ${-h / 2} 0 ${-h} z`} fill="currentColor" fillOpacity=".18" /><path d={`M${x - 0.1} ${y + h * 0.3} h${w + 0.2} M${x - 0.1} ${y + h * 0.7} h${w + 0.2}`} /></g>; };
const DRAW: Record<string, ReactNode> = {
  anchor: <g {...S}><circle cx="12" cy="4.6" r="2" /><path d="M12 6.8V21M7.6 10h8.8M4 14.4c.6 4 4 6.6 8 6.6s7.4-2.6 8-6.6M4 14.4l-1.3 2.8M4 14.4l2.8 1.5M20 14.4l1.3 2.8M20 14.4l-2.8 1.5" /></g>,
  bell: <g {...S}><path d="M4 18.5c2.6-2 2.6-4.4 2.8-7.4C7 7.400 9 5.400 12 5.400s5 2 5.200 5.700c.2 3 .2 5.400 2.800 7.400z" fill="currentColor" fillOpacity=".18" /><path d="M12 5.400V3M10.200 21h3.600" /></g>,
  wheel: <g {...S}><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="1.500" /><path d="M12 2.500v8M12 13.500v8M2.500 12h8M13.500 12h8M5.300 5.300l5.600 5.600M13.100 13.100l5.600 5.600M18.700 5.300l-5.600 5.600M10.900 13.100l-5.600 5.600" /></g>,
  lantern: <g {...S}><path d="M7.500 9h9l-1 10h-7z" fill="currentColor" fillOpacity=".3" /><path d="M6 21h12M6.500 19h11M8 9l4-3.500L16 9M12 5.500V3M12 12v4" /></g>,
  horn: <g {...S}><path d="M3 10.500h4.500L19 5v13L7.500 13.500H3z" fill="currentColor" fillOpacity=".18" /><path d="M21 8.500v6M8 14v6M5.500 20.500h5.500" /></g>,
  trunk: <g {...S}><path d="M3 11c0-3.500 1.500-5 4-5h10c2.500 0 4 1.500 4 5v8H3z" fill="currentColor" fillOpacity=".18" /><path d="M3 11h18M7.500 6v13M16.500 6v13M12 10v3" /></g>,
  sack: <g {...S}><path d="M9 8c-3.500 2.500-5 5.500-5 8.500C4 20 6 21 12 21s8-1 8-4.500c0-3-1.500-6-5-8.500z" fill="currentColor" fillOpacity=".18" /><path d="M8.500 8h7M9 8L7.500 4l3 1L12 3.500l1.500 1.500 3-1L15 8" /></g>,
  drum: <g {...S}><path d="M4 8v9c0 2 3.600 3.500 8 3.500s8-1.500 8-3.500V8" fill="currentColor" fillOpacity=".18" /><ellipse cx="12" cy="8" rx="8" ry="3.200" /><path d="M4 11l4 8.800 4-8.600 4 8.600 4-8.800" /></g>,
  basket: <g {...S}><path d="M4 12h16l-2 9H6z" fill="currentColor" fillOpacity=".18" /><path d="M5 12c0-5 3-8 7-8s7 3 7 8M9 12l.8 9M15 12l-.8 9M5 16.500h14" /></g>,
  suitcase: <g {...S}><rect x="3" y="8" width="18" height="12.500" rx="2" fill="currentColor" fillOpacity=".18" /><path d="M9 8V5h6v3M7 8v12.500M17 8v12.500" /></g>,
  small: keg(8, 9), medium: keg(11.5, 13.5), big: keg(15, 18),
};
export const PieceIcon = ({ id }: { id: PieceId }) => (/^n\d$/.test(id) ? <b className="bal-disc" aria-hidden>{id[1]}</b> : <svg className="bal-icon" viewBox="0 0 24 24" aria-hidden>{DRAW[id]}</svg>);

/** What a measure showed, at a glance: the scale with its lean, or a shelf that holds or not. */
export function Mini({ reading }: { reading: Reading }) {
  if (reading === 'yes' || reading === 'no') return <svg className={`bal-mini ${reading}`} viewBox="0 0 44 30" aria-hidden><path d="M6 20h32M10 20v7M34 20v7" {...S} strokeWidth={3} />{reading === 'yes' ? <path d="M15 9l5 5 9-10" {...S} strokeWidth={3.400} /> : <path d="M16 4l11 11M27 4L16 15" {...S} strokeWidth={3.400} />}</svg>;
  const k = leanOf(reading), a = k * 15;
  return (
    <svg className={`bal-mini ${Math.abs(k) > 0.9 ? 'far' : k ? 'near' : 'level'}`} viewBox="0 0 44 30" aria-hidden>
      <path d="M22 7v19M15 27h14" {...S} strokeWidth={2.600} />
      <g transform={`rotate(${a} 22 7)`}><path d="M6 7h32" {...S} strokeWidth={2.800} /></g>
      {[-1, 1].map((s) => { const x = 22 + s * 16 * Math.cos((a * Math.PI) / 180), y = 7 + s * 16 * Math.sin((a * Math.PI) / 180); return <path key={s} d={`M${x} ${y}l-5 8h10z M${x - 6.500} ${y + 8}a6.500 4 0 0 0 13 0z`} {...S} strokeWidth={1.600} fill="currentColor" fillOpacity={0.35} />; })}
    </svg>
  );
}
