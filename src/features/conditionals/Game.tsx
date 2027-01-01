/* The conditionals game. No router and no login: the route page and the
   stand-alone file both mount this component. Screens follow ui/flow.ts; the
   rules live in rules.ts and session.ts. */
import { useCallback, useEffect, useReducer, useState, useSyncExternalStore, type CSSProperties } from 'react';
import '@fontsource/poiret-one/latin-400.css';
import '@fontsource/pathway-gothic-one/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { t, useGameLang } from '@/lib/gameLang';
import { feedback } from './feedback';
import { KINDS, total, zero, type Kind } from './rules';
import * as S from './session';
import { Defs, Medallion } from './ui/Art';
import { art } from './ui/assets';
import { crewChip } from './ui/crewText';
import Console, { type Aim } from './ui/Console';
import { cuesFor, riders, scoreState } from './ui/cues';
import { flowReducer, initialFlow, isPaused, top, type Target } from './ui/flow';
import { REAL_SCENE } from './ui/flags';
import Hud from './ui/Hud';
import Menu from './ui/Menu';
import { ConfirmPanel, Notebook, Pause, SettingsPanel } from './ui/Overlays';
import Particles from './ui/Particles';
import { resolveQuality, useSettings } from './ui/settings';
import Stage from './ui/Stage';
import { knownKey, read, write } from './ui/storage';
import { useScore } from './ui/useScore';
import Victory from './ui/Victory';
import { LIGHTS, toScene, touches, type Pick } from './view';
import './conditionals.css';

const reduced = '(prefers-reduced-motion: reduce)';
const watchMotion = (f: () => void) => { const m = matchMedia(reduced); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

const deal = (target: Target) =>
  S.newSession(target.difficulty, Math.random, { variant: target.variant, quick: target.quick, known: read<string[]>(knownKey(target.difficulty), []) });

export default function Game({ onExit }: { onExit?: () => void }) {
  useGameLang();
  const settings = useSettings();
  const osStill = useSyncExternalStore(watchMotion, () => matchMedia(reduced).matches, () => false);
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion');
  const quality = resolveQuality(settings.quality);
  const [flow, dispatch] = useReducer(flowReducer, initialFlow);
  const [session, setSession] = useState<S.Session | null>(null);
  const [run, setRun] = useState(0);
  const [pointed, point] = useState<Aim>(null);
  const [coach, setCoach] = useState(() => !read('conditionals:tutorial', false));
  const over = top(flow);
  const paused = isPaused(flow);
  // who is on the raft while it crosses: they get off when it lands
  const [sailing, setSailing] = useState<{ who: Kind[]; id: number } | null>(null);

  // a new play-through is dealt whenever the flow asks for one
  if (flow.run !== run && flow.target) {
    setRun(flow.run);
    setSession(deal(flow.target));
    setSailing(null);
  }
  if (!flow.target && session) setSession(null);

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.Session) => {
    if (!session) return;
    const e = next.event !== session.event ? next.event : null;
    if (e?.type === 'trip' || (e?.type === 'mishap' && e.load)) setSailing({ who: riders(e.load!), id: e.id });
    else if (next.history.length < session.history.length) setSailing(null);
    cuesFor(session, next).forEach((c) => feedback.emit(c.name, c.data as never));
    setSession(next);
  }, [session]);

  const { lamps, impact } = useScore(
    flow.screen === 'title' ? 'menu' : flow.screen === 'levels' ? 'levels' : flow.screen === 'victory' ? 'victory' : 'game',
    session && flow.screen !== 'title' && flow.screen !== 'levels' ? scoreState(session, sailing?.who ?? null) : null,
    paused,
  );

  useEffect(() => {
    if (!sailing) return;
    const land = setTimeout(() => { if (!REAL_SCENE) impact({ tipo: 'dock', fuerza: 0.5 }); setSailing(null); }, still ? 0 : 1200);
    return () => clearTimeout(land);
  }, [sailing, still, impact]);
  const splash = session?.event?.type === 'splash' ? session.event.id : null;
  useEffect(() => { if (splash !== null && !REAL_SCENE) impact({ tipo: 'splash', fuerza: 0.8 }); }, [splash, impact]);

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

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); dispatch({ type: 'escape' }); } };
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

  useEffect(() => { if (session) write(knownKey(session.difficulty), session.known); }, [session]);
  const history = session?.history.length ?? 0;
  const reached = session?.phase.k === 'feedback';
  useEffect(() => { if (reached) write('conditionals:tutorial', true); }, [reached]);
  useEffect(() => { if (history > 1) setCoach(false); }, [history]);

  const progress = !!session && (session.history.length > 0 || session.sentences > 0 || session.review.length > 0);
  const count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 34 : 18;

  let game = null;
  if (session && flow.screen === 'game') {
    const s = session;
    const rules = S.rules(s);
    const lights = pointed ? LIGHTS[pointed] : s.phase.k === 'predict' ? LIGHTS[s.phase.action] : [];
    const load = s.phase.k === 'cross' ? s.phase.load : zero();
    const won = total(s.state.far) === total(rules.def.people);
    const about = s.phase.k === 'predict' ? LIGHTS[s.phase.action] : [];
    const focus = won ? 'far' : s.phase.k === 'cross' ? 'raft' : s.phase.k === 'feedback' ? 'hold' : about.includes('bridge') ? 'bridge' : (about[0] ?? 'near');
    const onPick = (pick: Pick) => {
      if (pick.type === 'person') {
        const { kind, index } = pick;
        const side = index < s.state.far[kind] ? 1 : 0;
        if (s.phase.k === 'cross' && side === s.state.raftSide) act(S.toggleRider(s, kind, side ? index : index - s.state.far[kind]));
        return;
      }
      if (s.phase.k !== 'plan') return;
      const options = [...s.offered, ...(rules.canBoard(s.state) ? ['board' as const] : [])].filter((o) => touches(o, pick.target));
      if (!options.length) return;
      const card = document.querySelector<HTMLButtonElement>(`[data-action="${options[0]}"]`);
      if (options.length === 1) card?.click();
      else card?.focus();
    };
    game = (
      <main className="cnd-screen cnd-play" inert={depth > 0}>
        <div className="cnd-world">
          <Stage scene={toScene(s.state, rules.def.people, rules.seats(s.state), load)} event={s.event} holo={s.holo} reducedMotion={still} lights={lights} onPick={onPick} quality={quality} paused={paused} focus={focus} onImpact={impact} />
          <div className="cnd-legend">
            {KINDS.filter((k) => rules.def.people[k] > 0).map((k) => <span key={k}><Medallion kind={k} />{crewChip(k)}</span>)}
          </div>
        </div>
        <Hud s={s} set={act} onNotebook={() => dispatch({ type: 'open', overlay: 'notebook' })} onPause={() => dispatch({ type: 'pause' })} />
        <Console key={flow.run} s={s} set={act} point={point} pointed={pointed} coach={coach} still={still} blocked={depth > 0} />
      </main>
    );
  }

  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
  return (
    <div className={`cnd q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      {(flow.screen === 'title' || flow.screen === 'levels' || flow.screen === 'opening') && (
        <div className="cnd-layer" inert={depth > 0}>
          <Menu
            screen={flow.screen} cases={flow.cases} still={still} onExit={onExit}
            onPlay={() => dispatch({ type: 'play' })}
            onHard={() => dispatch({ type: 'hard' })}
            onChoose={(difficulty, variant) => dispatch({ type: 'choose', target: { difficulty, variant, quick: false } })}
            onBack={() => dispatch({ type: 'escape' })}
            onSettings={() => dispatch({ type: 'open', overlay: 'settings' })}
            onDoorDone={() => dispatch({ type: 'doorDone' })}
          />
        </div>
      )}
      {game}
      {flow.screen === 'victory' && session && (
        <div className="cnd-layer" inert={depth > 0}>
          <Victory s={session} set={act} still={still} lamps={lamps} onAgain={(target) => dispatch({ type: 'again', target })} onLevels={() => dispatch({ type: 'exitVictory' })} />
        </div>
      )}
      <Particles count={count} />
      {over === 'pause' && (
        <Pause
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
      <p className="cnd-sr" role="status">{paused ? t('Paused', 'En pausa') : ''}</p>
    </div>
  );
}
