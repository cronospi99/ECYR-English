/* After "Done": the sheet rolls into a capsule, shoots up the tube, and this screen shows who is
   still working. "Edit" is there from the first moment. */
import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { Pencil } from 'lucide-react';
import { t } from '@/features/classwars/i18n';
import type { DoodleClient } from '../game';
import { useCalm, useLeft, useWide } from '@/components/doodlelab/hooks';
import { Capsule, Convoy, TubePath } from '@/components/doodlelab/ui/Tube';
import { CrewGrid } from '@/components/doodlelab/ui/Crew';
import { Btn } from '@/components/doodlelab/ui/kit';
import { AtomTimer } from '../ui/Timer';
import { Mascot } from '@/components/doodlelab/Mascot';

const T = 1.35;
/** The tube comes down, swallows the capsule with a recoil and goes back up. The mouth and the brass
    joints are drawn again in front, so the capsule really goes inside. */
function Chute({ front }: { front?: boolean }) {
  return (
    <motion.svg viewBox="0 0 160 400" className="absolute top-0 left-1/2 h-[46vh] overflow-visible" initial={{ x: '-50%', y: '-100%' }} animate={{ x: '-50%', y: ['-100%', '-6%', '-14%', '-14%', '-4%', '-16%', '-110%'] }} transition={{ duration: T, times: [0, 0.2, 0.28, 0.66, 0.76, 0.84, 1], ease: 'easeInOut' }}>
      {front
        ? [60, 230].map((y) => <g key={y}><rect x="18" y={y - 9} width="124" height="18" rx="5" fill="#d9a441" stroke="#0b2a3f" strokeWidth="4" /><path d={`M24 ${y - 3}h112`} stroke="#fff3cf" strokeWidth="3" /></g>)
        : <TubePath d="M80-300V350" w={112} />}
      {front && <><path d="M14 350h132l14 34q0 10-10 10H10q-10 0-10-10z" fill="#d9a441" stroke="#0b2a3f" strokeWidth="6" strokeLinejoin="round" /><path d="M24 361h100" stroke="#fff3cf" strokeWidth="5" strokeLinecap="round" /></>}
    </motion.svg>
  );
}
function SendOff({ v, icon, onEnd }: { v: string | null; icon: ReactNode; onEnd: () => void }) {
  const img = v?.startsWith('data:image');
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" data-testid="dd-sendoff" aria-hidden>
      <Chute />
      <div className="absolute inset-0 grid place-items-center">
        <motion.div className="col-start-1 row-start-1 overflow-hidden rounded-[14px] bg-[#fffbf2] p-2 text-[#0b2a3f] shadow-[0_18px_40px_-12px_rgba(3,16,26,.8)]" style={{ width: 'min(74vw,420px)' }}
          initial={{ scaleX: 1, scaleY: 1, y: 40, rotate: 0 }}
          animate={{ scaleX: [1, 1.05, 0.16, 0.12], scaleY: [1, 0.96, 0.62, 0.3], y: [40, 48, 60, 90], rotate: [0, -2, 5, 0], borderRadius: ['14px', '14px', '80px', '90px'], opacity: [1, 1, 1, 0] }}
          transition={{ duration: T * 0.42, times: [0, 0.25, 0.8, 1], ease: [0.5, 0, 0.3, 1] }}>
          {img ? <img src={v!} alt="" className="block max-h-[52dvh] w-full rounded-[10px] bg-white object-contain" /> : <div className="grid min-h-[130px] place-items-center px-4 py-6 text-center text-[24px] leading-tight font-bold">{v ? `“${v}”` : icon}</div>}
        </motion.div>
        <motion.svg viewBox="-60 -60 120 120" className="col-start-1 row-start-1 h-[190px] w-[190px] overflow-visible"
          initial={{ scaleX: 0, scaleY: 0, y: 90 }}
          animate={{ scaleX: [0, 0, 1.25, 1, 1.18, 0.78, 0.74], scaleY: [0, 0, 1.25, 1, 0.76, 1.45, 1.6], y: [90, 90, 90, 90, 112, -300, -900] }}
          transition={{ duration: T, times: [0, 0.27, 0.38, 0.48, 0.62, 0.79, 0.92], ease: 'easeInOut' }} onAnimationComplete={onEnd}>
          <g transform="rotate(-90) scale(1.200)"><Capsule /></g>
        </motion.svg>
      </div>
      <Chute front />
    </div>
  );
}

export function Waiting({ client, sent, icon }: { client: DoodleClient; sent: { v: string | null; n: number } | null; icon: ReactNode }) {
  const calm = useCalm(), wide = useWide();
  const [fly, setFly] = useState(!!sent && !calm);
  const crew = client.players.filter((p) => !client.order.length || client.order.includes(p.peer));
  const total = client.order.length || client.players.length, ready = client.progress.length;
  const missing = crew.filter((p) => !client.progress.includes(p.peer));
  const d = wide ? 'M-60 70H520C660 70 640 170 780 170H1660' : 'M-40 52H180C290 52 250 128 350 128H470';
  const show = (i: number) => ({ initial: sent && !calm ? { opacity: 0, y: 26 } : false as const, animate: { opacity: 1, y: 0 }, transition: { type: 'spring' as const, stiffness: 240, damping: 22, delay: 0.85 + i * 0.07 } });
  return (
    <div className="dd-waiting absolute inset-0 z-30 overflow-hidden" data-testid="dd-waiting">
      {fly && <SendOff v={sent!.v} icon={icon} onEnd={() => setFly(false)} />}
      <div className="dd-page flex flex-col items-center !pt-0">
        <motion.svg {...show(0)} viewBox={wide ? '0 0 1600 230' : '0 0 390 180'} preserveAspectRatio="xMidYMid slice" className="-mx-4 h-[21vh] w-[calc(100%+32px)] shrink-0 overflow-hidden" aria-hidden>
          <TubePath d={d} w={wide ? 74 : 56} joints={wide ? [[300, 70, 0], [1100, 170, 0]] : [[90, 52, 0], [352, 128, 0]]}><Convoy d={d} n={wide ? 6 : 3} dur={wide ? 13 : 6} calm={calm} scale={wide ? 1.05 : 0.8} /></TubePath>
        </motion.svg>
        <div className="flex w-full max-w-[860px] flex-1 flex-col items-center justify-center gap-3 text-center">
          <motion.div {...show(1)} className="flex items-center justify-center gap-4">
            <Mascot pose={missing.length ? 'idle' : 'party'} size={wide ? 150 : 104} />
            {client.task && <AtomTimer endsAt={client.task.endsAt} kind={client.task.kind} size={wide ? 132 : 104} />}
          </motion.div>
          <motion.h1 {...show(2)} className="dd-h m-0 text-[clamp(27px,2.600vw,42px)]">{t('Nice! Waiting for the others…', '¡Bien! Esperando a los demás…')}</motion.h1>
          <motion.div {...show(3)} className="text-[19px] leading-snug font-semibold text-[#ffc18f]" aria-live="polite">{ready} / {total} {t('ready', 'listos')}{missing.length > 0 && missing.length <= 3 && <span className="block text-[#f4e9d3]">{t('Still working', 'Aún trabajan')}: {missing.map((p) => p.name).join(', ')}</span>}</motion.div>
          <motion.div {...show(4)} className="w-full"><CrewGrid players={crew} done={client.progress} max={wide ? 104 : 78} className={wide ? 'h-[180px]' : 'h-[190px]'} /></motion.div>
        </div>
        <div className="relative z-20 h-[64px]"><CanEdit client={client} /></div>
      </div>
    </div>
  );
}

/** "Edit" button while there is still time to change the answer. */
function CanEdit({ client }: { client: DoodleClient }) {
  const left = useLeft(client.task?.endsAt ?? 0);
  if (left < 2) return null;
  return <Btn tone="cream" onClick={() => client.edit()}><Pencil size={18} /> {client.task?.kind === 'draw' ? t('Edit my drawing', 'Editar mi dibujo') : t('Edit my answer', 'Editar mi respuesta')}</Btn>;
}
