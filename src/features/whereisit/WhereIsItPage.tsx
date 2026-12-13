import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react';
import { Link } from 'react-router-dom';
import { useCountPlay } from '@/features/games/useCountPlay';
import { Volume2, ArrowDown, ArrowUp, RotateCcw, Check, ChevronRight } from 'lucide-react';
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
import { ObjIcon, SceneView, useWidth, type DrawObject, type HeldDraw } from './Scene';
import { AppIcon } from '@/components/icons';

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

  const start = (r = room) => {
    const items = buildRound(level, mode, undefined, r);
    if (!items.length) return;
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
        <div className="mx-auto max-w-[720px] space-y-6">
          <section>
            <h2 className="text-title-3 mb-2">{t('Level', 'Nivel')}</h2>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button key={l} type="button" data-testid={`lvl-${l}`} onClick={() => pickLevel(l)} aria-pressed={level === l}
                  className={cn('h-11 min-w-16 rounded-2xl px-4 text-[16px] font-black transition-colors', level === l ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{l}</button>
              ))}
            </div>
          </section>
          <section className="grid gap-3 sm:grid-cols-2">
            {([
              ['follow', 'hand', 'Follow the instructions', 'Sigue las instrucciones', 'Read or listen, then drag the object to the right place.', 'Lee o escucha y arrastra el objeto al lugar correcto.'],
              ['describe', 'eye', 'Describe it', 'Descríbelo', 'Look at the pulsing object and choose the right sentence.', 'Mira el objeto que parpadea y elige la frase correcta.'],
            ] as const).map(([m, ico, en, es, den, des]) => (
              <button key={m} type="button" data-testid={`mode-${m}`} onClick={() => setMode(m)} aria-pressed={mode === m}
                className={cn('rounded-card p-4 text-left shadow-card transition-all', mode === m ? 'bg-[#10204a] text-white ring-4 ring-[#ffd23f]' : 'bg-white text-[#10204a]')}>
                <span className="text-[34px]"><AppIcon name={ico} size={34} className={mode === m ? 'text-[#ffd23f]' : 'text-[#2f7df0]'} /></span>
                <span className="block text-[18px] font-black">{t(en, es)}</span>
                <span className="block text-[14px] opacity-80">{t(den, des)}</span>
              </button>
            ))}
          </section>
          <section>
            <h2 className="text-title-3 mb-1">{t('Rounds', 'Rondas')}</h2>
            <p className="mb-2 text-[14px] font-semibold text-[#10204a]/70">{t('One room per round: place its 10 objects. Pass with 7 or more to unlock the path.', 'Una habitación por ronda: ubica sus 10 objetos. Con 7 o más pasas a la siguiente.')}</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label={t('Room', 'Habitación')}>
              {ROOMS.map((r) => {
                const best = progress[level]?.[r];
                return (
                  <button key={r} type="button" role="radio" data-testid={`room-${r}`} aria-checked={room === r} onClick={() => setRoom(r)}
                    className={cn('relative rounded-2xl p-3 text-left shadow-card transition-all', room === r ? 'bg-[#10204a] text-white ring-4 ring-[#ffd23f]' : 'bg-white text-[#10204a]')}>
                    <span className="block text-[12px] font-black opacity-70">{t('Round', 'Ronda')} {roomNo(r)}</span>
                    <span className="block text-[26px] leading-tight" aria-hidden>{ROOM_ICON[r] ?? '📍'}</span>
                    <span className="block text-[15px] font-black">{roomName(r)}</span>
                    <span className="block text-[12px] font-bold opacity-70">{best === undefined ? t('Not played', 'Sin jugar') : `${best >= 7 ? '✓ ' : ''}${best} / 10`}</span>
                  </button>
                );
              })}
            </div>
          </section>
          <button type="button" data-testid="wii-start" onClick={() => start()} className="btn btn-y h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5">{t(`Play round ${roomNo(room)} · ${roomName(room)}`, `Jugar ronda ${roomNo(room)} · ${roomName(room)}`)}</button>
          <Link to="/games/where-is-it/live" data-testid="wii-teams" className="flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[16px] font-black text-[#10204a] shadow-card"><AppIcon name="phone" className="mr-2 text-[#2f7df0]" />Jugar por equipos (QR)</Link>
        </div>
      )}
      {phase === 'play' && round && (
        <Play key={round.index} round={round} mode={mode} title={`${t('Round', 'Ronda')} ${roomNo(room)} · ${roomName(room)}`} settled={settled}
          onSettle={(m) => setSettled((p) => ({ ...p, ...m }))}
          onResult={(ok) => setRound((r) => (r ? recordResult(r, ok) : r))}
          onNext={() => { if (!round) return; const n = nextItem(round); if (n.done) finish(n); setRound(n); }} />
      )}
      {phase === 'end' && round && (
        <div className="mx-auto max-w-[520px] rounded-card bg-white p-8 text-center shadow-card" data-testid="wii-end">
          <div className="text-[56px] text-[#e0a800]"><AppIcon name={round.correct >= 8 ? 'trophy' : round.correct >= 5 ? 'thumbsUp' : 'bolt'} size={56} /></div>
          <p className="text-[15px] font-black text-[#10204a]/70">{t('Round', 'Ronda')} {roomNo(room)} · {roomName(room)}</p>
          <h2 className="text-title-2">{round.correct} / {round.items.length}</h2>
          <p className="mt-1 text-[18px] font-black text-[#2f7df0]">{round.score} {t('points', 'puntos')} · <AppIcon name="flame" className="text-[#ff7a1a]" /> {t('best streak', 'mejor racha')} {round.best}</p>
          {round.correct < 7 && <p className="mt-2 text-[14px] font-semibold text-[#10204a]/70">{t('Get 7 or more to pass this room.', 'Con 7 o más pasas esta habitación.')}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {round.correct >= 7 && <button type="button" data-testid="wii-next-round" onClick={() => start(after)} className="h-12 rounded-2xl bg-[#2fd27a] px-6 font-black text-[#062a15]">{t(`Next: round ${roomNo(after)} · ${roomName(after)}`, `Siguiente: ronda ${roomNo(after)} · ${roomName(after)}`)}</button>}
            <button type="button" data-testid="wii-again" onClick={() => start()} className="h-12 rounded-2xl bg-[#2f7df0] px-6 font-black text-white">{t('Play again', 'Jugar otra vez')}</button>
            <button type="button" onClick={() => setPhase('menu')} className="h-12 rounded-2xl bg-black/8 px-6 font-black text-[#10204a]">{t('Menu', 'Menú')}</button>
          </div>
        </div>
      )}
    </Page>
  );
}

// ------------------------------------------------------------------------------------------------

function Play({ round, mode, title, settled, onSettle, onResult, onNext }: { round: RoundState; mode: Mode; title: string; settled: SettledMap; onSettle: (m: SettledMap) => void; onResult: (ok: boolean) => void; onNext: () => void }) {
  const item = round.items[round.index];
  const scene = sceneOf(item.scene)!;
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const last = round.index + 1 >= round.items.length;
  return (
    <div className="mx-auto max-w-[980px]">
      <div className="mb-3 flex items-center gap-3 text-[14px] font-black text-[#10204a]">
        <span data-testid="wii-round" className="hidden whitespace-nowrap sm:inline">{title}</span>
        <span data-testid="wii-progress">{round.index + 1} / {round.items.length}</span>
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-[#2fd27a] transition-all" style={{ width: `${(round.index / round.items.length) * 100}%` }} /></div>
        <span data-testid="wii-score"><AppIcon name="star" className="text-[#e0a800]" /> {round.score}</span>
        <span data-testid="wii-streak"><AppIcon name="flame" className="text-[#ff7a1a]" /> {round.streak}</span>
      </div>
      {mode === 'follow'
        ? <Follow item={item} scene={scene} settled={settled} onSettle={onSettle} done={!!feedback} onFeedback={(f) => { setFeedback(f); onResult(f.ok); }} />
        : <Describe item={item} scene={scene} settled={settled} onSettle={onSettle} done={!!feedback} onFeedback={(f) => { setFeedback(f); onResult(f.ok); }} />}
      {feedback && (
        <div data-testid="wii-feedback" className={cn('mt-3 flex flex-wrap items-center gap-3 rounded-2xl p-4', feedback.ok ? 'bg-[#d8f8e4] text-[#0a5a2c]' : 'bg-[#ffe3e3] text-[#7a1b1b]')}>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-black"><AppIcon name={feedback.ok ? 'check' : 'cross'} /> {feedback.msg}</p>
            {feedback.tip && <p className="mt-1 text-[14px] font-semibold"><AppIcon name="bulb" /> {feedback.tip}</p>}
          </div>
          <button type="button" data-testid="wii-next" onClick={onNext} className="inline-flex h-12 items-center gap-1 rounded-2xl bg-[#10204a] px-5 font-black text-white">{last ? t('Finish', 'Terminar') : t('Next', 'Siguiente')}<ChevronRight size={20} /></button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ follow

function Follow({ item, scene, settled, onSettle, done, onFeedback }: { item: ItemDef; scene: SceneDef; settled: SettledMap; onSettle: (m: SettledMap) => void; done: boolean; onFeedback: (f: Feedback) => void }) {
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
    const r = sceneRef.current.getBoundingClientRect(), d = objOf(id)!;
    setDrag(null);
    const moved = downAt.current ? Math.hypot(e.clientX - downAt.current.x, e.clientY - downAt.current.y) : 99;
    if (moved < 6 && placed[id]) {
      // tap on a placed object: select it; a quick second tap flips behind / in front
      const prev = lastTap.current;
      if (prev && prev.id === id && Date.now() - prev.t < 400) { toggle(id); lastTap.current = null; } else lastTap.current = { id, t: Date.now() };
      return;
    }
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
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
    const r = sceneRef.current.getBoundingClientRect();
    const inside = drag.px >= r.left && drag.px <= r.right && drag.py >= r.top && drag.py <= r.bottom;
    const x = Math.max(0, Math.min(1 - dragDef.w, (drag.px - r.left) / r.width - dragDef.w / 2));
    const y = Math.max(0, Math.min(1 - dragDef.h, (drag.py - r.top) / r.height - dragDef.h / 2));
    const s = snapDrop({ x, y, w: dragDef.w, h: dragDef.h, z: 0 }, anchorPlaced);
    held = { def: dragDef, x: s.x, y: s.y, z: zFor(scene, { ...s, z: 0 }, placed[drag.id]?.layer ?? 'auto'), inside };
  }
  const ghost = !!drag && !!dragDef && !(is3D && held?.inside);

  return (
    <div data-item={item.id}>
      <div className="mb-3 flex items-center gap-3 rounded-2xl bg-[#10204a] p-3 text-white">
        <button type="button" aria-label={t('Listen', 'Escuchar')} data-testid="wii-listen" onClick={() => say(text)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ffd23f] text-[#10204a]"><Volume2 size={22} /></button>
        <p data-testid="wii-text" className="text-[18px] leading-snug font-extrabold sm:text-[20px]">{text}</p>
      </div>
      <SceneView ref={sceneRef} scene={scene} objects={objects} width={width} held={held} on3D={setIs3D} />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div data-testid="wii-tray" className="flex min-h-[72px] flex-1 flex-wrap items-center gap-2 rounded-2xl bg-white/70 p-2 shadow-card">
          {trayObjs.map((o: ObjectDef) => (
            <div key={o.id} data-tray={o.id} onPointerDown={begin(o.id)} onPointerMove={move(o.id)} onPointerUp={end(o.id)} onPointerCancel={end(o.id)}
              className={cn('relative grid h-16 w-16 touch-none cursor-grab place-items-center rounded-xl bg-white p-1 shadow-sm', drag?.id === o.id && 'opacity-30')}>
              <ObjIcon def={o} pw={52} ph={52} />
              <span className="absolute -bottom-1 rounded-full bg-[#10204a] px-1.5 text-[10px] font-bold text-white">{o.word}</span>
            </div>
          ))}
          {!trayObjs.length && <span className="px-2 text-[13px] font-semibold opacity-60">{t('Drag an object back here to remove it.', 'Arrastra un objeto aquí para quitarlo.')}</span>}
        </div>
        <div className="flex items-center gap-1 rounded-2xl bg-white/70 p-1.5 shadow-card" title={t('Behind / in front of the things it overlaps (or double-tap the object)', 'Detrás / delante de lo que toca (o toca dos veces el objeto)')}>
          <button type="button" data-testid="wii-back" disabled={!selected || !sel || done} onClick={() => selected && toggle(selected, 'back')}
            className={cn('inline-flex h-11 items-center gap-1 rounded-xl px-3 text-[14px] font-black disabled:opacity-40', sel?.layer === 'back' ? 'bg-[#2f7df0] text-white' : 'bg-black/8')}><ArrowDown size={16} />{t('Behind', 'Detrás')}</button>
          <button type="button" data-testid="wii-front" disabled={!selected || !sel || done} onClick={() => selected && toggle(selected, 'front')}
            className={cn('inline-flex h-11 items-center gap-1 rounded-xl px-3 text-[14px] font-black disabled:opacity-40', sel && sel.layer !== 'back' ? 'bg-[#2f7df0] text-white' : 'bg-black/8')}><ArrowUp size={16} />{t('In front', 'Delante')}</button>
        </div>
        {!done && (
          <>
            <button type="button" aria-label={t('Reset', 'Reiniciar')} onClick={() => { setPlaced({}); setSelected(null); }} className="grid h-12 w-12 place-items-center rounded-2xl bg-black/8"><RotateCcw size={20} /></button>
            <button type="button" data-testid="wii-check" disabled={!ready} onClick={verify} className="inline-flex h-12 items-center gap-1 rounded-2xl bg-[#2fd27a] px-6 text-[17px] font-black text-[#062a15] shadow-[0_4px_0_#16924d] disabled:opacity-40"><Check size={20} />{t('Check', 'Comprobar')}</button>
          </>
        )}
      </div>
      {ghost && drag && dragDef && (
        <div aria-hidden data-testid="wii-ghost" className="pointer-events-none fixed z-[9999] drop-shadow-[0_8px_8px_rgb(0_0_0/0.35)]" style={{ left: drag.px - drag.pw / 2, top: drag.py - drag.ph / 2, width: drag.pw, height: drag.ph }}>
          <ObjIcon def={dragDef} pw={drag.pw} ph={drag.ph} />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ describe

function Describe({ item, scene, settled, onSettle, done, onFeedback }: { item: ItemDef; scene: SceneDef; settled: SettledMap; onSettle: (m: SettledMap) => void; done: boolean; onFeedback: (f: Feedback) => void }) {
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
  return (
    <div data-item={item.id}>
      <p className="mb-2 text-[20px] font-black text-[#10204a]" data-testid="wii-question">{t(`Where is the ${def.word}?`, `Where is the ${def.word}?`)}</p>
      <SceneView ref={sceneRef} scene={scene} objects={[...settledDraw(scene, settled, [item.object]), obj]} width={width} />
      <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Options">
        {options.map((o, i) => (
          <button key={i} type="button" data-testid={`wii-opt-${i}`} data-correct={i === correct ? '1' : '0'} disabled={done} onClick={() => choose(i)}
            className={cn('min-h-14 rounded-2xl px-4 py-2 text-left text-[17px] font-extrabold shadow-card transition-colors',
              !done && 'bg-white text-[#10204a] active:scale-[0.98]',
              done && i === correct && 'bg-[#2fd27a] text-[#062a15]',
              done && i === chosen && i !== correct && 'bg-[#ff6b6b] text-white',
              done && i !== correct && i !== chosen && 'bg-white/60 text-[#10204a]/60')}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
