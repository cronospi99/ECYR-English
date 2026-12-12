/**
 * Border Hop — une dos países, de frontera en frontera, escribiendo países en inglés sobre un planeta 3D.
 * Reglas en ./game.ts, mapa de conexiones en ./graph.ts + ./data/links.ts, planeta en ./globe.ts.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Volume2, Lightbulb, Flag, RotateCcw, ArrowRight } from 'lucide-react';
import type { Topology } from 'topojson-specification';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { buildWorld, type World } from './graph';
import { evaluate, hint, LEVEL_RULES, NAME_MODE, newPuzzle, optimalRoute, result, suggest, type AnswerMode, type Level, type Mark, type Puzzle } from './game';
import type { Globe } from './globe';

const MARK_COLOR: Record<Mark, string> = { start: '#3b82f6', end: '#f43f5e', green: '#22c55e', yellow: '#facc15', gray: '#94a3b8' };
const FACT_CHANCE = 0.5;

let worldPromise: Promise<World> | null = null;
function loadWorld() {
  worldPromise ??= fetch('/vendor/countries-110m.json')
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Topology>; })
    .then(buildWorld)
    .catch((e) => { worldPromise = null; throw e; });
  return worldPromise;
}

const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

type Msg = { tone: 'ok' | 'warn' | 'info'; text: string } | null;
interface Game { puzzle: Puzzle; guesses: string[]; hints: number; hinted: string | null; gaveUp: boolean }

export default function BorderHopPage() {
  useGameLang();
  const [world, setWorld] = useState<World | null>(null);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useState<Level>('normal');
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    let alive = true;
    loadWorld().then((w) => alive && setWorld(w)).catch(() => alive && setFailed(true));
    return () => { alive = false; stopSpeaking(); };
  }, []);

  const start = () => { if (world) setGame({ puzzle: newPuzzle(world, level), guesses: [], hints: 0, hinted: null, gaveUp: false }); };

  return (
    <Page title="Border Hop" subtitle={t('Connect two countries, border by border.', 'Une dos países, de frontera en frontera.')} actions={<GameLangToggle dark={false} />} wide>
      {failed && <p className="rounded-card bg-[var(--card)] p-6 text-center shadow-card">{t('The map could not load. Check your connection and try again.', 'No se pudo cargar el mapa. Revisa tu conexión e inténtalo otra vez.')}</p>}
      {!failed && !game && <Menu level={level} setLevel={setLevel} ready={!!world} onStart={start} />}
      {world && game && <Play key={`${game.puzzle.start}-${game.puzzle.end}`} world={world} game={game} setGame={setGame} onNew={start} onMenu={() => setGame(null)} />}
    </Page>
  );
}

// -------------------------------------------------------------------------------------------- menu

function Menu({ level, setLevel, ready, onStart }: { level: Level; setLevel: (l: Level) => void; ready: boolean; onStart: () => void }) {
  const levels: [Level, string, string, string][] = [
    ['easy', '🟢', 'Easy', 'Fácil'],
    ['normal', '🟡', 'Normal', 'Normal'],
    ['hard', '🔴', 'Hard', 'Difícil'],
  ];
  return (
    <div className="mx-auto max-w-[720px] space-y-5">
      <section className="rounded-card bg-[var(--card)] p-5 shadow-card">
        <h2 className="text-title-3 mb-2">{t('How to play', 'Cómo se juega')}</h2>
        <p className="text-[16px] text-[var(--label-2)]">
          {t('You get a start country and a destination. Type countries in English to build a route between them, border by border. Use as few countries as you can!',
            'Te damos un país de salida y uno de llegada. Escribe países en inglés para armar una ruta entre ellos, de frontera en frontera. ¡Usa la menor cantidad de países posible!')}
        </p>
        <Legend className="mt-3" />
        <p className="mt-3 text-[14px] text-[var(--label-2)]">
          {t('Big islands connect by sea to their nearest neighbors. To change continents you need a country with land on the other side, like France (French Guiana) or Spain (Ceuta and Melilla).',
            'Las islas grandes se conectan por mar con sus vecinos más cercanos. Para cambiar de continente necesitas un país con territorio al otro lado, como Francia (Guayana Francesa) o España (Ceuta y Melilla).')}
        </p>
      </section>
      <section>
        <h2 className="text-title-3 mb-2">{t('Level', 'Nivel')}</h2>
        <div className="grid gap-2 sm:grid-cols-3">
          {levels.map(([l, ico, en, es]) => {
            const r = LEVEL_RULES[l];
            return (
              <button key={l} type="button" data-testid={`bh-level-${l}`} onClick={() => setLevel(l)} aria-pressed={level === l}
                className={cn('rounded-card p-4 text-left shadow-card transition-all', level === l ? 'bg-[#10204a] text-white ring-4 ring-[#ffd23f]' : 'bg-[var(--card)]')}>
                <span className="text-[26px]" aria-hidden>{ico}</span>
                <span className="block text-[18px] font-black">{t(en, es)}</span>
                <span className="block text-[14px] opacity-80">{t(`${r.min}–${r.max} countries between`, `${r.min}–${r.max} países en medio`)}</span>
              </button>
            );
          })}
        </div>
      </section>
      <button type="button" data-testid="bh-start" disabled={!ready} onClick={onStart}
        className="h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5 disabled:opacity-60">
        {ready ? t('Play', 'Jugar') : t('Loading the map…', 'Cargando el mapa…')}
      </button>
    </div>
  );
}

function Legend({ className }: { className?: string }) {
  const items: [Mark, string, string][] = [
    ['start', 'Start', 'Salida'],
    ['end', 'Destination', 'Llegada'],
    ['green', 'On a best route', 'En una ruta óptima'],
    ['yellow', 'Connected, longer way', 'Conectado, ruta más larga'],
    ['gray', 'Not connected yet', 'Aún sin conectar'],
  ];
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1.5 text-[14px] font-semibold', className)}>
      {items.map(([m, en, es]) => (
        <li key={m} className="inline-flex items-center gap-1.5"><Dot mark={m} />{t(en, es)}</li>
      ))}
    </ul>
  );
}

const Dot = ({ mark }: { mark: Mark }) => <span aria-hidden className="inline-block size-3.5 shrink-0 rounded-full ring-1 ring-black/15" style={{ background: MARK_COLOR[mark] }} />;

const markLabel = (m: Mark) =>
  m === 'green' ? t('Best route', 'Ruta óptima') : m === 'yellow' ? t('Longer way', 'Ruta más larga') : m === 'gray' ? t('Not connected', 'Sin conectar') : m === 'start' ? t('Start', 'Salida') : t('Destination', 'Llegada');

// -------------------------------------------------------------------------------------------- play

function Play({ world, game, setGame, onNew, onMenu }: { world: World; game: Game; setGame: (f: (g: Game | null) => Game | null) => void; onNew: () => void; onMenu: () => void }) {
  const { puzzle: p, guesses } = game;
  const mode: AnswerMode = NAME_MODE;
  const name = (c: string) => world.countries.get(c)?.name ?? c;
  const board = useMemo(() => evaluate(world, p, guesses), [world, p, guesses]);
  const left = p.maxGuesses - guesses.length;
  const over = board.won || left <= 0 || game.gaveUp;
  const [text, setText] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const [fact, setFact] = useState<{ code: string; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const best = useMemo(() => optimalRoute(world, p), [world, p]);

  // award once at the end
  const awarded = useRef(false);
  useEffect(() => {
    if (!over || awarded.current) return;
    awarded.current = true;
    const r = result(p, guesses.length, game.hints, board.won);
    useProgress.getState().award({ kind: 'game', title: 'Border Hop', skill: 'vocabulary', xp: r.xp, score: r.score, level: 'A2', ref: 'game:border-hop' });
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (raw: string) => {
    if (over) return;
    const a = mode.parse(world, raw);
    if (a.kind === 'unknown') { setMsg({ tone: 'warn', text: t(`"${raw.trim()}" is not a country in this game. Check the spelling.`, `"${raw.trim()}" no es un país de este juego. Revisa cómo se escribe.`) }); return; }
    if (a.kind === 'spanish') { setMsg({ tone: 'warn', text: t('That is the Spanish name. Write it in English!', 'Ese es el nombre en español. ¡Escríbelo en inglés!') }); return; }
    const c = a.code;
    if (c === p.start || c === p.end) { setMsg({ tone: 'info', text: t(`${name(c)} is already on the map. Find the countries in between.`, `${name(c)} ya está en el mapa. Busca los países que hay en medio.`) }); setText(''); return; }
    if (guesses.includes(c)) { setMsg({ tone: 'info', text: t(`You already said ${name(c)}.`, `Ya dijiste ${name(c)}.`) }); setText(''); return; }
    setText('');
    setMsg(a.fixed ? { tone: 'info', text: t(`Almost! It is spelled ${name(c)}.`, `¡Casi! Se escribe ${name(c)}.`) } : null);
    const info = world.countries.get(c);
    setFact(info && Math.random() < FACT_CHANCE ? { code: c, text: info.facts[Math.floor(Math.random() * 3)] } : null);
    setGame((g) => (g ? { ...g, guesses: [...g.guesses, c], hinted: g.hinted === c ? null : g.hinted } : g));
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) submit(text); inputRef.current?.focus(); };
  const askHint = () => {
    const h = hint(world, p, guesses);
    if (!h) return;
    const es = world.countries.get(h)?.es ?? '';
    setMsg({ tone: 'info', text: t(`Hint: in Spanish it is «${es}». How do you say it in English?`, `Pista: en español es «${es}». ¿Cómo se dice en inglés?`) });
    setGame((g) => (g ? { ...g, hints: g.hints + 1, hinted: h } : g));
  };
  const sugg = over ? [] : suggest(world, text).filter((c) => !guesses.includes(c));

  // countries joined to the route, and the links between them (drawn as arcs on the planet)
  const links = useMemo(() => {
    const on = [...board.marks].filter(([, m]) => m !== 'gray').map(([c]) => c);
    const out: [string, string][] = [];
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) if (world.adj.get(on[i])?.has(on[j])) out.push([on[i], on[j]]);
    return out;
  }, [board, world]);

  const newest = guesses[guesses.length - 1] ?? null;
  const shownMarks = useMemo(() => {
    if (!over || board.won) return board.marks;
    // lost or gave up: show a best route too
    const m = new Map(board.marks);
    for (const c of best) if (!m.has(c)) m.set(c, 'green');
    return m;
  }, [board, over, best]);

  return (
    <div className="mx-auto max-w-[980px]">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[16px] font-black" data-testid="bh-route">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3 py-1.5 shadow-card"><Dot mark="start" />{name(p.start)}</span>
        <ArrowRight size={18} aria-label={t('to', 'a')} />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3 py-1.5 shadow-card"><Dot mark="end" />{name(p.end)}</span>
        <span className="ml-auto text-[14px] text-[var(--label-2)]" data-testid="bh-left">
          {t(`Guesses left: ${Math.max(0, left)} of ${p.maxGuesses}`, `Intentos: te quedan ${Math.max(0, left)} de ${p.maxGuesses}`)}
        </span>
      </div>

      <GlobeView world={world} marks={shownMarks} newest={newest} links={links} focus={[p.start, p.end]} />
      <Legend className="mt-2 text-[var(--label-2)]" />

      {!over && (
        <form onSubmit={onSubmit} className="relative mt-3" autoComplete="off">
          <label htmlFor="bh-input" className="sr-only">{t('Country in English', 'País en inglés')}</label>
          <div className="flex gap-2">
            <input id="bh-input" ref={inputRef} data-testid="bh-input" value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="go"
              placeholder={t('Type a country in English…', 'Escribe un país en inglés…')}
              className="h-14 min-w-0 flex-1 rounded-2xl bg-[var(--card)] px-4 text-[18px] font-bold shadow-card outline-none ring-[#2f7df0] focus:ring-4" />
            <button type="submit" data-testid="bh-add" className="h-14 rounded-2xl bg-[#2f7df0] px-5 text-[17px] font-black text-white">{t('Go', 'Ir')}</button>
          </div>
          {sugg.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2" role="listbox" aria-label={t('Suggestions', 'Sugerencias')}>
              {sugg.map((c) => (
                <button key={c} type="button" role="option" aria-selected={false} onClick={() => submit(name(c))} className="h-10 rounded-xl bg-black/8 px-3 text-[15px] font-bold">{name(c)}</button>
              ))}
            </div>
          )}
        </form>
      )}

      <div aria-live="polite" className="mt-2 min-h-6">
        {msg && <p data-testid="bh-msg" className={cn('rounded-xl px-3 py-2 text-[15px] font-bold', msg.tone === 'warn' ? 'bg-[#ffe3e3] text-[#7a1b1b]' : msg.tone === 'ok' ? 'bg-[#d8f8e4] text-[#0a5a2c]' : 'bg-[#e4eeff] text-[#14306b]')}>{msg.text}</p>}
      </div>

      {fact && (
        <div data-testid="bh-fact" className="mt-2 flex items-start gap-3 rounded-card bg-[#10204a] p-4 text-white shadow-card">
          <span className="text-[26px]" aria-hidden>🌍</span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-black uppercase tracking-wide text-[#ffd23f]">{t('Fun fact', 'Dato curioso')} · {name(fact.code)}</p>
            <p className="mt-0.5 text-[16px] font-semibold">{fact.text}</p>
          </div>
          <button type="button" onClick={() => speak(fact.text)} aria-label={t('Listen', 'Escuchar')} className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15"><Volume2 size={20} /></button>
        </div>
      )}

      {over && <EndCard world={world} game={game} won={board.won} route={board.route} best={best} onNew={onNew} onMenu={onMenu} />}

      {guesses.length > 0 && (
        <section className="mt-4">
          <h2 className="text-title-3 mb-2">{t('Your countries', 'Tus países')}</h2>
          <ol className="divide-y divide-[var(--separator)] overflow-hidden rounded-card bg-[var(--card)] shadow-card" data-testid="bh-guesses">
            {guesses.map((c, i) => {
              const m = board.marks.get(c) ?? 'gray';
              return (
                <li key={c} className="flex items-center gap-3 px-4 py-2.5" data-mark={m}>
                  <span className="w-5 text-right text-[13px] font-bold text-[var(--label-3)]">{i + 1}</span>
                  <Dot mark={m} />
                  <span className="flex-1 text-[16px] font-bold">{name(c)}</span>
                  <span className="text-[13px] font-semibold text-[var(--label-2)]">{markLabel(m)}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {!over && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" data-testid="bh-hint" onClick={askHint} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[var(--card)] px-4 font-black shadow-card"><Lightbulb size={18} />{t('Hint', 'Pista')}{game.hints ? ` (${game.hints})` : ''}</button>
          <button type="button" data-testid="bh-giveup" onClick={() => setGame((g) => (g ? { ...g, gaveUp: true } : g))} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[var(--card)] px-4 font-black shadow-card"><Flag size={18} />{t('Give up', 'Rendirme')}</button>
        </div>
      )}
    </div>
  );
}

function EndCard({ world, game, won, route, best, onNew, onMenu }: { world: World; game: Game; won: boolean; route: string[] | null; best: string[]; onNew: () => void; onMenu: () => void }) {
  const p = game.puzzle;
  const r = result(p, game.guesses.length, game.hints, won);
  const name = (c: string) => world.countries.get(c)?.name ?? c;
  const perfect = won && game.guesses.length === p.optimal && game.hints === 0;
  return (
    <div className="mt-3 rounded-card bg-[var(--card)] p-6 text-center shadow-card" data-testid="bh-end" data-won={won ? '1' : '0'}>
      <div className="text-[52px]" aria-hidden>{perfect ? '🏆' : won ? '🎉' : '🧭'}</div>
      <h2 className="text-title-2">{won ? (perfect ? t('Perfect route!', '¡Ruta perfecta!') : t('You made it!', '¡Lo lograste!')) : t('Out of guesses', 'Se acabaron los intentos')}</h2>
      {won && route && (
        <p className="mt-2 text-[16px] font-bold">{t('Your route', 'Tu ruta')}: {route.map(name).join(' → ')}</p>
      )}
      <p className="mt-1 text-[16px] text-[var(--label-2)]">
        {t('A best route', 'Una ruta óptima')}: {best.map(name).join(' → ')} ({t(`${p.optimal} countries between`, `${p.optimal} países en medio`)})
      </p>
      <p className="mt-2 text-[18px] font-black text-[#2f7df0]">{r.score} {t('points', 'puntos')} · +{r.xp} XP</p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" data-testid="bh-again" onClick={onNew} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#2f7df0] px-6 font-black text-white"><RotateCcw size={18} />{t('New route', 'Otra ruta')}</button>
        <button type="button" onClick={onMenu} className="h-12 rounded-2xl bg-black/8 px-6 font-black">{t('Menu', 'Menú')}</button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------------------------------------- globe

function GlobeView({ world, marks, newest, links, focus }: { world: World; marks: ReadonlyMap<string, Mark>; newest: string | null; links: [string, string][]; focus: string[] }) {
  const host = useRef<HTMLDivElement>(null);
  const globe = useRef<Globe | null>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading');
  const latest = useRef({ marks, newest, links });
  latest.current = { marks, newest, links };
  const focusKey = focus.join(',');

  useEffect(() => {
    let alive = true;
    import('./globe')
      .then(({ Globe }) => {
        if (!alive || !host.current) return;
        try {
          const g = new Globe(host.current, world, { lite: isMobile(), reduced: reducedMotion() });
          globe.current = g;
          const l = latest.current;
          g.setMarks(l.marks, l.newest, l.links);
          g.focus(focusKey.split(','));
          setMode('3d');
        } catch {
          setMode('2d');
        }
      })
      .catch(() => alive && setMode('2d'));
    return () => { alive = false; globe.current?.dispose(); globe.current = null; };
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (mode === '3d' && globe.current) {
      globe.current.setMarks(marks, newest, links);
      if (newest) globe.current.focus([...focus, newest]);
    }
    if (mode === '2d' && flat.current) import('./globe').then(({ paintMap }) => flat.current && paintMap(flat.current, world, marks, newest));
  }, [mode, marks, newest, links]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative overflow-hidden rounded-card bg-[#050a14] shadow-card" data-testid="bh-globe" data-mode={mode}>
      <div ref={host} className={cn('aspect-square max-h-[62vh] w-full sm:aspect-[16/10]', mode === '2d' && 'hidden')} />
      {mode === '2d' && <canvas ref={flat} width={2048} height={1024} className="block w-full" aria-hidden />}
      {mode === 'loading' && <p className="absolute inset-0 grid place-items-center text-[15px] font-bold text-white/70">{t('Loading the planet…', 'Cargando el planeta…')}</p>}
    </div>
  );
}
