/* Two Truths & a Lie — the teacher's big screen: the room code and QR, the settings, the students,
   the sphere that grows with every sentence, the six-second spin, all of one student's sentences to vote on,
   the reveal with points and the podium. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, GraduationCap, Hand, LogOut, Maximize, MessagesSquare, Minimize, Music, Pause, Play, RotateCcw, SkipForward, Sparkles, Trophy, UserPlus, Users, Volume2, VolumeX, Wifi, WifiOff, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useRetry3d } from '@/lib/graphics';
import { lessMotion } from '@/lib/motion';
import { JoinQr } from '@/components/ui/JoinQr';
import { GameLangToggle } from '@/components/GameLangToggle';
import { t, useGameLang } from '@/lib/gameLang';
import { LIMITS, LOSE, VOTE_CHOICES, WIN, colorOf, type Phase, type TruthsHost } from './live';
import { Sphere, lowEnd } from './sphere';
import { banded, hushBand, show } from './band';
import { duck, openSound, play, prefs, setMusic, setSfx, startMusic, stopMusic, unlock } from './audio';
import { Avatar, Btn, Confetti, LIE, Logo, Ring, Shell, TRUTH, clock, opt, useTicker } from './ui';
import { enterFullscreen, exitFullscreen, fullscreenSupported, useFullscreenState } from '@/components/game/GameStage';
import { Mascot } from './Mascot';
import { TruthsTutorial } from './TruthsTutorial';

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
  const { boot, again } = useRetry3d();
  const [, setSnd] = useState(0);
  const [adding, setAdding] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const quiet = useRef(false); // while the tutorial is open only its narrator is heard
  const [toast, setToast] = useState<{ name: string; n: number } | null>(null);
  const ph = host.phase;
  const pub = host.pub();

  // the sphere
  useEffect(() => {
    if (!box.current) return;
    const reduced = lessMotion();
    const s = new Sphere(box.current, { reduced, low: lowEnd() });
    if (!s.ok) { setNoGl(true); again(); return; }
    s.onFail = () => { setNoGl(true); setSphere(null); again(); };
    setNoGl(false);
    s.setExpected(host.expected);
    s.seed(host.pieces.map((p) => colorOf(p.color)));
    setSphere(s);
    if (import.meta.env.DEV) (window as unknown as { __tts: unknown }).__tts = s;
    return () => s.dispose();
  }, [host, boot, again]);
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
    host.onPiece = (c) => { sphere?.addPiece(colorOf(c)); if (!quiet.current) play('piece'); };
    host.onJoin = (name) => { if (!quiet.current) play('join'); if (host.phase !== 'lobby') setToast((x) => ({ name, n: (x?.n ?? 0) + 1 })); };
    host.onSpin = () => { if (banded()) { show.spin(host.endsAt); return; } play('ignite'); duck(0.3, 0.8); };
    host.onVote = () => { if (banded()) { show.vote(host.endsAt); return; } play('burst'); setTimeout(() => play('cards'), 380); duck(0.55, 1); };
    host.onVoteIn = () => play('vote');
    host.onReveal = () => { if (banded()) { show.reveal(); return; } play('reveal'); duck(1, 1.5); };
    host.onPodium = () => { if (banded()) { show.podium(); return; } play('podium'); duck(1, 1); };
    host.onDiscuss = (on) => { if (banded()) { if (on) show.talk(); return; } if (on) { play('discuss'); duck(0.3, 1.2); } else duck(1, 1); }; // quieter music while the class talks
    return () => { host.onPiece = host.onJoin = host.onSpin = host.onVote = host.onVoteIn = host.onReveal = host.onPodium = host.onDiscuss = null; };
  }, [host, sphere]);
  // the piece of each moment; the wheel, the clock and the podium start with their own calls above
  useEffect(() => openSound(), []);
  useEffect(() => { if (!banded()) return; if (ph === 'lobby') show.lobby(); else if (ph === 'write') show.write(); }, [ph]);
  const clock = useRef(0);
  useEffect(() => { if (ph !== 'vote') { clock.current = 0; return; } if (banded() && clock.current && Math.abs(clock.current - host.endsAt) > 50) show.clock(host.endsAt); clock.current = host.endsAt; }, [ph, host.endsAt, host]);
  // music starts on the first tap (browsers need one)
  useEffect(() => {
    const go = () => { unlock(); startMusic(); };
    window.addEventListener('pointerdown', go, { once: true });
    window.addEventListener('keydown', go, { once: true });
    return () => { window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); stopMusic(false); };
  }, []);
  // the tutorial: the music stops for it, and the sphere doesn't light up behind it
  useEffect(() => {
    quiet.current = host.showing = tutorial;
    if (!tutorial) return;
    hushBand(true); duck(0, 0.3);
    return () => { quiet.current = host.showing = false; hushBand(false); duck(1, 1); };
  }, [tutorial, host]);
  // last five seconds of the vote tick
  const secs = Math.ceil(host.left / 1000);
  const lastTick = useRef(0);
  useEffect(() => { if (ph === 'vote' && secs <= 5 && secs > 0 && secs !== lastTick.current) { lastTick.current = secs; play('tick'); } }, [ph, secs]);
  useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 3600); return () => clearTimeout(id); }, [toast]);

  const end = () => {
    if (ph !== 'lobby' && ph !== 'podium' && !confirm(t('End the game for everybody?', '¿Terminar el juego para todos?'))) return;
    onExit();
    nav('/truths');
  };

  return (
    <Shell>
      <div ref={box} className="absolute inset-0" aria-hidden />
      {noGl && <CssSphere filled={pub.filled} expected={pub.expected} phase={ph} />}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_85%_at_50%_45%,transparent_38%,rgba(6,8,6,.88)_100%)]" />
      <div className="absolute inset-0 flex flex-col">
        <TopBar host={host} onEnd={end} onSound={() => setSnd((n) => n + 1)} onAdd={() => setAdding(true)} onTutorial={() => setTutorial(true)} />
        <div className="relative min-h-0 flex-1">
          {ph === 'lobby' && <Lobby host={host} onTutorial={() => setTutorial(true)} />}
          {ph === 'write' && <Writing host={host} />}
          {ph === 'spin' && <Spinning host={host} />}
          {(ph === 'vote' || ph === 'reveal') && <Round host={host} />}
          {ph === 'podium' && <Podium host={host} onEnd={end} />}
        </div>
      </div>
      {toast && (
        <div key={toast.n} className="tt-glass pointer-events-none absolute top-24 left-1/2 z-40 flex items-center gap-2 py-2 pr-5 pl-3 text-[20px] font-black" style={{ animation: 'tt-toast 3.6s ease both' }} role="status">
          <UserPlus size={22} style={{ color: TRUTH }} /> {t(`${toast.name} joined!`, `¡${toast.name} se unió!`)}
          <span className="tt-mono text-[20px] text-[#d9c79a]">{t('round at the end', 'su ronda va al final')}</span>
        </div>
      )}
      {adding && <AddPlayers code={host.code} onClose={() => setAdding(false)} />}
      {tutorial && <TruthsTutorial {...host.set} onClose={() => setTutorial(false)} />}
    </Shell>
  );
}

/* ------------------------------------------------------------------ top bar */
function TopBar({ host, onEnd, onSound, onAdd, onTutorial }: { host: TruthsHost; onEnd: () => void; onSound: () => void; onAdd: () => void; onTutorial: () => void }) {
  const p = prefs();
  const online = host.online.length;
  return (
    <div className="relative z-10 flex items-center gap-3 px-5 pt-4 pb-2">
      <div className="tt-glass px-5 pt-2.5 pb-2"><Logo size={26} /></div>
      <div className="flex-1" />
      {host.phase !== 'lobby' && (
        <>
          <div className="tt-glass flex items-center gap-3 py-1.5 pr-2 pl-3">
            <div className="leading-tight">
              <div className="tt-label text-[15px]">{t('Join at', 'Únete en')} {location.host}/truths</div>
              <div className="tt-crt tt-mono mt-0.5 px-2 text-[30px] leading-[1.05] tracking-[0.2em]">{host.code}</div>
            </div>
            <JoinQr path="/truths/join" code={host.code} size={56} label={t('Show the QR big', 'Mostrar el QR en grande')} />
          </div>
          <Btn tone="green" className="h-12 px-4 text-[14px]" onClick={onAdd}><UserPlus size={18} /> {t('Add players', 'Agregar jugadores')}</Btn>
        </>
      )}
      {host.phase === 'write' && <Btn tone="talk" className="h-12 px-4 text-[14px]" onClick={onTutorial}><GraduationCap size={19} /> {t('Show tutorial', 'Mostrar tutorial')}</Btn>}
      <div className="tt-glass flex h-12 items-center gap-1.5 px-3 text-[17px] font-black" title={t('Students connected', 'Estudiantes conectados')}>
        <Users size={18} className="opacity-70" /> {online}
        {host.net === 'open' ? <Wifi size={16} className="ml-1" style={{ color: TRUTH }} /> : <WifiOff size={16} className="ml-1" style={{ color: LIE }} />}
      </div>
      <FullscreenToggle />
      <button type="button" onClick={() => { setMusic(!p.music); onSound(); }} aria-pressed={p.music} title={t('Music', 'Música')} aria-label={t('Music', 'Música')}
        className={cn('grid h-12 w-12 place-items-center rounded-xl transition-colors', p.music ? 'bg-[#ffb627] text-[#1d160a]' : 'tt-glass text-[#f4ead0]/82')}><Music size={20} /></button>
      <button type="button" onClick={() => { setSfx(!p.sfx); onSound(); }} aria-pressed={p.sfx} title={t('Sound effects', 'Efectos de sonido')} aria-label={t('Sound effects', 'Efectos de sonido')}
        className={cn('grid h-12 w-12 place-items-center rounded-xl transition-colors', p.sfx ? 'bg-[#ffb627] text-[#1d160a]' : 'tt-glass text-[#f4ead0]/82')}>{p.sfx ? <Volume2 size={20} /> : <VolumeX size={20} />}</button>
      <GameLangToggle className="h-12" />
      <button type="button" onClick={onEnd} title={t('End game', 'Terminar juego')} aria-label={t('End game', 'Terminar juego')} className="tt-glass grid h-12 w-12 place-items-center text-[#f4ead0]/90 hover:text-[#f4ead0]"><LogOut size={20} /></button>
    </div>
  );
}

/** Full screen for the projector: one press hides the browser's bars (press again or Esc to leave). */
function FullscreenToggle() {
  const full = useFullscreenState();
  if (!fullscreenSupported()) return null;
  const label = full ? t('Exit full screen', 'Salir de pantalla completa') : t('Full screen', 'Pantalla completa');
  return (
    <button type="button" onClick={() => (full ? exitFullscreen() : enterFullscreen())} aria-pressed={full} title={label} aria-label={label}
      className={cn('flex h-12 items-center gap-2 rounded-xl px-3 text-[15px] font-black transition-colors', full ? 'tt-glass text-[#f4ead0]/90' : 'bg-[#ffb627] text-[#1d160a] shadow-[3px_3px_0_#14120c]')}>
      {full ? <Minimize size={20} /> : <Maximize size={20} />}
      {!full && <span className="hidden xl:inline">{t('Full screen', 'Pantalla completa')}</span>}
    </button>
  );
}

/* ------------------------------------------------------------------ lobby */
function Lobby({ host, onTutorial }: { host: TruthsHost; onTutorial: () => void }) {
  const s = host.set;
  const list = host.list;
  return (
    <div className="absolute inset-0 grid grid-cols-[minmax(300px,380px)_1fr_minmax(320px,400px)] gap-6 px-6 pb-6">
      <div className="tt-glass tt-in flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="tt-title text-[22px] text-[#ffb627]">{t('Tune in!', '¡Sintoniza!')}</div>
        <div className="-mt-2 text-[16px] font-bold text-[#f4ead0]">{t('Scan or go to', 'Escanea o entra a')} <b className="text-[#ffd36b]">{location.host}/truths</b></div>
        <div className="rounded-2xl border-[3px] border-[#14120c] bg-[#f7e9c3] p-1.5 shadow-[4px_4px_0_#14120c]"><JoinQr path="/truths/join" code={host.code} size={220} label={t('Show the QR big', 'Mostrar el QR en grande')} /></div>
        <div className="w-full">
          <div className="tt-label mb-1.5">{t('Room code', 'Código de la sala')}</div>
          <div className="tt-crt tt-mono w-full py-1 text-[72px] leading-none tracking-[0.18em]">{host.code}</div>
        </div>
      </div>
      <div className="flex flex-col items-center justify-end pb-4 text-center">
        <div className="flex items-end gap-3">
          <Mascot mood="wave" size={104} />
          <div className="tt-glass tt-in max-w-[520px] px-6 py-4 text-left">
            <div className="text-[clamp(17px,1.8vw,22px)] leading-snug font-bold text-[#f4ead0]">
              {t('Everyone writes truths and lies about themselves. Each sentence builds the sphere. Then the class votes: which one is the lie?', 'Cada uno escribe verdades y mentiras sobre sí mismo. Cada frase arma la esfera. Luego la clase vota: ¿cuál es la mentira?')}
            </div>
            <div className="tt-mono mt-2 flex items-center gap-5 text-[26px]">
              <span style={{ color: TRUTH }}>+{WIN} {t('right', 'acierto')}</span>
              <span style={{ color: LIE }}>{LOSE} {t('wrong', 'fallo')}</span>
            </div>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
          <Btn className="h-16 px-10 text-[22px]" disabled={list.length === 0} onClick={() => { enterFullscreen(); host.openWriting(); }}>
            <Sparkles size={24} /> {t('Start writing', 'Empezar a escribir')}
          </Btn>
          <Btn tone="talk" className="h-16 px-6 text-[17px]" onClick={onTutorial}><GraduationCap size={24} /> {t('Show tutorial', 'Mostrar tutorial')}</Btn>
        </div>
        {list.length === 0 && <div className="tt-mono mt-3 text-[22px] text-[#d9c79a] tt-ink">{t('Waiting for students to join…', 'Esperando que entren los estudiantes…')}</div>}
      </div>
      <div className="flex min-h-0 flex-col gap-4">
        <div className="tt-glass tt-in p-5">
          <div className="mb-3 tt-label">{t('Each student writes', 'Cada estudiante escribe')}</div>
          <Counter label={t('Truths', 'Verdades')} color={TRUTH} value={s.truths} min={LIMITS.truths[0]} max={LIMITS.truths[1]} onChange={(v) => host.configure({ truths: v })} />
          <Counter label={t('Lies', 'Mentiras')} color={LIE} value={s.lies} min={LIMITS.lies[0]} max={LIMITS.lies[1]} onChange={(v) => host.configure({ lies: v })} />
          <div className="mt-2 text-[13px] font-semibold text-[#f4ead0]/70">{rounds(s.truths, s.lies)}</div>
          <div className="mt-4 mb-2 tt-label">{t('Time to vote', 'Tiempo para votar')}</div>
          <div className="flex gap-1.5 rounded-xl border-2 border-[#0a0c09] bg-black/40 p-1">
            {VOTE_CHOICES.map((v) => (
              <button key={v} type="button" onClick={() => host.configure({ voteS: v })} aria-pressed={s.voteS === v}
                className={cn('tt-mono h-10 flex-1 rounded-lg text-[24px] transition-colors', s.voteS === v ? 'bg-[#ffb627] text-[#1d160a]' : 'text-[#f4ead0]/90 hover:bg-white/10')}>{v}s</button>
            ))}
          </div>
        </div>
        <Players host={host} className="min-h-0 flex-1" />
      </div>
    </div>
  );
}
function rounds(truths: number, lies: number) {
  const n = truths + lies;
  return lies === 1
    ? t(`One round per student: all ${n} sentences on screen, find the lie.`, `Una ronda por estudiante: las ${n} frases en pantalla, encuentra la mentira.`)
    : t(`One round per student: all ${n} sentences on screen, find the ${lies} lies.`, `Una ronda por estudiante: las ${n} frases en pantalla, encuentra las ${lies} mentiras.`);
}
function Counter({ label, color, value, min, max, onChange }: { label: string; color: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const b = 'tt-btn tt-btn-ghost grid h-10 w-10 place-items-center text-[20px] disabled:opacity-25';
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="h-3.5 w-3.5 rounded-full" style={{ background: color, boxShadow: `0 0 12px ${color}` }} />
      <span className="flex-1 text-[19px] font-black">{label}</span>
      <button type="button" className={b} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`${label} −`}>−</button>
      <span className="tt-crt tt-mono w-12 text-center text-[30px] leading-[1.15]" aria-live="polite">{value}</span>
      <button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`${label} +`}>+</button>
    </div>
  );
}

function Players({ host, className, showSent }: { host: TruthsHost; className?: string; showSent?: boolean }) {
  const list = host.list;
  return (
    <div className={cn('tt-glass flex flex-col p-4', className)}>
      <div className="mb-2 flex items-center justify-between px-1 tt-label">
        <span>{t('Students', 'Estudiantes')}</span>
        <span className="tabular-nums">{showSent ? `${host.authors.length}/${list.length}` : list.length}</span>
      </div>
      <div className="tt-scroll -mr-2 min-h-0 flex-1 pr-2">
        {list.length === 0 && <div className="py-6 text-center text-[14px] font-semibold text-[#f4ead0]/70">{t('Nobody yet', 'Nadie todavía')}</div>}
        <ul className="grid gap-1">
          {list.map((p) => (
            <li key={p.peer} className="group tt-pop flex items-center gap-2.5 rounded-2xl px-2 py-1.5 hover:bg-black/30">
              <Avatar name={p.name} color={colorOf(p.color)} size={30} dim={!p.online} />
              <span className={cn('min-w-0 flex-1 truncate text-[17px] font-extrabold text-[#f4ead0]', !p.online && 'text-[#f4ead0]/50 line-through decoration-2')}>{p.name}</span>
              {showSent && (p.sentAt
                ? <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: TRUTH }} title={t('Sent', 'Enviado')}><Check size={15} strokeWidth={3.5} className="text-[#032217]" /></span>
                : <span className="h-2 w-2 animate-pulse rounded-full bg-white/40" title={t('Writing…', 'Escribiendo…')} />)}
              <button type="button" onClick={() => { if (confirm(t(`Remove ${p.name}?`, `¿Sacar a ${p.name}?`))) host.kick(p.peer); }} className="grid h-7 w-7 place-items-center rounded-lg text-[#f4ead0]/70 group-hover:text-[#f4ead0]/82 hover:bg-white/10 focus:text-[#f4ead0]/82" aria-label={t(`Remove ${p.name}`, `Sacar a ${p.name}`)}><X size={15} /></button>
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
        <div className="tt-glass tt-in px-6 py-2.5 text-[clamp(18px,2vw,24px)] font-black">
          {t('Write on your phone:', 'Escribe en tu celular:')} <span style={{ color: TRUTH }}>{host.set.truths} {t(host.set.truths === 1 ? 'truth' : 'truths', host.set.truths === 1 ? 'verdad' : 'verdades')}</span> + <span style={{ color: LIE }}>{host.set.lies} {t(host.set.lies === 1 ? 'lie' : 'lies', host.set.lies === 1 ? 'mentira' : 'mentiras')}</span>
        </div>
        <div className="w-full max-w-[560px]">
          <div className="tt-glass px-5 pt-3 pb-4">
          <div className="mb-2 flex items-end justify-between">
            <span className="tt-label">{t('Sentences on the sphere', 'Frases en la esfera')}</span>
            <span className="tt-mono text-[40px] leading-none text-[#b6ffc8]">{filled}<span className="text-[#f4ead0]/60">/{expected}</span></span>
          </div>
          <div className="tt-crt h-5 p-[3px]">
            <div className="h-full rounded-[5px] transition-[width] duration-700" style={{ width: `${k * 100}%`, background: 'repeating-linear-gradient(90deg,#4ef28b 0 14px,#2bb862 14px 16px)', boxShadow: '0 0 12px rgba(78,242,139,.6)' }} />
          </div>
          </div>
          <div className="mt-5 flex flex-col items-center gap-2">
            {ig > 0
              ? <div className="tt-pop tt-title tt-grad text-[24px]">{t('Everybody is in! Lighting up in', '¡Ya están todos! Se enciende en')} {Math.ceil(ig / 1000)}…</div>
              : <Btn className="h-14 px-8 text-[19px]" disabled={authors === 0} onClick={() => host.ignite()}><Sparkles size={22} /> {t('Light up the sphere', 'Encender la esfera')}</Btn>}
            <div className="tt-ink text-[15px] font-bold text-[#f4ead0]/90">
              {authors < total ? t(`${total - authors} still writing. Late sentences join at the end.`, `${total - authors} aún escriben. Las frases tardías entran al final.`) : t('It lights up by itself when everybody has sent.', 'Se enciende sola cuando todos envían.')}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-end gap-1">
        <Mascot mood="think" size={92} say={t('Write your truths… and one sneaky lie!', 'Escribe tus verdades… ¡y una mentira bien escondida!')} className="tt-in justify-center" />
        <div className="tt-glass tt-in p-5">
          <div className="tt-label">{t('Join late?', '¿Llegaste tarde?')}</div>
          <div className="mt-2 flex items-center gap-4">
            <div className="rounded-xl border-[3px] border-[#14120c] bg-[#f7e9c3] p-1"><JoinQr path="/truths/join" code={host.code} size={104} label={t('Show the QR big', 'Mostrar el QR en grande')} /></div>
            <div className="tt-crt tt-mono flex-1 py-1 text-center text-[48px] leading-none tracking-[0.15em]">{host.code}</div>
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
        <div className="tt-crt tt-mono px-4 text-[26px] leading-[1.2] tracking-[0.15em] uppercase">{t('Round', 'Ronda')} {r.n} / {r.of}</div>
        <div className="tt-glass flex items-center gap-3 py-2 pr-6 pl-3" style={{ borderColor: c }}>
          <Avatar name={r.authorName} color={c} size={48} />
          <span className="tt-title text-[clamp(24px,3vw,38px)]">{r.authorName}</span>
        </div>
      </div>
      <div className="tt-in flex items-end gap-2" style={{ animationDelay: '.4s' }}>
        <Mascot mood="wow" size={100} say={t('Charging the atomic sphere… phones ready!', 'Cargando la esfera atómica… ¡celulares listos!')} />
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
        <div className="tt-glass flex items-center gap-3 py-1.5 pr-5 pl-2" style={{ borderColor: c }}>
          <Avatar name={r.authorName} color={c} size={42} />
          <div className="leading-tight">
            <div className="tt-label">{t('Round', 'Ronda')} {r.n}/{r.of}</div>
            <div className="text-[23px] font-black text-[#f4ead0]">{r.authorName}</div>
          </div>
        </div>
        {host.discussing ? <DiscussHead host={host} /> : <div className="flex flex-1 items-center justify-center gap-2">
          <Mascot mood={revealing ? 'happy' : 'sly'} size={58} />
          <div key={host.phase} className="tt-pop tt-title tt-grad text-[clamp(28px,3.6vw,52px)]">
            {revealing
              ? <span style={{ color: LIE }}>{r.need > 1 ? t('These were the lies!', '¡Estas eran las mentiras!') : t('This was the lie!', '¡Esta era la mentira!')}</span>
              : r.need > 1 ? t(`Find the ${r.need} lies!`, `¡Encuentra las ${r.need} mentiras!`) : t('Which one is the lie?', '¿Cuál es la mentira?')}
          </div>
        </div>}
        {!revealing
          ? <div className="flex items-center gap-4"><VotedDots voted={pub.voted} voters={pub.voters} /><Ring ms={host.left} total={total} /></div>
          : <div className="w-[160px]" />}
      </div>
      <Cards n={r.sents.length}>
        {r.sents.map((s, i) => <Card key={`${r.n}-${i}`} i={i} n={r.sents.length} text={s} reveal={revealing} lie={r.lies.includes(i)} votes={r.votes[i] ?? 0} who={r.who[i] ?? []} voters={Math.max(pub.voters, Math.max(0, ...r.votes))} />)}
      </Cards>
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
    <div className="tt-glass px-3 py-2 text-center">
      <div className="tt-crt tt-mono px-3 text-[40px] leading-[1.05]">{voted}<span className="opacity-60">/{voters}</span></div>
      <div className="mt-1 tt-label">{t('voted', 'votaron')}</div>
    </div>
  );
}

/** How the cards sit on the projector: up to 4 in one row, more in two rows (the shorter row centred). */
function layout(n: number) {
  const cols = n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5;
  return { cols, rows: Math.ceil(n / cols) };
}
const GAP = 24;
function Cards({ n, children }: { n: number; children: React.ReactNode }) {
  const { rows } = layout(n);
  return <div className={cn('flex min-h-0 flex-1 flex-wrap content-center justify-center py-5', rows > 1 && 'py-4')} style={{ gap: GAP }}>{children}</div>;
}

function Card({ i, n, text, reveal, lie, votes, who, voters }: { i: number; n: number; text: string; reveal: boolean; lie: boolean; votes: number; who: string[]; voters: number }) {
  const o = opt(i);
  const { cols, rows } = layout(n);
  const dense = rows > 1;
  const k = dense ? (cols >= 4 ? 0.6 : 0.7) : cols >= 4 ? 0.82 : 1; // smaller type when more cards share the screen
  const col = reveal ? (lie ? LIE : TRUTH) : o.c;
  const pct = voters ? Math.min(1, votes / voters) : 0;
  const f = (a: number, v: number, b: number) => `clamp(${Math.round(a * k)}px,${(v * k).toFixed(2)}vw,${Math.round(b * k)}px)`;
  const big = text.length > 90 ? f(20, 1.9, 30) : text.length > 55 ? f(23, 2.25, 36) : f(26, 2.7, 44);
  return (
    <div className={cn('tt-card tt-card-in flex flex-col', dense ? 'p-4' : 'p-6')} style={{
      width: `calc((100% - ${(cols - 1) * GAP}px) / ${cols})`,
      height: dense ? `calc((100% - ${(rows - 1) * GAP}px) / ${rows})` : '100%',
      maxHeight: dense ? undefined : 460, minHeight: dense ? 0 : 260,
      animationDelay: `${0.12 + i * (n > 4 ? 0.12 : 0.22)}s`,
      background: `linear-gradient(180deg, ${col}33 0, ${col}10 70px, #1d2019 70px, #151813 100%)`,
      border: '3px solid #14120c',
      boxShadow: `inset 0 0 0 2px ${col}${reveal && !lie ? '77' : 'dd'}, 6px 6px 0 #14120c, 0 24px 60px rgba(0,0,0,.5), 0 0 ${reveal && lie ? 70 : 0}px ${col}88`,
      transform: reveal && lie ? 'scale(1.04)' : reveal ? 'scale(.97)' : undefined, opacity: reveal && !lie ? 0.88 : 1,
      transition: 'transform .6s cubic-bezier(.2,1.2,.4,1), box-shadow .6s, opacity .6s, background .6s',
    }}>
      <div className="flex items-center justify-between">
        <span className={cn('tt-title grid place-items-center rounded-xl border-[3px] border-[#14120c] text-[#14120c]', dense ? 'h-11 w-11 text-[24px]' : 'h-14 w-14 text-[30px]')} style={{ background: o.c, boxShadow: `3px 3px 0 #14120c, 0 0 20px ${o.glow}` }}>{o.letter}</span>
        {reveal && <span className={cn('tt-stamp tt-title rounded-lg border-[4px] bg-black/40 px-3 py-1', dense ? 'text-[17px]' : 'text-[22px]')} style={{ color: col, borderColor: col }}>{lie ? t('LIE', 'MENTIRA') : t('TRUE', 'VERDAD')}</span>}
      </div>
      <div className={cn('flex min-h-0 flex-1 items-center overflow-hidden', dense ? 'py-2' : 'py-4')}>
        <p className="font-extrabold text-balance text-[#f7eed6]" style={{ fontSize: big, lineHeight: 1.18 }}>{text}</p>
      </div>
      {reveal && (
        <div className="tt-in" style={{ animationDelay: '.3s' }}>
          <div className="mb-1.5 flex items-center justify-between text-[15px] font-black">
            <span style={{ color: col }}>{votes} {t(votes === 1 ? 'vote' : 'votes', votes === 1 ? 'voto' : 'votos')}</span>
            <span className="text-[#f4ead0]/70 tabular-nums">{Math.round(pct * 100)}%</span>
          </div>
          <div className="tt-crt h-3.5 p-[2px]"><div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: col, boxShadow: `0 0 12px ${col}`, transition: 'width 1s cubic-bezier(.2,.8,.2,1) .4s' }} /></div>
          {who.length > 0 && <div className={cn('mt-2 text-[15px] font-bold text-[#f4ead0]', dense ? 'line-clamp-1' : 'line-clamp-2')}>{who.slice(0, 12).join(' · ')}{who.length > 12 ? ` +${who.length - 12}` : ''}</div>}
        </div>
      )}
    </div>
  );
}

/** The header while the class discusses the results: an "on air" plate with a clock that counts up. */
function DiscussHead({ host }: { host: TruthsHost }) {
  return (
    <div className="flex flex-1 items-center justify-center gap-3">
      <Mascot mood="think" size={58} />
      <div className="tt-glass tt-pop flex items-center gap-4 py-2 pr-3 pl-5" style={{ borderColor: '#3fd6cf', boxShadow: '0 0 0 2px #3fd6cf66, 6px 6px 0 #14120c, 0 0 40px rgba(63,214,207,.25)' }} role="status">
        <span className="tt-onair text-[22px]" aria-hidden />
        <div className="leading-none">
          <div className="tt-title text-[clamp(26px,3vw,44px)] text-[#a8fff8]">Discussion Time</div>
          <div className="tt-label mt-1.5">{t('Talk about the results. No time limit.', 'Comenten los resultados. Sin límite de tiempo.')}</div>
        </div>
        <div className="tt-crt tt-mono px-3 text-[36px] leading-[1.15] tabular-nums" aria-label={t('Time talking', 'Tiempo de discusión')}>{clock(host.discussMs)}</div>
      </div>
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
          <div key={p.peer} className="flex min-w-0 items-center gap-1.5 rounded-lg border border-[#0a0c09] bg-black/35 py-1 pr-3 pl-1">
            <span className="w-5 text-center text-[13px] font-black text-[#f4ead0]/70">{i + 1}</span>
            <Avatar name={p.name} color={colorOf(p.color)} size={26} />
            <span className="max-w-[120px] truncate text-[16px] font-black text-[#f4ead0]">{p.name}</span>
            <span className="tt-mono text-[22px] leading-none text-[#b6ffc8]">{p.score}</span>
            {p.delta !== 0 && <span className="tt-pop text-[13px] font-black" style={{ color: p.delta > 0 ? TRUTH : LIE }}>{p.delta > 0 ? '+' : ''}{p.delta}</span>}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="tt-glass mr-1 px-3 py-1.5 text-right text-[14px] leading-tight font-bold text-[#f4ead0]">
          <div><span style={{ color: TRUTH }}>{winners}</span> {t('found it', 'acertaron')} · <span style={{ color: LIE }}>{losers}</span> {t('missed', 'fallaron')}</div>
          <div>{host.discussing ? t('The game waits for you', 'El juego te espera') : host.hold ? t('Paused', 'En pausa') : host.isLast ? t(`Podium in ${next}s`, `Podio en ${next}s`) : t(`Next round in ${next}s`, `Siguiente ronda en ${next}s`)}</div>
        </div>
        {host.discussing ? (
          <Btn className="h-14 px-6 text-[18px]" onClick={() => host.endDiscussion()}><Play size={20} /> {host.isLast ? t('Continue to the podium', 'Continuar al podio') : t('Continue game', 'Continuar el juego')}</Btn>
        ) : (
          <>
            <Btn tone="ghost" className="w-12 px-0" onClick={() => host.toggleHold()} title={host.hold ? t('Resume', 'Seguir') : t('Pause', 'Pausar')} aria-label={host.hold ? t('Resume', 'Seguir') : t('Pause', 'Pausar')}>{host.hold ? <Play size={18} /> : <Pause size={18} />}</Btn>
            <Btn tone="talk" onClick={() => host.startDiscussion()} title={t('Stop here to talk about the results, as long as you need', 'Parar aquí para comentar los resultados, el tiempo que necesites')}><MessagesSquare size={18} /> Discussion Time</Btn>
            <Btn onClick={() => host.next()}>{host.isLast ? <><Trophy size={18} /> {t('Podium', 'Podio')}</> : <><SkipForward size={18} /> {t('Next', 'Siguiente')}</>}</Btn>
          </>
        )}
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
      <Mascot mood="party" size={110} say={t('Atomic champions!', '¡Campeones atómicos!')} className="absolute bottom-6 left-6" />
      <div className="flex flex-1 items-end justify-center gap-5 pb-4">
        {order.map((p, k) => {
          if (!p) return <div key={k} className="w-[220px]" />;
          const place = k === 1 ? 1 : k === 0 ? 2 : 3;
          return (
            <div key={p.peer} className="tt-card-in flex w-[220px] flex-col items-center" style={{ animationDelay: `${[0.5, 0.9, 0.2][k]}s` }}>
              <Avatar name={p.name} color={colorOf(p.color)} size={place === 1 ? 86 : 68} />
              <div className="tt-glass mt-2 max-w-full truncate px-3 py-1 text-[clamp(19px,1.9vw,26px)] font-black">{p.name}</div>
              <div className="tt-mono mt-1 text-[34px] leading-none tt-ink" style={{ color: PC[k] }}>{p.score}</div>
              <div className="tt-title mt-2 grid w-full place-items-start justify-center rounded-t-[14px] border-[3px] border-b-0 border-[#14120c] pt-3 text-[56px]" style={{ height: H[k], background: `linear-gradient(180deg, ${PC[k]}, ${PC[k]}aa 40%, #2d3128)`, color: '#14120c' }}>{place}</div>
            </div>
          );
        })}
      </div>
      {rank.length > 3 && (
        <div className="tt-glass tt-in mb-4 flex max-w-[1100px] flex-wrap justify-center gap-2 px-4 py-3" style={{ animationDelay: '1.2s' }}>
          {rank.slice(3, 23).map((p, i) => (
            <span key={p.peer} className="flex items-center gap-1.5 rounded-lg bg-black/35 py-1 pr-3 pl-1 text-[15px] font-bold text-[#f4ead0]">
              <span className="w-6 text-center text-[#f4ead0]/70">{i + 4}</span><Avatar name={p.name} color={colorOf(p.color)} size={22} />{p.name} <b className="tabular-nums">{p.score}</b>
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
  const lift = phase === 'write' || phase === 'spin' ? 1.15 : 1; // a bit brighter while it fills up
  const style = useMemo(() => ({ width: 'min(46vh,40vw)', height: 'min(46vh,40vw)', opacity: Math.min(1, (0.25 + k * 0.75) * lift), animationDuration: phase === 'spin' ? '0.6s' : '8s', filter: `saturate(${0.3 + k}) brightness(${(0.6 + k * 0.6) * lift})` }), [k, phase, lift]);
  return <div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="tt-orb relative" style={style} /></div>;
}

/* ------------------------------------------------------------------ add players mid-game */
function AddPlayers({ code, onClose }: { code: string; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/75 p-6" onClick={onClose} role="dialog" aria-modal aria-label={t('Add players', 'Agregar jugadores')}>
      <div className="tt-glass tt-pop flex items-center gap-8 p-8" onClick={(e) => e.stopPropagation()}>
        <div className="rounded-2xl border-[3px] border-[#14120c] bg-[#f7e9c3] p-2 shadow-[6px_6px_0_#14120c]"><JoinQr path="/truths/join" code={code} size={340} label={t('Show the QR big', 'Mostrar el QR en grande')} /></div>
        <div className="flex max-w-[420px] flex-col gap-4">
          <div className="tt-title tt-grad text-[40px]">{t('Join the game!', '¡Únete al juego!')}</div>
          <div className="text-[19px] font-bold text-[#f4ead0]">{t('Scan the QR or go to', 'Escanea el QR o entra a')} <b className="text-[#ffd36b]">{location.host}/truths</b></div>
          <div className="tt-crt tt-mono py-1 text-center text-[88px] leading-none tracking-[0.18em]">{code}</div>
          <div className="text-[16px] font-semibold text-[#f4ead0]/90">{t('New players write their sentences now. Their rounds are added at the end, and they vote in the rounds that are left.', 'Los nuevos escriben sus frases ya. Sus rondas se suman al final y votan en las rondas que faltan.')}</div>
          <Mascot mood="wave" size={80} say={t('The more, the better!', '¡Entre más, mejor!')} />
          <Btn className="self-start" onClick={onClose}><Check size={18} /> {t('Done', 'Listo')}</Btn>
        </div>
      </div>
    </div>
  );
}
