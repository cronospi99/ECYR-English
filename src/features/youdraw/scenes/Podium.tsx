/* The final: drum roll behind a closed velvet curtain, the curtain opens and three blocks rise. Every step
   is a beat of the podium music (120 per minute): two bars of roll, then winners, third, second… and first. */
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { confetti } from '@/components/doodlelab/fx/overlay';
import { Mascot } from '@/components/doodlelab/Mascot';
import { STAR } from '@/components/doodlelab/ui/star';
import { useViewport } from '@/components/doodlelab/hooks';
import { useSky } from '@/components/doodlelab/sky';
import { podium } from '../sfx';
import { Sunburst } from './Spin';

type Ranked = { peer: string; name: string; av: number; score: number };
const AT = { 3: 500, 2: 1000, 1: 2000 } as const; // when each block rises after the curtain (ms)
const BLOCK = {
  1: { h: 'h-[28vh]', body: 'linear-gradient(180deg,#f6cf74,#d9a441 45%,#b47d21)', port: 'clamp(80px,min(17vh,26vw),190px)' },
  2: { h: 'h-[19vh]', body: 'linear-gradient(180deg,#fdf6e6,#f4e9d3 45%,#d5c19a)', port: 'clamp(68px,min(13vh,21vw),146px)' },
  3: { h: 'h-[12.500vh]', body: 'linear-gradient(180deg,#f98a4d,#ee6c2b 45%,#bd4a17)', port: 'clamp(68px,min(13vh,21vw),146px)' },
} as const;

function Place({ r, place, on, me }: { r?: Ranked; place: 1 | 2 | 3; on: boolean; me?: string }) {
  const [up, setUp] = useState(false);
  useEffect(() => { if (!on) return; const tm = setTimeout(() => { setUp(true); if (place === 1) { confetti(); } }, AT[place]); return () => clearTimeout(tm); }, [on, place]);
  const b = BLOCK[place];
  return (
    <div className="flex w-[33%] max-w-[300px] min-w-0 flex-col items-center" data-place={place}>
      <div className={cn('relative mb-2 flex w-full flex-col items-center text-center', up && r ? 'dd-pop' : 'invisible')} style={{ animationDelay: '.35s' }}>
        {place === 1 && <svg viewBox="-60 -60 120 120" className="absolute -top-[clamp(18px,3.200vh,36px)] z-10 w-[clamp(38px,6vh,68px)]" aria-hidden><polygon points={STAR} fill="#fff3cf" stroke="#0b2a3f" strokeWidth="8" strokeLinejoin="round" paintOrder="stroke" /><circle r="10" fill="#ee6c2b" stroke="#0b2a3f" strokeWidth="4" /></svg>}
        {r && <>
          {place === 1 && <span className="absolute top-0 left-1/2 h-[var(--ps)]" style={{ ['--ps' as string]: b.port }} aria-hidden><Sunburst size="calc(var(--ps)*2.100)" /></span>}
          <span className="dd-glass relative [&>svg]:h-[84%] [&>svg]:w-[84%]" style={{ ['--ps' as string]: b.port }}><PetFace av={r.av} size={120} /></span>
          <span className={cn('relative mt-3 max-w-full truncate rounded-[10px] px-3 py-0.5 text-[clamp(18px,2.100vw,38px)] leading-tight font-extrabold', r.peer === me ? 'bg-[#ee6c2b] text-[#1c0d04]' : 'bg-[#f4e9d3] text-[#0b2a3f]')}>{r.name}</span>
          <span className="dd-num relative mt-1 rounded-full bg-[#0b2a3f] px-3 text-[clamp(17px,1.600vw,29px)]">{r.score} pts</span>
        </>}
      </div>
      <div className={cn('w-full overflow-hidden', b.h)}>
        <div className={cn('yd-block relative grid h-full place-items-start justify-center rounded-t-[22px] pt-[1.900vh]', up && 'up')} style={{ background: b.body, boxShadow: 'inset 0 0 0 4px #0b2a3f,inset 0 9px 0 rgba(255,255,255,.45)' }}>
          <span className="dd-num grid aspect-[5/4] h-[clamp(40px,min(8.500vh,14vw),104px)] place-items-center rounded-[24%/28%] bg-[#0f4158] text-[clamp(28px,min(6.200vh,10vw),76px)] leading-none text-[#fff3cf] shadow-[0_0_0_4px_#0b2a3f,0_0_0_8px_#f4e9d3,0_0_0_11px_#0b2a3f]">{place}</span>
        </div>
      </div>
    </div>
  );
}

export function Podium({ ranking, me }: { ranking: Ranked[]; me?: string }) {
  useSky('signal');
  const [stage, setStage] = useState(0); // 0 dark · 1 words · 2 the curtain opens · 3 podium
  useEffect(() => {
    podium(performance.now());
    const ts = [setTimeout(() => setStage(1), 1000), setTimeout(() => setStage(2), 3000), setTimeout(() => { setStage(3); confetti(); }, 4000)];
    return () => ts.forEach(clearTimeout);
  }, []);
  const { w, h } = useViewport(), room = Math.min(230, h * 0.24, (w - 1040) / 2 - 8);
  const rest = ranking.slice(3, 12), myRank = me ? ranking.findIndex((r) => r.peer === me) : -1, on = stage >= 3;
  return (
    <div className={cn('absolute inset-0 overflow-hidden', stage >= 2 && 'yd-open')} data-testid="yd-podium" data-stage={stage}>
      {on && <><span className="yd-beam top-[-6vh] left-[8%] h-[96vh] w-[34vw]" style={{ ['--a' as string]: '-15deg', ['--b' as string]: '9deg' }} aria-hidden /><span className="yd-beam top-[-6vh] right-[8%] h-[96vh] w-[34vw]" style={{ ['--a' as string]: '15deg', ['--b' as string]: '-9deg' }} aria-hidden /></>}
      <div className="yd-scroll relative flex h-full flex-col items-center px-3 pt-[calc(max(12px,env(safe-area-inset-top))+clamp(30px,5vh,58px))] pb-[calc(max(14px,env(safe-area-inset-bottom))+var(--dd-bar))]">
        <h1 className={cn('dd-h relative z-10 m-0 text-[clamp(32px,4.200vw,72px)]', on ? 'dd-pop' : 'invisible')}>{t('Winners', 'Ganadores')}</h1>
        <div className="relative mt-auto flex w-full max-w-[1040px] items-end justify-center gap-[clamp(6px,1.200vw,20px)] pt-[clamp(34px,6vh,66px)]">
          <Place r={ranking[1]} place={2} on={on} me={me} /><Place r={ranking[0]} place={1} on={on} me={me} /><Place r={ranking[2]} place={3} on={on} me={me} />
          {on && room > 110 && <span className="absolute bottom-0 left-full" aria-hidden><Mascot pose="party" size={room} /></span>}
        </div>
        <div className="h-[14px] w-full max-w-[1180px] shrink-0 rounded-full bg-[#f4e9d3] shadow-[0_0_0_4px_#0b2a3f,0_9px_0_#b63a1e,0_9px_0_4px_#0b2a3f]" aria-hidden />
        {on && rest.length > 0 && (
          <div className="dd-rise mt-6 grid w-full max-w-[1040px] shrink-0 gap-1.5 sm:grid-cols-3" style={{ animationDelay: '2.6s' }}>
            {rest.map((r, k) => (
              <div key={r.peer} className={cn('flex items-center gap-2 rounded-[13px] px-2.5 py-1 text-[clamp(17px,1.150vw,23px)] font-bold', r.peer === me ? 'bg-[#ee6c2b] text-[#1c0d04]' : 'bg-[#061c2c]/80')}>
                <span className="dd-num w-6 text-right">{k + 4}</span><PetFace av={r.av} size={34} /><span className="min-w-0 flex-1 truncate">{r.name}</span><span className="dd-num">{r.score}</span>
              </div>
            ))}
          </div>
        )}
        {on && myRank >= 0 && <div className="dd-pop mt-6 shrink-0 rounded-full bg-[#fffbf2] px-6 py-2 text-[21px] font-extrabold text-[#9a3108] shadow-[0_4px_0_#a8956c]" style={{ animationDelay: '2.9s' }}>{t(`You finished #${myRank + 1}`, `Quedaste de #${myRank + 1}`)}</div>}
      </div>
      {/* velvet */}
      <div className="yd-curtain yd-velvet l left-0" aria-hidden /><div className="yd-curtain yd-velvet r right-0" aria-hidden />
      <div className="yd-valance absolute inset-x-0 top-0" aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-[#04121c] transition-opacity duration-700" style={{ opacity: stage === 0 ? 1 : stage === 1 ? 0.42 : 0 }} aria-hidden />
      {stage === 1 && <div className="absolute inset-0 grid place-items-center px-6 text-center"><div className="dd-pop dd-h rounded-[22px] bg-[#0b2a3f] px-[.7em] py-[.4em] text-[clamp(32px,6vw,92px)] text-[#fff3cf] shadow-[0_0_0_5px_#d9a441,0_24px_60px_rgba(3,10,16,.7)]">{t('And the winners are…', 'Y los ganadores son…')}</div></div>}
    </div>
  );
}
