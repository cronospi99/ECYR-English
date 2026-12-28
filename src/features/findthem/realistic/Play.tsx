/**
 * Find Them! · la partida con personas realistas. Seis escenarios 3D en tiempo real llenos de personajes Microsoft
 * Rocketbox que caminan, corren, se sientan, conversan, toman fotos, bailan… Cada lugar trae varias preguntas ("Find the
 * woman who is taking a photo near the fountain") y luego pasa al siguiente. El motor (three/webgpu + modelos) se
 * descarga solo al empezar. La escena llega a todos los bordes; lo demás flota encima con la piel de la feria.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowBigRight, Compass, Eye, Hand, Map as MapIcon, Maximize2, Minus, Navigation2, Orbit, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { EndCard, LoadingScreen, ResultNote, RoundTrack, SayCard, ScoreTag, ToyButton, TopBar, TuneButton, starsFor, toyFx, useTuneScene } from '@/components/game/toy';
import { AppIcon } from '@/components/icons';
import { useCountPlay } from '@/features/games/useCountPlay';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { gpuAvailable, isMobile, reducedMotion } from '../device';
import { mulberry32 } from '../wear/traits';
import { FairArt } from '../menu/FairArt';
import { Trouble } from '../menu/Trouble';
import type { FindWorld, Tap } from './scene';
import { feedback, makeQuestions, type Question } from './questions';
import { lookFeedback, makeLookQuestions, type LookQuestion } from './looks';
import { MAP_INFO, MAP_ORDER, PER_MAP, type ClueMode, type MapId } from './places';
import './hud.css';

type Clue = Question | LookQuestion;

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

declare global {
  interface Window {
    __ecyrRocketbox?: { scene: FindWorld; mode: ClueMode; questions: () => Clue[]; current: () => Clue | null };
    /** Para pruebas: motores creados/liberados y estado de la caché de modelos (sigue disponible tras salir). */
    __ecyrRocketboxDebug?: { counts: () => { created: number; disposed: number }; cache: () => { entries: number; refs: number; ktx2: boolean } };
  }
}

type Status = 'loading' | 'building' | 'ready' | 'between' | 'done' | 'error' | 'nogpu';
/** Veces que se vuelve a montar la escena sola si el dispositivo pierde la GPU, antes de pedir ayuda. */
const MAX_REBOOTS = 3;

export default function Play({ first, mode, onExit }: { first: MapId; mode: ClueMode; onExit: () => void }) {
  useCountPlay('find-them', 'Find Them!');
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
  const [msg, setMsg] = useState<{ n: number; kind: 'yes' | 'no' | 'closer'; text: string; sub?: string } | null>(null);
  const msgNo = useRef(0);
  /** Cada pregunta del lugar: true si se acertó al primer intento, false si costó más. */
  const [results, setResults] = useState<boolean[]>([]);
  /** Aciertos al primer intento en cada lugar visitado. */
  const [tour, setTour] = useState<number[]>([]);
  /** En celular vertical, los botones de girar se despliegan con la brújula. */
  const [cams, setCams] = useState(false);
  const [stats, setStats] = useState('');
  const [yaw, setYaw] = useState(0);
  const [low, setLow] = useState(false);
  const [orbit, setOrbit] = useState(false);
  const toggleOrbit = () => setOrbit((o) => !o);
  /** Cambia para volver a montar la escena (se perdió la GPU o "Reintentar"). */
  const [boot, setBoot] = useState(0);
  const reboots = useRef(0);
  const noWebGPU = useRef(false);
  /** Dónde iba la partida cuando se perdió la GPU. */
  const spot = useRef<{ qIdx: number; status: Status } | undefined>(undefined);
  const showStats = params().get('stats') === '1';
  const busy = useRef(false);
  const seedBase = useRef(Math.floor(Math.random() * 1e6));
  const q = questions[qIdx] ?? null;
  const mapId = order.current[mapIdx];
  const totalQ = order.current.length * PER_MAP;
  useTuneScene(status === 'between' || status === 'done' ? 'end' : 'think');
  useEffect(() => { if (status === 'between') toyFx('win', starsFor(mapScore, questions.length)); else if (status === 'done') toyFx('win', 3); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lo que se ve ahora mismo. Los toques y los temporizadores leen de aquí y no de una copia vieja: antes, un toque
  // justo al cambiar de pregunta se comparaba con la persona de la pregunta anterior y respondía "No" al acertar.
  const live = useRef({ q, qIdx, count: questions.length, mapIdx, misses, hinted, status });
  live.current = { q, qIdx, count: questions.length, mapIdx, misses, hinted, status };
  // con la pregunta nueva ya en pantalla se vuelve a aceptar toques
  const shownAt = useRef(0);
  useLayoutEffect(() => { busy.current = false; shownAt.current = performance.now(); }, [q, status]);

  const timers = useRef(new Set<number>());
  const later = useCallback((f: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.current.delete(id); f(); }, ms);
    timers.current.add(id);
  }, []);
  const clearTimers = useCallback(() => { timers.current.forEach((id) => window.clearTimeout(id)); timers.current.clear(); }, []);

  /** Arma el mapa `i`. Con `resume` vuelve al punto donde iba (misma semilla: misma gente y mismas preguntas). */
  const buildMap = useCallback((i: number, resume?: { qIdx: number; status: Status }) => {
    const w = worldRef.current;
    if (!w) return;
    clearTimers();
    setStatus('building');
    // deja pintar el aviso antes de armar el escenario (texturas y geometría se hacen en este hilo)
    later(() => {
      if (worldRef.current !== w) return;
      try {
        let qs: Clue[] = [];
        // una multitud que no da para todas las preguntas se reparte otra vez
        for (let k = 0; k < 4 && qs.length < PER_MAP; k++) {
          w.setMap(order.current[i], seedBase.current + i * 7919 + k * 104729, { looks: mode === 'look' });
          const rand = mulberry32(seedBase.current + i * 31 + k);
          qs = mode === 'look' ? makeLookQuestions(w.agents, PER_MAP, rand) : makeQuestions(w.agents, w.map!, PER_MAP, rand);
        }
        if (!qs.length) throw new Error('sin preguntas');
        setQuestions(qs);
        setQIdx(resume?.qIdx ?? 0);
        if (!resume) { setMapScore(0); setResults([]); }
        setMisses(0); setHinted(false); setMsg(null);
        setStatus(resume?.status ?? 'ready');
        spot.current = undefined;
      } catch (e) {
        console.warn('[rocketbox] no se pudo armar el escenario', e);
        setErrorDetail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
        setStatus('error');
      }
    }, 60);
  }, [mode, later, clearTimers]);

  useEffect(() => {
    let alive = true;
    let w: FindWorld | null = null;
    let unwait: (() => void) | null = null;
    const saveSpot = () => {
      const { status: st, qIdx: k, count, mapIdx: m } = live.current;
      if (st === 'between' || st === 'done') { spot.current = { qIdx: k, status: st }; return; }
      if (st !== 'ready') return;
      // si la pregunta ya estaba acertada (se veía el "Yes!"), se sigue con la siguiente
      const next = k + (busy.current ? 1 : 0);
      spot.current = next < count ? { qIdx: next, status: 'ready' } : { qIdx: k, status: m + 1 < order.current.length ? 'between' : 'done' };
    };
    const fail = (e: unknown) => {
      console.warn('[rocketbox] no se pudo iniciar la escena 3D', e);
      setErrorDetail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
      setStatus('error');
    };
    /** Se perdió la GPU: se monta otra vez (al volver a la página, si está en segundo plano) y se sigue donde iba. */
    const onLost = (webgpu: boolean) => {
      if (!alive) return;
      if (webgpu) noWebGPU.current = true;
      saveSpot();
      if (++reboots.current > MAX_REBOOTS) { fail(new Error('GPU perdida')); return; }
      const again = () => { if (alive) setBoot((n) => n + 1); };
      if (!document.hidden) { again(); return; }
      const onShow = () => { if (!document.hidden) { unwait?.(); again(); } };
      document.addEventListener('visibilitychange', onShow);
      unwait = () => { document.removeEventListener('visibilitychange', onShow); unwait = null; };
    };
    setProgress(0);
    setStatus('loading');
    (async () => {
      try {
        const p = params();
        const forceWebGL = p.get('webgl') === '1' || noWebGPU.current;
        if (!(await gpuAvailable(forceWebGL))) {
          if (alive) setStatus('nogpu');
          return;
        }
        const mod = await import('./scene');
        if (!alive) return;
        const made = await mod.FindWorld.create({
          lite: wantLite(),
          reducedMotion: reducedMotion(),
          forceWebGL,
          adaptive: p.get('adaptive') !== '0',
          onProgress: (f) => alive && setProgress(f),
        });
        if (!alive) { made.dispose(); return; }
        w = made;
        worldRef.current = made;
        window.__ecyrRocketboxDebug = { counts: mod.engineCounts, cache: mod.cacheStats };
        // la GPU pudo perderse mientras se descargaban los modelos
        if (made.lost) { onLost(made.backend === 'WebGPU'); return; }
        made.onLost = () => onLost(made.backend === 'WebGPU');
        made.onView = (y, pt) => { setYaw(Math.round(y / 3) * 3); setLow(pt < 38); };
        if (host.current) made.attach(host.current);
        buildMap(live.current.mapIdx, spot.current);
      } catch (e) {
        if (alive) fail(e);
      }
    })();
    return () => {
      alive = false;
      unwait?.();
      clearTimers();
      stopSpeaking();
      worldRef.current = null;
      // la limpieza nunca debe romper la salida (p. ej. si el motor quedó a medio crear)
      try { w?.dispose(); } catch (e) { console.warn('[rocketbox] no se pudo liberar la escena', e); }
      w = null;
      delete window.__ecyrRocketbox;
    };
  }, [buildMap, boot, clearTimers]);

  // para las pruebas automáticas
  const all = useRef(questions);
  all.current = questions;
  useEffect(() => {
    const w = worldRef.current;
    if (w && status === 'ready') window.__ecyrRocketbox = { scene: w, mode, questions: () => all.current, current: () => (live.current.status === 'ready' ? live.current.q : null) };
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
    const { qIdx: i, count, mapIdx: m } = live.current;
    setMsg(null); setMisses(0); setHinted(false);
    if (i + 1 < count) { setQIdx(i + 1); return; }
    worldRef.current?.overview();
    setStatus(m + 1 < order.current.length ? 'between' : 'done');
  }, []);

  const lastMiss = useRef({ idx: -1, at: 0 });
  /** La última persona encontrada: un toque de más sobre ella no es un fallo de la pregunta que acaba de salir. */
  const lastFound = useRef(-1);
  const onTap = useCallback((tap: Tap, _x?: number, _y?: number, at = performance.now(), down = at) => {
    const w = worldRef.current;
    const { q: now, status: st, misses: n, hinted: helped } = live.current;
    const target = now && w?.agents[now.target];
    if (!w || !now || !target || busy.current || st !== 'ready') return;
    // el dedo se apoyó antes de que se viera esta pregunta (un celular trabado atiende los toques tarde): era para la
    // anterior. Compararlo con la nueva respondía "No" a quien acababa de acertar
    if (down < shownAt.current) return;
    const touched = tap.near.includes(target);
    // con el dedo al lado (no encima de nadie), cuenta la persona buscada si es una de las que tapa el dedo
    if (tap.hit === target || (touched && !tap.exact)) {
      busy.current = true;
      lastFound.current = target.idx;
      w.celebrate(target);
      toyFx('right', live.current.qIdx + 1);
      const clean = n === 0 && !helped, m = live.current.mapIdx, k = live.current.qIdx;
      if (clean) { setScore((s) => s + 1); setMapScore((s) => s + 1); setTour((a) => { const b = [...a]; b[m] = (b[m] ?? 0) + 1; return b; }); }
      setResults((a) => { const b = [...a]; b[k] = clean; return b; });
      const text = `Yes! That's ${now.enShort}.`;
      setMsg({ n: ++msgNo.current, kind: 'yes', text, sub: `¡Sí! Es ${now.esShort}.` });
      say(text);
      later(nextQuestion, 2400);
      return;
    }
    // de lejos, en un celular, la yema del dedo tapa a varias personas: si una es la correcta no se responde "No"
    // (pudo tocarla a ella); se acerca la cámara y se toca otra vez, sin contar como fallo
    if (touched && tap.small) {
      w.zoomTo([target, tap.hit]);
      toyFx('step');
      const text = "Let's look closer. Tap the person again.";
      setMsg({ n: ++msgNo.current, kind: 'closer', text, sub: 'Miremos de cerca. Toca otra vez a la persona.' });
      say(text);
      return;
    }
    // la persona de la pregunta anterior, tocada otra vez justo cuando cambia la pregunta
    if (tap.hit.idx === lastFound.current && at - shownAt.current < 1200) return;
    // doble toque sobre la misma persona: un solo fallo (`at` = cuándo se tocó, no cuándo se atiende: un celular
    // trabado puede tardar en atender el segundo)
    if (lastMiss.current.idx === tap.hit.idx && at - lastMiss.current.at < 900) return;
    lastMiss.current = { idx: tap.hit.idx, at };
    w.surprise(tap.hit);
    toyFx('wrong');
    live.current.misses = n + 1; // ya cuenta para el toque siguiente, sin esperar al repintado
    setMisses(n + 1);
    const f = mode === 'look' ? lookFeedback(tap.hit) : feedback(tap.hit, w.map!.places);
    setMsg({ n: ++msgNo.current, kind: 'no', text: `${f.en} Try again.`, sub: `${f.es} Intenta otra vez.` });
    say(`${f.en} Try again.`);
  }, [later, nextQuestion, mode]);

  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    w.onTap = onTap;
    w.dragMode = orbit ? 'orbit' : 'pan';
  }, [onTap, orbit, status]);

  // "No, that's…" no se queda en pantalla: un toque posterior al aire parecía responder lo mismo otra vez
  useEffect(() => {
    if (!msg || msg.kind === 'yes') return;
    const id = window.setTimeout(() => setMsg((m) => (m === msg ? null : m)), 6500);
    return () => window.clearTimeout(id);
  }, [msg]);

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
    setMsg(null); // despeja la vista: ahora importa la persona
    w.focus(a);
    w.highlight(a, 'hint', 3.5);
  };

  const nextMap = () => { const i = mapIdx + 1; setMapIdx(i); buildMap(i); };
  const again = () => { seedBase.current = Math.floor(Math.random() * 1e6); setScore(0); setTour([]); setMapIdx(0); buildMap(0); };
  const retry = () => { reboots.current = 0; setErrorDetail(''); setBoot((n) => n + 1); };
  const nextId = order.current[mapIdx + 1];
  // el lugar se centra en lo que el boleto deja libre (se mide al llegar a cada lugar y al girar el celular)
  const say1 = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (status !== 'ready') return;
    const fit = () => worldRef.current?.setInset(say1.current?.getBoundingClientRect().bottom ?? 0);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [status, mapIdx, boot]);
  // el boleto se ciñe a la frase: con el texto en varias líneas parejas, CSS solo dejaría un hueco a la derecha
  const lang = useGameLang();
  useLayoutEffect(() => {
    const el = say1.current?.querySelector<HTMLElement>('.ty-say-t');
    if (!el) return;
    const snug = () => {
      el.style.width = '';
      if (window.innerWidth < 600) return; // en celular vertical el boleto ya va de lado a lado
      const r = document.createRange(), left = el.getBoundingClientRect().left;
      let right = 0;
      for (const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); w.nextNode();) {
        r.selectNodeContents(w.currentNode);
        for (const b of r.getClientRects()) right = Math.max(right, b.right);
      }
      el.style.width = `${Math.ceil(right - left) + 1}px`;
    };
    snug();
    void document.fonts?.ready.then(snug);
    window.addEventListener('resize', snug);
    return () => window.removeEventListener('resize', snug);
  }, [q, lang, status]);
  const playing = status === 'ready' && !!q;

  const info = MAP_INFO[mapId];
  const words = t(info.en, info.es);

  return (
    <div className="fh" data-testid="rb-stage">
      <div ref={host} className="absolute inset-0" data-testid="rb-canvas" />
      <div className="fh-awn" aria-hidden />
      {status === 'loading' && <LoadingScreen theme="fair" testId="rb-loading" progress={progress} label={t('Getting the people ready…', 'Preparando a las personas…')} />}
      {status === 'building' && (
        <div className="fh-next" data-testid="rb-loading" role="status">
          <FairArt id={mapId} wide /><p className="ty-h">{t(`Next stop: ${info.en.toLowerCase()}`, `Próxima parada: ${info.es.toLowerCase()}`)}</p>
        </div>
      )}
      <TopBar onQuit={onExit} quitTestId="rb-exit" quitLabel={t('Exit', 'Salir')}
        center={playing && <RoundTrack skin="bunting" index={qIdx} total={questions.length} results={results} testId="rb-track" label={t(`Question ${qIdx + 1} of ${questions.length}`, `Pregunta ${qIdx + 1} de ${questions.length}`)} />}
        right={<><ScoreTag score={score} scoreTestId="rb-score" /><TuneButton className="play hang" /></>} />
      {playing && (
        <div ref={say1} className="fh-say" data-testid="rb-prompt" data-target={q.target}>
          <SayCard key={`${mapIdx}-${qIdx}`} skin="ticket" text={q.en} onListen={() => say(q.en)} listenTestId="rb-listen" textTestId="rb-sentence"
            sub={t(`${info.en} · ${qIdx + 1} of ${questions.length}`, `${qIdx + 1} de ${questions.length} · ${q.es}`)} />
        </div>
      )}
      {status === 'ready' && (
        <div className="fh-foot">
          <div className="fh-msg">
            {misses >= 2 && msg?.kind !== 'yes' && <ToyButton tone="hint" size="sm" testId="rb-hint" onClick={hint} icon={<AppIcon name="search" size={22} />}>{t('Show me', 'Muéstrame')}</ToyButton>}
            {msg && (
              <div key={msg.n} data-testid="rb-msg" data-kind={msg.kind}>
                {msg.kind === 'closer'
                  ? <div role="status" className="ty-res fh-closer"><AppIcon name="search" size={34} /><div className="ty-res-m"><p>{msg.text}</p>{t('', msg.sub ?? '') && <p>{msg.sub}</p>}</div></div>
                  : <ResultNote ok={msg.kind === 'yes'} message={msg.text} tip={t('', msg.sub ?? '') || undefined} />}
              </div>
            )}
          </div>
          <div className="fh-cam" data-open={cams || undefined}>
            <button type="button" onClick={toggleOrbit} aria-pressed={orbit} data-testid="rb-drag-mode" className="fh-drag">
              {orbit ? <Orbit size={22} strokeWidth={2.75} aria-hidden /> : <Hand size={22} strokeWidth={2.75} aria-hidden />}
              <span>{orbit ? t('Drag: turn', 'Arrastrar: girar') : t('Drag: move', 'Arrastrar: mover')}</span>
            </button>
            <div className="fh-pad fh-view" data-testid="rb-view">
              <button type="button" onClick={() => worldRef.current?.rotate(-Math.PI / 4)} aria-label={t('Turn left', 'Girar a la izquierda')} data-testid="rb-turn-left"><RotateCcw aria-hidden /></button>
              <button type="button" onClick={() => worldRef.current?.rotate(Math.PI / 4)} aria-label={t('Turn right', 'Girar a la derecha')} data-testid="rb-turn-right"><RotateCw aria-hidden /></button>
              <button type="button" onClick={() => worldRef.current?.toggleLowView()} aria-pressed={low} data-testid="rb-tilt" aria-label={low ? t('View from above', 'Ver desde arriba') : t('View from the ground', 'Ver desde el suelo')}>{low ? <MapIcon aria-hidden /> : <Eye aria-hidden />}</button>
              <button type="button" onClick={() => worldRef.current?.north()} aria-label={t('Face north', 'Mirar al norte')} data-testid="rb-north"><Navigation2 aria-hidden style={{ transform: `rotate(${-yaw}deg)` }} /></button>
            </div>
            <div className="fh-pad">
              <button type="button" onClick={() => worldRef.current?.zoom(0.75)} aria-label={t('Zoom in', 'Acercar')} data-testid="rb-zoom-in"><Plus aria-hidden /></button>
              <button type="button" onClick={() => worldRef.current?.zoom(1.33)} aria-label={t('Zoom out', 'Alejar')} data-testid="rb-zoom-out"><Minus aria-hidden /></button>
              <button type="button" onClick={() => worldRef.current?.overview()} aria-label={t('See everything', 'Ver todo')} data-testid="rb-overview"><Maximize2 aria-hidden /></button>
              <button type="button" onClick={() => setCams((c) => !c)} aria-expanded={cams} aria-label={t('More camera buttons', 'Más botones de cámara')} data-testid="rb-compass" className="fh-more"><Compass aria-hidden /></button>
            </div>
          </div>
        </div>
      )}
      {(status === 'error' || status === 'nogpu') && (
        <Trouble testId={status === 'nogpu' ? 'rb-nogpu' : 'rb-error'} onRetry={retry} retryTestId="rb-retry" onBack={onExit}
          title={status === 'nogpu' ? t('This browser cannot draw 3D scenes right now.', 'Este navegador no puede dibujar escenas 3D en este momento.') : t('The 3D scene could not start on this device.', 'La escena 3D no pudo iniciar en este dispositivo.')}
          text={t('Try again. If it still does not work, turn on hardware acceleration in your browser settings or use another device.', 'Inténtalo otra vez. Si sigue sin funcionar, activa la aceleración por hardware en la configuración del navegador o usa otro dispositivo.')}
          detail={showStats && errorDetail ? <span data-testid="rb-error-detail">{errorDetail}</span> : undefined} />
      )}
      {status === 'between' && nextId && (
        <div className="fh-over">
          <EndCard testId="rb-between" stars={starsFor(mapScore, questions.length)} title={t(`You found ${mapScore} of ${questions.length} on the first try!`, `¡Encontraste ${mapScore} de ${questions.length} al primer intento!`)}
            lines={[words]}
            art={<div className="fh-post"><span>{t('Next place:', 'Siguiente lugar:')}</span><div className="fh-sign"><FairArt id={nextId} fill /><b>{t(MAP_INFO[nextId].en, MAP_INFO[nextId].es)}</b><ArrowBigRight size={34} fill="currentColor" aria-hidden /></div></div>}
            actions={<><ToyButton tone="sun" size="xl" testId="rb-next" onClick={nextMap}>{t('Next place', 'Siguiente lugar')}</ToyButton><ToyButton onClick={onExit} testId="rb-between-exit">{t('Exit', 'Salir')}</ToyButton></>} />
        </div>
      )}
      {status === 'done' && (
        <div className="fh-over">
          <EndCard testId="rb-done" stars={starsFor(score, totalQ)} title={t(`You found ${score} of ${totalQ} on the first try!`, `¡Encontraste ${score} de ${totalQ} al primer intento!`)}
            lines={[t(`${order.current.length} places visited`, `${order.current.length} lugares recorridos`)]}
            art={<ul className="fh-tour">{order.current.map((id, i) => <li key={id} aria-label={`${t(MAP_INFO[id].en, MAP_INFO[id].es)}: ${tour[i] ?? 0} / ${PER_MAP}`}><FairArt id={id} fill /><b>{tour[i] ?? 0} / {PER_MAP}</b></li>)}</ul>}
            actions={<><ToyButton tone="sun" size="xl" onClick={again} testId="rb-again">{t('Play again', 'Jugar otra vez')}</ToyButton><ToyButton onClick={onExit}>{t('Menu', 'Menú')}</ToyButton></>} />
        </div>
      )}
      {showStats && stats && <div className="fh-stats" data-testid="rb-stats">{stats}</div>}
    </div>
  );
}
