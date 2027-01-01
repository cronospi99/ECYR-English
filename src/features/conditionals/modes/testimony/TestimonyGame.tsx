/* The Testimony mode, complete: cases, records room, desk, notebook, guide and ending. It is the component that ../../modes.ts
   loads (`default`, with `onExit`). The rules live in session.ts and the sentences in text.ts and story.ts. */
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
import * as S from './session';
import { rulesIn, storyOf } from './story';
import Cases from './ui/Cases';
import { cuesFor, scoreState } from './ui/cues';
import Desk from './ui/Desk';
import Ending from './ui/Ending';
import Guide from './ui/Guide';
import { CaseFile, Confirm, Notebook, Pause } from './ui/Panels';
import { discover, guided, nextCase, saveStars, setGuided, starsOf } from './ui/progress';
import Stage from './ui/Stage';
import { boothOf, focusOf, roomOf, type Beat } from './ui/view';
import { useVoice } from './ui/voice';
import type { Focus } from './scene/camera';
import '../../conditionals.css';
import '../../menus.css';
import './testimony.css';

type Over = 'file' | 'notebook' | 'pause' | 'settings' | 'restart' | 'cases' | 'guide';
const reduced = '(prefers-reduced-motion: reduce)';
const watchMotion = (f: () => void) => { const m = matchMedia(reduced); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };
/** The cheers before the score. */
const CHEER = 2200;
/** `?case=key` opens that case: for whoever reviews the game. */
const asked = () => { const id = new URLSearchParams(location.search).get('case'); return CASES.some((c) => c.id === id) ? id : null; };
type Act = Beat extends infer B ? (B extends Beat ? Omit<B, 'n'> : never) : never;

export default function TestimonyGame({ onExit }: { onExit: () => void }) {
  useGameLang();
  const settings = useSettings(), osStill = useSyncExternalStore(watchMotion, () => matchMedia(reduced).matches, () => false);
  const still = settings.lessMotion || osStill || document.documentElement.classList.contains('reduce-motion'), quality = resolveQuality(settings.quality);
  const [session, setSession] = useState<S.Session | null>(() => { const id = asked(); return id ? S.newSession(id) : null; });
  const [over, setOver] = useState<Over[]>(() => (asked() ? ['file'] : [])), [hint, setHint] = useState(false), [sealing, setSealing] = useState<S.Session | null>(null), [cheered, setCheered] = useState(false), [beat, setBeat] = useState<(Beat & { focus?: Focus }) | null>(null);
  const top = over[over.length - 1] ?? null, paused = over.some((o) => o !== 'file' && o !== 'notebook' && o !== 'guide');
  const open = (o: Over) => setOver((l) => [...l, o]), close = useCallback(() => setOver((l) => { if (l[l.length - 1] === 'guide') setGuided(); return l.slice(0, -1); }), []);
  const end = session?.phase.k === 'end' ? session.phase : null, down = !!end, [behind] = useState(nextCase), count0 = useRef(0), { now: speaking, say, hush } = useVoice();
  const play = (a: Act, focus?: Focus) => setBeat({ ...a, n: ++count0.current, focus } as Beat & { focus?: Focus });
  const forget = () => { hush(); setSealing(null); setHint(false); setCheered(false); setBeat(null); };

  const start = (id: string) => { forget(); setSession(S.newSession(id)); setOver(guided() ? ['file'] : ['file', 'guide']); }, toCases = () => { forget(); setSession(null); setOver([]); };
  const listen = useCallback((line: string) => { if (!session) return; const l = S.rules(session).line(line); say({ line, by: l.by }, l.quote[0]); }, [session, say]);

  /** Every move goes through here, so every move is answered. */
  const act = useCallback((next: S.Session) => {
    if (!session || next === session) return;
    cuesFor(session, next).forEach((c) => feedback.emit(c.name, c.data as never));
    const a = session.phase, b = next.phase, r = S.rules(next);
    if (b.k === 'file' && (a.k !== 'file' || a.entry !== b.entry)) { const l = r.line(next.entries[b.entry].line); say({ line: l.id, by: l.by }, l.quote[0]); } else if (b.k !== 'file') hush();
    if (a.k === 'file' && b.k === 'desk' && next.entries[a.entry].claim && next.entries[a.entry] !== session.entries[a.entry]) { discover(rulesIn(next.caseId, next.entries[a.entry].claim!)); play({ k: 'file', entry: a.entry }, `drawers:${a.entry % 2 ? 1 : -1}`); }
    else if (b !== a && b.k === 'objection') play({ k: 'jam', entry: b.wrong[0] }); else if (b !== a && b.k === 'loose') play({ k: 'drop', pair: [boothOf(next, b.pair[0]), boothOf(next, b.pair[1])] }); else if (b.k === 'file') setBeat(null);
    if (b.k === 'end') { saveStars(next.caseId, b.stars); feedback.emit('win'); }
    setHint(false); setSession(next);
  }, [session, say, hush]);
  // the press comes down before the answer
  const seal = () => { if (!session || sealing) return; const next = S.seal(session); if (next === session) return; feedback.emit('select'); setSealing(next); play({ k: next.phase.k === 'end' ? 'seal' : 'dud' }, 'press'); };
  const ended = (n: number) => { if (beat?.n !== n) return; setBeat(null); if (sealing) { setSealing(null); act(sealing); } };
  const advice = useMemo(() => (hint && session && !sealing ? S.hint(session) : null), [hint, session, sealing]);

  const { lamps } = useScore(!session ? 'levels' : down ? 'victory' : 'game', session && scoreState(session), paused, 'records');

  useEffect(() => {
    if (!down || cheered) return;
    const done = () => setCheered(true), late = setTimeout(done, still ? 200 : CHEER), arm = setTimeout(() => { addEventListener('pointerdown', done); addEventListener('keydown', done); }, 500);
    return () => { clearTimeout(late); clearTimeout(arm); removeEventListener('pointerdown', done); removeEventListener('keydown', done); };
  }, [down, cheered, still]);
  const depth = over.length, was = useRef(depth);
  useEffect(() => { if (depth !== was.current) feedback.emit(depth > was.current ? 'uiOpen' : 'uiClose'); was.current = depth; }, [depth]);
  useEffect(() => { if (!paused) return; hush(); feedback.emit('pause'); return () => feedback.emit('resume'); }, [paused, hush]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return; e.preventDefault();
      if (depth) close(); else if (!session) onExit(); else if (end) { if (cheered) toCases(); } else if (!sealing && session.phase.k !== 'desk' && S.back(session) !== session) act(S.back(session)); else open('pause');
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  const s = session, by = speaking?.by ?? null, blank = useMemo(() => S.newSession(behind), [behind]), room = useMemo(() => roomOf(s ?? blank, by), [s, blank, by]), file = over.includes('file'), best = s ? S.rules(s).optimum : 0;
  const focus: Focus = !s || file || down ? 'all' : beat?.focus ?? focusOf(s, by);
  const progress = !!s && s.entries.length > 0, ask = (o: 'restart' | 'cases') => { if (progress) open(o); else if (o === 'restart') start(s!.caseId); else toCases(); };
  const coach = !CASES.some((c) => starsOf(c.id)), count = still || paused || quality === 'low' ? 0 : quality === 'high' ? 30 : 16;
  const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
  /** A touch in the room: a witness with one question left answers it, a drawer is picked. */
  const touch = (what: string) => {
    if (!s || depth || sealing || down) return; const [k, n] = what.split(':'), i = Number(n);
    if (k === 'drawer' && s.phase.k === 'desk') { feedback.emit('select'); act(s.entries[i].claim ? S.pick(s, i) : S.open(s, i)); return; }
    if (k !== 'booth') return; const w = S.rules(s).def.who[i], free = S.rules(s).def.lines.filter((l) => l.by === w && S.stateOf(s, l) === 'open');
    if (s.phase.k === 'file' && S.rules(s).line(s.entries[s.phase.entry].line).by === w) listen(s.entries[s.phase.entry].line); else if (s.phase.k === 'desk') { feedback.emit('select'); if (free.length === 1) act(S.call(s, free[0].id)); else document.querySelector<HTMLElement>(`[data-booth="${w}"] [data-card]`)?.focus(); }
  };
  return (
    <div className={`cnd tes q-${quality}${settings.textSize === 'large' ? ' large' : ''}${still ? ' still' : ''}${paused ? ' paused' : ''}`} style={vars}>
      <Defs />
      <main className={`cnd-screen cnd-play${down || !s ? ' won' : ''}`} inert={depth > 0 || down || !s} aria-hidden={!s || undefined}>
        <div className="cnd-world"><Stage room={room} focus={focus} beat={beat} onBeat={ended} onPick={touch} place={down ? 'ending' : 'all'} quality={quality} paused={paused} still={still} /></div>
        {s && !down && (
          <>
            <header className="cnd-hud tes-hud">
              <div className="cnd-gauge" role="group" aria-label={t('Tides used', 'Mareas gastadas')}><Plumbing /><Gauge tides={s.spent} best={best} /><p className="cnd-gauge-disc" aria-live="polite"><strong data-testid="tides">{s.spent}</strong> <span>{s.spent === 1 ? t('tide', 'marea') : t('tides', 'mareas')}</span></p><TideBar tides={s.spent} best={best} /></div>
              <div className="cnd-where"><h1 className="cnd-sr">{t('Testimony', 'Testimonios')}</h1><span lang="en">{storyOf(s.caseId).title.en}</span></div>
              <Btn className="cnd-tool" data-testid="notebook" aria-label={t('Notebook', 'Cuaderno')} onClick={() => open('notebook')}><BookIcon /><span>{t('Notebook', 'Cuaderno')}</span></Btn>
              <Btn className="cnd-tool" data-testid="pause" aria-label={t('Pause', 'Pausa')} onClick={() => open('pause')}><PauseIcon /><span>{t('Pause', 'Pausa')}</span></Btn>
            </header>
            <Desk key={s.caseId} s={s} set={act} onSeal={seal} sealing={!!sealing} speaking={speaking} onListen={listen} hint={advice} onHint={setHint} coach={coach} blocked={depth > 0} />
          </>
        )}
      </main>
      {!s && <div className="cnd-layer" inert={depth > 0}><Cases onChoose={start} onExit={onExit} onSettings={() => open('settings')} onGuide={() => open('guide')} /></div>}
      {s && end && cheered && <div className="cnd-layer" inert={depth > 0}><Ending s={s} stars={end.stars} still={still} lamps={lamps} onCase={start} onCases={toCases} /></div>}
      <Particles count={count} />
      {top === 'file' && s && <CaseFile id={s.caseId} onStart={close} onCases={toCases} />}
      {top === 'guide' && <Guide onClose={close} />}
      {top === 'notebook' && s && <Notebook s={s} onClose={close} onGuide={() => open('guide')} />}
      {top === 'pause' && s && <Pause s={s} onResume={close} onRestart={() => ask('restart')} onSettings={() => open('settings')} onNotebook={() => open('notebook')} onCases={() => ask('cases')} />}
      {top === 'settings' && <SettingsPanel onClose={close} />}
      {(top === 'restart' || top === 'cases') && <Confirm what={top} onNo={close} onYes={() => (top === 'restart' ? start(s!.caseId) : toCases())} />}
      <p className="cnd-sr" role="status">{paused ? t('Paused', 'En pausa') : ''}</p>
    </div>
  );
}
