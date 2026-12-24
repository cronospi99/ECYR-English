/** Linking words: by function, with global search, level and register filters and where each one goes. */
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { PageLoader } from '@/components/ui/Misc';
import { PdfButton } from '@/components/learning/PdfButton';
import { AppIcon } from '@/components/icons';
import { useAsync } from '@/hooks/useAsync';
import { loadLinking, type LinkingCategory } from '@/content/library';
import { ink } from '@/lib/color';
import { findPhrase } from './phrase';
import { linkingQuiz } from './quizzes';
import { ChipFilter, GroupHeader, GroupTiles, LEVELS, Quiz, SearchBox, WordGrid, matches, sheet, type Word } from './shared';

type Item = LinkingCategory['items'][number];
const POS_ES = { start: 'al inicio', mid: 'entre ideas', both: 'inicio o medio' };

/** The place of a connector in a sentence, drawn as "Idea 1. ___, idea 2.". */
function Pattern({ item, color }: { item: Item; color: string }) {
  const slot = (text: string) => (
    <b className="rounded-[5px] px-1" style={{ color: ink(color), background: `color-mix(in srgb, ${color} 15%, transparent)` }}>
      {text}
    </b>
  );
  const two = item.w.split(/…|\.\.\./).map((x) => x.trim()).filter(Boolean);
  const spans = findPhrase(item.ex, item.w);
  const last = spans?.[spans.length - 1];
  const atEnd = !!last && /^\W*$/.test(item.ex.slice(last[1]));
  let lines: ReactNode[];
  if (two.length > 1) lines = [<>{slot(two[0]!)} A {slot(two[1]!)} B.</>];
  else if (atEnd && item.pos !== 'start') lines = [<>Idea 1. Idea 2 {slot(item.w)}.</>];
  else {
    const start = <>Idea 1. {slot(item.w)}, idea 2.</>;
    const mid = <>Idea 1 {slot(item.w)} idea 2.</>;
    lines = item.pos === 'start' ? [start] : item.pos === 'mid' ? [mid] : [start, mid];
  }
  return (
    <div className="text-label-2 mt-1.5 space-y-0.5 text-[11.5px] leading-relaxed break-words" aria-label="Position in the sentence">
      {lines.map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
}

const toWord = (c: LinkingCategory, showCategory: boolean) => (x: Item): Word => ({
  w: x.w,
  es: x.es,
  ex: x.ex,
  level: x.level,
  note: x.note_es || undefined,
  badges: [...(showCategory ? [c.en] : []), x.register, POS_ES[x.pos]],
  pattern: <Pattern item={x} color={c.color} />,
});

export default function Linking() {
  const { data, loading } = useAsync(loadLinking, []);
  const [params] = useSearchParams();
  const [sel, setSel] = useState(params.get('cat') ?? 'addition');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('all');
  const [register, setRegister] = useState('all');
  if (loading || !data) return <PageLoader />;
  if (!data.length) return <p className="text-label-2">The connectors are being prepared.</p>;

  const g = data.find((x) => x.id === sel) ?? data[0]!;
  const keep = (x: Item) => (level === 'all' || x.level === level) && (register === 'all' || x.register === register);
  const searching = !!q.trim();
  const words = searching
    ? data.flatMap((c) => c.items.filter((x) => keep(x) && matches(q, x.w, x.es)).map(toWord(c, true)))
    : g.items.filter(keep).map(toWord(g, false));
  const quiz = (n: number) => linkingQuiz(data, g.id, words, n);
  const pdf = (qs: ReturnType<typeof quiz>) => sheet(`Linking words: ${g.en}`, `${g.es} · conectores`, g.use_es, words, qs);
  const total = data.reduce((n, c) => n + c.items.length, 0);
  const filterKey = `${g.id}:${level}:${register}`;

  return (
    <div>
      <div className="mb-3 space-y-1.5">
        <div className="flex">
          <SearchBox value={q} onChange={setQ} placeholder={`Search ${total} connectors in English or Spanish…`} />
        </div>
        <ChipFilter label="Level" value={level} onChange={setLevel} options={LEVELS.filter((l) => data.some((c) => c.items.some((x) => x.level === l)))} />
        <ChipFilter label="Register" value={register} onChange={setRegister} options={['formal', 'neutral', 'informal']} />
      </div>
      {searching ? (
        <>
          <p className="text-label-2 mb-3 text-[14px]" role="status">
            {words.length} results in all categories
          </p>
          <WordGrid key={`q:${q}:${level}:${register}`} words={words} color="var(--blue)" />
        </>
      ) : (
        <>
          <GroupTiles groups={data} value={g.id} onChange={setSel} sub={(c) => `${c.es} · ${c.items.filter(keep).length}`} />
          <AnimatePresence mode="wait">
            <motion.div key={g.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5">
              <GroupHeader color={g.color} emoji={g.emoji} en={g.en} es={g.es} action={<PdfButton build={() => pdf(quiz(10))} />}>
                <p className="mt-1 text-[15px]">{g.use_es}</p>
                <p className="text-label-2 mt-2 text-[13.5px]">
                  <AppIcon name="bulb" className="text-ink-yellow" /> {g.tip_es}
                </p>
              </GroupHeader>
              {words.length ? <WordGrid key={`w:${filterKey}`} words={words} color={g.color} /> : <p className="text-label-2 py-8 text-center">No connectors with that filter in this category.</p>}
              <Quiz key={`z:${filterKey}`} title={`Which connector fits? · ${g.en}`} color={g.color} refId={`linking:${g.id}`} make={() => quiz(8)} pdf={pdf} />
            </motion.div>
          </AnimatePresence>
        </>
      )}
    </div>
  );
}
