import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap, Users } from 'lucide-react';
import { relayConfigured } from '@/lib/relay';
import { TITLES } from '@/components/doodlelab/music/band';
import { CoverSound } from '@/components/doodlelab/ui/CoverSound';
import { MusicCredit } from '@/features/games/music';
import { t } from '@/features/classwars/i18n';
import { useCalm, useWide } from '@/components/doodlelab/hooks';
import { Btn, LangSeg } from '@/components/doodlelab/ui/kit';
import { YD_LEVELS, YD_WORDS } from '../words';
import { Logo } from '../Logo';
import { StudioCard, StudioSet } from './StudioSet';

/** Three dials of the control desk: the wheel, the picture on air, the word against the clock. */
function Dial({ n }: { n: 1 | 2 | 3 }) {
  const S = { stroke: '#0b2a3f', strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  let art: ReactNode;
  if (n === 1) art = <><g className="dd-spin" style={{ animationDuration: '9s' }}><circle r="37" fill="#f4e9d3" {...S} />{[0, 60, 120, 180, 240, 300].map((a, i) => <path key={a} d="M0 0L0-37A37 37 0 0 1 32.040-18.500z" transform={`rotate(${a})`} fill={['#ee6c2b', '#f4e9d3', '#4fa9c4', '#f4e9d3', '#d9a441', '#f4e9d3'][i]} {...S} strokeWidth="3" />)}</g><circle r="8" fill="#0b2a3f" /><path d="M-9-47h18L0-29z" fill="#b63a1e" {...S} strokeWidth="3.500" /></>;
  else if (n === 2) art = <><path d="M-34-24Q0-29 34-24Q38 0 34 24Q0 29-34 24Q-38 0-34-24z" fill="#fffbf2" {...S} strokeWidth="5" /><path className="dd-anim" d="M-22 12q6-30 14-10t12-12 16 14" fill="none" stroke="#ee6c2b" strokeWidth="5.500" strokeLinecap="round" strokeDasharray="90" style={{ ['--l' as string]: 90, animation: 'dd-pen 3.4s ease-in-out infinite' }} /><g transform="translate(17 -30)"><rect x="-21" y="-9" width="42" height="18" rx="5" fill="#a62f14" {...S} strokeWidth="3" /><text y="5" textAnchor="middle" fontSize="13.500" fontWeight="800" fill="#fff8e8" fontFamily="'DD Jost',sans-serif">LIVE</text></g></>;
  else art = <><circle r="35" fill="#fffbf2" {...S} strokeWidth="5" /><path d="M0-35A35 35 0 1 1-30.300 17.500L0 0z" fill="#ffc18f" />{[0, 90, 180, 270].map((a) => <path key={a} d="M0-29v6" {...S} transform={`rotate(${a})`} />)}<path className="dd-anim" d="M0 0V-22" stroke="#b63a1e" strokeWidth="5" strokeLinecap="round" style={{ animation: 'dd-spin 6s steps(12) infinite' }} /><circle r="5" fill="#0b2a3f" /></>;
  return <span className="relative block shrink-0" style={{ width: 'clamp(82px,6.200vw,120px)' }}><svg viewBox="-50 -50 100 100" className="block w-full" aria-hidden>{art}</svg><span className="dd-num absolute -top-0.5 -left-1 grid h-8 w-8 place-items-center rounded-full bg-[#0b2a3f] text-[18px] text-[#f4e9d3] shadow-[0_0_0_2px_#d9a441]">{n}</span></span>;
}

export function Home() {
  const nav = useNavigate();
  const calm = useCalm(), wide = useWide();
  const steps = [
    { n: 1 as const, h: t('A random student', 'Un estudiante al azar'), p: t('The game picks who draws and gives 3 words of the class level.', 'El juego elige quién dibuja y le da 3 palabras del nivel.') },
    { n: 2 as const, h: t('Draw it live', 'Dibuja en vivo'), p: t('Everyone sees the drawing on their phone as it is made.', 'Todos ven el dibujo en su celular mientras se hace.') },
    { n: 3 as const, h: t('Guess fast', 'Adivina rápido'), p: t('Type the word. Letters appear as time runs out. Faster = more points.', 'Escribe la palabra. Aparecen letras con el tiempo. Más rápido = más puntos.') },
  ];
  return (
    <div className="relative h-full overflow-hidden">
      {wide && <StudioSet calm={calm} />}
      <div className="yd-valance absolute inset-x-0 top-0" aria-hidden />
      <div className="dd-page">
        <div className="yd-home">
          <div className="top flex w-full items-center justify-between">
            <Link to="/games" data-quiet className="dd-round !bg-[#0b2a3f]" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
            <span className="flex items-center gap-2.5"><CoverSound /><LangSeg /></span>
          </div>
          <div className="flex w-full flex-col items-center gap-[clamp(10px,2.200vh,26px)] self-center min-[900px]:landscape:items-start">
            <h1 className="m-0 w-full"><Logo className="mx-auto block h-auto w-[min(100%,calc(42vh*2.04))] max-w-[380px] min-[900px]:landscape:mx-0 min-[900px]:landscape:max-w-[760px]" /></h1>
            <p className="dd-rise m-0 max-w-[36ch] text-center text-[clamp(18px,1.450vw,28px)] leading-snug font-semibold min-[900px]:landscape:max-w-[37ch] min-[900px]:landscape:text-left" style={{ ['--i' as string]: 7, textShadow: '0 2px 14px rgba(6,28,44,.8)' }}>
              {t('The teacher runs the game. One student draws a word in English, everyone else watches it appear live and races to guess it.', 'El profe dirige el juego. Un estudiante dibuja una palabra en inglés y los demás la ven aparecer en vivo y corren a adivinarla.')}
            </p>
            {!wide && <div className="h-[clamp(150px,calc(100dvh-530px),320px)] w-full max-w-[420px] sm:h-[410px] sm:max-w-[520px]"><StudioCard calm={calm} /></div>}
            <div className="dd-rise flex w-full max-w-[560px] flex-col gap-4 sm:flex-row min-[900px]:landscape:max-w-none" style={{ ['--i' as string]: 9 }}>
              <Btn big className="flex-1 min-[900px]:landscape:flex-none" onClick={() => nav('/youdraw/host')}><GraduationCap size={26} /> {t("I'm the teacher", 'Soy el profe')}</Btn>
              <Btn data-quiet big tone="cream" className="flex-1 min-[900px]:landscape:flex-none" onClick={() => nav('/youdraw/join')}><Users size={24} /> {t('Join with a code', 'Unirme con código')}</Btn>
            </div>
          </div>
          {wide && <span aria-hidden />}
          <div className="dd-panel yd-desk dd-rise mt-4 max-w-[560px] min-[900px]:landscape:max-w-none" style={{ ['--i' as string]: 11 }}>
            {steps.map((s) => (
              <div key={s.n}>
                <Dial n={s.n} />
                <div className="min-w-0"><div className="text-[clamp(21px,1.600vw,31px)] leading-tight font-extrabold">{s.h}</div><div className="mt-0.5 text-[clamp(16px,1.100vw,21px)] leading-snug font-medium text-[#29465a]">{s.p}</div></div>
              </div>
            ))}
          </div>
          <div className="mt-2 flex w-full flex-col items-center gap-x-6 gap-y-1 min-[900px]:landscape:col-span-2 min-[900px]:landscape:flex-row min-[900px]:landscape:justify-center">
            <p className="dd-num m-0 rounded-[18px] bg-[#061c2c]/80 px-4 py-1 text-center text-[15px]">{YD_LEVELS.map((l) => `${l.label}: ${YD_WORDS[l.id].length}`).join(' • ')} {t('words', 'palabras')}</p>
            <MusicCredit title={TITLES.youdraw} className="w-fit max-w-full rounded-full bg-[#061c2c]/80 px-4 py-1 !opacity-100" />
          </div>
          {!relayConfigured() && <p className="mx-auto mt-3 w-fit rounded-2xl bg-[#061c2c]/80 px-4 py-3 text-center text-[15px] font-bold min-[900px]:landscape:col-span-2">{t('The live game server is not set up in this deployment (VITE_RELAY_URL).', 'El servidor de juego en vivo no está configurado en este despliegue (VITE_RELAY_URL).')}</p>}
        </div>
      </div>
    </div>
  );
}
