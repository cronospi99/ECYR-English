/* The player of the game tutorials: a full-screen layer with the drawing, the caption of what the narrator is
   saying and the controls: restart, play / pause and a bar with its chapters to go forward or back.
   It never opens by itself: a game shows it when somebody presses its "Show tutorial" button.

   To make one for another game: a list of steps (what the narrator says) and a component that draws the
   scene for a given second. See features/truths/TruthsTutorial.tsx and Tgtbt.tsx. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Pause, Play, RotateCcw, VolumeX, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t as tr, tx, useGameLang } from '@/lib/gameLang';
import { NARRATOR, TutorialEngine } from './engine';
import { bump, clamp01, easeBack } from './kit';
import { beatAt, clockAt, locate, type Clock, type Layout, type Step } from './timeline';

export interface SceneProps {
  c: Clock;
  /** Wide drawing (1600×900: projector, computer) or tall (720×1000: a phone held upright). */
  wide: boolean;
  W: number;
  H: number;
}
export interface TutorialTheme {
  /** Page behind the drawing. */
  bg: string;
  panel: string;
  line: string;
  ink: string;
  dim: string;
  accent: string;
  /** Text on the accent colour. */
  onAccent: string;
  /** Titles and buttons. */
  font: string;
}
export interface TutorialProps {
  steps: readonly Step[];
  Scene: ComponentType<SceneProps>;
  theme: TutorialTheme;
  title: ReactNode;
  /** Accessible name of the layer. */
  label: string;
  className?: string;
  onClose: () => void;
}

const WIDE = { W: 1600, H: 900 }, TALL = { W: 720, H: 1000 };
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Tutorial({ steps, Scene, theme, title, label, className, onClose }: TutorialProps) {
  const lang = useGameLang();
  const engine = useMemo(() => new TutorialEngine(steps), [steps]);
  const snap = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const dialog = useRef<HTMLDialogElement>(null);
  const [, redraw] = useState(0);
  const close = useRef(onClose);
  close.current = onClose;

  // A modal <dialog> sits above everything, a game in full screen included.
  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    engine.play(); // pressing "Show tutorial" is the tap that lets sound start
    return () => { engine.dispose(); if (d?.open) d.close(); };
  }, [engine]);

  // One redraw per frame while it plays; the position itself lives in the engine.
  useEffect(() => {
    if (snap.status !== 'playing') return;
    let id = requestAnimationFrame(function loop() {
      engine.frame();
      redraw((n) => (n + 1) % 1e6);
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, [engine, snap.status]);

  const time = engine.time();
  const l = snap.layout;
  const { i } = locate(l, time);
  const step = steps[i]!;
  const live = snap.status === 'playing' || snap.status === 'loading';
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const c = clockAt(steps, l, time, reduced);
  // the phrase that sounds: its words light up as they are said, and the picture leans in on the exciting ones
  const beat = beatAt(l, i, time), said = l.beats[i]![beat]!;
  const punch = !reduced && step.beats[beat]!.mood === 'hype' ? bump((time - said.at) / 0.55) : 0;

  const onKey = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const onButton = (e.target as HTMLElement).tagName === 'BUTTON';
    if (e.key === ' ' && onButton) return; // the button answers by itself
    const act: Record<string, () => void> = {
      ' ': () => engine.toggle(), k: () => engine.toggle(), r: () => engine.restart(), Home: () => engine.seek(0),
      ArrowLeft: () => engine.seek(engine.time() - 5), ArrowRight: () => engine.seek(engine.time() + 5),
    };
    const f = act[e.key];
    if (f) { e.preventDefault(); e.stopPropagation(); f(); }
  };

  const vars = {
    '--tu-panel': theme.panel, '--tu-line': theme.line, '--tu-ink': theme.ink, '--tu-dim': theme.dim, '--tu-accent': theme.accent, '--tu-on': theme.onAccent, '--tu-font': theme.font,
    background: theme.bg, color: theme.ink,
  } as CSSProperties;

  return createPortal(
    <dialog ref={dialog} aria-label={label} data-testid="tutorial" data-status={snap.status} data-step={step.id} onKeyDown={onKey} onCancel={(e) => { e.preventDefault(); close.current(); }}
      className={cn('tu fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 p-0 outline-none', className)} style={vars}>
      <style>{CSS}</style>
      <div className="flex h-full flex-col" data-paused={live ? undefined : ''}>
        <header className="flex shrink-0 items-center gap-3 px-3 pt-3 md:px-6 md:pt-4">
          <div className="min-w-0 flex-1">{title}</div>
          <button type="button" className="tu-btn" onClick={() => close.current()} data-testid="tutorial-close"><X size={20} strokeWidth={3} /> <span>{tr('Close', 'Cerrar')}</span></button>
        </header>
        <Stage zoom={1 + 0.022 * punch}>{(size) => <Scene c={c} {...size} />}</Stage>
        <div className="shrink-0 px-3 pb-3 md:px-6 md:pb-5">
          <div className="mx-auto max-w-[1500px]">
            {/* every phrase shares one place: the longest one sets the height, so the drawing never jumps */}
            <div className="tu-cap">
              {steps.map((s, si) => s.beats.map((b, bi) => {
                const on = si === i && bi === beat, text = lang === 'es' ? b.es : b.say;
                return on ? <Caption key={`${s.id}${bi}`} text={text} t={reduced ? 9 : time - said.at} dur={said.dur} />
                  : <p key={`${s.id}${bi}`} aria-hidden className="invisible">{text}</p>;
              }))}
            </div>
            <div className="tu-panel">
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" className="tu-btn" onClick={() => engine.restart()} data-testid="tutorial-restart"><RotateCcw size={20} strokeWidth={3} /> <span>{tr('Restart', 'Reiniciar')}</span></button>
                <button type="button" autoFocus className="tu-play" onClick={() => engine.toggle()} data-testid="tutorial-play" aria-label={live ? tr('Pause', 'Pausar') : tr('Play', 'Reproducir')}>
                  {snap.status === 'loading' ? <Loader2 size={28} strokeWidth={3} className="animate-spin" /> : live ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="translate-x-[2px]" />}
                </button>
              </div>
              <Bar steps={steps} l={l} time={time} index={i} onStart={() => engine.scrubStart()} onMove={(s) => engine.seek(s)} onEnd={() => engine.scrubEnd()} />
              <span className="tu-time" data-testid="tutorial-time">{mmss(time)} / {mmss(l.total)}</span>
            </div>
            <div className="tu-note" role="status">
              {snap.status === 'loading' ? tr(`Getting ${NARRATOR.name}’s voice ready… ${snap.ready} of ${snap.count}`, `Preparando la voz de ${NARRATOR.name}… ${snap.ready} de ${snap.count}`)
                : snap.silent ? <><VolumeX size={16} className="inline" /> {tr(`${NARRATOR.name}’s voice is not available right now, so follow the captions. It needs internet and a signed-in account.`, `La voz de ${NARRATOR.name} no está disponible ahora: sigue los subtítulos. Necesita internet y una sesión iniciada.`)}</>
                : tr(`Voice: ${NARRATOR.name} (Microsoft)`, `Voz: ${NARRATOR.name} (Microsoft)`)}
            </div>
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

/** The phrase of the moment: it pops in, and each word lights up when the narrator gets to it (by its share of letters). */
function Caption({ text, t, dur }: { text: string; t: number; dur: number }) {
  const words = text.split(' '), full = text.length + 1, k = t / Math.max(0.3, dur * 0.94);
  let before = 0;
  return (
    <p data-testid="tutorial-caption" style={{ transform: `scale(${0.9 + 0.1 * easeBack(clamp01(t / 0.24))})` }}>
      {words.map((w, i) => {
        const at = before / full;
        before += w.length + 1;
        return <span key={i} style={{ opacity: 0.5 + 0.5 * clamp01((k - at) * dur * 9 + 0.6) }}>{w}{i < words.length - 1 ? ' ' : ''}</span>;
      })}
    </p>
  );
}

/** Scales the fixed-size drawing to the space there is, wide or tall. `zoom` is the camera's. */
function Stage({ zoom, children }: { zoom: number; children: (s: { wide: boolean; W: number; H: number }) => ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const wide = !size || size.w / size.h > 1.05;
  const { W, H } = wide ? WIDE : TALL;
  const k = size ? Math.min(size.w / W, size.h / H) : 0;
  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-hidden" data-testid="tutorial-stage">
      {size && k > 0 && (
        <div inert aria-hidden className="absolute top-0 left-0 origin-top-left overflow-hidden select-none" style={{ width: W, height: H, transform: `translate(${(size.w - W * k) / 2}px, ${(size.h - H * k) / 2}px) scale(${k})` }}>
          <div className="absolute inset-0" style={{ transform: zoom === 1 ? undefined : `scale(${zoom})` }}>{children({ wide, W, H })}</div>
        </div>
      )}
    </div>
  );
}

/** The bar: drag it (or tap it, or use ← →) to go forward or back. Its cuts are the tutorial's steps. */
function Bar({ steps, l, time, index, onStart, onMove, onEnd }: { steps: readonly Step[]; l: Layout; time: number; index: number; onStart: () => void; onMove: (s: number) => void; onEnd: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const secAt = useCallback((x: number) => {
    const r = track.current?.getBoundingClientRect();
    return r?.width ? Math.max(0, Math.min(1, (x - r.left) / r.width)) * l.total : 0;
  }, [l.total]);
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    setDrag(true); onStart(); onMove(secAt(e.clientX));
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = secAt(e.clientX);
    if (e.pointerType === 'mouse' || drag) setHover(s);
    if (drag) onMove(s);
  };
  const up = () => { if (!drag) return; setDrag(false); setHover(null); onEnd(); };
  const tip = drag ? time : hover;
  const pct = (s: number) => `${(l.total ? s / l.total : 0) * 100}%`;
  return (
    <div role="slider" tabIndex={0} aria-label={tr('Tutorial position', 'Posición del tutorial')} aria-valuemin={0} aria-valuemax={Math.round(l.total)} aria-valuenow={Math.round(time)} aria-valuetext={`${mmss(time)} · ${tx(steps[index]!.title)}`}
      className={cn('tu-bar', drag && 'is-drag')} data-testid="tutorial-bar" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => !drag && setHover(null)}>
      <div ref={track} className="tu-track">
        {steps.map((s, i) => {
          const k = Math.max(0, Math.min(1, (time - l.start[i]!) / l.len[i]!));
          return <span key={s.id} className="tu-seg" style={{ width: pct(l.len[i]!) }}><i style={{ transform: `scaleX(${k})` }} /></span>;
        })}
      </div>
      <span className="tu-knob" style={{ left: pct(time) }} />
      {tip !== null && <span className="tu-tip" style={{ left: `clamp(80px, ${pct(tip)}, calc(100% - 80px))` }}>{tx(steps[locate(l, tip).i]!.title)} · {mmss(tip)}</span>}
    </div>
  );
}

const CSS = `
.tu::backdrop{background:#000}
.tu:not([open]){display:none}
.tu [data-paused] *,.tu [data-paused]{animation-play-state:paused}
.tu-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;height:48px;padding:0 18px;border-radius:14px;border:2px solid var(--tu-line);background:var(--tu-panel);color:var(--tu-ink);font:700 16px var(--tu-font);white-space:nowrap;cursor:pointer}
.tu-btn:hover{border-color:var(--tu-accent)}
.tu-play{display:grid;place-items:center;width:60px;height:60px;border-radius:50%;background:var(--tu-accent);color:var(--tu-on);cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,.35);transition:transform .12s}
.tu-play:active{transform:scale(.94)}
.tu-btn:focus-visible,.tu-play:focus-visible,.tu-bar:focus-visible{outline:3px solid var(--tu-accent);outline-offset:3px}
.tu-cap{display:grid;margin:0 auto 10px;max-width:1380px;text-align:center;text-wrap:balance;font-family:Inter,system-ui,sans-serif;font-weight:700;font-size:clamp(17px,2.1vw,36px);line-height:1.24;color:var(--tu-ink);text-shadow:0 2px 10px rgba(0,0,0,.55)}
.tu-cap p{grid-area:1/1;align-self:center;margin:0}
.tu-panel{display:flex;align-items:center;gap:20px;padding:12px 20px;border-radius:22px;border:2px solid var(--tu-line);background:var(--tu-panel)}
.tu-time{flex:none;min-width:92px;text-align:right;font:700 18px Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:var(--tu-ink)}
.tu-note{margin-top:8px;min-height:18px;text-align:center;font:600 13px/18px Inter,system-ui,sans-serif;color:var(--tu-dim)}
.tu-bar{position:relative;flex:1;min-width:0;height:44px;display:flex;align-items:center;cursor:pointer;touch-action:none;border-radius:12px;user-select:none;-webkit-user-select:none}
.tu-track{display:flex;width:100%;height:12px}
/* the divider lives inside each segment: segment, knob and voice share one scale */
.tu-seg{position:relative;flex:none;border-right:4px solid transparent;background-clip:padding-box !important;border-radius:4px;overflow:hidden;background:color-mix(in srgb,var(--tu-ink) 22%,transparent)}
.tu-seg:first-child{border-radius:8px 4px 4px 8px}.tu-seg:last-child{border-right-width:0;border-radius:4px 8px 8px 4px}
.tu-seg i{position:absolute;inset:0;background:var(--tu-accent);transform-origin:0 50%}
.tu-knob{position:absolute;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:#fff;border:5px solid var(--tu-accent);box-shadow:0 3px 10px rgba(0,0,0,.45)}
.tu-bar.is-drag .tu-knob{transform:scale(1.2)}
.tu-tip{position:absolute;bottom:42px;transform:translateX(-50%);padding:6px 12px;border-radius:10px;background:#fff;color:#14120c;font:700 14px Inter,system-ui,sans-serif;white-space:nowrap;pointer-events:none;box-shadow:0 6px 18px rgba(0,0,0,.4)}
@media (max-width:760px){
.tu-panel{flex-wrap:wrap;gap:4px 12px;padding:8px 14px 10px;border-radius:18px}
.tu-bar{order:-1;flex:1 1 100%}
.tu-panel>div:first-child{flex:1}
.tu-play{width:52px;height:52px}
.tu-btn{height:44px;padding:0 14px;font-size:14px}
.tu-cap{font-size:clamp(15px,4.2vw,20px);margin-bottom:8px}
.tu-note{font-size:12px;line-height:16px;margin-top:6px}
}
@media (max-height:520px) and (min-width:761px){
.tu-cap{font-size:16px;margin-bottom:4px}
.tu-panel{padding:2px 14px}.tu-play{width:44px;height:44px}.tu-btn{height:40px}.tu-note{display:none}
}
`;
