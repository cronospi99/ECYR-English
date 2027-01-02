import { useEffect, useRef, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { relayConfigured } from '@/lib/relay';
import { TITLES } from '@/components/doodlelab/music/band';
import { CoverSound } from '@/components/doodlelab/ui/CoverSound';
import { MusicCredit } from '@/features/games/music';
import { t } from '@/features/classwars/i18n';
import { useCalm, useMedia, useWide } from '@/components/doodlelab/hooks';
import { LangSeg } from '@/components/doodlelab/ui/kit';
import { KIND, KindIcon } from '../ui/steps';
import { Logo } from '../ui/Logo';
import { Mascot, PencilRocket } from '@/components/doodlelab/Mascot';
import { Convoy, TubePath } from '@/components/doodlelab/ui/Tube';
import { CityLayer } from './Skyline';

function Planet() {
  return (
    <svg viewBox="-260 -200 520 400" className="block h-full w-full overflow-visible" aria-hidden>
      <defs>
        <clipPath id="dd-pl"><circle r="140" /></clipPath>
        <radialGradient id="dd-pg" cx=".3" cy=".25" r=".95"><stop offset="0" stopColor="#fff6e2" /><stop offset=".55" stopColor="#f0d9ac" /><stop offset="1" stopColor="#d98d4e" /></radialGradient>
        <pattern id="dd-pd" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="5.500" cy="5.500" r="3.200" fill="#b63a1e" /></pattern>
        <pattern id="dd-ps" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><circle cx="5.500" cy="5.500" r="1.900" fill="#b63a1e" /></pattern>
      </defs>
      <g transform="rotate(-20)" fill="none"><path d="M-232 0A232 62 0 0 1 232 0" stroke="#9cc9d3" strokeWidth="17" /><path d="M-207 0A207 52 0 0 1 207 0" stroke="#c9582a" strokeWidth="5" /></g>
      <circle r="140" fill="url(#dd-pg)" />
      <g clipPath="url(#dd-pl)">
        <path d="M-150-70q80 34 150 6t150 8v30q-80-26-150-4t-150-8zM-150 30q90-22 160 6t150-12v22q-80 28-150 4t-160 4z" fill="#ee9b62" opacity=".6" />
        <path d="M60-150a190 190 0 0 1-60 300h160v-300z" fill="url(#dd-ps)" opacity=".6" /><path d="M118-150a230 230 0 0 1-90 310h140v-310z" fill="url(#dd-pd)" opacity=".5" />
      </g>
      <g transform="rotate(-20)" fill="none"><path d="M-232 0A232 62 0 0 0 232 0" stroke="#cfe9ec" strokeWidth="17" strokeLinecap="round" /><path d="M-207 0A207 52 0 0 0 207 0" stroke="#ee6c2b" strokeWidth="5" strokeLinecap="round" /></g>
    </svg>
  );
}

/** Three small screens that show the turn: typing, drawing, describing. */
function MiniScreen({ kind }: { kind: 'write' | 'draw' | 'describe' }) {
  let art: ReactNode;
  if (kind === 'write') art = <g fill="none" stroke="#0b2a3f" strokeWidth="6" strokeLinecap="round">{[24, 40, 56].map((y, i) => <path key={y} className="dd-anim" d={`M18 ${y}h${[82, 66, 40][i]}`} strokeDasharray="90" style={{ ['--l' as string]: 90, animation: `dd-pen 4.5s cubic-bezier(.3,0,.2,1) ${i * 0.55}s infinite` }} />)}<rect className="dd-anim" x="72" y="48" width="10" height="15" fill="#ee6c2b" stroke="none" style={{ animation: 'dd-blink 1s infinite' }} /></g>;
  else if (kind === 'draw') art = <g fill="none" strokeWidth="5.500" strokeLinecap="round" strokeLinejoin="round"><path className="dd-anim" d="M34 62V30l12 9h28l12-9v32q-26 14-52 0z" stroke="#0b2a3f" strokeDasharray="220" style={{ ['--l' as string]: 220, animation: 'dd-pen 5s ease-in-out infinite' }} /><path className="dd-anim" d="M48 50v2M72 50v2M55 59q5 5 10 0" stroke="#ee6c2b" strokeDasharray="60" style={{ ['--l' as string]: 60, animation: 'dd-pen 5s ease-in-out infinite' }} /></g>;
  else art = <g><path d="M34 62V30l12 9h12l12-9v32q-18 12-36 0z" fill="#f3b48a" stroke="#0b2a3f" strokeWidth="4.500" strokeLinejoin="round" transform="translate(-14 4) scale(.9)" /><g className="dd-anim" style={{ animation: 'dd-drift 2.6s ease-in-out infinite' }}><path d="M66 14h36q8 0 8 8v16q0 8-8 8H86l-12 10 2-10H66q-8 0-8-8V22q0-8 8-8z" fill="#ee6c2b" stroke="#0b2a3f" strokeWidth="4" strokeLinejoin="round" /><path d="M68 26h30M68 35h18" stroke="#fff8e8" strokeWidth="4.500" strokeLinecap="round" /></g></g>;
  return (
    <span className="dd-tv-screen block shrink-0" style={{ flex: 'none', width: 'clamp(96px,8.500vw,150px)', aspectRatio: '4/3', borderRadius: '18px/22px', margin: 5, boxShadow: '0 0 0 3px #0b2a3f,0 0 0 5px #d9a441' }}><svg viewBox="0 0 120 90" className="block h-full w-full" aria-hidden>{art}</svg></span>
  );
}

const PATH_W = 'M1700 330C1530 330 1510 590 1290 612S1010 500 860 590S750 786 610 790H-80';
const PATH_T = 'M900 40C690 40 770 250 540 258S260 120 -80 190';
const PATH_M = 'M470 96C330 96 400 224 250 236S70 150 -60 190';

export function Home() {
  const nav = useNavigate();
  const calm = useCalm(), wide = useWide(), tab = useMedia('(min-width: 640px)'), fine = useMedia('(pointer: fine)');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm || !fine) return;
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
    const step = () => {
      x += (tx - x) * 0.09; y += (ty - y) * 0.09;
      ref.current?.style.setProperty('--px', x.toFixed(3)); ref.current?.style.setProperty('--py', y.toFixed(3));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const mv = (e: PointerEvent) => { tx = (e.clientX / innerWidth - 0.5) * -2; ty = (e.clientY / innerHeight - 0.5) * -2; if (!raf) raf = requestAnimationFrame(step); };
    addEventListener('pointermove', mv, { passive: true });
    return () => { removeEventListener('pointermove', mv); cancelAnimationFrame(raf); };
  }, [calm, fine]);
  const par = (k: number, ky = k * 0.4) => ({ transform: `translate3d(calc(var(--px,0)*${k}px),calc(var(--py,0)*${ky}px),0)` });
  const steps = [
    { k: 'write' as const, h: t('Write', 'Escribe'), p: t('A funny sentence in English.', 'Una frase divertida en inglés.') },
    { k: 'draw' as const, h: t('Draw', 'Dibuja'), p: t('Draw the sentence you get.', 'Dibuja la frase que te llega.') },
    { k: 'describe' as const, h: t('Describe', 'Describe'), p: t('Say in English what the drawing shows.', 'Di en inglés qué muestra el dibujo.') },
  ];
  return (
    <div ref={ref} className="relative h-full overflow-hidden">
      {/* scenery, back to front */}
      {wide && <div className="dd-layer" style={par(7)}><div className="absolute top-[8%] right-[7%] h-[58vh] w-[42vw]"><Planet /></div></div>}
      <div className="dd-layer" style={par(10)}><div className="absolute inset-x-[-3%] bottom-0" style={{ height: wide ? '56%' : '30%' }}><CityLayer n={0} /></div></div>
      <div className="dd-layer" style={par(18)}>
        <div className="absolute inset-x-[-3%]" style={{ bottom: wide ? '6%' : 0, height: wide ? '46%' : '26%' }}><CityLayer n={1} /></div>
        {wide && (
          <svg viewBox="0 0 400 600" className="absolute overflow-visible" style={{ right: '0.5%', top: '5%', height: '72vh', aspectRatio: '2/3' }} aria-hidden>
            <path className="dd-anim" d="M-60 640C120 620 330 520 318 214" fill="none" stroke="#f4e9d3" strokeWidth="15" strokeLinecap="round" strokeDasharray="760" style={{ ['--l' as string]: 760, animation: 'dd-pen 2.2s cubic-bezier(.3,0,.2,1) .5s both' }} />
            <path d="M-50 654C140 632 352 528 338 230" fill="none" stroke="#ee6c2b" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 17" />
            <g className="dd-drift"><g className="pio fly"><g transform="translate(314 122) rotate(-4) scale(1.150)"><PencilRocket flame /></g></g></g>
          </svg>
        )}
      </div>
      <div className="dd-layer" style={par(26)}>
        <div className="absolute inset-x-[-4%] border-[#0b2a3f]" style={{ bottom: 0, height: wide ? '44%' : '22%', borderBottomWidth: wide ? '11vh' : 0, borderBottomStyle: 'solid' }}><CityLayer n={2} calm={calm} /></div>
        {wide && (
          <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
            <TubePath d={PATH_W} w={48} joints={[[1290, 612, 168], [860, 590, 143]]}><Convoy d={PATH_W} n={5} dur={13} calm={calm} scale={0.66} /></TubePath>
          </svg>
        )}
      </div>

      <div className="dd-page">
        <div className="dd-home">
          <div className="top flex w-full items-center justify-between">
            <Link to="/games" data-quiet className="dd-round" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
            <span className="flex items-center gap-2.5"><CoverSound /><LangSeg /></span>
          </div>
          <div className="flex w-full flex-col items-center gap-[clamp(10px,2vh,24px)] self-center lg:items-start">
            <h1 className="m-0 w-full"><Logo className="mx-auto block h-auto w-[min(100%,calc(48vh*2.33))] max-w-[420px] min-[900px]:mx-0 min-[900px]:max-w-[860px]" /></h1>
            <p className="dd-rise m-0 max-w-[34ch] text-center font-semibold text-[clamp(18px,1.550vw,30px)] leading-snug min-[900px]:max-w-[40ch] min-[900px]:text-left" style={{ ['--i' as string]: 7, textShadow: '0 2px 14px rgba(6,28,44,.75)' }}>{t('Write a sentence in English, draw what you read, describe what you see… and laugh at how the story changes!', 'Escribe una frase en inglés, dibuja lo que lees, describe lo que ves… ¡y ríete de cómo cambia la historia!')}</p>
            {!wide && (
              <div className="relative -mx-4 h-[228px] w-[calc(100%+32px)] overflow-x-clip sm:h-[300px]">
                <div className="absolute top-0 -right-6 h-[215px] w-[270px] sm:right-[6%] sm:h-[250px] sm:w-[330px]"><Planet /></div>
                <svg viewBox={tab ? '0 0 820 300' : '0 0 390 290'} className="absolute inset-0 h-full w-full overflow-visible" preserveAspectRatio="xMidYMid slice" aria-hidden>
                  <TubePath d={tab ? PATH_T : PATH_M} w={54} joints={tab ? [[752, 112, 118], [540, 258, 176]] : [[374, 128, 122], [250, 236, 178]]}><Convoy d={tab ? PATH_T : PATH_M} n={tab ? 5 : 3} dur={tab ? 13 : 8} calm={calm} scale={0.74} /></TubePath>
                </svg>
                <div className="absolute inset-x-0 top-0 grid -translate-x-10 place-items-center"><Mascot pose="fly" size={tab ? 262 : 186} /></div>
              </div>
            )}
            <div className="dd-rise flex w-full max-w-[560px] flex-col gap-4 sm:flex-row min-[900px]:max-w-none" style={{ ['--i' as string]: 9 }}>
              <button type="button" className="dd-btn dd-btn-go dd-btn-lg flex-1 min-[900px]:flex-none" onClick={() => nav('/doodle/create')}>{t('Create room', 'Crear sala')}</button>
              <button data-quiet type="button" className="dd-btn dd-btn-cream dd-btn-lg flex-1 min-[900px]:flex-none" onClick={() => nav('/doodle/join')}>{t('Join with a code', 'Unirme con código')}</button>
            </div>
          </div>
          {wide && <div className="relative grid place-items-center" style={par(-9)}><Mascot pose="fly" size={Math.min(innerWidth * 0.24, innerHeight * 0.42)} /></div>}
          <div className="dd-steps mt-4">
            {steps.map((s, i) => (
              <div key={s.k} className="dd-panel dd-rise flex items-center gap-[clamp(12px,1.200vw,22px)] p-[clamp(10px,.9vw,18px)]" style={{ ['--i' as string]: 11 + i }}>
                <MiniScreen kind={s.k} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[clamp(21px,1.700vw,33px)] leading-none font-extrabold"><span className="grid h-[1.45em] w-[1.45em] place-items-center rounded-full" style={{ background: KIND[s.k].color }}><KindIcon kind={s.k} size={20} /></span>{s.h}</div>
                  <div className="mt-1.5 text-[clamp(16px,1.150vw,22px)] leading-snug font-medium text-[#29465a]">{s.p}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="w-full min-[900px]:col-span-2">
            <MusicCredit title={TITLES.doodle} className="mx-auto mt-3 w-fit max-w-full rounded-full bg-[#061c2c]/75 px-4 py-1 !opacity-100" />
            {!relayConfigured() && <p className="mx-auto mt-3 w-fit rounded-2xl bg-[#061c2c]/80 px-4 py-3 text-center text-[14px] font-bold">{t('The live game server is not set up in this deployment (VITE_RELAY_URL).', 'El servidor de juego en vivo no está configurado en este despliegue (VITE_RELAY_URL).')}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
