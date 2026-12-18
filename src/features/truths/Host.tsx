/* Two Truths & a Lie — the teacher's big screen: the room code and QR, the settings, the students,
   the sphere that grows with every sentence, the six-second spin, the three sentences to vote on,
   the reveal with points and the podium. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Hand, LogOut, Music, Pause, Play, RotateCcw, SkipForward, Sparkles, Trophy, Users, Volume2, VolumeX, Wifi, WifiOff, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { JoinQr } from '@/components/ui/JoinQr';
import { GameLangToggle } from '@/components/GameLangToggle';
import { t, useGameLang } from '@/lib/gameLang';
import { LIMITS, LOSE, VOTE_CHOICES, WIN, colorOf, type Phase, type TruthsHost } from './live';
import { Sphere, lowEnd } from './sphere';
import { duck, play, prefs, setMusic, setSfx, startMusic, stopMusic, unlock } from './audio';
import { Avatar, Btn, Confetti, LIE, Logo, OPT, Ring, Shell, TRUTH, useTicker } from './ui';

function useHost(h: TruthsHost) {
  const [, force] = useState(0);
  useEffect(() => h.subscribe(() => force((n) => n + 1)), [h]);
}

export function HostScreen({ host, onExit }: { host: TruthsHost; onExit: () => void }) {
  useGameLang();
  useHost(host);
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const [sphere, setSphere] = useState<Sphere | null>(null);
  const [noGl, setNoGl] = useState(false);
  const [, setSnd] = useState(0);
  const ph = host.phase;
  const pub = host.pub();

  // the sphere
  useEffect(() => {
    if (!box.current) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const s = new Sphere(box.current, { reduced, low: lowEnd() });
    if (!s.ok) { setNoGl(true); return; }
    s.onFail = () => { setNoGl(true); setSphere(null); };
    s.setExpected(host.expected);
    s.seed(host.pieces.map((p) => colorOf(p.color)));
    setSphere(s);
    if (import.meta.env.DEV) (window as unknown as { __tts: unknown }).__tts = s;
    return () => s.dispose();
  }, [host]);
  // the sphere follows the phase
  useEffect(() => {
    if (!sphere) return;
    if (ph === 'lobby') sphere.mode('idle');
    else if (ph === 'write') { if (host.filled === 0) sphere.clear(); sphere.mode('form'); }
    else if (ph === 'spin') sphere.mode('spin', host.left || 6000);
    else if (ph === 'vote' || ph === 'reveal') sphere.mode('halo');
    else if (ph === 'podium') sphere.mode('show');
  }, [ph, sphere, host]);
  useEffect(() => { sphere?.setExpected(pub.expected); }, [sphere, pub.expected]);

  // sounds and the sphere's pieces
  useEffect(() => {
    host.onPiece = (c) => { sphere?.addPiece(colorOf(c)); play('piece'); };
    host.onJoin = () => play('join');
    host.onSpin = () => { play('ignite'); duck(0.3, 0.8); };
    host.onVote = () => { play('burst'); setTimeout(() => play('cards'), 380); duck(0.55, 1); };
    host.onVoteIn = () => play('vote');
    host.onReveal = () => { play('reveal'); duck(1, 1.5); };
    host.onPodium = () => { play('podium'); duck(1, 1); };
    return () => { host.onPiece = host.onJoin = host.onSpin = host.onVote = host.onVoteIn = host.onReveal = host.onPodium = null; };
  }, [host, sphere]);
  // music starts on the first tap (browsers need one)
  useEffect(() => {
    const go = () => { unlock(); startMusic(); };
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); stopMusic(false); };
  }, []);
  // last five seconds of the vote tick
  const secs = Math.ceil(host.left / 1000);
  const lastTick = useRef(0);
  useEffect(() => { if (ph === 'vote' && secs <= 5 && secs > 0 && secs !== lastTick.current) { lastTick.current = secs; play('tick'); } }, [ph, secs]);
  useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []);

  const end = () => {
    if (ph !== 'lobby' && ph !== 'podium' && !confirm(t('End the game for everybody?', '¿Terminar el juego para todos?'))) return;
    onExit();
    nav('/truths');
  };

  return (
    <Shell>
      <div ref={box} className="absolute inset-0" aria-hidden />
      {noGl && <CssSphere filled={pub.filled} expected={pub.expected} phase={ph} />}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_45%,transparent_45%,rgba(3,3,16,.7)_100%)]" />
      <div className="absolute inset-0 flex flex-col">
        <TopBar host={host} onEnd={end} onSound={() => setSnd((n) => n + 1)} />
        <div className="relative min-h-0 flex-1">
          {ph === 'lobby' && <Lobby host={host} />}
          {ph === 'write' && <Writing host={host} />}
          {ph === 'spin' && <Spinning host={host} />}
          {(ph === 'vote' || ph === 'reveal') && <Round host={host} />}
          {ph === 'podium' && <Podium host={host} onEnd={end} />}
        </div>
      </div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ top bar */
function TopBar({ host, onEnd, onSound }: { host: TruthsHost; onEnd: () => void; onSound: () => void }) {
  const p = prefs();
  const online = host.online.length;
  return (
    <div className="relative z-10 flex items-center gap-3 px-5 pt-4 pb-2">
      <Logo size={30} />
      <div className="flex-1" />
      {host.phase !== 'lobby' && (
        <div className="tt-glass flex items-center gap-3 rounded-2xl py-1.5 pr-2 pl-4">
          <div className="leading-tight">
            <div className="text-[11px] font-bold tracking-wider text-white/55 uppercase">{t('Join at', 'Únete en')} {location.host}/truths</div>
            <div className="text-[26px] font-black tracking-[0.18em] tabular-nums">{host.code}</div>
          </div>
          <JoinQr path="/truths/join" code={host.code} size={52} label={t('Show the QR big', 'Mostrar el QR en grande')} />
        </div>
      )}
      <div className="tt-glass flex h-12 items-center gap-1.5 rounded-2xl px-3 text-[15px] font-extrabold" title={t('Students connected', 'Estudiantes conectados')}>
        <Users size={18} className="opacity-70" /> {online}
        {host.net === 'open' ? <Wifi size={16} className="ml-1 text-[#2ee59d]" /> : <WifiOff size={16} className="ml-1 text-[#ff4d6d]" />}
      </div>
      <button type="button" onClick={() => { setMusic(!p.music); onSound(); }} aria-pressed={p.music} title={t('Music', 'Música')} aria-label={t('Music', 'Música')}
        className={cn('grid h-12 w-12 place-items-center rounded-2xl transition-colors', p.music ? 'bg-white text-[#14113a]' : 'tt-glass text-white/60')}><Music size={20} /></button>
      <button type="button" onClick={() => { setSfx(!p.sfx); onSound(); }} aria-pressed={p.sfx} title={t('Sound effects', 'Efectos de sonido')} aria-label={t('Sound effects', 'Efectos de sonido')}
        className={cn('grid h-12 w-12 place-items-center rounded-2xl transition-colors', p.sfx ? 'bg-white text-[#14113a]' : 'tt-glass text-white/60')}>{p.sfx ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
      <GameLangToggle className="h-12" />
      <button type="button" onClick={onEnd} title={t('End game', 'Terminar juego')} aria-label={t('End game', 'Terminar juego')} className="tt-glass grid h-12 w-12 place-items-center rounded-2xl text-white/80 hover:text-white"><LogOut size={20} /></button>
    </div>
  );
}

/* ------------------------------------------------------------------ lobby */
function Lobby({ host }: { host: TruthsHost }) {
  const s = host.set;
  const list = host.list;
  return (
    <div className="absolute inset-0 grid grid-cols-[minmax(300px,380px)_1fr_minmax(320px,400px)] gap-6 px-6 pb-6">
      <div className="tt-glass tt-in flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="text-[15px] font-bold text-white/70">{t('Scan or go to', 'Escanea o entra a')} <b className="text-white">{location.host}/truths</b></div>
        <JoinQr path="/truths/join" code={host.code} size={230} label={t('Show the QR big', 'Mostrar el QR en grande')} />
        <div>
          <div className="text-[12px] font-extrabold tracking-[0.2em] text-white/50 uppercase">{t('Room code', 'Código de la sala')}</div>
          <div className="text-[64px] leading-none font-black tracking-[0.16em] tabular-nums" style={{ textShadow: '0 0 30px rgba(179,136,255,.6)' }}>{host.code}</div>
        </div>
      </div>
      <div className="flex flex-col items-center justify-end pb-4 text-center">
        <div className="tt-in max-w-[560px] text-[clamp(18px,2.2vw,26px)] leading-snug font-bold text-white/85" style={{ textShadow: '0 2px 20px #000' }}>
          {t('Everyone writes truths and lies about themselves. Each sentence builds the sphere. Then the class votes: which one is the lie?', 'Cada uno escribe verdades y mentiras sobre sí mismo. Cada frase arma la esfera. Luego la clase vota: ¿cuál es la mentira?')}
        </div>
        <div className="mt-3 flex items-center gap-4 text-[17px] font-black">
          <span style={{ color: TRUTH }}>+{WIN} {t('right', 'acierto')}</span>
          <span style={{ color: LIE }}>{LOSE} {t('wrong', 'fallo')}</span>
        </div>
        <Btn className="mt-6 h-16 px-10 text-[22px]" disabled={list.length === 0} onClick={() => host.openWriting()}>
          <Sparkles size={24} /> {t('Start writing', 'Empezar a escribir')}
        </Btn>
        {list.length === 0 && <div className="mt-3 text-[14px] font-bold text-white/55">{t('Waiting for students to join…', 'Esperando que entren los estudiantes…')}</div>}
      </div>
      <div className="flex min-h-0 flex-col gap-4">
        <div className="tt-glass tt-in p-5">
          <div className="mb-3 text-[13px] font-extrabold tracking-wider text-white/55 uppercase">{t('Each student writes', 'Cada estudiante escribe')}</div>
          <Counter label={t('Truths', 'Verdades')} color={TRUTH} value={s.truths} min={LIMITS.truths[0]} max={LIMITS.truths[1]} onChange={(v) => host.configure({ truths: v })} />
          <Counter label={t('Lies', 'Mentiras')} color={LIE} value={s.lies} min={LIMITS.lies[0]} max={LIMITS.lies[1]} onChange={(v) => host.configure({ lies: v })} />
          <div className="mt-2 text-[13px] font-semibold text-white/55">{rounds(s.truths, s.lies)}</div>
          <div className="mt-4 mb-2 text-[13px] font-extrabold tracking-wider text-white/55 uppercase">{t('Time to vote', 'Tiempo para votar')}</div>
          <div className="flex gap-1.5 rounded-2xl bg-white/6 p-1">
            {VOTE_CHOICES.map((v) => (
              <button key={v} type="button" onClick={() => host.configure({ voteS: v })} aria-pressed={s.voteS === v}
                className={cn('h-10 flex-1 rounded-xl text-[15px] font-black transition-colors', s.voteS === v ? 'bg-white text-[#14113a]' : 'text-white/70 hover:bg-white/10')}>{v}s</button>
            ))}
          </div>
        </div>
        <Players host={host} className="min-h-0 flex-1" />
      </div>
    </div>
  );
}
function rounds(truths: number, lies: number) {
  const per = Math.max(1, Math.min(Math.floor(truths / 2), lies));
  return per === 1
    ? t('One round per student: 2 truths + 1 lie on screen.', 'Una ronda por estudiante: 2 verdades + 1 mentira en pantalla.')
    : t(`${per} rounds per student, 2 truths + 1 lie each.`, `${per} rondas por estudiante, 2 verdades + 1 mentira cada una.`);
}
function Counter({ label, color, value, min, max, onChange }: { label: string; color: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const b = 'grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-[22px] font-black hover:bg-white/18 disabled:opacity-25';
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="h-3.5 w-3.5 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />
      <span className="flex-1 text-[18px] font-extrabold">{label}</span>
      <button type="button" className={b} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} −`}>−</button>
      <span className="w-8 text-center text-[24px] font-black tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} +`}>+</button>
    </div>
  );
}

function Players({ host, className, showSent }: { host: TruthsHost; className?: string; showSent?: boolean }) {
  const list = host.list;
  return (
    <div className={cn('tt-glass flex flex-col p-4', className)}>
      <div className="mb-2 flex items-center justify-between px-1 text-[13px] font-extrabold tracking-wider text-white/55 uppercase">
        <span>{t('Students', 'Estudiantes')}</span>
        <span className="tabular-nums">{showSent ? `${host.authors.length}/${list.length}` : list.length}</span>
      </div>
      <div className="tt-scroll -mr-2 min-h-0 flex-1 pr-2">
        {list.length === 0 && <div className="py-6 text-center text-[14px] font-semibold text-white/45">{t('Nobody yet', 'Nadie todavía')}</div>}
        <ul className="grid gap-1">
          {list.map((p) => (
            <li key={p.peer} className="group tt-pop flex items-center gap-2.5 rounded-2xl px-2 py-1.5 hover:bg-white/6">
              <Avatar name={p.name} color={colorOf(p.color)} size={30} dim={!p.online} />
              <span className={cn('min-w-0 flex-1 truncate text-[16px] font-bold', !p.online && 'text-white/40')}>{p.name}</span>
              {showSent && (p.sentAt
                ? <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: TRUTH }} title={t('Sent', 'Enviado')}><Check size={15} strokeWidth={3.5} className="text-[#032217]" /></span>
                : <span className="h-2 w-2 animate-pulse rounded-full bg-white/40" title={t('Writing…', 'Escribiendo…')} />)}
              <button type="button" onClick={() => { if (confirm(t(`Remove ${p.name}?`, `¿Sacar a ${p.name}?`))) host.kick(p.peer); }} className="grid h-7 w-7 place-items-center rounded-lg text-white/0 group-hover:text-white/60 hover:bg-white/10 focus:text-white/60" aria-label={t(`Remove ${p.name}`, `Sacar a ${p.name}`)}><X size={15} /></button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ writing */
function Writing({ host }: { host: TruthsHost }) {
  useTicker(200, host.igniteIn > 0);
  const filled = host.filled, expected = host.expected, k = Math.min(1, filled / expected);
  const authors = host.authors.length, total = host.list.length;
  const ig = host.igniteIn;
  return (
    <div className="absolute inset-0 grid grid-cols-[minmax(280px,340px)_1fr_minmax(280px,340px)] gap-6 px-6 pb-6">
      <Players host={host} showSent className="tt-in min-h-0" />
      <div className="flex flex-col items-center justify-between pt-2 text-center">
        <div className="tt-in rounded-full bg-black/35 px-6 py-2 text-[clamp(18px,2vw,24px)] font-extrabold backdrop-blur" style={{ textShadow: '0 2px 12px #000' }}>
          {t('Write on your phone:', 'Escribe en tu celular:')} <span style={{ color: TRUTH }}>{host.set.truths} {t(host.set.truths === 1 ? 'truth' : 'truths', host.set.truths === 1 ? 'verdad' : 'verdades')}</span> + <span style={{ color: LIE }}>{host.set.lies} {t(host.set.lies === 1 ? 'lie' : 'lies', host.set.lies === 1 ? 'mentira' : 'mentiras')}</span>
        </div>
        <div className="w-full max-w-[560px]">
          <div className="mb-2 flex items-end justify-between text-[15px] font-extrabold">
            <span className="text-white/70">{t('Sentences on the sphere', 'Frases en la esfera')}</span>
            <span className="text-[30px] font-black tabular-nums">{filled}<span className="text-white/40">/{expected}</span></span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${k * 100}%`, background: 'linear-gradient(90deg,#4cc9ff,#b388ff,#ff5ec4,#ffb020)', boxShadow: '0 0 18px rgba(179,136,255,.7)' }} />
          </div>
          <div className="mt-5 flex flex-col items-center gap-2">
            {ig > 0
              ? <div className="tt-pop text-[22px] font-black" style={{ color: '#f9f871' }}>{t('Everybody is in! Lighting up in', '¡Ya están todos! Se enciende en')} {Math.ceil(ig / 1000)}…</div>
              : <Btn className="h-14 px-8 text-[19px]" disabled={authors === 0} onClick={() => host.ignite()}><Sparkles size={22} /> {t('Light up the sphere', 'Encender la esfera')}</Btn>}
            <div className="text-[13.5px] font-semibold text-white/55">
              {authors < total ? t(`${total - authors} still writing. Late sentences join at the end.`, `${total - authors} aún escriben. Las frases tardías entran al final.`) : t('It lights up by itself when everybody has sent.', 'Se enciende sola cuando todos envían.')}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-end">
        <div className="tt-glass tt-in p-5">
          <div className="text-[13px] font-extrabold tracking-wider text-white/55 uppercase">{t('Join late?', '¿Llegaste tarde?')}</div>
          <div className="mt-2 flex items-center gap-4">
            <JoinQr path="/truths/join" code={host.code} size={110} label={t('Show the QR big', 'Mostrar el QR en grande')} />
            <div className="text-[44px] font-black tracking-[0.14em] tabular-nums">{host.code}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ spin */
function Spinning({ host }: { host: TruthsHost }) {
  const r = host.pub().round;
  if (!r) return null;
  const c = colorOf(r.color);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-between pb-10">
      <div key={r.n} className="tt-pop flex flex-col items-center gap-3 pt-2">
        <div className="rounded-full bg-black/40 px-4 py-1 text-[15px] font-extrabold tracking-[0.2em] text-white/75 uppercase backdrop-blur">{t('Round', 'Ronda')} {r.n} / {r.of}</div>
        <div className="flex items-center gap-3 rounded-full px-5 py-2 backdrop-blur" style={{ background: `${c}26`, boxShadow: `0 0 0 2px ${c}88, 0 0 40px ${c}55` }}>
          <Avatar name={r.authorName} color={c} size={44} />
          <span className="text-[clamp(26px,3.2vw,40px)] font-black">{r.authorName}</span>
        </div>
      </div>
      <div className="tt-in text-[clamp(20px,2.4vw,30px)] font-black tracking-tight text-white/90" style={{ textShadow: '0 2px 20px #000', animationDelay: '.4s' }}>
        {t('Phones ready… find the lie!', 'Celulares listos… ¡encuentra la mentira!')}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ vote + reveal */
function Round({ host }: { host: TruthsHost }) {
  useTicker(200);
  const pub = host.pub();
  const r = pub.round;
  const revealing = host.phase === 'reveal';
  const total = host.set.voteS * 1000;
  if (!r) return null;
  const c = colorOf(r.color);
  return (
    <div className="absolute inset-0 flex flex-col px-8 pb-6">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-3 rounded-full bg-black/35 py-1.5 pr-5 pl-1.5 backdrop-blur" style={{ boxShadow: `0 0 0 1.5px ${c}77` }}>
          <Avatar name={r.authorName} color={c} size={40} />
          <div className="leading-tight">
            <div className="text-[12px] font-extrabold tracking-[0.18em] text-white/55 uppercase">{t('Round', 'Ronda')} {r.n}/{r.of}</div>
            <div className="text-[22px] font-black">{r.authorName}</div>
          </div>
        </div>
        <div className="flex-1 text-center">
          <div key={host.phase} className="tt-pop tt-title text-[clamp(30px,4vw,56px)]" style={{ textShadow: '0 4px 30px rgba(0,0,0,.6)' }}>
            {revealing ? <span style={{ color: LIE }}>{t('This was the lie!', '¡Esta era la mentira!')}</span> : t('Which one is the lie?', '¿Cuál es la mentira?')}
          </div>
        </div>
        {!revealing
          ? <div className="flex items-center gap-4"><VotedDots voted={pub.voted} voters={pub.voters} /><Ring ms={host.left} total={total} /></div>
          : <div className="w-[160px]" />}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-3 items-center gap-6 py-6">
        {r.sents.map((s, i) => <Card key={`${r.n}-${i}`} i={i} text={s} reveal={revealing} lie={r.lie === i} votes={r.votes[i] ?? 0} who={r.who[i] ?? []} totalVotes={r.votes.reduce((a, b) => a + b, 0)} />)}
      </div>
      <div className="flex items-center justify-center gap-3">
        {!revealing ? (
          <>
            <Btn tone="ghost" onClick={() => host.skip()} title={t('Skip this round, no points', 'Saltar esta ronda, sin puntos')}><SkipForward size={18} /> {t('Skip round', 'Saltar ronda')}</Btn>
            <Btn onClick={() => host.reveal()}><Hand size={18} /> {t('Reveal now', 'Revelar ya')}</Btn>
          </>
        ) : <RevealBar host={host} />}
      </div>
    </div>
  );
}
function VotedDots({ voted, voters }: { voted: number; voters: number }) {
  return (
    <div className="tt-glass rounded-2xl px-4 py-2 text-center">
      <div className="text-[30px] leading-none font-black tabular-nums">{voted}<span className="text-white/40">/{voters}</span></div>
      <div className="mt-1 text-[11.5px] font-extrabold tracking-wider text-white/55 uppercase">{t('voted', 'votaron')}</div>
    </div>
  );
}

function Card({ i, text, reveal, lie, votes, who, totalVotes }: { i: number; text: string; reveal: boolean; lie: boolean; votes: number; who: string[]; totalVotes: number }) {
  const o = OPT[i]!;
  const col = reveal ? (lie ? LIE : TRUTH) : o.c;
  const pct = totalVotes ? votes / totalVotes : 0;
  const big = text.length > 90 ? 'clamp(20px,1.9vw,30px)' : text.length > 55 ? 'clamp(23px,2.25vw,36px)' : 'clamp(26px,2.7vw,44px)';
  return (
    <div className="tt-card tt-card-in flex h-full max-h-[460px] min-h-[260px] flex-col p-6" style={{
      animationDelay: `${0.12 + i * 0.22}s`,
      background: `linear-gradient(165deg, ${col}2e, rgba(10,10,36,.82) 55%)`,
      boxShadow: `0 0 0 2px ${col}${reveal && !lie ? '66' : 'cc'}, 0 24px 60px rgba(0,0,0,.45), 0 0 ${reveal && lie ? 80 : 40}px ${col}${reveal && lie ? '88' : '44'}`,
      backdropFilter: 'blur(14px)', transform: reveal && lie ? 'scale(1.04)' : reveal ? 'scale(.97)' : undefined, opacity: reveal && !lie ? 0.88 : 1,
      transition: 'transform .6s cubic-bezier(.2,1.2,.4,1), box-shadow .6s, opacity .6s, background .6s',
    }}>
      <div className="flex items-center justify-between">
        <span className="grid h-14 w-14 place-items-center rounded-2xl text-[30px] font-black text-[#0b0b22]" style={{ background: o.c, boxShadow: `0 0 24px ${o.glow}` }}>{o.letter}</span>
        {reveal && <span className="tt-stamp rounded-xl border-[3px] px-3 py-1 text-[22px] font-black tracking-[0.12em]" style={{ color: col, borderColor: col, textShadow: `0 0 16px ${col}` }}>{lie ? t('LIE', 'MENTIRA') : t('TRUE', 'VERDAD')}</span>}
      </div>
      <div className="flex flex-1 items-center py-4">
        <p className="font-extrabold text-balance" style={{ fontSize: big, lineHeight: 1.18, textShadow: '0 2px 14px rgba(0,0,0,.5)' }}>{text}</p>
      </div>
      {reveal && (
        <div className="tt-in" style={{ animationDelay: '.3s' }}>
          <div className="mb-1.5 flex items-center justify-between text-[15px] font-black">
            <span style={{ color: col }}>{votes} {t(votes === 1 ? 'vote' : 'votes', votes === 1 ? 'voto' : 'votos')}</span>
            <span className="text-white/50 tabular-nums">{Math.round(pct * 100)}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: col, boxShadow: `0 0 12px ${col}`, transition: 'width 1s cubic-bezier(.2,.8,.2,1) .4s' }} /></div>
          {who.length > 0 && <div className="mt-2 line-clamp-2 text-[13.5px] font-bold text-white/70">{who.slice(0, 12).join(' · ')}{who.length > 12 ? ` +${who.length - 12}` : ''}</div>}
        </div>
      )}
    </div>
  );
}

function RevealBar({ host }: { host: TruthsHost }) {
  const pub = host.pub();
  const winners = pub.players.filter((p) => p.delta > 0).length, losers = pub.players.filter((p) => p.delta < 0).length;
  const next = Math.ceil(host.left / 1000);
  const top = [...pub.players].sort((a, b) => b.score - a.score).slice(0, 6);
  return (
    <div className="flex w-full items-end gap-4">
      <div className="tt-glass tt-in flex flex-1 items-center gap-2 overflow-hidden px-4 py-2.5">
        <Trophy size={20} className="shrink-0 text-[#ffd166]" />
        {top.map((p, i) => (
          <div key={p.peer} className="flex min-w-0 items-center gap-1.5 rounded-xl bg-white/6 py-1 pr-3 pl-1">
            <span className="w-5 text-center text-[13px] font-black text-white/50">{i + 1}</span>
            <Avatar name={p.name} color={colorOf(p.color)} size={26} />
            <span className="max-w-[110px] truncate text-[15px] font-extrabold">{p.name}</span>
            <span className="text-[15px] font-black tabular-nums">{p.score}</span>
            {p.delta !== 0 && <span className="tt-pop text-[13px] font-black" style={{ color: p.delta > 0 ? TRUTH : LIE }}>{p.delta > 0 ? '+' : ''}{p.delta}</span>}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="mr-1 text-right text-[13px] leading-tight font-bold text-white/65">
          <div><span style={{ color: TRUTH }}>{winners}</span> {t('found it', 'acertaron')} · <span style={{ color: LIE }}>{losers}</span> {t('missed', 'fallaron')}</div>
          <div>{host.hold ? t('Paused', 'En pausa') : host.isLast ? t(`Podium in ${next}s`, `Podio en ${next}s`) : t(`Next round in ${next}s`, `Siguiente ronda en ${next}s`)}</div>
        </div>
        <Btn tone="ghost" className="w-12 px-0" onClick={() => host.toggleHold()} title={host.hold ? t('Resume', 'Seguir') : t('Pause', 'Pausar')} aria-label={host.hold ? t('Resume', 'Seguir') : t('Pause', 'Pausar')}>{host.hold ? <Play size={18} /> : <Pause size={18} />}</Btn>
        <Btn onClick={() => host.next()}>{host.isLast ? <><Trophy size={18} /> {t('Podium', 'Podio')}</> : <><SkipForward size={18} /> {t('Next', 'Siguiente')}</>}</Btn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ podium */
function Podium({ host, onEnd }: { host: TruthsHost; onEnd: () => void }) {
  const rank = host.ranking;
  const top = rank.slice(0, 3);
  const order = [top[1], top[0], top[2]];
  const H = [190, 260, 150];
  const PC = ['#e3e8f0', '#ffd166', '#e59a5c'];
  return (
    <div className="absolute inset-0 flex flex-col items-center px-8 pb-6">
      <Confetti />
      <div className="tt-pop tt-title tt-grad mt-1 text-[clamp(36px,4.6vw,64px)]">{t('Champions', 'Campeones')}</div>
      <div className="flex flex-1 items-end justify-center gap-5 pb-4">
        {order.map((p, k) => {
          if (!p) return <div key={k} className="w-[220px]" />;
          const place = k === 1 ? 1 : k === 0 ? 2 : 3;
          return (
            <div key={p.peer} className="tt-card-in flex w-[220px] flex-col items-center" style={{ animationDelay: `${[0.5, 0.9, 0.2][k]}s` }}>
              <Avatar name={p.name} color={colorOf(p.color)} size={place === 1 ? 86 : 68} />
              <div className="mt-2 max-w-full truncate text-[clamp(20px,2vw,28px)] font-black">{p.name}</div>
              <div className="text-[22px] font-black tabular-nums" style={{ color: PC[k] }}>{p.score}</div>
              <div className="mt-2 grid w-full place-items-start justify-center rounded-t-[22px] pt-3 text-[56px] font-black" style={{ height: H[k], background: `linear-gradient(180deg, ${PC[k]}55, ${PC[k]}14)`, boxShadow: `inset 0 0 0 2px ${PC[k]}88, 0 0 50px ${PC[k]}33`, color: PC[k] }}>{place}</div>
            </div>
          );
        })}
      </div>
      {rank.length > 3 && (
        <div className="tt-glass tt-in mb-4 flex max-w-[1100px] flex-wrap justify-center gap-2 px-4 py-3" style={{ animationDelay: '1.2s' }}>
          {rank.slice(3, 23).map((p, i) => (
            <span key={p.peer} className="flex items-center gap-1.5 rounded-xl bg-white/6 py-1 pr-3 pl-1 text-[14.5px] font-bold">
              <span className="w-6 text-center text-white/45">{i + 4}</span><Avatar name={p.name} color={colorOf(p.color)} size={22} />{p.name} <b className="tabular-nums">{p.score}</b>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-3">
        <Btn tone="ghost" onClick={onEnd}><LogOut size={18} /> {t('End', 'Terminar')}</Btn>
        <Btn onClick={() => host.again()}><RotateCcw size={18} /> {t('Play again (new sentences)', 'Jugar otra vez (frases nuevas)')}</Btn>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ no WebGL */
function CssSphere({ filled, expected, phase }: { filled: number; expected: number; phase: Phase }) {
  const k = phase === 'write' ? Math.min(1, filled / Math.max(1, expected)) : phase === 'lobby' ? 0.12 : 1;
  const style = useMemo(() => ({ width: 'min(46vh,40vw)', height: 'min(46vh,40vw)', opacity: 0.25 + k * 0.75, animationDuration: phase === 'spin' ? '0.6s' : '8s', filter: `saturate(${0.3 + k}) brightness(${0.6 + k * 0.6})` }), [k, phase]);
  return <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="tt-orb relative" style={style} /></div>;
}
