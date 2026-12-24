/* Class Wars — teacher side: match setup → lobby on the projector (code + QR) → live
   spectator view (or the teacher's own player view) → podium. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import qrcode from 'qrcode-generator';
import { ArrowLeft, BarChart3, Bot, Clock, Gamepad2, ListChecks, Play, Trophy, Users, X, Pencil, Eye, Swords, Zap } from 'lucide-react';
import { ANSWER_ENERGY, ANSWER_RANGE, BOT_LEVELS, ENERGY_RANGE, STEP_ENERGY, START_ENERGY, TEAM_COLORS, BASE_SPEED, GAME_NAMES, stepCost, type Game } from '../game/constants';
import { num, t } from '../i18n';
import { useAuth } from '@/store/auth';
import { makeCode, makeId, relayConfigured } from '@/lib/relay';
import { cn } from '@/lib/cn';
import { TEACHERS } from '@/features/cards/teachers';
import { HostSession, type HostConfig } from '../game/host';
import { clearMatch, savedMatch } from '../game/save';
import { ClientSession } from '../game/client';
import { LEVELS, curriculumQuestions, listSets, loadBank, shuffleOptions, type Level, type Pick as QPick, type QSet } from '../game/questions';
import { POWERS } from '../game/defs';
import { CharacterPicker } from './CharacterPicker';
import { GameView } from './GameView';
import { Podium } from './Podium';
import { ReportHistory } from './Report';
import { Btn, GameIcon, Loading, Panel, Toon, fmtTime, useSessionKey } from './kit';
import type { IconKey } from '../game/icons';

type Mode = 'classic' | 'race' | 'climb' | 'paint' | 'kb';
const MODE_GAME: Record<Mode, Game> = { classic: 'arena', race: 'arena', climb: 'climb', paint: 'paint', kb: 'kb' };
export const BOT_LEVEL_NAMES: [string, string][] = [['Easy', 'Fácil'], ['Normal', 'Normal'], ['Hard', 'Difícil']];

interface Setup {
  mode: Mode;
  teams: number;
  botLevel: number;
  perStudent: boolean;
  minutes: number;
  energy: number;
  /** Energy per correct answer. */
  answer: number;
  goal: number;
  source: 'curriculum' | 'set';
  level: Level;
  units: number[];
  setId: string;
  maxPlayers: number;
  teacherPlays: boolean;
  teacherChar: number;
  bots: number;
  /** School-day moments during the match. */
  day: boolean;
}

/** Seconds of non-stop running an amount of energy pays for. */
const runSecs = (en: number) => Math.round(en / (BASE_SPEED * stepCost(false)));

const DEFAULT: Setup = { mode: 'classic', teams: 2, botLevel: 0, perStudent: true, minutes: 8, energy: START_ENERGY, answer: ANSWER_ENERGY, goal: 1000, source: 'curriculum', level: 'A2', units: [], setId: '', maxPlayers: 40, teacherPlays: false, teacherChar: 0, bots: 0, day: true };

export function HostApp() {
  const profile = useAuth((s) => s.profile);
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), 4000); return () => clearTimeout(t); }, []);
  const [host, setHost] = useState<HostSession | null>(null);
  const [me, setMe] = useState<ClientSession | null>(null);
  const [cfg, setCfg] = useState<Setup | null>(null);

  useEffect(() => () => { host?.close(); }, [host]);
  useEffect(() => () => { me?.close(); }, [me]);

  if (!ready || (session && !profile && !waited)) return <Center><Loading /></Center>;
  if (profile?.role !== 'teacher') return <TeachersOnly />;
  // an unfinished match of this teacher (the page was reloaded or closed): go on where it was
  const resume = () => {
    const m = savedMatch(profile.id);
    if (!m) return;
    const h = HostSession.resume(m.cfg, m.state);
    const s = setupOf(m.cfg, m.state.sim.players.find((p) => !p.bot && p.uid === profile.id)?.char);
    setHost(h);
    setCfg(s);
    if (import.meta.env.DEV) (window as unknown as { __cwHost: unknown }).__cwHost = h;
    if (s.teacherPlays) setMe(new ClientSession(m.cfg.code, 'teacher-' + makeId().slice(0, 8), (profile.full_name ?? 'Profe').split(' ')[0], s.teacherChar, profile.id));
  };
  if (!host || !cfg) return <SetupScreen owner={profile.id} onResume={resume} onCreate={async (s, questions, label) => {
    const code = makeCode();
    const h = new HostSession({
      code, matchId: crypto.randomUUID?.() ?? makeId() + makeId(), durationMin: s.minutes, startEnergy: s.energy, answerEnergy: s.answer, goal: s.mode === 'race' ? s.goal : 0, maxPlayers: s.maxPlayers,
      questions, source: label, bots: s.bots, demo: false, hostName: profile.full_name ?? 'Profe',
      game: MODE_GAME[s.mode], teams: s.teams, botLevel: s.botLevel, perStudent: s.source === 'curriculum' && s.perStudent, day: s.day, owner: profile.id,
    });
    setHost(h);
    setCfg(s);
    if (import.meta.env.DEV) (window as unknown as { __cwHost: unknown }).__cwHost = h;
    if (s.teacherPlays) {
      const c = new ClientSession(code, 'teacher-' + makeId().slice(0, 8), (profile.full_name ?? 'Profe').split(' ')[0], s.teacherChar, profile.id);
      setMe(c);
    }
  }} />;
  return <HostLive host={host} me={me} cfg={cfg} onRematch={() => {
    const h = new HostSession({ ...host.cfg, matchId: crypto.randomUUID?.() ?? makeId() + makeId() });
    host.close();
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __cwHost: unknown }).__cwHost = h;
    if (me) setTimeout(() => me.hello(), 400);
  }} onExit={() => { host.close(); me?.close(); setHost(null); setMe(null); setCfg(null); }} />;
}

/** The screens around a resumed match only need these few choices back. */
function setupOf(c: HostConfig, myChar?: number): Setup {
  const mode: Mode = c.game === 'arena' || !c.game ? (c.goal ? 'race' : 'classic') : c.game;
  return { ...DEFAULT, mode, teams: c.teams ?? 2, botLevel: c.botLevel ?? 0, perStudent: !!c.perStudent, minutes: c.durationMin, energy: c.startEnergy, answer: c.answerEnergy ?? ANSWER_ENERGY, goal: c.goal || DEFAULT.goal, maxPlayers: c.maxPlayers, bots: c.bots, day: c.day ?? true, teacherPlays: myChar !== undefined, teacherChar: myChar ?? 0 };
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="grid h-full place-items-center p-6">{children}</div>;
}

function TeachersOnly() {
  return (
    <Center>
      <Panel className="max-w-[440px] p-7 text-center">
        <GameIcon k="clipboard" size={52} className="mx-auto" />
        <h1 className="cw-title mt-2 text-[26px]">{t('Teachers only', 'Solo para docentes')}</h1>
        <p className="mt-2 text-[15px] font-semibold text-white/70">{t('You need an ECYR English teacher account to create a game. Students join with the code the teacher shows.', 'Para crear una partida necesitas una cuenta de docente de ECYR English. Los estudiantes se unen con el código que muestra el profe.')}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link to="/classwars/unirme"><Btn tone="yellow">{t('Join with a code', 'Unirme con código')}</Btn></Link>
          <Link to="/classwars/demo"><Btn tone="ghost">{t('Try the demo', 'Probar demo')}</Btn></Link>
        </div>
      </Panel>
    </Center>
  );
}

/* ------------------------------------------------------------------ setup */
function SetupScreen({ onCreate, onResume, owner }: { owner: string; onResume: () => void; onCreate: (s: Setup, q: { q: string; o: string[]; a: number }[], label: string) => Promise<void> }) {
  const [s, set] = useState<Setup>(() => {
    try {
      const v: Setup = { ...DEFAULT, ...JSON.parse(localStorage.getItem('cw:setup') || '{}') };
      if (![500, 1000, 2000, 3000].includes(v.goal)) v.goal = DEFAULT.goal;
      if (!(v.mode in MODE_GAME)) v.mode = 'classic';
      v.teams = Math.min(4, Math.max(2, Number(v.teams) || 2));
      v.botLevel = Math.min(2, Math.max(0, Number(v.botLevel) || 0));
      v.bots = Math.min(30, Math.max(0, Number(v.bots) || 0));
      v.minutes = Math.min(30, Math.max(2, Number(v.minutes) || DEFAULT.minutes));
      v.energy = Math.min(ENERGY_RANGE.max, Math.max(ENERGY_RANGE.min, Number(v.energy) || START_ENERGY));
      v.answer = Math.min(ANSWER_RANGE.max, Math.max(ANSWER_RANGE.min, Number(v.answer) || ANSWER_ENERGY));
      return v;
    } catch { return DEFAULT; }
  });
  const up = (p: Partial<Setup>) => set((o) => ({ ...o, ...p }));
  const [units, setUnits] = useState<[number, string][]>([]);
  const [count, setCount] = useState(0);
  const [sets, setSets] = useState<QSet[] | null>(null);
  const [setsErr, setSetsErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const live = relayConfigured();
  const [history, setHistory] = useState(false);
  const [old, setOld] = useState(() => savedMatch(owner));

  useEffect(() => { try { localStorage.setItem('cw:setup', JSON.stringify(s)); } catch { /* ignore */ } }, [s]);
  useEffect(() => { void loadBank(s.level).then((b) => setUnits(b.units)); }, [s.level]);
  useEffect(() => { void curriculumQuestions(s.level, s.units).then((q) => setCount(q.length)); }, [s.level, s.units]);
  useEffect(() => {
    listSets().then(setSets).catch((e: Error) => { setSets([]); setSetsErr(e.message); });
  }, []);
  const chosenSet = sets?.find((x) => x.id === s.setId);
  const qCount = s.source === 'set' ? chosenSet?.items.length ?? 0 : count;

  const create = async () => {
    setBusy(true);
    try {
      let q, label;
      if (s.source === 'set' && chosenSet) { q = chosenSet.items; label = chosenSet.title; }
      else { q = await curriculumQuestions(s.level, s.units); label = `${t('Course', 'Curso')} ${s.level}${s.units.length ? ` · ${t('units', 'unidades')} ` + s.units.join(', ') : ''}`; }
      await onCreate(s, shuffleOptions(q), label);
    } finally { setBusy(false); }
  };

  if (picking) return (
    <div className="flex h-full flex-col p-3 sm:p-5">
      <div className="mb-3 flex items-center gap-3"><button type="button" onClick={() => setPicking(false)} className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><ArrowLeft /></button><h1 className="cw-title text-[24px]">{t('Your character', 'Tu personaje')}</h1></div>
      <CharacterPicker value={s.teacherChar} onChange={(c) => up({ teacherChar: c })} onConfirm={() => setPicking(false)} confirmLabel="Elegir" />
    </div>
  );

  return (
    <div className="cw-scroll h-full overflow-y-auto">
      <div className="mx-auto max-w-[920px] px-4 pt-[max(16px,env(safe-area-inset-top))] pb-32">
        <div className="mb-4 flex items-center gap-3">
          <Link to="/classwars" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label={t('Back', 'Volver')}><ArrowLeft /></Link>
          <h1 className="cw-title text-[28px] sm:text-[34px]">{t('New game', 'Nueva partida')}</h1>
          <button type="button" onClick={() => setHistory(true)} className="ml-auto flex h-10 items-center gap-2 rounded-xl bg-white/10 px-3 text-[14px] font-extrabold hover:bg-white/18"><BarChart3 size={17} /> {t('Past reports', 'Reportes anteriores')}</button>
          {history && <ReportHistory owner={owner} onClose={() => setHistory(false)} />}
        </div>
        {!live && <RelayNotice />}
        {old && live && (
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[22px] border-[3px] border-[#ffd23f]/70 bg-[#ffd23f]/12 p-4">
            <GameIcon k="clock" size={34} />
            <div className="min-w-[200px] flex-1">
              <div className="text-[17px] font-black">{t('You have a match in progress', 'Tienes una partida sin terminar')}</div>
              <div className="text-[13.5px] font-semibold text-white/75">{t(`Code ${old.cfg.code} · ${old.state.sim.players.filter((p) => !p.bot).length} students · ${fmtTime(old.state.sim.dur - old.state.sim.now)} left. It comes back paused, and their phones join by themselves.`, `Código ${old.cfg.code} · ${old.state.sim.players.filter((p) => !p.bot).length} estudiantes · quedan ${fmtTime(old.state.sim.dur - old.state.sim.now)}. Vuelve en pausa y los celulares entran solos.`)}</div>
            </div>
            <Btn tone="yellow" onClick={onResume}><Play size={17} fill="currentColor" /> {t('Resume', 'Reanudar')}</Btn>
            <button type="button" onClick={() => { clearMatch(); setOld(null); }} className="rounded-xl px-3 py-2 text-[14px] font-extrabold text-white/70 hover:bg-white/10">{t('Discard', 'Descartar')}</button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <Panel className="p-4">
            <H icon={<Trophy size={18} />}>{t('Mode', 'Modo')}</H>
            <div className="grid grid-cols-2 gap-2">
              <Choice on={s.mode === 'classic'} onClick={() => up({ mode: 'classic' })} ic="gem" title={t('Classic', 'Clásico')} sub={t('Most diamonds at the end wins', 'Gana quien tenga más diamantes al final')} />
              <Choice on={s.mode === 'race'} onClick={() => up({ mode: 'race' })} ic="flag" title={t('Race', 'Carrera')} sub={t('First to reach the goal, in four stations: answers move you, boxes only half the way', 'Primero en llegar a la meta, en cuatro estaciones: avanzas respondiendo; las cajas solo dan la mitad')} />
              <Choice on={s.mode === 'climb'} onClick={() => up({ mode: 'climb' })} ic="flag" title={t(...GAME_NAMES.climb)} sub={t('Climb the academy up to the sky: jump from ledge to ledge; three at the top end the match', 'Escala la academia hasta el cielo, de repisa en repisa; tres en la cima terminan la partida')} />
              <Choice on={s.mode === 'paint'} onClick={() => up({ mode: 'paint' })} ic="splat" title={t(...GAME_NAMES.paint)} sub={t('2D platforms: stand on blocks to paint them; most blocks wins', 'Plataformas 2D: párate en los bloques para pintarlos; gana quien más pinte')} />
              <Choice on={s.mode === 'kb'} onClick={() => up({ mode: 'kb' })} ic="launch" title={t(...GAME_NAMES.kb)} sub={t('Pixel blaster: raise their % and launch them off the stage', 'Bláster de píxeles: sube su % y sácalos del escenario')} />
            </div>
            {s.mode === 'paint' && (
              <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-[13px] font-bold text-white/60">{t('Teams', 'Equipos')}</span>{[2, 3, 4].map((n) => (
                <Pill key={n} on={s.teams === n} onClick={() => up({ teams: n })}><span className="inline-flex items-center gap-1">{TEAM_COLORS.slice(0, n).map((c) => <span key={c} className="h-3 w-3 rounded-full" style={{ background: c }} />)}</span></Pill>
              ))}</div>
            )}
            {s.mode === 'race' && (
              <div className="mt-3 flex flex-wrap gap-2">{[500, 1000, 2000, 3000].map((g) => <Pill key={g} on={s.goal === g} onClick={() => up({ goal: g })}><span className="inline-flex items-center gap-1">{g} <GameIcon k="gem" size={15} /></span></Pill>)}</div>
            )}
            <Slider icon={<Clock size={18} />} label={t('Duration', 'Duración')} value={s.minutes} min={2} max={30} fmt={(v) => `${v} min`} onChange={(minutes) => up({ minutes })} />
            <Slider icon={<Zap size={18} />} label={t('Energy per correct answer', 'Energía por respuesta correcta')} value={s.answer} {...ANSWER_RANGE} fmt={num} onChange={(answer) => up({ answer })} hint={t(`Every step costs ${STEP_ENERGY} and shots cost more: ${num(s.answer)} is about ${runSecs(s.answer)} s running non-stop.`, `Cada paso gasta ${STEP_ENERGY} y los disparos gastan más: ${num(s.answer)} alcanza para unos ${runSecs(s.answer)} s corriendo sin parar.`)} />
            <Slider icon={<Zap size={18} />} label={t('Starting energy', 'Energía inicial')} value={s.energy} {...ENERGY_RANGE} fmt={num} onChange={(energy) => up({ energy })} hint={t(`Every correct answer gives ${num(s.answer)} energy.`, `Cada respuesta correcta da ${num(s.answer)} de energía.`)} />
            <Slider icon={<Users size={18} />} label={t('Max players', 'Máximo de jugadores')} value={s.maxPlayers} min={4} max={60} fmt={String} onChange={(maxPlayers) => up({ maxPlayers })} />
            <Slider icon={<Bot size={18} />} label={t('Bots', 'Bots')} value={s.bots} min={0} max={30} fmt={(v) => (v ? String(v) : t('None', 'Ninguno'))} onChange={(bots) => up({ bots })} />
            {s.bots > 0 && <div className="mt-2 flex flex-wrap gap-2">{BOT_LEVELS.map((_, i) => <Pill key={i} on={s.botLevel === i} onClick={() => up({ botLevel: i })}>{t(...BOT_LEVEL_NAMES[i])}</Pill>)}</div>}
            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-white/5 p-3">
              <input type="checkbox" checked={s.day} onChange={(e) => up({ day: e.target.checked })} className="h-5 w-5 accent-[#30d158]" />
              <div className="flex-1"><div className="font-extrabold">{t('School day', 'Día de clases')}</div><div className="text-[12.5px] font-semibold text-white/60">{t('Moments that change the match: recess, a pop quiz for the whole class, class change and the final bell.', 'Momentos que cambian la partida: recreo, un examen sorpresa para toda la clase, cambio de salón y último timbre.')}</div></div>
            </label>
            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-2xl bg-white/5 p-3">
              <input type="checkbox" checked={s.teacherPlays} onChange={(e) => up({ teacherPlays: e.target.checked })} className="h-5 w-5 accent-[#30d158]" />
              <div className="flex-1"><div className="font-extrabold">{t('I play too', 'Yo también juego')}</div><div className="text-[12.5px] font-semibold text-white/60">{t('The projector shows your character (you can switch to the overview).', 'El proyector muestra tu personaje (puedes cambiar a vista general).')}</div></div>
              {s.teacherPlays && <button type="button" onClick={(e) => { e.preventDefault(); setPicking(true); }} className="flex items-center gap-1 rounded-xl bg-white/10 px-2 py-1"><span className="h-9 w-9 overflow-hidden"><Toon ci={s.teacherChar} size={40} className="-mt-1" /></span><Pencil size={14} /></button>}
            </label>
          </Panel>
          <Panel className="p-4">
            <H icon={<ListChecks size={18} />}>{t('Questions', 'Preguntas')}</H>
            <div className="grid grid-cols-2 gap-2">
              <Choice on={s.source === 'curriculum'} onClick={() => up({ source: 'curriculum' })} title={t('From the course', 'Del curso')} sub={t('ECYR bank by level', 'Banco de ECYR por nivel')} />
              <Choice on={s.source === 'set'} onClick={() => up({ source: 'set' })} title={t('My questions', 'Mis preguntas')} sub={t('Your own sets', 'Tus sets personalizados')} />
            </div>
            {s.source === 'curriculum' ? (
              <>
                <div className="mt-3 flex flex-wrap gap-2">{LEVELS.map((l) => <Pill key={l} on={s.level === l} onClick={() => up({ level: l, units: [] })}>{l}</Pill>)}</div>
                <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl bg-white/5 p-3">
                  <input type="checkbox" checked={s.perStudent} onChange={(e) => up({ perStudent: e.target.checked })} className="h-5 w-5 accent-[#30d158]" />
                  <div className="flex-1"><div className="font-extrabold">{t('Each student chooses level and unit', 'Cada estudiante elige nivel y unidad')}</div><div className="text-[12.5px] font-semibold text-white/60">{t('They only get questions from that unit. You can change anyone’s from the lobby. Below: the questions for those who do not choose.', 'Solo le salen preguntas de esa unidad. Puedes cambiar la de cualquiera desde la sala. Abajo: las preguntas de quien no elija.')}</div></div>
                </label>
                <div className="mt-3 text-[13px] font-bold text-white/60">{t('Units (empty = whole level)', 'Unidades (vacío = todo el nivel)')}</div>
                <div className="cw-scroll mt-1 flex max-h-[190px] flex-wrap gap-1.5 overflow-y-auto">
                  {units.map(([n, title]) => {
                    const on = s.units.includes(n);
                    return <button key={n} type="button" onClick={() => up({ units: on ? s.units.filter((u) => u !== n) : [...s.units, n].sort((a, b) => a - b) })} className={cn('rounded-xl px-2.5 py-1 text-left text-[12.5px] font-bold', on ? 'bg-[#ffd23f] text-[#2a1d00]' : 'bg-white/8 text-white/80 hover:bg-white/15')}>{n}. {title}</button>;
                  })}
                </div>
              </>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {sets === null ? <Loading text={t('Loading your sets…', 'Cargando tus sets…')} /> : sets.length === 0 ? (
                  <p className="text-[14px] font-semibold text-white/65">{setsErr ? t(`Could not load your sets (${setsErr}).`, `No se pudieron cargar tus sets (${setsErr}).`) : t('You have no sets yet.', 'Aún no tienes sets.')}</p>
                ) : sets.map((x) => (
                  <button key={x.id} type="button" onClick={() => up({ setId: x.id })} className={cn('flex items-center gap-3 rounded-xl p-2.5 text-left', s.setId === x.id ? 'bg-[#ffd23f] text-[#2a1d00]' : 'bg-white/8 hover:bg-white/15')}>
                    <span className="rounded-lg bg-black/20 px-2 py-0.5 text-[12px] font-black">{x.level}</span>
                    <span className="flex-1 truncate font-extrabold">{x.title}</span>
                    <span className="text-[12px] font-bold opacity-70">{x.items.length} preg.</span>
                  </button>
                ))}
                <Link to="/classwars/preguntas" className="text-[14px] font-extrabold text-[#7ab8ff] hover:underline">{t('Create or edit my questions', 'Crear o editar mis preguntas')}</Link>
              </div>
            )}
            <div className="mt-4 rounded-xl bg-black/25 px-3 py-2 text-[14px] font-bold">{qCount} preguntas disponibles</div>
          </Panel>
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-[#0e1230] via-[#0e1230]/90 to-transparent px-4 pt-8 pb-[max(16px,env(safe-area-inset-bottom))]">
        <Btn big tone="green" className="w-full max-w-[420px]" disabled={!live || busy || qCount < 1} onClick={create}><Gamepad2 /> {t('Create room', 'Crear sala')}</Btn>
      </div>
    </div>
  );
}

export function RelayNotice() {
  return (
    <div className="mb-4 rounded-2xl border-2 border-[#ff9f0a]/60 bg-[#ff9f0a]/15 p-3 text-[14px] font-semibold text-[#ffd8a0]">
      {t('The live game server is not set up in this deployment (missing', 'El servidor de juego en vivo no está configurado en este despliegue (falta')} <code className="rounded bg-black/30 px-1">VITE_RELAY_URL</code>). {t('Live games will not work; the', 'Las partidas en vivo no funcionarán; el')} <Link to="/classwars/demo" className="font-extrabold underline">{t('demo mode', 'modo demo')}</Link> {t('does.', 'sí.')}
    </div>
  );
}

function H({ children, icon, className }: { children: React.ReactNode; icon: React.ReactNode; className?: string }) {
  return <div className={cn('mb-2 flex items-center gap-2 text-[15px] font-black tracking-wide text-white/90 uppercase', className)}>{icon}{children}</div>;
}
function Choice({ on, onClick, title, sub, ic }: { on: boolean; onClick: () => void; title: string; sub: string; ic?: IconKey }) {
  return (
    <button type="button" onClick={onClick} className={cn('rounded-2xl border-[3px] p-3 text-left transition-colors', on ? 'border-[#ffd23f] bg-[#ffd23f]/15' : 'border-white/10 bg-white/5 hover:border-white/25')}>
      <div className="flex items-center gap-1.5 text-[16px] font-black">{ic && <GameIcon k={ic} size={20} />}{title}</div>
      <div className="text-[12.5px] font-semibold text-white/65">{sub}</div>
    </button>
  );
}
function Slider({ icon, label, value, min, max, step = 1, fmt, onChange, hint }: { icon: React.ReactNode; label: string; value: number; min: number; max: number; step?: number; fmt: (v: number) => string; onChange: (v: number) => void; hint?: string }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="mt-4">
      <H icon={icon}>{label}: <span className="text-[#ffd23f] tabular-nums">{fmt(value)}</span></H>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}
        className="cw-range w-full" style={{ background: `linear-gradient(90deg,#ffd23f ${pct}%,rgba(255,255,255,.15) ${pct}%)` }} />
      {hint && <div className="mt-1 text-[12px] font-semibold text-white/55">{hint}</div>}
    </div>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={cn('h-10 rounded-xl px-4 text-[15px] font-extrabold', on ? 'bg-[#ffd23f] text-[#2a1d00] shadow-[0_3px_0_#c79a00]' : 'bg-white/10 hover:bg-white/15')}>{children}</button>;
}

/* ---------------------------------------------------------------- lobby+ */
function HostLive({ host, me, cfg, onRematch, onExit }: { host: HostSession; me: ClientSession | null; cfg: Setup; onRematch: () => void; onExit: () => void }) {
  useSessionKey(host, () => `${host.phase}|${host.saved}|${[...host.lobby.values()].map((p) => p.peer + p.char + (p.pick ? p.pick.lv + p.pick.un : '')).join(',')}`);
  useSessionKey(me, () => `${me?.phase}`);
  const nav = useNavigate();
  const [view, setView] = useState<'play' | 'watch'>('play');
  const code = host.cfg.code;
  const url = `${location.origin}/classwars/join/${code}`;

  if (host.phase === 'lobby') return <Lobby host={host} url={url} cfg={cfg} onExit={() => { onExit(); nav('/classwars'); }} />;
  if (host.phase === 'ended') {
    const saved = host.saved === 'saved' ? t('Card points saved.', 'Puntos de carta guardados.') : host.saved === 'saving' ? t('Saving points…', 'Guardando puntos…') : host.saved === 'error' ? t('Could not save the card points.', 'No se pudieron guardar los puntos de carta.') : '';
    return <Podium game={host.sim?.game} winnerTeam={host.sim?.winnerTeam} results={host.results} myIdx={me ? me.myIdx : -1} saved={saved} report={host.report} source={host.cfg.source} onAgain={onRematch} againLabel={t('Rematch (same code)', 'Revancha (mismo código)')} onExit={() => { onExit(); nav('/classwars'); }} />;
  }
  const playing = me && me.phase === 'playing' && view === 'play';
  return (
    <div className="relative h-full w-full">
      {playing ? <GameView key="p" client={me!} onExit={() => setView('watch')} goal={host.cfg.goal || undefined} /> : <GameView key="w" host={host} code={code} onExit={onExit} goal={host.cfg.goal || undefined} />}
      {me && (
        <button type="button" onClick={() => setView(view === 'play' ? 'watch' : 'play')} className="absolute bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#141a3f]/85 px-4 py-2 text-[13px] font-extrabold text-white shadow-lg hover:bg-[#141a3f]" style={playing ? { bottom: 100 } : undefined}>
          {view === 'play' ? <><Eye size={16} /> {t('Overview', 'Vista general')}</> : <><Swords size={16} /> {t('Back to playing', 'Volver a jugar')}</>}
        </button>
      )}
    </div>
  );
}

/** One line for the class before the match: what to do in this mode. */
function lobbyTip(cfg: Setup): [string, string] {
  const en = cfg.mode === 'climb' ? [`Walking and jumping cost energy; every correct answer recharges ${num(cfg.answer)} and gives 2 keys`, `Caminar y saltar gastan energía; cada respuesta correcta recarga ${num(cfg.answer)} y da 2 llaves`] : [`Walking and shooting cost energy; every correct answer recharges ${num(cfg.answer)} and gives 2 keys`, `Caminar y disparar gastan energía; cada respuesta correcta recarga ${num(cfg.answer)} y da 2 llaves`];
  const rest: [string, string] = cfg.mode === 'climb' ? ['jump from ledge to ledge up to the sky; every floor is safe ground · the first three at the top win.', 'salta de repisa en repisa hasta el cielo; cada piso es terreno seguro · ganan los tres primeros en la cima.']
    : cfg.mode === 'paint' ? ['keys open boxes: paint bombs and an extra jump · the team with most blocks wins.', 'las llaves abren cajas: bombas de pintura y un salto extra · gana el equipo con más bloques.']
    : cfg.mode === 'kb' ? ['keys open boxes with tools · 100 points for every rival you launch, 50 for every right answer.', 'las llaves abren cajas con herramientas · 100 puntos por cada rival que saques, 50 por cada acierto.']
    : cfg.mode === 'race' ? ['every right answer moves you 50 diamonds · boxes (one key each) and knock-outs only cover half of the goal.', 'cada acierto te suma 50 diamantes · las cajas (una llave cada una) y los noqueos solo cubren la mitad de la meta.']
    : ['diamonds come from mystery boxes, one key each (they come back after 10 s) · knocking out a rival steals diamonds.', 'los diamantes salen de las cajas sorpresa, una llave cada una (se reactivan a los 10 s) · noquear a un rival le roba diamantes.'];
  return [`${en[0]} · ${rest[0]}`, `${en[1]} · ${rest[1]}`];
}

function Lobby({ host, url, cfg, onExit }: { host: HostSession; url: string; cfg: Setup; onExit: () => void }) {
  const code = host.cfg.code;
  const qr = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return { d, n };
  }, [url]);
  const players = [...host.lobby.values()];
  const canStart = players.length > 0 || host.cfg.bots > 0;
  return (
    <div className="flex h-full flex-col lg:flex-row">
      <div className="flex shrink-0 flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#2b377d] to-[#1a2156] p-5 lg:w-[42%] lg:p-8">
        <div className="flex w-full items-center justify-between">
          <button type="button" onClick={() => { if (confirm(t('Close the room?', '¿Cerrar la sala?'))) onExit(); }} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-bold hover:bg-white/20"><X size={15} /> {t('Close', 'Cerrar')}</button>
          <div className="text-[13px] font-bold text-white/60">{host.cfg.source}</div>
        </div>
        <div className="cw-title text-[30px] lg:text-[38px]">Class Wars</div>
        <div className="text-center text-[16px] font-bold text-white/75 lg:text-[19px]">{t('Go to', 'Entra a')} <span className="text-[#ffd23f]">{location.host}/classwars</span> {t('and use the code', 'y usa el código')}</div>
        <div className="rounded-[28px] bg-white px-8 py-3 text-[64px] leading-none font-black tracking-[0.12em] text-[#1b2350] shadow-[0_8px_0_#b9c2e6] lg:text-[96px]" aria-label={`${t('Code', 'Código')} ${code}`}>{code}</div>
        <div className="flex items-center gap-4">
          <svg viewBox={`-2 -2 ${qr.n + 4} ${qr.n + 4}`} className="h-[150px] w-[150px] rounded-2xl bg-white lg:h-[210px] lg:w-[210px]" shapeRendering="crispEdges" role="img" aria-label={`QR: ${url}`}><path d={qr.d} fill="#141a3f" /></svg>
          <div className="max-w-[200px] text-[14px] font-semibold text-white/70">{t('or scan the QR code with your phone', 'o escanea el QR con el celular')}</div>
        </div>
        <div className="flex flex-wrap justify-center gap-2 text-[13px] font-bold">
          <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1"><GameIcon k="clock" size={16} /> {cfg.minutes} min</span>
          <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1"><GameIcon k="bolt" size={16} /> +{num(cfg.answer)} {t('per correct answer', 'por acierto')}</span>
          <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1">{cfg.mode === 'race' ? <><GameIcon k="flag" size={16} /> {t('Goal', 'Meta')} {cfg.goal} <GameIcon k="gem" size={15} /></> : cfg.mode === 'climb' ? <><GameIcon k="flag" size={16} /> {t(...GAME_NAMES.climb)}</> : cfg.mode === 'paint' ? <><GameIcon k="splat" size={16} /> {t(...GAME_NAMES.paint)} · {cfg.teams} {t('teams', 'equipos')}</> : cfg.mode === 'kb' ? <><GameIcon k="launch" size={16} /> {t(...GAME_NAMES.kb)}</> : <><GameIcon k="trophy" size={16} /> {t('Most diamonds wins', 'Más diamantes gana')}</>}</span>
          {host.cfg.bots > 0 && <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1"><GameIcon k="robot" size={16} /> {host.cfg.bots} bots · {t(...BOT_LEVEL_NAMES[host.cfg.botLevel ?? 0])}</span>}
          {host.cfg.perStudent && <span className="flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1"><GameIcon k="book" size={16} /> {t('Each student picks a unit', 'Cada estudiante elige unidad')}</span>}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4 lg:p-8">
        <div className="mb-3 flex items-center gap-3">
          <div className="cw-title text-[26px]">{t('Players', 'Jugadores')}</div>
          <div className="rounded-full bg-[#ffd23f] px-3 py-0.5 text-[16px] font-black text-[#2a1d00]">{players.length} / {host.cfg.maxPlayers}</div>
          <Btn big tone="green" className="ml-auto" disabled={!canStart} onClick={() => host.start()}>{t('Start!', '¡Empezar!')} <Play size={18} fill="currentColor" /></Btn>
        </div>
        <div className="cw-scroll grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-3 overflow-y-auto sm:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          <AnimatePresence>
            {players.map((p) => (
              <motion.div key={p.peer} layout initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                className="group relative flex flex-col items-center rounded-2xl border-2 border-white/10 bg-[#232d6b] pt-2 pb-2">
                <button type="button" onClick={() => host.kick(p.peer)} className="absolute top-1 right-1 hidden h-7 w-7 place-items-center rounded-full bg-[#ff4d5e] group-hover:grid" aria-label={t(`Remove ${p.name}`, `Expulsar a ${p.name}`)}><X size={15} /></button>
                <div className="cw-bob" style={{ animationDelay: `${(p.char % 5) * 0.2}s` }}><Toon ci={p.char} size={86} /></div>
                <div className="mt-1 w-full truncate px-2 text-center text-[14px] font-black">{p.name}</div>
                <div className="truncate px-2 text-[11px] font-bold text-white/55 flex items-center justify-center gap-1"><GameIcon k={POWERS[TEACHERS[p.char].id].ic} size={14} /> {TEACHERS[p.char].name}</div>
                {host.cfg.perStudent && <PickEdit pick={p.pick} onChange={(pk) => host.setPick(p.peer, pk)} />}
              </motion.div>
            ))}
          </AnimatePresence>
          {players.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-2 py-16 text-center">
              <div className="cw-float"><GameIcon k="phone" size={64} /></div>
              <div className="text-[18px] font-bold text-white/70">{t('Waiting for students to join…', 'Esperando a que se unan los estudiantes…')}</div>
            </div>
          )}
        </div>
        <div className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-white/55"><GameIcon k="bolt" size={16} /> {t(...lobbyTip(cfg))}</div>
      </div>
    </div>
  );
}

/** Lobby card: a student's level + unit, editable by the teacher. */
function PickEdit({ pick, onChange }: { pick: QPick | null; onChange: (p: QPick) => void }) {
  const [units, setUnits] = useState<[number, string][]>([]);
  const lv = pick?.lv ?? null;
  useEffect(() => { if (lv) void loadBank(lv).then((b) => setUnits(b.units)); }, [lv]);
  const sel = 'h-7 rounded-lg bg-black/30 px-1 text-[11.5px] font-extrabold text-white outline-none';
  return (
    <div className="mt-1 flex w-full items-center justify-center gap-1 px-1.5">
      <select aria-label={t('Level', 'Nivel')} className={sel} value={lv ?? ''} onChange={(e) => onChange({ lv: e.target.value as Level, un: 0 })}>
        {!lv && <option value="">{t('Teacher', 'Profe')}</option>}
        {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
      </select>
      {lv && (
        <select aria-label={t('Unit', 'Unidad')} className={cn(sel, 'min-w-0 flex-1')} value={pick?.un ?? 0} onChange={(e) => onChange({ lv, un: Number(e.target.value) })}>
          <option value={0}>{t('All', 'Todo')}</option>
          {units.map(([n, title]) => <option key={n} value={n}>{n}. {title}</option>)}
        </select>
      )}
    </div>
  );
}
