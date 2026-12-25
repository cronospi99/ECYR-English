/* The forms of the studio: a cream card with a petrol header, and the "who are you" block. */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PetMaker } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { savedName } from '../hooks';
import { Mascot, type Pose } from '../Mascot';

export function Pass({ title, pose, back, children }: { title: string; pose: Pose; back: string; children: ReactNode }) {
  return (
    <div className="dd-page grid place-items-center">
      <div className="dd-panel dd-unroll my-auto w-full max-w-[440px] landscape:min-[820px]:max-w-[860px]">
        <div className="relative flex items-end gap-3 overflow-hidden rounded-t-[30px] bg-[#11506b] px-5 pt-4 text-[#f4e9d3]" style={{ backgroundImage: 'radial-gradient(rgba(207,233,236,.22) 1.600px,transparent 1.900px)', backgroundSize: '11px 11px' }}>
          <Link to={back} className="dd-round mb-4" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
          <h1 className="dd-h m-0 mb-4 flex-1 text-[34px]">{title}</h1>
          <div className="-mb-7 shrink-0"><Mascot pose={pose} size={112} /></div>
        </div>
        <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
        {children}
      </div>
    </div>
  );
}

export function Identity({ name, setName, av, setAv, max = 20, onEnter, autoFocus, className }: { name: string; setName: (s: string) => void; av: number; setAv: (n: number) => void; max?: number; onEnter?: () => void; autoFocus?: boolean; className?: string }) {
  return (
    <div className="flex flex-col gap-3">
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, max))} placeholder={t('Your name', 'Tu nombre')} aria-label={t('Your name', 'Tu nombre')} className="dd-field" autoFocus={autoFocus} onKeyDown={onEnter && ((e) => { if (e.key === 'Enter') onEnter(); })} />
      <div className={cn('dd-in dd-pet', className)}><PetMaker av={av} onChange={setAv} dark /></div>
    </div>
  );
}
export const firstName = (full?: string | null) => savedName() || (full ?? '').split(' ')[0] || '';
