/* Crew paperwork: the boarding pass (join) and the flight plan (create). */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { makeCode, makeId, relayConfigured } from '@/lib/relay';
import { savedPet, storePet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { DoodleClient, DoodleHost } from '../game';
import { store } from '@/components/doodlelab/hooks';
import { Mascot } from '@/components/doodlelab/Mascot';
import { Btn } from '@/components/doodlelab/ui/kit';
import { firstName, Identity, Pass } from '@/components/doodlelab/ui/Pass';
import { HostScreen } from './HostScreen';

export function Join() {
  const { code: param } = useParams();
  const nav = useNavigate();
  const profile = useAuth((s) => s.profile);
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(() => firstName(profile?.full_name));
  const [av, setAv] = useState(savedPet);
  const ok = /^[A-Z0-9]{4,8}$/.test(code) && name.trim().length >= 2;
  const go = () => { if (!ok) return; store('dd:name', name.trim()); storePet(av); nav(`/doodle/play/${code}`); };
  return (
    <Pass back="/doodle" title={t('Join', 'Unirme')} pose="idle">
      <div className="grid gap-x-7 gap-y-4 p-5 landscape:min-[820px]:grid-cols-2">
        <div className="flex flex-col">
          <label htmlFor="dd-code" className="mb-1.5 text-[16px] font-bold">{t('Room code', 'Código de la sala')}</label>
          <input id="dd-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" onKeyDown={(e) => e.key === 'Enter' && go()} className="dd-field dd-codefield" />
          <Btn big className="mt-5 hidden w-full landscape:min-[820px]:mt-auto landscape:min-[820px]:flex" disabled={!ok} onClick={go}>{t('Join!', '¡Entrar!')}</Btn>
        </div>
        <Identity name={name} setName={setName} av={av} setAv={setAv} />
        <Btn big className="w-full landscape:min-[820px]:hidden" disabled={!ok} onClick={go}>{t('Join!', '¡Entrar!')}</Btn>
      </div>
    </Pass>
  );
}

export function Create() {
  const profile = useAuth((s) => s.profile);
  const nav = useNavigate();
  const [name, setName] = useState(() => firstName(profile?.full_name));
  const [av, setAv] = useState(savedPet);
  const [plays, setPlays] = useState(true);
  const [room, setRoom] = useState<{ host: DoodleHost; me: DoodleClient } | null>(null);
  useEffect(() => () => { room?.me.close(); room?.host.close(); }, [room]);
  if (room) return <HostScreen host={room.host} me={room.me} onExit={() => { setRoom(null); nav('/doodle'); }} />;
  const ok = !plays || name.trim().length >= 2;
  const create = () => {
    if (name.trim()) store('dd:name', name.trim());
    storePet(av);
    const code = makeCode();
    const host = new DoodleHost(code);
    const me = new DoodleClient(code, 'p' + makeId(), name.trim() || 'Host', av, !plays);
    if (import.meta.env.DEV) (window as unknown as { __dd: unknown }).__dd = { host, me };
    setRoom({ host, me });
  };
  return (
    <Pass back="/doodle" title={t('New room', 'Nueva sala')} pose="draw">
      <div className="grid gap-x-7 gap-y-4 p-5 landscape:min-[820px]:grid-cols-2">
        <div className="flex flex-col">
          <label className="flex cursor-pointer items-start gap-3 rounded-[18px] bg-[#fffbf2] p-3.5 shadow-[inset_0_0_0_2px_#d8c59c]">
            <input type="checkbox" checked={plays} onChange={(e) => setPlays(e.target.checked)} className="peer sr-only" />
            <span aria-hidden className="relative mt-0.5 h-[30px] w-[54px] shrink-0 rounded-full bg-[#6b7f88] transition-colors peer-checked:bg-[#ee6c2b] peer-focus-visible:outline-3 peer-focus-visible:outline-[#0b2a3f] after:absolute after:top-[3px] after:left-[3px] after:h-6 after:w-6 after:rounded-full after:bg-[#fffbf2] after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-6" />
            <span><span className="block text-[18px] leading-tight font-bold">{t('I play too', 'Yo también juego')}</span><span className="mt-1 block text-[15px] leading-snug text-[#36525f]">{t('Uncheck it to use this screen only as the projector.', 'Desmárcalo para usar esta pantalla solo como proyector.')}</span></span>
          </label>
          <Btn big className="mt-5 hidden w-full landscape:min-[820px]:mt-auto landscape:min-[820px]:flex" disabled={!ok || !relayConfigured()} onClick={create}>{t('Create room', 'Crear sala')}</Btn>
        </div>
        {plays
          ? <Identity name={name} setName={setName} av={av} setAv={setAv} />
          : <div className="dd-in grid place-items-center p-6 text-center"><div><Mascot pose="party" size={150} className="mx-auto" /><p className="m-0 mt-2 text-[17px] font-semibold">{t('Everyone else joins from their phone.', 'Los demás entran desde su celular.')}</p></div></div>}
        <Btn big className="w-full landscape:min-[820px]:hidden" disabled={!ok || !relayConfigured()} onClick={create}>{t('Create room', 'Crear sala')}</Btn>
      </div>
    </Pass>
  );
}
