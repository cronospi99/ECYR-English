/* Class Wars — the pop quiz: the match stops and the whole class answers the same question, on every
   phone and on the projector at once. */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { playMusic, setClock, sfx } from '../render/audio';
import { GameIcon } from './kit';
import { t } from '../i18n';
import { EXAM_GOAL } from '../game/day';

const TILE = [{ bg: '#d8343f', sh: '#9e1f2a' }, { bg: '#f07a1e', sh: '#b4520c' }, { bg: '#26a34a', sh: '#18712f' }, { bg: '#2f6fe0', sh: '#1d4aa3' }];

export function ExamOverlay({ q, o, a, until, ms, choice, answered, result, onPick }: {
  q: string; o: string[]; a: number; until: number; ms: number; choice: number;
  /** Projector: how many have answered, of how many. */
  answered?: [number, number];
  result: null | { right: number; total: number; prize: boolean }; onPick?: (i: number) => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => { sfx.go(); playMusic('exam'); const i = setInterval(() => tick((n) => n + 1), 200); return () => { clearInterval(i); playMusic('game'); }; }, []);
  useEffect(() => { if (!result) setClock(until - performance.now(), false, 'exam'); }); // the piece ends with the time
  useEffect(() => { if (result) { if (result.prize) sfx.end(); else sfx.box(); } }, [result]);
  useEffect(() => {
    if (!onPick) return;
    const k = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (i >= 0 && i < o.length) { e.preventDefault(); onPick(i); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onPick, o.length]);
  const left = Math.max(0, until - performance.now());
  const big = !onPick;
  const pct = result ? Math.round((result.right / Math.max(1, result.total)) * 100) : 0;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-50 flex flex-col bg-[#10153a]/97" role="dialog" aria-label={t('Pop quiz', 'Examen sorpresa')} onPointerDown={(e) => e.stopPropagation()}>
      <div className="flex shrink-0 items-center gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2 sm:px-6">
        <GameIcon k="clipboard" size={big ? 44 : 32} />
        <div className="min-w-0 flex-1">
          <div className={cn('cw-title leading-tight text-[#ffd23f]', big ? 'text-[34px]' : 'text-[22px]')}>{t('Pop quiz!', '¡Examen sorpresa!')}</div>
          <div className={cn('font-semibold text-white/75', big ? 'text-[18px]' : 'text-[12.5px]')}>{t(`One question for the whole class: if ${EXAM_GOAL * 100}% get it right, everybody gets a prize.`, `Una pregunta para toda la clase: si acierta el ${EXAM_GOAL * 100} %, hay premio para todos.`)}</div>
        </div>
        {!result && <div className={cn('rounded-2xl bg-black/30 px-4 py-1 font-black tabular-nums', big ? 'text-[34px]' : 'text-[22px]', left < 6000 && 'cw-pulse text-[#ff8a95]')}>{Math.ceil(left / 1000)}</div>}
        {answered && <div className="rounded-2xl bg-black/30 px-4 py-1 text-[24px] font-black tabular-nums">{answered[0]} / {answered[1]}</div>}
      </div>
      <div className="mx-4 h-2 shrink-0 overflow-hidden rounded-full bg-white/10 sm:mx-6"><div className="h-full rounded-full bg-[#ffd23f] transition-[width] duration-200" style={{ width: `${result ? 0 : (left / ms) * 100}%` }} /></div>
      <div className="mt-3 flex min-h-[24%] shrink-0 items-center justify-center bg-gradient-to-b from-[#3657e8] to-[#2a45c4] px-5 py-4 shadow-[0_6px_0_rgba(0,0,0,.25)]">
        <h2 className={cn('max-w-[1200px] text-center leading-tight font-extrabold text-white', big ? 'text-[clamp(30px,6vmin,64px)]' : 'text-[clamp(20px,4.2vmin,44px)]')}>{q}</h2>
      </div>
      <div className={cn('grid min-h-0 flex-1 gap-2 p-3 sm:gap-3 sm:p-4', o.length === 2 ? 'grid-cols-2' : o.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-1 grid-rows-4 sm:grid-cols-2 sm:grid-rows-2')}>
        {o.map((x, i) => (
          <button key={i} type="button" disabled={!onPick || choice >= 0 || !!result} onClick={() => onPick?.(i)}
            className={cn('relative flex min-h-[54px] items-center justify-center rounded-2xl px-4 text-center leading-tight font-extrabold text-white transition-[transform,opacity] duration-150', big ? 'text-[clamp(26px,4.6vmin,52px)]' : 'text-[clamp(17px,3.2vmin,34px)] active:translate-y-1',
              result ? i !== a && 'opacity-30' : choice >= 0 && choice !== i && 'opacity-35', !result && choice === i && 'ring-[5px] ring-white', result && i === a && 'ring-[6px] ring-white')}
            style={{ background: TILE[i % 4].bg, boxShadow: `0 6px 0 ${TILE[i % 4].sh}` }}>
            <span className="absolute top-2 left-3 text-[13px] font-black text-white/60">{i + 1}</span>
            {x}
            {result && i === a && <span className="absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-white text-[#26a34a]"><Check strokeWidth={4} /></span>}
            {result && choice === i && i !== a && <span className="absolute top-2 right-2 grid h-9 w-9 place-items-center rounded-full bg-white text-[#d8343f]"><X strokeWidth={4} /></span>}
          </button>
        ))}
      </div>
      <div className="shrink-0 px-4 pb-[max(14px,env(safe-area-inset-bottom))] text-center">
        {result ? (
          <motion.div initial={{ scale: 0.7 }} animate={{ scale: 1 }} className={cn('mx-auto w-max max-w-full rounded-2xl px-6 py-3 font-black', big ? 'text-[30px]' : 'text-[17px]', result.prize ? 'bg-[#26a34a] text-white' : 'bg-white/12 text-white')}>
            {t(`${result.right} of ${result.total} got it right (${pct}%)`, `Acertaron ${result.right} de ${result.total} (${pct} %)`)} · {result.prize ? t('Prize for everybody: energy and 2 keys!', '¡Premio para todos: energía y 2 llaves!') : t('Only the ones who got it right are paid.', 'Solo ganan quienes acertaron.')}
          </motion.div>
        ) : !big && <div className="text-[14px] font-bold text-white/65">{choice >= 0 ? t('Answer sent. Waiting for the class…', 'Respuesta enviada. Esperando a la clase…') : t('Read it well: you only have one try.', 'Léela bien: solo tienes un intento.')}</div>}
      </div>
    </motion.div>
  );
}
