/* What a player sees, phase by phase (phones, the host's own device, and the projector's game view). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { makeId } from '@/lib/relay';
import { savedPet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { DoodleClient, type DoodleHost } from '../game';
import { savedName, useSub } from '@/components/doodlelab/hooks';
import { seatId } from '@/components/doodlelab/seat';
import { SameSeat } from '@/components/doodlelab/ui/Late';
import { wipe, type Wipe } from '@/components/doodlelab/fx/overlay';
import { sfx } from '../fx/sfx';
import { Hold } from '@/components/doodlelab/ui/Hold';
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
    const c = new DoodleClient(code.toUpperCase(), seatId('dd', code.toUpperCase(), name, makeId), name, savedPet());
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __ddc: unknown }).__ddc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return client ? <PlayScreen client={client} code={code.toUpperCase()} /> : null;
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
  if (client.net === 'closed') return <Hold pose="think" text={t('You opened this room in another tab', 'Abriste esta sala en otra pestaña')} />;
  if (client.same) return <SameSeat same={client.same} onAnswer={(me) => client.answer(me)} />;
  if (ph === 'connecting') return <Hold text={t('Finding the room…', 'Buscando la sala…')} sub={slow ? t(`Room ${code} did not answer. Check the code.`, `La sala ${code} no responde. Revisa el código.`) : undefined} />;
  if (ph === 'full') return <Hold pose="think" text={t('The room is full', 'La sala está llena')} />;
  if (ph === 'lobby') return <CrewLobby client={client} code={code} isHost={!!host} />;
  if (ph === 'play') return client.watch || !task ? <Watching client={client} host={host} /> : <TaskScreen key={task.s} client={client} isHost={!!host} />;
  return <Reveal client={client} />;
}
