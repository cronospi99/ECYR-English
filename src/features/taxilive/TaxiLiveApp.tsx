/* Taxi Rush LIVE — the class mode, the same experience as English Racers Live:
   /taxi/class      what it is and how it works (teacher or student)
   /taxi/host       the teacher's projector: QR + code, settings, students, live scoreboard, results, podium
   /taxi/join[/CODE]  a student: code + name + taxi colour
   /taxi/live/CODE  a student's phone: the Taxi Rush module (iframe, ?live=1) plus the room's overlays */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, CarTaxiFront, Check, Flag, GraduationCap, Home, Pause, Play, QrCode, SkipForward, Square, Trophy, Users, Wifi, WifiOff, X, Banknote } from 'lucide-react';
import { cn } from '@/lib/cn';
import { GameLangToggle } from '@/components/GameLangToggle';
import { JoinQr } from '@/components/ui/JoinQr';
import { ModuleFrame } from '@/components/learning/ModuleFrame';
import { CSS, Btn, PLACE_COL, Seg, Stepper, useClient } from '@/components/ui/LiveKit';
import { makeCode, makeId, relayConfigured } from '@/lib/relay';
import { t, useGameLang } from '@/lib/gameLang';
import { MINUTES, NEXT_S, PACES, PAINTS, TaxiClient, TaxiHost, cleanName, type Pace, type TaxiPub, type TaxiRow } from './live';

const FRAME_SRC = '/modules/da-world/taxi.html?live=1';
const savedName = () => { try { return localStorage.getItem('taxi:name') ?? ''; } catch { return ''; } };
const savedColor = () => { try { const c = localStorage.getItem('taxi:color'); if (c && PAINTS.includes(c)) return c; } catch { /* ignore */ } return PAINTS[Math.floor(Math.random() * PAINTS.length)]; };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const PACE_LABEL: Record<Pace, [string, string]> = { relaxed: ['🐢 Relaxed', '🐢 Tranquilo'], normal: ['🚕 Normal', '🚕 Normal'], crazy: ['🔥 Crazy', '🔥 Loco'] };

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="rc-root relative h-dvh w-full overflow-hidden select-none" style={{ background: 'linear-gradient(135deg,#0b0b0c 0%,#2b2208 55%,#b97a00 135%)' }}>
      <style>{CSS}</style>
      {children}
    </div>
  );
}
/** A taxi in the student's paint. */
function Cab({ color, size = 18 }: { color: string; size?: number }) {
  return <CarTaxiFront size={size} style={{ color }} className="shrink-0 drop-shadow-[0_1px_0_rgba(0,0,0,.6)]" strokeWidth={2.4} />;
}
const WORD = 'font-black tracking-tight text-[#ffd21a] italic [-webkit-text-stroke:2px_#0b0b0c] [paint-order:stroke_fill] [text-shadow:0_4px_0_#0b0b0c]';
function Title({ size = 44 }: { size?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" style={{ fontSize: size }}>
      <span className={cn(WORD, 'leading-none')}>TAXI RUSH</span>
      <span className="rounded-md bg-[#ff3d6e] px-2 py-0.5 font-black tracking-wide shadow-[0_3px_0_#0b0b0c]" style={{ fontSize: size * 0.4 }}>LIVE</span>
    </div>
  );
}
function Rule({ className }: { className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-extrabold', className)}>
      <span className="inline-flex items-center gap-1 text-[#7dff9a]"><Banknote size={15} /> {t('fares + tips = your score', 'tarifas + propinas = tu puntaje')}</span>
      <span className="text-[#ffd21a]">✓ {t('right answers at the traffic lights keep you moving', 'responder bien en los semáforos te mantiene en marcha')}</span>
    </div>
  );
}
const noRelay = () => !relayConfigured() && <p className="rounded-2xl bg-black/50 px-4 py-2 text-center text-[13px] font-bold">{t('The live game server is not set up in this deployment (VITE_RELAY_URL).', 'El servidor de juego en vivo no está configurado en este despliegue (VITE_RELAY_URL).')}</p>;

function useCountdown(at: number) {
  const [, force] = useState(0);
  useEffect(() => { if (!at) return; const id = setInterval(() => force((n) => n + 1), 500); return () => clearInterval(id); }, [at]);
  return at ? Math.max(0, Math.ceil((at - Date.now()) / 1000)) : 0;
}
const ready = () => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); };

/* ------------------------------------------------------------------ landing */
function ClassHome() {
  useGameLang();
  useEffect(ready, []);
  const steps = [
    { n: 1, icon: QrCode, edge: '#3b82f6', h: t('Scan and pick', 'Escanea y elige'), p: t('Your name and the colour of your taxi, on your phone.', 'Tu nombre y el color de tu taxi, en el celular.') },
    { n: 2, icon: CarTaxiFront, edge: '#f59e0b', h: t('Drive and deliver', 'Maneja y entrega'), p: t('Everybody drives in the same city for the same minutes: pick up fares, race the fare clock.', 'Todos manejan en la misma ciudad el mismo tiempo: recoge pasajeros y gana al reloj.') },
    { n: 3, icon: Trophy, edge: '#f97316', h: t('Answer well', 'Responde bien'), p: t('Understand where each passenger wants to go and fix the traffic-light questions. The most money wins.', 'Entiende a dónde va cada pasajero y resuelve los semáforos. Gana quien más dinero junte.') },
  ];
  return (
    <Shell>
      <div className="rc-scroll h-full px-4 pt-[max(14px,env(safe-area-inset-top))] pb-10">
        <div className="mx-auto flex max-w-[980px] flex-col items-center">
          <div className="flex w-full items-center justify-between">
            <Link to="/games" className="grid h-11 w-11 place-items-center rounded-full bg-white/12 hover:bg-white/20" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
            <GameLangToggle />
          </div>
          <div className="relative mt-2 w-full max-w-[760px] overflow-hidden rounded-[28px] shadow-[0_14px_40px_rgba(0,0,0,.45)]">
            <img src="/covers/taxi-rush.webp?v=2" alt="" aria-hidden className="h-[190px] w-full object-cover sm:h-[260px]" draggable={false} />
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-t from-[#0b0b0c]/90 via-[#0b0b0c]/30 to-transparent pt-24"><Title size={46} /></div>
          </div>
          <p className="mt-4 max-w-[640px] text-center text-[16px] font-bold text-white/90">{t('The teacher opens a room on the projector, the students scan the QR and everybody drives their own taxi in the same city: rounds of 3 to 8 minutes, the money adds up round after round. Every fare and every traffic light is English.', 'El profe abre una sala en el proyector, los estudiantes escanean el QR y todos manejan su propio taxi en la misma ciudad: rondas de 3 a 8 minutos, con el dinero sumándose ronda tras ronda. Cada pasajero y cada semáforo es inglés.')}</p>
          <div className="rc-panel mt-3 px-4 py-2.5"><Rule /></div>
          <div className="mt-4 grid w-full max-w-[640px] gap-3 sm:grid-cols-2">
            <Link to="/taxi/host"><Btn tone="yellow" className="h-16 w-full text-[19px]"><GraduationCap size={24} /> {t("I'm the teacher", 'Soy el profe')}</Btn></Link>
            <Link to="/taxi/join"><Btn tone="white" className="h-16 w-full text-[19px]"><Users size={22} /> {t('Join with a code', 'Unirme con código')}</Btn></Link>
          </div>
          <div className="mt-5 grid w-full gap-3 sm:grid-cols-3">
            {steps.map((x) => (
              <div key={x.n} className="flex items-start gap-3 rounded-[20px] p-3.5" style={{ background: `linear-gradient(160deg, ${x.edge}44, rgba(14,14,20,.9))`, boxShadow: `inset 0 0 0 2px ${x.edge}` }}>
                <x.icon size={30} className="shrink-0 text-[#ffd21a]" />
                <div>
                  <div className="flex items-center gap-2 text-[17px] font-black"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#ff3d6e] text-[14px]">{x.n}</span>{x.h}</div>
                  <div className="mt-1 text-[14px] font-semibold text-white/80">{x.p}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4">{noRelay()}</div>
          <Link to="/play/taxi-rush" className="mt-5 text-[14px] font-extrabold text-white/60 underline">{t('Play Taxi Rush alone instead', 'Jugar Taxi Rush solo')}</Link>
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ join */
function Join() {
  useGameLang();
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(savedName);
  const [color, setColor] = useState(savedColor);
  useEffect(ready, []);
  const ok = /^[A-Z0-9]{4,8}$/.test(code) && cleanName(name).length >= 2;
  const go = () => { if (!ok) return; store('taxi:name', cleanName(name)); store('taxi:color', color); nav(`/taxi/live/${code}`); };
  return (
    <Shell>
      <div className="grid h-full place-items-center overflow-y-auto p-4">
        <div className="rc-panel w-full max-w-[440px] p-5">
          <div className="mb-3 flex items-center gap-3">
            <Link to="/taxi/class" className="grid h-10 w-10 place-items-center rounded-2xl bg-white/12" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
            <h1 className="text-[26px] font-black">{t('Join the shift', 'Unirme al turno')}</h1>
          </div>
          <label htmlFor="tx-code" className="text-[12px] font-extrabold tracking-wide text-white/60 uppercase">{t('Room code', 'Código de la sala')}</label>
          <input id="tx-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" onKeyDown={(e) => e.key === 'Enter' && go()}
            className="mt-1 h-16 w-full rounded-2xl border-[3px] border-white/20 bg-white text-center text-[38px] font-black tracking-[0.2em] text-[#10204a] outline-none focus:border-[#ffd23f]" />
          <label htmlFor="tx-name" className="mt-4 block text-[12px] font-extrabold tracking-wide text-white/60 uppercase">{t('Your name', 'Tu nombre')}</label>
          <input id="tx-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 18))} placeholder={t('Your name', 'Tu nombre')} autoFocus={!!param} onKeyDown={(e) => e.key === 'Enter' && go()}
            className="mt-1 h-12 w-full rounded-2xl border-[3px] border-white/20 bg-white px-4 text-[18px] font-extrabold text-[#10204a] outline-none focus:border-[#ffd23f]" />
          <div className="mt-4 text-[12px] font-extrabold tracking-wide text-white/60 uppercase">{t('Your taxi', 'Tu taxi')}</div>
          <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={t('Taxi colour', 'Color del taxi')}>
            {PAINTS.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={c} onClick={() => setColor(c)}
                className={cn('grid h-11 w-11 place-items-center rounded-2xl border-[3px] transition-transform', color === c ? 'scale-110 border-white' : 'border-white/15')} style={{ background: c }}>
                {color === c && <Check size={18} className="text-black/70" strokeWidth={4} />}
              </button>
            ))}
          </div>
          <Btn tone="green" className="mt-5 h-14 w-full text-[20px]" disabled={!ok} onClick={go}>{t('Join!', '¡Entrar!')}</Btn>
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ student */
function TaxiPlayRoute() {
  useGameLang();
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<TaxiClient | null>(null);
  const post = useRef<((m: Record<string, unknown>) => void) | null>(null);
  useEffect(() => {
    const name = savedName();
    if (cleanName(name).length < 2) { nav(`/taxi/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('taxi:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('taxi:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new TaxiClient(code.toUpperCase(), peer, cleanName(name), savedColor());
    const send = (cfg: NonNullable<ReturnType<TaxiClient['goNow']>>) => post.current?.({ type: 'go', r: cfg.r, secs: cfg.secs, left: cfg.left, pace: cfg.pace, base: cfg.base });
    c.onGo = send;
    c.onEnd = (r) => post.current?.({ type: 'end', r });
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __txc: unknown }).__txc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  useClient(client);
  if (!client) return null;
  if (client.status !== 'ok') {
    return (
      <Shell>
        <div className="grid h-full place-items-center p-6 text-center">
          <div>
            <div className="text-[24px] font-black">{client.status === 'kicked' ? t('The teacher removed you from the room', 'El profe te sacó de la sala') : t('The room is full', 'La sala está llena')}</div>
            <Link to="/taxi/class" className="mt-4 inline-block"><Btn tone="white">{t('Back', 'Volver')}</Btn></Link>
          </div>
        </div>
      </Shell>
    );
  }
  const onGame = (d: Record<string, unknown>) => {
    const stat = () => ({ m: Number(d.m) || 0, d: Number(d.d) || 0, c: Number(d.c) || 0, a: Number(d.a) || 0 });
    if (d.type === 'ready') {
      post.current?.({ type: 'init', name: client.name, color: client.color });
      const g = client.goNow();
      if (g && client.pub?.ph === 'round') post.current?.({ type: 'go', r: g.r, secs: g.secs, left: g.left, pace: g.pace, base: g.base });
    } else if (d.type === 'st') client.out.state(Number(d.r), stat());
    else if (d.type === 'fin') client.out.finish(Number(d.r), stat());
  };
  return (
    <div className="fixed inset-0 bg-black">
      <ModuleFrame src={FRAME_SRC} title="Taxi Rush" backTo="/taxi/class" accent="#ffd21a" immersive onGameMessage={onGame} postRef={post} />
      <StudentOverlay client={client} />
    </div>
  );
}

function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rc-panel pointer-events-auto w-full max-w-[460px]', className)}>{children}</div>;
}

/** The room's messages over the game: waiting room, results of every round, podium. */
function StudentOverlay({ client }: { client: TaxiClient }) {
  useGameLang();
  const pub = client.pub;
  const secs = useCountdown(client.nextAt);
  const online = (pub?.players ?? []).filter((p) => p.online);
  const inRound = !!pub && pub.ph === 'round' && !!client.cfg && client.cfg.r === pub.round;
  const racing = client.racing;
  let body: ReactNode = null;
  if (client.net !== 'open' || !pub) {
    body = <Panel className="p-3 text-center text-[15px] font-black">{t('Connecting to room', 'Conectando a la sala')} <b>{client.code}</b>…</Panel>;
  } else if (pub.ph === 'lobby') {
    body = (
      <Panel className="flex flex-col gap-2.5 p-3">
        <div className="flex items-center gap-2 rounded-2xl bg-white/8 px-3 py-2.5 text-[15px] font-black">
          <span className="relative flex h-3 w-3 shrink-0"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7dff9a] opacity-70" /><span className="relative inline-flex h-3 w-3 rounded-full bg-[#2fd27a]" /></span>
          <span>{t("You're in! Your teacher will start the shift.", '¡Ya estás! Tu profe va a empezar el turno.')}</span>
        </div>
        {online.length > 0 && (
          <div className="flex flex-wrap gap-1.5 [@media(max-height:560px)]:hidden">
            <span className="flex items-center gap-1 text-[12px] font-extrabold text-white/60"><Users size={14} /> {online.length}</span>
            {online.slice(0, 30).map((p) => <span key={p.peer} className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-extrabold', p.peer === client.peer ? 'bg-white text-[#10204a]' : 'bg-white/10')}><Cab color={p.color} size={13} />{p.name}</span>)}
          </div>
        )}
      </Panel>
    );
  } else if (racing) {
    body = null; // the game has the whole screen
  } else if (pub.ph === 'round' && !inRound) {
    body = <Panel className="p-3 text-center text-[15px] font-black">{t('A round is on. You will join the next one!', 'Hay una ronda en curso. ¡Entras en la siguiente!')}</Panel>;
  } else if (pub.ph === 'round' && client.finished) {
    body = <Panel className="p-3 text-center"><div className="rc-num text-[26px] text-[#ffd23f]">{t("TIME'S UP!", '¡SE ACABÓ!')}</div><div className="mt-1 text-[14px] font-bold text-white/80">{t('Waiting for your classmates…', 'Esperando a tus compañeros…')}</div><div className="mt-1 text-[18px] font-black text-[#7dff9a]">${client.last.m} · {client.last.d} {t('passengers', 'pasajeros')}</div></Panel>;
  } else if (pub.ph === 'results') {
    body = <ResultsPanel client={client} pub={pub} secs={secs} />;
  } else if (pub.ph === 'podium') {
    body = <PodiumPanel client={client} pub={pub} />;
  }
  return (
    <div className="text-white font-sans pointer-events-none fixed inset-0 z-[60] flex flex-col p-3 pt-[max(10px,env(safe-area-inset-top))] pb-[max(12px,env(safe-area-inset-bottom))]">
      <style>{CSS}</style>
      {!racing && (
        <div className="pointer-events-auto flex items-center gap-2">
          <Link to="/taxi/class" className="grid h-11 w-11 place-items-center rounded-2xl bg-black/60 text-white hover:bg-black/80" aria-label={t('Leave', 'Salir')}><ArrowLeft /></Link>
          <div className="rc-panel flex items-center gap-2 px-3 py-2 text-[14px] font-black">{client.net === 'open' ? <Wifi size={16} className="text-[#7dff9a]" /> : <WifiOff size={16} className="text-[#ff8a8a]" />}{t('Room', 'Sala')} {client.code}</div>
          <div className="ml-auto"><GameLangToggle /></div>
        </div>
      )}
      <div className="mt-auto flex justify-center">{body}</div>
    </div>
  );
}

function ResultTable({ rows, me, max = 30 }: { rows: TaxiRow[]; me?: string; max?: number }) {
  const mine = rows.findIndex((r) => r.peer === me);
  const shown = rows.slice(0, max);
  if (mine >= max) shown.push(rows[mine]);
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center gap-2 px-2 text-[11px] font-extrabold tracking-wide text-white/50 uppercase">
        <span className="w-5" /><span className="min-w-0 flex-1">{t('Driver', 'Conductor')}</span><span className="w-9 text-center" title={t('Passengers', 'Pasajeros')}>🧍</span><span className="w-10 text-center">✓</span><span className="w-14 text-right">{t('Round', 'Ronda')}</span><span className="w-14 text-right">{t('Total', 'Total')}</span>
      </div>
      {shown.map((r) => (
        <div key={r.peer} className={cn('flex items-center gap-2 rounded-lg px-2 py-1 text-[13.5px] font-bold tabular-nums', r.peer === me ? 'bg-white text-[#10204a]' : 'bg-white/6')}>
          <span className="w-5 text-right font-black" style={{ color: r.peer === me ? undefined : PLACE_COL[r.place - 1] }}>{r.place}</span>
          <span className="flex min-w-0 flex-1 items-center gap-1.5"><Cab color={r.color} size={14} /><span className="truncate">{r.name}</span></span>
          <span className="w-9 text-center">{r.delivered}</span>
          <span className="w-10 text-center text-[#16a34a]">{r.asked ? Math.round((r.right / r.asked) * 100) : 0}%</span>
          <b className="w-14 text-right">${r.money}</b><span className="w-14 text-right opacity-80">${r.total}</span>
        </div>
      ))}
    </div>
  );
}

function seriesLabel(pub: TaxiPub | null) {
  const s = pub?.series; if (!s) return null;
  return `${t('Round', 'Ronda')} ${Math.max(1, s.round)} ${t('of', 'de')} ${s.rounds}`;
}

function ResultsPanel({ client, pub, secs }: { client: TaxiClient; pub: TaxiPub; secs: number }) {
  const res = client.results;
  const mine = res?.find((r) => r.peer === client.peer);
  const more = !!pub.series && pub.series.round < pub.series.rounds;
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[460px]">
      <Panel className="rc-scroll flex max-h-[calc(100dvh-90px)] flex-col p-4">
        {mine ? (
          <div className="flex items-end justify-center gap-2">
            <span className="rc-num text-[50px] leading-none" style={{ color: PLACE_COL[mine.place - 1] ?? '#fff' }}>{mine.place}{['st', 'nd', 'rd'][mine.place - 1] ?? 'th'}</span>
            <span className="mb-1 text-[15px] font-black text-white/75">{t('of', 'de')} {res!.length}</span>
          </div>
        ) : <div className="rc-num text-center text-[30px] text-[#ffd23f]">{t("TIME'S UP!", '¡SE ACABÓ!')}</div>}
        <div className="mt-1 flex items-center justify-center gap-3 text-[16px] font-black">
          <span className="text-[#7dff9a]">${mine?.money ?? client.last.m}</span><span>🧍 {mine?.delivered ?? client.last.d}</span><span className="text-[#ffd23f]">✓ {mine?.right ?? client.last.c}/{mine?.asked ?? client.last.a}</span>
        </div>
        {seriesLabel(pub) && <div className="text-center text-[12.5px] font-bold text-white/60">{seriesLabel(pub)}</div>}
        <div className="mt-2.5">{res ? <ResultTable rows={res} me={client.peer} max={8} /> : <div className="rounded-xl bg-white/8 px-3 py-2.5 text-center text-[14px] font-bold text-white/80">{t('Waiting for your classmates…', 'Esperando a tus compañeros…')}</div>}</div>
        <div className="mt-2 flex items-center justify-center gap-2 rounded-xl bg-[#ffd23f] px-3 py-2 text-[14px] font-black text-[#2a1d00]">
          {more ? <><Flag size={16} />{t('Next round', 'Siguiente ronda')} ({pub.series!.round + 1}/{pub.series!.rounds})</> : <><Trophy size={16} />{t('Final podium', 'Podio final')}</>}
          {secs > 0 && <span className="rounded-full bg-black/15 px-2 tabular-nums">{secs} s</span>}
        </div>
      </Panel>
    </motion.div>
  );
}

function Totals({ players, me }: { players: { peer: string; name: string; color: string; total: number }[]; me?: string }) {
  const rows = [...players].sort((a, b) => b.total - a.total);
  return (
    <div className="flex flex-col gap-0.5">
      {rows.map((p, i) => (
        <div key={p.peer} className={cn('flex items-center gap-2 rounded-lg px-2 py-1 text-[14px] font-bold', p.peer === me ? 'bg-white text-[#10204a]' : 'bg-white/6')}>
          <span className="w-5 text-right font-black tabular-nums" style={{ color: p.peer === me ? undefined : PLACE_COL[i] }}>{i + 1}</span><Cab color={p.color} size={14} />
          <span className="min-w-0 flex-1 truncate">{p.name}</span><b className="tabular-nums">${p.total}</b>
        </div>
      ))}
    </div>
  );
}

function PodiumPanel({ client, pub }: { client: TaxiClient; pub: TaxiPub }) {
  const players = pub.players.map((p) => ({ ...p, total: client.totals?.[p.peer] ?? p.total })).filter((p) => p.online || p.total > 0);
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[460px]">
      <Panel className="rc-scroll max-h-[calc(100dvh-90px)] p-4">
        <div className="rc-num text-center text-[28px] text-[#ffd23f]">{t('CLASS PODIUM', 'PODIO DE LA CLASE')}</div>
        <div className="mt-2"><Totals players={players} me={client.peer} /></div>
      </Panel>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ teacher */
function HostRoute() {
  const [host, setHost] = useState<TaxiHost | null>(null);
  useEffect(() => {
    if (!relayConfigured()) return;
    const h = new TaxiHost(makeCode());
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __txh: unknown }).__txh = h;
    return () => h.close();
  }, []);
  useEffect(ready, []);
  if (!relayConfigured()) return <Shell><div className="grid h-full place-items-center p-6 text-center text-[18px] font-bold">{t('The live game server is not set up.', 'El servidor de juego en vivo no está configurado.')}</div></Shell>;
  if (!host) return null;
  return <HostScreen host={host} />;
}

function useHost(h: TaxiHost) {
  const [, force] = useState(0);
  useEffect(() => h.subscribe(() => force((n) => n + 1)), [h]);
}

const Lbl = ({ children }: { children: ReactNode }) => <div className="mb-1 px-1 text-[11.5px] font-extrabold tracking-wide text-white/60 uppercase">{children}</div>;

function HostScreen({ host }: { host: TaxiHost }) {
  useGameLang();
  useHost(host);
  useEffect(() => { const prev = document.title; document.title = 'Taxi Rush · Live'; return () => { document.title = prev; }; }, []);
  const ph = host.phase, set = host.set, online = host.online;
  const live = ph === 'round' ? host.live() : [];
  const top = Math.max(1, ...live.map((r) => r.money));
  const left = Math.ceil(host.left / 1000);
  const secs = Math.ceil(host.nextIn / 1000);
  const sLabel = host.series ? `${t('Round', 'Ronda')} ${host.series.round}/${host.series.rounds}` : '';
  return (
    <Shell>
      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start gap-2 p-3 sm:p-4">
        <Link to="/taxi/class" className="pointer-events-auto grid h-11 w-11 place-items-center rounded-2xl bg-black/50 text-white hover:bg-black/70" aria-label={t('Exit', 'Salir')}><ArrowLeft /></Link>
        <div className="pointer-events-auto rc-panel flex items-center gap-2 px-2 py-1.5">
          <JoinQr path="/taxi/join" code={host.code} size={40} label={t('Show the QR full screen', 'Mostrar el QR en grande')} />
          <div className="pr-1"><div className="text-[11px] font-extrabold text-white/60 uppercase">{t('Code', 'Código')}</div><div className="text-[22px] leading-none font-black tracking-[0.12em]" data-testid="host-code">{host.code}</div></div>
          <span className={cn('ml-1 h-2.5 w-2.5 rounded-full', host.net === 'open' ? 'bg-[#2fd27a]' : 'bg-[#ff8a8a]')} title={host.net} />
        </div>
        {ph === 'round' && <div className="rc-panel px-3 py-1.5"><div className="text-[11px] font-extrabold tracking-wide text-white/60 uppercase">{sLabel} · {set.minutes} min · {t(...PACE_LABEL[set.pace])}</div><div className="text-[18px] leading-tight font-black text-[#ffd21a]">{t('Taxi Rush LIVE', 'Taxi Rush EN VIVO')}</div></div>}
        <div className="pointer-events-auto ml-auto"><GameLangToggle /></div>
      </div>

      {/* lobby: QR, settings and the students */}
      {ph === 'lobby' && (
        <div className="rc-scroll absolute inset-0 p-3 pt-[76px] sm:p-5 sm:pt-[84px]">
          <div className="mx-auto grid max-w-[1180px] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
            <div className="rc-panel flex flex-col items-center gap-3 p-5 text-center">
              <Title size={30} />
              <div className="text-[15px] font-black text-white/80">{t('Scan to join', 'Escanea para entrar')}</div>
              <JoinQr path="/taxi/join" code={host.code} size={230} label={t('Show the QR full screen', 'Mostrar el QR en grande')} />
              <div className="rounded-2xl bg-white px-5 py-1 text-[46px] leading-none font-black tracking-[0.15em] text-[#10204a]">{host.code}</div>
              <div className="text-[14px] font-bold text-white/70" data-testid="join-link">{location.origin}/taxi/join/{host.code}</div>
              <div className="rc-panel w-full px-3 py-2"><Rule className="justify-center" /></div>
            </div>
            <div className="rc-panel flex flex-col gap-3 p-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <div><Lbl>{t('Round length', 'Duración de cada ronda')}</Lbl>
                  <Seg value={String(set.minutes) as '5'} onChange={(v) => host.configure({ minutes: Number(v) })} options={MINUTES.map((m) => ({ id: String(m) as '5', label: `${m} min` }))} /></div>
                <div><Lbl>{t('Rounds', 'Rondas')}</Lbl>
                  <Stepper value={set.rounds} min={1} max={5} onChange={(rounds) => host.configure({ rounds })} label={t('Rounds', 'Rondas')} /></div>
              </div>
              <div><Lbl>{t('Pace of the fare clock', 'Ritmo del reloj de la tarifa')}</Lbl>
                <Seg<Pace> value={set.pace} onChange={(pace) => host.configure({ pace })} options={PACES.map((p) => ({ id: p, label: t(...PACE_LABEL[p]) }))} /></div>
              <div className="rounded-2xl bg-white/8 px-3 py-2 text-[12.5px] font-bold text-white/65">{t(`Each round starts by itself ${NEXT_S} s after the results (you can pause it). The money adds up; podium at the end.`, `Cada ronda empieza sola ${NEXT_S} s después de los resultados (puedes pausar). El dinero se suma; podio al final.`)}</div>
              <div>
                <div className="mb-1 flex items-center gap-1.5 px-1 text-[11.5px] font-extrabold tracking-wide text-white/60 uppercase"><Users size={14} /> {t('Students', 'Estudiantes')} (<span data-testid="student-count">{online.length}</span>)</div>
                {online.length === 0 ? <div className="rounded-2xl bg-white/6 px-3 py-4 text-center text-[14px] font-bold text-white/60">{t('Waiting for students… they scan the QR or type the code.', 'Esperando estudiantes… escanean el QR o escriben el código.')}</div> : (
                  <div className="flex flex-wrap gap-1.5">
                    {online.map((p) => (
                      <span key={p.peer} data-testid="student-chip" className="inline-flex items-center gap-1.5 rounded-full bg-white/10 py-1 pr-1 pl-2.5 text-[13.5px] font-extrabold">
                        <Cab color={p.color} size={15} />{p.name}{p.total !== 0 && <span className="text-[#ffd23f]">${p.total}</span>}
                        <button type="button" onClick={() => host.kick(p.peer)} className="grid h-5 w-5 place-items-center rounded-full bg-white/10 hover:bg-[#ff4757]" aria-label={`${t('Remove', 'Quitar')} ${p.name}`}><X size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-auto flex gap-2">
                <Btn tone="green" data-testid="start" className="h-14 flex-1 text-[20px]" disabled={!online.length || host.net !== 'open'} onClick={() => host.start()}><Play size={22} fill="currentColor" /> {host.more ? `${t('CONTINUE', 'SEGUIR')} · ${host.series!.round + 1}/${host.series!.rounds}` : t('START', 'EMPEZAR')} · {set.rounds > 1 ? `${set.rounds} ${t('rounds', 'rondas')}` : t('1 round', '1 ronda')}</Btn>
                {host.round > 0 && <Btn tone="ghost" className="h-14" onClick={() => host.podium()}><Trophy size={19} /> {t('Podium', 'Podio')}</Btn>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* round: the clock and the live scoreboard */}
      {ph === 'round' && (
        <div className="absolute inset-0 flex flex-col gap-3 p-3 pt-[76px] sm:p-5 sm:pt-[84px]">
          <div className="flex items-center justify-center gap-4">
            <div className="rc-num text-[clamp(44px,9vh,92px)] leading-none text-[#ffd23f]" data-testid="clock">{mmss(left)}</div>
            <Btn tone="white" className="h-12" onClick={() => host.endRound()}><Square size={17} fill="currentColor" /> {t('End round', 'Terminar ronda')}</Btn>
          </div>
          <div className="rc-panel rc-scroll mx-auto flex min-h-0 w-full max-w-[1000px] flex-col gap-1 p-3" data-testid="scoreboard">
            <div className="flex items-center justify-between px-1 pb-1 text-[12px] font-extrabold text-white/60 uppercase"><span>{t('Live score', 'Puntaje en vivo')}</span><span>$ · 🧍 · ✓</span></div>
            {live.map((r) => (
              <div key={r.peer} data-testid="score-row" className="relative flex items-center gap-2 overflow-hidden rounded-xl bg-white/6 px-2.5 py-1.5 text-[15px] font-bold tabular-nums">
                <span className="absolute inset-y-0 left-0 bg-white/10 transition-[width] duration-700" style={{ width: `${(r.money / top) * 100}%` }} />
                <span className="relative w-6 text-right font-black" style={{ color: PLACE_COL[r.place - 1] }}>{r.place}</span>
                <span className="relative flex min-w-0 flex-1 items-center gap-2"><Cab color={r.color} size={17} /><span className="truncate">{r.name}</span>{r.done && <Flag size={14} className="text-[#7dff9a]" />}</span>
                <span className="relative w-16 text-right text-[#7dff9a]">${r.money}</span><span className="relative w-10 text-center">{r.delivered}</span>
                <span className="relative w-16 text-right text-[#ffd23f]">{r.right}/{r.asked}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* results of the round */}
      {ph === 'results' && host.results && (
        <div className="rc-scroll absolute inset-0 grid place-items-center p-3 pt-[76px]">
          <div className="rc-panel w-full max-w-[720px] p-4">
            <div className="rc-num text-center text-[30px] text-[#ffd23f]">{t('RESULTS', 'RESULTADOS')} · {sLabel || `${t('Round', 'Ronda')} ${host.round}`}</div>
            <div className="mt-2" data-testid="results"><ResultTable rows={host.results} /></div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn tone={host.more ? 'green' : 'yellow'} className="min-w-[220px] flex-1" onClick={() => host.next()}>
                {host.more ? <><SkipForward size={19} /> {t('Next round', 'Siguiente ronda')} ({host.series!.round + 1}/{host.series!.rounds})</> : <><Trophy size={19} /> {t('Final podium', 'Podio final')}</>}
                {host.nextAt > 0 && <span className="rounded-full bg-black/15 px-2 py-0.5 text-[14px] tabular-nums">{secs} s</span>}
              </Btn>
              {host.nextAt > 0 && <Btn tone="white" onClick={() => host.hold()}><Pause size={18} /> {t('Wait', 'Esperar')}</Btn>}
              {host.more && <Btn tone="ghost" onClick={() => host.podium()}><Trophy size={19} /> {t('End here', 'Terminar aquí')}</Btn>}
            </div>
          </div>
        </div>
      )}

      {/* session podium */}
      {ph === 'podium' && <Podium host={host} />}
    </Shell>
  );
}

function Podium({ host }: { host: TaxiHost }) {
  const rank = host.ranking().slice();
  const three = rank.slice(0, 3);
  // 2nd, 1st, 3rd
  const order = [three[1], three[0], three[2]];
  const h = [62, 100, 44];
  const cols = ['#e3e8f0', '#ffd23f', '#e59a5c'];
  return (
    <div className="rc-scroll absolute inset-0 flex flex-col items-center gap-4 p-3 pt-[76px] sm:p-5 sm:pt-[84px]" data-testid="podium">
      <div className="rc-num text-[clamp(30px,6vh,56px)] text-[#ffd23f]">{t('CLASS PODIUM', 'PODIO DE LA CLASE')}</div>
      <div className="flex w-full max-w-[760px] items-end justify-center gap-3">
        {order.map((p, i) => p && (
          <motion.div key={p.peer} initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + (i === 1 ? 0.5 : i === 0 ? 0.25 : 0) }} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <Cab color={p.color} size={i === 1 ? 54 : 40} />
            <div className="max-w-full truncate text-[clamp(16px,2.6vh,26px)] font-black">{p.name}</div>
            <div className="text-[clamp(16px,2.6vh,26px)] font-black text-[#7dff9a]">${p.total}</div>
            <div className="grid w-full place-items-center rounded-t-2xl text-[40px] font-black text-[#10204a]" style={{ height: `${h[i] * 1.6}px`, background: cols[i === 1 ? 1 : i === 0 ? 0 : 2] }}>{i === 1 ? 1 : i === 0 ? 2 : 3}</div>
          </motion.div>
        ))}
      </div>
      <div className="rc-panel w-full max-w-[720px] p-3">
        <Totals players={rank.map(({ peer, name, color, total }) => ({ peer, name, color, total }))} />
        <div className="mt-3 flex gap-2">
          <Btn tone="green" className="flex-1" onClick={() => host.toLobby()}><Flag size={19} /> {t('New session', 'Nueva sesión')}</Btn>
          <Link to="/taxi/class"><Btn tone="ghost"><Home size={19} /></Btn></Link>
        </div>
      </div>
    </div>
  );
}

/** Routes: the landing, the teacher's projector, joining with a code and a student's phone. */
export default function TaxiLiveApp() {
  return (
    <Routes>
      <Route index element={<ClassHome />} />
      <Route path="class" element={<ClassHome />} />
      <Route path="host" element={<HostRoute />} />
      <Route path="join" element={<Join />} />
      <Route path="join/:code" element={<Join />} />
      <Route path="live/:code" element={<TaxiPlayRoute />} />
    </Routes>
  );
}
