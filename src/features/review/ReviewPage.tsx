import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Brain, CalendarClock, Check, Plus, Search, Sparkles, Trash2, Trophy, Undo2 } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState } from '@/components/ui/Misc';
import { ProgressBar } from '@/components/ui/Progress';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { dueCards, isLearned, schedule, useWords, type Grade, type WordCard } from '@/store/words';
import { useProgress } from '@/store/progress';
import { dayKey, daysBetween } from '@/lib/date';
import { cn } from '@/lib/cn';

type Tab = 'review' | 'words';

export default function ReviewPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'words' ? 'words' : 'review';
  const cards = useWords((s) => s.cards);
  const due = useMemo(() => dueCards(cards).length, [cards]);
  return (
    <Page title="Review" subtitle="Repaso espaciado: cada palabra vuelve justo antes de que la olvides." back={{ to: '/practice', label: 'Practice' }}>
      <div className="no-scrollbar mb-5 overflow-x-auto">
        <Segmented<Tab>
          value={tab}
          onChange={(t) => setParams(t === 'review' ? {} : { tab: t })}
          options={[
            { value: 'review', label: due ? `Today · ${due}` : 'Today' },
            { value: 'words', label: `My words · ${Object.keys(cards).length}` },
          ]}
        />
      </div>
      {tab === 'review' ? <ReviewSession /> : <MyWords />}
    </Page>
  );
}

// ------------------------------------------------------------------ session --

const GRADES: { g: Grade; label: string; key: string; color: string }[] = [
  { g: 'again', label: 'Again', key: '1', color: 'var(--red)' },
  { g: 'hard', label: 'Hard', key: '2', color: 'var(--orange)' },
  { g: 'good', label: 'Good', key: '3', color: 'var(--green)' },
  { g: 'easy', label: 'Easy', key: '4', color: 'var(--blue)' },
];

const whenLabel = (days: number) => (days <= 0 ? 'today' : days === 1 ? '1 day' : days < 30 ? `${days} days` : days < 365 ? `${Math.round(days / 30)} mo` : '1 yr');

function ReviewSession() {
  const cards = useWords((s) => s.cards);
  const grade = useWords((s) => s.grade);
  const award = useProgress((s) => s.award);
  const reduce = useReducedMotion();
  // The queue is fixed when the session starts; "again" cards go to the back.
  const [queue, setQueue] = useState<string[]>(() => dueCards(useWords.getState().cards).slice(0, 50).map((c) => c.id));
  const [flip, setFlip] = useState(false);
  const [done, setDone] = useState(0);
  const [right, setRight] = useState(0);
  const [awarded, setAwarded] = useState(false);
  const card = queue[0] ? cards[queue[0]] : undefined;
  const total = done + queue.length;

  const answer = (g: Grade) => {
    if (!card) return;
    grade(card.id, g);
    setFlip(false);
    setDone((n) => n + 1);
    if (g !== 'again') setRight((n) => n + 1);
    const rest = queue.slice(1);
    const next = g === 'again' ? [...rest, card.id] : rest;
    setQueue(next);
    if (!next.length && !awarded) {
      setAwarded(true);
      const n = done + 1;
      award({ kind: 'flashcards', title: 'Spaced review', skill: 'vocabulary', xp: Math.min(30, 5 + n), ref: 'review:daily' });
    }
  };

  if (!Object.keys(cards).length)
    return (
      <EmptyState
        icon={<Brain size={30} />}
        title="Your review deck is empty"
        body="Guarda palabras con el marcador en las unidades, o practica Pronunciación y Escucha rápida: las palabras que falles llegan aquí solas."
        action={<ButtonLink to="/learn">Go to the units</ButtonLink>}
      />
    );

  if (!card)
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <motion.div initial={reduce ? false : { scale: 0.6, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }} className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, var(--green) 16%, transparent)' }}>
          <Trophy size={40} className="text-ink-green" aria-hidden />
        </motion.div>
        <h2 className="text-title-2">{done ? 'Review complete!' : 'All caught up'}</h2>
        <p className="text-subhead text-label-2 mt-2">
          {done ? `Repasaste ${done} tarjetas y acertaste ${right}. ` : ''}
          <NextDue cards={cards} />
        </p>
        <ButtonLink to="/practice/review?tab=words" variant="gray" className="mt-5">
          See my words
        </ButtonLink>
      </Card>
    );

  const preview = (g: Grade) => daysBetween(dayKey(), schedule(card, g).due);

  return (
    <div className="mx-auto max-w-lg" onKeyDown={(e) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlip(true); }
      const hit = GRADES.find((x) => x.key === e.key);
      if (hit && flip) answer(hit.g);
    }}>
      <div className="mb-3 flex items-center gap-3">
        <ProgressBar value={total ? done / total : 0} color="var(--green)" height={10} />
        <span className="text-label-2 shrink-0 text-[13px] font-semibold tabular-nums">
          {done} / {total}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={card.id + done} initial={reduce ? false : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={reduce ? undefined : { opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
          <button
            type="button"
            onClick={() => setFlip(true)}
            aria-label={flip ? card.term : `${card.term}. Show the meaning`}
            className="bg-card shadow-float relative flex min-h-[300px] w-full flex-col items-center justify-center overflow-hidden rounded-[28px] p-7 text-center"
          >
            <span className="brand-gradient absolute inset-x-0 top-0 h-1.5" aria-hidden />
            <div className="absolute top-4 left-4 flex gap-1.5">
              {card.level && <span className="bg-fill rounded-full px-2 py-0.5 text-[11px] font-bold">{card.level}</span>}
              {card.source === 'missed' && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: 'color-mix(in srgb, var(--red) 14%, transparent)', color: 'var(--red-ink)' }}>Missed</span>}
            </div>
            <div className="absolute top-3 right-3"><SpeakButton text={card.term} size={22} /></div>
            <div className="text-[36px] leading-tight font-extrabold tracking-tight break-words">{card.term}</div>
            {!flip && <div className="text-label-2 mt-5 text-[14px]">Tap or press Space to see the meaning</div>}
            {flip && (
              <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 w-full">
                <div className="mx-auto mb-4 h-px w-16 bg-[var(--separator)]" />
                {card.def ? <p className="text-[19px] font-semibold text-pretty">{card.def}</p> : <p className="text-label-2 text-[15px]">¿Recordaste lo que significa?</p>}
                {card.example && (
                  <p className="text-label-2 mt-3 flex items-start justify-center gap-1 text-[15px] italic">
                    “{card.example}” <SpeakButton text={card.example} size={15} />
                  </p>
                )}
                {card.from && <p className="text-label-3 mt-3 text-[12px]">From {card.from}</p>}
              </motion.div>
            )}
          </button>
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {GRADES.map((x) => (
          <button
            key={x.g}
            type="button"
            disabled={!flip}
            onClick={() => answer(x.g)}
            className="flex flex-col items-center rounded-[16px] py-2.5 font-bold transition-[transform,opacity] active:scale-95 disabled:opacity-35"
            style={{ background: `color-mix(in srgb, ${x.color} 15%, transparent)`, color: `color-mix(in srgb, ${x.color} 70%, var(--label))`, boxShadow: `inset 0 -3px 0 color-mix(in srgb, ${x.color} 35%, transparent)` }}
          >
            <span className="text-[15px]">{x.label}</span>
            <span className="text-[11px] font-semibold opacity-75">{whenLabel(preview(x.g))}</span>
          </button>
        ))}
      </div>
      <p className="text-label-3 mt-3 text-center text-[12px]">Teclas: Espacio para voltear · 1–4 para calificar</p>
    </div>
  );
}

function NextDue({ cards }: { cards: Record<string, WordCard> }) {
  const next = Object.values(cards)
    .map((c) => c.due)
    .filter((d) => d > dayKey())
    .sort()[0];
  if (!next) return <>Guarda más palabras para seguir repasando.</>;
  const days = daysBetween(dayKey(), next);
  return <>Tu próximo repaso es {days === 1 ? 'mañana' : `en ${days} días`}.</>;
}

// ---------------------------------------------------------------- my words --

type Filter = 'all' | 'due' | 'learning' | 'learned' | 'missed';

function MyWords() {
  const cards = useWords((s) => s.cards);
  const add = useWords((s) => s.add);
  const remove = useWords((s) => s.remove);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [term, setTerm] = useState('');
  const [def, setDef] = useState('');
  const [undo, setUndo] = useState<WordCard | null>(null);
  const today = dayKey();

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return Object.values(cards)
      .filter((c) => !s || c.term.toLowerCase().includes(s) || c.def?.toLowerCase().includes(s))
      .filter((c) => (filter === 'due' ? c.due <= today : filter === 'learned' ? isLearned(c) : filter === 'learning' ? !isLearned(c) : filter === 'missed' ? c.source === 'missed' : true))
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }, [cards, q, filter, today]);

  const all = Object.values(cards);
  const learned = all.filter(isLearned).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={Sparkles} color="var(--orange)" value={all.length} label="Saved" />
        <Stat icon={CalendarClock} color="var(--red)" value={all.filter((c) => c.due <= today).length} label="Due today" />
        <Stat icon={Check} color="var(--green)" value={learned} label="Learned" />
      </div>

      <Card className="p-4">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!term.trim()) return;
            add({ term: term.trim(), def: def.trim() || undefined, from: 'Added by me', source: 'saved' });
            setTerm('');
            setDef('');
          }}
        >
          <input aria-label="Word or expression" value={term} onChange={(e) => setTerm(e.target.value)} maxLength={80} placeholder="Word or expression" className="bg-fill min-w-[160px] flex-1 rounded-[10px] px-3 py-2 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]" />
          <input aria-label="Meaning (optional)" value={def} onChange={(e) => setDef(e.target.value)} maxLength={300} placeholder="Meaning (optional)" className="bg-fill min-w-[160px] flex-[2] rounded-[10px] px-3 py-2 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]" />
          <Button type="submit" disabled={!term.trim()}>
            <Plus size={17} aria-hidden /> Add
          </Button>
        </form>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <label className="bg-fill flex min-w-[200px] flex-1 items-center gap-2 rounded-[10px] px-3 py-2">
          <Search size={16} className="text-label-2" aria-hidden />
          <input aria-label="Search my words" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="w-full bg-transparent text-[16px] outline-none" />
        </label>
        <Segmented<Filter>
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All' },
            { value: 'due', label: 'Due' },
            { value: 'learning', label: 'Learning' },
            { value: 'learned', label: 'Learned' },
            { value: 'missed', label: 'Missed' },
          ]}
        />
      </div>

      {undo && (
        <div role="status" className="bg-card shadow-card flex items-center justify-between gap-3 rounded-[14px] px-4 py-2.5 text-[14px]">
          <span>“{undo.term}” removed.</span>
          <Button size="sm" variant="plain" onClick={() => { useWords.getState().restore(undo); setUndo(null); }}>
            <Undo2 size={15} aria-hidden /> Undo
          </Button>
        </div>
      )}

      {list.length === 0 ? (
        <p className="text-label-2 py-8 text-center text-[15px]">{all.length ? 'No words match.' : 'Aún no tienes palabras guardadas.'}</p>
      ) : (
        <ul className="bg-card shadow-card divide-y divide-[var(--separator)] overflow-hidden rounded-[18px]">
          {list.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <Strength c={c} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[16px] font-semibold">{c.term}</span>
                  {c.level && <span className="bg-fill rounded-full px-1.5 text-[10px] font-bold">{c.level}</span>}
                </div>
                {c.def && <p className="text-label-2 truncate text-[13px]">{c.def}</p>}
              </div>
              <span className={cn('text-[12px] tabular-nums', c.due <= today ? 'text-ink-red font-semibold' : 'text-label-2')}>
                {c.due <= today ? 'Due' : whenLabel(daysBetween(today, c.due))}
              </span>
              <SpeakButton text={c.term} size={17} />
              <button type="button" aria-label={`Remove ${c.term}`} onClick={() => { setUndo(c); remove(c.id); }} className="text-label-2 hover:text-ink-red rounded-full p-1.5">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Four bars that fill as the word gets stronger (with a text label for screen readers). */
function Strength({ c }: { c: WordCard }) {
  const lvl = Math.min(4, c.reps === 0 ? 0 : c.interval >= 21 ? 4 : c.interval >= 7 ? 3 : c.interval >= 3 ? 2 : 1);
  const names = ['New', 'Weak', 'Getting there', 'Strong', 'Mastered'];
  return (
    <span className="flex h-6 items-end gap-[2px]" role="img" aria-label={names[lvl]} title={names[lvl]}>
      {[0, 1, 2, 3].map((k) => (
        <span key={k} className="w-[4px] rounded-full" style={{ height: 8 + k * 4, background: k < lvl ? 'var(--green)' : 'var(--fill)' }} />
      ))}
    </span>
  );
}

function Stat({ icon: Icon, color, value, label }: { icon: typeof Sparkles; color: string; value: number; label: string }) {
  return (
    <Card className="p-4">
      <Icon size={18} style={{ color }} aria-hidden />
      <div className="mt-1 text-[26px] font-extrabold tabular-nums">{value}</div>
      <div className="text-label-2 text-[13px]">{label}</div>
    </Card>
  );
}
