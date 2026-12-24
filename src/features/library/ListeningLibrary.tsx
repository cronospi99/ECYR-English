import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Volume2, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { QuestionSet, questionsToSections } from '@/components/learning/QuestionSet';
import { PdfButton } from '@/components/learning/PdfButton';
import { checkTyped, type LibTrack } from '@/content/library';
import { useProgress } from '@/store/progress';
import { speakAs } from '@/lib/speech';
import { track } from '@/lib/usage';
import { sequencePlayer } from '@/lib/tts/seekable';
import { AudioScrubber, usePlayer, usePlayerState } from '@/components/learning/AudioScrubber';
import type { Worksheet } from '@/lib/worksheet';
import { cn } from '@/lib/cn';
import { ink } from '@/lib/color';
import { KIND_ES } from './labels';
import { bareQuote, grammarSection, prettyQuote, UnitTagLine, type TextTag } from './UnitTag';

const SPEAKER_COLORS = ['var(--blue)', 'var(--orange)', 'var(--purple)', 'var(--green)'];

export function trackSheet(t: LibTrack, tag?: TextTag, quotes = false): Worksheet {
  return {
    title: t.title,
    subtitle: `Listening · ${t.level} · ${t.topic}`,
    level: t.level,
    intro: `Listen to the track in ECYR English (Practice → Listening → Library → "${t.title}"), then answer. You can listen twice.`,
    sections: [
      ...(tag ? [grammarSection(tag, quotes)] : []),
      ...questionsToSections(t.questions),
      ...(t.dictation?.length ? [{ kind: 'write' as const, title: 'Dictation: write what you hear', items: t.dictation.map((d) => ({ q: '', answer: d })), lines: 2 }] : []),
    ],
    credits: 'Original audio and script by ECYR English.',
  };
}

/**
 * One listening track: the scrubbable player (header), the transcript with
 * the line being heard highlighted (a tap on a line jumps there), and the
 * questions / dictation. Shared by the library and the unit listenings.
 */
export function TrackPlayer({ t, tag, onBack, backLabel }: { t: LibTrack; tag?: TextTag; onBack: () => void; backLabel: string }) {
  const [show, setShow] = useState(false);
  const [answered, setAnswered] = useState(false);
  const [grammar, setGrammar] = useState(false);
  // The quotes would give the audio away: only after answering or with the transcript open.
  const revealed = show || answered;
  const [plays, setPlays] = useState(0);
  const [mode, setMode] = useState<'questions' | 'dictation'>('questions');
  const award = useProgress((s) => s.award);
  // The whole track in one go: each speaker keeps a distinct voice, the next segment loads while one plays.
  const player = usePlayer(
    () => sequencePlayer(t.lines.map((l) => ({ text: l.text, speaker: t.speakers[l.s] ?? t.speakers[0]! })), { gapMs: 280 }),
    [t],
  );
  const ps = usePlayerState(player);
  const line = ps.status === 'idle' ? -1 : ps.line;
  const heard = ps.status !== 'idle';
  useEffect(() => {
    if (heard) track('listening', 'audio_play', { src: 'library' });
  }, [heard, t]);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="plain" onClick={onBack}>
          <ArrowLeft size={16} /> {backLabel}
        </Button>
        <PdfButton build={() => trackSheet(t, tag, revealed)} />
      </div>
      <Card className="overflow-hidden">
        <div className="p-5 text-white sm:p-6" style={{ background: 'linear-gradient(135deg, var(--skill-listening), color-mix(in srgb, var(--skill-listening) 50%, #5b2bd9))' }}>
          <div className="flex items-center gap-2 text-[13px] font-semibold opacity-90">
            <span className="rounded-full bg-white/20 px-2 py-0.5">{t.level}</span> {KIND_ES[t.kind] ?? t.kind} · {t.topic}
          </div>
          {tag && <UnitTagLine tag={tag} onColor className="mt-2" />}
          <h2 className="mt-2 text-[26px] leading-tight font-extrabold">
            {t.emoji} {t.title}
          </h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.speakers.map((s, i) => (
              <span key={i} className="rounded-full bg-white/18 px-2.5 py-0.5 text-[12.5px]">
                {s.name} · {s.accent.toUpperCase()}
              </span>
            ))}
          </div>
          <AudioScrubber
            className="mt-5"
            player={player}
            tone="onColor"
            restart
            label={`Position in "${t.title}"`}
            onPlay={(before) => (before.status === 'idle' || before.status === 'ended' || before.time < 0.3) && setPlays((n) => n + 1)}
            right={
              <span>
                {line < 0 ? `${t.lines.length} intervenciones` : `${line + 1} / ${t.lines.length}`} · listened {plays}×
              </span>
            }
          />
        </div>
        <div className="p-4 sm:p-5">
          <Button variant="gray" size="sm" onClick={() => setShow((x) => !x)}>
            {show ? <EyeOff size={15} /> : <Eye size={15} />} {show ? 'Hide transcript' : 'Show transcript'}
          </Button>
          {revealed && tag && tag.ev.length > 0 && (
            <div className="bg-fill-2 mt-3 rounded-[14px] p-3" data-testid="grammar-block">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14px] font-bold">Grammar in this text: {tag.points[0]}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGrammar(!grammar);
                    if (!grammar) setShow(true);
                  }}
                  aria-pressed={grammar}
                  className={cn('rounded-full px-3 py-1 text-[13px] font-semibold transition-colors', grammar ? 'bg-label text-bg' : 'bg-card text-label shadow-card')}
                >
                  {grammar ? 'Hide highlights' : 'Highlight in the transcript'}
                </button>
              </div>
              <ul className="text-label-2 mt-2 list-disc space-y-0.5 pl-5 text-[13px]">
                {tag.ev.map((q) => (
                  <li key={q}>{prettyQuote(q)}</li>
                ))}
              </ul>
            </div>
          )}
          {show && (
            <div className="mt-3 space-y-1">
              {t.lines.map((l, i) => {
                const color = SPEAKER_COLORS[l.s % SPEAKER_COLORS.length]!;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => player.seek(player.lineStart?.(i) ?? 0)}
                    aria-current={line === i || undefined}
                    title="Listen from here"
                    className={cn('flex w-full gap-2 rounded-[12px] px-3 py-2 text-left transition-colors', line === i ? 'bg-fill-2' : 'hover:bg-fill-2')}
                    style={line === i ? { boxShadow: `inset 3px 0 0 ${color}` } : undefined}
                  >
                    <span className="w-20 shrink-0 truncate text-[13px] font-bold" style={{ color: ink(color) }}>
                      {t.speakers[l.s]?.name}
                    </span>
                    <span className="flex-1 text-[15px] leading-snug">
                      <Highlighted text={l.text} quotes={grammar ? (tag?.ev.map(bareQuote) ?? []) : []} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <div className="mt-6 mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[20px] font-bold">Activities</h3>
        {t.dictation?.length ? (
          <Segmented
            size="sm"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'questions', label: 'Questions' },
              { value: 'dictation', label: 'Dictation' },
            ]}
          />
        ) : null}
      </div>
      {mode === 'questions' ? (
        <QuestionSet
          questions={t.questions}
          color="var(--skill-listening)"
          onChecked={(right, total) => {
            setAnswered(true);
            award({ kind: 'listening', title: `Listening: ${t.title}`, skill: 'listening', xp: 6 + right, score: Math.round((right / total) * 100), level: t.level, ref: `listening:lib-${t.id}` });
          }}
        />
      ) : (
        <Dictation t={t} />
      )}
    </div>
  );
}

/** A transcript line with the grammar quotes marked. */
function Highlighted({ text, quotes }: { text: string; quotes: string[] }) {
  const q = quotes.find((x) => text.includes(x));
  if (!q) return <>{text}</>;
  const at = text.indexOf(q);
  return (
    <>
      <Highlighted text={text.slice(0, at)} quotes={quotes} />
      <mark className="rounded-[5px] bg-[color-mix(in_srgb,var(--orange)_24%,transparent)] px-0.5 text-inherit [box-decoration-break:clone]">{q}</mark>
      <Highlighted text={text.slice(at + q.length)} quotes={quotes} />
    </>
  );
}

function Dictation({ t }: { t: LibTrack }) {
  const items = t.dictation ?? [];
  const [vals, setVals] = useState(() => items.map(() => ''));
  const [checked, setChecked] = useState(false);
  const speakerOf = (sentence: string) => t.speakers[t.lines.find((l) => l.text.includes(sentence))?.s ?? 0] ?? t.speakers[0]!;
  return (
    <div className="space-y-3">
      {items.map((d, i) => {
        const v = checkTyped(vals[i]!, d);
        return (
          <Card key={i} className="p-4">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="tinted" onClick={() => speakAs(d, speakerOf(d), { rate: 0.85 })}>
                <Volume2 size={15} /> Sentence {i + 1}
              </Button>
              {checked && (v === 'wrong' ? <X className="text-ink-red" size={18} /> : <Check className="text-ink-green" size={18} />)}
            </div>
            <textarea
              value={vals[i]}
              onChange={(e) => setVals((s) => s.map((x, k) => (k === i ? e.target.value : x)))}
              rows={2}
              placeholder="Write what you hear…"
              className="bg-fill-2 placeholder:text-label-3 mt-2 w-full resize-none rounded-[10px] px-3 py-2 text-[15px] outline-none"
            />
            {checked && v !== 'right' && <p className="text-label-2 mt-1 text-[14px]">✓ {d}</p>}
          </Card>
        );
      })}
      <Button onClick={() => setChecked(true)} disabled={vals.every((v) => !v.trim())}>
        <Check size={16} /> Check
      </Button>
    </div>
  );
}
