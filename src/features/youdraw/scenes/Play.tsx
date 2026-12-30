/* The student's phone, phase by phase. */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import { cn } from '@/lib/cn';
import { makeId } from '@/lib/relay';
import { PetFace } from '@/features/games/PetAvatar';
import { savedPet } from '@/features/games/pet';
import { t } from '@/features/classwars/i18n';
import { buzz } from '@/components/doodlelab/fx/synth';
import { wipe } from '@/components/doodlelab/fx/overlay';
import { isPhone, savedName, useMedia, usePhone, useSub, useViewport } from '@/components/doodlelab/hooks';
import { seatId } from '@/components/doodlelab/seat';
import { SameSeat } from '@/components/doodlelab/ui/Late';
import { useSky } from '@/components/doodlelab/sky';
import { AtomTimer } from '@/components/doodlelab/ui/AtomTimer';
import { SHEETS, SHEET_FLAT, SHEET_TALL, YdClient, sheetRatio, type Pub, type PubPlayer } from '../game';
import { DrawPad } from '../draw/DrawPad';
import { InkCanvas } from '../draw/InkCanvas';
import { sfx, usePhoneSounds } from '../sfx';
import { Burst, FeedList } from '../ui/Board';
import { Live } from '../ui/Live';
import { FlapWord } from '../ui/Word';
import { Choosing, PickWord } from './Choose';
import { PhoneLobby } from './Lobby';
import { NoSignal } from './NoSignal';
import { Podium } from './Podium';
import { Result } from './Result';
import { Spin } from './Spin';

export function PlayRoute() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<YdClient | null>(null);
  useEffect(() => {
    const name = savedName();
    if (!name) { nav(`/youdraw/join/${code}`, { replace: true }); return; }
    const c = new YdClient(code.toUpperCase(), seatId('yd', code.toUpperCase(), name, makeId), name, savedPet());
    c.onSound = (s) => { sfx[s](); if (s === 'turn') buzz([60, 50, 90]); else if (s === 'ok') buzz(70); };
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __ydc: unknown }).__ydc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  return client ? <PlayScreen client={client} code={code.toUpperCase()} /> : null;
}

function PlayScreen({ client, code }: { client: YdClient; code: string }) {
  useSub(client);
  usePhoneSounds();
  const [slow, setSlow] = useState(false);
  useEffect(() => { const tm = setTimeout(() => setSlow(true), 7000); return () => clearTimeout(tm); }, []);
  const st = client.st;
  const stage = st?.ph === 'spin' ? `spin${st.round}` : st?.ph === 'lobby' ? 'lobby' : '', was = useRef(stage);
  useLayoutEffect(() => { if (stage && was.current && was.current !== stage) wipe('iris', 520); if (stage) was.current = stage; }, [stage]);
  if (client.status === 'kicked') return <NoSignal off text={t('The teacher removed you from the room', 'El profe te sacó de la sala')} />;
  if (client.status === 'full') return <NoSignal off text={t('The room is full', 'La sala está llena')} />;
  if (client.net === 'closed') return <NoSignal off text={t('You opened this room in another tab', 'Abriste esta sala en otra pestaña')} />;
  if (client.same) return <SameSeat same={client.same} onAnswer={(me) => client.answer(me)} />;
  if (!st) return <NoSignal text={t('Finding the room…', 'Buscando la sala…')} sub={slow ? t(`Room ${code} did not answer. Check the code.`, `La sala ${code} no responde. Revisa el código.`) : undefined} />;
  if (st.ph === 'lobby') return <PhoneLobby client={client} code={code} />;
  if (st.ph === 'end') return <Podium ranking={[...st.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))} me={client.peer} />;
  return <Turn client={client} st={st} />;
}

/** Top line: who is on the air (or the word), the clock and my points. */
function Bar({ client, st, drawer, slim, children }: { client: YdClient; st: Pub; drawer?: PubPlayer; slim?: boolean; children?: ReactNode }) {
  return (
    <header className={cn('flex shrink-0 items-center gap-2.5 px-0.5', slim ? 'h-[44px]' : 'h-[60px]')}>
      {st.ph === 'draw' ? <AtomTimer endsAt={client.endsAt} total={st.total} size={slim ? 44 : 60} /> : <span className="dd-num grid h-[46px] min-w-[52px] place-items-center rounded-full bg-[#061c2c]/70 px-2.5 text-[17px]" aria-label={`${t('Round', 'Ronda')} ${st.round}/${st.rounds}`}>{st.round}/{st.rounds}</span>}
      <div className="min-w-0 flex-1">
        {children ?? (drawer && (
          <div className="flex min-w-0 items-center gap-2">
            <PetFace av={drawer.av} size={42} />
            <div className="min-w-0"><div className="truncate text-[18px] leading-tight font-extrabold">{st.ph === 'draw' ? drawer.name : t(`${drawer.name}'s turn`, `Turno de ${drawer.name}`)}</div>{st.ph === 'draw' && <Live on className="mt-0.5 text-[13px]" />}</div>
          </div>
        ))}
      </div>
      <div className="dd-num shrink-0 rounded-full bg-[#f4e9d3] px-3 py-1.5 text-[17px] text-[#0b2a3f]">{client.me?.score ?? 0} pts</div>
    </header>
  );
}

function Turn({ client, st }: { client: YdClient; st: Pub }) {
  useSky('studio');
  const { w, h } = useViewport(), phone = usePhone();
  const drawer = st.players.find((p) => p.peer === st.drawer), mine = st.drawer === client.peer;

  if (st.ph === 'spin') {
    return (
      <div className="yd-page"><Bar client={client} st={st} drawer={undefined} />
        <div className="yd-body !p-0 !pb-0 [align-content:stretch]"><div className="relative h-full w-full"><Spin cands={st.players.filter((p) => p.online)} drawer={st.drawer} round={st.round} endsAt={client.endsAt} /></div></div>
      </div>
    );
  }
  if (st.ph === 'choose') {
    return (
      <div className="yd-page">
        <Bar client={client} st={st} drawer={drawer}>{mine ? <div className="dd-h text-center text-[24px] text-[#ffd9a0]">{t('Your turn!', '¡Tu turno!')}</div> : undefined}</Bar>
        {mine && client.choices.length ? <PickWord client={client} /> : (
          <div className="yd-body !p-0 [align-content:stretch]"><div className="relative h-full w-full">{drawer && <Choosing who={drawer} title={mine ? t('Getting your words…', 'Preparando tus palabras…') : t(`${drawer.name} is choosing a word…`, `${drawer.name} está eligiendo una palabra…`)} />}</div></div>
        )}
      </div>
    );
  }
  if (st.ph === 'result') {
    return (
      <div className="yd-page">
        <Bar client={client} st={st} drawer={drawer} />
        <div className="yd-body !p-0 [align-content:stretch]"><div className="relative h-full w-full"><Result ink={client.ink} sheet={client.sheet} players={st.players} drawer={st.drawer} drawerGain={st.drawerGain} word={st.word} endsAt={st.auto ? client.endsAt : 0} me={client.peer} /></div></div>
      </div>
    );
  }
  if (mine) return <MyTurn key={st.round} client={client} st={st} />;
  // on a phone the paper takes the shape of the sheet, so a drawing made standing up is seen big too
  const ar = phone && client.sheet ? sheetRatio(client.sheet) : null;
  return (
    <div className="yd-page">
      <Bar client={client} st={st} drawer={drawer} />
      <div className="yd-body yd-guess">
        <div className="yd-side [grid-area:m]"><FlapWord mask={client.word || st.mask} max={w < 700 ? 40 : 46} height={h < 560 && w < h * 1.4 ? 54 : w < 700 ? 76 : 120} /></div>
        <div className="yd-paper relative [grid-area:p]" style={ar ? { ['--ar' as string]: ar } : undefined}><InkCanvas ink={client.ink} sheet={SHEETS[client.sheet]} tv={!ar} className="rounded-[14px]"><span key={st.round} className="yd-shut" aria-hidden /></InkCanvas></div>
        <GuessBox client={client} />
      </div>
    </div>
  );
}

/** My turn to draw: on a phone, the sheet and one bar; elsewhere, paper and tools side by side. */
function MyTurn({ client, st }: { client: YdClient; st: Pub }) {
  const { w } = useViewport();
  const [desk] = useState(isPhone), flat = useMedia('(orientation: landscape)');
  const n = (client.word ?? '').length, slim = desk && flat, room = slim ? 260 : 170;
  const got = <><span className="dd-num">{st.players.filter((p) => p.guessed).length}/{Math.max(0, st.players.filter((p) => p.online).length - 1)}</span> {t('guessed it', 'la adivinaron')}</>;
  const word = <div className={cn('dd-h text-center text-balance text-[#ffd9a0] uppercase', slim && 'whitespace-nowrap')} style={{ fontSize: Math.min(slim ? 27 : 30, Math.max(17, ((w - room) / Math.max(6, n > 14 && !slim ? n / 2 : n)) * 1.45)) }}>{client.word}</div>;
  const rules = t('no letters in the drawing!', '¡sin letras en el dibujo!');
  const blank = !client.ink.strokes.length;
  useEffect(() => { if (desk && blank) client.setSheet(flat ? SHEET_FLAT : SHEET_TALL); }, [client, desk, flat, blank]);
  if (desk) {
    return (
      <div className="yd-page">
        <Bar client={client} st={st} slim={slim}><div className={cn('flex items-center justify-center', slim ? 'gap-4' : 'flex-col gap-0.5')}>{word}<div className="shrink-0 text-[15px] leading-none font-semibold text-[#dbe7ea]">{got}</div></div></Bar>
        <DrawPad client={client} desk hint={rules.charAt(0).toUpperCase() + rules.slice(1)} />
      </div>
    );
  }
  return (
    <div className="yd-page">
      <Bar client={client} st={st}>{word}</Bar>
      <div className="yd-body yd-draw">
        <DrawPad client={client} />
        <div className="text-center text-[16px] font-semibold text-[#dbe7ea] [grid-area:auto]">{got} · {rules}</div>
      </div>
    </div>
  );
}

/** Under the paper, so the drawing and the answer are both in sight with the keyboard open. */
function GuessBox({ client }: { client: YdClient }) {
  const [g, setG] = useState('');
  const [wait, setWait] = useState(false);
  const send = () => {
    if (!g.trim() || wait) return;
    client.guess(g);
    setG('');
    setWait(true);
    setTimeout(() => setWait(false), 600);
  };
  return (
    <div className="yd-side flex flex-col gap-2 [grid-area:b]">
      {client.word ? (
        <div className="dd-pop relative shrink-0 rounded-[20px] bg-[#ee6c2b] px-4 py-2.5 text-center text-[#1c0d04] shadow-[inset_0_2px_0_#ffc6a3,0_4px_0_#a84312]" data-testid="yd-got">
          <Burst />
          <div className="dd-num text-[26px] leading-tight">{t('You got it!', '¡La adivinaste!')} +{client.gain}</div>
          <div className="text-[16px] font-bold">{t('Wait for the others…', 'Espera a los demás…')}</div>
        </div>
      ) : (
        <form className={cn('relative flex shrink-0 gap-2', client.close_ && 'yd-shake')} style={client.close_ ? { animation: 'yd-shake .42s ease-in-out' } : undefined} onSubmit={(e) => { e.preventDefault(); send(); }}>
          <input value={g} onChange={(e) => setG(e.target.value.slice(0, 40))} placeholder={t('Type your guess…', 'Escribe tu respuesta…')} aria-label={t('Your guess', 'Tu respuesta')} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" className="dd-field min-w-0 flex-1 !text-[20px]" />
          <button type="button" className="dd-btn dd-btn-go !min-h-[52px] w-[66px] !px-0" disabled={!g.trim() || wait} aria-label={t('Send', 'Enviar')} onClick={send}><Send size={22} /></button>
          {client.close_ && <div className="dd-pop absolute inset-x-0 top-[calc(100%+6px)] z-10 mx-auto w-fit max-w-full truncate rounded-full bg-[#ffd27d] px-5 py-1.5 text-[18px] font-extrabold text-[#0b2a3f] shadow-[0_0_0_3px_#0b2a3f,0_10px_20px_rgba(3,16,26,.5)]" role="status" data-testid="yd-close">“{client.close_}” {t('is close!', '¡está cerca!')}</div>}
        </form>
      )}
      <div className="yd-rack yd-feed min-h-0 flex-1 !p-2"><FeedList feed={client.feed} max={20} small /></div>
    </div>
  );
}
