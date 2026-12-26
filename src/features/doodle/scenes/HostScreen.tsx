/* The host's screen: the game itself plus the console with the room controls. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward, X } from 'lucide-react';
import { MusicBtn } from '@/features/games/music';
import { t } from '@/features/classwars/i18n';
import { SPEEDS, type DoodleClient, type DoodleHost, type Speed } from '../game';
import { useSub } from '@/components/doodlelab/hooks';
import { band } from '@/components/doodlelab/music/band';
import { COUNT, sfx, useDoodleScore } from '../fx/sfx';
import { wipe } from '@/components/doodlelab/fx/overlay';
import { ConsoleScreen } from '@/components/doodlelab/ui/Console';
import { Btn } from '@/components/doodlelab/ui/kit';
import { ProjectorLobby } from './Lobby';
import { PlayScreen } from './Play';

/** Film-leader countdown before the first turn, on the hits of the music (long, long, short, go). It runs
    before the game starts, so nobody loses time. */
function Countdown({ onGo }: { onGo: () => void }) {
  const [n, setN] = useState(3);
  const go = useRef(onGo), over = useRef(false); go.current = onGo;
  const launch = (skip?: boolean) => { if (over.current) return; over.current = true; if (skip) sfx.countdown(performance.now(), true); go.current(); };
  useEffect(() => {
    sfx.countdown(performance.now());
    const ts = [setTimeout(() => setN(2), COUNT.two), setTimeout(() => setN(1), COUNT.one), setTimeout(() => launch(), COUNT.go)];
    return () => { ts.forEach(clearTimeout); if (!over.current) sfx.hush(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button type="button" data-testid="dd-countdown" onClick={() => launch(true)} className="absolute inset-0 z-50 grid cursor-pointer place-items-center border-0 bg-[#f4e9d3] text-[#0b2a3f]" aria-label={t('Start now', 'Empezar ya')}>
      <span key={n} className="dd-anim absolute inset-[-40%]" style={{ background: 'conic-gradient(#ee6c2b var(--dd-a),transparent 0)', animation: `dd-leader ${n === 1 ? 0.5 : 0.75}s linear both` }} />
      <span className="absolute inset-0" style={{ background: 'linear-gradient(#0b2a3f,#0b2a3f) 50% 0/4px 100% no-repeat,linear-gradient(#0b2a3f,#0b2a3f) 0 46%/100% 4px no-repeat' }} />
      <span className="relative grid mb-[8vh] h-[min(66vh,84vw)] w-[min(66vh,84vw)] place-items-center rounded-full bg-[#f4e9d3] shadow-[0_0_0_5px_#0b2a3f,0_0_0_calc(min(66vh,84vw)*.05)_#f4e9d3,0_0_0_calc(min(66vh,84vw)*.05+5px)_#0b2a3f]">
        <span key={n} className="dd-pop dd-num text-[min(48vh,60vw)] leading-none font-extrabold">{n}</span>
      </span>
      <span className="absolute bottom-[max(26px,5vh)] rounded-full bg-[#0b2a3f] px-6 py-2 text-[clamp(16px,1.500vw,28px)] font-bold text-[#f4e9d3]">{t('Everyone ready? Eyes on your phones!', '¿Listos? ¡Miren sus celulares!')}</span>
    </button>
  );
}

export function HostScreen({ host, me, onExit }: { host: DoodleHost; me: DoodleClient; onExit: () => void }) {
  useSub(host);
  useLayoutEffect(() => { wipe('iris', 700); }, []);
  const [speed, setSpeed] = useState<Speed>('normal');
  const [steps, setSteps] = useState(6);
  const [auto, setAuto] = useState(false);
  const [counting, setCounting] = useState(false);
  useDoodleScore(host, counting);
  const n = host.lobby.size;
  useEffect(() => {
    if (!auto || host.phase !== 'reveal') return;
    // on a beat of the music; the end of a story also waits for its fanfare
    const last = host.ri > 0 && host.ri === (host.chains[host.rc]?.items.length ?? 0) - 1;
    const tm = setTimeout(() => host.next(), band.next(2, last ? 6000 : 3600) - performance.now());
    return () => clearTimeout(tm);
  });
  const bar = (
    <>
      {host.phase !== 'lobby' && <span className="rounded-full bg-[#f4e9d3] px-4 py-1 text-[20px] font-extrabold tracking-[0.12em] text-[#0b2a3f]">{host.code}</span>}
      {host.phase === 'lobby' && (
        <>
          <div className="dd-seg" role="group" aria-label={t('Speed', 'Velocidad')}>
            {(Object.keys(SPEEDS) as Speed[]).map((s) => <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s === 'slow' ? t('Slow', 'Lento') : s === 'normal' ? 'Normal' : t('Fast', 'Rápido')}</button>)}
          </div>
          <label className="flex items-center gap-2.5 px-1 text-[16px] font-bold">
            {t('Rounds', 'Rondas')} <input type="range" min={2} max={10} value={steps} onChange={(e) => setSteps(Number(e.target.value))} className="h-8 w-24 accent-[#ee6c2b]" aria-label={t('Rounds', 'Rondas')} /> <span className="dd-num w-6 text-[19px]">{Math.min(steps, Math.max(2, n))}</span>
          </label>
          <Btn disabled={n < 2 || counting} onClick={() => setCounting(true)}><Play size={18} fill="currentColor" /> {t('Start', 'Empezar')} ({n})</Btn>
        </>
      )}
      {host.phase === 'play' && <span className="px-2 text-[17px] font-bold">{t('Round', 'Ronda')} {host.step + 1}/{host.steps}</span>}
      {host.phase === 'reveal' && (
        <>
          <Btn onClick={() => host.next()}><SkipForward size={19} fill="currentColor" /> {t('Next', 'Siguiente')}</Btn>
          <Btn tone="line" aria-pressed={auto} onClick={() => setAuto((a) => !a)}>{auto ? <Pause size={18} fill="currentColor" /> : <Play size={18} />} Auto</Btn>
        </>
      )}
      {host.phase === 'end' && <Btn onClick={() => host.again()}>{t('Play again', 'Jugar otra vez')}</Btn>}
      <span className="flex items-center gap-2">
        <MusicBtn className="!h-[46px] !w-[46px]" />
        <button type="button" onClick={() => { if (confirm(t('Close the room?', '¿Cerrar la sala?'))) onExit(); }} className="dd-round" aria-label={t('Close', 'Cerrar')} title={t('Close', 'Cerrar')}><X size={21} /></button>
      </span>
    </>
  );
  return (
    <ConsoleScreen bar={bar} testid="dd-console">
      {host.phase === 'lobby' && me.watch ? <ProjectorLobby host={host} /> : <PlayScreen client={me} code={host.code} host={host} />}
      {counting && <Countdown onGo={() => { setCounting(false); host.start(speed, steps); }} />}
    </ConsoleScreen>
  );
}
