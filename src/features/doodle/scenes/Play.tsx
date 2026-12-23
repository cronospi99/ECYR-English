/* What a player sees, phase by phase (phones, the host's own device, and the projector's game view). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { makeId } from '@/lib/relay';
import { savedPet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { DoodleClient, type DoodleHost } from '../game';
import { savedName, useSub } from '../hooks';
import { wipe, type Wipe } from '../fx/overlay';
import { sfx } from '../fx/sfx';
import { useSky } from '../sky';
import { Mascot } from '../Mascot';
import { CrewLobby } from './Lobby';
import { TaskScreen } from './Task';
import { Watching } from './Watching';
import { Reveal } from './Reveal';

export function PlayRoute() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<DoodleClient | null>(null);
  useEffect(() => {
    const name = savedName();
    if (!name) { nav(`/doodle/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('dd:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('dd:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new DoodleClient(code.toUpperCase(), peer, name, savedPet());
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __ddc: unknown }).__ddc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return client ? <PlayScreen client={client} code={code.toUpperCase()} /> : null;
}

/** Full-screen "please wait" with Pío on the jetpack. */
export function Hold({ text, sub, pose = 'fly' }: { text: string; sub?: string; pose?: 'fly' | 'think' | 'party' }) {
  useSky('deep');
  return (
    <div className="dd-page grid place-items-center">
      <div className="flex max-w-[460px] flex-col items-center gap-3 text-center" role="status">
        <svg viewBox="-130 -130 260 260" className="absolute w-[min(92vw,460px)] -translate-y-6" aria-hidden><g fill="none" stroke="#4fa9c4" strokeOpacity=".5" strokeWidth="2">{[0, 60, 120].map((r) => <g key={r} transform={`rotate(${r}) scale(1 .36)`}><circle r="122" /></g>)}</g></svg>
        <Mascot pose={pose} size={190} className="relative" />
        <div className="dd-h relative text-[32px]">{text}</div>
        {sub && <div className="relative rounded-2xl bg-[#061c2c]/70 px-4 py-2 text-[18px] font-medium">{sub}</div>}
      </div>
    </div>
  );
}

export function PlayScreen({ client, code, host }: { client: DoodleClient; code: string; host?: DoodleHost }) {
  useSub(client);
  const [slow, setSlow] = useState(false);
  useEffect(() => { const tm = setTimeout(() => setSlow(true), 7000); return () => clearTimeout(tm); }, []);
  const ph = client.phase, task = client.task, last = client.album[client.album.length - 1];
  // a new stage opens with the aperture; the screen below is already live
  const stage = ph === 'play' ? `play${host ? host.step : task?.s ?? ''}` : ph === 'reveal' ? `reveal${last?.c ?? 0}` : ph;
  const was = useRef(stage);
  useLayoutEffect(() => {
    if (was.current === stage) return;
    const first = was.current === 'connecting' && stage === 'lobby';
    was.current = stage;
    if (first) return;
    const kind: Wipe = stage === 'play0' ? 'star' : stage.startsWith('play') ? 'iris' : 'tube';
    wipe(kind, stage === 'play0' ? 900 : 740);
    if (stage !== 'play0') sfx.stage();
  }, [stage]);
  if (ph === 'connecting') return <Hold text={t('Finding the room…', 'Buscando la sala…')} sub={slow ? t(`Room ${code} did not answer. Check the code.`, `La sala ${code} no responde. Revisa el código.`) : undefined} />;
  if (ph === 'full') return <Hold pose="think" text={t('The room is full', 'La sala está llena')} />;
  if (ph === 'lobby') return <CrewLobby client={client} code={code} isHost={!!host} />;
  if (ph === 'play') return client.watch || !task ? <Watching client={client} host={host} /> : <TaskScreen key={task.s} client={client} isHost={!!host} />;
  return <Reveal client={client} />;
}
