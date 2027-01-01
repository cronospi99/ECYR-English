/* The Deduction mode, complete: cases, dock, machine, notebook and ending. It is the component that ../../modes.ts
   loads (`default`, with `onExit`). The rules live in session.ts and the sentences in sentences.ts. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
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
import * as S from './session';
import { caseText } from './sentences';
import Board, { type Hint } from './ui/Board';
import Cases from './ui/Cases';
import { cuesFor, scoreState } from './ui/cues';
import Ending from './ui/Ending';
import { CaseFile, Confirm, Notebook, Pause } from './ui/Panels';
import { discover, nextCase, saveStars, starsOf } from './ui/progress';
import Stage, { type Spot } from './ui/Stage';
import { placeOf } from './ui/words';
import '../../conditionals.css';
import '../../menus.css';
import './deduction.css';

type Over = 'file' | 'notebook' | 'pause' | 'settings' | 'restart' | 'cases';
const reduced = '(prefers-reduced-motion: reduce)';
const watchMotion = (f: () => void) => { const m = matchMedia(reduced); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
/** How long everybody celebrates before the score. */
const CHEER = 2200;
/** `?case=rope` opens that case: for whoever reviews the game. */
const asked = () => { const id = new URLSearchParams(location.search).get('case'); return CASES.some((c) => c.id === id) ? id : null; };

export default function DeductionGame({ onExit }: { onExit: () => void }) {
  useGameLang();
  const settings = useSettings();
  const osStill = useSyncExternalStore(watchMotion, () => matchMedia(reduced).matches, () => false);
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion');
  const quality = resolveQuality(settings.quality);
  const [session, setSession] = useState<S.Session | null>(() => { const id = asked(); return id ? S.newSession(id) : null; });
  const [over, setOver] = useState<Over[]>(() => (asked() ? ['file'] : []));
  const [hint, setHint] = useState<Hint>(null);
  const [cheered, setCheered] = useState(false);
  const top = over[over.length - 1] ?? null, paused = over.some((o) => o !== 'file' && o !== 'notebook');
  const open = (o: Over) => setOver((l) => [...l, o]), close = useCallback(() => setOver((l) => l.slice(0, -1)), []);
  const end = session?.phase.k === 'end' ? session.phase : null;
  /** The dock behind the list of cases: the one to play next. */
  const [behind] = useState(nextCase);

  const start = (id: string) => { setSession(S.newSession(id)); setHint(null); setCheered(false); setOver(['file']); };
  const toCases = () => { setSession(null); setHint(null); setOver([]); };

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.Session) => {
    if (!session || next === session) return;
    cuesFor(session, next).forEach((c) => feedback.emit(c.name, c.data as never));
    const p = next.phase, before = session.phase;
    if (p.k === 'result' && p.verdict.kind === 'right' && p !== before) discover(p.verdict.said, S.rules(next).prop(p.prop).grammar);
    if (p.k === 'end') { saveStars(next.caseId, p.stars); setCheered(false); feedback.emit('win'); }
    if (p.k !== 'look' && p.k !== 'clue') setHint(null);
    setSession(next);
  }, [session]);

  const { lamps } = useScore(!session ? 'levels' : end ? 'victory' : 'game', session && scoreState(session), paused, 'dock');

  useEffect(() => {
    if (!end || cheered) return;
    const done = () => setCheered(true);
    const late = setTimeout(done, still ? 200 : CHEER), arm = setTimeout(() => { addEventListener('pointerdown', done); addEventListener('keydown', done); }, 500);
    return () => { clearTimeout(late); clearTimeout(arm); removeEventListener('pointerdown', done); removeEventListener('keydown', done); };
  }, [end, cheered, still]);

  const depth = over.length, was = useRef(depth);
  useEffect(() => { if (depth !== was.current) feedback.emit(depth > was.current ? 'uiOpen' : 'uiClose'); was.current = depth; }, [depth]);
  useEffect(() => { if (!paused) return; feedback.emit('pause'); return () => feedback.emit('resume'); }, [paused]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (depth) close();
      else if (!session) onExit();
      else if (end) { if (cheered) toCases(); } else if (session.phase.k !== 'look' && S.back(session) !== session) act(S.back(session));
      else open('pause');
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const s = session, p = s?.phase;
  const clue = s && p && 'clue' in p && S.rules(s).isOpen(s.state, S.rules(s).clue(p.clue)) ? p.clue : null;
  let spots: Spot[] = [];
  if (s && p?.k === 'look' && !over.includes('file')) {
    const book = S.notebook(s);
    spots = S.rules(s).def.clues.map((c, i) => {
      const name = placeOf(s.caseId, c.id);
      return { id: c.id, n: i + 1, name: t(name.en, name.es), state: book.locked.includes(c.id) ? 'locked' : book.seen.includes(c.id) ? 'seen' : 'new', hint: !!hint && hint !== 'conclude' && hint.look === c.id };
    });
  }
  const progress = !!s && (s.history.length > 0 || s.review.length > 0);
  const ask = (o: 'restart' | 'cases') => { if (progress) open(o); else if (o === 'restart') start(s!.caseId); else toCases(); };
  const coach = !CASES.some((c) => starsOf(c.id));
  const count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 34 : 18;
  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;

  return (
    <div className={`cnd ded q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      <main className={`cnd-screen cnd-play${end || !s ? ' won' : ''}`} inert={depth > 0 || !!end || !s} aria-hidden={!s || undefined}>
        <div className="cnd-world">
          <Stage caseId={s?.caseId ?? behind} opened={s?.state.opened ?? []} ended={!!end} clue={clue} spots={spots} onPick={(id) => s && act(S.look(s, id))} quality={quality} paused={paused} still={still} room={end ? 'ending' : 'all'} />
        </div>
        {s && !end && (
          <>
            <header className="cnd-hud ded-hud">
              <div className="cnd-gauge" role="group" aria-label={t('Tides used', 'Mareas gastadas')}>
                <Plumbing />
                <Gauge tides={s.state.tides} best={S.rules(s).optimum} />
                <p className="cnd-gauge-disc" aria-live="polite"><strong data-testid="tides">{s.state.tides}</strong> <span>{s.state.tides === 1 ? t('tide', 'marea') : t('tides', 'mareas')}</span></p>
                <TideBar tides={s.state.tides} best={S.rules(s).optimum} />
              </div>
              <div className="cnd-where"><h1 className="cnd-sr">{t('Deduction', 'Deducción')}</h1><span lang="en">{caseText(s.caseId).title.en}</span></div>
              <Btn className="cnd-tool" data-testid="notebook" aria-label={`${t('Notebook', 'Cuaderno')} (${s.state.facts.length + s.review.length})`} onClick={() => open('notebook')}><BookIcon /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
              <Btn className="cnd-tool" data-testid="pause" aria-label={t('Pause', 'Pausa')} onClick={() => open('pause')}><PauseIcon /><span>{t('Pause', 'Pausa')}</span></Btn>
            </header>
            <Board key={s.caseId} s={s} set={act} hint={hint} onHint={setHint} coach={coach} blocked={depth > 0} />
          </>
        )}
      </main>
      {!s && <div className="cnd-layer" inert={depth > 0}><Cases onChoose={start} onExit={onExit} onSettings={() => open('settings')} /></div>}
      {s && end && cheered && <div className="cnd-layer" inert={depth > 0}><Ending s={s} stars={end.stars} still={still} lamps={lamps} onCase={start} onCases={toCases} /></div>}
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
