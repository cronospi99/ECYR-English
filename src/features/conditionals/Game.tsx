/* The conditionals game. No router and no login: the route page and the
   stand-alone file both mount this component. Screens follow ui/flow.ts; the
   rules live in rules.ts and session.ts. */
import { lazy, Suspense, useCallback, useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import '@fontsource/poiret-one/latin-400.css';
import '@fontsource/pathway-gothic-one/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { useReducedMotion } from '@/lib/motion';
import { t, tx, useGameLang } from '@/lib/gameLang';
import { feedback } from './feedback';
import { MODES, type ModeId } from './modes';
import { mapOf, nextMap } from './maps';
import { KINDS, total, zero, type Kind, type World } from './rules';
import type { WhatIfId } from './sentences';
import * as S from './session';
import { Defs, Medallion } from './ui/Art';
import { art } from './ui/assets';
import { crewChip } from './ui/crewText';
import Console, { type Aim } from './ui/Console';
import { cuesFor, riders, scoreState } from './ui/cues';
import { flowReducer, initialFlow, isPaused, top, type Target } from './ui/flow';
import Fade from './ui/Fade';
import Hud from './ui/Hud';
import Menu from './ui/Menu';
import { ConfirmPanel, Notebook, Pause, SettingsPanel } from './ui/Overlays';
import Particles from './ui/Particles';
import { remember, startTarget } from './ui/progress';
import { resolveQuality, useSettings } from './ui/settings';
import Stage, { type SceneKind } from './ui/Stage';
import { knownKey, read, write } from './ui/storage';
import { Words } from './ui/text';
import { useScore } from './ui/useScore';
import Victory from './ui/Victory';
import { toScene, type Pick, type SceneEvent, type Target as Thing } from './view';
import './conditionals.css';
import './menus.css';


const deal = (target: Target): S.AnySession =>
  S.newSession(target.difficulty, Math.random, { mapId: target.mapId ?? 'river', variant: target.variant, quick: target.quick, known: read<string[]>(knownKey(target.difficulty, target.mapId), []) }) as S.AnySession;
/** Spoken over the black while a map comes up. */
const titleOf = (id: S.MapId = 'river') => { const m = mapOf(id).title; return tx([m.en, m.es]); };

// each other mode brings its own screen, fetched when chosen
const SCREENS = Object.fromEntries(MODES.flatMap((m) => (m.load ? [[m.id, lazy(m.load)]] : [])));

/** One mode at a time: leaving Conditions takes its scenes and its music with it. */
export default function Game({ onExit }: { onExit?: () => void }) {
  const [mode, setMode] = useState<ModeId | null>(null);
  const [back, setBack] = useState(false);
  const Screen = mode && SCREENS[mode];
  if (Screen) {
    return (
      <Suspense fallback={<div className="cnd cnd-between" role="status">Loading</div>}>
        <Screen onExit={() => { setBack(true); setMode(null); }} />
      </Suspense>
    );
  }
  return <Conditions onExit={onExit} onMode={setMode} atModes={back} />;
}

function Conditions({ onExit, onMode, atModes }: { onExit?: () => void; onMode: (id: ModeId) => void; atModes: boolean }) {
  useGameLang();
  const settings = useSettings();
  const osStill = useReducedMotion();
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion');
  const quality = resolveQuality(settings.quality);
  const [flow, dispatch] = useReducer(flowReducer, atModes ? { ...initialFlow, screen: 'levels' as const } : initialFlow);
  const [session, setSession] = useState<S.AnySession | null>(null);
  const [run, setRun] = useState(0);
  const [pointed, point] = useState<Aim<World>>(null);
  const [coach, setCoach] = useState(() => !read('conditionals:tutorial', false));
  const over = top(flow);
  const paused = isPaused(flow);
  // who is on the raft while it crosses: they get off when it lands
  const [sailing, setSailing] = useState<{ who: Kind[]; id: number; /** They get there when the scene says so; what goes wrong takes its own time. */ trip: boolean; arrives?: boolean } | null>(null);
  const away = sailing?.trip ? sailing.id : null;

  // a new play-through is dealt whenever the flow asks for one
  if (flow.run !== run && flow.target) {
    setRun(flow.run);
    setSession(deal(flow.target));
    setSailing(null);
  }
  if (!flow.target && session) setSession(null);

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.AnySession) => {
    if (!session) return;
    const e = next.event !== session.event ? next.event : null;
    const cues = cuesFor(session, next), trip = e?.type === 'trip' || e?.type === 'rush';
    if (e && (trip || (e.type === 'mishap' && e.load))) setSailing({ who: 'load' in e && e.load ? riders(e.load) : [], id: e.id, trip, arrives: trip && cues.some((c) => c.name === 'arrive') });
    else if (next.history.length < session.history.length) setSailing(null);
    // the welcome sounds when they get there
    cues.forEach((c) => { if (!trip || c.name !== 'arrive') feedback.emit(c.name, c.data as never); });
    setSession(next);
  }, [session]);

  // the final scene makes its own impact sounds; the fallbacks need them made here
  const drawn = useRef<SceneKind>('grey');
  const onKind = useCallback((k: SceneKind) => { drawn.current = k; }, []);
  // the winning run whose celebration is over
  const [celebrated, setCelebrated] = useState(-1);
  const party = flow.screen === 'victory' && celebrated !== flow.run;
  const onCelebrated = useCallback(() => setCelebrated(flow.run), [flow.run]);
  const { lamps, impact, ride, doorPlan } = useScore(
    flow.screen === 'title' ? 'menu' : flow.screen === 'levels' ? 'levels' : flow.screen === 'victory' ? 'victory' : 'game',
    session && flow.screen !== 'title' && flow.screen !== 'levels' ? scoreState(session, sailing?.who ?? null) : null,
    paused,
    session?.mapId ?? flow.target?.mapId ?? 'river',
  );

  // black between places: closed, then the change, then open once there is something to see
  const [curtain, setCurtain] = useState<{ wait: 'stage' | 'frame' | 'closing'; message: string; instant?: boolean } | null>(null);
  const [stageUp, setStageUp] = useState(false);
  const onReady = useCallback(() => setStageUp(true), []);
  const [farewell, setFarewell] = useState(false);
  const shown = flow.screen === 'game' || flow.screen === 'victory';
  if (!shown && stageUp) setStageUp(false);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);
  const through = (message: string, change: () => void, wait: 'stage' | 'frame') => {
    if (curtain) return;
    setCurtain({ wait: 'closing', message });
    closing.current = setTimeout(() => { change(); setCurtain({ wait, message }); }, still ? 0 : 650);
  };
  useEffect(() => {
    if (!curtain || curtain.wait === 'closing' || (curtain.wait === 'stage' && !stageUp)) return;
    // two frames, so the new picture is there before the black lifts
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { feedback.emit('reveal'); setCurtain(null); }); });
    return () => cancelAnimationFrame(raf);
  }, [curtain, stageUp]);
  // the hatch left the screen black: put the map up behind the curtain
  const opened = () => {
    setCurtain({ wait: 'stage', message: titleOf(flow.target?.mapId), instant: true });
    dispatch({ type: 'doorDone' });
  };
  const onAgain = (target: Target) => through(t('Next level', 'Siguiente nivel'), () => dispatch({ type: 'again', target }), 'frame');
  const onFinish = () => {
    feedback.emit('map-complete');
    const next = nextMap(session?.mapId ?? 'river');
    if (next) {
      // the old scene goes with its map (Stage is keyed by it), and the black waits for the new one
      through(titleOf(next), () => { setStageUp(false); dispatch({ type: 'again', target: { mapId: next, difficulty: 'easy', variant: 0, quick: false } }); }, 'stage');
    } else through(t('Back to the menu', 'De vuelta al menú'), () => { dispatch({ type: 'exitVictory' }); dispatch({ type: 'escape' }); setFarewell(true); feedback.emit('black'); }, 'frame');
  };
  useEffect(() => { if (flow.target) remember(flow.target); }, [flow.target]);
  // chosen on the level screen: the short film
  const [fromLevels, setFromLevels] = useState(false);

  const land = useCallback(() => {
    if (drawn.current !== 'real') impact({ tipo: 'dock', fuerza: 0.5 });
    if (sailing?.arrives) feedback.emit('arrive');
    setSailing(null);
  }, [sailing, impact]);
  useEffect(() => {
    if (!sailing || sailing.trip) return;
    const id = setTimeout(land, still ? 0 : 1200);
    return () => clearTimeout(id);
  }, [sailing, still, land]);
  const splash = session?.event?.type === 'splash' ? session.event.id : null;
  useEffect(() => { if (splash !== null && drawn.current !== 'real') impact({ tipo: 'splash', fuerza: 0.8 }); }, [splash, impact]);

  const ended = session?.phase.k === 'end';
  useEffect(() => {
    if (ended && flow.screen === 'game') {
      feedback.emit('win');
      dispatch({ type: 'win' });
    }
  }, [ended, flow.screen]);

  const depth = flow.overlays.length;
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (depth === seen) return;
    feedback.emit(depth > seen ? 'uiOpen' : 'uiClose');
    setSeen(depth);
  }, [depth, seen]);
  useEffect(() => {
    if (!paused) return;
    feedback.emit('pause');
    return () => feedback.emit('resume');
  }, [paused]);

  // while the hatch opens, Esc belongs to it (it skips)
  const screen = useRef(flow.screen);
  useEffect(() => { screen.current = flow.screen; }, [flow.screen]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target instanceof Element && e.target.closest('dialog'))) { e.preventDefault(); if (screen.current !== 'opening') dispatch({ type: 'escape' }); } };
    const blur = () => dispatch({ type: 'blur' });
    const hidden = () => { if (document.hidden) blur(); };
    addEventListener('keydown', key);
    addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  useEffect(() => { if (session) write(knownKey(session.difficulty, session.mapId), session.known); }, [session]);
  const history = session?.history.length ?? 0;
  const reached = session?.phase.k === 'feedback';
  useEffect(() => { if (reached) write('conditionals:tutorial', true); }, [reached]);
  useEffect(() => { if (history > 1) setCoach(false); }, [history]);

  const progress = !!session && (session.history.length > 0 || session.sentences > 0 || session.review.length > 0);
  const count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 34 : 18;

  let game = null;
  if (session && (flow.screen === 'game' || flow.screen === 'victory')) {
    const ended = flow.screen === 'victory';
    const s = session;
    const rules = S.rules(s), map = S.packFor(s);
    // each map names its own pieces; the scene takes them by name
    const lit = (id: keyof typeof map.lights) => map.lights[id] as readonly string[] as readonly Thing[];
    const lights = pointed ? lit(pointed) : s.phase.k === 'predict' ? lit(s.phase.action) : [];
    const load = s.phase.k === 'cross' ? s.phase.load : zero();
    const won = total(s.state.far) === total(rules.def.people);
    const about: readonly string[] = s.phase.k === 'predict' ? lit(s.phase.action) : [];
    // while they cross the camera goes with them, whatever comes next
    const focus = away !== null ? 'raft' : won ? 'far' : s.phase.k === 'cross' ? 'raft' : s.phase.k === 'feedback' ? 'hold' : about.includes('bridge') ? 'bridge' : (about[0] ?? 'near');
    const onPick = (pick: Pick) => {
      if (pick.type === 'person') {
        if (s.phase.k === 'cross') act(S.toggleRider(s, pick.kind, S.idOf(pick.kind, pick.index)));
        return;
      }
      if (s.phase.k !== 'plan') return;
      const options = [...s.offered, ...(rules.canBoard(s.state) ? ['board' as const] : [])].filter((o) => map.touches(o, pick.target as World['piece']));
      if (!options.length) return;
      const card = document.querySelector<HTMLButtonElement>(`[data-action="${options[0]}"]`);
      if (options.length === 1) card?.click();
      else card?.focus();
    };
    game = (
      <main className={`cnd-screen cnd-play${ended ? ' won' : ''}`} inert={depth > 0 || ended}>
        <div className="cnd-world">
          <Stage key={s.mapId} map={s.mapId} scene={toScene(s.state, rules.def.people, rules.seats(s.state), load, S.rosterOf(s))} event={s.event as SceneEvent | null} holo={s.holo as WhatIfId | null} reducedMotion={still} lights={lights} onPick={onPick} quality={quality} paused={paused} focus={focus} onImpact={impact} onRide={ride} choosing={!ended && away === null && s.phase.k === 'cross'} away={ended ? null : away} onLanded={land} celebrate={party} onCelebrated={onCelebrated} onKind={onKind} onReady={onReady} />
          {!ended && (
          <div className="cnd-legend">
            {KINDS.filter((k) => rules.def.people[k] > 0).map((k) => <span key={k}><Medallion kind={k} />{crewChip(k, rules.def.people[k], s.mapId)}</span>)}
          </div>
          )}
        </div>
        {!ended && (
          <>
            <Hud s={s} set={act} away={away !== null} onNotebook={() => dispatch({ type: 'open', overlay: 'notebook' })} onPause={() => dispatch({ type: 'pause' })} />
            <Console key={flow.run} s={s} set={act} point={point} pointed={pointed} coach={coach} still={still} blocked={depth > 0} away={away !== null} />
          </>
        )}
      </main>
    );
  }

  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
  return (
    <div className={`cnd q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      <Words value={session?.mapId ?? 'river'}>
      {(flow.screen === 'title' || flow.screen === 'levels' || flow.screen === 'opening') && (
        <div className="cnd-layer" inert={depth > 0}>
          <Menu
            screen={flow.screen} cases={flow.cases} still={still} onMode={onMode} onExit={onExit} paused={depth > 0} quality={quality} quick={fromLevels} doorPlan={doorPlan}
            onStart={() => { setFromLevels(false); setFarewell(false); dispatch({ type: 'start', target: startTarget() }); }}
            onPlay={() => dispatch({ type: 'play' })}
            onHard={() => dispatch({ type: 'hard' })}
            onChoose={(mapId, difficulty, variant) => { setFromLevels(true); dispatch({ type: 'choose', target: { mapId, difficulty, variant, quick: false } }); }}
            onBack={() => dispatch({ type: 'escape' })}
            onSettings={() => dispatch({ type: 'open', overlay: 'settings' })}
            onDoorDone={opened}
          />
        </div>
      )}
      {game}
      {flow.screen === 'victory' && session && !party && (
        <div className="cnd-layer" inert={depth > 0}>
          <Victory s={session} set={act} still={still} lamps={lamps} onAgain={onAgain} onFinish={onFinish} onLevels={() => dispatch({ type: 'exitVictory' })} />
        </div>
      )}
      {farewell && flow.screen === 'title' && (
        <p className="cnd-farewell" role="status">
          {t('You brought everybody through every map.', 'Llevaste a todos a salvo en todos los mapas.')}
          <button type="button" data-testid="farewell-close" onClick={() => setFarewell(false)}>{t('Close', 'Cerrar')}</button>
        </p>
      )}
      <Particles count={count} />
      {over === 'pause' && session && (
        <Pause
          s={session}
          onResume={() => dispatch({ type: 'close' })}
          onRestart={() => dispatch({ type: 'restart', progress })}
          onSettings={() => dispatch({ type: 'open', overlay: 'settings' })}
          onNotebook={() => dispatch({ type: 'open', overlay: 'notebook' })}
          onLevels={() => dispatch({ type: 'leave', progress })}
        />
      )}
      {over === 'settings' && <SettingsPanel onClose={() => dispatch({ type: 'close' })} />}
      {over === 'notebook' && session && <Notebook s={session} onClose={() => dispatch({ type: 'close' })} />}
      {over === 'confirm' && flow.confirm && <ConfirmPanel what={flow.confirm} onYes={() => dispatch({ type: 'confirm' })} onNo={() => dispatch({ type: 'close' })} />}
      <Fade closed={!!curtain} instant={curtain?.instant} message={curtain?.message ?? ''} />
      <p className="cnd-sr" role="status">{paused ? t('Paused', 'En pausa') : ''}</p>
      </Words>
    </div>
  );
}
