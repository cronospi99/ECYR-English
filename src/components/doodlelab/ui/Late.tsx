/* Joining late and playing longer, shared by Pass the Doodle and You Draw: the "Add players" card with the
   QR, the sign of who has just come aboard, the rounds dial of the console and, on the phone of somebody
   who comes back, the question "is this you?". */
import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Play, Plus, UserPlus } from 'lucide-react';
import { JoinQr } from '@/components/ui/JoinQr';
import { t } from '@/features/classwars/i18n';
import { Mascot } from '../Mascot';
import { useViewport, useWide } from '../hooks';
import { useSky } from '../sky';
import { Btn, FlapCode, Port, TvSet } from './kit';

/** Console button; on narrow screens only the icon stays. */
export function AddPlayersBtn({ onClick }: { onClick: () => void }) {
  const label = t('Add players', 'Agregar jugadores');
  return <Btn tone="line" onClick={onClick} aria-label={label} title={label} className="max-[1279px]:!w-[48px] max-[1279px]:!px-0"><UserPlus size={20} /><span className="max-[1279px]:hidden">{label}</span></Btn>;
}

export function AddPlayers({ path, code, note, onClose }: { path: '/doodle' | '/youdraw'; code: string; note: string; onClose: () => void }) {
  const { w, h } = useViewport(), wide = useWide();
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  const qr = wide ? Math.min(h * 0.5, w * 0.28) : Math.min(w * 0.56, h * 0.32);
  return (
    <div className="absolute inset-0 z-50 grid place-items-center overflow-y-auto bg-[#04121c]/80 p-3" onClick={onClose} role="dialog" aria-modal aria-label={t('Add players', 'Agregar jugadores')} data-testid="dd-add">
      {/* only fades: a transform or a clip here would trap the full-screen QR inside the card */}
      <div className="dd-panel dd-fade max-w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 bg-[#11506b] px-[clamp(16px,2vw,36px)] py-[clamp(8px,1.400vh,16px)] text-[#f4e9d3]"><UserPlus size={30} className="shrink-0" /><h2 className="dd-h m-0 text-[clamp(24px,2.300vw,44px)]">{t('Join the game!', '¡Únete al juego!')}</h2></div>
        <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
        <div className="flex flex-col items-center gap-[clamp(12px,2.200vw,44px)] p-[clamp(14px,2vw,38px)] min-[900px]:landscape:flex-row">
          <TvSet className="dd-fit w-fit shrink-0"><div className="p-[clamp(5px,.6vw,12px)]"><JoinQr path={`${path}/join`} code={code} size={qr} label={t('Show the QR full screen', 'Mostrar el QR en grande')} /></div></TvSet>
          <div className="flex max-w-[min(520px,82vw)] flex-col items-center gap-[clamp(10px,1.800vh,22px)] text-center min-[900px]:landscape:max-w-[34vw] min-[900px]:landscape:items-start min-[900px]:landscape:text-left">
            <div className="text-[clamp(18px,1.500vw,30px)] leading-snug font-semibold">{t('Scan the QR or go to', 'Escanea el QR o entra a')} <b className="font-extrabold text-[#9a3108]">{location.host}{path}</b></div>
            <FlapCode code={code} size={wide ? 'min(6vw,11vh)' : 50} />
            <div className="text-[clamp(16px,1.250vw,25px)] leading-snug font-medium text-[#29465a]">{note}</div>
            <div className="flex w-full items-end justify-center gap-4 min-[900px]:landscape:justify-between"><Btn big autoFocus onClick={onClose}><Check size={21} /> {t('Done', 'Listo')}</Btn>{wide && <Mascot pose="party" size={Math.min(130, h * 0.15)} />}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface Arrival { name: string; av: number; note: string }
/** Who has just come in, for a few seconds. Several at once share the sign. */
export function useArrivals() {
  const [list, setList] = useState<(Arrival & { id: number })[]>([]);
  const id = useRef(0), ts = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => ts.current.forEach(clearTimeout), []);
  const add = useRef((a: Arrival) => {
    const k = ++id.current;
    setList((l) => [...l, { ...a, id: k }]);
    ts.current.push(setTimeout(() => setList((l) => l.filter((x) => x.id !== k)), 4200));
  });
  return { list, add: add.current };
}
export function Arrivals({ list }: { list: (Arrival & { id: number })[] }) {
  if (!list.length) return null;
  const last = list[list.length - 1]!, more = list.length - 1;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[max(14px,2.400vh)] z-[45] flex justify-center px-3" role="status">
      <div key={last.id} className="dd-pop flex max-w-full items-center gap-3 rounded-full bg-[#f4e9d3] py-1.5 pr-6 pl-2 text-[#0b2a3f] shadow-[0_0_0_4px_#0b2a3f,0_0_0_8px_#d9a441,0_18px_36px_-8px_rgba(3,16,26,.85)]" data-testid="dd-arrival">
        <Port av={last.av} size={44} className="!w-auto [&_.dd-glass]:!mt-0" />
        <span className="min-w-0"><span className="block truncate text-[clamp(19px,1.500vw,30px)] leading-tight font-extrabold">{last.name}{more > 0 && ` +${more}`} {more > 0 ? t('joined!', '¡entraron!') : t('joined!', '¡entró!')}</span><span className="block text-[clamp(15px,1.050vw,21px)] leading-tight font-semibold text-[#9a3108]">{last.note}</span></span>
      </div>
    </div>
  );
}

/** "Round 3/8" with − and +. */
export function RoundDial({ now, of, min, max, onAdd }: { now: number; of: number; min: number; max: number; onAdd: (n: number) => void }) {
  return (
    <span className="flex items-center gap-1.5" role="group" aria-label={t('Rounds', 'Rondas')} data-testid="dd-rounds">
      <button type="button" className="dd-round" disabled={of <= min} onClick={() => onAdd(-1)} aria-label={t('One round less', 'Una ronda menos')} title={t('One round less', 'Una ronda menos')}><Minus size={20} strokeWidth={3} /></button>
      <span className="dd-num px-1 text-[17px] whitespace-nowrap">{t('Round', 'Ronda')} {now}/{of}</span>
      <button type="button" className="dd-round" disabled={of >= max} onClick={() => onAdd(1)} aria-label={t('Add a round', 'Agregar una ronda')} title={t('Add a round', 'Agregar una ronda')}><Plus size={21} strokeWidth={3} /></button>
    </span>
  );
}

/** At the end: how many rounds more, and go. */
export function MoreRounds({ disabled, onGo }: { disabled?: boolean; onGo: (n: number) => void }) {
  const [n, setN] = useState(3);
  return (
    <span className="flex items-center gap-1.5" role="group" aria-label={t('Add rounds', 'Agregar rondas')} data-testid="dd-more">
      <button type="button" className="dd-round" disabled={n <= 1} onClick={() => setN(n - 1)} aria-label={t('One round less', 'Una ronda menos')}><Minus size={20} strokeWidth={3} /></button>
      <span className="dd-num min-w-[5.6em] px-1 text-center text-[17px] whitespace-nowrap">+{n} {n === 1 ? t('round', 'ronda') : t('rounds', 'rondas')}</span>
      <button type="button" className="dd-round" disabled={n >= 20} onClick={() => setN(n + 1)} aria-label={t('One round more', 'Una ronda más')}><Plus size={21} strokeWidth={3} /></button>
      <Btn className="ml-1.5" disabled={disabled} onClick={() => onGo(n)}><Play size={18} fill="currentColor" /> {t('Keep playing', 'Seguir jugando')}</Btn>
    </span>
  );
}

/** Phone: somebody with this name dropped from the game a moment ago. */
export function SameSeat({ same, onAnswer }: { same: { name: string; av: number }; onAnswer: (me: boolean) => void }) {
  useSky('deep');
  return (
    <div className="dd-page grid place-items-center" data-testid="dd-same">
      <div className="dd-panel dd-unroll w-full max-w-[440px] overflow-hidden text-center">
        <div className="bg-[#11506b] px-5 py-4 text-[#f4e9d3]"><h1 className="dd-h m-0 text-[28px]">{t(`Welcome back, ${same.name}?`, `¿Volviste, ${same.name}?`)}</h1></div>
        <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
        <div className="grid justify-items-center gap-4 p-5">
          <Port av={same.av} name={same.name} size={104} />
          <p className="m-0 text-[18px] leading-snug font-semibold text-[#29465a]">{t(`A player called ${same.name} left this game a moment ago. Is it you?`, `Alguien llamado ${same.name} salió de esta partida hace poco. ¿Eres tú?`)}</p>
          <Btn big className="w-full" onClick={() => onAnswer(true)}>{t('Yes, it’s me', 'Sí, soy yo')}</Btn>
          <Btn tone="cream" className="w-full" onClick={() => onAnswer(false)}>{t('No, I’m someone else', 'No, soy otra persona')}</Btn>
        </div>
      </div>
    </div>
  );
}
