/* The teacher's screen: opens the room and shows the lobby, the turns or the podium over the console. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, SkipForward, UserRoundPen, Volume2, VolumeX, X } from 'lucide-react';
import { JoinQr } from '@/components/ui/JoinQr';
import { band } from '@/components/doodlelab/music/band';
import { MusicBtn } from '@/features/games/music';
import { t } from '@/features/classwars/i18n';
import { makeCode, relayConfigured } from '@/lib/relay';
import { useCalm, useSub } from '@/components/doodlelab/hooks';
import { wipe } from '@/components/doodlelab/fx/overlay';
import { ConsoleScreen } from '@/components/doodlelab/ui/Console';
import { Btn } from '@/components/doodlelab/ui/kit';
import { AddPlayers, AddPlayersBtn, Arrivals, MoreRounds, RoundDial, useArrivals } from '@/components/doodlelab/ui/Late';
import { MAX_ROUNDS, YdHost } from '../game';
import { isMuted, setMuted, sfx, useShowScore } from '../sfx';
import { HostLobby } from './Lobby';
import { HostTurn } from './HostTurn';
import { NoSignal } from './NoSignal';
import { Podium } from './Podium';

export function HostRoute() {
  const nav = useNavigate();
  const [host, setHost] = useState<YdHost | null>(null);
  useEffect(() => {
    if (!relayConfigured()) return;
    const h = new YdHost(makeCode());
    // the start, the wheel and the end of a turn belong to the music (useShowScore)
    h.onSound = (s) => { if (s === 'ok') sfx.ok(h.list.filter((p) => p.guessed).length); else if (s === 'letter') sfx.letter(); else if (s === 'tick') sfx.tick(); };
    if (import.meta.env.DEV) (window as unknown as { __yd: unknown }).__yd = h;
    setHost(h);
    return () => h.close();
  }, []);
  if (!relayConfigured()) return <NoSignal off text={t('The live game server is not set up.', 'El servidor de juego en vivo no está configurado.')} />;
  if (!host) return null;
  return <HostScreen host={host} onExit={() => nav('/youdraw')} />;
}

function MuteBtn() {
  const [m, setM] = useState(isMuted());
  return <button type="button" onClick={() => { setMuted(!m); setM(!m); }} className="dd-round" aria-label={m ? t('Sound on', 'Activar sonido') : t('Mute', 'Silenciar')}>{m ? <VolumeX size={20} /> : <Volume2 size={20} />}</button>;
}

function HostScreen({ host, onExit }: { host: YdHost; onExit: () => void }) {
  useSub(host);
  useShowScore(host, useCalm());
  const ph = host.phase, s = host.set, online = host.list.filter((p) => p.online).length, playing = ph !== 'lobby' && ph !== 'end';
  // each new spin (and coming back to the lobby) opens with the aperture; the podium has its own curtain
  const stage = ph === 'spin' ? `spin${host.round}${host.drawer}` : ph === 'lobby' ? 'lobby' : '', was = useRef(stage);
  useLayoutEffect(() => { if (stage && was.current !== stage) wipe(host.round <= 1 && ph === 'spin' ? 'star' : 'iris', 560); if (stage) was.current = stage; }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const [adding, setAdding] = useState(false), { list: arrivals, add } = useArrivals();
  useEffect(() => {
    host.onLate = (p) => {
      const x = host.phase;
      // while somebody draws, the list of guesses says it: a sign on top would cover the word
      if (x !== 'draw') add({ ...p, note: x === 'end' ? t('Ready for more rounds', 'Listo para más rondas') : x === 'result' ? t('Plays in the next round', 'Juega en la próxima ronda') : t('Guessing already', 'Ya puede adivinar') });
      if (x === 'choose' || x === 'draw' || x === 'result') sfx.join(); // the wheel and the podium keep their music clean
    };
    return () => { host.onLate = null; };
  }, [host, add]);
  const bar = (
    <>
      {ph !== 'lobby' && <JoinQr path="/youdraw/join" code={host.code} size={46} label={t('Show the QR full screen', 'Mostrar el QR en grande')} className="[&>span]:hidden min-[1280px]:max-[1499px]:hidden" />}
      {ph !== 'lobby' && <span className="rounded-full bg-[#f4e9d3] px-4 py-1 text-[20px] font-extrabold tracking-[0.12em] text-[#0b2a3f]">{host.code}</span>}
      {playing && <RoundDial now={host.round} of={s.rounds} min={host.round} max={MAX_ROUNDS} onAdd={(n) => host.addRounds(n)} />}
      {ph === 'lobby' && <Btn disabled={online < 2} onClick={() => host.start()}><Play size={18} fill="currentColor" /> {t('Start', 'Empezar')} ({online})</Btn>}
      {(ph === 'spin' || ph === 'choose') && <Btn tone="cream" onClick={() => host.reroll()}><UserRoundPen size={20} /> {t('Another student', 'Otro estudiante')}</Btn>}
      {ph === 'draw' && <Btn tone="cream" onClick={() => host.endRound()}><SkipForward size={19} /> {t('End turn', 'Terminar turno')}</Btn>}
      {ph === 'result' && <Btn onClick={() => host.next()}><SkipForward size={19} fill="currentColor" /> {host.round >= s.rounds ? t('See the winners', 'Ver ganadores') : t('Next round', 'Siguiente ronda')}</Btn>}
      {playing && (
        <label className="flex min-h-[46px] cursor-pointer items-center gap-2 px-1 text-[16px] font-bold">
          <input type="checkbox" checked={host.auto} onChange={(e) => host.setAuto(e.target.checked)} className="peer sr-only" />
          <span aria-hidden className="relative h-[28px] w-[50px] shrink-0 rounded-full bg-[#52707e] transition-colors peer-checked:bg-[#ee6c2b] peer-focus-visible:outline-3 peer-focus-visible:outline-[#d9a441] after:absolute after:top-[3px] after:left-[3px] after:h-[22px] after:w-[22px] after:rounded-full after:bg-[#fffbf2] after:transition-transform after:duration-200 peer-checked:after:translate-x-[22px]" />
          {t('Auto next', 'Auto')}
        </label>
      )}
      {playing && <Btn tone="line" onClick={() => { if (confirm(t('End the game now and show the winners?', '¿Terminar el juego y mostrar los ganadores?'))) host.endGame(); }}>{t('End game', 'Terminar juego')}</Btn>}
      {ph === 'end' && <MoreRounds disabled={online < 2} onGo={(n) => host.keepPlaying(n)} />}
      {ph === 'end' && <Btn tone="line" onClick={() => host.again()} title={t('Back to the room, points to zero', 'Vuelve a la sala, con los puntos en cero')}>{t('Play again', 'Jugar otra vez')}</Btn>}
      {ph !== 'lobby' && <AddPlayersBtn onClick={() => setAdding(true)} />}
      <span className="flex items-center gap-2">
        <MuteBtn />
        <MusicBtn player={band} className="!h-[46px] !w-[46px]" />
        <button type="button" onClick={() => { if (confirm(t('Close the room?', '¿Cerrar la sala?'))) onExit(); }} className="dd-round" aria-label={t('Close', 'Cerrar')} title={t('Close', 'Cerrar')}><X size={21} /></button>
      </span>
    </>
  );
  return (
    <ConsoleScreen bar={bar} testid="yd-console">
      {ph === 'lobby' ? <HostLobby host={host} /> : ph === 'end' ? <Podium ranking={host.ranking()} /> : <HostTurn host={host} />}
      <Arrivals list={arrivals} />
      {adding && ph !== 'lobby' && <AddPlayers path="/youdraw" code={host.code} note={t('New players guess right away and go on the wheel from the next round. They start with the lowest score of the moment.', 'Los nuevos adivinan de una vez y entran a la ruleta desde la próxima ronda. Empiezan con el puntaje más bajo del momento.')} onClose={() => setAdding(false)} />}
    </ConsoleScreen>
  );
}
