import { useEffect, useRef } from 'react';
import { JoinQr } from '@/components/ui/JoinQr';
import { TITLES } from '@/components/doodlelab/music/band';
import { MusicCredit } from '@/features/games/music';
import { PetMaker } from '@/features/games/PetAvatar';
import { storePet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import type { DoodleClient, DoodleHost, LobbyP } from '../game';
import { useViewport, useWide } from '@/components/doodlelab/hooks';
import { sfx } from '../fx/sfx';
import { useSky } from '@/components/doodlelab/sky';
import { CrewGrid } from '@/components/doodlelab/ui/Crew';
import { Hull } from '../ui/Hull';
import { FlapCode, Port, TvSet } from '@/components/doodlelab/ui/kit';
import { Logo } from '../ui/Logo';
import { Mascot } from '@/components/doodlelab/Mascot';

function useJoinSound(n: number) {
  const was = useRef(n);
  useEffect(() => { if (n > was.current) sfx.join(); was.current = n; }, [n]);
}

function QrTv({ code, size }: { code: string; size: number }) {
  return (
    <TvSet className="dd-fit w-fit">
      <div className="p-[clamp(6px,.7vw,14px)]"><JoinQr path="/doodle/join" code={code} size={size} label={t('Show the QR full screen', 'Mostrar el QR en grande')} /></div>
    </TvSet>
  );
}

/** Projector lobby: the code, a QR and everyone who joined. */
export function ProjectorLobby({ host }: { host: DoodleHost }) {
  useSky('deep');
  const wide = useWide(), { w, h } = useViewport();
  const players: LobbyP[] = [...host.lobby.values()];
  useJoinSound(players.length);
  const qr = wide ? Math.min(h * 0.33, w * 0.2) : Math.min(w * 0.5, 260);
  return (
    <div className="dd-page flex flex-col gap-5 min-[900px]:landscape:grid min-[900px]:landscape:grid-cols-[minmax(0,.8fr)_minmax(0,1.200fr)] min-[900px]:landscape:gap-[4.500vw] min-[900px]:landscape:px-[2.600vw] min-[900px]:landscape:pt-[2.400vh]">
      <div className="flex min-h-0 flex-col items-center justify-center gap-[clamp(10px,1.900vh,24px)]">
        <Logo className="block h-auto w-[min(88%,calc(24vh*2.33))]" />
        <div className="flex items-center gap-[1.600vw]">
          <QrTv code={host.code} size={qr} />
          {wide && <Mascot pose="party" size={Math.min(w * 0.11, h * 0.24)} />}
        </div>
        <FlapCode code={host.code} size={wide ? `min(6.400vw,11.500vh)` : 60} />
        <div className="max-w-[24em] text-center text-[clamp(18px,1.550vw,32px)] leading-snug font-semibold">{t('Scan the QR or go to', 'Escanea el QR o entra a')} <span className="font-extrabold text-[#ffc18f]">{location.host}/doodle</span> {t('and use the code', 'y usa el código')}</div>
        <MusicCredit title={TITLES.doodle} className="!opacity-90" />
      </div>
      <Hull className="min-h-[340px]" title={players.length ? t('Crew on board', 'Tripulación a bordo') : t('Waiting for players…', 'Esperando jugadores…')} count={`${players.length}`}>
        <CrewGrid players={players} seats={8} max={230} className="flex-1" />
      </Hull>
    </div>
  );
}

/** Lobby of someone who plays (a phone, or the host's own device). */
export function CrewLobby({ client, code, isHost }: { client: DoodleClient; code: string; isHost?: boolean }) {
  useSky('deep');
  const { w } = useViewport();
  useJoinSound(client.players.length);
  return (
    <div className="dd-page">
      <div className={isHost ? 'mx-auto grid max-w-[1180px] gap-5 min-[900px]:landscape:min-h-full min-[900px]:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[900px]:landscape:gap-12' : 'mx-auto grid max-w-[520px] gap-4'}>
        <div className="flex flex-col gap-4 min-[900px]:justify-center">
          {/* boarding pass */}
          <div className="dd-panel dd-unroll overflow-hidden">
            <div className="flex items-center gap-4 bg-[#11506b] px-5 pt-3 pb-4 text-[#f4e9d3]">
              <Port av={client.av} size={86} />
              <div className="min-w-0 flex-1">
                <div className="dd-h text-[27px] [overflow-wrap:anywhere]">{t(`You're in, ${client.name}!`, `¡Estás dentro, ${client.name}!`)}</div>
                <div className="mt-1.5 flex items-start gap-2 text-[16px] leading-snug font-medium"><span className="dd-lamp on dd-anim mt-1" style={{ animation: 'dd-blink 1.6s infinite' }} />{isHost ? t('Start when everyone is in.', 'Empieza cuando estén todos.') : t('Wait for the host to start.', 'Espera a que empiece el anfitrión.')}</div>
              </div>
            </div>
            <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
            <div className="p-3">
              <div className="dd-in dd-pet"><PetMaker av={client.av} onChange={(v) => { storePet(v); client.setAvatar(v); }} dark /></div>
            </div>
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-4 min-[900px]:justify-center">
          {isHost ? (
            <div className="flex items-center justify-center gap-5">
              <QrTv code={code} size={w < 700 ? 128 : 190} />
              <div><div className="mb-2 text-[18px] font-bold">{t('Scan to join', 'Escanea para entrar')}</div><FlapCode code={code} size={w < 700 ? 38 : 64} /><div className="mt-2 text-[15px] font-semibold text-[#ffc18f] [overflow-wrap:anywhere]">{location.host}/doodle</div></div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 px-1"><span className="text-[18px] font-bold">{t('Room', 'Sala')}</span><FlapCode code={code} size={30} /></div>
          )}
          <Hull title={t('Crew on board', 'Tripulación a bordo')} count={`${client.players.length}`} className={isHost ? 'h-[330px]' : 'h-[260px]'}>
            <CrewGrid players={client.players} me={client.peer} seats={4} max={92} className="flex-1" />
          </Hull>
        </div>
      </div>
    </div>
  );
}
