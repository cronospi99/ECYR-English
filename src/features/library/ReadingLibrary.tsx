import { Fragment, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, Clock, Square, Volume2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Chip, LevelChip, PageLoader } from '@/components/ui/Misc';
import { QuestionSet, questionsToSections } from '@/components/learning/QuestionSet';
import { PdfButton } from '@/components/learning/PdfButton';
import { useAsync } from '@/hooks/useAsync';
import { loadLibReadings, plainText, type LibReading } from '@/content/library';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { useProgress } from '@/store/progress';
import { speak, speakSequence, stopSpeaking } from '@/lib/speech';
import type { Worksheet } from '@/lib/worksheet';
import { cn } from '@/lib/cn';
import { AppIcon } from '@/components/icons';

export const GENRE_ES: Record<string, string> = {
  story: 'Story',
  email: 'Email',
  article: 'Article',
  news: 'News',
  biography: 'Biography',
  blog: 'Blog',
  review: 'Review',
  interview: 'Interview',
  notice: 'Notice',
  guide: 'Guide',
  opinion: 'Opinion',
  science: 'Science',
  report: 'Report',
  essay: 'Essay',
  ad: 'Announcement',
  profile: 'Profile',
  message: 'Message',
  diary: 'Diary',
  letter: 'Letter',
};
export const minutes = (words: number) => Math.max(1, Math.round(words / 130));

export function ReadingLibrary() {
  const { data, loading } = useAsync(loadLibReadings, []);
  const [params, setParams] = useSearchParams();
  const [level, setLevel] = useState<CefrLevel | 'all'>('all');
  const [genre, setGenre] = useState('all');
  if (loading || !data) return <PageLoader />;

  const open = data.find((r) => r.id === params.get('lib'));
  if (open) return <Reader r={open} onBack={() => setParams({ tab: 'library' })} />;

  const genres = [...new Set(data.map((r) => r.genre))];
  const list = data.filter((r) => (level === 'all' || r.level === level) && (genre === 'all' || r.genre === genre));
  return (
    <div>
      <div className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 py-1">
        <Chip active={level === 'all'} onClick={() => setLevel('all')}>
          Todos · {data.length}
        </Chip>
        {CEFR_LEVELS.filter((l) => data.some((r) => r.level === l)).map((l) => (
          <Chip key={l} active={level === l} onClick={() => setLevel(l)}>
            {l}
          </Chip>
        ))}
      </div>
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 py-1">
        <Chip active={genre === 'all'} onClick={() => setGenre('all')}>
          All types
        </Chip>
        {genres.map((g) => (
          <Chip key={g} active={genre === g} onClick={() => setGenre(g)}>
            {GENRE_ES[g] ?? g}
          </Chip>
        ))}
      </div>
      {!data.length && <p className="text-label-2">The readings are being prepared.</p>}
      <p className="text-label-2 mb-3 text-[12.5px]">
        Original texts by ECYR English. The people, companies, studies and figures in the news, reports and stories are fictional, except in the biographies and historical topics.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((r, i) => (
          <ReadingCard key={r.id} r={r} i={i} onOpen={() => setParams({ tab: 'library', lib: r.id })} />
        ))}
      </div>
    </div>
  );
}

/** A library card: emoji, level, genre, title, topic and reading time. */
export function ReadingCard({ r, i = 0, onOpen }: { r: LibReading; i?: number; onOpen: () => void }) {
  const done = useProgress((s) => s.readings[`lib-${r.id}`]);
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(i * 0.015, 0.4) }}
      onClick={onOpen}
      className="bg-card shadow-card flex items-start gap-3 rounded-[18px] p-4 text-left transition-transform active:scale-[0.99]"
    >
      <span className="bg-fill-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[26px]">{r.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <LevelChip level={r.level} />
          <span className="text-label-2 text-[12px] font-semibold">{GENRE_ES[r.genre] ?? r.genre}</span>
          {done && <span className="text-ink-green text-[12px] font-semibold">✓ {done.score}%</span>}
        </span>
        <span className="mt-1 block text-[16px] leading-snug font-bold">{r.title}</span>
        <span className="text-label-2 mt-0.5 flex items-center gap-1 text-[12.5px]">
          {r.topic} · <Clock size={12} /> {minutes(r.words)} min · {r.questions.length} questions
        </span>
        {r.focus && <span className="text-ink-indigo mt-1 block text-[12px] font-semibold"><AppIcon name="target" /> {r.focus}</span>}
        {r.advisory && <span className="text-ink-orange mt-0.5 block text-[11.5px] font-semibold"><AppIcon name="warning" /> Adult topic</span>}
      </span>
    </motion.button>
  );
}

export function readingSheet(r: LibReading): Worksheet {
  return {
    title: r.title,
    subtitle: `Reading · ${r.level} · ${r.topic}`,
    level: r.level,
    intro: 'Read the text carefully, then answer the questions.',
    sections: [
      { kind: 'text', paragraphs: r.paragraphs.map(plainText) },
      { kind: 'words', title: 'Glossary', items: r.glossary.map(([en, es]) => ({ en, es })) },
      ...questionsToSections(r.questions),
    ],
    credits: 'Original text by ECYR English.',
  };
}

/** The full reader: glossed text with read-aloud, glossary, questions and the PDF worksheet. */
export function Reader({ r, onBack, backLabel = 'Library' }: { r: LibReading; onBack: () => void; backLabel?: string }) {
  const [reading, setReading] = useState<number | null>(null);
  const [gloss, setGloss] = useState<string | null>(null);
  const completeReading = useProgress((s) => s.completeReading);
  const glossary = useMemo(() => new Map(r.glossary.map(([en, es]) => [en.toLowerCase(), es])), [r]);
  const terms = useMemo(() => [...glossary.keys()].sort((a, b) => b.length - a.length), [glossary]);
  useEffect(() => () => void stopSpeaking(), [r.id]);

  const [all, setAll] = useState(false);
  const [layers, setLayers] = useState<Set<string>>(() => new Set(Object.keys(r.marks ?? {})));
  const toggleLayer = (k: string) => setLayers((s) => (s.has(k) ? new Set([...s].filter((x) => x !== k)) : new Set([...s, k])));
  const read = (i: number) => {
    setAll(false);
    if (reading === i) {
      stopSpeaking();
      setReading(null);
      return;
    }
    setReading(i);
    speak(plainText(r.paragraphs[i]!), { rate: 0.92, tier: 'premium', onEnd: () => setReading((x) => (x === i ? null : x)) });
  };
  /** Guided reading: the whole text in a natural voice, highlighting the paragraph being read. */
  const readAll = () => {
    if (all) {
      stopSpeaking();
      setAll(false);
      setReading(null);
      return;
    }
    setAll(true);
    setReading(0);
    speakSequence(
      r.paragraphs.map((p) => ({ text: plainText(p) })),
      { rate: 0.92, gapMs: 450, onLine: setReading, onEnd: () => (setAll(false), setReading(null)) },
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Button variant="plain" onClick={onBack}>
          <ArrowLeft size={16} /> {backLabel}
        </Button>
        <PdfButton build={() => readingSheet(r)} />
      </div>
      <Card className="overflow-hidden">
        <div className="brand-gradient p-5 text-white sm:p-6">
          <div className="flex items-center gap-2 text-[13px] font-semibold opacity-90">
            <span className="rounded-full bg-white/20 px-2 py-0.5">{r.level}</span> {GENRE_ES[r.genre] ?? r.genre} · {r.topic} · {minutes(r.words)} min
          </div>
          {r.focus && <div className="mt-1.5 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[12.5px] font-semibold"><AppIcon name="target" /> Grammar: {r.focus}</div>}
          <h2 className="mt-2 text-[26px] leading-tight font-extrabold">
            {r.emoji} {r.title}
          </h2>
          <p className="mt-1 text-[13px] opacity-85">Tap the underlined words to see their translation.</p>
          <button
            type="button"
            onClick={readAll}
            className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/20 px-3.5 text-[14px] font-semibold backdrop-blur-sm transition-colors hover:bg-white/30"
          >
            {all ? <Square size={14} fill="currentColor" /> : <Volume2 size={16} />} {all ? 'Stop' : 'Listen to the whole reading'}
          </button>
          {r.advisory && <p className="mt-3 rounded-[10px] bg-black/20 px-3 py-1.5 text-[12.5px]"><AppIcon name="warning" /> {r.advisory}</p>}
        </div>
        {r.marks && (
          <div className="hairline-b flex flex-wrap items-center gap-1.5 px-5 py-3 sm:px-6">
            <span className="text-label-2 mr-1 text-[12px] font-bold tracking-wide uppercase">Highlight</span>
            {Object.entries(r.marks).map(([k, m]) => (
              <button
                key={k}
                type="button"
                onClick={() => toggleLayer(k)}
                aria-pressed={layers.has(k)}
                className={cn('rounded-full px-3 py-1 text-[13px] font-semibold transition-colors', layers.has(k) ? 'text-white' : 'bg-fill-2 text-label-2')}
                style={layers.has(k) ? { background: m.color } : undefined}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
        {r.image && <img src={r.image} alt={r.title} className="block w-full" loading="lazy" />}
        <div className="space-y-4 p-5 sm:p-6">
          {r.paragraphs.map((p, i) =>
            p.startsWith('## ') ? (
              <h3 key={i} className="text-ink-orange pt-3 text-[15px] font-extrabold tracking-wide uppercase">
                {p.slice(3)}
              </h3>
            ) : (
            <div key={i} className={cn('group flex gap-2 rounded-[12px] transition-colors', reading === i && 'bg-[color-mix(in_srgb,var(--blue)_8%,transparent)]')}>
              <p className="flex-1 text-[17px] leading-[1.7]">
                {r.marks ? <Marked text={p} marks={r.marks} on={layers} terms={terms} onTap={setGloss} /> : <Glossed text={p} terms={terms} onTap={setGloss} />}
              </p>
              <button type="button" onClick={() => read(i)} className="text-ink-blue mt-1 h-8 w-8 shrink-0 rounded-full hover:bg-fill-2" aria-label={reading === i ? 'Stop' : 'Listen to the paragraph'}>
                {reading === i ? <Square size={15} className="mx-auto" /> : <Volume2 size={16} className="mx-auto" />}
              </button>
            </div>
            ),
          )}
          {gloss && (
            <div className="bg-fill-2 sticky bottom-20 flex items-center justify-between gap-3 rounded-[14px] px-4 py-2.5 shadow-float sm:bottom-4">
              <span>
                <b>{gloss}</b> — {glossary.get(gloss.toLowerCase())}
              </span>
              <button type="button" className="text-ink-blue text-[14px] font-semibold" onClick={() => setGloss(null)}>
                OK
              </button>
            </div>
          )}
        </div>
      </Card>

      {r.glossary.length > 0 && (
        <Card className="mt-4 p-5">
          <div className="text-label-2 mb-2 flex items-center gap-2 text-[12px] font-bold tracking-wide uppercase">
            <BookOpen size={14} /> Glossary
          </div>
          <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {r.glossary.map(([en, es]) => (
              <div key={en} className="text-[15px]">
                <b>{en}</b> <span className="text-label-2">— {es}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <h3 className="mt-6 mb-2 text-[20px] font-bold">Questions</h3>
      <QuestionSet
        questions={r.questions}
        onChecked={(right, total) => completeReading(`lib-${r.id}`, Math.round((right / total) * 100), r.title, r.level)}
      />
    </div>
  );
}

/** Text with highlight layers (`[[key|text|note]]`); the note shows on hover / long press. */
function Marked({ text, marks, on, terms, onTap }: { text: string; marks: NonNullable<LibReading['marks']>; on: Set<string>; terms: string[]; onTap: (t: string) => void }) {
  const parts = text.split(/(\[\[[a-z0-9]+\|[^\]]*\]\])/g);
  return (
    <>
      {parts.map((part, i) => {
        const m = /^\[\[([a-z0-9]+)\|([^|\]]*)(?:\|([^\]]*))?\]\]$/.exec(part);
        if (!m) return <Glossed key={i} text={part} terms={terms} onTap={onTap} />;
        const [, key, inner, note] = m;
        const layer = marks[key!];
        if (!layer || !on.has(key!)) return <Glossed key={i} text={inner!} terms={terms} onTap={onTap} />;
        return (
          <span
            key={i}
            title={note ? `${layer.label}: ${note}` : layer.label}
            className="rounded-[5px] px-0.5 [box-decoration-break:clone]"
            style={{ background: `color-mix(in srgb, ${layer.color} 20%, transparent)`, boxShadow: `inset 0 -2px 0 ${layer.color}` }}
          >
            <Glossed text={inner!} terms={terms} onTap={onTap} />
            {note && <sup className="ml-0.5 text-[10px] font-bold" style={{ color: layer.color }}>{key!.toUpperCase()}</sup>}
          </span>
        );
      })}
    </>
  );
}

/** Underlines glossary words; tapping one shows its translation. */
function Glossed({ text, terms, onTap }: { text: string; terms: string[]; onTap: (t: string) => void }) {
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`\\b(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'gi');
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <button key={i} type="button" onClick={() => onTap(p)} className="decoration-ios-blue/60 underline decoration-dotted decoration-2 underline-offset-4">
            {p}
          </button>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
