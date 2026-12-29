/* Mission control: the projector while everyone writes or draws (also a newcomer's phone). */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { t } from '@/features/classwars/i18n';
import { kindOf, type DoodleClient, type DoodleHost } from '../game';
import { useCalm, useSub, useViewport, useWide } from '@/components/doodlelab/hooks';
import { sfx } from '../fx/sfx';
import { useSky } from '@/components/doodlelab/sky';
import { Capsule, DOODLES, TubePath } from '@/components/doodlelab/ui/Tube';
import { CrewGrid } from '@/components/doodlelab/ui/Crew';
import { Hull } from '../ui/Hull';
import { StepRail } from '../ui/steps';
import { AtomTimer } from '../ui/Timer';
import { Mascot } from '@/components/doodlelab/Mascot';

/** Every time somebody hands in, a capsule crosses the screen. */
function Post({ n }: { n: number }) {
  const calm = useCalm();
  const [runs, setRuns] = useState<number[]>([]);
  const was = useRef(n);
  useEffect(() => { if (n > was.current) { sfx.tube(); if (!calm) setRuns((r) => [...r, ...Array.from({ length: Math.min(4, n - was.current) }, (_, i) => performance.now() + i)]); } was.current = n; }, [n, calm]);
  return (
    <svg viewBox="0 0 1600 120" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-x-0 top-0 h-[11vh] w-full overflow-visible" aria-hidden>
      <TubePath d="M-40 56H1660" w={76} joints={[[170, 56, 0], [800, 56, 0], [1430, 56, 0]]}>
        {runs.map((k, i) => <motion.g key={k} initial={{ x: 1700 }} animate={{ x: -120 }} transition={{ duration: 1.3, ease: [0.5, 0, 0.6, 1], delay: i * 0.06 }} onAnimationComplete={() => setRuns((r) => r.filter((q) => q !== k))}><g transform="translate(0 56) scale(1.150)"><Capsule>{DOODLES[Math.floor(k) % DOODLES.length]}</Capsule></g></motion.g>)}
      </TubePath>
    </svg>
  );
}

export function Watching({ client, host }: { client: DoodleClient; host?: DoodleHost }) {
  useSub(host ?? null);
  const wide = useWide(), { w, h } = useViewport();
  useSky('lab');
  const players = client.players.filter((p) => !client.order.length || client.order.includes(p.peer));
  const kind = host && host.phase === 'play' ? kindOf(host.step) : null;
  const title = kind === 'write' ? t('Everyone is writing…', 'Todos están escribiendo…') : kind === 'draw' ? t('Everyone is drawing…', 'Todos están dibujando…') : kind === 'describe' ? t('Everyone is describing…', 'Todos están describiendo…') : t('Everyone is working…', 'Todos están trabajando…');
  const clock = wide ? Math.min(h * 0.36, w * 0.21) : 130;
  return (
    <div className="dd-page flex flex-col !pt-[13vh]" data-testid="dd-watching">
      <Post n={client.progress.length} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 min-[900px]:landscape:grid min-[900px]:landscape:grid-cols-[minmax(0,.72fr)_minmax(0,1.280fr)] min-[900px]:landscape:gap-[4.500vw] min-[900px]:landscape:px-[2vw]">
        <div className="flex flex-col items-center justify-center gap-[2.200vh] text-center">
          <div className="flex items-end justify-center gap-[1vw]">
            {host && kind && <AtomTimer key={host.step} endsAt={host.endsAt} kind={kind} size={clock} />}
            <Mascot pose={kind === 'write' ? 'think' : kind === 'describe' ? 'idle' : 'draw'} size={wide ? clock * 0.56 : 110} />
          </div>
          <h1 key={title} className="dd-h dd-rise m-0 text-[clamp(28px,3.200vw,62px)]">{title}</h1>
          {client.queued && <div className="dd-pop flex max-w-[24em] items-center gap-3 rounded-[22px] bg-[#f4e9d3] px-5 py-2.5 text-left text-[clamp(17px,1.300vw,24px)] leading-snug font-bold text-[#0b2a3f] shadow-[0_4px_0_#a8956c]" data-testid="dd-queued"><span className="dd-lamp on dd-anim shrink-0" style={{ animation: 'dd-blink 1.6s infinite' }} />{t(`You're in, ${client.name}! You play in the next round.`, `¡Estás dentro, ${client.name}! Juegas en la próxima ronda.`)}</div>}
          {host && kind && <div className="flex flex-col items-center gap-3"><StepRail step={host.step} steps={host.steps} compact={!wide} /><span className="text-[clamp(18px,1.500vw,30px)] font-semibold text-[#ffc18f]">{t('Round', 'Ronda')} {host.step + 1}/{host.steps}</span></div>}
        </div>
        <Hull className="min-h-[300px]" title={t('Capsules delivered', 'Cápsulas entregadas')} count={`${client.progress.length} / ${players.length}`}>
          <CrewGrid players={players} done={client.progress} max={250} className="flex-1" />
        </Hull>
      </div>
    </div>
  );
}
