import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as RPE, type ReactNode, type RefObject } from 'react';
import { useCountPlay } from '@/features/games/useCountPlay';
import { Volume2, ArrowDown, ArrowUp, RotateCcw, Check, ChevronRight, X, Smartphone } from 'lucide-react';
import { GameStage, FullscreenButton, enterFullscreen, glass } from '@/components/game/GameStage';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { check, depthFor, findTip, place, produced, snapDrop, type Box, type Placed } from './relations';
import {
  LEVELS, ROOMS, TIPS, anchorBox, anchorPhrase, anchorsForRelation, buildRound, instruction, newRound, nextItem, optionsFor, recordResult, sceneOf, sentence, stepsOf,
  type ItemDef, type Layer, type Mode, type ObjectDef, type RoundState, type SceneDef,
} from './engine';
import { ASPECT, ObjIcon, SceneView, sceneRect, useWidth, type DrawObject, type HeldDraw } from './Scene';
import { AppIcon } from '@/components/icons';
import { COVER_CSS, CoverHero } from '@/components/game/CoverHero';
import { getQualityPref, setQualityPref, type QualityPref } from './gfx/quality';
import { can3D } from './gfx/support';

interface PlacedObj { x: number; y: number; layer: Layer }
interface Feedback { ok: boolean; msg: string; tip?: string }
interface Drag { id: string; px: number; py: number; pw: number; ph: number }
/** Where an object of an earlier item of the round ended up: it stays there, so the room fills up as you play. */
export interface Settled { x: number; y: number; z: number }
type SettledMap = Record<string, Settled>;

// best score (out of 10) per level and room, so the menu can show the path through the rooms
const PROGRESS_KEY = 'wii:rounds:v1';
type Progress = Record<string, Record<string, number>>;
const loadProgress = (): Progress => { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') as Progress; } catch { return {}; } };
const saveProgress = (p: Progress) => { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* private mode */ } };
const ROOM_ICON: Record<string, string> = { 'living-room': '🛋️', bathroom: '🛁', bedroom: '🛏️', park: '🌳', yard: '🏡', classroom: '🏫', office: '💼', kitchen: '🍳', street: '🏙️' };
const roomName = (id: string) => { const sc = sceneOf(id); return sc ? t(sc.title, sc.title_es) : id; };
const roomNo = (id: string) => ROOMS.indexOf(id) + 1;
const settledBoxes = (scene: SceneDef, settled: SettledMap, skip: string[]): Box[] =>
  Object.entries(settled).flatMap(([id, p]) => { const d = scene.objects.find((o) => o.id === id); return d && !skip.includes(id) ? [{ x: p.x, y: p.y, w: d.w, h: d.h, z: p.z }] : []; });
const settledDraw = (scene: SceneDef, settled: SettledMap, skip: string[]): DrawObject[] =>
  Object.entries(settled).flatMap(([id, p]) => { const d = scene.objects.find((o) => o.id === id); return d && !skip.includes(id) ? [{ def: d, x: p.x, y: p.y, z: p.z, settled: true } satisfies DrawObject] : []; });

const say = (text: string) => { try { speak(text, { rate: 0.92 }); } catch { /* no voice available */ } };
const CSS = `@keyframes wii-pulse{0%,100%{transform:scale(1);filter:drop-shadow(0 0 0 #ffd23f)}50%{transform:scale(1.18);filter:drop-shadow(0 0 10px #ffb800)}}.wii-pulse{animation:wii-pulse .9s ease-in-out infinite}`;
/* immersive layout: the room is the hero; instruction, tray and buttons float around it inside the stage.
   Upright screens stack them (text / room / dock); wide screens put a side column next to the room. */
const STAGE_CSS = `
.wii-stage{background:radial-gradient(120% 90% at 50% 0%,#2a4f9e 0%,#14275a 46%,#0a1533 100%)}
.wii-stage::before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(60% 50% at 50% 55%,rgb(255 210 63/.10),transparent 70%)}
.wii-col{position:relative;display:flex;flex-direction:column;height:100%;min-height:0}
.wii-hud{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) 8px max(10px,env(safe-area-inset-left))}
.wii-play{flex:1;min-height:0;display:grid;gap:10px;padding:0 max(10px,env(safe-area-inset-right)) calc(10px + env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));
  grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;grid-template-areas:"text" "slot" "dock"}
.wii-text{grid-area:text;min-width:0}.wii-slot{grid-area:slot;min-height:0;min-width:0;display:grid;place-items:center;position:relative}
.wii-dock{grid-area:dock;min-height:0;min-width:0;overflow-y:auto;overscroll-behavior:contain}
.wii-turn{display:none}
@media (orientation:portrait) and (max-width:760px){.wii-turn{display:inline-flex}}
@media (min-aspect-ratio:5/4){
  .wii-play{grid-template-columns:minmax(0,1fr) clamp(220px,26vw,340px);grid-template-rows:auto minmax(0,1fr);grid-template-areas:"slot text" "slot dock"}
  .wii-dock{align-self:stretch}
  .wii-actions{order:-1}
}
@media (min-aspect-ratio:5/4) and (max-height:520px){.wii-hud{padding-top:calc(4px + env(safe-area-inset-top));padding-bottom:4px}.wii-play{gap:8px}.wii-text p{font-size:15px}}
`;

/** Size of an element, kept up to date (the slot the room has to fit in). */
function useBox(ref: RefObject<HTMLElement | null>) {
  const [b, setB] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // only a real change re-renders, so a resize can never feed itself
    const read = () => setB((p) => (p.w === el.clientWidth && p.h === el.clientHeight ? p : { w: el.clientWidth, h: el.clientHeight }));
    const ro = new ResizeObserver(read);
    ro.observe(el); read();
    return () => ro.disconnect();
  }, [ref]);
  return b;
}

/** The room as big as it fits (keeping its proportions), with the text and the dock around it. */
function Layout({ text, scene, dock, item }: { text: ReactNode; scene: ReactNode; dock: ReactNode; item: string }) {
  const slot = useRef<HTMLDivElement>(null);
  const box = useBox(slot);
  const w = Math.floor(Math.min(box.w, box.h * ASPECT));
  return (
    <div className="wii-play" data-item={item}>
      <div className="wii-text">{text}</div>
      <div ref={slot} className="wii-slot" data-testid="wii-slot">
        {/* the room sits on its own layer, so its size can never push the slot around */}
        <div className="absolute inset-0 grid place-items-center">
          <div style={{ width: w > 40 ? w : '100%' }}>{scene}</div>
        </div>
      </div>
      <div className="wii-dock @container" data-testid="wii-dock">{dock}</div>
    </div>
  );
}

const otherAnchors = (scene: SceneDef, ids: string[]): Box[] => scene.anchors.filter((a) => !ids.includes(a.id)).map((a) => anchorBox(scene, a.id)!);

function zFor(scene: SceneDef, box: Box, layer: Layer): number {
  return depthFor(box, scene.anchors.map((a) => anchorBox(scene, a.id)!), layer);
}

export default function WhereIsItPage() {
  useCountPlay('where-is-it', 'Where Is It?');
  useGameLang();
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>('menu');
  const [level, setLevel] = useState<string>('A1');
  const [mode, setMode] = useState<Mode>('follow');
  const [round, setRound] = useState<RoundState | null>(null);
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const urlRoom = useMemo(() => { const q = new URLSearchParams(window.location.search).get('scene'); return q && ROOMS.includes(q) ? q : null; }, []);
  // the first room of the path not passed yet at this level (7/10 or more counts as passed)
  const nextRoom = (lv: string, p = progress) => ROOMS.find((r) => (p[lv]?.[r] ?? 0) < 7) ?? ROOMS[0];
  const [room, setRoom] = useState<string>(() => urlRoom ?? nextRoom(level));
  const [settled, setSettled] = useState<SettledMap>({});
  const [quality, setQuality] = useState<QualityPref>(getQualityPref);
  const pickQuality = (q: QualityPref) => { setQuality(q); setQualityPref(q); };

  const start = (r = room) => {
    const items = buildRound(level, mode, undefined, r);
    if (!items.length) return;
    enterFullscreen();
    setRoom(r);
    setSettled({});
    setRound(newRound(items));
    setPhase('play');
  };
  const finish = (r: RoundState) => {
    const p = { ...progress, [level]: { ...progress[level], [room]: Math.max(progress[level]?.[room] ?? 0, r.correct) } };
    setProgress(p); saveProgress(p);
    setPhase('end');
  };
  const pickLevel = (l: string) => { setLevel(l); if (!urlRoom) setRoom(nextRoom(l)); };
  const after = ROOMS[(ROOMS.indexOf(room) + 1) % ROOMS.length];
  useEffect(() => () => stopSpeaking(), []);

  return (
    <Page title="Where Is It?" subtitle={t('Prepositions of place: put things where they belong.', 'Preposiciones de lugar: pon cada cosa en su sitio.')} actions={<GameLangToggle dark={false} />} wide>
      <style>{CSS}</style>
      {phase === 'menu' && (
        <div className="cv cv-room mx-auto max-w-[760px]" data-testid="wii-menu">
          <style>{COVER_CSS}</style>
          <CoverHero cover="/covers/where-is-it.webp?v=2" alt="Where Is It?" testId="wii-cover"
            kicker={t('Prepositions of place', 'Preposiciones de lugar')}
            line={t('Prepositions of place: put things where they belong.', 'Preposiciones de lugar: pon cada cosa en su sitio.')}>
            <button type="button" data-testid="wii-start-cover" onClick={() => start()} className="cv-btn">{t('Play', 'Jugar')}<ChevronRight size={24} strokeWidth={3} /></button>
          </CoverHero>
          <section className="cv-panel">
            <h2 className="cv-h">{t('Level', 'Nivel')}</h2>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button key={l} type="button" data-testid={`lvl-${l}`} onClick={() => pickLevel(l)} aria-pressed={level === l} className="cv-pill">{l}</button>
              ))}
            </div>
          </section>
          <section className="grid gap-3 sm:grid-cols-2">
            {([
              ['follow', 'hand', 'Follow the instructions', 'Sigue las instrucciones', 'Read or listen, then drag the object to the right place.', 'Lee o escucha y arrastra el objeto al lugar correcto.'],
              ['describe', 'eye', 'Describe it', 'Descríbelo', 'Look at the pulsing object and choose the right sentence.', 'Mira el objeto que parpadea y elige la frase correcta.'],
            ] as const).map(([m, ico, en, es, den, des]) => (
              <button key={m} type="button" data-testid={`mode-${m}`} onClick={() => setMode(m)} aria-pressed={mode === m} className="cv-card">
                <span className="cv-ico"><AppIcon name={ico} size={26} /></span>
                <span className="cv-card-t">{t(en, es)}</span>
                <span className="cv-card-d">{t(den, des)}</span>
              </button>
            ))}
          </section>
          <section className="cv-panel">
            <h2 className="cv-h">{t('Rounds', 'Rondas')}</h2>
            <p className="cv-sub">{t('One room per round: place its 10 objects. Pass with 7 or more to unlock the path.', 'Una habitación por ronda: ubica sus 10 objetos. Con 7 o más pasas a la siguiente.')}</p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label={t('Room', 'Habitación')}>
              {ROOMS.map((r) => {
                const best = progress[level]?.[r];
                return (
                  <button key={r} type="button" role="radio" data-testid={`room-${r}`} aria-checked={room === r} onClick={() => setRoom(r)} className="cv-card !p-3">
                    <span className="block text-[12px] font-black opacity-70">{t('Round', 'Ronda')} {roomNo(r)}</span>
                    <span className="block text-[28px] leading-tight" aria-hidden>{ROOM_ICON[r] ?? '📍'}</span>
                    <span className="cv-card-t !text-[16px]">{roomName(r)}</span>
                    <span className={cn('mt-0.5 block text-[12px] font-black', best !== undefined && best >= 7 ? 'text-[#16924d]' : 'opacity-70')}>{best === undefined ? t('Not played', 'Sin jugar') : `${best >= 7 ? '✓ ' : ''}${best} / 10`}</span>
                  </button>
                );
              })}
            </div>
          </section>
          {can3D() && (
            <section className="cv-panel" data-testid="wii-quality">
              <h2 className="cv-h">{t('Graphics quality', 'Calidad gráfica')}</h2>
              <p className="cv-sub">{quality === 'auto'
                ? t('Auto picks the best quality your device can keep smooth, and adjusts it while you play.', 'Auto elige la mejor calidad que tu equipo mueve con fluidez y la ajusta mientras juegas.')
                : t('Fixed quality. Choose Auto if the game feels slow.', 'Calidad fija. Elige Auto si el juego va lento.')}</p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Graphics quality', 'Calidad gráfica')}>
                {([['auto', 'Auto', 'Auto'], ['low', 'Low', 'Baja'], ['medium', 'Medium', 'Media'], ['high', 'High', 'Alta'], ['ultra', 'Ultra', 'Ultra']] as const).map(([q, en, es]) => (
                  <button key={q} type="button" role="radio" data-testid={`wii-q-${q}`} aria-checked={quality === q} onClick={() => pickQuality(q)} className="cv-pill">{t(en, es)}</button>
                ))}
              </div>
            </section>
          )}
          <button type="button" data-testid="wii-start" onClick={() => start()} className="cv-btn cv-btn-wide">{t(`Play round ${roomNo(room)} · ${roomName(room)}`, `Jugar ronda ${roomNo(room)} · ${roomName(room)}`)}</button>
        </div>
      )}
      {phase !== 'menu' && round && (
        <GameStage className="wii-stage" testId="wii-stage">
          <style>{CSS + STAGE_CSS}</style>
          {phase === 'play' && (
            <Play key={round.index} round={round} mode={mode} title={`${t('Round', 'Ronda')} ${roomNo(room)} · ${roomName(room)}`} settled={settled}
              onSettle={(m) => setSettled((p) => ({ ...p, ...m }))}
              onResult={(ok) => setRound((r) => (r ? recordResult(r, ok) : r))}
              onNext={() => { if (!round) return; const n = nextItem(round); if (n.done) finish(n); setRound(n); }}
              onQuit={() => setPhase('menu')} />
          )}
          {phase === 'end' && (
            <div className="wii-col">
              <Hud onQuit={() => setPhase('menu')}><span className="truncate text-[15px] font-black">{t('Round', 'Ronda')} {roomNo(room)} · {roomName(room)}</span></Hud>
              <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto p-4">
                <div className={cn('w-full max-w-[520px] rounded-[28px] p-7 text-center', glass)} data-testid="wii-end">
                  <div className="text-[56px] text-[#ffd23f]"><AppIcon name={round.correct >= 8 ? 'trophy' : round.correct >= 5 ? 'thumbsUp' : 'bolt'} size={56} /></div>
                  <p className="text-[15px] font-black text-white/70">{t('Round', 'Ronda')} {roomNo(room)} · {roomName(room)}</p>
                  <h2 className="text-[40px] leading-tight font-black">{round.correct} / {round.items.length}</h2>
                  <p className="mt-1 text-[18px] font-black text-[#8fc1ff]">{round.score} {t('points', 'puntos')} · <AppIcon name="flame" className="text-[#ff9a3d]" /> {t('best streak', 'mejor racha')} {round.best}</p>
                  {round.correct < 7 && <p className="mt-2 text-[14px] font-semibold text-white/75">{t('Get 7 or more to pass this room.', 'Con 7 o más pasas esta habitación.')}</p>}
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    {round.correct >= 7 && <button type="button" data-testid="wii-next-round" onClick={() => start(after)} className="h-12 rounded-2xl bg-[#2fd27a] px-6 font-black text-[#062a15] shadow-[0_4px_0_#16924d]">{t(`Next: round ${roomNo(after)} · ${roomName(after)}`, `Siguiente: ronda ${roomNo(after)} · ${roomName(after)}`)}</button>}
                    <button type="button" data-testid="wii-again" onClick={() => start()} className="h-12 rounded-2xl bg-[#2f7df0] px-6 font-black text-white shadow-[0_4px_0_#1b55ad]">{t('Play again', 'Jugar otra vez')}</button>
                    <button type="button" onClick={() => setPhase('menu')} className="h-12 rounded-2xl bg-white/15 px-6 font-black text-white ring-1 ring-white/20">{t('Menu', 'Menú')}</button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </GameStage>
      )}
    </Page>
  );
}

// ------------------------------------------------------------------------------------------------

/** Top bar of the stage: leave, what is being played, language and full screen. */
function Hud({ onQuit, children }: { onQuit: () => void; children: ReactNode }) {
  return (
    <div className="wii-hud relative z-10" data-testid="wii-hud">
      <button type="button" data-testid="wii-quit" aria-label={t('Leave the game', 'Salir del juego')} onClick={onQuit} className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', glass)}><X size={20} /></button>
      <div className={cn('flex h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl px-3', glass)}>{children}</div>
      <GameLangToggle className="hidden sm:inline-flex" />
      <FullscreenButton />
    </div>
  );
}

function Play({ round, mode, title, settled, onSettle, onResult, onNext, onQuit }: { round: RoundState; mode: Mode; title: string; settled: SettledMap; onSettle: (m: SettledMap) => void; onResult: (ok: boolean) => void; onNext: () => void; onQuit: () => void }) {
  const item = round.items[round.index];
  const scene = sceneOf(item.scene)!;
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const last = round.index + 1 >= round.items.length;
  const fb = feedback && (
    <div data-testid="wii-feedback" className={cn('flex flex-wrap items-center gap-3 rounded-2xl p-3.5 shadow-[0_8px_30px_rgb(0_0_0/0.3)] @md:flex-nowrap', feedback.ok ? 'bg-[#d8f8e4] text-[#0a5a2c]' : 'bg-[#ffe3e3] text-[#7a1b1b]')}>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-[16px] leading-snug font-black"><AppIcon name={feedback.ok ? 'check' : 'cross'} /> {feedback.msg}</p>
        {feedback.tip && <p className="mt-1 text-[14px] font-semibold"><AppIcon name="bulb" /> {feedback.tip}</p>}
      </div>
      <button type="button" data-testid="wii-next" onClick={onNext} className="inline-flex h-12 shrink-0 items-center gap-1 rounded-2xl bg-[#10204a] px-5 font-black text-white">{last ? t('Finish', 'Terminar') : t('Next', 'Siguiente')}<ChevronRight size={20} /></button>
    </div>
  );
  return (
    <div className="wii-col">
      <Hud onQuit={onQuit}>
        <span data-testid="wii-round" className="hidden truncate text-[14px] font-black whitespace-nowrap md:inline">{title}</span>
        <span data-testid="wii-progress" className="text-[14px] font-black tabular-nums">{round.index + 1} / {round.items.length}</span>
        <div className="h-2.5 min-w-8 flex-1 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-[#2fd27a] to-[#9af5c0] transition-all" style={{ width: `${(round.index / round.items.length) * 100}%` }} /></div>
        <span data-testid="wii-score" className="text-[14px] font-black whitespace-nowrap tabular-nums"><AppIcon name="star" className="text-[#ffd23f]" /> {round.score}</span>
        <span data-testid="wii-streak" className="text-[14px] font-black whitespace-nowrap tabular-nums"><AppIcon name="flame" className="text-[#ff9a3d]" /> {round.streak}</span>
      </Hud>
      {mode === 'follow'
        ? <Follow item={item} scene={scene} settled={settled} onSettle={onSettle} done={!!feedback} feedback={fb} onFeedback={(f) => { setFeedback(f); onResult(f.ok); }} />
        : <Describe item={item} scene={scene} settled={settled} onSettle={onSettle} done={!!feedback} feedback={fb} onFeedback={(f) => { setFeedback(f); onResult(f.ok); }} />}
    </div>
  );
}

/** Tip shown on upright phones: the room is wide, so turning the phone makes it bigger. */
const TurnTip = () => (
  <span className="wii-turn mt-2 items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[12px] font-bold text-white/80 ring-1 ring-white/15">
    <Smartphone size={14} className="rotate-90" />{t('Turn your phone for a bigger room', 'Gira el celular para ver la habitación más grande')}
  </span>
);

// ------------------------------------------------------------------------------------------------ follow

function Follow({ item, scene, settled, onSettle, done, feedback, onFeedback }: { item: ItemDef; scene: SceneDef; settled: SettledMap; onSettle: (m: SettledMap) => void; done: boolean; feedback: ReactNode; onFeedback: (f: Feedback) => void }) {
  const steps = stepsOf(item);
  const text = item.text ?? steps.map((s) => instruction(scene, s)).join(' ');
  const [placed, setPlaced] = useState<Record<string, PlacedObj>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [glide, setGlide] = useState<Record<string, { x: number; y: number; z: number; hint?: { rel: string; anchors: string[] } }>>({});
  const [is3D, setIs3D] = useState(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const width = useWidth(sceneRef);
  const lastTap = useRef<{ id: string; t: number } | null>(null);
  const downAt = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { say(text); return () => stopSpeaking(); }, [text]);

  const objOf = (id: string) => scene.objects.find((o) => o.id === id);
  const boxOf = (id: string, p = placed[id]): Box | null => {
    const d = objOf(id);
    if (!p || !d) return null;
    const b = { x: p.x, y: p.y, w: d.w, h: d.h, z: 0 };
    return { ...b, z: zFor(scene, b, p.layer) };
  };
  const anchorPlaced: Placed[] = scene.anchors.map((a) => ({ anchor: anchorBox(scene, a.id)!, surface: a.surface, container: a.container }));
  const needed = steps.map((s) => s.object);
  const ready = needed.every((id) => placed[id]);

  const begin = (id: string) => (e: RPE) => {
    if (done || !sceneRef.current) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const r = sceneRef.current.getBoundingClientRect(), d = objOf(id)!;
    downAt.current = { x: e.clientX, y: e.clientY };
    setSelected(id);
    setDrag({ id, px: e.clientX, py: e.clientY, pw: d.w * r.width, ph: d.h * r.height });
  };
  const move = (id: string) => (e: RPE) => { if (drag?.id === id) setDrag({ ...drag, px: e.clientX, py: e.clientY }); };
  const end = (id: string) => (e: RPE) => {
    if (drag?.id !== id || !sceneRef.current) return;
    const { r, inside: within } = sceneRect(sceneRef.current), d = objOf(id)!;
    setDrag(null);
    const moved = downAt.current ? Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) : 99;
    if (moved < 6 && placed[id]) {
      // tap on a placed object: select it; a quick second tap flips behind / in front
      const prev = lastTap.current;
      if (prev && prev.id === id && Date.now() - prev.t < 400) { toggle(id); lastTap.current = null; } else lastTap.current = { id, t: Date.now() };
      return;
    }
    const inside = within(e.clientX, e.clientY);
    if (!inside) { setPlaced((p) => { const n = { ...p }; delete n[id]; return n; }); return; }
    const x = Math.max(0, Math.min(1 - d.w, (e.clientX - r.left) / r.width - d.w / 2));
    const y = Math.max(0, Math.min(1 - d.h, (e.clientY - r.top) / r.height - d.h / 2));
    const s = snapDrop({ x, y, w: d.w, h: d.h, z: 0 }, anchorPlaced);
    setPlaced((p) => ({ ...p, [id]: { x: s.x, y: s.y, layer: p[id]?.layer ?? 'auto' } }));
  };
  const toggle = (id: string, to?: Layer) => setPlaced((p) => (p[id] ? { ...p, [id]: { ...p[id], layer: to ?? (p[id].layer === 'back' ? 'front' : 'back') } } : p));

  const anchorBoxes = (ids: string[]): Box[] | null => {
    const out: Box[] = [];
    for (const id of ids) { const b = anchorBox(scene, id) ?? boxOf(id); if (!b) return null; out.push(b); }
    return out;
  };

  const verify = () => {
    // every object of the item stays in the room: where the student put it, or where it should be
    const keep: SettledMap = {};
    for (const s of steps) { const b = boxOf(s.object); if (b) keep[s.object] = { x: b.x, y: b.y, z: b.z }; }
    for (const s of steps) {
      const box = boxOf(s.object), A = anchorBoxes(s.anchors);
      if (!box || !A) continue;
      if (check(s.relation, box, A)) continue;
      const p = produced(box, A, s.relation);
      const REL = (r: string) => r.toUpperCase();
      const msg = p
        ? t(`You put it ${REL(p.relation)} ${anchorPhrase(scene, p.anchor.map((i) => s.anchors[i]), p.relation)}`, `Lo pusiste ${REL(p.relation)} ${anchorPhrase(scene, p.anchor.map((i) => s.anchors[i]), p.relation)}`) + `. ${instruction(scene, s)}`
        : t(`That is too far from ${anchorPhrase(scene, s.anchors, s.relation)}. `, `Está muy lejos de ${anchorPhrase(scene, s.anchors, s.relation)}. `) + instruction(scene, s);
      onFeedback({ ok: false, msg, tip: p ? findTip(TIPS, s.relation, p.relation) : undefined });
      // show the right place
      const d = objOf(s.object)!, want = anchorsForRelation(scene, s.relation, s.anchors), B = anchorBoxes(want);
      if (B) {
        const at = place(s.relation, d, B, [...otherAnchors(scene, want), ...settledBoxes(scene, settled, needed)]);
        setGlide({ [s.object]: { ...at, hint: { rel: s.relation, anchors: want } } });
        keep[s.object] = at;
      }
      onSettle(keep);
      return;
    }
    onSettle(keep);
    onFeedback({ ok: true, msg: steps.map((s) => sentence(scene, s.object, s.relation, s.anchors)).join(' ') });
  };

  const objects: DrawObject[] = [...settledDraw(scene, settled, needed), ...Object.keys(placed).flatMap((id) => {
    const d = objOf(id), b = boxOf(id);
    if (!d || !b) return [];
    const g = glide[id];
    return [{ def: d, x: g?.x ?? b.x, y: g?.y ?? b.y, z: g?.z ?? b.z, glide: !!g, hint: g?.hint, hidden: drag?.id === id, selected: selected === id && !done, onPointerDown: begin(id), onPointerMove: move(id), onPointerUp: end(id) } satisfies DrawObject];
  })];
  const sel = selected ? placed[selected] : null;
  const trayObjs = scene.objects.filter((o) => !placed[o.id] && (!settled[o.id] || needed.includes(o.id)));
  const dragDef = drag ? objOf(drag.id) : null;
  // where the dragged object would land (same maths as the drop), so the 3D view can hold it there
  let held: HeldDraw | null = null;
  if (drag && dragDef && sceneRef.current) {
    const { r, inside: within } = sceneRect(sceneRef.current);
    const inside = within(drag.px, drag.py);
    const x = Math.max(0, Math.min(1 - dragDef.w, (drag.px - r.left) / r.width - dragDef.w / 2));
    const y = Math.max(0, Math.min(1 - dragDef.h, (drag.py - r.top) / r.height - dragDef.h / 2));
    const s = snapDrop({ x, y, w: dragDef.w, h: dragDef.h, z: 0 }, anchorPlaced);
    held = { def: dragDef, x: s.x, y: s.y, z: zFor(scene, { ...s, z: 0 }, placed[drag.id]?.layer ?? 'auto'), inside };
  }
  const ghost = !!drag && !!dragDef && !(is3D && held?.inside);

  const tile = 'relative grid h-14 w-14 touch-none cursor-grab place-items-center rounded-xl bg-white p-1 shadow-[0_3px_0_rgb(0_0_0/0.18)] @xs:h-16 @xs:w-16';
  const tool = 'inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-xl px-2.5 text-[14px] font-black disabled:opacity-40';
  const controls = (
    <div className="flex flex-col gap-2">
      <div data-testid="wii-tray" className={cn('flex min-h-[72px] flex-wrap content-start items-center gap-2 rounded-2xl p-2', glass)}>
        {trayObjs.map((o: ObjectDef) => (
          <div key={o.id} data-tray={o.id} onPointerDown={begin(o.id)} onPointerMove={move(o.id)} onPointerUp={end(o.id)} onPointerCancel={end(o.id)}
            className={cn(tile, drag?.id === o.id && 'opacity-30')}>
            <ObjIcon def={o} pw={48} ph={48} />
            <span className="absolute -bottom-1.5 max-w-[120%] truncate rounded-full bg-[#10204a] px-1.5 text-[10px] font-bold text-white">{o.word}</span>
          </div>
        ))}
        {!trayObjs.length && <span className="px-2 text-[13px] font-semibold text-white/70">{t('Drag an object back here to remove it.', 'Arrastra un objeto aquí para quitarlo.')}</span>}
      </div>
      <div className="wii-actions flex flex-wrap items-stretch gap-2">
        <div className={cn('flex min-w-[200px] flex-[2] items-center gap-1 rounded-2xl p-1.5', glass)} title={t('Behind / in front of the things it overlaps (or double-tap the object)', 'Detrás / delante de lo que toca (o toca dos veces el objeto)')}>
          <button type="button" data-testid="wii-back" disabled={!selected || !sel || done} onClick={() => selected && toggle(selected, 'back')}
            className={cn(tool, sel?.layer === 'back' ? 'bg-[#2f7df0] text-white' : 'bg-white/12 text-white')}><ArrowDown size={16} />{t('Behind', 'Detrás')}</button>
          <button type="button" data-testid="wii-front" disabled={!selected || !sel || done} onClick={() => selected && toggle(selected, 'front')}
            className={cn(tool, sel && sel.layer !== 'back' ? 'bg-[#2f7df0] text-white' : 'bg-white/12 text-white')}><ArrowUp size={16} />{t('In front', 'Delante')}</button>
        </div>
        {!done && (
          <div className="flex flex-1 gap-2">
            <button type="button" aria-label={t('Reset', 'Reiniciar')} onClick={() => { setPlaced({}); setSelected(null); }} className={cn('grid h-[52px] w-12 shrink-0 place-items-center rounded-2xl', glass)}><RotateCcw size={20} /></button>
            <button type="button" data-testid="wii-check" disabled={!ready} onClick={verify} className="inline-flex h-[52px] flex-1 items-center justify-center gap-1 rounded-2xl bg-[#2fd27a] px-5 text-[17px] font-black text-[#062a15] shadow-[0_4px_0_#16924d] disabled:opacity-40"><Check size={20} />{t('Check', 'Comprobar')}</button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Layout
        item={item.id}
        text={(
          <div>
            <div className={cn('flex items-center gap-3 rounded-2xl p-2.5 pr-3.5', glass)}>
              <button type="button" aria-label={t('Listen', 'Escuchar')} data-testid="wii-listen" onClick={() => say(text)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ffd23f] text-[#10204a] shadow-[0_3px_0_#c79a00]"><Volume2 size={22} /></button>
              <p data-testid="wii-text" className="text-[17px] leading-snug font-extrabold sm:text-[19px]">{text}</p>
            </div>
            <TurnTip />
          </div>
        )}
        scene={<SceneView ref={sceneRef} scene={scene} objects={objects} width={width} held={held} on3D={setIs3D} />}
        dock={feedback || controls}
      />
      {ghost && drag && dragDef && (
        <div aria-hidden data-testid="wii-ghost" className="pointer-events-none fixed z-[9999] drop-shadow-[0_8px_8px_rgb(0_0_0/0.35)]" style={{ left: drag.px - drag.pw / 2, top: drag.py - drag.ph / 2, width: drag.pw, height: drag.ph }}>
          <ObjIcon def={dragDef} pw={drag.pw} ph={drag.ph} />
        </div>
      )}
    </>
  );
}

// ------------------------------------------------------------------------------------------------ describe

function Describe({ item, scene, settled, onSettle, done, feedback, onFeedback }: { item: ItemDef; scene: SceneDef; settled: SettledMap; onSettle: (m: SettledMap) => void; done: boolean; feedback: ReactNode; onFeedback: (f: Feedback) => void }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const width = useWidth(sceneRef);
  const def = scene.objects.find((o) => o.id === item.object)!;
  const [chosen, setChosen] = useState<number | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number; z: number } | null>(null);
  const { options, correct } = useMemo(() => optionsFor(scene, item), [scene, item]);
  const boxes = (rel: string) => anchorsForRelation(scene, rel, item.anchors).map((id) => anchorBox(scene, id)!).filter(Boolean);
  const home = useMemo(() => place(item.relation, def, boxes(item.relation), [...otherAnchors(scene, anchorsForRelation(scene, item.relation, item.anchors)), ...settledBoxes(scene, settled, [item.object])]), [item]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = pos ?? home;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const choose = (i: number) => {
    if (done) return;
    setChosen(i);
    onSettle({ [item.object]: home });
    const right = sentence(scene, item.object, item.relation, anchorsForRelation(scene, item.relation, item.anchors));
    if (i === correct) { onFeedback({ ok: true, msg: right }); say(right); return; }
    const o = options[i];
    onFeedback({
      ok: false,
      msg: (o.relation ? t(`With "${o.relation.toUpperCase()}" the ${def.word} would be here. `, `Con "${o.relation.toUpperCase()}" el objeto estaría aquí. `) : '') + right,
      tip: o.relation ? findTip(TIPS, item.relation, o.relation) : undefined,
    });
    say(right);
    if (o.relation) {
      setPos(place(o.relation, def, boxes(o.relation), otherAnchors(scene, anchorsForRelation(scene, o.relation, item.anchors))));
      timer.current = window.setTimeout(() => setPos(null), 2200);
    }
  };

  const rel = pos && chosen !== null ? options[chosen]?.relation : item.relation;
  const a0 = boxes(item.relation)[0];
  const obj: DrawObject = {
    def, x: shown.x, y: shown.y, z: shown.z, pulse: !done, glide: true, flip: rel === 'facing' && !!a0 && a0.x + a0.w / 2 > shown.x + def.w / 2,
    hint: rel ? { rel, anchors: anchorsForRelation(scene, rel, item.anchors) } : undefined,
  };
  const opts = (
    <div className="grid grid-cols-1 gap-2 @md:grid-cols-2" role="group" aria-label="Options">
      {options.map((o, i) => (
        <button key={i} type="button" data-testid={`wii-opt-${i}`} data-correct={i === correct ? '1' : '0'} disabled={done} onClick={() => choose(i)}
          className={cn('min-h-13 rounded-2xl px-4 py-2 text-left text-[16px] leading-snug font-extrabold shadow-[0_4px_0_rgb(0_0_0/0.2)] transition-colors',
            !done && 'bg-white text-[#10204a] active:translate-y-0.5',
            done && i === correct && 'bg-[#2fd27a] text-[#062a15]',
            done && i === chosen && i !== correct && 'bg-[#ff6b6b] text-white',
            done && i !== correct && i !== chosen && 'bg-white/30 text-white/70')}>
          {o.label}
        </button>
      ))}
    </div>
  );
  return (
    <Layout
      item={item.id}
      text={(
        <div>
          <p className={cn('rounded-2xl px-4 py-3 text-[19px] font-black', glass)} data-testid="wii-question">{t(`Where is the ${def.word}?`, `Where is the ${def.word}?`)}</p>
          <TurnTip />
        </div>
      )}
      scene={<SceneView ref={sceneRef} scene={scene} objects={[...settledDraw(scene, settled, [item.object]), obj]} width={width} />}
      dock={feedback ? <div className="space-y-2">{feedback}{opts}</div> : opts}
    />
  );
}
