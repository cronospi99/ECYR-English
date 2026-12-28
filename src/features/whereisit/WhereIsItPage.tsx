import { lazy, Suspense, useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Check, ChevronRight, RotateCcw } from 'lucide-react';
import { useCountPlay } from '@/features/games/useCountPlay';
import { enterFullscreen } from '@/components/game/GameStage';
import { EndCard, GameShell, ResultNote, SayCard, ToyButton, TopBar, starsFor, toyFx, useTune, useTuneScene } from '@/components/game/toy';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { stopSpeaking } from '@/lib/speech';
import { check, depthFor, findTip, place, produced, type Box } from './relations';
import {
  ROOMS, TIPS, anchorBox, anchorPhrase, anchorsForRelation, buildRound, dropBox, instruction, newRound, nextItem, recordResult, sceneOf, sentence, stepsOf,
  type Layer, type Mode, type RoundState, type SceneDef,
} from './engine';
import { ObjIcon, SceneView, sceneRect, type DrawObject, type HeldDraw } from './Scene';
import { getQualityPref, setQualityPref, type QualityPref } from './gfx/quality';
import { can3D } from './gfx/support';
import { Menu } from './menu/Menu';
import { NoticeCard } from './menu/Notice';
import { Opening } from './menu/Opening';
import { RoomArt } from './menu/RoomArt';
import { Layout, NextButton, noteSize, say } from './StageLayout';
import { PEOPLE_ROOMS } from './people/rooms';
import type { Plan } from './people';

// the people mode and its characters are downloaded only when it is played
const PeoplePlay = lazy(() => import('./people/PeoplePlay').then((m) => ({ default: m.PeoplePlay })));

interface PlacedObj { x: number; y: number; layer: Layer; hint?: DrawObject['hint'] }
interface Feedback { ok: boolean; msg: string; tip?: string }
/** `lift`: how far above the finger the object is drawn (and dropped), so the hand does not cover it */
interface Drag { id: string; pid: number; px: number; py: number; pw: number; ph: number; lift: number }
/** Where an object of an earlier item of the round ended up: it stays there, so the room fills up as you play. */
interface Settled { x: number; y: number; z: number; /** it got there by a correction: same pose as then */ hint?: DrawObject['hint'] }
type SettledMap = Record<string, Settled>;

// best score (out of 10) per level and room, so the menu can show the path through the rooms
const PROGRESS_KEY = 'wii:rounds:v1';
/** "Find the people" keeps its own path */
const PEOPLE_KEY = 'wii:people:v1';
type Progress = Record<string, Record<string, number>>;
const loadProgress = (key = PROGRESS_KEY): Progress => { try { return JSON.parse(localStorage.getItem(key) || '{}') as Progress; } catch { return {}; } };
const saveProgress = (p: Progress, key = PROGRESS_KEY) => { try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* private mode */ } };
const roomName = (id: string) => { const sc = sceneOf(id); return sc ? t(sc.title, sc.title_es) : id; };
const settledBoxes = (scene: SceneDef, settled: SettledMap, skip: string[]): Box[] =>
  Object.entries(settled).flatMap(([id, p]) => { const d = scene.objects.find((o) => o.id === id); return d && !skip.includes(id) ? [{ x: p.x, y: p.y, w: d.w, h: d.h, z: p.z }] : []; });
const settledDraw = (scene: SceneDef, settled: SettledMap, skip: string[]): DrawObject[] =>
  Object.entries(settled).flatMap(([id, p]) => { const d = scene.objects.find((o) => o.id === id); return d && !skip.includes(id) ? [{ def: d, x: p.x, y: p.y, z: p.z, hint: p.hint, settled: true } satisfies DrawObject] : []; });

const otherAnchors = (scene: SceneDef, ids: string[]): Box[] => scene.anchors.filter((a) => !ids.includes(a.id)).map((a) => anchorBox(scene, a.id)!);

function zFor(scene: SceneDef, box: Box, layer: Layer): number {
  return depthFor(box, scene.anchors.map((a) => anchorBox(scene, a.id)!), layer);
}

/** Where Is It? needs 3D graphics: without them, a clear way back instead of the game. */
export default function WhereIsItPage() {
  useGameLang();
  const nav = useNavigate();
  if (can3D()) return <Game />;
  return (
    <GameShell theme="home" title="Where Is It?">
      <TopBar onQuit={() => nav('/games')} quitTestId="wii-menu-quit" />
      <NoticeCard testId="wii-no3d" title={t('This game needs 3D graphics', 'Este juego necesita gráficos 3D')}
        text={t('They are turned off in this browser, so the house cannot open. Try another browser or device, or turn on graphics acceleration in the browser settings.', 'En este navegador están desactivados y la casa no puede abrir. Prueba con otro navegador o dispositivo, o activa la aceleración gráfica en la configuración del navegador.')}
        actions={<ToyButton tone="sun" studs to="/games" testId="wii-no3d-back">{t('Back to Games', 'Volver a Juegos')}</ToyButton>} />
    </GameShell>
  );
}

function Game() {
  useCountPlay('where-is-it', 'Where Is It?');
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>('menu');
  useTune('house');
  useTuneScene(phase === 'play' ? 'think' : phase);
  const [level, setLevel] = useState<string>('A1');
  const [mode, setMode] = useState<Mode>('follow');
  const [round, setRound] = useState<RoundState | null>(null);
  const [progressObjects, setProgress] = useState<Progress>(() => loadProgress());
  const [progressPeople, setProgressPeople] = useState<Progress>(() => loadProgress(PEOPLE_KEY));
  const inPeople = mode === 'people';
  const progress = inPeople ? progressPeople : progressObjects;
  const rooms = inPeople ? PEOPLE_ROOMS : ROOMS;
  const [plan, setPlan] = useState<Plan | null>(null);
  const [broken, setBroken] = useState<'people' | 'scene' | null>(null);
  const game = useRef(0);
  // menu -> game: the chosen room opens up and covers the stage until its scene can be seen
  const [opening, setOpening] = useState<{ id: number; from?: DOMRect; in?: boolean } | null>(null);
  const [seen, setSeen] = useState(false);
  const [load, setLoad] = useState(0);
  const nav = useNavigate(), playing = (useLocation().state as { wii?: string } | null)?.wii === 'play';
  const urlRoom = useMemo(() => { const q = new URLSearchParams(window.location.search).get('scene'); return q && ROOMS.includes(q) ? q : null; }, []);
  // the first room of the path not passed yet at this level (7/10 or more counts as passed)
  const nextRoom = (lv: string, p = progress, list = rooms) => list.find((r) => (p[lv]?.[r] ?? 0) < 7) ?? list[0]!;
  const [room, setRoom] = useState<string>(() => urlRoom ?? nextRoom(level));
  const [settled, setSettled] = useState<SettledMap>({});
  const [quality, setQuality] = useState<QualityPref>(getQualityPref);
  const pickQuality = (q: QualityPref) => { setQuality(q); setQualityPref(q); };

  const startPeople = (r: string) => {
    const id = game.current;
    setPlan(null); setRound(null);
    const forced = Number(new URLSearchParams(window.location.search).get('wiiseed'));
    import('./people')
      .then((m) => m.planRound(r, level as never, forced || 1 + Math.floor(Math.random() * 1e6)))
      .then((p) => { if (game.current !== id) return; setPlan(p); setRound(newRound(p.items.map((q) => ({ id: q.id, scene: r, level, mode: 'people', object: '', relation: q.clues[0]?.rel ?? '', anchors: [] })))); })
      .catch((e) => { console.warn('[wii] personas', e); if (game.current === id) setBroken('people'); });
  };
  const start = (r = room, from?: DOMRect) => {
    game.current++;
    stopSpeaking();
    enterFullscreen(); toyFx('go');
    setSeen(false); setLoad(0); setBroken(null); setRoom(r); setPhase('play');
    setOpening((o) => ({ id: (o?.id ?? 0) + 1, from }));
    // the browser's "back" returns to the menu instead of leaving the game
    if (!playing) nav(`${window.location.pathname}${window.location.search}`, { state: { wii: 'play' } });
    if (inPeople) { startPeople(r); return; }
    setSettled({});
    setRound(newRound(buildRound(level, undefined, r)));
  };
  const finish = (r: RoundState) => {
    const p = { ...progress, [level]: { ...progress[level], [room]: Math.max(progress[level]?.[room] ?? 0, r.correct) } };
    if (inPeople) { setProgressPeople(p); saveProgress(p, PEOPLE_KEY); } else { setProgress(p); saveProgress(p); }
    setPhase('end'); toyFx('win', starsFor(r.correct, r.items.length));
  };
  const next = () => { if (!round || round.done) return; stopSpeaking(); const n = nextItem(round); if (n.done) finish(n); setRound(n); };
  const pickLevel = (l: string) => { setLevel(l); if (!urlRoom) setRoom(nextRoom(l)); };
  const pickMode = (m: Mode) => {
    setMode(m);
    const list = m === 'people' ? PEOPLE_ROOMS : ROOMS, p = m === 'people' ? progressPeople : progressObjects;
    if ((m === 'people') !== inPeople && (!urlRoom || !list.includes(room))) setRoom(nextRoom(level, p, list));
  };
  const toMenu = () => {
    game.current++; stopSpeaking();
    setPlan(null); setOpening(null); setBroken(null); setPhase('menu');
    // the menu suggests the next room of the path, not the one just passed
    if (!urlRoom && phase === 'end') setRoom(nextRoom(level));
  };
  const quit = () => { if (playing) nav(-1); else toMenu(); };
  // the history entry of the round is gone (browser back, or `quit`): so is the round
  const was = useRef(playing);
  useEffect(() => {
    if (was.current && !playing && phase !== 'menu') toMenu();
    // a reload in the middle of a round lands on the menu
    if (playing && phase === 'menu') nav(`${window.location.pathname}${window.location.search}`, { replace: true, state: null });
    was.current = playing;
  }, [playing]); // eslint-disable-line react-hooks/exhaustive-deps
  // "back" pressed before the router has even noticed that the round started
  const leaveNow = useRef(() => {});
  leaveNow.current = () => { if (phase !== 'menu' && (window.history.state as { usr?: { wii?: string } | null } | null)?.usr?.wii !== 'play') toMenu(); };
  useEffect(() => { const f = () => leaveNow.current(); window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f); }, []);
  useEffect(() => () => stopSpeaking(), []);
  // the scene comes and goes: the first time, and again if the device takes the graphics away in the middle of a round
  const onSeen = (v: boolean) => { setSeen(v); if (!v) setOpening((o) => o ?? { id: Date.now(), in: true }); };
  // nothing arrives for a long time: say so instead of loading for ever
  useEffect(() => {
    if (phase !== 'play' || seen || broken) return;
    const id = setTimeout(() => setBroken(inPeople ? 'people' : 'scene'), 75000);
    return () => clearTimeout(id);
  }, [phase, seen, broken, load, inPeople, opening?.id]);
  // the menu stays behind while its room grows to fill the screen
  const entering = phase === 'play' && !!opening?.from && !opening.in && !broken;
  const roomNo = (id: string) => rooms.indexOf(id) + 1;
  const after = rooms[(rooms.indexOf(room) + 1) % rooms.length]!;
  const title = `${t('Round', 'Ronda')} ${roomNo(room)} · ${roomName(room)}`;
  const shared = { title, onQuit: quit, hush: !!opening, onSeen, onResult: (ok: boolean) => { toyFx(ok ? 'right' : 'wrong', (round?.streak ?? 0) + 1); setRound((r) => (r ? recordResult(r, ok) : r)); }, onNext: next };

  return (
    <GameShell theme="home" title="Where Is It?" playing={phase !== 'menu'} bare={phase === 'play' && !entering && !broken}>
      {(phase === 'menu' || entering) && (
        <Menu frozen={entering} level={level} onLevel={pickLevel} mode={mode} onMode={pickMode} rooms={rooms} room={room} onRoom={setRoom} best={(r) => progress[level]?.[r]} nameOf={roomName}
          quality={quality} onQuality={pickQuality} onStart={(from) => start(room, from)} onQuit={() => nav('/games')} />
      )}
      {phase === 'play' && !broken && (
        <div className="absolute inset-0" style={entering ? { opacity: 0 } : undefined}>
          {inPeople
            ? plan && round && <Suspense fallback={null}><PeoplePlay key={plan.seed} plan={plan} round={round} {...shared} onLoad={setLoad} onFail={(w) => setBroken(w)} /></Suspense>
            : round && <Follow round={round} {...shared} settled={settled} onSettle={(m) => setSettled((p) => ({ ...p, ...m }))} onFail={() => setBroken('scene')} />}
        </div>
      )}
      {phase === 'play' && broken && (
        <>
          <TopBar onQuit={quit} quitTestId="wii-quit" />
          <NoticeCard testId={broken === 'people' ? 'wii-people-error' : 'wii-scene-error'} title={t('The door is stuck!', '¡La puerta se atascó!')}
            text={broken === 'people'
              ? t('The people could not get here. Check your connection and try again.', 'Las personas no pudieron llegar. Revisa tu conexión e inténtalo otra vez.')
              : t('The place could not be drawn. Check your connection and try again.', 'No se pudo dibujar el lugar. Revisa tu conexión e inténtalo otra vez.')}
            actions={<><ToyButton tone="sun" studs testId="wii-retry" onClick={() => start(room)}>{t('Try again', 'Intentar otra vez')}</ToyButton><div className="row"><ToyButton size="sm" onClick={quit}>{t('Menu', 'Menú')}</ToyButton></div></>} />
        </>
      )}
      {phase === 'end' && round && (
        <>
          <TopBar onQuit={quit} quitTestId="wii-quit" center={<span data-testid="wii-round" className="ty-sign">{title}</span>} />
          <div className="wm-end">
            <EndCard testId="wii-end" stars={starsFor(round.correct, round.items.length)} title={`${round.correct} / ${round.items.length}`}
              lines={[
                <span key="s" className="wm-end-s"><span><AppIcon name="star" className="text-[#c98a00]" /> {round.score} {t('points', 'puntos')}</span><span><AppIcon name="flame" className="text-[#d8432f]" /> {t('best streak', 'mejor racha')} {round.best}</span></span>,
                ...(round.correct < 7 ? [t('Get 7 or more to pass this place.', 'Con 7 o más pasas este lugar.')] : []),
              ]}
              art={round.correct >= 7 ? <div className="wm-end-art" aria-hidden><RoomArt id={after} /></div> : undefined}
              actions={(
                <>
                  {round.correct >= 7
                    ? <ToyButton tone="sun" studs testId="wii-next-round" onClick={() => start(after)} iconEnd={<ChevronRight size={24} strokeWidth={3} aria-hidden />}>{t(`Next: round ${roomNo(after)} · ${roomName(after)}`, `Siguiente: ronda ${roomNo(after)} · ${roomName(after)}`)}</ToyButton>
                    : <ToyButton tone="sun" studs testId="wii-again" onClick={() => start()}>{t('Play again', 'Jugar otra vez')}</ToyButton>}
                  <div className="row">
                    {round.correct >= 7 && <ToyButton size="sm" testId="wii-again" onClick={() => start()}>{t('Play again', 'Jugar otra vez')}</ToyButton>}
                    <ToyButton size="sm" testId="wii-end-menu" onClick={quit}>{t('Menu', 'Menú')}</ToyButton>
                  </div>
                </>
              )} />
          </div>
        </>
      )}
      {opening && phase === 'play' && !broken && (
        <Opening key={opening.id} room={room} from={opening.from} skip={!opening.from && opening.in} ready={seen} progress={inPeople ? load : undefined} onQuit={quit} onIn={() => setOpening((o) => o && { ...o, in: true })} onGone={() => setOpening(null)}
          label={inPeople ? t("Everyone's on the way…", 'Van llegando las personas…') : t('Getting the place ready…', 'Preparando el lugar…')} />
      )}
    </GameShell>
  );
}

// ------------------------------------------------------------------------------------------------ follow

/** What both modes get from the page. */
export interface PlayProps { round: RoundState; title: string; /** the opening curtain is still in front */ hush: boolean; onSeen: (v: boolean) => void; onResult: (ok: boolean) => void; onNext: () => void; onQuit: () => void }

/** "Follow the instructions": one view for the whole round; only the question changes. */
function Follow({ round, title, settled, onSettle, onResult, onNext, onQuit, onFail, hush, onSeen }: PlayProps & { settled: SettledMap; onSettle: (m: SettledMap) => void; onFail: () => void }) {
  const item = round.items[round.index]!, scene = sceneOf(item.scene)!;
  const steps = stepsOf(item);
  const text = item.text ?? steps.map((s) => instruction(scene, s)).join(' ');
  const [placed, setPlaced] = useState<Record<string, PlacedObj>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [glide, setGlide] = useState<Record<string, Settled>>({});
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [at, setAt] = useState(round.index);
  if (at !== round.index) { setAt(round.index); setPlaced({}); setSelected(null); setDrag(null); setGlide({}); setFeedback(null); }
  const done = !!feedback;
  const sceneRef = useRef<HTMLDivElement>(null);
  const lastTap = useRef<{ id: string; t: number } | null>(null);
  const downAt = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { if (hush) return; say(text); return () => stopSpeaking(); }, [text, hush]);

  const objOf = (id: string) => scene.objects.find((o) => o.id === id);
  const boxOf = (id: string, p = placed[id]): Box | null => {
    const d = objOf(id);
    if (!p || !d) return null;
    const b = { x: p.x, y: p.y, w: d.w, h: d.h, z: 0 };
    return { ...b, z: zFor(scene, b, p.layer) };
  };
  const needed = steps.map((s) => s.object);
  const ready = needed.every((id) => placed[id]);

  /** Where the object would land for a drag: its box in the room, already snapped, and whether that is on the picture. */
  const landing = (g: Drag) => {
    const d = objOf(g.id)!, { r, inside } = sceneRect(sceneRef.current!), py = g.py - g.lift;
    const x = Math.max(0, Math.min(1 - d.w, (g.px - r.left) / r.width - d.w / 2));
    const y = Math.max(0, Math.min(1 - d.h, (py - r.top) / r.height - d.h / 2));
    const { box, hint } = dropBox(scene, steps, g.id, { x, y, w: d.w, h: d.h, z: 0 }, placed[g.id]?.layer ?? 'auto', (id) => boxOf(id));
    // on touch the finger decides, with a little margin to reach the bottom edge: on the shelf means "put it back"
    return { d, inside: inside(g.px, g.py - Math.min(g.lift, 30)), s: box, hint };
  };
  const begin = (id: string) => (e: RPE) => {
    if (done || drag || !sceneRef.current || e.button > 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const r = sceneRef.current.getBoundingClientRect(), d = objOf(id)!;
    downAt.current = { x: e.clientX, y: e.clientY };
    setSelected(id);
    setDrag({ id, pid: e.pointerId, px: e.clientX, py: e.clientY, pw: d.w * r.width, ph: d.h * r.height, lift: e.pointerType === 'touch' ? 26 + (d.h * r.height) / 2 : 0 });
  };
  const mine = (id: string, e: RPE) => drag?.id === id && drag.pid === e.pointerId;
  const move = (id: string) => (e: RPE) => { if (drag && mine(id, e)) setDrag({ ...drag, px: e.clientX, py: e.clientY }); };
  /** the system took the finger away (a call, a gesture): the object goes back to where it was */
  const cancel = (id: string) => (e: RPE) => { if (mine(id, e)) setDrag(null); };
  const end = (id: string) => (e: RPE) => {
    if (!drag || !mine(id, e) || !sceneRef.current) return;
    setDrag(null);
    const moved = downAt.current ? Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) : 99;
    if (moved < 6) {
      // tap on a placed object: select it; a quick second tap flips behind / in front
      if (!placed[id]) return;
      const prev = lastTap.current;
      if (prev && prev.id === id && Date.now() - prev.t < 400) { toggle(id); lastTap.current = null; } else lastTap.current = { id, t: Date.now() };
      return;
    }
    const { inside, s, hint } = landing({ ...drag, px: e.clientX, py: e.clientY });
    toyFx(inside ? 'drop' : 'step');
    if (!inside) { setPlaced((p) => { const n = { ...p }; delete n[id]; return n; }); return; }
    setPlaced((p) => ({ ...p, [id]: { x: s.x, y: s.y, layer: p[id]?.layer ?? 'auto', hint } }));
  };
  const toggle = (id: string, to?: Layer) => setPlaced((p) => (p[id] ? { ...p, [id]: { ...p[id], layer: to ?? (p[id].layer === 'back' ? 'front' : 'back'), hint: undefined } } : p));

  const anchorBoxes = (ids: string[]): Box[] | null => {
    const out: Box[] = [];
    for (const id of ids) { const b = anchorBox(scene, id) ?? boxOf(id); if (!b) return null; out.push(b); }
    return out;
  };

  const verify = () => {
    if (done || !ready) return;
    setDrag(null);
    const answer = (f: Feedback) => { setFeedback(f); onResult(f.ok); };
    // every object of the item stays in the room: where the student put it, or where it should be
    const keep: SettledMap = {};
    for (const s of steps) { const b = boxOf(s.object); if (b) keep[s.object] = { x: b.x, y: b.y, z: b.z, hint: placed[s.object]?.hint }; }
    for (const s of steps) {
      const box = boxOf(s.object), A = anchorBoxes(s.anchors);
      if (!box || !A) continue;
      if (check(s.relation, box, A)) continue;
      const p = produced(box, A, s.relation);
      const REL = (r: string) => r.toUpperCase();
      const msg = p
        ? t(`You put it ${REL(p.relation)} ${anchorPhrase(scene, p.anchor.map((i) => s.anchors[i]), p.relation)}`, `Lo pusiste ${REL(p.relation)} ${anchorPhrase(scene, p.anchor.map((i) => s.anchors[i]), p.relation)}`) + `. ${instruction(scene, s)}`
        : t(`That is too far from ${anchorPhrase(scene, s.anchors, s.relation)}. `, `Está muy lejos de ${anchorPhrase(scene, s.anchors, s.relation)}. `) + instruction(scene, s);
      answer({ ok: false, msg, tip: p ? findTip(TIPS, s.relation, p.relation) : undefined });
      // show the right place
      const d = objOf(s.object)!, want = anchorsForRelation(scene, s.relation, s.anchors), B = anchorBoxes(want);
      if (B) {
        const to: Settled = { ...place(s.relation, d, B, [...otherAnchors(scene, want), ...settledBoxes(scene, settled, needed)]), hint: { rel: s.relation, anchors: want } };
        setGlide({ [s.object]: to });
        keep[s.object] = to;
      }
      onSettle(keep);
      return;
    }
    onSettle(keep);
    answer({ ok: true, msg: steps.map((s) => sentence(scene, s.object, s.relation, s.anchors)).join(' ') });
  };

  const objects: DrawObject[] = [...settledDraw(scene, settled, needed), ...Object.keys(placed).flatMap((id) => {
    const d = objOf(id), b = boxOf(id);
    if (!d || !b) return [];
    const g = glide[id];
    return [{ def: d, x: g?.x ?? b.x, y: g?.y ?? b.y, z: g?.z ?? b.z, glide: !!g, hint: g ? g.hint : placed[id]!.hint, hidden: drag?.id === id, selected: selected === id && !done, onPointerDown: done ? undefined : begin(id), onPointerMove: move(id), onPointerUp: end(id), onPointerCancel: cancel(id) } satisfies DrawObject];
  })];
  const sel = selected ? placed[selected] : null;
  // where the dragged object would land (same maths as the drop), so the 3D view can hold it there
  let held: HeldDraw | null = null;
  if (drag && sceneRef.current) { const { d, inside, s, hint } = landing(drag); held = { hint, def: d, x: s.x, y: s.y, z: zFor(scene, { ...s, z: 0 }, placed[drag.id]?.layer ?? 'auto'), inside }; }
  const ghost = drag && !held?.inside ? objOf(drag.id) : null;

  const tray = (
    <>
      <div className="wp-shelf" data-testid="wii-tray" role="group" aria-label={t('Objects', 'Objetos')}>
        {scene.objects.map((o) => {
          const used = !!settled[o.id] && !needed.includes(o.id), free = !used && !placed[o.id] && !done;
          const lifted = drag?.id === o.id || !!placed[o.id] || used || (done && !!settled[o.id]);
          return (
            <div key={o.id} data-tray={free ? o.id : undefined} data-cell={o.id} className={cn('wp-cell', free && !drag && 'grab', lifted && 'out', used && 'used')}
              {...(free || drag?.id === o.id ? { onPointerDown: begin(o.id), onPointerMove: move(o.id), onPointerUp: end(o.id), onPointerCancel: cancel(o.id) } : {})}>
              <i><ObjIcon def={o} /></i><b className={cn(o.word.length > 9 && 'l', o.word.split(' ').some((w) => w.length > 6) && 'w')}>{o.word}</b>
              {used && <span className="ok" aria-label={t('Done', 'Listo')}><Check size={13} strokeWidth={4.5} /></span>}
            </div>
          );
        })}
      </div>
      {Object.keys(placed).length > 0 && !done && <p className="wp-caption">{t('Drag an object back here to remove it.', 'Arrastra un objeto aquí para quitarlo.')}</p>}
    </>
  );
  const side = feedback ? (
    <>
      <ResultNote className="col" testId="wii-feedback" ok={feedback.ok} message={feedback.msg} tip={feedback.tip} />
      <NextButton key={round.index} last={round.index + 1 >= round.items.length} onNext={onNext} />
    </>
  ) : (
    <div className="wp-tools">
      <ToyButton size="sm" className="wp-reset" label={t('Reset', 'Reiniciar')} testId="wii-reset" disabled={!Object.keys(placed).length} onClick={() => { setPlaced({}); setSelected(null); setDrag(null); }} icon={<RotateCcw size={22} strokeWidth={2.75} aria-hidden />}>{t('Reset', 'Reiniciar')}</ToyButton>
      <div className="wp-pair" role="group" title={t('Behind / in front of the things it overlaps (or double-tap the object)', 'Detrás / delante de lo que toca (o toca dos veces el objeto)')}>
        <button type="button" data-testid="wii-back" aria-pressed={sel?.layer === 'back'} disabled={!sel} onClick={() => selected && toggle(selected, 'back')}><ArrowDown size={20} strokeWidth={3} aria-hidden />{t('Behind', 'Detrás')}</button>
        <button type="button" data-testid="wii-front" aria-pressed={!!sel && sel.layer !== 'back'} disabled={!sel} onClick={() => selected && toggle(selected, 'front')}><ArrowUp size={20} strokeWidth={3} aria-hidden />{t('In front', 'Delante')}</button>
      </div>
      <ToyButton tone="go" testId="wii-check" disabled={!ready} onClick={verify} className="wp-go" icon={<Check size={24} strokeWidth={3.5} aria-hidden />}>{t('Check', 'Comprobar')}</ToyButton>
    </div>
  );

  return (
    <>
      <Layout item={item.id} title={title} round={round} onQuit={onQuit} done={done} tray={tray} side={side}
        note={<SayCard key={item.id} text={text} className={noteSize(text)} textTestId="wii-text" onListen={() => say(text)} listenTestId="wii-listen" />}
        scene={(frame, cam, tip) => <SceneView ref={sceneRef} scene={scene} objects={objects} frame={frame} cam={cam} tip={tip} held={held} on3D={onSeen} onFail={onFail} />} />
      {drag && ghost && (
        <div aria-hidden data-testid="wii-ghost" className="pointer-events-none fixed z-[9999] drop-shadow-[0_8px_8px_rgb(0_0_0/0.35)]" style={{ left: drag.px - drag.pw / 2, top: drag.py - drag.lift - drag.ph / 2, width: drag.pw, height: drag.ph }}><ObjIcon def={ghost} /></div>
      )}
    </>
  );
}
