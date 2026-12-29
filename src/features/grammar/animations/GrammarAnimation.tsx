/**
 * "Grammar in motion": a grammar point played as a short narrated animation,
 * built from its visual explainer (src/content/generated/explainers-<level>.json).
 * Scenes: what it is for → the formula building itself block by block → the
 * second pattern → the timeline → Spanish vs English → the classic mistake
 * being corrected → one trick. A Colombian voice narrates in Spanish and the
 * learner's own English voice reads the examples; captions are always on.
 * Works muted, step by step, with the keyboard, and with reduced motion.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { ArrowDown, Check, ChevronLeft, ChevronRight, Lightbulb, Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { speak, speakSpanish, stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import { deep, ink } from '@/lib/color';
import { cn } from '@/lib/cn';
import type { CefrLevel } from '@/content/types';
import { ROLE, TL_TEXT, Timeline, type Chip, type Explainer } from '@/features/learn/unit/Explainer';

type Line = { lang: 'es' | 'en'; text: string };
type SceneKind = 'intro' | 'formula' | 'formula2' | 'timeline' | 'compare' | 'mistake' | 'tip';
interface Scene {
  kind: SceneKind;
  label: string;
  lines: Line[];
}

/** The scenes a given explainer can fill (missing parts are skipped). */
export function scenesOf(e: Explainer): Scene[] {
  const out: Scene[] = [{ kind: 'intro', label: 'La idea', lines: [{ lang: 'es', text: e.purpose_es }, { lang: 'es', text: e.idea_es }] }];
  out.push({ kind: 'formula', label: 'La fórmula', lines: [{ lang: 'en', text: e.example.en }] });
  if (e.formula2) out.push({ kind: 'formula2', label: e.formula2.title_es, lines: [{ lang: 'en', text: e.formula2.example.en }] });
  if (e.timeline && e.timeline.type !== 'none')
    out.push({ kind: 'timeline', label: 'En el tiempo', lines: [{ lang: 'es', text: e.timeline.label_es || TL_TEXT[e.timeline.type] }] });
  if (e.compare) out.push({ kind: 'compare', label: 'Español → inglés', lines: [{ lang: 'es', text: e.compare.es }, { lang: 'en', text: e.compare.en }, { lang: 'es', text: e.compare.note_es }] });
  if (e.mistake) out.push({ kind: 'mistake', label: 'El error típico', lines: [{ lang: 'es', text: e.mistake.why_es }, { lang: 'en', text: e.mistake.right }] });
  if (e.tip_es) out.push({ kind: 'tip', label: 'El truco', lines: [{ lang: 'es', text: e.tip_es.replace(/^truco:\s*/i, '') }] });
  return out;
}

/** Rough reading time of a caption, for muted playback and as a safety net if a voice never ends. */
const readMs = (t: string) => Math.max(1800, t.length * 62);
const CHIP_MS = 560;

/** Plays the lines one after another; returns a function that cancels them. */
function narrate(lines: Line[], muted: boolean, onLine: (i: number) => void, onDone: () => void): () => void {
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const step = (i: number) => {
    if (cancelled) return;
    if (i >= lines.length) return onDone();
    onLine(i);
    const l = lines[i]!;
    let moved = false;
    const next = () => {
      if (moved || cancelled) return;
      moved = true;
      clearTimeout(timer);
      timer = setTimeout(() => step(i + 1), 380);
    };
    if (muted) {
      timer = setTimeout(next, readMs(l.text));
      return;
    }
    // Voices end with onEnd; if one never does (no voice on this device), move on after a generous wait.
    timer = setTimeout(next, readMs(l.text) * 2.4 + 2500);
    if (l.lang === 'es') speakSpanish(l.text, { onEnd: next });
    else speak(l.text, { onEnd: next });
  };
  step(0);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    stopSpeaking();
  };
}

export function GrammarAnimation({
  e,
  title,
  level,
  color,
  pointKey,
  onClose,
}: {
  e: Explainer;
  title: string;
  level?: CefrLevel;
  color: string;
  /** "A1-3-2": recorded with the XP so assignments of this module tick off. */
  pointKey: string;
  onClose: () => void;
}) {
  const reduce = !!useReducedMotion();
  const scenes = useMemo(() => scenesOf(e), [e]);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [line, setLine] = useState(-1);
  /** How far the current scene has got: chips shown, mistake crossed out, etc. */
  const [beat, setBeat] = useState(0);
  /** Bumped to replay the current scene from its start. */
  const [run, setRun] = useState(0);
  const awarded = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const scene = scenes[index]!;

  const parts = scene.kind === 'formula' ? e.formula : scene.kind === 'formula2' ? (e.formula2?.parts ?? []) : [];
  const chipCount = parts.filter((p) => p.role !== 'end').length;
  /** Beats a scene shows before its narration starts (formula chips appear one by one; the mistake is struck out). */
  const preBeats = scene.kind === 'formula' || scene.kind === 'formula2' ? chipCount : scene.kind === 'mistake' ? 2 : 0;

  const finish = useCallback(() => {
    setDone(true);
    setPlaying(false);
    if (!awarded.current) {
      awarded.current = true;
      useProgress.getState().award({ kind: 'topic', title: `Grammar in motion · ${title}`, skill: 'grammar', xp: 5, score: 100, level, ref: `grammar:animations:${pointKey}` });
    }
  }, [level, pointKey, title]);

  const go = useCallback(
    (to: number) => {
      stopSpeaking();
      setDone(false);
      setLine(-1);
      setBeat(0);
      if (to >= scenes.length) return finish();
      setIndex(Math.max(0, to));
      setRun((r) => r + 1);
    },
    [finish, scenes.length],
  );

  // The scene's own clock: first its beats, then its narration, then the next scene.
  useEffect(() => {
    if (done) return;
    if (!playing) {
      // Paused: show the whole scene so it can be read at leisure.
      setBeat(preBeats);
      return;
    }
    let cancel: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const startBeat = reduce ? preBeats : 0;
    setBeat(startBeat);
    const tick = (b: number) => {
      if (b < preBeats) {
        timer = setTimeout(() => {
          setBeat(b + 1);
          tick(b + 1);
        }, scene.kind === 'mistake' ? 900 : CHIP_MS);
        return;
      }
      cancel = narrate(scene.lines, muted, setLine, () => {
        timer = setTimeout(() => go(index + 1), 900);
      });
    };
    timer = setTimeout(() => tick(startBeat), reduce ? 150 : 450);
    return () => {
      clearTimeout(timer);
      cancel?.();
    };
    // `run` restarts the scene; muted/playing changes restart its narration too.
  }, [index, run, playing, muted, done, preBeats, reduce, scene, go]);

  useEffect(() => () => stopSpeaking(), []);

  // Keyboard: space plays/pauses, arrows move between scenes, Escape closes.
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
      else if (ev.key === ' ' || ev.key === 'k') {
        ev.preventDefault();
        if (done) restart();
        else setPlaying((p) => !p);
      } else if (ev.key === 'ArrowRight') go(index + 1);
      else if (ev.key === 'ArrowLeft') go(index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    dialogRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  function restart() {
    setPlaying(true);
    go(0);
  }

  const caption = done ? null : line >= 0 ? scene.lines[line] : null;
  const fade = reduce ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } } : { initial: { opacity: 0, y: 18, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -14, scale: 0.98 } };

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal
        aria-label={`Animación: ${title}`}
        tabIndex={-1}
        onClick={(ev) => ev.stopPropagation()}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="bg-bg relative flex h-[100dvh] w-full max-w-[880px] flex-col overflow-hidden outline-none sm:h-auto sm:max-h-[92dvh] sm:rounded-[28px] sm:shadow-[0_30px_80px_rgb(0_0_0/0.35)]"
      >
        {/* story-style progress */}
        <div className="flex gap-1 px-4 pt-[max(14px,env(safe-area-inset-top))] sm:pt-4" aria-hidden>
          {scenes.map((s, i) => (
            <button key={i} type="button" tabIndex={-1} onClick={() => go(i)} className="h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: 'var(--fill-2)' }}>
              <span
                className="block h-full rounded-full transition-[width] duration-500"
                style={{ width: done || i < index ? '100%' : i === index ? `${playing ? Math.max(12, ((line + 1) / (s.lines.length + 1)) * 100) : 100}%` : '0%', background: color }}
              />
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 px-4 pt-3 pb-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[22px]" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }} aria-hidden>
            {e.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-label-2 text-[11px] font-bold tracking-wide uppercase">
              Grammar in motion{level ? ` · ${level}` : ''} · {done ? 'Listo' : `${index + 1}/${scenes.length} ${scene.label}`}
            </div>
            <div className="truncate text-[16px] font-bold">{title}</div>
          </div>
          <button type="button" onClick={onClose} className="bg-fill-2 text-label-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        {/* stage */}
        <div
          className="relative mx-3 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-[22px] px-4 py-8 sm:mx-4 sm:min-h-[400px] sm:px-10"
          style={{
            background: `radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, ${color} 20%, transparent), transparent 60%), radial-gradient(110% 90% at 100% 100%, color-mix(in srgb, ${color} 13%, transparent), transparent 55%), var(--card)`,
            boxShadow: 'inset 0 0 0 1px var(--separator)',
          }}
          aria-live="polite"
        >
          {!reduce && <Orbs color={color} />}
          <AnimatePresence mode="wait">
            <motion.div key={done ? 'done' : `${index}-${run}`} {...fade} transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }} className="relative w-full">
              {done ? (
                <DoneScene e={e} color={color} onReplay={restart} onClose={onClose} />
              ) : (
                <SceneView scene={scene} e={e} color={color} beat={beat} parts={parts} reduce={reduce} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* captions */}
        <div className="flex min-h-[64px] items-center justify-center px-6 pt-3 text-center" aria-hidden={!caption}>
          <AnimatePresence mode="wait">
            {caption && (
              <motion.p
                key={`${index}-${line}`}
                initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className={cn('max-w-[640px] text-[15px] leading-snug text-pretty', caption.lang === 'en' ? 'font-semibold' : 'text-label-2')}
              >
                <span className="mr-1.5 align-middle text-[11px] font-bold tracking-wide uppercase" style={{ color: ink(color) }}>
                  {caption.lang === 'en' ? 'EN' : 'ES'}
                </span>
                {caption.text}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* controls */}
        <div className="flex items-center justify-center gap-2 px-4 pt-2 pb-[max(16px,env(safe-area-inset-bottom))] sm:pb-5">
          <CtrlButton label={muted ? 'Activar voz' : 'Silenciar'} onClick={() => setMuted((m) => !m)}>
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </CtrlButton>
          <CtrlButton label="Escena anterior" onClick={() => go(index - 1)} disabled={index === 0 && !done}>
            <ChevronLeft size={22} />
          </CtrlButton>
          <button
            type="button"
            onClick={() => (done ? restart() : setPlaying((p) => !p))}
            className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_8px_24px_rgb(0_0_0/0.18)] transition-transform active:scale-95"
            style={{ background: deep(color, 62) }}
            aria-label={done ? 'Ver otra vez' : playing ? 'Pausar' : 'Reproducir'}
          >
            {done ? <RotateCcw size={24} /> : playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}
          </button>
          <CtrlButton label="Escena siguiente" onClick={() => go(index + 1)} disabled={done}>
            <ChevronRight size={22} />
          </CtrlButton>
          <CtrlButton label="Desde el inicio" onClick={restart}>
            <RotateCcw size={19} />
          </CtrlButton>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

function CtrlButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="bg-fill-2 text-label flex h-11 w-11 items-center justify-center rounded-full transition-opacity disabled:opacity-35"
    >
      {children}
    </button>
  );
}

/** Two soft blurred lights drifting behind the stage. */
function Orbs({ color }: { color: string }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <motion.div
        className="absolute -top-16 -left-10 h-56 w-56 rounded-full blur-3xl"
        style={{ background: `color-mix(in srgb, ${color} 22%, transparent)` }}
        animate={{ x: [0, 40, 0], y: [0, 24, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-12 -bottom-20 h-64 w-64 rounded-full blur-3xl"
        style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}
        animate={{ x: [0, -36, 0], y: [0, -20, 0] }}
        transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

function SceneView({ scene, e, color, beat, parts, reduce }: { scene: Scene; e: Explainer; color: string; beat: number; parts: Chip[]; reduce: boolean }) {
  switch (scene.kind) {
    case 'intro':
      return (
        <div className="mx-auto max-w-[600px] text-center">
          <motion.div
            className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-[28px] text-[54px]"
            style={{ background: `color-mix(in srgb, ${color} 18%, var(--card))`, boxShadow: `0 18px 40px color-mix(in srgb, ${color} 25%, transparent)` }}
            initial={reduce ? false : { scale: 0.4, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 15 }}
            aria-hidden
          >
            {e.icon}
          </motion.div>
          <h3 className="text-[24px] leading-tight font-extrabold text-balance sm:text-[30px]">{e.purpose_es}</h3>
          <motion.p
            className="text-label-2 mt-3 text-[16px] leading-snug text-pretty sm:text-[18px]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            {e.idea_es}
          </motion.p>
        </div>
      );
    case 'formula':
      return <FormulaScene parts={parts} example={e.example} beat={beat} reduce={reduce} />;
    case 'formula2':
      return e.formula2 ? <FormulaScene parts={parts} example={e.formula2.example} beat={beat} reduce={reduce} title={e.formula2.title_es} /> : null;
    case 'timeline':
      return e.timeline && e.timeline.type !== 'none' ? (
        <div className="mx-auto max-w-[560px] [&_svg]:max-w-none">
          <Timeline type={e.timeline.type} label={e.timeline.label_es} color={color} />
        </div>
      ) : null;
    case 'compare':
      return e.compare ? (
        <div className="mx-auto flex max-w-[600px] flex-col items-center gap-3 text-center">
          <motion.div className="bg-fill-2 rounded-[18px] px-5 py-3 text-[18px] sm:text-[22px]" initial={reduce ? false : { opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }}>
            <span className="mr-2" aria-hidden>🇨🇴</span>
            {e.compare.es}
          </motion.div>
          <motion.span initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="text-label-3" aria-hidden>
            <ArrowDown size={26} />
          </motion.span>
          <motion.div
            className="rounded-[18px] px-5 py-3 text-[20px] font-bold sm:text-[26px]"
            style={{ background: `color-mix(in srgb, ${color} 15%, transparent)`, color: ink(color) }}
            initial={reduce ? false : { opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.8 }}
          >
            <span className="mr-2" aria-hidden>🇬🇧</span>
            {e.compare.en}
          </motion.div>
          <motion.p className="text-label-2 mt-2 max-w-[520px] text-[15px] leading-snug" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }}>
            {e.compare.note_es}
          </motion.p>
        </div>
      ) : null;
    case 'mistake':
      return e.mistake ? <MistakeScene m={e.mistake} beat={beat} reduce={reduce} /> : null;
    case 'tip':
      return e.tip_es ? (
        <div className="mx-auto max-w-[560px] text-center">
          <motion.div
            className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full"
            style={{ background: 'color-mix(in srgb, var(--yellow) 22%, transparent)' }}
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: [0, 1.15, 1] }}
            transition={{ duration: 0.6 }}
            aria-hidden
          >
            <Lightbulb size={38} style={{ color: 'color-mix(in srgb, var(--yellow) 60%, var(--label))' }} />
          </motion.div>
          <div className="text-label-2 mb-1 text-[12px] font-bold tracking-wide uppercase">Truco</div>
          <p className="text-[20px] leading-snug font-bold text-balance sm:text-[24px]">{e.tip_es.replace(/^truco:\s*/i, '')}</p>
        </div>
      ) : null;
  }
}

/** The formula builds itself: each block drops in with its Spanish role on top, then the sentence is read. */
function FormulaScene({ parts, example, beat, reduce, title }: { parts: Chip[]; example: { en: string; es: string }; beat: number; reduce: boolean; title?: string }) {
  const chips = parts.filter((p) => p.role !== 'end');
  const all = beat >= chips.length;
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="text-label-2 mb-4 text-center text-[12px] font-bold tracking-wide uppercase">{title ?? 'Formula'}</div>
      <div className="flex flex-wrap items-end justify-center gap-x-1.5 gap-y-3">
        {chips.map((c, i) => {
          const col = ROLE[c.role] ?? 'var(--blue)';
          const shown = i < beat;
          return (
            <motion.div
              key={i}
              className="flex flex-col items-center"
              initial={false}
              animate={shown ? { opacity: 1, y: 0, scale: 1 } : { opacity: reduce ? 0 : 0.0, y: reduce ? 0 : -26, scale: reduce ? 1 : 0.85 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              aria-hidden={!shown}
            >
              <span className="w-full rounded-t-[12px] px-3 pt-1 pb-0.5 text-center text-[11px] font-bold tracking-wide whitespace-nowrap text-white uppercase" style={{ background: deep(col, 58) }}>
                {c.label_es}
              </span>
              <span
                className="w-full rounded-b-[12px] px-3.5 py-2 text-center text-[19px] leading-tight font-extrabold whitespace-nowrap sm:text-[24px]"
                style={{ color: ink(col), background: `color-mix(in srgb, ${col} 15%, var(--card))`, boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${col} 45%, transparent)` }}
              >
                {c.en}
              </span>
            </motion.div>
          );
        })}
      </div>
      <motion.div className="mt-7 text-center" initial={false} animate={{ opacity: all ? 1 : 0, y: all || reduce ? 0 : 10 }} transition={{ duration: 0.4 }}>
        <div className="text-[20px] leading-snug font-bold sm:text-[24px]">{example.en}</div>
        <div className="text-label-2 mt-1 text-[15px] sm:text-[16px]">{example.es}</div>
      </motion.div>
    </div>
  );
}

/** The wrong sentence appears, a red line strikes it out and the right one slides in under it. */
function MistakeScene({ m, beat, reduce }: { m: NonNullable<Explainer['mistake']>; beat: number; reduce: boolean }) {
  return (
    <div className="mx-auto flex max-w-[620px] flex-col items-center gap-4 text-center">
      <div className="text-ink-orange text-[12px] font-bold tracking-wide uppercase">Error típico</div>
      <div className="relative inline-flex items-center gap-2 px-2">
        <X size={24} className="text-ink-red shrink-0" aria-hidden />
        <span className="text-label-2 relative text-[20px] sm:text-[24px]">
          {m.wrong}
          <motion.span
            className="absolute top-1/2 left-0 h-[3px] w-full origin-left rounded-full"
            style={{ background: 'var(--red)' }}
            initial={false}
            animate={{ scaleX: beat >= 1 ? 1 : 0 }}
            transition={{ duration: reduce ? 0 : 0.45, ease: 'easeOut' }}
            aria-hidden
          />
        </span>
      </div>
      <motion.div
        className="inline-flex items-center gap-2 rounded-[18px] px-5 py-3"
        style={{ background: 'color-mix(in srgb, var(--green) 14%, transparent)' }}
        initial={false}
        animate={{ opacity: beat >= 2 ? 1 : 0, y: beat >= 2 || reduce ? 0 : 14 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      >
        <Check size={24} className="text-ink-green shrink-0" aria-hidden />
        <span className="text-[21px] font-bold sm:text-[26px]">{m.right}</span>
      </motion.div>
      <motion.p className="text-label-2 max-w-[520px] text-[15px] leading-snug" initial={false} animate={{ opacity: beat >= 2 ? 1 : 0 }} transition={{ delay: 0.3 }}>
        {m.why_es}
      </motion.p>
    </div>
  );
}

function DoneScene({ e, color, onReplay, onClose }: { e: Explainer; color: string; onReplay: () => void; onClose: () => void }) {
  return (
    <div className="mx-auto max-w-[520px] text-center">
      <motion.div
        className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full text-white"
        style={{ background: deep('var(--green)', 60) }}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 14 }}
        aria-hidden
      >
        <Check size={40} strokeWidth={3} />
      </motion.div>
      <h3 className="text-[24px] font-extrabold">¡Listo! +5 XP</h3>
      <p className="text-label-2 mt-2 text-[15px]">Repite la frase en voz alta: {e.example.en}</p>
      <div className="mt-5 flex justify-center gap-2">
        <button type="button" onClick={onReplay} className="bg-fill-2 h-11 rounded-full px-5 text-[15px] font-semibold">
          Ver otra vez
        </button>
        <button type="button" onClick={onClose} className="h-11 rounded-full px-5 text-[15px] font-semibold text-white" style={{ background: deep(color, 62) }}>
          Seguir
        </button>
      </div>
    </div>
  );
}
