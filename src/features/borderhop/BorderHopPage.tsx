/**
 * Border Hop — juego de clase en vivo sobre un planeta 3D. El profe proyecta, una ruleta elige al estudiante,
 * el estudiante dice el siguiente país y el profe lo escribe. Cada país deja una burbuja que abre una tarjeta con un dato curioso y un
 * reto de inglés (can / should / must, clima, comida, intensifiers). Menú e interfaz en el estilo "rubber hose" de
 * los eventos (Bingo); el planeta sigue moderno.
 * Reglas en ./game.ts, conexiones en ./graph.ts + ./data/links.ts, planeta en ./globe.ts, inglés en ./language.ts.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, ChevronDown, ChevronUp, Dices, Flag, Lightbulb, Music, Shuffle, Volume2, VolumeX, X } from 'lucide-react';
import type { Topology } from 'topojson-specification';
import { GameLangToggle } from '@/components/GameLangToggle';
import { FullscreenButton, enterFullscreen, useGameFullscreen } from '@/components/game/GameStage';
import { FilmFx } from '@/features/events/film';
import { setSfx, sfx, sfxEnabled, unlockAudio } from '@/features/events/audio';
import { musicPlaying, musicPref, setMusicPref, startMusic, stopMusic } from './music';
import { Confetti, FONTS_MENU, useAppReady, useFonts, usePrefersReduced } from '@/features/events/ui';
import { useNames, type NameSource } from '@/features/screen/util';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { Hoppy, WHEEL_COLS } from './art';
import { CHALLENGE_POINTS, CountryCard, ROUTE_POINTS } from './CountryCard';
import { buildWorld, BY_CODE, isSeaLink, type World } from './graph';
import { COUNTRIES, type Continent } from './data/countries';
import { CONTINENTS, LONG_FROM, PRESET_MIN_BETWEEN, PRESET_ROUTES, randomPreset, XLONG_FROM } from './data/routes';
import { bestBetween, evaluate, findCountry, hint, isFree, LEVEL_RULES, makePuzzle, NAME_MODE, newPuzzle, optimalRoute, result, suggest, type FixedLevel, type Level, type Mark, type Puzzle } from './game';
import type { Globe, GlobeLink, PinPos } from './globe';
import { AppIcon, UiIcon } from '@/components/icons';
import { FOCI, FOCUS_ICON, FOCUS_LABEL, makeChallenge, type Challenge, type Focus } from './language';
import { WheelOverlay, WheelSvg } from './Wheel';
import '@/features/events/menu/menu.css';
import './borderhop.css';

const MARK_COLOR: Record<Mark, string> = { start: '#3b82f6', end: '#f43f5e', green: '#22c55e', yellow: '#facc15', gray: '#94a3b8' };

let worldPromise: Promise<World> | null = null;
function loadWorld() {
  worldPromise ??= fetch('/vendor/countries-110m.json')
    .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Topology>; })
    .then(buildWorld)
    .catch((e) => { worldPromise = null; throw e; });
  return worldPromise;
}

const finePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
const isMobile = () => typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

// ---------------------------------------------------------------- saved settings (this device only)
const KEY = 'borderhop:';
function load<T>(k: string, fallback: T): T {
  try { const v = localStorage.getItem(KEY + k); return v === null ? fallback : (JSON.parse(v) as T); } catch { return fallback; }
}
function save(k: string, v: unknown) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* ignore */ } }
function useSaved<T>(k: string, fallback: T) {
  const [v, setV] = useState<T>(() => load(k, fallback));
  const set = useCallback((x: T) => { setV(x); save(k, x); }, [k]);
  return [v, set] as const;
}

const Dot = ({ mark }: { mark: Mark }) => <span aria-hidden className="bx-dot" style={{ background: MARK_COLOR[mark] }} />;

// =============================================================================================== page

export default function BorderHopPage() {
  useGameLang();
  useFonts('menu', FONTS_MENU);
  useAppReady();
  const nav = useNavigate();
  const reduced = usePrefersReduced();
  const [world, setWorld] = useState<World | null>(null);
  const [failed, setFailed] = useState(false);
  const [level, setLevel] = useSaved<Level>('level', 'normal');
  const [foci, setFoci] = useSaved<Focus[]>('foci', [...FOCI]);
  const [src, setSrc] = useSaved<NameSource | null>('source', null);
  const [custom, setCustom] = useSaved<string>('names', '');
  const [noRepeat, setNoRepeat] = useSaved<boolean>('norepeat', true);
  const [freeRoute, setFreeRoute] = useSaved<FreeRoute>('free', { start: null, end: null });
  const freeBetween = useMemo(() => (world ? between(world, freeRoute) : null), [world, freeRoute]);
  const canStart = !!world && (level !== 'free' || freeBetween != null);
  const { names, src: usedSrc, rosterCount, loading } = useNames(src ?? undefined, custom);
  const [playing, setPlaying] = useState(false);
  const [intro, setIntro] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [flick, setFlick] = useState(false);
  const [music, setMusic] = useState(false);
  const [sound, setSound] = useState(() => sfxEnabled());

  useEffect(() => {
    let alive = true;
    loadWorld().then((w) => alive && setWorld(w)).catch(() => alive && setFailed(true));
    return () => { alive = false; stopSpeaking(); stopMusic(); };
  }, []);
  useEffect(() => { const id = setTimeout(() => setIntro(false), reduced ? 250 : 1700); return () => clearTimeout(id); }, [reduced]);
  // saved music preference: starts after the first gesture (browsers need one)
  useEffect(() => {
    if (!musicPref()) return;
    const f = () => { unlockAudio(); startMusic(); setMusic(true); window.removeEventListener('pointerdown', f); };
    window.addEventListener('pointerdown', f);
    return () => window.removeEventListener('pointerdown', f);
  }, []);

  const toggleMusic = () => {
    unlockAudio();
    if (musicPlaying()) { stopMusic(); setMusicPref(false); setMusic(false); } else { startMusic(); setMusicPref(true); setMusic(true); }
  };
  const toggleSound = () => { const v = !sfxEnabled(); setSfx(v); setSound(v); };
  const start = () => {
    if (!canStart) return;
    unlockAudio();
    if (sfxEnabled()) sfx('pop');
    enterFullscreen();
    setPlaying(true);
  };
  const back = () => {
    if (sfxEnabled()) sfx('pop');
    stopMusic();
    if (reduced) { nav('/games'); return; }
    setLeaving(true);
    setTimeout(() => nav('/games'), 600);
  };

  // the menu may have been scrolled down to the start button: the game always starts at the top
  const scrollBox = useRef<HTMLDivElement>(null);
  const isPlaying = Boolean(world && playing);
  useEffect(() => {
    if (!isPlaying) return;
    for (const el of [scrollBox.current, scrollBox.current?.parentElement]) if (el) { el.scrollTop = 0; el.scrollLeft = 0; }
  }, [isPlaying]);

  return (
    <div className={cn('ev bx', intro && 'intro', leaving && 'leaving', flick && 'flick', world && playing && 'playing')} onPointerDown={unlockAudio} data-testid="bh-root">
      <div className="ev-scroll" ref={scrollBox}>
        {failed && <p className="bx-msg warn" style={{ position: 'relative', zIndex: 3, maxWidth: 700, margin: '20vh auto' }}>{t('The map could not load. Check your connection and try again.', 'No se pudo cargar el mapa. Revisa tu conexión e inténtalo otra vez.')}</p>}
        {!failed && !playing && (
          <Menu level={level} setLevel={setLevel} foci={foci} setFoci={setFoci} src={usedSrc} setSrc={setSrc} custom={custom} setCustom={setCustom}
            rosterCount={rosterCount} loading={loading} names={names} noRepeat={noRepeat} setNoRepeat={setNoRepeat} ready={!!world} canStart={canStart} onStart={start} onBack={back}
            world={world} freeRoute={freeRoute} setFreeRoute={setFreeRoute} freeBetween={freeBetween} />
        )}
        {world && playing && (
          <Play world={world} level={level} route={level === 'free' && freeBetween != null ? (freeRoute as { start: string; end: string }) : null} foci={foci} names={names} noRepeat={noRepeat} onMenu={() => setPlaying(false)}
            music={music} toggleMusic={toggleMusic} sound={sound} toggleSound={toggleSound} />
        )}
      </div>
      <FilmFx onFlicker={setFlick} />
      {!playing && (
        <button type="button" className="ev-mute" aria-pressed={music} aria-label={music ? t('Turn the music off', 'Apagar la música') : t('Turn the music on', 'Encender la música')} onClick={toggleMusic}>
          <Music size={24} aria-hidden />{!music && <svg viewBox="0 0 32 32" width="40" height="40" style={{ position: 'absolute' }} aria-hidden><path d="M5,27 L27,5" stroke="#C4412F" strokeWidth="3.5" strokeLinecap="round" /></svg>}
        </button>
      )}
      {!reduced && intro && <Confetti count={40} seconds={1.4} burst colors={['#C4412F', '#E8B93C', '#5B7C99', '#6E9C8F']} />}
    </div>
  );
}

// =============================================================================================== menu

interface MenuProps {
  level: Level; setLevel: (l: Level) => void;
  foci: Focus[]; setFoci: (f: Focus[]) => void;
  src: NameSource; setSrc: (s: NameSource) => void;
  custom: string; setCustom: (s: string) => void;
  rosterCount: number; loading: boolean; names: string[];
  noRepeat: boolean; setNoRepeat: (v: boolean) => void;
  ready: boolean; canStart: boolean; onStart: () => void; onBack: () => void;
  world: World | null; freeRoute: FreeRoute; setFreeRoute: (r: FreeRoute) => void; freeBetween: number | null;
}

function Menu(p: MenuProps) {
  const levels: [FixedLevel, string, string][] = [['easy', 'Easy', 'Fácil'], ['normal', 'Normal', 'Normal'], ['hard', 'Hard', 'Difícil']];
  const toggle = (f: Focus) => p.setFoci(p.foci.includes(f) ? p.foci.filter((x) => x !== f) : FOCI.filter((x) => x === f || p.foci.includes(x)));
  const title = [['BORDER'], ['HOP']];
  let li = 0;
  const demo = p.names.length >= 2 ? p.names.slice(0, 12) : ['Ana', 'Leo', 'Sofi', 'Juan', 'Mia', 'Tom'];
  return (
    <div className="bx-wrap">
      <header className="ev-head">
        <div className="bx-mascot"><Hoppy /></div>
        <div className="ev-titlebox">
          <h1 className="ev-title" aria-label="Border Hop">
            {title.map((line, r) => (
              <span key={r} className="ln" aria-hidden>{line.map((w, wi) => (
                <span key={wi} className="w">{[...w].map((ch) => <span key={li} className={cn('lt', r === 1 && 'blue')} style={{ '--i': li++ } as CSSProperties}>{ch}</span>)}</span>
              ))}</span>
            ))}
          </h1>
          <p className="ev-sub">{t('Countries in English · A live class game', 'Países en inglés · Juego para la clase')}</p>
        </div>
        <div className="bx-mini" aria-hidden><WheelSvg names={demo} className="wh" /></div>
      </header>

      <div className="ev-bar">
        <div className="bx-levels" role="group" aria-label={t('Level', 'Nivel')}>
          <span className="lbl">{t('Route', 'Ruta')}</span>
          {levels.map(([l, en, es]) => (
            <button key={l} type="button" className="bx-lv" aria-pressed={p.level === l} onClick={() => p.setLevel(l)} data-testid={`bh-level-${l}`}>
              {t(en, es)}<small>{t(`${LEVEL_RULES[l].min}–${LEVEL_RULES[l].max} countries between`, `${LEVEL_RULES[l].min}–${LEVEL_RULES[l].max} países en medio`)}</small>
            </button>
          ))}
          <button type="button" className="bx-lv free" aria-pressed={p.level === 'free'} onClick={() => p.setLevel('free')} data-testid="bh-level-free">
            {t('Free', 'Libre')}<small>{t('You pick the route', 'Tú eliges la ruta')}</small>
          </button>
        </div>
        <button type="button" className="ev-btn red bx-go" disabled={!p.canStart} onClick={p.onStart} data-testid="bh-start">
          {!p.ready ? t('Loading the map…', 'Cargando el mapa…') : p.canStart ? <>{t('Play', 'Jugar')}<span className="arrow" aria-hidden>➜</span></> : t('Pick a route', 'Elige una ruta')}
        </button>
      </div>

      {p.level === 'free' && <FreePicker world={p.world} route={p.freeRoute} setRoute={p.setFreeRoute} between={p.freeBetween} />}

      <main className="bx-secs">
        <section className="bx-sec how" aria-labelledby="bx-how">
          <h2 id="bx-how"><span className="ic" aria-hidden><AppIcon name="map" variant="toon" style={{ color: 'var(--blue)' }} /></span>{t('How to play', 'Cómo se juega')}</h2>
          <ol>
            <li>{t('The wheel picks a student.', 'La ruleta elige a un estudiante.')}</li>
            <li>{t('The student says the next country in English. You type it.', 'El estudiante dice el siguiente país en inglés. Tú lo escribes.')}</li>
            <li>{t('A card shows a fun fact and a quick English challenge.', 'Sale una tarjeta con un dato curioso y un reto de inglés.')}</li>
            <li>{t('Connect the two countries with as few as you can!', '¡Conecten los dos países con la menor cantidad posible!')}</li>
          </ol>
          <ul className="bx-legend">
            <li><Dot mark="green" />{t('Best route', 'Ruta óptima')} <b>+{ROUTE_POINTS.green}</b></li>
            <li><Dot mark="yellow" />{t('Connected, longer way', 'Conectado, ruta más larga')} <b>+{ROUTE_POINTS.yellow}</b></li>
            <li><Dot mark="gray" />{t('Not connected yet', 'Aún sin conectar')} <b>+0</b></li>
            <li><span aria-hidden style={{ fontSize: 20 }}><AppIcon name="star" variant="toon" style={{ color: 'var(--yellow)' }} /></span>{t('Challenge right', 'Reto correcto')} <b>+{CHALLENGE_POINTS}</b></li>
          </ul>
          <p className="bx-small">{t('Big islands connect by sea. To change continents you need a country with land on the other side, like France or Spain.', 'Las islas grandes se conectan por mar. Para cambiar de continente se necesita un país con territorio al otro lado, como Francia o España.')}</p>
          <p className="bx-small">{t('The best route always goes by land. You can cross the sea, but it only counts as the best route when there is no way by land.', 'La ruta óptima siempre va por tierra. Se puede cruzar el mar, pero solo cuenta como ruta óptima cuando no hay camino por tierra.')}</p>
        </section>

        <section className="bx-sec focus" aria-labelledby="bx-focus">
          <h2 id="bx-focus"><span className="ic" aria-hidden><AppIcon name="target" variant="toon" style={{ color: 'var(--red)' }} /></span>{t('English focus', 'Tema de inglés')}</h2>
          <p>{t('Challenges come from the topics you turn on.', 'Los retos salen de los temas que actives.')}</p>
          {FOCI.map((f) => (
            <button key={f} type="button" className="bx-tog" aria-pressed={p.foci.includes(f)} onClick={() => toggle(f)} data-testid={`bh-focus-${f}`}>
              <span className="em" aria-hidden><AppIcon name={FOCUS_ICON[f]} variant="toon" style={{ color: 'var(--yellow)' }} /></span>{t(FOCUS_LABEL[f].en, FOCUS_LABEL[f].es)}
              <span className="box" aria-hidden>{p.foci.includes(f) && '✓'}</span>
            </button>
          ))}
          {p.foci.length === 0 && <p className="bx-warn">{t('No topic on: cards will show only the fun fact.', 'Sin temas activos: las tarjetas solo mostrarán el dato curioso.')}</p>}
        </section>

        <section className="bx-sec class" aria-labelledby="bx-class">
          <h2 id="bx-class"><span className="ic" aria-hidden><AppIcon name="wheel" variant="toon" style={{ color: 'var(--red)' }} /></span>{t('Your class', 'Tu clase')}</h2>
          <div className="bx-seg" role="group" aria-label={t('Where the names come from', 'De dónde salen los nombres')}>
            <button type="button" aria-pressed={p.src === 'class'} onClick={() => p.setSrc('class')} disabled={!p.rosterCount}>{t('My students', 'Mis estudiantes')}{p.rosterCount ? ` (${p.rosterCount})` : ''}</button>
            <button type="button" aria-pressed={p.src === 'custom'} onClick={() => p.setSrc('custom')} data-testid="bh-src-custom">{t('Type a list', 'Escribir lista')}</button>
          </div>
          {p.src === 'custom' && (
            <>
              <label htmlFor="bx-names" className="bx-small">{t('One name per line (or separated by commas).', 'Un nombre por línea (o separados por comas).')}</label>
              <textarea id="bx-names" className="bx-names" value={p.custom} onChange={(e) => p.setCustom(e.target.value)} placeholder={'Ana\nLeo\nSofía'} data-testid="bh-names" />
            </>
          )}
          {p.src === 'class' && !p.rosterCount && <p className="bx-small">{p.loading ? t('Loading your students…', 'Cargando tus estudiantes…') : t('Sign in as a teacher to use your class list, or type the names.', 'Entra como profesor para usar tu lista, o escribe los nombres.')}</p>}
          <p className="bx-count" data-testid="bh-count">{p.names.length
            ? t(`${p.names.length} students on the wheel`, `${p.names.length} estudiantes en la ruleta`)
            : t('No names: you can still play without the wheel.', 'Sin nombres: igual se puede jugar sin ruleta.')}</p>
          <label className="bx-check"><input type="checkbox" checked={p.noRepeat} onChange={(e) => p.setNoRepeat(e.target.checked)} />{t("Don't repeat until everybody plays", 'No repetir hasta que todos pasen')}</label>
          <p className="bx-small">{t('Names stay on this device only.', 'Los nombres se guardan solo en este equipo.')}</p>
        </section>
      </main>

      <footer className="ev-foot">
        <button type="button" className="ev-btn ghost" onClick={p.onBack}>{t('Back to games', 'Volver a juegos')}</button>
        <span style={{ display: 'inline-block', marginLeft: 12, verticalAlign: 'middle' }}><GameLangToggle dark={false} /></span>
      </footer>
    </div>
  );
}

// =============================================================================================== free mode

type FreeRoute = { start: string | null; end: string | null };

/** Países en medio por la ruta óptima, o null si la ruta no sirve (falta un país, es el mismo o no se conectan). */
function between(world: World, r: FreeRoute): number | null {
  if (!r.start || !r.end || r.start === r.end || !world.countries.has(r.start) || !world.countries.has(r.end)) return null;
  return bestBetween(world, r.start, r.end);
}

const cname = (c: string | null) => (c ? BY_CODE.get(c)?.name ?? '' : '');
const contOf = (c: string | null): Continent | null => (c ? BY_CODE.get(c)?.continent ?? null : null);
const NAMES_BY_CONT = new Map<Continent, string[]>(CONTINENTS.map((k) => [k.code, COUNTRIES.filter((c) => c.continent === k.code).map((c) => c.name).sort((x, y) => x.localeCompare(y))]));
const contName = (k: Continent) => { const c = CONTINENTS.find((x) => x.code === k)!; return t(c.en, c.es); };
const SIZE_LABEL = { medium: ['Medium', 'Media'], long: ['Long', 'Larga'], xlong: ['Very long', 'Larguísima'] } as const;

function FreePicker({ world, route, setRoute, between: n }: { world: World | null; route: FreeRoute; setRoute: (r: FreeRoute) => void; between: number | null }) {
  // Primero el continente, después el país: cada lado guarda su continente elegido.
  const [conts, setConts] = useState<{ start: Continent | null; end: Continent | null }>(() => ({ start: contOf(route.start), end: contOf(route.end) }));
  const dist = useMemo(() => {
    if (!world) return new Map<string, number>();
    return new Map(PRESET_ROUTES.map((r) => [`${r.start}>${r.end}`, bestBetween(world, r.start, r.end) ?? 0]));
  }, [world]);
  const setBoth = (start: string, end: string) => { setConts({ start: contOf(start), end: contOf(end) }); setRoute({ start, end }); };
  const pick = (start: string, end: string) => { if (sfxEnabled()) sfx('pop'); setBoth(start, end); };
  const random = () => {
    const r = randomPreset(route.start && route.end ? { start: route.start, end: route.end } : null);
    if (sfxEnabled()) sfx('whoosh');
    setBoth(r.start, r.end);
  };
  const pickCont = (side: 'start' | 'end', k: Continent) => {
    if (sfxEnabled()) sfx('pop');
    setConts({ ...conts, [side]: k });
    if (contOf(route[side]) !== k) setRoute({ ...route, [side]: null });
  };
  const swap = () => { setConts({ start: conts.end, end: conts.start }); setRoute({ start: route.end, end: route.start }); };
  let status: { tone: 'ok' | 'warn' | 'info'; text: string } | null = null;
  if (route.start && route.end && route.start === route.end) status = { tone: 'warn', text: t('Pick two different countries.', 'Elige dos países distintos.') };
  else if (route.start && route.end && world && n == null) status = { tone: 'warn', text: t('These two countries do not connect in this game.', 'Estos dos países no se conectan en este juego.') };
  else if (n != null && n < PRESET_MIN_BETWEEN) status = { tone: 'info', text: t(`Short route: only ${n} countries in between. A longer one gives more to talk about.`, `Ruta corta: solo ${n} países en medio. Una más larga da más para conversar.`) };
  else if (n != null) status = { tone: 'ok', text: t(`Best route: ${n} countries in between.`, `Ruta óptima: ${n} países en medio.`) };
  else if (!conts.start || !conts.end) status = { tone: 'info', text: t('Step 1: pick a continent for each side. Step 2: pick the country. Or choose a ready route below.', 'Paso 1: elige un continente en cada lado. Paso 2: elige el país. O escoge una ruta lista abajo.') };
  else status = { tone: 'info', text: t('Step 2: now pick a country on each side.', 'Paso 2: ahora elige un país en cada lado.') };

  // Rutas listas: las del continente de salida elegido, o todas agrupadas por continente de salida.
  const groups = CONTINENTS
    .filter((k) => !conts.start || k.code === conts.start)
    .map((k) => ({ k, list: PRESET_ROUTES.filter((r) => contOf(r.start) === k.code) }))
    .filter((g) => g.list.length > 0);
  const preset = (r: (typeof PRESET_ROUTES)[number]) => {
    const key = `${r.start}>${r.end}`, d = dist.get(key);
    const on = route.start === r.start && route.end === r.end;
    return (
      <button key={key} type="button" className={cn('bx-preset', r.size)} aria-pressed={on} onClick={() => pick(r.start, r.end)} data-testid="bh-preset" data-size={r.size}>
        <span className="rt">{cname(r.start)} <span aria-hidden>➜</span> {cname(r.end)}</span>
        <small>{t(SIZE_LABEL[r.size][0], SIZE_LABEL[r.size][1])}{d != null ? t(` · ${d} in between`, ` · ${d} en medio`) : ''}</small>
      </button>
    );
  };
  const side = (s: 'start' | 'end', id: string, label: string, mark: Mark) => (
    <div className="bx-fside" data-testid={`bh-side-${s}`}>
      <span className="lb"><Dot mark={mark} />{label}</span>
      <div className="bx-conts" role="group" aria-label={t(`${label}: continent`, `${label}: continente`)}>
        {CONTINENTS.map((k) => (
          <button key={k.code} type="button" className="bx-cont" aria-pressed={conts[s] === k.code} onClick={() => pickCont(s, k.code)} data-testid={`bh-cont-${s}-${k.code}`}>
            <span aria-hidden>{k.icon}</span> {t(k.en, k.es)}
          </button>
        ))}
      </div>
      <CountryField id={id} world={world} continent={conts[s]} value={route[s]} onPick={(c) => setRoute({ ...route, [s]: c })} />
    </div>
  );

  return (
    <section className="bx-sec bx-free" aria-labelledby="bx-free" data-testid="bh-free">
      <h2 id="bx-free"><span className="ic" aria-hidden><AppIcon name="compass" variant="toon" style={{ color: 'var(--blue)' }} /></span>{t('Free mode: your route', 'Modo libre: tu ruta')}</h2>
      <p>{t('Pick the continent first, then the country. There is no guess limit: the game ends when you arrive or give up.', 'Primero el continente, luego el país. No hay límite de intentos: la partida termina al llegar o al rendirse.')}</p>
      <div className="bx-fields">
        {side('start', 'bx-from', t('From', 'Salida'), 'start')}
        <button type="button" className="bx-swap" onClick={swap} aria-label={t('Swap the countries', 'Cambiar de lado')} data-testid="bh-swap"><ArrowLeftRight size={26} aria-hidden /></button>
        {side('end', 'bx-to', t('To', 'Llegada'), 'end')}
        <button type="button" className="ev-btn blue bx-rand" onClick={random} data-testid="bh-random"><Dices size={22} aria-hidden style={{ marginRight: 8 }} />{t('Random route', 'Ruta al azar')}</button>
      </div>
      <div aria-live="polite">{status && <p className={cn('bx-msg', status.tone)} data-testid="bh-free-msg">{status.text}</p>}</div>
      <h3 className="bx-free-h">{t('Ready routes', 'Rutas listas')}{conts.start ? ` · ${contName(conts.start)}` : ''}</h3>
      <div role="group" aria-label={t('Ready routes', 'Rutas listas')} data-testid="bh-presets">
        {groups.map(({ k, list }) => (
          <div key={k.code} className="bx-pgroup" data-testid={`bh-pgroup-${k.code}`}>
            {!conts.start && <h4 className="bx-pgroup-h"><span aria-hidden>{k.icon}</span> {t(`From ${k.en}`, `Desde ${k.es}`)}</h4>}
            <div className="bx-presets">{list.map(preset)}</div>
          </div>
        ))}
      </div>
      <p className="bx-small">{t(`Medium: ${PRESET_MIN_BETWEEN}–${LONG_FROM - 1} · Long: ${LONG_FROM}–${XLONG_FROM - 1} · Very long: ${XLONG_FROM}+ countries in between.`, `Media: ${PRESET_MIN_BETWEEN}–${LONG_FROM - 1} · Larga: ${LONG_FROM}–${XLONG_FROM - 1} · Larguísima: ${XLONG_FROM}+ países en medio.`)}</p>
    </section>
  );
}

function CountryField({ id, world, continent, value, onPick }: { id: string; world: World | null; continent: Continent | null; value: string | null; onPick: (c: string | null) => void }) {
  const [text, setText] = useState(() => cname(value));
  const sent = useRef(value);
  // a ready route, the random button, the swap or a continent change changed the country from outside
  useEffect(() => { if (value !== sent.current) { sent.current = value; setText(cname(value)); } }, [value]);
  const emit = (c: string | null) => { sent.current = c; onPick(c); };
  const resolve = (raw: string, loose: boolean) => {
    if (!world || !continent) return undefined;
    const a = findCountry(world, raw);
    const code = a.kind === 'spanish' || (a.kind === 'country' && (loose || !a.fixed)) ? a.code : null;
    return code && contOf(code) === continent ? code : null;
  };
  const onChange = (v: string) => {
    setText(v);
    const c = resolve(v, false);
    if (c !== undefined && c !== value) emit(c);
  };
  const onBlur = () => {
    const c = resolve(text, true);
    if (c) { emit(c); setText(cname(c)); }
  };
  const bad = !!world && !!continent && text.trim().length > 0 && !value;
  const listId = `${id}-list`;
  return (
    <>
      {continent && <datalist id={listId}>{(NAMES_BY_CONT.get(continent) ?? []).map((nm) => <option key={nm} value={nm} />)}</datalist>}
      <input id={id} className={cn('bx-in', bad && 'bad')} list={continent ? listId : undefined} value={continent ? text : ''} disabled={!continent}
        aria-label={t('Country', 'País')} onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onBlur(); } }}
        autoComplete="off" autoCapitalize="words" autoCorrect="off" spellCheck={false}
        placeholder={continent ? t(`Country in ${contName(continent)}…`, `País de ${contName(continent)}…`) : t('Pick a continent first', 'Elige primero el continente')} data-testid={`${id}-input`} />
    </>
  );
}

// =============================================================================================== play

interface CardState { code: string; mark: Mark; student: string | null; fact: string | null; challenge: Challenge | null }
type Msg = { tone: 'ok' | 'warn' | 'info'; text: string } | null;

interface PlayProps {
  world: World; level: Level; route: { start: string; end: string } | null; foci: Focus[]; names: string[]; noRepeat: boolean; onMenu: () => void;
  music: boolean; toggleMusic: () => void; sound: boolean; toggleSound: () => void;
}

function Play({ world, level, route, foci, names, noRepeat, onMenu, music, toggleMusic, sound, toggleSound }: PlayProps) {
  const reduced = usePrefersReduced();
  useGameFullscreen();
  // on phones the points and countries panels fold away so the globe stays visible
  const [more, setMore] = useState(false);
  const [puzzle, setPuzzle] = useState<Puzzle>(() =>
    level === 'free' && route ? makePuzzle(world, route.start, route.end, 'free') : newPuzzle(world, level === 'free' ? 'hard' : level));
  const free = isFree(puzzle);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [hints, setHints] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [bump, setBump] = useState<string | null>(null);
  const [student, setStudent] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [wheel, setWheel] = useState(false);
  const [card, setCard] = useState<CardState | null>(null);
  // the country that just landed waits in a bubble on the planet; its card opens only if the teacher taps it
  const [pin, setPin] = useState<CardState | null>(null);
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [text, setText] = useState('');
  const lastCh = useRef<string | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasWheel = names.length > 0;

  const name = (c: string) => world.countries.get(c)?.name ?? c;
  const board = useMemo(() => evaluate(world, puzzle, guesses), [world, puzzle, guesses]);
  const best = useMemo(() => optimalRoute(world, puzzle), [world, puzzle]);
  const left = puzzle.maxGuesses - guesses.length;
  const over = board.won || left <= 0 || gaveUp;
  const showEnd = over && !card && !pending && !pin;

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); stopSpeaking(); }, []);
  // first turn of each route: spin the wheel
  useEffect(() => { if (hasWheel) setWheel(true); }, [puzzle]); // eslint-disable-line react-hooks/exhaustive-deps
  // with a bubble waiting, phones keep the keyboard closed so the planet stays in view
  useEffect(() => { if (!wheel && !card && !pending && !over && (!pin || finePointer())) inputRef.current?.focus(); }, [wheel, card, pending, over, pin]);

  // award once per route
  const awarded = useRef<Puzzle | null>(null);
  useEffect(() => {
    if (!over || awarded.current === puzzle) return;
    awarded.current = puzzle;
    const r = result(puzzle, guesses.length, hints, board.won);
    useProgress.getState().award({ kind: 'game', title: 'Border Hop', skill: 'vocabulary', xp: r.xp, score: r.score, level: 'A2', ref: 'game:border-hop' });
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps

  const addPoints = (who: string | null, n: number) => {
    if (!who || n <= 0) return;
    setScores((s) => ({ ...s, [who]: (s[who] ?? 0) + n }));
    setBump(who);
    setTimeout(() => setBump((b) => (b === who ? null : b)), 700);
  };

  const pool = useMemo(() => {
    if (!noRepeat) return names;
    const rest = names.filter((n) => !picked.includes(n));
    return rest.length ? rest : names;
  }, [names, picked, noRepeat]);

  const onPick = (n: string) => {
    setStudent(n);
    setPicked((p) => { const rest = names.filter((x) => !p.includes(x)); return rest.length ? [...p, n] : [n]; });
    setWheel(false);
    setMsg(null);
  };

  const submit = (raw: string) => {
    if (over || pending || card) return;
    const a = NAME_MODE.parse(world, raw);
    const bad = (s: string) => { setMsg({ tone: 'warn', text: s }); if (sfxEnabled()) sfx('reject'); };
    if (a.kind === 'unknown') { bad(t(`"${raw.trim()}" is not a country in this game. Check the spelling.`, `"${raw.trim()}" no es un país de este juego. Revisa cómo se escribe.`)); return; }
    if (a.kind === 'spanish') { bad(t('That is the Spanish name. Say it in English!', 'Ese es el nombre en español. ¡Díganlo en inglés!')); return; }
    const c = a.code;
    if (c === puzzle.start || c === puzzle.end) { setText(''); bad(t(`${name(c)} is already on the map. Find the countries in between.`, `${name(c)} ya está en el mapa. Busquen los países que hay en medio.`)); return; }
    if (guesses.includes(c)) { setText(''); bad(t(`${name(c)} is already on the map.`, `${name(c)} ya está en el mapa.`)); return; }
    setText('');
    setPin(null);
    setMsg(a.fixed ? { tone: 'info', text: t(`Almost! It is spelled ${name(c)}.`, `¡Casi! Se escribe ${name(c)}.`) } : null);
    const ng = [...guesses, c];
    const mark = evaluate(world, puzzle, ng).marks.get(c) ?? 'gray';
    setGuesses(ng);
    const who = hasWheel ? student : null;
    addPoints(who, ROUTE_POINTS[mark === 'green' || mark === 'yellow' ? mark : 'gray']);
    const info = world.countries.get(c);
    const fact = info?.facts.length ? info.facts[Math.floor(Math.random() * info.facts.length)]! : null;
    const challenge = makeChallenge(name(c), c, foci, Math.random, lastCh.current);
    if (challenge) lastCh.current = challenge.id;
    setPending(true);
    if (sfxEnabled()) sfx('ball');
    // let the planet turn to the new country, then leave the bubble next to it (the card opens only on a tap)
    timer.current = setTimeout(() => { setPending(false); setPin({ code: c, mark, student: who, fact, challenge }); if (sfxEnabled()) sfx('pop'); }, reduced ? 300 : 1500);
  };

  /** After a country (with or without its card): next student, or the result if the route is over. */
  const nextTurn = () => {
    if (!over && hasWheel) setWheel(true);
    else if (over && board.won && sfxEnabled()) sfx('win');
  };
  const closeCard = () => { setCard(null); nextTurn(); };
  const openPin = () => {
    if (!pin) return;
    setCard(pin);
    setPin(null);
    if (sfxEnabled()) sfx('whoosh');
  };
  const skipPin = () => { setPin(null); nextTurn(); };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) submit(text); };
  const askHint = () => {
    const h = hint(world, puzzle, guesses);
    if (!h) return;
    const es = world.countries.get(h)?.es ?? '';
    setMsg({ tone: 'info', text: t(`Hint: in Spanish it is «${es}». How do you say it in English?`, `Pista: en español es «${es}». ¿Cómo se dice en inglés?`) });
    setHints((n) => n + 1);
    if (sfxEnabled()) sfx('tick');
  };
  const newRoute = () => {
    // modo libre: el profe elige la siguiente ruta en el menú
    if (free) { onMenu(); return; }
    setPuzzle(newPuzzle(world, level === 'free' ? 'hard' : level));
    setGuesses([]); setHints(0); setGaveUp(false); setMsg(null); setCard(null); setPin(null); setStudent(null); lastCh.current = undefined;
  };
  const sugg = over || pending || card ? [] : suggest(world, text).filter((c) => !guesses.includes(c));

  const links = useMemo(() => {
    const on = [...board.marks].filter(([, m]) => m !== 'gray').map(([c]) => c);
    const out: GlobeLink[] = [];
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i]!, b = on[j]!;
      if (world.adj.get(a)?.has(b)) out.push([a, b, isSeaLink(world, a, b)]);
    }
    return out;
  }, [board, world]);
  const newest = guesses[guesses.length - 1] ?? null;
  const shownMarks = useMemo(() => {
    if (!over || board.won) return board.marks;
    const m = new Map(board.marks);
    for (const c of best) if (!m.has(c)) m.set(c, 'green');
    return m;
  }, [board, over, best]);
  const ranking = useMemo(() => names.map((n) => [n, scores[n] ?? 0] as const).sort((a, b) => b[1] - a[1]), [names, scores]);

  return (
    <div className="bx-play" data-testid="bh-play">
      {/* the globe fills the whole screen; everything else floats on top of it */}
      <div className="bx-stage">
        <GlobeView world={world} marks={shownMarks} newest={newest} links={links} focus={[puzzle.start, puzzle.end]}
          pin={pin && !card ? { code: pin.code, node: <PinBubble key={pin.code} name={name(pin.code)} mark={pin.mark} student={pin.student} challenge={!!pin.challenge} over={over} onOpen={openPin} onSkip={skipPin} /> } : null} />
      </div>

      <div className="bx-ui">
      <div className="bx-hud">
        <div className="bx-top">
          <span className="bx-logo">BORDER HOP</span>
          <div className="bx-route" data-testid="bh-route">
            <span className="bx-place"><Dot mark="start" />{name(puzzle.start)}</span>
            <span className="bx-hop" aria-label={t('to', 'a')}>➜</span>
            <span className="bx-place" style={{ animationDelay: '.15s' }}><Dot mark="end" />{name(puzzle.end)}</span>
          </div>
          <div className="bx-icons">
            <button type="button" className="bx-ib" aria-pressed={music} onClick={toggleMusic} aria-label={music ? t('Turn the music off', 'Apagar la música') : t('Turn the music on', 'Encender la música')}><Music size={22} aria-hidden /></button>
            <button type="button" className="bx-ib" aria-pressed={sound} onClick={toggleSound} aria-label={sound ? t('Turn the sounds off', 'Apagar los sonidos') : t('Turn the sounds on', 'Encender los sonidos')}>{sound ? <Volume2 size={22} aria-hidden /> : <VolumeX size={22} aria-hidden />}</button>
            <FullscreenButton bare className="bx-ib bx-fs" size={22} />
            <button type="button" className="bx-ib" onClick={onMenu} data-testid="bh-menu"><X size={22} aria-hidden /><span className="bx-ib-t">{t('Menu', 'Menú')}</span></button>
          </div>
        </div>
        {free ? (
          <div className="bx-left free" data-testid="bh-left">
            <b>{t(`${guesses.length} countries said`, `${guesses.length} países dichos`)}</b>
            <b>{t(`Best route: ${puzzle.optimal} in between`, `Ruta óptima: ${puzzle.optimal} en medio`)}</b>
          </div>
        ) : (
          <div className="bx-left" data-testid="bh-left" role="img" aria-label={t(`Guesses left: ${Math.max(0, left)} of ${puzzle.maxGuesses}`, `Intentos: quedan ${Math.max(0, left)} de ${puzzle.maxGuesses}`)}>
            {Array.from({ length: puzzle.maxGuesses }, (_, i) => <i key={i} className={cn(i < guesses.length && 'used')} />)}
            <b>{Math.max(0, left)}</b>
          </div>
        )}
      </div>
      <div className="bx-legend-bar" aria-hidden>
        <span><Dot mark="start" />{t('Start', 'Salida')}</span><span><Dot mark="end" />{t('Destination', 'Llegada')}</span>
        <span><Dot mark="green" />{t('Best route', 'Ruta óptima')}</span><span><Dot mark="yellow" />{t('Longer way', 'Ruta más larga')}</span><span><Dot mark="gray" />{t('Not connected', 'Sin conectar')}</span>
      </div>

      <aside className={cn('bx-side', more && 'more')} data-testid="bh-side">
        <div className="bx-panel bx-turn">
          {hasWheel && (
            <>
              <h3><span aria-hidden><AppIcon name="wheel" variant="toon" style={{ color: 'var(--red)' }} /></span>{t('Turn', 'Turno')}</h3>
              <div className="bx-who" aria-live="polite">
                {student ? <span key={student + guesses.length} className="nm" data-testid="bh-student">{student}</span> : <span className="q">{t('Spin the wheel to pick a student.', 'Gira la ruleta para elegir a alguien.')}</span>}
              </div>
              {student && !over && <p className="q" style={{ margin: 0, font: "600 18px 'Fredoka', sans-serif" }}>{t('Which country is next?', '¿Qué país sigue?')}</p>}
            </>
          )}
          {!hasWheel && <h3><span aria-hidden><AppIcon name="globe" variant="toon" style={{ color: 'var(--blue)' }} /></span>{t('Which country is next?', '¿Qué país sigue?')}</h3>}
          {!over && (
            <form onSubmit={onSubmit} className="bx-form" autoComplete="off">
              <label htmlFor="bh-input" className="sr-only">{t('Country in English', 'País en inglés')}</label>
              <input id="bh-input" ref={inputRef} className="bx-in" data-testid="bh-input" value={text} onChange={(e) => setText(e.target.value)} disabled={pending || !!card}
                autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="go" placeholder={t('Country…', 'País…')} />
              <button type="submit" className="ev-btn red" data-testid="bh-add" disabled={pending || !!card}>{t('Go', 'Ir')}</button>
            </form>
          )}
          {sugg.length > 0 && (
            <div className="bx-sugg" role="listbox" aria-label={t('Suggestions', 'Sugerencias')}>
              {sugg.map((c) => <button key={c} type="button" role="option" aria-selected={false} onClick={() => submit(name(c))}>{name(c)}</button>)}
            </div>
          )}
          <div aria-live="polite">{msg && <p data-testid="bh-msg" className={cn('bx-msg', msg.tone)}>{msg.text}</p>}</div>
          {hasWheel && !over && <button type="button" className="ev-btn blue bx-spin" onClick={() => { setPin(null); setWheel(true); }} disabled={pending || !!card} data-testid="bh-open-wheel"><Shuffle size={22} aria-hidden style={{ marginRight: 8 }} />{student ? t('Next student', 'Otro estudiante') : t('Spin', 'Girar')}</button>}
        </div>

        {!over && (
          <div className="bx-acts">
            <button type="button" className="ev-btn ghost" onClick={askHint} data-testid="bh-hint"><Lightbulb size={20} aria-hidden style={{ marginRight: 6 }} />{t('Hint', 'Pista')}{hints ? ` (${hints})` : ''}</button>
            <button type="button" className="ev-btn ghost" onClick={() => setGaveUp(true)} data-testid="bh-giveup"><Flag size={20} aria-hidden style={{ marginRight: 6 }} />{t('Give up', 'Rendirse')}</button>
          </div>
        )}

        {(hasWheel || guesses.length > 0) && (
          <button type="button" className="bx-more-btn" aria-expanded={more} onClick={() => setMore((m) => !m)} data-testid="bh-more">
            {more ? <ChevronDown size={20} aria-hidden /> : <ChevronUp size={20} aria-hidden />}
            {hasWheel ? t('Points and countries', 'Puntos y países') : t('Countries said', 'Países dichos')}
          </button>
        )}

        {hasWheel && (
          <div className="bx-panel bx-extra">
            <h3><span aria-hidden><AppIcon name="trophy" variant="toon" style={{ color: 'var(--yellow)' }} /></span>{t('Points', 'Puntos')}</h3>
            <ol className="bx-board" data-testid="bh-board">
              {ranking.slice(0, 8).map(([n, s], i) => (
                <li key={n} className={cn(n === student && 'me', n === bump && 'bump')}>
                  <span className="rk">{s > 0 && i < 3 ? <UiIcon e={['🥇', '🥈', '🥉'][i]} variant="toon" title={String(i + 1)} /> : i + 1}</span><span className="pn">{n}</span><span className="pt">{s}</span>
                </li>
              ))}
            </ol>
            {ranking.length > 8 && <p className="bx-small" style={{ marginTop: 6 }}>{t(`+${ranking.length - 8} more`, `+${ranking.length - 8} más`)}</p>}
          </div>
        )}

        {guesses.length > 0 && (
          <div className="bx-panel bx-extra">
            <h3><span aria-hidden><AppIcon name="suitcase" variant="toon" style={{ color: 'var(--red)' }} /></span>{t('Countries said', 'Países dichos')}</h3>
            <ol className="bx-list" data-testid="bh-guesses">
              {guesses.map((c) => { const m = board.marks.get(c) ?? 'gray'; return <li key={c} data-mark={m}><Dot mark={m} />{name(c)}</li>; })}
            </ol>
          </div>
        )}
      </aside>
      </div>

      {wheel && !card && !over && <WheelOverlay all={names} pool={pool} onPick={onPick} onClose={() => setWheel(false)} />}
      {card && (
        <CountryCard key={card.code} code={card.code} name={name(card.code)} mark={card.mark} student={card.student} fact={card.fact} challenge={card.challenge} won={over}
          onChallenge={(ok) => { if (ok) addPoints(card.student, CHALLENGE_POINTS); }} onNext={closeCard} />
      )}
      {showEnd && <EndOverlay key={guesses.join()} world={world} puzzle={puzzle} guesses={guesses} hints={hints} won={board.won} route={board.route} best={best} ranking={hasWheel ? ranking : []} onNew={newRoute} onMenu={onMenu} />}
    </div>
  );
}

// =============================================================================================== end

function EndOverlay({ world, puzzle, guesses, hints, won, route, best, ranking, onNew, onMenu }: {
  world: World; puzzle: Puzzle; guesses: string[]; hints: number; won: boolean; route: string[] | null; best: string[];
  ranking: readonly (readonly [string, number])[]; onNew: () => void; onMenu: () => void;
}) {
  const [hidden, setHidden] = useState(false);
  const name = (c: string) => world.countries.get(c)?.name ?? c;
  const perfect = won && guesses.length === puzzle.optimal && hints === 0;
  const r = result(puzzle, guesses.length, hints, won);
  const top = ranking.filter(([, s]) => s > 0).slice(0, 3);
  const podium = top.length === 3 ? [top[1]!, top[0]!, top[2]!] : top;
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => { again.current?.focus(); }, [hidden]);

  if (hidden) {
    return <button type="button" className="ev-btn red" style={{ position: 'fixed', zIndex: 30, right: 'calc(var(--frame) + 20px)', bottom: 'calc(var(--frame) + 20px)' }} onClick={() => setHidden(false)} ref={again}>{t('Back to the results', 'Volver a los resultados')}</button>;
  }
  const chain = (list: string[]) => (
    <div className="bx-chain">{list.map((c, i) => <span key={c} style={{ display: 'contents' }}>{i > 0 && <span className="a" aria-hidden>➜</span>}<span className="c" style={{ animationDelay: `${i * 90}ms` }}>{name(c)}</span></span>)}</div>
  );
  return (
    <div className="bx-ov" role="dialog" aria-modal="true" aria-labelledby="bx-end" data-testid="bh-end" data-won={won ? '1' : '0'}>
      <div className="dim" />
      {won && <div className="rays" aria-hidden />}
      <div className="in bx-end">
        <h1 id="bx-end" className={cn(!won && 'lost')}>{won ? (perfect ? t('PERFECT ROUTE!', '¡RUTA PERFECTA!') : t('ROUTE COMPLETE!', '¡RUTA LISTA!')) : isFree(puzzle) ? t('ROUTE REVEALED', 'RUTA REVELADA') : t('OUT OF GUESSES', 'SIN INTENTOS')}</h1>
        {won && route && <><p className="bx-chain-lbl">{t('Your route', 'Su ruta')}</p>{chain(route)}</>}
        <p className="bx-chain-lbl">{t(`A best route (${puzzle.optimal} countries between)`, `Una ruta óptima (${puzzle.optimal} países en medio)`)}</p>
        {chain(best)}
        {podium.length > 0 && (
          <div className="bx-podium" data-testid="bh-podium">
            {podium.map(([n, s]) => {
              const place = top.findIndex(([x]) => x === n);
              return (
                <div key={n} style={{ minHeight: [190, 150, 120][place], animationDelay: `${300 + place * 180}ms` }}>
                  <span className="md" aria-hidden><UiIcon e={['🥇', '🥈', '🥉'][place]} variant="toon" /></span>
                  <span className="w">{n}</span>
                  <span className="n">{s} {t('points', 'puntos')}</span>
                </div>
              );
            })}
          </div>
        )}
        <p className="bx-chain-lbl">{t(`Class score: ${r.score} points`, `Puntaje de la clase: ${r.score} puntos`)}</p>
        <div className="bx-endacts">
          <button ref={again} type="button" className="ev-btn red bx-go" onClick={onNew} data-testid="bh-again">{isFree(puzzle) ? t('Pick another route', 'Elegir otra ruta') : t('New route', 'Otra ruta')}</button>
          <button type="button" className="ev-btn blue" onClick={() => setHidden(true)}>{t('Look at the planet', 'Ver el planeta')}</button>
          <button type="button" className="ev-btn ghost" onClick={onMenu}>{t('Menu', 'Menú')}</button>
        </div>
      </div>
      {won && <Confetti count={120} seconds={4} colors={[...WHEEL_COLS]} />}
    </div>
  );
}

// =============================================================================================== globe

interface Pin { code: string; node: ReactNode }

function GlobeView({ world, marks, newest, links, focus, pin }: { world: World; marks: ReadonlyMap<string, Mark>; newest: string | null; links: readonly GlobeLink[]; focus: string[]; pin: Pin | null }) {
  const host = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const pinEl = useRef<HTMLDivElement | null>(null);
  // last place seen for the current country, so the bubble can be placed again whenever it mounts or changes size
  // (the planet only reports positions while it moves, and a still planet must not leave the bubble hidden)
  const pinLast = useRef<{ code: string; p: PinPos | null } | null>(null);
  const pinNow = useRef<string | null>(null);
  pinNow.current = pin?.code ?? null;
  const pinRO = useRef<ResizeObserver | null>(null);
  const pinRef = useCallback((el: HTMLDivElement | null) => {
    pinEl.current = el;
    pinRO.current?.disconnect();
    pinRO.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const again = () => {
      const last = pinLast.current;
      if (last && last.code === pinNow.current && box.current && pinEl.current) placePin(box.current, pinEl.current, last.p);
    };
    pinRO.current = new ResizeObserver(again);
    pinRO.current.observe(el);
    if (box.current) pinRO.current.observe(box.current);
  }, []);
  useEffect(() => () => pinRO.current?.disconnect(), []);
  const globe = useRef<Globe | null>(null);
  const flat = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReduced();
  const [mode, setMode] = useState<'loading' | '3d' | '2d'>('loading');
  const latest = useRef({ marks, newest, links, focus });
  latest.current = { marks, newest, links, focus };
  const focusKey = focus.join(',');

  useEffect(() => {
    let alive = true;
    import('./globe')
      .then(({ Globe }) => {
        if (!alive || !host.current) return;
        try {
          const g = new Globe(host.current, world, { lite: isMobile(), reduced });
          globe.current = g;
          const l = latest.current;
          g.setMarks(l.marks, l.newest, l.links);
          g.focus(l.focus);
          setMode('3d');
        } catch {
          setMode('2d');
        }
      })
      .catch(() => alive && setMode('2d'));
    return () => { alive = false; globe.current?.dispose(); globe.current = null; };
  }, [world]); // eslint-disable-line react-hooks/exhaustive-deps

  // a new route: look at both ends again
  useEffect(() => { if (mode === '3d') globe.current?.focus(focusKey.split(',')); }, [focusKey, mode]);

  useEffect(() => {
    if (mode === '3d' && globe.current) {
      globe.current.setMarks(marks, newest, links);
      if (newest) globe.current.focus([...focus, newest]);
    }
    if (mode === '2d' && flat.current) import('./globe').then(({ paintMap }) => flat.current && paintMap(flat.current, world, marks, newest));
  }, [mode, marks, newest, links]); // eslint-disable-line react-hooks/exhaustive-deps

  // the bubble follows its country while the planet turns; on the far side it waits at the bottom of the view
  const pinCode = pin?.code ?? null;
  useEffect(() => {
    if (!pinCode) return;
    const place = (p: PinPos | null) => {
      pinLast.current = { code: pinCode, p };
      if (box.current && pinEl.current) placePin(box.current, pinEl.current, p);
    };
    if (mode === '3d' && globe.current) {
      const g = globe.current;
      g.track(pinCode, place);
      return () => g.track(null);
    }
    // flat map (no WebGL): same projection as paintMap, drawn with object-fit: contain
    const flatPos = (): PinPos | null => {
      const a = world.anchor.get(pinCode), el = box.current;
      if (mode !== '2d' || !a || !el) return null;
      const w = el.clientWidth, h = el.clientHeight, dw = Math.min(w, h * 2), dh = dw / 2;
      return { x: (w - dw) / 2 + ((a[0] + 180) / 360) * dw, y: (h - dh) / 2 + ((90 - a[1]) / 180) * dh, front: true };
    };
    const f = () => place(flatPos());
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, [pinCode, mode, world]);

  // compass: back to the route, north up and the normal distance; it sits in the lower right corner of the free planet area
  const compass = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = compass.current, hostEl = box.current;
    if (mode !== '3d' || !el || !hostEl) return;
    const put = () => {
      const { top0, bottom0 } = safeBand(hostEl);
      el.style.top = `${Math.max(top0, bottom0 - el.offsetHeight)}px`;
    };
    put();
    const ro = new ResizeObserver(put);
    ro.observe(hostEl);
    const play = hostEl.closest('.bx-play');
    for (const sel of ['.bx-side', '.bx-legend-bar', '.bx-hud']) { const n = play?.querySelector(sel); if (n) ro.observe(n); }
    return () => ro.disconnect();
  }, [mode]);
  const recenter = () => {
    const codes = [...focus, ...[...marks].filter(([, m]) => m !== 'gray').map(([c]) => c)];
    globe.current?.focus([...new Set(codes)]);
  };

  return (
    <div className="host" data-testid="bh-globe" data-mode={mode} ref={box}>
      <div ref={host} style={{ position: 'absolute', inset: 0, display: mode === '2d' ? 'none' : undefined }} />
      {mode === '2d' && <canvas ref={flat} width={2048} height={1024} className="flat" aria-hidden />}
      {mode === 'loading' && <p className="loading">{t('Loading the planet…', 'Cargando el planeta…')}</p>}
      {mode === '3d' && (
        <button ref={compass} type="button" className="bx-compass" onClick={recenter} data-testid="bh-compass"
          aria-label={t('Center the planet with north up', 'Centrar el planeta con el norte arriba')} title={t('Center the planet with north up', 'Centrar el planeta con el norte arriba')}>
          <svg viewBox="0 0 48 48" aria-hidden>
            <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="2 4.4" opacity=".45" />
            <path d="M24 7 L30 24 L18 24 Z" fill="var(--red)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
            <path d="M24 41 L18 24 L30 24 Z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
            <circle cx="24" cy="24" r="3" fill="var(--ink)" />
          </svg>
          <span className="n" aria-hidden>N</span>
        </button>
      )}
      {pin && <div ref={pinRef} className="bx-pin" data-at="dock">{pin.node}</div>}
    </div>
  );
}

/** Pone la burbuja sobre su país (o debajo si no cabe arriba), sin taparse con el título, la leyenda ni el panel. */
/** Franja libre del planeta, en px del host: debajo del título y encima de la leyenda o del panel que lo tapen. */
function safeBand(host: HTMLElement) {
  const h = host.clientHeight;
  const hb = host.getBoundingClientRect();
  const rect = (sel: string) => host.closest('.bx-play')?.querySelector(sel)?.getBoundingClientRect();
  const hud = rect('.bx-hud'), legend = rect('.bx-legend-bar'), side = rect('.bx-side');
  let top0 = 10, bottom0 = h - 10;
  if (hud && hud.bottom > hb.top) top0 = Math.max(top0, hud.bottom - hb.top + 10);
  for (const r of [legend, side]) {
    // only what really covers the planet's box (on a computer the panel sits beside it)
    if (r && r.height > 0 && r.top < hb.bottom && r.top > hb.top && r.left < hb.right - 20 && r.right > hb.left + 20) bottom0 = Math.min(bottom0, r.top - hb.top - 10);
  }
  return { top0, bottom0 };
}

function placePin(host: HTMLElement, el: HTMLElement, p: PinPos | null) {
  const w = host.clientWidth, h = host.clientHeight;
  const bw = el.offsetWidth, bh = el.offsetHeight;
  if (!w || !h || !bw) {
    // not laid out yet: try again on the next frame instead of leaving the bubble hidden
    if (el.isConnected && !el.dataset.retry) {
      el.dataset.retry = '1';
      requestAnimationFrame(() => { delete el.dataset.retry; if (el.isConnected && host.isConnected && el.offsetWidth) placePin(host, el, p); });
    }
    return;
  }
  let { top0, bottom0 } = safeBand(host);
  if (bottom0 - top0 < bh) { top0 = 10; bottom0 = h - 10; }
  const gap = 16;
  let at: 'above' | 'below' | 'dock';
  let x: number, y: number;
  if (!p || !p.front) {
    at = 'dock';
    x = (w - bw) / 2;
    y = bottom0 - bh;
  } else {
    at = p.y - gap - bh >= top0 ? 'above' : 'below';
    x = Math.min(Math.max(p.x - bw / 2, 8), w - bw - 8);
    y = at === 'above' ? p.y - gap - bh : p.y + gap;
    y = Math.min(Math.max(y, top0), bottom0 - bh);
  }
  // never on top of the compass button
  const cp = host.querySelector<HTMLElement>('.bx-compass');
  if (cp) {
    const cx = cp.offsetLeft, cy = cp.offsetTop, cw = cp.offsetWidth, ch = cp.offsetHeight;
    if (x < cx + cw + 8 && x + bw > cx - 8 && y < cy + ch + 8 && y + bh > cy - 8) {
      if (at === 'dock' || cx - bw - 10 < 8) y = Math.max(top0, cy - bh - 12);
      else x = cx - bw - 10;
    }
  }
  if (p && at !== 'dock') el.style.setProperty('--tx', `${Math.min(Math.max(p.x - x, 22), bw - 22)}px`);
  if (el.dataset.at !== at) el.dataset.at = at;
  el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  el.dataset.ready = '1';
}

/** La burbuja del país que acaba de caer: tocarla abre la tarjeta; "Siguiente turno" sigue sin abrirla. */
function PinBubble({ name, mark, student, challenge, over, onOpen, onSkip }: {
  name: string; mark: Mark; student: string | null; challenge: boolean; over: boolean; onOpen: () => void; onSkip: () => void;
}) {
  return (
    <div className="bx-pin-in" data-testid="bh-bubble" data-mark={mark}>
      <button type="button" className="bx-pin-b" onClick={onOpen} data-testid="bh-bubble-open"
        aria-label={challenge ? t(`${name}: open the fun fact and the challenge`, `${name}: abrir el dato curioso y el reto`) : t(`${name}: open the fun fact`, `${name}: abrir el dato curioso`)}>
        <span className="halo" aria-hidden />
        <span className="ic" aria-hidden style={{ '--mk': MARK_COLOR[mark] } as CSSProperties}><AppIcon name="bulb" variant="toon" style={{ color: 'var(--yellow)' }} /></span>
        <span className="tx">
          <b>{name}</b>
          <small>{challenge ? t('Fun fact + challenge', 'Dato curioso + reto') : t('Fun fact', 'Dato curioso')}{student ? ` · ${student}` : ''}</small>
        </span>
        <span className="go" aria-hidden>➜</span>
      </button>
      <button type="button" className="bx-pin-skip" onClick={onSkip} data-testid="bh-bubble-skip">
        {over ? t('See the result', 'Ver el resultado') : t('Next turn', 'Siguiente turno')}
      </button>
    </div>
  );
}
