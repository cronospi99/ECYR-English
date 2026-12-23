/* Crew paperwork: the boarding pass (join) and the flight plan (create). */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { makeCode, makeId, relayConfigured } from '@/lib/relay';
import { PetMaker } from '@/features/games/PetAvatar';
import { savedPet, storePet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { DoodleClient, DoodleHost } from '../game';
import { savedName, store } from '../hooks';
import { Mascot, type Pose } from '../Mascot';
import { Btn } from '../ui/kit';
import { HostScreen } from './HostScreen';

function Pass({ title, pose, children }: { title: string; pose: Pose; children: ReactNode }) {
  return (
    <div className="dd-page grid place-items-center">
      <div className="dd-panel dd-unroll my-auto w-full max-w-[440px] landscape:min-[820px]:max-w-[860px]">
        <div className="relative flex items-end gap-3 overflow-hidden rounded-t-[30px] bg-[#11506b] px-5 pt-4 text-[#f4e9d3]" style={{ backgroundImage: 'radial-gradient(rgba(207,233,236,.22) 1.600px,transparent 1.900px)', backgroundSize: '11px 11px' }}>
          <Link to="/doodle" className="dd-round mb-4" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
          <h1 className="dd-h m-0 mb-4 flex-1 text-[34px]">{title}</h1>
          <div className="-mb-7 shrink-0"><Mascot pose={pose} size={112} /></div>
        </div>
        <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
        {children}
      </div>
    </div>
  );
}

function Identity({ name, setName, av, setAv }: { name: string; setName: (s: string) => void; av: number; setAv: (n: number) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder={t('Your name', 'Tu nombre')} aria-label={t('Your name', 'Tu nombre')} className="dd-field" />
      <div className="dd-in dd-pet"><PetMaker av={av} onChange={setAv} dark /></div>
    </div>
  );
}
const firstName = (full?: string | null) => savedName() || (full ?? '').split(' ')[0] || '';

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
    <Pass title={t('Join', 'Unirme')} pose="idle">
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
    <Pass title={t('New room', 'Nueva sala')} pose="draw">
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
