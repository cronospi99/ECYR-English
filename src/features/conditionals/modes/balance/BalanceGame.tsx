/* The Balance mode, complete: cases, ballast room, machine, notebook and ending. It is the component that ../../modes.ts
   loads (`default`, with `onExit`). The rules live in session.ts and the sentences in text.ts. */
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
import { readClaim } from './say';
import * as S from './session';
import { RULE_OF, storyOf } from './story';
import Cases from './ui/Cases';
import { cuesFor, scoreState } from './ui/cues';
import Ending from './ui/Ending';
import Machine from './ui/Machine';
import { CaseFile, Confirm, Notebook, Pause } from './ui/Panels';
import { discover, nextCase, saveStars, starsOf } from './ui/progress';
import Stage from './ui/Stage';
import { viewOf } from './ui/view';
import '../../conditionals.css';
import '../../menus.css';
import './balance.css';

type Over = 'file' | 'notebook' | 'pause' | 'settings' | 'restart' | 'cases';
const reduced = '(prefers-reduced-motion: reduce)';
const watchMotion = (f: () => void) => { const m = matchMedia(reduced); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
/** How long the scale takes to settle, and the cheers before the score. */
const SWING = 1300, CHEER = 1800;
/** `?case=law` opens that case: for whoever reviews the game. */
const asked = () => { const id = new URLSearchParams(location.search).get('case'); return CASES.some((c) => c.id === id) ? id : null; };

export default function BalanceGame({ onExit }: { onExit: () => void }) {
  useGameLang();
  const settings = useSettings(), osStill = useSyncExternalStore(watchMotion, () => matchMedia(reduced).matches, () => false);
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion'), quality = resolveQuality(settings.quality);
  const [session, setSession] = useState<S.Session | null>(() => { const id = asked(); return id ? S.newSession(id) : null; });
  const [over, setOver] = useState<Over[]>(() => (asked() ? ['file'] : [])), [hint, setHint] = useState(false), [moving, setMoving] = useState<'swing' | 'dive' | null>(null), [cheered, setCheered] = useState(false);
  const top = over[over.length - 1] ?? null, paused = over.some((o) => o !== 'file' && o !== 'notebook');
  const open = (o: Over) => setOver((l) => [...l, o]), close = useCallback(() => setOver((l) => l.slice(0, -1)), []);
  const end = session?.phase.k === 'end' ? session.phase : null, down = !!end && moving !== 'dive';
  const [behind] = useState(nextCase), timers = useRef<ReturnType<typeof setTimeout>[]>([]), game = useRef(0);
  const later = (ms: number, f: () => void) => { const g = game.current; timers.current.push(setTimeout(() => { if (g === game.current) f(); }, ms)); };
  const forget = () => { game.current++; timers.current.forEach(clearTimeout); timers.current = []; setMoving(null); setHint(false); setCheered(false); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);

  const start = (id: string) => { forget(); setSession(S.newSession(id)); setOver(['file']); }, toCases = () => { forget(); setSession(null); setOver([]); };

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.Session) => {
    if (!session || next === session) return;
    cuesFor(session, next).forEach((c) => feedback.emit(c.name, c.data as never));
    const before = session.phase, written = before.k === 'say' && next.entries[before.entry].claim;
    if (written && written !== session.entries[before.entry].claim) discover(RULE_OF[readClaim(written).say]);
    if (next.phase.k === 'end') saveStars(next.caseId, next.phase.stars);
    setHint(false); setSession(next);
  }, [session]);
  // thinking takes a moment on a slow phone: first it shows that it heard, then it thinks
  const weigh = () => { if (!session || moving) return; feedback.emit('select'); setMoving('swing'); later(30, () => { act(S.weigh(session)); later(still ? 120 : SWING, () => setMoving(null)); }); };
  const pull = () => { if (!session || moving) return; feedback.emit('select'); setMoving('dive'); later(30, () => { const next = S.pull(session); act(next); if (next.phase.k !== 'end' && next.phase.k !== 'sink') setMoving(null); }); };
  const landed = () => { if (moving !== 'dive' || !session) return; setMoving(null); if (session.phase.k === 'end') feedback.emit('win'); else if (session.phase.k === 'sink') feedback.emit('predictFalse'); };
  const advice = useMemo(() => (hint && session && !moving ? S.hint(session) : null), [hint, session, moving]);

  const { lamps } = useScore(!session ? 'levels' : down ? 'victory' : 'game', session && scoreState(session), paused, 'ballast');

  useEffect(() => {
    if (!down || cheered) return;
    const done = () => setCheered(true), late = setTimeout(done, still ? 200 : CHEER), arm = setTimeout(() => { addEventListener('pointerdown', done); addEventListener('keydown', done); }, 500);
    return () => { clearTimeout(late); clearTimeout(arm); removeEventListener('pointerdown', done); removeEventListener('keydown', done); };
  }, [down, cheered, still]);
  const depth = over.length, was = useRef(depth);
  useEffect(() => { if (depth !== was.current) feedback.emit(depth > was.current ? 'uiOpen' : 'uiClose'); was.current = depth; }, [depth]);
  useEffect(() => { if (!paused) return; feedback.emit('pause'); return () => feedback.emit('resume'); }, [paused]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return; e.preventDefault();
      if (depth) close(); else if (!session) onExit(); else if (end) { if (cheered) toCases(); } else if (!moving && session.phase.k !== 'bench' && S.back(session) !== session) act(S.back(session)); else open('pause');
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  const s = session, view = useMemo(() => viewOf(session), [session]), file = over.includes('file'), best = s ? S.rules(s).optimum : 0;
  const progress = !!s && s.entries.length > 0, ask = (o: 'restart' | 'cases') => { if (progress) open(o); else if (o === 'restart') start(s!.caseId); else toCases(); };
  const coach = !CASES.some((c) => starsOf(c.id)), count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 30 : 16;
  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
  const free = s && !moving && !depth;
  return (
    <div className={`cnd bal q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      <main className={`cnd-screen cnd-play${down || !s ? ' won' : ''}`} inert={depth > 0 || down || !s} aria-hidden={!s || undefined}>
        <div className="cnd-world">
          <Stage caseId={s?.caseId ?? behind} show={view.show} focus={file ? 'all' : view.focus} dive={view.dive && (moving === 'dive' || end) ? view.dive : null} onDown={landed} room={down ? 'ending' : 'all'} quality={quality} paused={paused} still={still}
            places={s?.phase.k === 'load' && !file ? S.rules(s).open : []} onPlace={(id) => { if (free) act(S.light(s, id)); }}
            onPiece={(id) => { if (!free) return; const n = s.phase.k === 'bench' ? S.touch(s, id) : s.phase.k === 'load' ? S.stow(s, id) : s; if (n !== s) feedback.emit('select'); act(n); }} />
        </div>
        {s && !down && (
          <>
            <header className="cnd-hud bal-hud">
              <div className="cnd-gauge" role="group" aria-label={t('Tides used', 'Mareas gastadas')}><Plumbing /><Gauge tides={s.spent} best={best} /><p className="cnd-gauge-disc" aria-live="polite"><strong data-testid="tides">{s.spent}</strong> <span>{s.spent === 1 ? t('tide', 'marea') : t('tides', 'mareas')}</span></p><TideBar tides={s.spent} best={best} /></div>
              <div className="cnd-where"><h1 className="cnd-sr">{t('Balance', 'Equilibrio')}</h1><span lang="en">{storyOf(s.caseId).title.en}</span></div>
              <Btn className="cnd-tool" data-testid="notebook" aria-label={t('Notebook', 'Cuaderno')} onClick={() => open('notebook')}><BookIcon /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
              <Btn className="cnd-tool" data-testid="pause" aria-label={t('Pause', 'Pausa')} onClick={() => open('pause')}><PauseIcon /><span>{t('Pause', 'Pausa')}</span></Btn>
            </header>
            <Machine key={s.caseId} s={s} set={act} onWeigh={weigh} onPull={pull} moving={moving} hint={advice} onHint={setHint} coach={coach} blocked={depth > 0} />
          </>
        )}
      </main>
      {!s && <div className="cnd-layer" inert={depth > 0}><Cases onChoose={start} onExit={onExit} onSettings={() => open('settings')} /></div>}
      {s && end && down && cheered && <div className="cnd-layer" inert={depth > 0}><Ending s={s} stars={end.stars} still={still} lamps={lamps} onCase={start} onCases={toCases} /></div>}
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
