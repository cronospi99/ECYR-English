import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, X } from 'lucide-react';
import { ink, tint } from '@/lib/color';
import { themeById } from '@/lib/thread/central/themes';
import type { CentralLesson } from '@/lib/thread/central/types';
import { anchorColor } from '../ui';
import { Rich, seatName } from './CentralView';

type Slide =
  | { type: 'cover' }
  | { type: 'hook' }
  | { type: 'scene'; i: number }
  | { type: 'relay' }
  | { type: 'ask' }
  | { type: 'mission' }
  | { type: 'close' };

const CSS = `.cp-big *{overflow-wrap:anywhere}`;

/** Proyección de la clase mezclada: una escena por pantalla, letra grande, ←/→, A = respuestas, Esc = salir. */
export function CentralPresent({ lesson: l, onClose }: { lesson: CentralLesson; onClose: () => void }) {
  const slides = useMemo<Slide[]>(() => [{ type: 'cover' }, { type: 'hook' }, ...l.scenes.map((_, i) => ({ type: 'scene' as const, i })), { type: 'relay' }, { type: 'ask' }, { type: 'mission' }, { type: 'close' }], [l.scenes]);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const theme = themeById(l.themeId);
  const color = (id: string | null | undefined) => {
    const k = l.seats.findIndex((s) => s.id === id);
    return k >= 0 ? anchorColor(k) : 'var(--blue)';
  };
  const go = useCallback((d: number) => setI((x) => Math.max(0, Math.min(slides.length - 1, x + d))), [slides.length]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') (e.preventDefault(), go(1));
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') (e.preventDefault(), go(-1));
      else if (e.key === 'Escape') onClose();
      else if (e.key === 'a' || e.key === 'A') setAnswers((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);
  useEffect(() => {
    rootRef.current?.focus();
    void rootRef.current?.requestFullscreen?.().catch(() => undefined);
    return () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const slide = slides[Math.min(i, slides.length - 1)]!;
  const sc = slide.type === 'scene' ? l.scenes[slide.i] : undefined;
  const accent = sc?.seatId ? color(sc.seatId) : 'var(--blue)';
  const ans = (t: string | undefined) => (answers && t ? <span className="mt-3 block text-[0.8em]" style={{ color: ink('var(--green)', 70) }}>{t}</span> : null);
  const title =
    slide.type === 'cover' ? `${theme?.emoji ?? ''} ${l.title}` : slide.type === 'hook' ? 'La pregunta central' : sc ? sc.title : slide.type === 'relay' ? 'Cadena · Ronda 1' : slide.type === 'ask' ? 'Cadena · Ronda 2' : slide.type === 'mission' ? `Misión: ${l.mission.title}` : 'Cierre';

  return (
    <div ref={rootRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Proyectar la clase" className="bg-bg fixed inset-0 z-[100] flex flex-col outline-none" style={{ color: 'var(--label)' }}>
      <style>{CSS}</style>
      <header className="flex items-center gap-3 border-b px-4 py-2" style={{ borderColor: tint(accent, 40), background: tint(accent, 12) }}>
        <div className="min-w-0 flex-1 truncate text-[18px] font-bold" aria-live="polite">{title}</div>
        <button type="button" onClick={() => setAnswers(!answers)} aria-pressed={answers} aria-label="Mostrar respuestas (A)" className="bg-fill-2 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[16px]">
          {answers ? <Eye size={16} /> : <EyeOff size={16} />} Respuestas
        </button>
        <span className="text-label-2 text-[16px] tabular-nums">{Math.min(i, slides.length - 1) + 1} / {slides.length}</span>
        <button type="button" onClick={onClose} aria-label="Salir (Esc)" className="bg-fill-2 inline-flex h-9 w-9 items-center justify-center rounded-full"><X size={18} /></button>
      </header>

      <main className="cp-big min-h-0 flex-1 overflow-y-auto px-6 py-8 sm:px-14" lang="en">
        {slide.type === 'cover' && (
          <div className="mx-auto flex h-full max-w-5xl flex-col justify-center" style={{ fontSize: 34 }}>
            <div aria-hidden style={{ fontSize: 80 }}>{theme?.emoji}</div>
            <h1 className="mt-2 leading-tight font-bold" style={{ fontSize: 56 }}>{l.title}</h1>
            <p className="text-label-2 mt-4 leading-snug">{l.premise_en}</p>
            <p className="mt-8 leading-tight font-bold" style={{ fontSize: 50, color: ink('var(--blue)', 75) }}>“{l.phrase}”</p>
          </div>
        )}
        {slide.type === 'hook' && (
          <div className="mx-auto flex h-full max-w-5xl flex-col justify-center" style={{ fontSize: 30 }}>
            <p className="leading-tight font-bold" style={{ fontSize: 58 }}>{l.question}</p>
            <ul className="mt-8 space-y-3">
              {l.seats.map((s, k) => (
                <li key={s.id}>
                  <b style={{ color: ink(anchorColor(k)) }}>{seatName(l, s)}:</b> {answers ? l.hookAnswers[s.id] : <span className="text-label-3">…</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {sc && (
          <div className="mx-auto flex h-full max-w-5xl flex-col justify-center" style={{ fontSize: 40 }}>
            <p className="leading-snug"><Rich text={sc.text} color={sc.seatId ? accent : undefined} /></p>
            {sc.everyone && (
              <p className="mt-10 font-bold" style={{ fontSize: 34 }}>
                {sc.everyone.q}
                {ans(sc.everyone.a)}
              </p>
            )}
          </div>
        )}
        {(slide.type === 'relay' || slide.type === 'ask') && (
          <ol className="mx-auto max-w-5xl space-y-5" style={{ fontSize: 28 }}>
            {l.chain.filter((c) => c.kind === slide.type).map((c, k) => (
              <li key={k}>
                <b style={{ color: ink(color(c.fromId)) }}>{c.from}{c.to ? ` → ${c.to}` : ''}:</b> {c.line}
                {slide.type === 'ask' && ans(c.answer)}
              </li>
            ))}
          </ol>
        )}
        {slide.type === 'mission' && (
          <div className="mx-auto max-w-5xl" style={{ fontSize: 30 }}>
            <p className="font-bold" style={{ fontSize: 48 }}>{l.mission.title}</p>
            <ul className="mt-6 space-y-3">
              {l.routes.map((r) => {
                const s = l.seats.find((x) => x.id === r.seatId);
                return s ? <li key={r.seatId}><b style={{ color: ink(color(r.seatId)) }}>{seatName(l, s)}:</b> {r.mission_en}</li> : null;
              })}
            </ul>
          </div>
        )}
        {slide.type === 'close' && (
          <div className="mx-auto max-w-5xl" style={{ fontSize: 30 }}>
            <p className="leading-tight font-bold" style={{ fontSize: 52 }}>{l.question}</p>
            <ul className="mt-6 space-y-3">
              {l.seats.map((s, k) => (
                <li key={s.id}><b style={{ color: ink(anchorColor(k)) }}>{seatName(l, s)}:</b> {answers ? l.closing.lines[s.id] : <span className="text-label-3">…</span>}</li>
              ))}
            </ul>
          </div>
        )}
      </main>

      <footer className="flex items-center justify-between gap-3 border-t px-4 py-2" style={{ borderColor: 'var(--separator)' }}>
        <button type="button" onClick={() => go(-1)} disabled={i === 0} aria-label="Anterior (←)" className="bg-fill-2 inline-flex h-11 items-center gap-1 rounded-full px-4 text-[16px] font-semibold disabled:opacity-40"><ChevronLeft size={18} /> Anterior</button>
        <div className="no-scrollbar hidden flex-1 justify-center gap-1 overflow-x-auto sm:flex" aria-hidden>
          {slides.map((_, k) => <span key={k} className="h-2 w-2 shrink-0 rounded-full" style={{ background: k === i ? ink(accent, 90) : 'var(--fill)' }} />)}
        </div>
        <button type="button" onClick={() => go(1)} disabled={i >= slides.length - 1} aria-label="Siguiente (→)" className="inline-flex h-11 items-center gap-1 rounded-full px-4 text-[16px] font-semibold text-white disabled:opacity-40" style={{ background: ink(accent, 85) }}>Siguiente <ChevronRight size={18} /></button>
      </footer>
    </div>
  );
}
