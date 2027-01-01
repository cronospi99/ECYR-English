/* The big moment. Each step appears on the main set (sentences are typed, drawings develop from ink
   dots) while the step before stays beside it, joined by a tube. When a story ends, the first and the
   last screen face each other. The host sets the pace; this screen only follows what arrives. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import type { DoodleClient, Shown } from '../game';
import { useCalm, useWide } from '@/components/doodlelab/hooks';
import { confetti } from '@/components/doodlelab/fx/overlay';
import { HalftoneImage } from '../fx/Halftone';
import { band } from '@/components/doodlelab/music/band';
import { sfx } from '../fx/sfx';
import { useSky } from '@/components/doodlelab/sky';
import { Teletype, TvSet } from '@/components/doodlelab/ui/kit';
import { KIND, KindIcon } from '../ui/steps';
import { Capsule, TubePath } from '@/components/doodlelab/ui/Tube';
import { Mascot } from '@/components/doodlelab/Mascot';
import { Album } from './Album';
import { Hold } from '@/components/doodlelab/ui/Hold';

const size = (s: string): string => { const l = s.length; return `clamp(17px,${l < 24 ? 9.4 : l < 42 ? 8 : l < 66 ? 7 : l < 94 ? 6.2 : 5.5}cqw,15cqh)`; };

export function Shot({ it, play }: { it: Shown; play: boolean }) {
  if (it.kind === 'draw') return it.v
    ? <div className="absolute inset-0 bg-white p-[2%]"><HalftoneImage src={it.v} alt={t(`Drawing by ${it.by}`, `Dibujo de ${it.by}`)} play={play} /></div>
    : <div className="grid h-full place-items-center p-4 text-center text-[clamp(18px,6cqw,44px)] font-bold text-[#36525f]">{t('(no drawing)', '(sin dibujo)')}</div>;
  const s = it.v ?? t('(no answer)', '(sin respuesta)');
  return (
    <div className="grid h-full place-items-center px-[6%] py-[4%] text-center" style={{ backgroundImage: 'radial-gradient(rgba(17,80,107,.13) 1.500px,transparent 1.800px)', backgroundSize: '13px 13px' }}>
      <Teletype text={s} play={play && !!it.v} onKey={sfx.key} className={cn('dd-h block max-w-full [overflow-wrap:anywhere]', !it.v && 'text-[#36525f]')} style={{ fontSize: size(s), lineHeight: 1.1 }} />
    </div>
  );
}

function Plate({ it, small }: { it: Shown; small?: boolean }) {
  return (
    <div className={cn('dd-pop absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0b2a3f] py-1 pr-5 pl-1.5 font-bold whitespace-nowrap text-[#f4e9d3] shadow-[inset_0_0_0_2px_#d9a441,0_8px_18px_-6px_rgba(3,16,26,.8)]', small ? 'bottom-[-29px] text-[17px]' : 'bottom-[-40px] text-[clamp(18px,1.700vw,34px)]')} style={{ translate: '-50% 0', transform: 'none' }}>
      <PetFace av={it.byAv} size={small ? 34 : 54} /><span className="max-w-[9em] truncate">{it.by}</span><span className="font-medium text-[#ffc18f]">{t(...KIND[it.kind].verb)}</span>
    </div>
  );
}

function Rail({ items, of }: { items: Shown[]; of: number }) {
  return (
    <div className="flex items-center" aria-hidden>
      {Array.from({ length: of }, (_, i) => {
        const it = items.find((x) => x.i === i);
        return (
          <span key={i} className="flex items-center">
            {i > 0 && <span className="block h-[5px] w-[clamp(10px,1.300vw,30px)]" style={{ background: it ? '#d9a441' : 'rgba(244,233,211,.28)' }} />}
            <span className={cn('grid place-items-center rounded-full', it && 'dd-pop')} style={{ width: 'clamp(34px,3vw,58px)', aspectRatio: 1, background: it ? KIND[it.kind].color : 'transparent', color: it ? '#0b2a3f' : 'rgba(244,233,211,.65)', boxShadow: it ? '0 0 0 3px #f4e9d3' : 'inset 0 0 0 2.500px rgba(244,233,211,.4)' }}><KindIcon kind={i === 0 ? 'write' : i % 2 ? 'draw' : 'describe'} size="58%" /></span>
          </span>
        );
      })}
    </div>
  );
}

/** First sentence against the last screen of the chain. */
function Compare({ a, b, wide }: { a: Shown; b: Shown; wide: boolean }) {
  useEffect(() => { confetti(); sfx.finale(); }, []);
  const set = (it: Shown, label: string, from: number, i: number) => (
    <motion.div className="flex min-h-0 min-w-0 flex-1 flex-col" initial={{ x: wide ? from : 0, y: wide ? 0 : from * 0.4, rotate: from > 0 ? 5 : -5, opacity: 0 }} animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 17, delay: i * 0.12 }}>
      <div className="mb-2 self-center rounded-full bg-[#ee6c2b] px-6 py-1 text-[clamp(20px,2.100vw,42px)] leading-tight font-extrabold text-[#1c0d04]">{label}</div>
      <div className="relative min-h-0 flex-1"><TvSet className="h-full"><Shot it={it} play={false} /></TvSet><Plate it={it} small={!wide} /></div>
    </motion.div>
  );
  return (
    <div className={cn('relative flex min-h-0 flex-1 items-stretch overflow-x-clip pb-12', wide ? '-mx-[2.200vw] gap-[5vw] px-[2.200vw]' : '-mx-4 flex-col gap-9 px-4')} data-testid="dd-compare">
      {set(a, t('It started as…', 'Empezó así…'), -260, 0)}
      {wide && <motion.div className="absolute top-1/2 left-1/2 z-20 w-[clamp(90px,9.500vw,180px)]" style={{ x: '-50%', y: '-50%' }} initial={{ scale: 0, rotate: -160 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 13, delay: 0.35 }}><Atom /></motion.div>}
      {set(b, t('…and ended like this!', '…¡y terminó así!'), 260, 1)}
    </div>
  );
}
function Atom() {
  return (
    <svg viewBox="-60 -60 120 120" className="block w-full overflow-visible" aria-hidden>
      <circle r="52" fill="#0b2a3f" stroke="#d9a441" strokeWidth="4" />
      <g className="dd-spin" style={{ animationDuration: '9s' }}><circle r="44" fill="none" />{[0, 60, 120].map((r) => <g key={r} transform={`rotate(${r})`}><ellipse rx="42" ry="14" fill="none" stroke="#4fa9c4" strokeWidth="3" /><circle cx="42" r="5" fill="#f4e9d3" /></g>)}</g>
      <circle r="21" fill="#ee6c2b" /><path d="M-10-5l7-7M-10-5l7 7M-10-5H10M10 7l-7-7M10 7l-7 7M10 7h-20" stroke="#1c0d04" strokeWidth="4" strokeLinecap="round" fill="none" transform="translate(0 -1)" />
    </svg>
  );
}

export function Reveal({ client }: { client: DoodleClient }) {
  useSky('deep');
  const wide = useWide(), calm = useCalm();
  const end = client.phase === 'end';
  const last = client.album[client.album.length - 1];
  const items = last ? client.album.filter((a) => a.c === last.c).sort((a, b) => a.i - b.i) : [];
  const id = last ? `${last.c}-${last.i}` : '';
  const [cmp, setCmp] = useState('');
  const first = items[0]?.i === 0 ? items[0] : null;
  const closing = !!last && !!first && last.i === last.of - 1 && last.i > 0;
  useEffect(() => {
    if (end || !last) return;
    if (last.i > 0) sfx.hush(); // the host skipped ahead of a fanfare
    if (last.kind === 'draw') sfx.print();
    if (!closing) return;
    const tm = setTimeout(() => setCmp(id), band.next(1, 1900) - performance.now());
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, end]);
  const fin = useRef(false);
  useEffect(() => { if (end && last && !fin.current) { fin.current = true; confetti(); } }, [end, last]);
  if (!last) return <Hold pose={end ? 'party' : 'fly'} text={end ? t('Mission complete!', '¡Misión cumplida!') : t('Getting the album ready…', 'Preparando el álbum…')} sub={end ? t('Look at the big screen for the album.', 'Mira el álbum en la pantalla grande.') : undefined} />;
  if (end) return <Album client={client} />;
  const prev = items.find((x) => x.i === last.i - 1);
  const comparing = cmp === id && !!first;
  const older = items.filter((x) => x.i < last.i).reverse();
  return (
    <div className="dd-page flex flex-col min-[900px]:!px-[2.200vw]" data-testid="dd-reveal">
      <header className="flex items-center gap-3 pb-2 min-[900px]:pb-[1.400vh]">
        <Mascot pose={comparing ? 'party' : 'idle'} size={wide ? 92 : 58} className={cn('shrink-0', comparing && 'mt-3 -mb-3')} />
        <div className="min-w-0 flex-1">
          <h1 className="dd-h m-0 truncate pb-1 text-[clamp(25px,3vw,58px)]">{t(`${last.owner}'s story`, `La historia de ${last.owner}`)}</h1>
          <div className="text-[clamp(16px,1.300vw,25px)] font-semibold text-[#ffc18f]">{t('Story', 'Historia')} {last.c + 1}/{last.n}</div>
        </div>
        {wide && <Rail items={items} of={last.of} />}
      </header>
      {comparing ? <Compare a={first} b={last} wide={wide} /> : wide ? (
        <div className="flex min-h-0 flex-1 items-center justify-center pb-12">
          <AnimatePresence mode="popLayout" initial={false}>
            {prev && (
              <motion.div key={`p${id}`} className="relative h-[52%] w-[29%] shrink-0" initial={{ x: '70%', scale: 1.7, opacity: 0.4 }} animate={{ x: 0, scale: 1, opacity: 1 }} exit={{ x: '-60%', opacity: 0, transition: { duration: 0.18 } }} transition={{ type: 'spring', stiffness: 170, damping: 21 }}>
                <TvSet className="h-full"><Shot it={prev} play={false} /></TvSet><Plate it={prev} small />
              </motion.div>
            )}
          </AnimatePresence>
          {prev && (
            <svg key={`t${id}`} viewBox="0 0 120 120" className="w-[6.500vw] shrink-0 overflow-visible" aria-hidden>
              <TubePath d="M-14 60H134" w={62} joints={[[4, 60, 0], [116, 60, 0]]}>{!calm && <motion.g initial={{ x: -60 }} animate={{ x: 190 }} transition={{ duration: 0.55, ease: [0.5, 0, 0.7, 1] }}><g transform="translate(0 60) scale(.8)"><Capsule color={KIND[prev.kind].color} /></g></motion.g>}</TubePath>
            </svg>
          )}
          <motion.div key={id} className="relative h-full min-w-0" style={{ width: prev ? '62%' : '74%' } as CSSProperties} initial={{ scale: 0.86, y: 40, rotate: 1.5 }} animate={{ scale: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 210, damping: 17 }}>
            <TvSet side className="h-full"><Shot it={last} play /></TvSet><Plate it={last} />
          </motion.div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <motion.div key={id} className="relative mx-auto aspect-[4/3.150] w-full max-w-[640px]" initial={{ scale: 0.88, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 230, damping: 17 }}>
            <TvSet className="h-full"><Shot it={last} play /></TvSet><Plate it={last} small />
          </motion.div>
          <div className="mx-auto mt-12 flex w-full max-w-[640px] flex-col">
            {older.map((it) => (
              <motion.div key={`${it.c}-${it.i}`} layout initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
                <span className="mx-auto block h-5 w-[14px] border-x-[3px] border-[#0b2a3f] bg-[#8fcbd8]" aria-hidden />
                <div className="dd-panel flex items-center gap-3 !rounded-[20px] p-2.5">
                  <PetFace av={it.byAv} size={44} />
                  <div className="min-w-0 flex-1"><div className="text-[15px] font-semibold text-[#29465a]">{it.by} {t(...KIND[it.kind].verb)}</div>{it.kind !== 'draw' && <div className="text-[18px] leading-tight font-bold [overflow-wrap:anywhere]">{it.v ?? t('(no answer)', '(sin respuesta)')}</div>}</div>
                  {it.kind === 'draw' && (it.v ? <img src={it.v} alt={t(`Drawing by ${it.by}`, `Dibujo de ${it.by}`)} className="h-[84px] rounded-[12px] bg-white" /> : <span className="pr-2 text-[16px] font-bold">{t('(no drawing)', '(sin dibujo)')}</span>)}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
