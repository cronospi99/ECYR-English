import { lazy, Suspense, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Chip, PageLoader } from '@/components/ui/Misc';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { PdfButton } from '@/components/learning/PdfButton';
import { GrammarCuts } from '@/components/visuals/GrammarCuts';
import { useAsync } from '@/hooks/useAsync';
import { loadAdjectives, loadAdverbs, type AdjectiveCategory, type AdverbType } from '@/content/library';
import { cutsWhere } from '@/content/visuals';
import { BankLevelCards } from '@/features/vocabbank/BankEntry';
import { bankLevels } from '@/content/vocabBank';
import { cn } from '@/lib/cn';
import { ink } from '@/lib/color';
import { AppIcon } from '@/components/icons';
import { GroupHeader, GroupTiles, Quiz, SearchBox, WordGrid, gapQuiz, sheet, shuffle, type Word } from './shared';

const VisualVocab = lazy(() => import('./VisualVocab').then((m) => ({ default: m.VisualVocab })));
const Linking = lazy(() => import('./Linking'));
const Prepositions = lazy(() => import('./Prepositions'));
const Idioms = lazy(() => import('./Idioms'));

type Tab = 'visual' | 'bank' | 'linking' | 'prepositions' | 'idioms' | 'adjectives' | 'adverbs';
/** `short` is the label on phones, where the seven tabs form a grid. */
const TABS: { value: Tab; label: string; short: string; icon: ReactNode }[] = [
  { value: 'visual', label: 'Visual vocabulary', short: 'Visual', icon: <AppIcon name="image" /> },
  { value: 'bank', label: 'Vocabulary Bank', short: 'Bank', icon: <AppIcon name="bank" /> },
  { value: 'linking', label: 'Linking words', short: 'Linking', icon: <AppIcon name="link" /> },
  { value: 'prepositions', label: 'Prepositions', short: 'Prepositions', icon: '📍' },
  { value: 'idioms', label: 'Idioms', short: 'Idioms', icon: '💬' },
  { value: 'adjectives', label: 'Adjectives', short: 'Adjectives', icon: <AppIcon name="palette" /> },
  { value: 'adverbs', label: 'Adverbs', short: 'Adverbs', icon: <AppIcon name="bolt" /> },
];

export default function VocabularyPage() {
  const [params, setParams] = useSearchParams();
  const tabs = bankLevels().length ? TABS : TABS.filter((t) => t.value !== 'bank');
  const tab: Tab = tabs.find((t) => t.value === params.get('tab'))?.value ?? 'visual';
  return (
    <Page
      back={{ to: '/practice', label: 'Practice' }}
      eyebrow="Words that make your English flow"
      title="Vocabulary"
      subtitle="Pictures by level (A1–C2), linking words, prepositions, idioms, adjectives and adverbs, with examples, audio, quiz and PDF task."
      wide
    >
      <div role="tablist" aria-label="Vocabulary sections" className="bg-fill-2 mb-5 grid grid-cols-4 gap-1 rounded-[14px] p-1 lg:flex lg:flex-wrap">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            aria-label={t.label}
            onClick={() => setParams({ tab: t.value })}
            className={cn(
              'flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-[11px] px-1 py-1.5 font-medium lg:min-h-9 lg:flex-auto lg:flex-row lg:gap-1.5 lg:px-2',
              tab === t.value ? 'bg-card dark:bg-[#636366] shadow-card font-semibold' : 'hover:opacity-70',
            )}
          >
            <span className="text-[16px] leading-none lg:hidden 2xl:inline 2xl:text-[14px]" aria-hidden>
              {t.icon}
            </span>
            <span className="max-w-full truncate text-[11.5px] lg:hidden">{t.short}</span>
            <span className="hidden text-[13.5px] whitespace-nowrap lg:inline">{t.label}</span>
          </button>
        ))}
      </div>
      <Suspense fallback={<PageLoader />}>
        {tab === 'visual' && <VisualVocab />}
        {tab === 'bank' && (
          <div className="space-y-3">
            <p className="text-label-2 text-[15px]">Short lessons that cover all the app’s vocabulary: pictures, audio, matching, gap-fill, speaking and a mini quiz. Choose a level.</p>
            <BankLevelCards />
          </div>
        )}
        {tab === 'linking' && <Linking />}
        {tab === 'prepositions' && <Prepositions />}
        {tab === 'idioms' && <Idioms />}
        {tab === 'adjectives' && <Adjectives />}
        {tab === 'adverbs' && <Adverbs />}
      </Suspense>
    </Page>
  );
}

// -------------------------------------------------------------- adjectives --

const ORDER = [
  ['Opinion', 'beautiful'],
  ['Size', 'big'],
  ['Age', 'old'],
  ['Shape', 'round'],
  ['Colour', 'blue'],
  ['Origin', 'Mexican'],
  ['Material', 'wooden'],
  ['Purpose', 'dining'],
];

function Adjectives() {
  const { data, loading } = useAsync(loadAdjectives, []);
  const [params] = useSearchParams();
  const [sel, setSel] = useState(params.get('cat') ?? 'all');
  const [q, setQ] = useState('');
  if (loading || !data) return <PageLoader />;
  if (!data.length) return <p className="text-label-2">The adjectives list is being prepared.</p>;
  const toWord = (x: AdjectiveCategory['items'][number]): Word => ({
    w: x.w,
    es: x.es,
    ex: x.ex,
    level: x.level,
    emoji: x.emoji,
    badges: [x.opp ? `≠ ${x.opp}` : '', x.comp ?? ''].filter(Boolean),
  });
  const total = data.reduce((n, c) => n + c.items.length, 0);
  const cat = data.find((c) => c.id === sel);
  const n = q.trim().toLowerCase();
  const items = (cat ? cat.items : data.flatMap((c) => c.items)).filter((x) => !n || [x.w, x.es, x.opp ?? ''].some((s) => s.toLowerCase().includes(n)));
  const words = items.map(toWord);
  const color = cat?.color ?? 'var(--pink)';
  const cuts = cat ? cutsWhere((c) => c.adjectives === cat.id) : [];
  const allWords = data.flatMap((c) => c.items.map(toWord));
  return (
    <div>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-2 overflow-x-auto px-1 py-1">
        <Chip active={sel === 'all'} onClick={() => setSel('all')}>
          Todos · {total}
        </Chip>
        {data.map((c) => (
          <Chip key={c.id} active={sel === c.id} onClick={() => setSel(c.id)}>
            {c.emoji} {c.en} · {c.items.length}
          </Chip>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchBox value={q} onChange={setQ} placeholder="Search an adjective in English or Spanish…" />
        <PdfButton
          build={() =>
            sheet(
              `Adjectives${cat ? `: ${cat.en}` : ''}`,
              cat ? cat.es : 'Adjetivos',
              cat?.tip_es ?? 'Study the words and complete the exercises.',
              words.slice(0, 40),
              gapQuiz(words.slice(0, 40), allWords, 12),
            )
          }
        />
      </div>
      {cat?.tip_es && <p className="text-label-2 mb-3 text-[14px]"><AppIcon name="bulb" className="text-ink-yellow" /> {cat.tip_es}</p>}
      {cuts.length > 0 && (
        <Card className="mb-4 p-4">
          <GrammarCuts cuts={cuts} color={color} title="In pictures" bleed={false} />
        </Card>
      )}
      <WordGrid key={`${sel}:${n}`} words={words} color={color} />
      {sel === 'all' && !n && (
        <Card className="mt-6 p-5">
          <div className="text-[18px] font-bold">Adjective order</div>
          <p className="text-label-2 mt-1 text-[14px]">Cuando usas varios adjetivos antes de un sustantivo, siguen este orden (nunca como en español: el sustantivo va al final).</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {ORDER.map(([k, ex], i) => (
              <span key={k} className="bg-fill-2 rounded-[10px] px-2.5 py-1.5 text-[13px]">
                <b>
                  {i + 1}. {k}
                </b>{' '}
                <span className="text-label-2">{ex}</span>
              </span>
            ))}
          </div>
          <p className="mt-3 text-[15px]">
            a <b>beautiful big old round blue Mexican wooden dining</b> table <SpeakButton text="a beautiful big old round blue Mexican wooden dining table" size={15} />
          </p>
        </Card>
      )}
      <Quiz
        title={cat ? `Complete with the adjective · ${cat.en}` : 'Complete with the adjective'}
        color={color}
        refId={`adjectives:${cat?.id ?? 'all'}`}
        make={() => gapQuiz(cat ? words : shuffle(allWords).slice(0, 60), allWords, 8)}
        pdf={(qs) => sheet(`Adjectives${cat ? `: ${cat.en}` : ''}`, cat?.es ?? 'Adjetivos', 'Complete the sentences.', words.slice(0, 30), qs)}
      />
    </div>
  );
}

// ----------------------------------------------------------------- adverbs --

function Adverbs() {
  const { data, loading } = useAsync(loadAdverbs, []);
  const [params] = useSearchParams();
  const [sel, setSel] = useState(params.get('cat') ?? 'manner');
  if (loading || !data) return <PageLoader />;
  if (!data.length) return <p className="text-label-2">The adverbs are being prepared.</p>;
  const t = data.find((x) => x.id === sel) ?? data[0]!;
  const toWord = (x: AdverbType['items'][number]): Word => ({
    w: x.w,
    es: x.es,
    ex: x.ex,
    level: x.level,
    badges: [x.from ? `de ${x.from}` : '', x.expr ? 'expression' : ''].filter(Boolean),
  });
  const words = t.items.map(toWord);
  const others = data.filter((x) => x.id !== t.id).flatMap((x) => x.items.map(toWord));
  return (
    <div>
      <GroupTiles groups={data} value={t.id} onChange={setSel} sub={(g) => `${g.q_es} · ${g.items.length}`} />
      <AnimatePresence mode="wait">
        <motion.div key={t.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5">
          <GroupHeader color={t.color} emoji={t.emoji} en={t.en} es={t.es} action={<PdfButton build={() => sheet(t.en, t.es, t.rule_es, words, gapQuiz(words, others, 10))} />}>
            <div className="mt-1 inline-flex rounded-full px-2.5 py-0.5 text-[13px] font-bold" style={{ color: ink(t.color), background: `color-mix(in srgb, ${t.color} 14%, transparent)` }}>
              {t.q} · {t.q_es}
            </div>
            <p className="mt-2 text-[15px]">{t.rule_es}</p>
            {t.formation_es && (
              <p className="text-label-2 mt-1.5 text-[13.5px]">
                <AppIcon name="wrench" className="text-ink-indigo" /> {t.formation_es}
              </p>
            )}
          </GroupHeader>
          <p className="text-label-2 mb-3 text-[13px]">Tap a card to see the example and listen to it.</p>
          <WordGrid key={t.id} words={words} color={t.color} />
          <Quiz
            title={`Which adverb fits? · ${t.en}`}
            color={t.color}
            refId={`adverbs:${t.id}`}
            make={() => gapQuiz(words, others, 8)}
            pdf={(qs) => sheet(t.en, t.es, t.rule_es, words, qs)}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
