/* Two Truths & a Lie (route /truths): a live class game on the English Racers LIVE server.
   Students write truths and lies about themselves on their phones; every sentence builds a glowing
   sphere on the projector; the sphere lights up, spins and breaks into all of one student's sentences,
   and the class marks the lies (+100 for each lie found, −50 for each truth marked). Teacher: /truths/host. Students: /truths/join. */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, GraduationCap, Lock, LogIn, Play, RotateCcw, Smartphone } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { makeId, relayConfigured } from '@/lib/relay';
import { t, useGameLang } from '@/lib/gameLang';
import { GameLangToggle } from '@/components/GameLangToggle';
import { LIMITS, TruthsClient, TruthsHost, cleanName } from './live';
import { HostScreen } from './Host';
import { PhoneScreen } from './Phone';
import { Btn, LIE, Logo, Shell, TRUTH } from './ui';
import { unlock } from './audio';
import { SphereView } from './SphereView';
import { Mascot } from './Mascot';
import { TruthsTutorial } from './TruthsTutorial';
import { enterFullscreen } from '@/components/game/GameStage';

if (import.meta.env.DEV) (window as unknown as { __auth: unknown }).__auth = useAuth; // dev only: lets browser tests act as a teacher

const savedName = () => { try { return localStorage.getItem('truths:name') ?? ''; } catch { return ''; } };
const store = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };
const ready = () => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); };

export default function TruthsApp() {
  return (
    <Routes>
      <Route index element={<Home />} />
      <Route path="host" element={<Teacher><HostRoute /></Teacher>} />
      <Route path="tutorial" element={<TutorialRoute />} />
      <Route path="join" element={<Join />} />
      <Route path="join/:code" element={<Join />} />
      <Route path="play/:code" element={<PlayRoute />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

function Center({ children }: { children: ReactNode }) {
  return (
    <Shell>
      <div className="absolute top-3 right-3 z-10"><GameLangToggle /></div>
      <div className="tt-scroll relative grid h-full place-items-center p-5">{children}</div>
    </Shell>
  );
}

/* ------------------------------------------------------------------ landing */
function Home() {
  useGameLang();
  const role = useAuth((s) => s.profile?.role);
  useEffect(ready, []);
  return (
    <Center>
      <div className="flex w-full max-w-[980px] flex-col items-center gap-10 md:flex-row md:justify-between">
        <div className="tt-in flex flex-col items-center gap-6 text-center md:items-start md:text-left">
          <Link to="/games" className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#f4ead0]/82 hover:text-[#f4ead0]"><ArrowLeft size={16} /> {t('Games', 'Juegos')}</Link>
          <Logo size={58} />
          <p className="tt-glass max-w-[460px] px-5 py-4 text-[17px] leading-relaxed font-semibold text-[#f4ead0]">
            {t('Everybody writes ', 'Cada uno escribe ')}<b style={{ color: TRUTH }}>{t('truths', 'verdades')}</b>{t(' and ', ' y ')}<b style={{ color: LIE }}>{t('lies', 'mentiras')}</b>{t(' about themselves on their phone. The sentences build a sphere on the big screen, it lights up, spins… and the class votes: which one is the lie?', ' sobre sí mismo en el celular. Las frases arman una esfera en la pantalla grande, se enciende, gira… y la clase vota: ¿cuál es la mentira?')}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/truths/join"><Btn className="h-14 px-7 text-[18px]"><Smartphone size={20} /> {t('Join with a code', 'Entrar con un código')}</Btn></Link>
            {role === 'teacher' && <Link to="/truths/host" onClick={() => enterFullscreen()}><Btn tone="green" className="h-14 px-7 text-[18px]"><GraduationCap size={20} /> {t('Open a room', 'Abrir una sala')}</Btn></Link>}
            {role === 'teacher' && <Link to="/truths/tutorial"><Btn tone="talk" className="h-14 px-6 text-[16px]"><Play size={19} /> {t('Show tutorial', 'Mostrar tutorial')}</Btn></Link>}
          </div>
          <div className="tt-mono flex gap-5 text-[24px]">
            <span style={{ color: TRUTH }}>+100 {t('find the lie', 'encuentra la mentira')}</span>
            <span style={{ color: LIE }}>−50 {t('miss it', 'si fallas')}</span>
          </div>
        </div>
        <div className="relative h-[260px] w-[260px] shrink-0 md:h-[420px] md:w-[420px]">
          <SphereView mode="show" lite={!matchMedia('(min-width: 768px)').matches} className="absolute inset-0" />
          <Mascot mood="wave" size={92} say={t('Ready to spot the lie?', '¿Listo para cazar la mentira?')} className="absolute -bottom-2 left-0 md:left-2" />
        </div>
      </div>
    </Center>
  );
}

/* ------------------------------------------------------------------ tutorial on its own (no room open) */
function TutorialRoute() {
  const nav = useNavigate();
  const [q] = useSearchParams();
  useEffect(ready, []);
  // ?truths=3&lies=2 shows it for other settings; in a room it always uses the room's
  const num = (k: 'truths' | 'lies' | 'voteS', d: number) => { const n = Math.round(Number(q.get(k) ?? d)); return Number.isFinite(n) ? Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], n)) : d; };
  return <Shell><TruthsTutorial truths={num('truths', 2)} lies={num('lies', 1)} voteS={num('voteS', 30)} onClose={() => nav('/truths')} /></Shell>;
}

/* ------------------------------------------------------------------ teacher gate */
function Teacher({ children }: { children: ReactNode }) {
  useGameLang();
  const isReady = useAuth((s) => s.ready), session = useAuth((s) => s.session), profile = useAuth((s) => s.profile);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const id = setTimeout(() => setWaited(true), 5000); return () => clearTimeout(id); }, []);
  useEffect(ready, []);
  if (!isReady || (session && !profile && !waited)) return <Center><div className="text-[#f4ead0]/82">…</div></Center>;
  if (profile?.role === 'teacher') return <>{children}</>;
  return (
    <Center>
      <div className="tt-glass tt-in w-full max-w-[440px] p-7 text-center">
        <Lock size={44} className="mx-auto text-[#ffb627]" />
        <h1 className="tt-title mt-3 text-[30px]">{t('Teachers only', 'Solo docentes')}</h1>
        <p className="mt-2 text-[15px] font-semibold text-[#f4ead0]/90">{session ? t('Opening a room needs an ECYR teacher account. Students join with the code on the big screen.', 'Abrir una sala requiere una cuenta docente de ECYR. Los estudiantes entran con el código de la pantalla grande.') : t('Sign in with your ECYR teacher account to open a room. Students join with the code on the big screen.', 'Inicia sesión con tu cuenta docente de ECYR para abrir una sala. Los estudiantes entran con el código de la pantalla grande.')}</p>
        <div className="mt-5 grid gap-3">
          <Link to="/truths/join"><Btn className="w-full"><Smartphone size={18} /> {t('I have a code', 'Tengo un código')}</Btn></Link>
          {!session && <Link to="/profile"><Btn tone="ghost" className="w-full"><LogIn size={18} /> {t('Sign in', 'Iniciar sesión')}</Btn></Link>}
        </div>
      </div>
    </Center>
  );
}

/* ------------------------------------------------------------------ host */
function HostRoute() {
  useGameLang();
  const [saved] = useState(() => TruthsHost.saved());
  const [choice, setChoice] = useState<'new' | 'resume' | null>(saved ? null : 'new');
  const [host, setHost] = useState<TruthsHost | null>(null);
  useEffect(() => {
    if (!choice || !relayConfigured()) return;
    if (choice === 'new') TruthsHost.forget();
    const h = new TruthsHost(choice === 'resume' ? saved : null);
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __tth: unknown }).__tth = h;
    return () => h.close();
  }, [choice, saved]);
  useEffect(ready, []);
  if (!relayConfigured()) return <Center><div className="text-[18px] font-bold">{t('The live game server is not set up.', 'El servidor de juego en vivo no está configurado.')}</div></Center>;
  if (!choice && saved) {
    const n = saved.players.length;
    return (
      <Center>
        <div className="tt-glass tt-in w-full max-w-[460px] p-7 text-center">
          <Logo size={34} className="mx-auto w-fit" />
          <h1 className="tt-title mt-5 text-[26px]">{t('You have a game open', 'Tienes un juego abierto')}</h1>
          <p className="mt-2 text-[15px] font-semibold text-[#f4ead0]/90">{t(`Room ${saved.code} · ${n} students. Students who are still in can keep playing.`, `Sala ${saved.code} · ${n} estudiantes. Los que sigan conectados pueden seguir jugando.`)}</p>
          <div className="mt-5 grid gap-3">
            <Btn onClick={() => { unlock(); setChoice('resume'); }}><Play size={18} /> {t('Continue that game', 'Seguir ese juego')}</Btn>
            <Btn tone="ghost" onClick={() => { unlock(); setChoice('new'); }}><RotateCcw size={18} /> {t('Start a new room', 'Abrir una sala nueva')}</Btn>
          </div>
        </div>
      </Center>
    );
  }
  if (!host) return null;
  return <HostScreen host={host} onExit={() => { TruthsHost.forget(); host.close(); }} />;
}

/* ------------------------------------------------------------------ join */
function Join() {
  useGameLang();
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(savedName);
  useEffect(ready, []);
  const ok = /^[A-Z0-9]{4,8}$/.test(code) && cleanName(name).length >= 2;
  const go = () => { if (!ok) return; unlock(); store('truths:name', cleanName(name)); nav(`/truths/play/${code}`); };
  return (
    <Center>
      <div className="tt-glass tt-in w-full max-w-[420px] p-6">
        <div className="mb-5 flex items-center gap-3">
          <Link to="/truths" className="grid h-10 w-10 shrink-0 place-items-center tt-btn tt-btn-ghost" aria-label={t('Back', 'Volver')}><ArrowLeft size={20} /></Link>
          <Logo size={26} />
        </div>
        <label htmlFor="tt-code" className="tt-label">{t('Room code', 'Código de la sala')}</label>
        <input id="tt-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" inputMode="text" onKeyDown={(e) => e.key === 'Enter' && go()}
          className="mt-1.5 h-16 w-full rounded-2xl border-[3px] border-[#14120c] bg-[#0f140f] shadow-[inset_0_0_0_2px_rgba(78,242,139,.25)] text-center tt-mono text-[46px] tracking-[0.25em] text-[#b6ffc8] text-[#f4ead0] outline-none placeholder:text-[#f4ead0]/70 focus:shadow-[inset_0_0_0_2px_#4ef28b,0_0_0_4px_rgba(255,182,39,.35)]" />
        <label htmlFor="tt-name" className="mt-4 block tt-label">{t('Your name', 'Tu nombre')}</label>
        <input id="tt-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 18))} placeholder={t('Your name', 'Tu nombre')} autoFocus={!!param} autoComplete="given-name" onKeyDown={(e) => e.key === 'Enter' && go()}
          className="mt-1.5 h-13 w-full rounded-2xl border-[3px] border-[#14120c] bg-[#0f140f] shadow-[inset_0_0_0_2px_rgba(78,242,139,.25)] px-4 py-3 text-[18px] font-bold text-[#f4ead0] outline-none placeholder:text-[#f4ead0]/70 focus:shadow-[inset_0_0_0_2px_#4ef28b,0_0_0_4px_rgba(255,182,39,.35)]" />
        <Btn className="mt-5 h-14 w-full text-[18px]" disabled={!ok} onClick={go}>{t('Join', 'Entrar')}</Btn>
      </div>
    </Center>
  );
}

function PlayRoute() {
  useGameLang();
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<TruthsClient | null>(null);
  useEffect(() => {
    const name = savedName();
    if (cleanName(name).length < 2) { nav(`/truths/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('truths:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('truths:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new TruthsClient(code.toUpperCase(), peer, cleanName(name));
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __ttc: unknown }).__ttc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  const [, force] = useState(0);
  useEffect(() => client?.subscribe(() => force((n) => n + 1)), [client]);
  if (!client) return null;
  if (client.status !== 'ok') {
    return (
      <Center>
        <div className="tt-glass tt-in max-w-[400px] p-7 text-center">
          <div className="tt-title text-[26px]">{client.status === 'kicked' ? t('The teacher removed you from the room', 'El profe te sacó de la sala') : t('The room is full', 'La sala está llena')}</div>
          <Link to="/truths/join" className="mt-5 inline-block"><Btn tone="ghost">{t('Back', 'Volver')}</Btn></Link>
        </div>
      </Center>
    );
  }
  return <PhoneScreen client={client} />;
}
