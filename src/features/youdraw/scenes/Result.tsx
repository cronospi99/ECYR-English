/* End of a round: the word flips in over a print of the drawing, with who got it and the points. On the
   projector the scoreboard beside it has everybody, so here only the fastest four. */
import { Pencil } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { useLeft, useViewport } from '@/components/doodlelab/hooks';
import { SHEETS, sheetRatio, type Ink, type PubPlayer } from '../game';
import { InkCanvas } from '../draw/InkCanvas';
import { FlapWord } from '../ui/Word';

function Chip({ p, gain, drew, me }: { p: PubPlayer; gain: number; drew?: boolean; me?: boolean }) {
  return (
    <div className={cn('yd-chip flex min-w-0 items-center gap-2 rounded-[14px] px-2.5 py-1 text-left font-bold', drew ? 'bg-[#0f4158] shadow-[inset_0_0_0_2.5px_#ee6c2b]' : 'bg-[#f4e9d3] text-[#0b2a3f]', me && 'outline-3 outline-offset-2 outline-[#d9a441]')}>
      <span className="shrink-0 [&>svg]:h-[1.700em] [&>svg]:w-[1.700em]"><PetFace av={p.av} size={36} /></span>
      <span className="min-w-0 flex-1 truncate">{p.name} {drew && <Pencil size="0.8em" className="inline" />}</span>
      <span className={cn('dd-num', drew ? 'text-[#ffc18f]' : 'text-[#9a3108]')}>+{gain}</span>
    </div>
  );
}

export function Result({ ink, sheet = 0, players, drawer, drawerGain, word, endsAt, me }: { ink: Ink; sheet?: number; players: PubPlayer[]; drawer: string | null; drawerGain: number; word: string | null; endsAt: number; me?: string }) {
  const left = useLeft(endsAt), { w } = useViewport();
  const gs = players.filter((p) => p.guessed).sort((a, b) => b.gain - a.gain), dr = players.find((p) => p.peer === drawer);
  const max = Math.max(46, Math.min(96, w * (w < 1000 ? 0.07 : 0.046)));
  return (
    <div className="yd-scene" data-testid="yd-result">
      <div className="yd-dots" aria-hidden />
      <div className="yd-res yd-scroll">
        <div className="w-full min-w-0 [grid-area:w]">
          <div className="mb-[max(6px,1.200cqmin)] text-[max(18px,min(3.400cqw,34px))] leading-tight font-bold">{t('The word was', 'La palabra era')}</div>
          <FlapWord mask={word ?? ''} max={max} height={max * 2.8} count={false} />
        </div>
        <div className="yd-photo" style={{ ['--ph' as string]: (word ?? '').length > 14 ? '42cqh' : '54cqh', ...(sheet ? { ['--ar' as string]: sheetRatio(sheet) } : {}) }}><InkCanvas ink={ink} sheet={SHEETS[sheet]} /></div>
        <div className="flex w-full min-w-0 flex-col items-center gap-[max(9px,2cqmin)] text-[max(17px,min(3cqw,29px))] [grid-area:l]">
          <div className={cn('text-[1.100em] leading-tight font-extrabold', gs.length ? 'text-[#ffd9a0]' : 'text-[#ffc18f]')}>{gs.length ? t(`${gs.length} guessed it`, `${gs.length} la adivinaron`) : t('Nobody guessed it', 'Nadie la adivinó')}</div>
          <div className="grid w-full max-w-[680px] grid-cols-[repeat(auto-fit,minmax(min(100%,11.500em),1fr))] gap-2">
            {dr && <Chip p={dr} gain={drawerGain} drew me={dr.peer === me} />}
            {gs.slice(0, me ? 9 : 4).map((p) => <Chip key={p.peer} p={p} gain={p.gain} me={p.peer === me} />)}
          </div>
          {endsAt > 0 && <div className="dd-num text-[.88em] text-[#cfe0e4]">{t('Next round in', 'Siguiente ronda en')} {left}s</div>}
        </div>
      </div>
    </div>
  );
}
