/* The Sequence mode, complete: cases, lock, machine, notebook and ending. It is the component that ../../modes.ts
   loads (`default`, with `onExit`). The rules live in session.ts, the sentences in text.ts and story.ts. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import '@fontsource/poiret-one/latin-400.css';
import '@fontsource/pathway-gothic-one/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { t, useGameLang } from '@/lib/gameLang';
import { feedback } from '../../feedback';
import { BookIcon, Defs, Gauge, PauseIcon, Plumbing, TideBar } from '../../ui/Art';
import { art } from '../../ui/assets';
import { Btn } from '../../ui/bits';
import { SettingsPanel } from '../../ui/Overlays';
import Particles from '../../ui/Particles';
import { resolveQuality, useSettings } from '../../ui/settings';
import { useScore } from '../../ui/useScore';
import { CASES } from './cases';
import { startOf, type StepId } from './machine';
import { momentAt, type Cue, type Moment } from './reel';
import * as S from './session';
import { stepLabel, storyOf } from './story';
import Board from './ui/Board';
import Cases from './ui/Cases';
import { cuesFor, scoreState, soundOf, voicesAt } from './ui/cues';
import Ending from './ui/Ending';
import { CaseFile, Confirm, Notebook, Pause } from './ui/Panels';
import { discover, nextCase, saveStars, starsOf } from './ui/progress';
import Stage, { type Kind, type Spot } from './ui/Stage';
import { usePlayer } from './ui/usePlayer';
import '../../conditionals.css';
import '../../menus.css';
import '../deduction/deduction.css';
import './sequence.css';

type Over = 'file' | 'notebook' | 'pause' | 'settings' | 'restart' | 'cases';
const reduced = '(prefers-reduced-motion: reduce)';
const watchMotion = (f: () => void) => { const m = matchMedia(reduced); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
const small = '(max-width: 700px), (orientation: landscape) and (max-height: 500px)';
const watchSmall = (f: () => void) => { const m = matchMedia(small); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
/** How long the load is watched on its way before the score. */
const CHEER = { '3d': 6800, drawing: 4200 };
const NO_CUES: readonly Cue[] = [];
/** `?case=crates` opens that case: for whoever reviews the game. */
const asked = () => { const id = new URLSearchParams(location.search).get('case'); return CASES.some((c) => c.id === id) ? id : null; };

export default function SequenceGame({ onExit }: { onExit: () => void }) {
  useGameLang();
  const settings = useSettings();
  const osStill = useSyncExternalStore(watchMotion, () => matchMedia(reduced).matches, () => false);
  const phone = useSyncExternalStore(watchSmall, () => matchMedia(small).matches, () => false);
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion');
  const quality = resolveQuality(settings.quality);
  const [session, setSession] = useState<S.Session | null>(() => { const id = asked(); return id ? S.newSession(id) : null; });
  const [over, setOver] = useState<Over[]>(() => (asked() ? ['file'] : []));
  const [hint, setHint] = useState<S.Hint | null>(null);
  const [cheered, setCheered] = useState(false);
  const [kind, setKind] = useState<Kind>('3d');
  const [pointed, setPointed] = useState<StepId | null>(null);
  const [fine, setFine] = useState(0);
  const top = over[over.length - 1] ?? null, paused = over.some((o) => o !== 'file');
  const open = (o: Over) => setOver((l) => [...l, o]), close = useCallback(() => setOver((l) => l.slice(0, -1)), []);
  const s = session, p = s?.phase, end = p?.k === 'end' ? p : null;
  /** The lock behind the list of cases: the one to play next. */
  const [behind] = useState(nextCase);

  // what the machine is doing
  const reel = useMemo(() => (s ? S.reelNow(s) : null), [s]);
  const cues = useMemo(() => (s && reel ? S.rules(s).cues(reel) : NO_CUES), [s, reel]);
  const play = usePlayer(reel, cues, paused, (c) => { const e = soundOf(c); feedback.emit(e.name, e.data as never); });
  const won = !!end && play.done, plant = CASES.find((c) => c.id === (s?.caseId ?? behind))!.plant;
  const rest = useMemo<Moment>(() => { const lock = startOf(plant); return { lock, water: lock.water, air: lock.air, running: [], hand: null, told: [], done: [] }; }, [plant]);
  const moment = () => (reel ? momentAt(reel, play.t.current) : rest);

  const start = (id: string) => { setSession(S.newSession(id)); setHint(null); setCheered(false); setFine(0); setOver(['file']); };
  const toCases = () => { setSession(null); setHint(null); setOver([]); };

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.Session) => {
    if (!session || next === session) return;
    cuesFor(session, next).forEach((c) => feedback.emit(c.name, c.data as never));
    if (next.plan.length > session.plan.length) discover(next.plan[next.plan.length - 1]);
    if (next.phase.k === 'run' || next.phase.k === 'end') setFine(next.lost - session.lost);
    if (next.phase.k === 'end') setCheered(false);
    if (next.phase.k !== 'plan' || next.plan !== session.plan) setHint(null);
    setPointed(null);
    setSession(next);
  }, [session]);
  const fix = () => { if (!s) return; feedback.emit('rewind'); play.rewind(() => act(S.back(s))); };

  useEffect(() => {
    if (!won || !s || !end) return;
    saveStars(s.caseId, end.stars);
    feedback.emit('win');
    // only when the reel gets to its end
  }, [won]);

  const voices = useMemo(() => (reel && !play.rewinding && !(play.done && !end) ? voicesAt(cues, cues[play.passed - 1]?.at ?? -1) : null), [reel, cues, play.passed, play.done, play.rewinding, end]);
  const { lamps, impact } = useScore(!s ? 'levels' : won ? 'victory' : 'game', s && scoreState(s, voices, won), paused, 'lock');

  useEffect(() => {
    if (!won || cheered) return;
    const done = () => setCheered(true);
    const late = setTimeout(done, still ? 200 : CHEER[kind]), arm = setTimeout(() => { addEventListener('pointerdown', done); addEventListener('keydown', done); }, 500);
    return () => { clearTimeout(late); clearTimeout(arm); removeEventListener('pointerdown', done); removeEventListener('keydown', done); };
  }, [won, cheered, still, kind]);

  // working out a hard case takes a moment: do it while its file is read
  const id = s?.caseId;
  useEffect(() => { if (!id) return; const later = setTimeout(() => { S.hint(S.newSession(id)); }, 300); return () => clearTimeout(later); }, [id]);

  const depth = over.length, was = useRef(depth);
  useEffect(() => { if (depth !== was.current) feedback.emit(depth > was.current ? 'uiOpen' : 'uiClose'); was.current = depth; }, [depth]);
  useEffect(() => { if (!paused) return; feedback.emit('pause'); return () => feedback.emit('resume'); }, [paused]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (depth) close();
      else if (!s) onExit();
      else if (won) { if (cheered) toCases(); } else if (p?.k === 'say' && S.back(s) !== s) act(S.back(s));
      else open('pause');
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const spots: Spot[] = s && p?.k === 'plan' && !over.includes('file')
    ? S.rules(s).def.steps.map((step, i) => { const name = stepLabel(s.caseId, step); return { step, n: i + 1, name: name.en, hint: !!hint && hint.k !== 'pull' && hint.step === step }; }) : [];
  const last = reel && !play.done ? cues[play.passed - 1] : undefined;
  const lit = p?.k === 'say' ? p.step : p?.k === 'plan' ? pointed : last && (last.k === 'start' || last.k === 'stop') ? last.step : null;
  const progress = !!s && !end && (s.history.length > 0 || s.review.length > 0);
  const ask = (o: 'restart' | 'cases') => { if (progress) open(o); else if (o === 'restart') start(s!.caseId); else toCases(); };
  const coach = !CASES.some((c) => starsOf(c.id));
  const count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 34 : 18;
  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
  const turns = s ? S.tidesOf(s) : 0;

  return (
    <div className={`cnd ded seq q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      <main className={`cnd-screen cnd-play${won || !s ? ' won' : ''}`} inert={depth > 0 || won || !s} aria-hidden={!s || undefined}>
        <div className="cnd-world">
          <Stage plant={plant} moment={moment} spots={spots} onPick={(step) => s && act(S.touch(s, step))} lit={lit} close={phone && p?.k === 'say'} quality={quality} paused={paused} still={still} room={won && cheered ? 'ending' : 'all'} onKind={setKind} onImpact={impact} />
        </div>
        {s && !won && (
          <>
            <header className="cnd-hud ded-hud">
              <div className="cnd-gauge" role="group" aria-label={t('Turns used', 'Turnos gastados')}>
                <Plumbing />
                <Gauge tides={turns} best={S.rules(s).optimum} />
                <p className="cnd-gauge-disc" aria-live="polite"><strong data-testid="turns">{turns}</strong> <span>{turns === 1 ? t('turn', 'turno') : t('turns', 'turnos')}</span></p>
                <TideBar tides={turns} best={S.rules(s).optimum} />
              </div>
              <div className="cnd-where"><h1 className="cnd-sr">{t('Sequence', 'Secuencia')}</h1><span lang="en">{storyOf(s.caseId).title.en}</span></div>
              <Btn className="cnd-tool" data-testid="notebook" aria-label={t('Notebook', 'Cuaderno')} onClick={() => open('notebook')}><BookIcon /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
              <Btn className="cnd-tool" data-testid="pause" aria-label={t('Pause', 'Pausa')} onClick={() => open('pause')}><PauseIcon /><span>{t('Pause', 'Pausa')}</span></Btn>
            </header>
            <Board key={s.caseId} s={s} set={act} hint={hint} onHint={setHint} onPoint={setPointed} reel={reel} cues={cues} play={play} fine={fine} onFix={fix} coach={coach} still={still} blocked={depth > 0} />
          </>
        )}
      </main>
      {!s && <div className="cnd-layer" inert={depth > 0}><Cases onChoose={start} onExit={onExit} onSettings={() => open('settings')} /></div>}
      {s && end && won && cheered && <div className="cnd-layer" inert={depth > 0}><Ending s={s} stars={end.stars} still={still} lamps={lamps} onCase={start} onCases={toCases} /></div>}
      <Particles count={count} />
      {top === 'file' && s && <CaseFile id={s.caseId} onStart={close} onCases={toCases} />}
      {top === 'notebook' && s && <Notebook s={s} onClose={close} />}
      {top === 'pause' && s && <Pause s={s} onResume={close} onRestart={() => ask('restart')} onSettings={() => open('settings')} onNotebook={() => open('notebook')} onCases={() => ask('cases')} />}
      {top === 'settings' && <SettingsPanel onClose={close} />}
      {(top === 'restart' || top === 'cases') && <Confirm what={top} onNo={close} onYes={() => (top === 'restart' ? start(s!.caseId) : toCases())} />}
      <p className="cnd-sr" role="status">{paused ? t('Paused', 'En pausa') : ''}</p>
    </div>
  );
}
