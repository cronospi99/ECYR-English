import { useEffect } from 'react';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { AtomTimer } from '@/components/doodlelab/ui/AtomTimer';
import { isPhone, useMedia } from '@/components/doodlelab/hooks';
import { CHOOSE_SECS, SHEET_FLAT, SHEET_TALL, type PubPlayer, type YdClient } from '../game';

/** Everyone else (and the projector) while the drawer reads the three words. */
export function Choosing({ who, title }: { who: PubPlayer; title: string }) {
  return (
    <div className="yd-scene grid place-items-center" data-testid="yd-choosing">
      <div className="yd-dots" aria-hidden />
      <div className="relative flex max-w-[92cqw] flex-col items-center gap-[4cqmin] text-center">
        <div className="flex items-center gap-[4cqw]">
          <span className="dd-glass shrink-0 [&>svg]:h-[84%] [&>svg]:w-[84%]" style={{ ['--ps' as string]: 'min(34cqh,30cqw)' }}><PetFace av={who.av} size={120} /></span>
          <span className="flex gap-[2.200cqw]" aria-hidden>
            {[-5, 3, 8].map((r, i) => <span key={r} className="yd-mys h-[min(29cqh,24cqw)] w-[min(21cqh,17cqw)] text-[min(15cqh,12cqw)]" style={{ ['--r' as string]: `${r}deg`, ['--i' as string]: i }}>?</span>)}
          </span>
        </div>
        <div className="dd-h text-[min(8.500cqh,7cqw)] [overflow-wrap:anywhere]">{title}</div>
        <div className="text-[max(17px,min(4.600cqh,4cqw))] font-semibold text-[#ffd9a0]">{t('Get ready to guess!', '¡Prepárate para adivinar!')}</div>
      </div>
    </div>
  );
}

/** The drawer's phone: three words to choose from. */
export function PickWord({ client }: { client: YdClient }) {
  // the sheet that fits this phone is known before the drawing starts
  const flat = useMedia('(orientation: landscape)');
  useEffect(() => { if (isPhone()) client.setSheet(flat ? SHEET_FLAT : SHEET_TALL); }, [client, flat]);
  const C = ['#ee6c2b', '#6fc0d6', '#e6b454'];
  return (
    <div className="yd-scroll grid h-full w-full place-items-center">
      <div className="flex w-full max-w-[520px] flex-col items-center gap-4 px-2 py-4 text-center">
        <div className="dd-pop dd-h text-[clamp(33px,9.500vw,46px)] text-[#ffd9a0]">{t('Your turn to draw!', '¡Te toca dibujar!')}</div>
        <div className="flex items-center gap-4"><AtomTimer endsAt={client.endsAt} total={CHOOSE_SECS} size={76} hotAt={5} /><span className="text-[21px] font-bold">{t('Choose a word:', 'Elige una palabra:')}</span></div>
        <div className="grid w-full gap-4">
          {client.choices.map((w, i) => (
            <button key={w} type="button" className="yd-pick" style={{ ['--i' as string]: i, ['--c' as string]: C[i % 3] }} onClick={() => client.pick(i)}><span aria-hidden>{i + 1}</span><span>{w}</span></button>
          ))}
        </div>
        <div className="text-[16px] font-semibold text-[#cfe0e4]">{t('If you don’t choose, one is picked for you.', 'Si no eliges, se escoge una por ti.')}</div>
      </div>
    </div>
  );
}
