import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { motion } from 'motion/react';
import { Check, SpellCheck, Undo2, Volume2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { canSpeak, getSpeechState, speak, stopSpeaking, subscribeSpeech } from '@/lib/speech';
import { segments } from '@/lib/highlights';
import { applyCorrection, clearCorrections, hasCorrections, speakable, trimRange, wordsOf } from './correction';
import { useSettings } from '@/store/settings';
import { Spinner } from '@/components/ui/Misc';
import { Button } from '@/components/ui/Button';
import { CardText } from './RichText';

export function CorrectPanel({ text, max, onSave, onCancel }: { text: string; max: number; onSave: (next: string) => void; onCancel: () => void }) {
  const words = useMemo(() => wordsOf(text), [text]);
  const plain = useMemo(() => segments(text).map((g) => g.text).join(''), [text]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [fix, setFix] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const sel = anchor === null ? null : ([Math.min(anchor, end ?? anchor), Math.max(anchor, end ?? anchor)] as const);
  const range = useMemo(() => {
    if (!sel) return null;
    const ws = words.slice(sel[0], sel[1] + 1);
    if (ws.some((w) => w.locked)) return null;
    const [a, b] = trimRange(plain, ws[0]!.a, ws[ws.length - 1]!.b);
    return b > a ? { a, b } : null;
  }, [sel, words, plain]);

  useEffect(() => {
    if (range) setFix(plain.slice(range.a, range.b));
  }, [range?.a, range?.b, plain]); // eslint-disable-line react-hooks/exhaustive-deps

  const next = range && fix.trim() && fix.trim() !== plain.slice(range.a, range.b) ? applyCorrection(text, range.a, range.b, fix) : null;
  const tooLong = !!next && next.length > max;
  const corrected = hasCorrections(text);

  const tap = (i: number) => {
    if (words[i]!.locked) return;
    if (anchor === null || end !== null) {
      setAnchor(i);
      setEnd(null);
    } else if (i === anchor) {
      setEnd(i);
    } else {
      // The range may not cross a correction already made.
      const [lo, hi] = [Math.min(anchor, i), Math.max(anchor, i)];
      if (words.slice(lo, hi + 1).some((w) => w.locked)) {
        setAnchor(i);
        setEnd(null);
        return;
      }
      setEnd(i);
    }
    window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border-separator flex flex-col gap-4 rounded-[22px] border p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[color-mix(in_srgb,var(--green)_16%,transparent)] text-[var(--green-ink)]">
          <SpellCheck size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-label text-[15px] font-semibold">Correct this card</p>
          <p className="text-label-2 text-[13px]">Tap the mistake. For several words, tap the first and then the last.</p>
        </div>
        <button type="button" aria-label="Close" onClick={onCancel} className="text-label-2 hover:bg-fill-2 -mr-1 flex h-8 w-8 items-center justify-center rounded-full">
          <X size={18} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Words of the card">
        {words.map((w, i) => {
          const on = !!sel && i >= sel[0] && i <= sel[1];
          return (
            <button
              key={`${w.a}-${i}`}
              type="button"
              disabled={w.locked}
              aria-pressed={on}
              onClick={() => tap(i)}
              className={cn(
                'h-9 rounded-[10px] px-2.5 text-[15px] font-medium transition-[background-color,color,transform] duration-150 active:scale-95',
                w.locked
                  ? 'text-label-2 bg-fill-2 cursor-not-allowed line-through decoration-[var(--red)] opacity-60'
                  : on
                    ? 'bg-[var(--red)] text-white shadow-[0_2px_8px_color-mix(in_srgb,var(--red)_35%,transparent)]'
                    : 'bg-fill text-label hover:bg-fill-2',
              )}
            >
              {w.text}
            </button>
          );
        })}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-label-2 text-[13px] font-semibold">Correct version</span>
        <input
          ref={input}
          value={fix}
          disabled={!range}
          maxLength={120}
          onChange={(e) => setFix(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && next && !tooLong) onSave(next);
          }}
          placeholder={range ? 'Write it right' : 'First tap the mistake'}
          className="bg-fill text-label placeholder:text-label-3 h-11 rounded-[12px] px-3.5 text-[16px] outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--green)_55%,transparent)] disabled:opacity-60"
        />
      </label>

      {next && (
        <div className="bg-fill-2 rounded-[14px] px-3.5 py-3">
          <p className="text-label-2 mb-1 text-[12px] font-semibold tracking-wide uppercase">Preview</p>
          <CardText text={next} className="text-label text-[15px] leading-relaxed whitespace-pre-wrap" />
        </div>
      )}
      {tooLong && <p className="text-[13px] text-[var(--red-ink)]">This card is too long to add another correction.</p>}

      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!next || tooLong} onClick={() => next && onSave(next)}>
          <Check size={18} /> Save correction
        </Button>
        {corrected && (
          <Button variant="gray" onClick={() => onSave(clearCorrections(text))}>
            <Undo2 size={18} /> Remove corrections
          </Button>
        )}
      </div>
    </motion.div>
  );
}

/** Reads a card with the app's voices. `active` false stops it (the sheet closed or the card changed). */
export function ListenButton({ text, active = true, tone = 'sheet' }: { text: string; active?: boolean; tone?: 'sheet' | 'spot' }) {
  const { accent, speechRate } = useSettings();
  const mine = useRef(-1);
  const now = useSyncExternalStore(subscribeSpeech, getSpeechState);
  const phase = now.id === mine.current ? now.phase : 'idle';
  const say = useMemo(() => speakable(text), [text]);

  useEffect(() => {
    if (!active && getSpeechState().id === mine.current && getSpeechState().phase !== 'idle') stopSpeaking();
  }, [active]);
  useEffect(
    () => () => {
      if (getSpeechState().id === mine.current && getSpeechState().phase !== 'idle') stopSpeaking();
    },
    [text],
  );

  if (!canSpeak() || !say) return null;
  const busy = phase !== 'idle';
  const toggle = () => {
    if (busy) stopSpeaking();
    else mine.current = speak(say, { accent, rate: speechRate });
  };
  const icon =
    phase === 'loading' ? <Spinner className="h-[18px] w-[18px]" /> : <Volume2 size={tone === 'spot' ? 22 : 18} className={cn(phase === 'playing' && 'animate-pulse')} />;

  if (tone === 'spot') {
    return (
      <button
        type="button"
        aria-label={busy ? 'Stop reading' : 'Read aloud'}
        aria-busy={phase === 'loading'}
        onClick={toggle}
        className={cn('flex h-12 w-12 items-center justify-center rounded-full text-white transition-colors', busy ? 'bg-white/35' : 'bg-white/15 hover:bg-white/25')}
      >
        {icon}
      </button>
    );
  }
  return (
    <Button variant={busy ? 'tinted' : 'gray'} onClick={toggle} aria-busy={phase === 'loading'}>
      {icon} {busy ? 'Stop' : 'Listen'}
    </Button>
  );
}
