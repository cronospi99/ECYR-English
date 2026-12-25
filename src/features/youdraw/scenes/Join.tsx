import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { savedPet, storePet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { store } from '@/components/doodlelab/hooks';
import { Btn } from '@/components/doodlelab/ui/kit';
import { firstName, Identity, Pass } from '@/components/doodlelab/ui/Pass';

export function Join() {
  const { code: param } = useParams();
  const nav = useNavigate();
  const profile = useAuth((s) => s.profile);
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(() => firstName(profile?.full_name));
  const [av, setAv] = useState(savedPet);
  const ok = /^[A-Z0-9]{4,8}$/.test(code) && name.trim().length >= 2;
  const go = () => { if (!ok) return; store('dd:name', name.trim()); storePet(av); nav(`/youdraw/play/${code}`); };
  return (
    <Pass title={t('Join', 'Unirme')} pose="idle" back="/youdraw">
      <div className="grid gap-x-7 gap-y-4 p-5 landscape:min-[820px]:grid-cols-2">
        <div className="flex flex-col">
          <label htmlFor="yd-code" className="mb-1.5 text-[16px] font-bold">{t('Room code', 'Código de la sala')}</label>
          <input id="yd-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" onKeyDown={(e) => e.key === 'Enter' && go()} className="dd-field dd-codefield" />
          <Btn big className="mt-5 hidden w-full landscape:min-[820px]:mt-auto landscape:min-[820px]:flex" disabled={!ok} onClick={go}>{t('Join!', '¡Entrar!')}</Btn>
        </div>
        <Identity name={name} setName={setName} av={av} setAv={setAv} max={18} onEnter={go} autoFocus={!!param} className="yd-pet" />
        <Btn big className="w-full landscape:min-[820px]:hidden" disabled={!ok} onClick={go}>{t('Join!', '¡Entrar!')}</Btn>
      </div>
    </Pass>
  );
}
