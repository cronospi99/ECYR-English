/* Small drawings of this room, in one colour: each witness by their clothes, a recording, a knot, and the seals. */
import { nameOf, type Label, type Who } from '../people';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const, F = { fill: 'currentColor', fillOpacity: 0.22 } as const;
const HAT = {
  X: <path d="M8.300 9.800C6.500 5.500 9 2.800 12 2.800s5.500 2.700 3.700 7" />, // hair tied up
  Y: <path d="M5.400 8.600c2-.6 2.200-5.600 6.600-5.600s4.600 5 6.600 5.600c-3.700 1.300-9.500 1.300-13.200 0z" />, // rain hat
  Z: <path d="M7.600 7.600C7.400 4.400 9 2.900 12 2.900s4.600 1.500 4.400 4.700zM7.600 7.600h9" />, // work cap
} as const;
const COAT = {
  X: <path d="M12 13.400c-5 .6-7.600 4-8 8.100h16c-.4-4.100-3-7.500-8-8.100zM12 13.400v8" />, Y: <path d="M5 21.500c.2-4.500 2.400-7.400 7-7.400s6.800 2.900 7 7.400zM12 14v7.500M14.300 17.500h.01M14.300 20h.01" />, Z: <path d="M5 21.500c.2-4.500 2.400-7.400 7-7.400s6.800 2.900 7 7.400zM8.700 15l.6 6.500M15.300 15l-.6 6.500M9 18h6" />,
} as const;
/** The number tells the two people of a group apart. */
export function Face({ who, big }: { who: Who; big?: boolean }) {
  const k = who[0] as 'X' | 'Y' | 'Z', c = nameOf(who);
  return <svg className={`tes-face k${k} v${who[1]}${big ? ' big' : ''}`} viewBox="0 0 24 24" role="img" aria-label={c}><circle cx="12" cy="9.400" r="3.700" {...S} {...F} /><g {...S} {...F}>{HAT[k]}{COAT[k]}</g></svg>;
}
export const Reel = () => <svg className="tes-icon" viewBox="0 0 24 24" aria-hidden><g {...S}><circle cx="7" cy="10" r="4.300" {...F} /><circle cx="17" cy="10" r="4.300" {...F} /><path d="M7 14.300h10M7 10h.01M17 10h.01M4 19h16" /></g></svg>;
export const Ear = () => <svg className="tes-icon" viewBox="0 0 24 24" aria-hidden><g {...S}><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" {...F} /><path d="M15.300 9a4.200 4.200 0 0 1 0 6M18 6.300a8 8 0 0 1 0 11.400" /></g></svg>;
export const Knot = () => <svg className="tes-icon" viewBox="0 0 24 24" aria-hidden><path d="M2.500 8c6 0 6.500 8 11 8 3 0 4.500-2 4.500-4s-1.500-4-4.500-4c-4.500 0-5 8-11 8M18 12h3.500" {...S} strokeWidth={2.400} /></svg>;
export const Lock = () => <svg className="tes-icon" viewBox="0 0 24 24" aria-hidden><g {...S}><rect x="5" y="11" width="14" height="9.500" rx="2" {...F} /><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2" /></g></svg>;
export const Mark = ({ label }: { label: Label }) => (
  <svg className={`tes-mark ${label}`} viewBox="0 0 24 24" aria-hidden><path d="M12 1.800l3 2 3.600.1 1 3.400 2.600 2.500-1.300 3.300.5 3.600-3.300 1.400-2 3-3.500-1-3.500 1-2-3-3.300-1.400.5-3.600L1.800 9.800l2.600-2.500 1-3.400L9 3.800z" fill="currentColor" fillOpacity=".25" stroke="currentColor" strokeWidth="1.600" strokeLinejoin="round" />
    {label === 'honest' ? <path d="M7.500 12.200l3 3 6-6.700" {...S} strokeWidth={2.600} /> : label === 'liar' ? <path d="M8.300 8.300l7.400 7.400M15.700 8.300l-7.400 7.400" {...S} strokeWidth={2.600} /> : <path d="M12 7.300V12l3.200 2.200" {...S} strokeWidth={2.600} />}</svg>
);
