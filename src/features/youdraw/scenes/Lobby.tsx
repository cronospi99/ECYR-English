/* Before the show: the teacher's control desk with the audience coming in, and each student's ticket. */
import { useRef, useEffect, type ReactNode } from 'react';
import { JoinQr } from '@/components/ui/JoinQr';
import { TITLES } from '@/components/doodlelab/music/band';
import { MusicCredit } from '@/features/games/music';
import { PetMaker } from '@/features/games/PetAvatar';
import { storePet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { useViewport, useWide } from '@/components/doodlelab/hooks';
import { useSky } from '@/components/doodlelab/sky';
import { CrewGrid } from '@/components/doodlelab/ui/Crew';
import { FlapCode, Port, TvSet } from '@/components/doodlelab/ui/kit';
import { YD_REVEALS, YD_TIMES, type YdClient, type YdHost } from '../game';
import { YD_LEVELS, YD_WORDS } from '../words';
import { Logo } from '../Logo';
import { sfx } from '../sfx';
import { KickBtn } from '../ui/Board';

function Keys<T extends string | number>({ title, note, items, value, onPick }: { title: string; note: string; items: { v: T; label: ReactNode }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={title}>
      <div className="yd-label mb-1.5">{title}</div>
      <div className="yd-keys">{items.map((x) => <button key={x.v} type="button" className="yd-key" aria-pressed={value === x.v} onClick={() => onPick(x.v)}>{x.label}</button>)}</div>
      {note && <div className="mt-2 text-[clamp(15px,1vw,19px)] leading-snug font-medium text-[#29465a]">{note}</div>}
    </div>
  );
}

export function HostLobby({ host }: { host: YdHost }) {
  useSky('signal');
  const wide = useWide(), { w, h } = useViewport(), s = host.set;
  const players = host.list, online = players.filter((p) => p.online).length;
  const was = useRef(players.length);
  useEffect(() => { if (players.length > was.current) sfx.join(); was.current = players.length; }, [players.length]);
  const qr = wide ? Math.min(h * 0.3, w * 0.17) : Math.min(w * 0.46, 220);
  const ex = YD_WORDS[s.level].slice(5, 8).join(', ');
  return (
    <div className="dd-page flex flex-col gap-5 min-[900px]:landscape:grid min-[900px]:landscape:grid-cols-[minmax(0,.72fr)_minmax(0,1.280fr)] min-[900px]:landscape:gap-[3vw] min-[900px]:landscape:px-[2.400vw] min-[900px]:landscape:pt-[2.200vh]">
      <div className="flex shrink-0 flex-col items-center justify-center gap-[clamp(9px,1.700vh,22px)] min-[900px]:landscape:min-h-0">
        <Logo className="block h-auto w-[min(86%,calc(22vh*2.04))]" />
        <TvSet className="dd-fit w-fit"><div className="p-[clamp(5px,.6vw,12px)]"><JoinQr path="/youdraw/join" code={host.code} size={qr} label={t('Show the QR full screen', 'Mostrar el QR en grande')} /></div></TvSet>
        <FlapCode code={host.code} size={wide ? 'min(5.800vw,10.500vh)' : 58} />
        <div className="max-w-[24em] text-center text-[clamp(18px,1.450vw,30px)] leading-snug font-semibold">{t('Scan the QR or go to', 'Escanea el QR o entra a')} <span className="font-extrabold text-[#ffc18f]">{location.host}/youdraw</span></div>
        <div className="max-w-[30em] text-center text-[clamp(15px,1.050vw,20px)] leading-snug font-medium text-[#cfe0e4]">{t('Students can also join after the game starts.', 'Los estudiantes también pueden entrar con el juego empezado.')}</div>
        <MusicCredit title={TITLES.youdraw} className="!opacity-90" />
      </div>
      <div className="flex shrink-0 flex-col gap-[clamp(10px,1.600vh,20px)] min-[900px]:landscape:min-h-0">
        <section className="dd-panel shrink-0 overflow-hidden">
          <h2 className="dd-h m-0 bg-[#11506b] px-[clamp(16px,1.500vw,30px)] py-[clamp(8px,1.200vh,16px)] text-[clamp(21px,1.600vw,32px)] text-[#f4e9d3]">{t('Game settings', 'Ajustes de la partida')}</h2>
          <div className="h-[6px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
          <div className="grid gap-x-[2.400vw] gap-y-[clamp(12px,1.800vh,24px)] p-[clamp(14px,1.400vw,28px)] sm:grid-cols-2">
            <Keys title={t('Level (words)', 'Nivel (palabras)')} items={YD_LEVELS.map((l) => ({ v: l.id, label: l.label }))} value={s.level} onPick={(level) => host.configure({ level })} note={`${YD_WORDS[s.level].length} ${t('words in this level', 'palabras en este nivel')} · ${t('e.g.', 'ej.')} ${ex}`} />
            <Keys title={t('Time to draw', 'Tiempo para dibujar')} items={YD_TIMES.map((v) => ({ v, label: `${v} s` }))} value={s.time as (typeof YD_TIMES)[number]} onPick={(time) => host.configure({ time })} note="" />
            <Keys title={t('Letters revealed', 'Letras que se revelan')} items={YD_REVEALS.map((v) => ({ v, label: `${v}%` }))} value={s.reveal as (typeof YD_REVEALS)[number]} onPick={(reveal) => host.configure({ reveal })} note={t('Shown little by little as time runs out.', 'Se muestran poco a poco mientras pasa el tiempo.')} />
            <div>
              <div className="yd-label mb-1.5">{t('Rounds', 'Rondas')}: <span className="dd-num text-[1.35em]">{s.rounds}</span></div>
              <input type="range" min={3} max={30} value={s.rounds} onChange={(e) => host.configure({ rounds: Number(e.target.value) })} className="block h-[46px] w-full cursor-pointer accent-[#ee6c2b]" aria-label={t('Rounds', 'Rondas')} />
              <div className="mt-2 text-[clamp(15px,1vw,19px)] leading-snug font-medium text-[#29465a]">{t('One round = one student draws.', 'Una ronda = un estudiante dibuja.')}</div>
            </div>
          </div>
        </section>
        <section className="dd-panel relative flex min-h-[300px] flex-1 flex-col overflow-hidden min-[900px]:landscape:min-h-0">
          <div className="yd-valance w-full shrink-0 !h-[clamp(22px,3vh,38px)]" aria-hidden />
          <div className="flex min-h-0 flex-1 flex-col px-[clamp(12px,1.200vw,24px)] pt-1 pb-[clamp(8px,1vh,16px)]">
            <div className="flex items-baseline justify-between gap-3"><span className="dd-h text-[clamp(21px,1.700vw,34px)]"><span className="dd-num">{online}</span> {t('students', 'estudiantes')}</span>
              <span className="text-right text-[clamp(16px,1.150vw,23px)] font-semibold text-[#29465a]">{players.length === 0 ? t('Waiting for students…', 'Esperando estudiantes…') : players.length === 1 ? t('At least 2 students are needed.', 'Se necesitan al menos 2 estudiantes.') : ''}</span></div>
            <CrewGrid players={players} seats={6} max={190} className="flex-1" badge={(p) => <KickBtn name={p.name} onKick={() => host.kick(p.peer)} className="!absolute -top-1 -right-1" />} />
          </div>
        </section>
      </div>
    </div>
  );
}

export function PhoneLobby({ client, code }: { client: YdClient; code: string }) {
  useSky('signal');
  const st = client.st!, crew = st.players.filter((p) => p.online);
  return (
    <div className="dd-page">
      <div className="mx-auto grid max-w-[520px] gap-4 min-[900px]:landscape:min-h-full min-[900px]:landscape:max-w-[1080px] min-[900px]:landscape:grid-cols-2 min-[900px]:landscape:content-center min-[900px]:landscape:gap-10">
        <div className="dd-panel dd-unroll self-start overflow-hidden">
          <div className="flex items-center gap-4 bg-[#11506b] px-5 pt-3 pb-4 text-[#f4e9d3]">
            <Port av={client.av} size={86} />
            <div className="min-w-0 flex-1">
              <div className="dd-h text-[27px] [overflow-wrap:anywhere]">{t(`You're in, ${client.name}!`, `¡Estás dentro, ${client.name}!`)}</div>
              <div className="mt-1.5 flex items-start gap-2 text-[16px] leading-snug font-medium first-letter:uppercase"><span className="dd-lamp on dd-anim mt-1" style={{ animation: 'dd-blink 1.6s infinite' }} /><span className="first-letter:uppercase">{t('wait for the teacher to start', 'espera a que el profe empiece')}</span></div>
            </div>
          </div>
          <div className="h-[7px] bg-[repeating-linear-gradient(90deg,#ee6c2b_0_38px,#d9a441_38px_52px,#0b2a3f_52px_58px)]" />
          <div className="p-3"><div className="dd-in dd-pet yd-pet"><PetMaker av={client.av} onChange={(v) => { storePet(v); client.setAvatar(v); }} dark /></div></div>
        </div>
        <div className="flex min-h-0 flex-col gap-4 min-[900px]:landscape:justify-center">
          <div className="flex items-center justify-between gap-3 px-1"><span className="text-[18px] font-bold">{t('Room', 'Sala')}</span><FlapCode code={code} size={30} /></div>
          <div className="dd-panel relative flex flex-col overflow-hidden" style={{ height: 240 + Math.max(0, Math.ceil(crew.length / 6) - 2) * 56 }}>
            <div className="yd-valance !h-[24px] w-full shrink-0" aria-hidden />
            <div className="flex min-h-0 flex-1 flex-col px-4 pb-3">
              <div className="dd-h text-[21px]"><span className="dd-num">{crew.length}</span> {t('in the room', 'en la sala')}</div>
              <CrewGrid players={crew} me={client.peer} seats={4} max={92} className="flex-1" />
            </div>
          </div>
          <div className="text-center text-[16px] font-semibold text-[#cfe0e4]">{t('Level', 'Nivel')} {YD_LEVELS.find((l) => l.id === st.set.level)?.label} · {st.set.time}s · {st.set.rounds} {t('rounds', 'rondas')}</div>
        </div>
      </div>
    </div>
  );
}
