/**
 * Find Them! · personas realistas. Cinco escenarios 3D en tiempo real (parque, feria, parque de diversiones,
 * hospital y colegio) llenos de personajes Microsoft Rocketbox que caminan, corren, se sientan, conversan,
 * toman fotos, bailan… Cada mapa trae varias preguntas ("Find the woman who is taking a photo near the
 * fountain") y luego pasa al siguiente. El motor (three/webgpu + modelos) se descarga solo al entrar a jugar.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Glasses, Hand, Lightbulb, Map as MapIcon, Maximize2, Minus, Navigation2, Orbit, Plus, RotateCcw, RotateCw, Volume2, X } from 'lucide-react';
import { GameStage, FullscreenButton, glass } from '@/components/game/GameStage';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { can3D, isMobile, reducedMotion } from '@/features/whereisit/gfx/support';
import type { FindWorld } from './scene';
import type { Agent } from './crowd';
import { feedback, makeQuestions, type Question } from './questions';
import { lookFeedback, makeLookQuestions, type LookQuestion } from './looks';
import { MAP_ORDER, type MapId } from './world/maps';

const PER_MAP = 4;

/** Qué preguntan las pistas: qué hace / dónde está, o cómo es (apariencia física, como en Wear Them!). */
export type ClueMode = 'do' | 'look';
type Clue = Question | LookQuestion;
const MAP_INFO: Record<MapId, { en: string; es: string; emoji: string; color: string; words: string }> = {
  park: { en: 'The park', es: 'El parque', emoji: '⛲', color: '#2f9e5b', words: 'fountain · bench · flowers · ice cream' },
  fair: { en: 'The fair', es: 'La feria', emoji: '🎪', color: '#e0703a', words: 'stand · balloons · tent · picnic table' },
  amusement: { en: 'The amusement park', es: 'El parque de diversiones', emoji: '🎡', color: '#7d4cc0', words: 'Ferris wheel · carousel · line · tickets' },
  hospital: { en: 'The hospital', es: 'El hospital', emoji: '🏥', color: '#2f7df0', words: 'entrance · ambulance · bus stop · garden' },
  school: { en: 'The school', es: 'El colegio', emoji: '🏫', color: '#c8862b', words: 'slide · swings · court · school bus' },
  livingRoom: { en: 'The birthday party', es: 'La fiesta de cumpleaños', emoji: '🎂', color: '#d81b60', words: 'sofa · armchair · cake · TV · window' },
};

/** Palabras del modo apariencia (las de Wear Them! y "What do they look like?"). */
const LOOK_WORDS = 'tall · short · slim · heavy · hair · beard · glasses · cap · top · jeans';

const params = () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');

/** Móvil modesto (o ?lite=1): modelos LOD1 con texturas a 512, sin sombras dinámicas y menos gente. */
function wantLite(): boolean {
  const q = params();
  if (q.get('lite') === '1') return true;
  if (q.get('lite') === '0') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return isMobile() && ((nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4);
}

const say = (s: string) => { try { speak(s, { rate: 0.9 }); } catch { /* sin voz */ } };

/**
 * ¿Hay con qué dibujar? WebGPU con adaptador real, o WebGL2 para el respaldo. Sin esto el renderer cae a WebGL,
 * no obtiene contexto y revienta dentro de three ("Cannot read properties of null (reading 'getSupportedExtensions')").
 */
async function gpuAvailable(forceWebGL: boolean): Promise<boolean> {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (gl) {
      (gl.getExtension('WEBGL_lose_context') as { loseContext(): void } | null)?.loseContext();
      return true;
    }
  } catch { /* sin WebGL2 */ }
  if (forceWebGL) return false;
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } }).gpu;
    if (gpu && (await gpu.requestAdapter())) return true;
  } catch { /* sin WebGPU */ }
  return false;
}

declare global {
  interface Window {
    __ecyrRocketbox?: { scene: FindWorld; mode: ClueMode; questions: () => Clue[]; current: () => Clue | null };
    /** Para pruebas: motores creados/liberados y estado de la caché de modelos (sigue disponible tras salir). */
    __ecyrRocketboxDebug?: { counts: () => { created: number; disposed: number }; cache: () => { entries: number; refs: number; ktx2: boolean } };
  }
}

export default function RealisticPage() {
  useGameLang();
  const [start, setStart] = useState<MapId | null>(null);
  const [mode, setModeState] = useState<ClueMode>(() => (params().get('mode') === 'look' ? 'look' : 'do'));
  const setMode = (m: ClueMode) => {
    setModeState(m);
    // la dirección guarda el modo (?mode=look): se puede compartir o volver a él
    const u = new URL(window.location.href);
    if (m === 'look') u.searchParams.set('mode', 'look'); else u.searchParams.delete('mode');
    window.history.replaceState(window.history.state, '', u.pathname + u.search + u.hash);
  };
  const ok3D = can3D();
  return (
    <Page title="Find Them! · Realistic people" actions={<GameLangToggle dark={false} />}>
      <div className="mx-auto flex max-w-[720px] flex-col gap-4 pb-10" data-testid="rb-menu">
        <section className="rounded-card bg-[#10204a] p-5 text-white shadow-card">
          <h1 className="text-[26px] font-black leading-tight">{t('Find the people', 'Encuentra a las personas')}</h1>
          <p className="mt-1 text-[15px] opacity-85">
            {t('Listen, look carefully at the crowd and tap the right person. Drag to move and pinch to zoom.',
              'Escucha, mira con cuidado a la multitud y toca a la persona correcta. Arrastra para moverte y pellizca para acercar.')}
          </p>
          <p className="mt-1 text-[13px] opacity-75">
            {t('To look from any side, tap "Drag: move" so it says "Drag: turn", then drag in any direction: left and right turn around, up and down tilt the view. You can also twist two fingers, or right-click and drag on a computer.',
              'Para mirar desde cualquier lado, toca "Arrastrar: mover" para que diga "Arrastrar: girar" y arrastra en cualquier dirección: a los lados das la vuelta y hacia arriba o abajo inclinas la vista. También puedes girar dos dedos, o en computador arrastrar con clic derecho.')}
          </p>
          <p className="mt-2 text-[13px] opacity-75">
            {t(`${MAP_ORDER.length} places · ${PER_MAP} questions in each place`, `${MAP_ORDER.length} lugares · ${PER_MAP} preguntas en cada lugar`)}
          </p>
        </section>
        {ok3D ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t('What the clues ask', 'Qué preguntan las pistas')} data-testid="rb-modes">
              {([
                ['do', 'What are they doing?', '¿Qué están haciendo?', '"Find the woman who is taking a photo near the fountain."', 'Acciones y lugares: "Find the woman who is taking a photo near the fountain."'],
                ['look', 'What do they look like?', '¿Cómo son?', '"Find the tall man with a beard who is wearing a cap." Height, build, hair, glasses, hats and clothes, like in Wear Them!', 'Apariencia física: altura, contextura, pelo, barba, gafas, gorros y ropa, como en Wear Them!: "Find the tall man with a beard who is wearing a cap."'],
              ] as const).map(([m, en, es, den, des]) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} data-testid={`rb-mode-${m}`} onClick={() => setMode(m)}
                  className={cn('flex items-start gap-3 rounded-2xl p-3 text-left shadow-card ring-2 transition-colors active:scale-[0.99]',
                    mode === m ? 'bg-[#fff3c4] text-[#10204a] ring-[#c79a00]' : 'bg-[var(--card)] text-[var(--label)] ring-transparent')}>
                  <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', mode === m ? 'bg-[#10204a] text-[#ffd23f]' : 'bg-black/6 text-[#2f7df0]')} aria-hidden>
                    {m === 'do' ? <Hand size={20} /> : <Glasses size={20} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-black leading-tight">{t(en, es)}</span>
                    <span className="mt-0.5 block text-[12px] leading-snug opacity-75">{t(den, des)}</span>
                  </span>
                </button>
              ))}
            </div>
            <button type="button" data-testid="rb-start" onClick={() => setStart(mode === 'look' ? 'livingRoom' : MAP_ORDER[0])}
              className="h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5">
              {t('Play', 'Jugar')}
            </button>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="rb-maps">
              {MAP_ORDER.map((id) => (
                <button key={id} type="button" onClick={() => setStart(id)} data-testid={`rb-map-${id}`}
                  className="flex flex-col items-start rounded-2xl bg-[var(--card)] p-3 text-left shadow-card active:scale-[0.98]">
                  <span className="grid h-10 w-10 place-items-center rounded-xl text-[22px]" style={{ background: `${MAP_INFO[id].color}22` }} aria-hidden>{MAP_INFO[id].emoji}</span>
                  <span className="mt-2 text-[16px] font-black text-[var(--label)]">{t(MAP_INFO[id].en, MAP_INFO[id].es)}</span>
                  <span className="text-[12px] text-[var(--label-secondary,#6b7280)]">{mode === 'look' ? LOOK_WORDS : MAP_INFO[id].words}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="rounded-card bg-[var(--card)] p-4 text-[15px] text-[var(--label)]">
            {t('This device cannot show 3D scenes. Try the classic Find Them! modes.', 'Este dispositivo no puede mostrar escenas 3D. Prueba los modos clásicos de Find Them!.')}
          </p>
        )}
        <p className="text-[12px] text-[var(--label-secondary,#6b7280)]">
          {t('3D people: Microsoft Rocketbox (MIT licence).', 'Personas 3D: Microsoft Rocketbox (licencia MIT).')}
        </p>
      </div>
      {start && <Stage first={start} mode={mode} onExit={() => setStart(null)} />}
    </Page>
  );
}

type Status = 'loading' | 'building' | 'ready' | 'between' | 'done' | 'error' | 'nogpu';

function Stage({ first, mode, onExit }: { first: MapId; mode: ClueMode; onExit: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const worldRef = useRef<FindWorld | null>(null);
  // orden de mapas: desde el elegido y luego los demás en orden
  const order = useRef<MapId[]>([...MAP_ORDER.slice(MAP_ORDER.indexOf(first)), ...MAP_ORDER.slice(0, MAP_ORDER.indexOf(first))]);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [errorDetail, setErrorDetail] = useState('');
  const [mapIdx, setMapIdx] = useState(0);
  const [questions, setQuestions] = useState<Clue[]>([]);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [mapScore, setMapScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hinted, setHinted] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; sub?: string } | null>(null);
  const [stats, setStats] = useState('');
  const [yaw, setYaw] = useState(0);
  const [low, setLow] = useState(false);
  const [orbit, setOrbit] = useState(false);
  const toggleOrbit = () => setOrbit((o) => { const n = !o; if (worldRef.current) worldRef.current.dragMode = n ? 'orbit' : 'pan'; return n; });
  const showStats = params().get('stats') === '1';
  const busy = useRef(false);
  const seedBase = useRef(Math.floor(Math.random() * 1e6));
  const q = questions[qIdx] ?? null;
  const mapId = order.current[mapIdx];
  const totalQ = order.current.length * PER_MAP;

  const buildMap = useCallback((i: number) => {
    const w = worldRef.current;
    if (!w) return;
    setStatus('building');
    // deja pintar el aviso antes de armar el escenario (texturas y geometría se hacen en este hilo)
    window.setTimeout(() => {
      if (worldRef.current !== w) return;
      try {
        w.setMap(order.current[i], seedBase.current + i * 7919, { looks: mode === 'look' });
        const rand = mulberry(seedBase.current + i * 31);
        const qs: Clue[] = mode === 'look' ? makeLookQuestions(w.agents, PER_MAP, rand) : makeQuestions(w.agents, w.map!.places, PER_MAP, rand);
        setQuestions(qs);
        setQIdx(0); setMapScore(0); setMisses(0); setHinted(false); setMsg(null);
        busy.current = false;
        setStatus('ready');
      } catch (e) {
        console.warn('[rocketbox] no se pudo armar el escenario', e);
        setErrorDetail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
        setStatus('error');
      }
    }, 60);
  }, [mode]);

  useEffect(() => {
    let alive = true;
    let w: FindWorld | null = null;
    (async () => {
      try {
        const p = params();
        if (!(await gpuAvailable(p.get('webgl') === '1'))) {
          if (alive) setStatus('nogpu');
          return;
        }
        const mod = await import('./scene');
        if (!alive) return;
        w = await mod.FindWorld.create({
          lite: wantLite(),
          reducedMotion: reducedMotion(),
          forceWebGL: p.get('webgl') === '1',
          adaptive: p.get('adaptive') !== '0',
          onProgress: (f) => alive && setProgress(f),
        });
        if (!alive) { w.dispose(); w = null; return; }
        worldRef.current = w;
        w.onView = (y, p) => { setYaw(Math.round(y / 3) * 3); setLow(p < 38); };
        if (host.current) w.attach(host.current);
        window.__ecyrRocketboxDebug = { counts: mod.engineCounts, cache: mod.cacheStats };
        buildMap(0);
      } catch (e) {
        if (alive) {
          console.warn('[rocketbox] no se pudo iniciar la escena 3D', e);
          setErrorDetail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
      stopSpeaking();
      worldRef.current = null;
      // la limpieza nunca debe romper la salida (p. ej. si el motor quedó a medio crear)
      try { w?.dispose(); } catch (e) { console.warn('[rocketbox] no se pudo liberar la escena', e); }
      w = null;
      delete window.__ecyrRocketbox;
    };
  }, [buildMap]);

  // para las pruebas automáticas
  const qRef = useRef<{ qs: Clue[]; q: Clue | null }>({ qs: [], q: null });
  qRef.current = { qs: questions, q: status === 'ready' ? q : null };
  useEffect(() => {
    const w = worldRef.current;
    if (w && status === 'ready') window.__ecyrRocketbox = { scene: w, mode, questions: () => qRef.current.qs, current: () => qRef.current.q };
  }, [status, mode]);

  useEffect(() => {
    if (!showStats || (status !== 'ready' && status !== 'between')) return;
    const id = window.setInterval(() => {
      const st = worldRef.current?.stats();
      if (st) setStats(`${st.backend}${st.lite ? ' lite' : ''}${st.adaptiveLite ? ' →LOD1' : ''} · ${st.map} · ${st.people} people · ${st.fps} fps · ${st.drawCalls} draws · ${st.triangles} tris · chars ${st.charDrawCalls}/${st.charTriangles} · lod ${st.lods.lod0}/${st.lods.lod1} · pen ${st.penetration.agents.toFixed(2)}/${st.penetration.obstacles.toFixed(2)}`);
    }, 1000);
    return () => window.clearInterval(id);
  }, [showStats, status]);

  useEffect(() => {
    if (status === 'ready' && q) say(q.en);
  }, [status, q]);

  const nextQuestion = useCallback(() => {
    busy.current = false;
    setMsg(null); setMisses(0); setHinted(false);
    if (qIdx + 1 < questions.length) { setQIdx((i) => i + 1); return; }
    worldRef.current?.overview();
    setStatus(mapIdx + 1 < order.current.length ? 'between' : 'done');
  }, [qIdx, questions.length, mapIdx]);

  const onTap = useCallback((a: Agent | null) => {
    const w = worldRef.current;
    if (!w || !q || busy.current || status !== 'ready' || !a) return;
    if (a.idx === q.target) {
      busy.current = true;
      w.celebrate(a);
      if (misses === 0 && !hinted) { setScore((n) => n + 1); setMapScore((n) => n + 1); }
      const text = `Yes! That's ${q.enShort}.`;
      setMsg({ ok: true, text });
      say(text);
      window.setTimeout(nextQuestion, 2400);
    } else {
      w.surprise(a);
      setMisses((n) => n + 1);
      const f = mode === 'look' ? lookFeedback(a) : feedback(a, w.map!.places);
      setMsg({ ok: false, text: `${f.en} Try again.`, sub: f.es });
      say(`${f.en} Try again.`);
    }
  }, [q, misses, hinted, status, nextQuestion, mode]);

  useEffect(() => {
    const w = worldRef.current;
    if (w) w.onTap = onTap;
  }, [onTap, status]);

  // teclado: flechas o WASD mueven, Q/E giran, R/F inclinan, +/- acercan, N mira al norte
  useEffect(() => {
    if (status !== 'ready') return;
    const onKey = (e: KeyboardEvent) => {
      const w = worldRef.current;
      const el = e.target as HTMLElement | null;
      if (!w || e.metaKey || e.ctrlKey || e.altKey || (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))) return;
      const step = 1.6, turn = Math.PI / 12, k = e.key.toLowerCase();
      let used = true;
      if (k === 'arrowleft' || k === 'a') w.pan(-step, 0);
      else if (k === 'arrowright' || k === 'd') w.pan(step, 0);
      else if (k === 'arrowup' || k === 'w') w.pan(0, step);
      else if (k === 'arrowdown' || k === 's') w.pan(0, -step);
      else if (k === 'q') w.rotate(-turn);
      else if (k === 'e') w.rotate(turn);
      else if (k === 'r') w.tilt(Math.PI / 30);
      else if (k === 'f') w.tilt(-Math.PI / 30);
      else if (k === '+' || k === '=') w.zoom(0.8);
      else if (k === '-' || k === '_') w.zoom(1.25);
      else if (k === 'n') w.north();
      else used = false;
      if (used) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status]);

  const hint = () => {
    const w = worldRef.current;
    if (!w || !q) return;
    const a = w.agents[q.target];
    if (!a) return;
    setHinted(true);
    w.focus(a);
    w.highlight(a, 'hint', 3.5);
  };

  const nextMap = () => { const i = mapIdx + 1; setMapIdx(i); buildMap(i); };
  const again = () => { seedBase.current = Math.floor(Math.random() * 1e6); setScore(0); setMapIdx(0); buildMap(0); };
  const nextId = order.current[mapIdx + 1];

  return (
    <GameStage className="bg-[#0b1736]" testId="rb-stage">
      <div ref={host} className="absolute inset-0" data-testid="rb-canvas" />
      {(status === 'loading' || status === 'building') && (
        <div className="absolute inset-0 grid place-items-center bg-[#0b1736]" data-testid="rb-loading">
          <div className="w-[min(320px,80vw)] text-center">
            {status === 'loading' ? (
              <>
                <p className="text-[18px] font-black">{t('Getting the people ready…', 'Preparando a las personas…')}</p>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                  <div className="h-full rounded-full bg-[#ffd23f] transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
                <p className="mt-2 text-[13px] opacity-75">{Math.round(progress * 100)}%</p>
              </>
            ) : (
              <>
                <p className="text-[40px]" aria-hidden>{MAP_INFO[mapId].emoji}</p>
                <p className="text-[20px] font-black">{t(MAP_INFO[mapId].en, MAP_INFO[mapId].es)}</p>
                <p className="mt-1 text-[13px] opacity-75">{t('Building the place…', 'Armando el lugar…')}</p>
              </>
            )}
          </div>
        </div>
      )}
      {(status === 'error' || status === 'nogpu') && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center" data-testid={status === 'nogpu' ? 'rb-nogpu' : 'rb-error'}>
          <div className="max-w-[440px]">
            <p className="text-[40px]" aria-hidden>🖥️</p>
            <p className="text-[18px] font-black">
              {status === 'nogpu'
                ? t('This browser cannot draw 3D scenes right now.', 'Este navegador no puede dibujar escenas 3D en este momento.')
                : t('The 3D scene could not start on this device.', 'La escena 3D no pudo iniciar en este dispositivo.')}
            </p>
            <p className="mt-2 text-[14px] opacity-80">
              {t('Try turning on hardware acceleration in your browser settings, or play the classic Find Them! with drawings.',
                'Prueba activando la aceleración por hardware en la configuración del navegador, o juega el Find Them! clásico con dibujos.')}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={onExit} className="h-12 rounded-2xl bg-white px-6 font-black text-[#10204a]">{t('Back', 'Volver')}</button>
              <Link to="/games/find-them" className="grid h-12 place-items-center rounded-2xl bg-[#ffd23f] px-6 font-black text-[#10204a]">{t('Classic Find Them!', 'Find Them! clásico')}</Link>
            </div>
            {showStats && errorDetail && <p className="mt-3 max-w-[520px] font-mono text-[12px] opacity-80" data-testid="rb-error-detail">{errorDetail}</p>}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        <button type="button" onClick={onExit} aria-label={t('Exit', 'Salir')} data-testid="rb-exit"
          className={cn('pointer-events-auto grid h-10 w-10 shrink-0 place-items-center rounded-full', glass)}><X size={20} /></button>
        {status === 'ready' && q && (
          <div className={cn('pointer-events-auto flex max-w-[min(680px,calc(100%-120px))] items-center gap-2 rounded-2xl px-3 py-2', glass)} data-testid="rb-prompt" data-target={q.target}>
            <button type="button" onClick={() => say(q.en)} aria-label={t('Listen again', 'Escuchar otra vez')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15"><Volume2 size={18} /></button>
            <div className="min-w-0">
              <p className="text-[16px] font-black leading-tight sm:text-[19px]">{q.en}</p>
              <p className="text-[12px] opacity-80">
                {t(`${MAP_INFO[mapId].en} · ${qIdx + 1} of ${questions.length}`, `${q.es} · ${qIdx + 1} de ${questions.length}`)}
              </p>
            </div>
          </div>
        )}
        <div className="pointer-events-auto flex shrink-0 items-center gap-2">
          <span className={cn('rounded-full px-3 py-2 text-[15px] font-black', glass)} data-testid="rb-score">★ {score}</span>
          <FullscreenButton />
        </div>
      </div>
      {status === 'ready' && (
        <div className="pointer-events-none absolute bottom-0 right-0 flex flex-col items-end gap-2 p-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          {misses >= 2 && !hinted && (
            <button type="button" onClick={hint} data-testid="rb-hint" className="pointer-events-auto flex h-11 items-center gap-2 rounded-full bg-[#4fb3ff] px-4 font-black text-[#0b1736] shadow-lg">
              <Lightbulb size={18} /> {t('Show me', 'Muéstrame')}
            </button>
          )}
          <div className={cn('pointer-events-auto flex flex-col overflow-hidden rounded-2xl', glass)}>
            <button type="button" onClick={() => worldRef.current?.zoom(0.75)} aria-label={t('Zoom in', 'Acercar')} className="grid h-11 w-11 place-items-center"><Plus size={20} /></button>
            <button type="button" onClick={() => worldRef.current?.zoom(1.33)} aria-label={t('Zoom out', 'Alejar')} className="grid h-11 w-11 place-items-center border-t border-white/15"><Minus size={20} /></button>
            <button type="button" onClick={() => worldRef.current?.overview()} aria-label={t('See everything', 'Ver todo')} className="grid h-11 w-11 place-items-center border-t border-white/15"><Maximize2 size={18} /></button>
          </div>
          <button type="button" onClick={toggleOrbit} aria-pressed={orbit} data-testid="rb-drag-mode"
            className={cn('pointer-events-auto flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-black shadow-lg', orbit ? 'bg-[#ffd23f] text-[#10204a]' : glass)}>
            {orbit ? <Orbit size={18} /> : <Hand size={18} />}
            {orbit ? t('Drag: turn', 'Arrastrar: girar') : t('Drag: move', 'Arrastrar: mover')}
          </button>
          <div className={cn('pointer-events-auto flex flex-col overflow-hidden rounded-2xl', glass)} data-testid="rb-view">
            <button type="button" onClick={() => worldRef.current?.rotate(-Math.PI / 4)} aria-label={t('Turn left', 'Girar a la izquierda')} data-testid="rb-turn-left" className="grid h-11 w-11 place-items-center"><RotateCcw size={18} /></button>
            <button type="button" onClick={() => worldRef.current?.rotate(Math.PI / 4)} aria-label={t('Turn right', 'Girar a la derecha')} data-testid="rb-turn-right" className="grid h-11 w-11 place-items-center border-t border-white/15"><RotateCw size={18} /></button>
            <button type="button" onClick={() => worldRef.current?.toggleLowView()} aria-pressed={low} data-testid="rb-tilt"
              aria-label={low ? t('View from above', 'Ver desde arriba') : t('View from the ground', 'Ver desde el suelo')}
              className={cn('grid h-11 w-11 place-items-center border-t border-white/15', low && 'bg-white/20')}>{low ? <MapIcon size={18} /> : <Eye size={18} />}</button>
            <button type="button" onClick={() => worldRef.current?.north()} aria-label={t('Face north', 'Mirar al norte')} data-testid="rb-north"
              className="grid h-11 w-11 place-items-center border-t border-white/15">
              <Navigation2 size={18} style={{ transform: `rotate(${-yaw}deg)`, transition: 'transform 120ms linear' }} className={cn(Math.abs(yaw) < 2 && 'opacity-60')} />
            </button>
          </div>
        </div>
      )}
      {msg && (
        <div aria-live="polite" data-testid="rb-msg" className={cn('pointer-events-none absolute inset-x-0 bottom-0 mx-auto mb-6 w-fit max-w-[min(560px,calc(100%-90px))] rounded-2xl px-5 py-3 text-center shadow-lg', msg.ok ? 'bg-[#2fbf71] text-white' : 'bg-white text-[#10204a]')}
          style={{ marginBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
          <p className="text-[17px] font-black leading-snug">{msg.text}</p>
          {msg.sub && t('', msg.sub) && <p className="text-[13px] opacity-75">{t('', msg.sub)}</p>}
        </div>
      )}
      {status === 'between' && nextId && (
        <div className="absolute inset-0 grid place-items-center bg-black/35 p-6" data-testid="rb-between">
          <div className="w-[min(380px,92vw)] rounded-[26px] bg-white p-6 text-center text-[#10204a] shadow-2xl">
            <p className="text-[15px] font-black uppercase tracking-wide opacity-60">{t(MAP_INFO[mapId].en, MAP_INFO[mapId].es)}</p>
            <p className="mt-1 text-[24px] font-black">{t(`You found ${mapScore} of ${questions.length} on the first try!`, `¡Encontraste ${mapScore} de ${questions.length} al primer intento!`)}</p>
            <p className="mt-3 text-[15px]">{t('Next place:', 'Siguiente lugar:')} <b>{MAP_INFO[nextId].emoji} {t(MAP_INFO[nextId].en, MAP_INFO[nextId].es)}</b></p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={nextMap} data-testid="rb-next" className="h-12 rounded-2xl bg-[#ffd23f] font-black shadow-[0_4px_0_#c79a00]">{t('Next place', 'Siguiente lugar')}</button>
              <button type="button" onClick={onExit} className="h-12 rounded-2xl bg-black/8 font-black">{t('Exit', 'Salir')}</button>
            </div>
          </div>
        </div>
      )}
      {status === 'done' && (
        <div className="absolute inset-0 grid place-items-center bg-black/40 p-6" data-testid="rb-done">
          <div className="w-[min(380px,92vw)] rounded-[26px] bg-white p-6 text-center text-[#10204a] shadow-2xl">
            <p className="text-[24px] font-black">{t(`You found ${score} of ${totalQ} on the first try!`, `¡Encontraste ${score} de ${totalQ} al primer intento!`)}</p>
            <p className="mt-1 text-[14px] opacity-70">{t(`${order.current.length} places visited`, `${order.current.length} lugares recorridos`)}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={again} className="h-12 rounded-2xl bg-[#ffd23f] font-black shadow-[0_4px_0_#c79a00]">{t('Play again', 'Jugar otra vez')}</button>
              <button type="button" onClick={onExit} className="h-12 rounded-2xl bg-black/8 font-black">{t('Back', 'Volver')}</button>
            </div>
          </div>
        </div>
      )}
      {showStats && stats && (
        <div className="pointer-events-none absolute bottom-2 left-2 max-w-[70%] rounded-lg bg-black/60 px-2 py-1 font-mono text-[11px]" data-testid="rb-stats">{stats}</div>
      )}
    </GameStage>
  );
}

/** Azar reproducible (para que la misma partida dé las mismas preguntas en las pruebas). */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
